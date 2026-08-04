import { existsSync, promises as fs } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import type { Plugin } from "vite";
import type {
  ApiProviderId,
  BatchActionRequest,
  BatchJob,
  BatchJobItem,
  BatchStartRequest,
  CanvaConnectResponse,
  CanvaConnectionStatus,
  CanvaExportResponse,
  ChooseExportDestinationResponse,
  CompareSourceType,
  CompareDownloadHistoryEvent,
  CompareResultPersistRequest,
  CompareResultPersistResponse,
  ExportRequest,
  ExportResponse,
  GeneratedCandidate,
  GenerationRunDetail,
  ProviderGenerationRequest,
  ProviderGenerationResponse,
  ProviderGenerationResult,
  ProviderStatus,
  ReviewRefineRequest,
  RunHistoryEvent,
  RunHistorySummary,
  RuntimeAssetRequest,
  UploadedImageEditRequest
} from "./provider-api.js";
import { buildSynthesizedEditPrompt, DurableRunStore, GenerationRunController, sanitizeHistoryText } from "./history-store.js";

const execFileAsync = promisify(execFile);
const providerDefaults: Record<ApiProviderId, { model: string; envNames: string[] }> = {
  chatgpt: { model: "gpt-image-1", envNames: ["OPENAI_API_KEY"] },
  gemini: { model: "gemini-3.1-flash-image", envNames: ["GEMINI_API_KEY", "GOOGLE_API_KEY", "GOOGLE_GENERATIVE_AI_API_KEY"] },
  grok: { model: "grok-imagine-image-quality", envNames: ["XAI_API_KEY", "GROK_API_KEY"] },
  leonardo: { model: "b24e16ff-06e3-43eb-8d33-4416c2d75876", envNames: ["LEONARDO_API_KEY"] },
  stability: { model: "sd3.5-medium", envNames: ["STABILITY_API_KEY", "STABILITY_AI_API_KEY"] }
};

let statusBundleWriteQueue = Promise.resolve();
const batchJobs = new Map<string, BatchJob>();
const batchJobControls = new Map<string, { stopRequested: boolean }>();
const exportDestinationTokens = new Map<string, { destinationPath: string; createdAt: number }>();
const completedExports = new Map<string, { outputDir: string; manifestPath: string; files: string[]; createdAt: string }>();
const canvaAuthorizationSessions = new Map<string, { codeVerifier: string; redirectUri: string; createdAt: number }>();
const providerRuntimeHealth = new Map<ApiProviderId, Pick<ProviderStatus, "ready" | "status" | "message" | "lastCheckedAt">>();
const runStore = new DurableRunStore(getGeneratedRoot());
const runController = new GenerationRunController(runStore, generateProviderImageAndRecordError);

type SubmittedExportCandidate = GeneratedCandidate & { decision?: "approved" | "rejected" | "generated" };
let runStoreReady: Promise<void> | undefined;
let canvaTokenReady: Promise<void> | undefined;
let canvaTokens: CanvaTokenRecord | undefined;
let lastCanvaUploadStartedAt = 0;

type CanvaTokenRecord = {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  scope?: string;
  displayName?: string;
};

type ComparePersistedResult = {
  resultId: string;
  candidateId: string;
  compareRunId: string;
  sourceType?: CompareSourceType;
  assetId: string;
  csvRowNumber?: number;
  providerId: ApiProviderId;
  model: string;
  originalFilename: string;
  downloadedFilename: string;
  filePath: string;
  imageUrl: string;
  createdAt: string;
};

type CompareDownloadEvent = CompareDownloadHistoryEvent;

type ProviderApiHandler = (request: IncomingMessage, response: ServerResponse) => void | Promise<void>;

export type ProviderApiMiddlewareHost = {
  use(path: string, handler: ProviderApiHandler): void;
};

export function auroraProviderApiPlugin(): Plugin {
  return {
    name: "aurora-provider-api",
    configureServer(server) {
      registerAuroraProviderApi(server.middlewares);
    }
  };
}

export function registerAuroraProviderApi(middlewares: ProviderApiMiddlewareHost): void {
      void ensureRunStoreReady();

      middlewares.use("/api/providers/status", async (request, response) => {
        const url = new URL(request.url ?? "", "http://localhost");
        const refresh = url.searchParams.get("refresh") === "1" || url.searchParams.get("refresh") === "true";
        writeJson(response, 200, await getProviderStatuses(refresh));
      });

      middlewares.use("/api/compare/generate", async (request, response) => {
        await ensureRunStoreReady();
        if (request.method !== "POST") {
          writeJson(response, 405, { error: "Method not allowed." });
          return;
        }

        try {
          const body = await readJson<ProviderGenerationRequest>(request);
          const providerIds = body.providerIds.filter(isApiProviderId);
          if (!body.prompt?.trim()) {
            writeJson(response, 400, { error: "Prompt is required." });
            return;
          }
          if (providerIds.length === 0) {
            writeJson(response, 400, { error: "At least one provider is required." });
            return;
          }

          const results = await Promise.all(providerIds.map((providerId) => generateProviderImageAndRecordError(providerId, body.prompt)));
          const sourceType = body.sourceType === "single_prompt" ? "single_prompt" : "csv";
          const detail = await runStore.createComparisonRun({
            compareRunId: body.compareRunId?.trim() || `compare_${Date.now()}`,
            sourceType,
            assetId: body.assetId?.trim() || (sourceType === "single_prompt" ? `single_prompt_${Date.now()}` : `compare_${Date.now()}`),
            filename: sanitizeSinglePromptFilename(body.filename, body.prompt),
            displayName: sanitizeHistoryText(body.displayName?.trim() || body.filename?.trim() || (sourceType === "single_prompt" ? "Single Prompt" : "CSV Compare")),
            prompt: body.prompt,
            category: body.category?.trim() ? sanitizeHistoryText(body.category.trim()) : undefined,
            providerIds,
            models: Object.fromEntries(providerIds.map((providerId) => {
              const resultModel = results.find((result) => result.providerId === providerId)?.model;
              return [providerId, resultModel ?? getProviderModel(providerId)];
            })) as Partial<Record<ApiProviderId, string>>,
            results
          });
          const candidatesByProvider = new Map(detail.candidates.map((candidate) => [candidate.providerId, candidate]));
          writeJson(response, 200, {
            reviewRunId: detail.run.runId,
            results: results.map((result) => {
              const candidate = candidatesByProvider.get(result.providerId);
              return {
                ...result,
                runId: detail.run.runId,
                candidateId: candidate?.candidateId,
                imageUrl: candidate?.imageUrl || result.imageUrl,
                filePath: candidate?.filePath || result.filePath,
                error: candidate?.error || result.error
              };
            })
          } satisfies ProviderGenerationResponse);
        } catch (error) {
          const message = error instanceof Error ? error.message : "Provider generation failed.";
          await recordStatusBundleErrors([{ source: "provider_api", message }]);
          writeJson(response, 500, { error: message });
        }
      });

      middlewares.use("/api/image-edit", async (request, response) => {
        await ensureRunStoreReady();
        if (request.method !== "POST") {
          writeJson(response, 405, { error: "Method not allowed." });
          return;
        }
        try {
          const body = await readJson<UploadedImageEditRequest>(request);
          const detail = await editUploadedImage(body);
          writeJson(response, 200, { ...detail, job: toBatchJob(detail) });
        } catch (error) {
          const message = error instanceof Error ? error.message : "Could not edit the uploaded image.";
          await recordStatusBundleErrors([{ source: "uploaded_image_edit", message }]);
          writeJson(response, 400, { error: message });
        }
      });

      middlewares.use("/api/compare/results", async (request, response) => {
        await ensureRunStoreReady();
        const [resultId, action] = new URL(request.url ?? "", "http://localhost").pathname.replace(/^\/+/u, "").split("/");
        if (request.method !== "POST" || action !== "persist" || !resultId) {
          writeJson(response, 404, { error: "Compare result action not found." });
          return;
        }

        try {
          const body = await readJson<CompareResultPersistRequest>(request);
          const persisted = await persistCompareResultForDownload(resultId, body);
          writeJson(response, 200, persisted);
        } catch (error) {
          const message = error instanceof Error ? error.message : "Could not prepare this image for download.";
          await recordStatusBundleErrors([{ source: "compare_download", message }]);
          writeJson(response, 400, { error: message });
        }
      });

      middlewares.use("/api/download/candidates", async (request, response) => {
        await ensureRunStoreReady();
        if (request.method !== "GET") {
          writeJson(response, 405, { error: "Method not allowed." });
          return;
        }
        const candidateId = decodeURIComponent(new URL(request.url ?? "", "http://localhost").pathname.replace(/^\/+/u, ""));
        try {
          await downloadCandidateById(candidateId, response);
        } catch (error) {
          writeJson(response, 404, { error: error instanceof Error ? error.message : "Download candidate not found." });
        }
      });

      middlewares.use("/api/candidates", async (request, response) => {
        await ensureRunStoreReady();
        const [candidateId, action] = new URL(request.url ?? "", "http://localhost").pathname.replace(/^\/+/u, "").split("/");
        if (request.method !== "POST" || action !== "refine" || !candidateId) {
          writeJson(response, 404, { error: "Candidate action not found." });
          return;
        }
        try {
          const body = await readJson<ReviewRefineRequest>(request);
          const detail = await runController.refine(candidateId, body);
          const newest = detail.candidates
            .filter((candidate) => candidate.parentCandidateId === candidateId)
            .sort((left, right) => (right.createdAt ?? "").localeCompare(left.createdAt ?? ""))[0];
          writeJson(response, 200, {
            ...detail,
            job: toBatchJob(detail),
            candidateId: newest?.candidateId,
            parentCandidateId: candidateId,
            status: newest?.status,
            imageUrl: newest?.imageUrl,
            version: newest?.version
          });
        } catch (error) {
          writeJson(response, 400, { error: error instanceof Error ? error.message : "Could not refine this image." });
        }
      });

      middlewares.use("/api/batch/start", async (request, response) => {
        await ensureRunStoreReady();
        if (request.method !== "POST") {
          writeJson(response, 405, { error: "Method not allowed." });
          return;
        }

        try {
          const body = await readJson<BatchStartRequest>(request);
          if (!isApiProviderId(body.providerId)) {
            writeJson(response, 400, { error: "A valid provider is required." });
            return;
          }
          const assets = body.assets.filter(isRuntimeAssetReady);
          if (assets.length === 0) {
            writeJson(response, 400, { error: "At least one ready asset is required." });
            return;
          }

          const providerStatus = (await getProviderStatuses()).find((status) => status.providerId === body.providerId);
          if (!providerStatus?.configured || providerStatus.status === "missing_key" || providerStatus.status === "quota_blocked" || providerStatus.status === "failed_probe") {
            writeJson(response, 409, { error: providerStatus?.message ?? "Provider is not ready for generation." });
            return;
          }

          const detail = await runController.start({
            providerId: body.providerId,
            model: getProviderModel(body.providerId),
            assets,
            sourceName: body.sourceName
          });
          writeJson(response, 200, { job: toBatchJob(detail), run: detail.run } satisfies { job: BatchJob; run: GenerationRunDetail["run"] });
        } catch (error) {
          const message = error instanceof Error ? error.message : "Batch generation failed.";
          await recordStatusBundleErrors([{ source: "batch_generation", message }]);
          writeJson(response, 500, { error: message });
        }
      });

      middlewares.use("/api/batch/current", async (_request, response) => {
        await ensureRunStoreReady();
        const detail = await runStore.getCurrentRun();
        writeJson(response, 200, detail ? { job: toBatchJob(detail), run: detail.run } : { job: undefined, run: undefined });
      });

      middlewares.use("/api/batch/runs", async (request, response) => {
        await ensureRunStoreReady();
        const url = new URL(request.url ?? "", "http://localhost");
        const runId = decodeURIComponent(url.pathname.replace(/^\/+/u, ""));
        if (runId) {
          const action = runId.split("/")[1];
          const id = runId.split("/")[0] ?? "";
          if (!id) {
            writeJson(response, 404, { error: "Run not found." });
            return;
          }
          if (request.method === "POST" && action) {
            await handleRunAction(id, action, response);
            return;
          }
          const detail = await runStore.getRun(id);
          if (!detail) {
            writeJson(response, 404, { error: "Run not found." });
            return;
          }
          writeJson(response, 200, { ...detail, job: toBatchJob(detail) });
          return;
        }
        writeJson(response, 200, { runs: await runStore.listRuns() });
      });

      middlewares.use("/api/batch/status", async (request, response) => {
        await ensureRunStoreReady();
        const jobId = new URL(request.url ?? "", "http://localhost").searchParams.get("jobId");
        const detail = jobId ? await runStore.getRun(jobId) : undefined;
        if (!detail) {
          writeJson(response, 404, { error: "Batch job not found." });
          return;
        }
        writeJson(response, 200, { job: toBatchJob(detail), run: detail.run });
      });

      middlewares.use("/api/batch/pause", async (request, response) => {
        await updateBatchRunFromLegacyAction(request, response, "pause");
      });

      middlewares.use("/api/batch/resume", async (request, response) => {
        await updateBatchRunFromLegacyAction(request, response, "resume");
      });

      middlewares.use("/api/batch/stop", async (request, response) => {
        await updateBatchRunFromLegacyAction(request, response, "stop");
      });

      middlewares.use("/api/history/runs", async (request, response) => {
        await ensureRunStoreReady();
        const [runId, action] = decodeURIComponent(new URL(request.url ?? "", "http://localhost").pathname.replace(/^\/+/u, "")).split("/");
        if (runId && !action && request.method === "DELETE") {
          try {
            const result = await runStore.deleteRun(runId);
            if (!result.deleted) {
              writeJson(response, 404, { error: "Run not found." });
              return;
            }
            writeJson(response, 200, result);
          } catch (error) {
            writeJson(response, 500, { error: error instanceof Error ? error.message : "Delete failed." });
          }
          return;
        }
        if (runId && action === "rename" && request.method === "PATCH") {
          try {
            const body = await readJson<{ displayName?: string }>(request);
            writeJson(response, 200, await runStore.renameRun(runId, body.displayName ?? ""));
          } catch (error) {
            writeJson(response, 500, { error: error instanceof Error ? error.message : "Rename failed." });
          }
          return;
        }
        if (runId && action === "winner" && request.method === "POST") {
          const body = await readJson<{ providerId?: string }>(request);
          const providerId = body.providerId ?? "";
          if (!isApiProviderId(providerId)) {
            writeJson(response, 400, { error: "A valid provider is required." });
            return;
          }
          writeJson(response, 200, await runStore.setWinner(runId, providerId));
          return;
        }
        const detail = runId ? await runStore.getRun(runId) : undefined;
        if (!detail) {
          writeJson(response, 404, { error: "Run not found." });
          return;
        }
        writeJson(response, 200, detail);
      });

      middlewares.use("/api/history", async (request, response) => {
        await ensureRunStoreReady();
        if (request.method === "DELETE") {
          try {
            const result = await runStore.clearHistory();
            const compareDownloadsDeleted = await clearCompareDownloadHistory();
            writeJson(response, 200, { ...result, compareDownloadsDeleted });
          } catch (error) {
            writeJson(response, 500, { error: error instanceof Error ? error.message : "Clear history failed." });
          }
          return;
        }
        const runs = await runStore.listRuns();
        writeJson(response, 200, { runs, runSummaries: await buildRunHistorySummaries(runs), compareDownloads: await getCompareDownloadEvents() });
      });

      middlewares.use("/api/generated", async (request, response) => {
        await ensureRunStoreReady();
        const url = new URL(request.url ?? "", "http://localhost");
        const runId = url.searchParams.get("runId");
        if ((url.pathname === "/" || url.pathname === "") && runId) {
          writeJson(response, 200, { candidates: await runStore.listCandidates(runId) });
          return;
        }
        const requestedPath = url.pathname.replace(/^\/+/u, "");
        const generatedRoot = getGeneratedRoot();
        const filePath = path.resolve(generatedRoot, requestedPath);
        if (!filePath.startsWith(generatedRoot)) {
          writeJson(response, 403, { error: "Forbidden." });
          return;
        }
        try {
          const data = await fs.readFile(filePath);
          response.statusCode = 200;
          response.setHeader("Content-Type", imageMimeTypeForPath(filePath));
          response.end(data);
        } catch {
          writeJson(response, 404, { error: "Generated file not found." });
        }
      });

      middlewares.use("/api/canva", async (request, response) => {
        const pathname = mountedPathname(request.url ?? "/", "/api/canva");
        try {
          if (request.method === "GET" && pathname === "/status") {
            writeJson(response, 200, await getCanvaConnectionStatus(request));
            return;
          }

          if (request.method === "POST" && pathname === "/oauth/start") {
            writeJson(response, 200, startCanvaAuthorization(request) satisfies CanvaConnectResponse);
            return;
          }

          if (request.method === "GET" && pathname === "/oauth/authorize") {
            const { authorizationUrl } = startCanvaAuthorization(request);
            response.statusCode = 302;
            response.setHeader("Location", authorizationUrl);
            response.end();
            return;
          }

          if (request.method === "GET" && pathname === "/oauth/callback") {
            await completeCanvaAuthorization(request, response);
            return;
          }

          if (request.method === "POST" && pathname === "/disconnect") {
            await disconnectCanva();
            writeJson(response, 200, await getCanvaConnectionStatus(request));
            return;
          }

          if (request.method === "POST" && pathname === "/export") {
            const body = await readJson<ExportRequest>(request);
            writeJson(response, 200, await exportGeneratedCandidatesToCanva(body));
            return;
          }

          writeJson(response, 404, { error: "Canva action not found." });
        } catch (error) {
          const message = error instanceof Error ? error.message : "Canva integration failed.";
          await recordStatusBundleErrors([{ source: "canva", message }]);
          if (pathname === "/oauth/callback") {
            writeCanvaCallbackHtml(response, false, message);
          } else {
            writeJson(response, 500, { error: message });
          }
        }
      });

      middlewares.use("/api/export", async (request, response) => {
        await ensureRunStoreReady();
        if (request.method !== "POST") {
          writeJson(response, 405, { error: "Method not allowed." });
          return;
        }

        try {
          const pathname = mountedPathname(request.url ?? "/", "/api/export");
          if (pathname === "/choose-destination") {
            const destination = await chooseExportDestination();
            writeJson(response, 200, destination);
            return;
          }

          const openFolderMatch = /^\/([^/]+)\/open-folder$/u.exec(pathname);
          if (openFolderMatch?.[1]) {
            await openExportFolder(openFolderMatch[1], await readOptionalJson<{ destinationPath?: string }>(request));
            writeJson(response, 200, { ok: true });
            return;
          }

          if (pathname !== "/" && pathname !== "") {
            writeJson(response, 404, { error: "Export action not found." });
            return;
          }

          const body = await readJson<ExportRequest>(request);
          const exported = await exportGeneratedCandidates(body);
          writeJson(response, 200, exported);
        } catch (error) {
          const message = error instanceof Error ? error.message : "Export failed.";
          await recordStatusBundleErrors([{ source: "export", message }]);
          writeJson(response, 500, { error: message });
        }
      });

      middlewares.use("/api/review", async (request, response) => {
        await ensureRunStoreReady();
        if (request.method !== "POST") {
          writeJson(response, 405, { error: "Method not allowed." });
          return;
        }
        const [candidateId, action] = new URL(request.url ?? "", "http://localhost").pathname.replace(/^\/+/u, "").split("/");
        if (!candidateId || !action) {
          writeJson(response, 404, { error: "Review action not found." });
          return;
        }
        try {
          let detail: GenerationRunDetail | undefined;
          if (action === "approve") {
            detail = await runStore.review(candidateId, "approved");
          } else if (action === "reject") {
            detail = await runStore.review(candidateId, "rejected");
          } else if (action === "regenerate") {
            detail = await runController.regenerate(candidateId);
          } else if (action === "refine") {
            const body = await readJson<ReviewRefineRequest>(request);
            detail = await runController.refine(candidateId, body);
          }
          if (!detail) {
            writeJson(response, 404, { error: "Review action not found." });
            return;
          }
          writeJson(response, 200, { ...detail, job: toBatchJob(detail) });
        } catch (error) {
          writeJson(response, 404, { error: error instanceof Error ? error.message : "Review action failed." });
        }
      });
}

function ensureRunStoreReady(): Promise<void> {
  runStoreReady ??= runStore.initialize();
  return runStoreReady;
}

async function handleRunAction(runId: string, action: string, response: ServerResponse): Promise<void> {
  const detail = action === "pause"
    ? await runController.pause(runId)
    : action === "resume"
      ? await runController.resume(runId)
      : action === "stop"
        ? await runController.stop(runId)
        : action === "retry-failed"
          ? await runController.retryFailed(runId)
          : undefined;
  if (!detail) {
    writeJson(response, 404, { error: "Batch action not found." });
    return;
  }
  writeJson(response, 200, { ...detail, job: toBatchJob(detail) });
}

async function updateBatchRunFromLegacyAction(request: IncomingMessage, response: ServerResponse, action: "pause" | "resume" | "stop"): Promise<void> {
  await ensureRunStoreReady();
  if (request.method !== "POST") {
    writeJson(response, 405, { error: "Method not allowed." });
    return;
  }
  const body = await readJson<BatchActionRequest>(request);
  const detail = await runStore.getRun(body.jobId);
  if (!detail) {
    writeJson(response, 404, { error: "Batch job not found." });
    return;
  }
  await handleRunAction(body.jobId, action, response);
}

function toBatchJob(detail: GenerationRunDetail): BatchJob {
  const items = detail.candidates.map((candidate): BatchJob["items"][number] => ({
    assetRequestId: candidate.sourceAssetId ?? candidate.assetRequestId,
    filename: candidate.filename,
    prompt: candidate.prompt,
    category: candidate.category,
    section: candidate.section,
    status: toBatchItemStatus(candidate.status),
    imageUrl: candidate.imageUrl || undefined,
    filePath: candidate.filePath || undefined,
    error: candidate.error,
    startedAt: candidate.status === "generating" ? detail.run.startedAt : undefined,
    completedAt: candidate.generatedAt || candidate.reviewedAt || candidate.exportedAt || undefined
  }));
  return {
    jobId: detail.run.runId,
    providerId: detail.run.providerId,
    model: detail.run.model,
    status: detail.run.status,
    items,
    candidates: detail.candidates.filter((candidate) => Boolean(candidate.imageUrl && candidate.filePath)),
    outputDir: detail.run.outputDir,
    startedAt: detail.run.startedAt ?? detail.run.createdAt,
    completedAt: detail.run.finishedAt,
    error: detail.run.lastError
  };
}

function toBatchItemStatus(status: GeneratedCandidate["status"]): BatchJob["items"][number]["status"] {
  if (status === "generated" || status === "approved" || status === "rejected" || status === "exported") return "success";
  if (status === "generating") return "generating";
  if (status === "failed") return "failed";
  if (status === "cancelled") return "cancelled";
  return "queued";
}

async function buildRunHistorySummaries(runs: Array<{ runId: string }>): Promise<RunHistorySummary[]> {
  return Promise.all(runs.map(async (run) => {
    const detail = await runStore.getRun(run.runId);
    if (!detail) {
      return {
        runId: run.runId,
        displayName: run.runId,
        sourceLabel: "Unknown source",
        providerLabel: "Unknown provider",
        searchText: run.runId,
        thumbnailUrls: []
      };
    }
    const latestExport = [...detail.events].reverse().find((event) => event.type === "run.exported" && (event.destinationPath || event.exportId));
    return {
      runId: detail.run.runId,
      displayName: buildRunDisplayName(detail),
      sourceLabel: buildRunSourceLabel(detail),
      providerLabel: buildRunProviderLabel(detail),
      searchText: [
        detail.run.runId,
        detail.run.displayName,
        detail.run.sourceName,
        detail.run.sourceType,
        detail.run.providerId,
        detail.run.model,
        detail.run.providerIds?.join(" "),
        detail.run.promptPreview,
        ...detail.candidates.flatMap((candidate) => [candidate.filename, candidate.prompt, candidate.category, candidate.section, candidate.status])
      ].filter(Boolean).join(" "),
      thumbnailUrls: detail.candidates
        .filter((candidate) => candidate.imageUrl || candidate.filePath)
        .slice(0, 5)
        .map((candidate) => candidate.imageUrl || candidate.filePath),
      latestExport: latestExport ? {
        exportId: latestExport.exportId,
        destinationPath: latestExport.destinationPath,
        manifestPath: latestExport.manifestPath,
        files: latestExport.files ?? [],
        createdAt: latestExport.createdAt
      } : undefined
    };
  }));
}

function buildRunDisplayName(detail: GenerationRunDetail): string {
  if (detail.run.displayName?.trim()) return detail.run.displayName;
  const source = detail.run.sourceName
    || (detail.run.sourceType === "single_prompt" ? "Single Prompt" : detail.run.sourceType === "image_edit" ? "Image Edit" : "CSV Batch");
  const provider = detail.run.selectedWinnerProviderId ?? detail.run.providerId;
  return `${source} - ${provider} - ${formatHistoryDate(detail.run.createdAt)}`;
}

function buildRunSourceLabel(detail: GenerationRunDetail): string {
  if (detail.run.sourceType === "single_prompt") return "Single Prompt";
  if (detail.run.sourceType === "image_edit") return "Uploaded Image";
  return detail.run.sourceName ? `CSV: ${detail.run.sourceName}` : "CSV Batch";
}

function buildRunProviderLabel(detail: GenerationRunDetail): string {
  const providers = detail.run.providerIds?.length ? detail.run.providerIds.join(", ") : `${detail.run.providerId} / ${detail.run.model}`;
  return detail.run.selectedWinnerProviderId ? `${providers} - winner ${detail.run.selectedWinnerProviderId}` : providers;
}

function formatHistoryDate(value: string): string {
  return value.replace("T", " ").slice(0, 16);
}

async function getProviderStatuses(refresh = false): Promise<ProviderStatus[]> {
  if (refresh) providerRuntimeHealth.clear();
  return Promise.all((Object.keys(providerDefaults) as ApiProviderId[]).map(async (providerId) => probeProviderStatus(providerId)));
}

async function probeProviderStatus(providerId: ApiProviderId): Promise<ProviderStatus> {
  const configured = Boolean(getProviderKey(providerId));
  const model = getProviderModel(providerId);
  const lastCheckedAt = new Date().toISOString();
  if (!configured) {
    return {
      providerId,
      configured,
      ready: false,
      status: "missing_key",
      message: `${formatProviderName(providerId)} key is missing.`,
      model,
      lastCheckedAt
    };
  }

  const cachedHealth = providerRuntimeHealth.get(providerId);
  if (cachedHealth) return { providerId, configured, model, ...cachedHealth };

  if (providerId === "grok") {
    return await probeXaiImageAccess(providerId, configured, model, lastCheckedAt);
  }

  if (providerId === "gemini") {
    return {
      providerId,
      configured,
      ready: false,
      status: "key_present_unverified",
      message: `${formatProviderName(providerId)} key is present, but generation readiness requires a manual test to avoid hidden image spend.`,
      model,
      lastCheckedAt
    };
  }

  if (providerId === "leonardo") {
    return await probeLeonardoImageAccess(providerId, configured, model, lastCheckedAt);
  }

  if (providerId === "stability") {
    return {
      providerId,
      configured,
      ready: false,
      status: "key_present_unverified",
      message: `${formatProviderName(providerId)} key is present, but generation readiness requires a manual test to avoid hidden image spend.`,
      model,
      lastCheckedAt
    };
  }

  const key = getProviderKey(providerId);
  try {
    const response = await fetch(`https://api.openai.com/v1/models/${encodeURIComponent(model)}`, {
      headers: { Authorization: `Bearer ${key}` }
    });
    const body = await readResponseBody(response);
    if (!response.ok) {
      return {
        providerId,
        configured,
        ready: false,
        status: classifyStatusFromError(body),
        message: extractProviderError(body),
        model,
        lastCheckedAt
      };
    }
    return {
      providerId,
      configured,
      ready: true,
      status: "ready",
      message: "Model probe succeeded.",
      model,
      lastCheckedAt
    };
  } catch (error) {
    return {
      providerId,
      configured,
      ready: false,
      status: "failed_probe",
      message: error instanceof Error ? error.message : "Provider probe failed.",
      model,
      lastCheckedAt
    };
  }
}

async function probeLeonardoImageAccess(providerId: ApiProviderId, configured: boolean, model: string, lastCheckedAt: string): Promise<ProviderStatus> {
  const key = getProviderKey(providerId);
  try {
    const response = await fetch("https://cloud.leonardo.ai/api/rest/v1/platformModels", {
      headers: {
        accept: "application/json",
        authorization: `Bearer ${key}`
      }
    });
    const body = await readResponseBody(response);
    if (!response.ok) {
      return {
        providerId,
        configured,
        ready: false,
        status: classifyStatusFromError(body),
        message: extractProviderError(body, response.status, "Leonardo model access probe failed"),
        model,
        lastCheckedAt
      };
    }

    const models = extractLeonardoPlatformModels(body);
    const matched = models.find((item) => item.id === model);
    return {
      providerId,
      configured,
      ready: Boolean(matched),
      status: matched ? "ready" : "failed_probe",
      message: matched
        ? `Leonardo model access probe succeeded: ${matched.name ?? model}.`
        : `Leonardo key is valid, but ${model} was not listed in platform models.`,
      model,
      lastCheckedAt
    };
  } catch (error) {
    return {
      providerId,
      configured,
      ready: false,
      status: "failed_probe",
      message: error instanceof Error ? error.message : "Leonardo model access probe failed.",
      model,
      lastCheckedAt
    };
  }
}

export function extractLeonardoPlatformModels(body: unknown): Array<{ id: string; name?: string }> {
  if (!body || typeof body !== "object") return [];
  const candidate = body as {
    custom_models?: unknown;
    models?: unknown;
    platformModels?: unknown;
  };
  const models = Array.isArray(candidate.custom_models)
    ? candidate.custom_models
    : Array.isArray(candidate.models)
      ? candidate.models
      : Array.isArray(candidate.platformModels)
        ? candidate.platformModels
        : [];
  const parsedModels: Array<{ id: string; name?: string }> = [];
  for (const item of models) {
      if (!item || typeof item !== "object") continue;
      const model = item as { id?: unknown; modelId?: unknown; name?: unknown; displayName?: unknown; modelName?: unknown };
      const id = typeof model.id === "string" ? model.id : typeof model.modelId === "string" ? model.modelId : undefined;
      if (!id) continue;
      const name = typeof model.name === "string"
        ? model.name
        : typeof model.displayName === "string"
          ? model.displayName
          : typeof model.modelName === "string"
            ? model.modelName
            : undefined;
      parsedModels.push(name ? { id, name } : { id });
  }
  return parsedModels;
}

async function probeXaiImageAccess(providerId: ApiProviderId, configured: boolean, model: string, lastCheckedAt: string): Promise<ProviderStatus> {
  const key = getProviderKey(providerId);
  try {
    const response = await fetch("https://api.x.ai/v1/image-generation-models", {
      headers: { Authorization: `Bearer ${key}` }
    });
    const body = await readResponseBody(response);
    if (!response.ok) {
      if (isUnverifiedXaiModelProbeFailure(body, response.status)) {
        return {
          providerId,
          configured,
          ready: false,
          status: "key_present_unverified",
          message: "xAI key is present, but image-model access could not be verified without a live generation attempt.",
          model,
          lastCheckedAt
        };
      }
      return {
        providerId,
        configured,
        ready: false,
        status: "failed_probe",
        message: extractProviderError(body, response.status, "xAI image model access probe failed"),
        model,
        lastCheckedAt
      };
    }
    const models = Array.isArray(body.models) ? body.models : Array.isArray(body.data) ? body.data : [];
    const hasModel = models.some((item: { id?: string; aliases?: string[] }) => item.id === model || item.aliases?.includes(model));
    return {
      providerId,
      configured,
      ready: hasModel,
      status: hasModel ? "ready" : "failed_probe",
      message: hasModel ? "xAI image model access probe succeeded." : `xAI key is valid, but ${model} was not listed for image generation.`,
      model,
      lastCheckedAt
    };
  } catch (error) {
    return {
      providerId,
      configured,
      ready: false,
      status: "failed_probe",
      message: error instanceof Error ? error.message : "xAI image model access probe failed.",
      model,
      lastCheckedAt
    };
  }
}

export function isUnverifiedXaiModelProbeFailure(body: unknown, httpStatus: number): boolean {
  if (httpStatus !== 403) return false;
  const message = extractProviderError(body, httpStatus, "xAI image model access probe failed").toLowerCase();
  const hardFailures = ["invalid api key", "incorrect api key", "expired api key", "unauthorized"];
  return !hardFailures.some((term) => message.includes(term));
}

async function generateProviderImageAndRecordError(
  providerId: ApiProviderId,
  prompt: string,
  candidate?: GeneratedCandidate
): Promise<ProviderGenerationResult> {
  const result = candidate?.actionType === "refine"
    && candidate.sourceImageUrl
    && (providerId === "chatgpt" || providerId === "gemini")
    ? await editCandidateImage(providerId, prompt, candidate)
    : await generateProviderImage(providerId, prompt);
  if (result.status === "failed") {
    setProviderRuntimeHealthFromResult(result);
    await recordStatusBundleErrors([
      {
        source: "provider_comparison",
        providerId: result.providerId,
        message: result.error ?? "Provider generation failed.",
        context: {
          durationMs: result.durationMs,
          model: result.model ?? getProviderModel(result.providerId),
          promptPreview: truncateForBundle(prompt, 160)
        }
      }
    ]);
  } else {
    providerRuntimeHealth.set(result.providerId, {
      ready: true,
      status: "ready",
      message: "Live image generation succeeded.",
      lastCheckedAt: new Date().toISOString()
    });
  }
  return result;
}

async function editCandidateImage(
  providerId: "chatgpt" | "gemini",
  prompt: string,
  candidate: GeneratedCandidate
): Promise<ProviderGenerationResult> {
  const started = Date.now();
  try {
    const key = getProviderKey(providerId);
    if (!key) return failed(providerId, { error: `${formatProviderName(providerId)} API key is not configured.` }, started);
    const source = await readCandidateSourceImage(candidate.sourceImageUrl ?? "");
    return providerId === "chatgpt"
      ? editOpenAiImage(prompt, source.data, source.mimeType, source.filename, key, started)
      : editGeminiImage(prompt, source.data, source.mimeType, key, started);
  } catch (error) {
    return failed(providerId, { error: error instanceof Error ? error.message : "Could not read the source image." }, started, undefined, getProviderModel(providerId), "Image edit failed");
  }
}

async function readCandidateSourceImage(sourceImageUrl: string): Promise<{ data: Buffer; mimeType: string; filename: string }> {
  const dataUrl = /^data:(image\/(?:png|jpeg|webp));base64,(?<data>[A-Za-z0-9+/=\s]+)$/u.exec(sourceImageUrl);
  if (dataUrl?.groups?.data) {
    return {
      data: Buffer.from(dataUrl.groups.data.replace(/\s+/gu, ""), "base64"),
      mimeType: dataUrl[1] ?? "image/png",
      filename: "source.png"
    };
  }

  if (sourceImageUrl.startsWith("/api/generated/")) {
    const relativePath = decodeURIComponent(sourceImageUrl.slice("/api/generated/".length));
    const filePath = path.resolve(getGeneratedRoot(), relativePath);
    if (!isInsideDirectory(filePath, getGeneratedRoot())) throw new Error("Source image is outside generated storage.");
    return {
      data: await fs.readFile(filePath),
      mimeType: imageMimeTypeForPath(filePath),
      filename: path.basename(filePath)
    };
  }

  if (path.isAbsolute(sourceImageUrl)) {
    if (!isInsideDirectory(sourceImageUrl, getGeneratedRoot())) throw new Error("Source image is outside generated storage.");
    return {
      data: await fs.readFile(sourceImageUrl),
      mimeType: imageMimeTypeForPath(sourceImageUrl),
      filename: path.basename(sourceImageUrl)
    };
  }

  throw new Error("The selected source image is unavailable.");
}

function setProviderRuntimeHealthFromResult(result: ProviderGenerationResult): void {
  const status = classifyStatusFromProviderFailure(result.providerId, result.error ?? "Provider generation failed.");
  providerRuntimeHealth.set(result.providerId, {
    ready: false,
    status,
    message: result.error ?? "Provider generation failed.",
    lastCheckedAt: new Date().toISOString()
  });
}

export async function editUploadedImage(input: UploadedImageEditRequest): Promise<GenerationRunDetail> {
  if (input.providerId !== "chatgpt" && input.providerId !== "gemini") {
    throw new Error("Uploaded image editing currently supports ChatGPT Images and Gemini.");
  }
  const editRequest = sanitizeHistoryText(input.editRequest ?? "").trim();
  if (!editRequest) throw new Error("Describe the change you want to make.");
  const decoded = decodeUploadedImage(input.imageDataUrl, input.mimeType);
  const originalName = sanitizeFileName(input.filename || `uploaded.${extensionForMime(input.mimeType)}`);
  const uploadsRoot = path.join(getGeneratedRoot(), "uploads");
  await fs.mkdir(uploadsRoot, { recursive: true });
  const sourcePath = path.join(uploadsRoot, `${randomUUID()}_${originalName}`);
  await fs.writeFile(sourcePath, decoded);
  const sourceImageUrl = `/api/generated/${path.relative(getGeneratedRoot(), sourcePath).split(path.sep).join("/")}`;
  const prompt = buildSynthesizedEditPrompt({
    originalPrompt: `User-uploaded source image: ${originalName}`,
    userEditRequest: editRequest,
    preserveComposition: input.preserveComposition ?? true,
    preserveSubject: input.preserveSubject ?? true,
    preserveStyle: input.preserveStyle ?? true,
    preserveLayout: input.preserveLayout ?? true
  });
  const result = await editProviderImageAndRecordError(input.providerId, prompt, decoded, input.mimeType, originalName);
  if (result.status !== "success" || !result.imageUrl) {
    throw new Error(result.error ?? "The selected provider could not edit this image.");
  }
  const baseName = path.basename(originalName, path.extname(originalName));
  return runStore.createComparisonRun({
    compareRunId: `image_edit_${Date.now()}`,
    sourceType: "image_edit",
    assetId: `uploaded_${randomUUID()}`,
    filename: `${baseName}_edited.png`,
    displayName: `${baseName} image edit`,
    prompt,
    providerIds: [input.providerId],
    models: { [input.providerId]: result.model ?? getProviderModel(input.providerId) },
    results: [result],
    sourceImageUrl,
    sourceImagePath: sourcePath,
    userEditRequest: editRequest
  });
}

function decodeUploadedImage(dataUrl: string, mimeType: UploadedImageEditRequest["mimeType"]): Buffer {
  if (!["image/png", "image/jpeg", "image/webp"].includes(mimeType)) {
    throw new Error("Choose a PNG, JPG, or WebP image.");
  }
  const match = /^data:(image\/(?:png|jpeg|webp));base64,(?<data>[A-Za-z0-9+/=\s]+)$/u.exec(dataUrl);
  if (!match?.groups?.data || match[1] !== mimeType) throw new Error("The uploaded image data is invalid.");
  const data = Buffer.from(match.groups.data.replace(/\s+/gu, ""), "base64");
  if (data.byteLength === 0) throw new Error("The uploaded image is empty.");
  if (data.byteLength > 20 * 1024 * 1024) throw new Error("The uploaded image must be 20 MB or smaller.");
  const validSignature = mimeType === "image/png"
    ? data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    : mimeType === "image/jpeg"
      ? data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff
      : data.subarray(0, 4).toString("ascii") === "RIFF" && data.subarray(8, 12).toString("ascii") === "WEBP";
  if (!validSignature) throw new Error("The uploaded file does not match its image format.");
  return data;
}

function extensionForMime(mimeType: UploadedImageEditRequest["mimeType"]): string {
  if (mimeType === "image/jpeg") return "jpg";
  if (mimeType === "image/webp") return "webp";
  return "png";
}

function imageMimeTypeForPath(filePath: string): string {
  const extension = path.extname(filePath).toLowerCase();
  if (extension === ".jpg" || extension === ".jpeg") return "image/jpeg";
  if (extension === ".webp") return "image/webp";
  return "image/png";
}

async function editProviderImageAndRecordError(
  providerId: "chatgpt" | "gemini",
  prompt: string,
  image: Buffer,
  mimeType: UploadedImageEditRequest["mimeType"],
  filename: string
): Promise<ProviderGenerationResult> {
  const started = Date.now();
  const key = getProviderKey(providerId);
  if (!key) {
    return {
      providerId,
      status: "failed",
      model: getProviderModel(providerId),
      error: `${formatProviderName(providerId)} API key is not configured.`,
      durationMs: Date.now() - started
    };
  }
  const result = providerId === "chatgpt"
    ? await editOpenAiImage(prompt, image, mimeType, filename, key, started)
    : await editGeminiImage(prompt, image, mimeType, key, started);
  if (result.status === "failed") {
    setProviderRuntimeHealthFromResult(result);
    await recordStatusBundleErrors([{
      source: "uploaded_image_edit",
      providerId,
      message: result.error ?? "Provider image edit failed.",
      context: { model: result.model, filename: sanitizeHistoryText(filename) }
    }]);
  }
  return result;
}

async function generateProviderImage(providerId: ApiProviderId, prompt: string): Promise<ProviderGenerationResult> {
  const started = Date.now();
  try {
    const key = getProviderKey(providerId);
    if (!key) {
      return {
        providerId,
        status: "failed",
        model: getProviderModel(providerId),
        error: `${providerId} API key is not configured.`,
        durationMs: Date.now() - started
      };
    }

    if (providerId === "chatgpt") return await generateOpenAiImage(prompt, key, started);
    if (providerId === "gemini") return await generateGeminiImage(prompt, key, started);
    if (providerId === "grok") return await generateGrokImage(prompt, key, started);
    if (providerId === "stability") return await generateStabilityImage(prompt, key, started);
    return await generateLeonardoImage(prompt, key, started);
  } catch (error) {
    return {
      providerId,
      status: "failed",
      model: getProviderModel(providerId),
      error: error instanceof Error ? error.message : "Image generation failed.",
      durationMs: Date.now() - started
    };
  }
}

function createBatchJob(providerId: ApiProviderId, assets: RuntimeAssetRequest[]): BatchJob {
  const jobId = `batch_${randomUUID()}`;
  const startedAt = new Date().toISOString();
  return {
    jobId,
    providerId,
    model: getProviderModel(providerId),
    status: "running",
    startedAt,
    outputDir: path.join(getGeneratedRoot(), jobId),
    candidates: [],
    items: assets.map((asset): BatchJobItem => ({
      ...asset,
      status: "queued"
    }))
  };
}

async function processBatchJob(jobId: string): Promise<void> {
  for (;;) {
    const job = batchJobs.get(jobId);
    if (!job || job.status === "cancelled" || job.status === "failed") return;
    if (job.status === "paused") {
      await sleep(250);
      continue;
    }
    const control = batchJobControls.get(jobId);
    if (control?.stopRequested) {
      batchJobs.set(jobId, {
        ...job,
        status: "cancelled",
        completedAt: new Date().toISOString(),
        items: job.items.map((item) => item.status === "queued" || item.status === "generating"
          ? { ...item, status: "cancelled", completedAt: new Date().toISOString() }
          : item)
      });
      return;
    }

    const nextItem = job.items.find((item) => item.status === "queued");
    if (!nextItem) {
      const failures = job.items.filter((item) => item.status === "failed").length;
      batchJobs.set(jobId, {
        ...job,
        status: failures > 0 ? "completed_with_failures" : "completed",
        completedAt: new Date().toISOString()
      });
      return;
    }

    const startedAt = new Date().toISOString();
    batchJobs.set(jobId, {
      ...job,
      items: job.items.map((item) => item.assetRequestId === nextItem.assetRequestId ? { ...item, status: "generating", startedAt } : item)
    });

    const result = await generateProviderImageAndRecordError(job.providerId, nextItem.prompt);
    const current = batchJobs.get(jobId);
    if (!current) return;
    const completedAt = new Date().toISOString();
    if (result.status === "success" && result.imageUrl) {
      const candidate = await persistGeneratedCandidate(current, nextItem, result);
      batchJobs.set(jobId, {
        ...current,
        candidates: [...current.candidates, candidate],
        items: current.items.map((item) => item.assetRequestId === nextItem.assetRequestId
          ? { ...item, status: "success", imageUrl: candidate.imageUrl, filePath: candidate.filePath, completedAt }
          : item)
      });
    } else {
      batchJobs.set(jobId, {
        ...current,
        items: current.items.map((item) => item.assetRequestId === nextItem.assetRequestId
          ? { ...item, status: "failed", error: result.error ?? "Provider generation failed.", completedAt }
          : item)
      });
    }
  }
}

async function persistGeneratedCandidate(job: BatchJob, asset: RuntimeAssetRequest, result: ProviderGenerationResult): Promise<GeneratedCandidate> {
  const candidateId = `candidate_${randomUUID()}`;
  const fileName = sanitizeFileName(asset.filename.endsWith(".png") ? asset.filename : `${asset.filename}.png`);
  const absolutePath = path.join(job.outputDir, fileName);
  await fs.mkdir(path.dirname(absolutePath), { recursive: true });
  await writeImageUrlToFile(result.imageUrl!, absolutePath);
  const relativePath = path.relative(getGeneratedRoot(), absolutePath).split(path.sep).join("/");
  return {
    ...asset,
    candidateId,
    sourceType: "batch",
    sourceAssetId: asset.assetRequestId,
    sourceFilename: asset.filename,
    rootCandidateId: candidateId,
    version: 1,
    actionType: "generate",
    originalPrompt: asset.prompt,
    providerId: job.providerId,
    model: result.model ?? job.model,
    status: "generated",
    imageUrl: `/api/generated/${relativePath}`,
    filePath: absolutePath,
    durationMs: result.durationMs,
    generatedAt: new Date().toISOString()
  };
}

async function writeImageUrlToFile(imageUrl: string, destination: string, generatedRoot = getGeneratedRoot()): Promise<void> {
  if (imageUrl.startsWith("/api/generated/")) {
    const relative = imageUrl.replace(/^\/api\/generated\//u, "");
    const source = path.resolve(generatedRoot, relative);
    if (!isInsideDirectory(source, generatedRoot)) throw new Error("Generated image is outside generated storage.");
    await fs.copyFile(source, destination);
    return;
  }
  const dataUrl = /^data:(?<mime>[^;]+);base64,(?<data>.+)$/u.exec(imageUrl);
  if (dataUrl?.groups?.data) {
    await fs.writeFile(destination, Buffer.from(dataUrl.groups.data, "base64"));
    return;
  }
  const response = await fetch(imageUrl);
  if (!response.ok) throw new Error(`Failed to download generated image: ${response.status}`);
  await fs.writeFile(destination, Buffer.from(await response.arrayBuffer()));
}

async function updateBatchJobStatusFromAction(request: IncomingMessage, response: ServerResponse, status: "paused" | "running"): Promise<void> {
  if (request.method !== "POST") {
    writeJson(response, 405, { error: "Method not allowed." });
    return;
  }
  const body = await readJson<BatchActionRequest>(request);
  const job = batchJobs.get(body.jobId);
  if (!job) {
    writeJson(response, 404, { error: "Batch job not found." });
    return;
  }
  if (job.status === "completed" || job.status === "completed_with_failures" || job.status === "cancelled") {
    writeJson(response, 409, { error: "Batch job is already terminal." });
    return;
  }
  const updated = { ...job, status };
  batchJobs.set(job.jobId, updated);
  writeJson(response, 200, { job: updated });
}

export async function exportGeneratedCandidates(request: ExportRequest): Promise<ExportResponse> {
  const includeOnlyApproved = request.includeOnlyApproved ?? request.approvedOnly ?? true;
  const includeUnreviewed = request.includeUnreviewed ?? false;
  const parentDestinationPath = request.destinationPathOrToken
    ? resolveExportDestinationToken(request.destinationPathOrToken)
    : getExportsRoot();
  const { runDetail, considered, selected } = await resolveCandidatesForExport(request);
  const exportId = `export_${randomUUID()}`;
  await ensureWritableExportDestination(parentDestinationPath);
  const destinationPath = await nextAvailableExportDirectory(
    parentDestinationPath,
    request.folderName?.trim()
      ? request.folderName
      : buildReadableExportFolderName({
        exportId,
        run: runDetail?.run,
        candidates: selected.length > 0 ? selected : considered,
        createdAt: new Date()
      })
  );
  await ensureWritableExportDestination(destinationPath);

  const files: string[] = [];
  for (const candidate of selected) {
    const source = path.resolve(candidate.filePath);
    if (!isInsideDirectory(source, getGeneratedRoot())) {
      throw new Error("Export candidate is outside the generated output directory.");
    }
    const target = await nextAvailableExportPath(destinationPath, candidate.filename.endsWith(".png") ? candidate.filename : `${candidate.filename}.png`);
    await fs.copyFile(source, target);
    files.push(target);
  }

  const manifestPath = path.join(destinationPath, "manifest.json");
  const skippedCount = Math.max(0, considered.length - selected.length);
  const manifest = buildExportManifestForRun({
    exportId,
    runId: request.runId,
    generatedAt: new Date().toISOString(),
    approvedOnly: includeOnlyApproved,
    includeUnreviewed,
    outputDir: destinationPath,
    skippedCount,
    files,
    candidates: selected
  });
  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), "utf8");
  if (request.runId && selected.length > 0) {
    await runStore.markExported(request.runId, selected.map((candidate) => candidate.candidateId), exportId, destinationPath, files.map((file) => path.basename(file)), manifestPath);
  }
  completedExports.set(exportId, { outputDir: destinationPath, manifestPath, files, createdAt: new Date().toISOString() });
  return {
    exportId,
    outputDir: destinationPath,
    destinationPath,
    manifestPath,
    exportedCount: files.length,
    skippedCount,
    fileCount: files.length,
    files
  };
}

async function resolveCandidatesForExport(request: ExportRequest): Promise<{
  runDetail?: GenerationRunDetail;
  considered: GeneratedCandidate[];
  selected: GeneratedCandidate[];
}> {
  const includeOnlyApproved = request.includeOnlyApproved ?? request.approvedOnly ?? true;
  const includeUnreviewed = request.includeUnreviewed ?? false;
  const runDetail = request.runId ? await runStore.getRun(request.runId) : undefined;
  const persisted = runDetail?.candidates ?? [];
  const requestedIds = new Set(request.candidateIds ?? []);
  const submittedCandidates = (request.candidates ?? []) as SubmittedExportCandidate[];
  const candidates = persisted.length > 0
    ? persisted
    : submittedCandidates.map((candidate) => ({
      ...candidate,
      status: candidate.status ?? candidate.decision ?? "generated"
    }));
  const considered = candidates.filter((candidate) =>
    (requestedIds.size === 0 || requestedIds.has(candidate.candidateId)) &&
    Boolean(candidate.filePath)
  );
  let selected = considered.filter((candidate) => isExportableCandidate(candidate, includeOnlyApproved, includeUnreviewed));
  if (requestedIds.size === 0) selected = selectExportVariantPerAsset(selected);
  return { runDetail, considered, selected };
}

export function createCanvaPkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = randomBytes(64).toString("base64url");
  const codeChallenge = createHash("sha256").update(codeVerifier).digest("base64url");
  return { codeVerifier, codeChallenge };
}

export function buildCanvaAuthorizationUrl(input: {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
}): string {
  const url = new URL("https://www.canva.com/api/oauth/authorize");
  url.searchParams.set("code_challenge", input.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("scope", "asset:write profile:read");
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", input.clientId);
  url.searchParams.set("state", input.state);
  url.searchParams.set("redirect_uri", input.redirectUri);
  return url.toString();
}

function startCanvaAuthorization(request: IncomingMessage): CanvaConnectResponse {
  const { clientId, clientSecret } = getCanvaCredentials();
  if (!clientId || !clientSecret) {
    throw new Error("Canva is not configured yet. Add CANVA_CLIENT_ID and CANVA_CLIENT_SECRET to .env.");
  }
  pruneCanvaAuthorizationSessions();
  const redirectUri = getCanvaRedirectUri(request);
  const state = randomBytes(48).toString("base64url");
  const { codeVerifier, codeChallenge } = createCanvaPkcePair();
  canvaAuthorizationSessions.set(state, { codeVerifier, redirectUri, createdAt: Date.now() });
  return {
    authorizationUrl: buildCanvaAuthorizationUrl({ clientId, redirectUri, state, codeChallenge })
  };
}

async function completeCanvaAuthorization(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const url = new URL(request.url ?? "/", "http://127.0.0.1");
  const error = url.searchParams.get("error");
  const errorDescription = url.searchParams.get("error_description");
  if (error) throw new Error(errorDescription || `Canva authorization was not completed (${error}).`);

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) throw new Error("Canva did not return the required authorization code and state.");
  pruneCanvaAuthorizationSessions();
  const session = canvaAuthorizationSessions.get(state);
  canvaAuthorizationSessions.delete(state);
  if (!session) throw new Error("The Canva authorization request expired. Start the connection again.");

  const token = await requestCanvaToken({
    grant_type: "authorization_code",
    code,
    code_verifier: session.codeVerifier,
    redirect_uri: session.redirectUri
  });
  canvaTokens = toCanvaTokenRecord(token);
  canvaTokens.displayName = await fetchCanvaDisplayName(canvaTokens.accessToken).catch(() => undefined);
  await persistCanvaTokens();
  writeCanvaCallbackHtml(response, true, canvaTokens.displayName ? `Connected as ${canvaTokens.displayName}.` : "Your Canva account is connected.");
}

async function getCanvaConnectionStatus(request: IncomingMessage): Promise<CanvaConnectionStatus> {
  await ensureCanvaTokenReady();
  const { clientId, clientSecret } = getCanvaCredentials();
  const configured = Boolean(clientId && clientSecret);
  if (!configured) {
    return {
      configured: false,
      connected: false,
      redirectUri: getCanvaRedirectUri(request),
      message: "Add Canva integration credentials to .env to enable one-click export."
    };
  }

  if (canvaTokens && canvaTokens.expiresAt <= Date.now() + 60_000) {
    try {
      await refreshCanvaToken();
    } catch {
      canvaTokens = undefined;
      await removeCanvaTokenFile();
    }
  }
  return {
    configured: true,
    connected: Boolean(canvaTokens?.accessToken),
    displayName: canvaTokens?.displayName,
    redirectUri: getCanvaRedirectUri(request),
    message: canvaTokens?.accessToken
      ? `Connected${canvaTokens.displayName ? ` as ${canvaTokens.displayName}` : ""}.`
      : "Ready to connect. You can choose Continue with Google on Canva's sign-in page."
  };
}

async function disconnectCanva(): Promise<void> {
  await ensureCanvaTokenReady();
  const token = canvaTokens?.refreshToken ?? canvaTokens?.accessToken;
  if (token) {
    const { clientId, clientSecret } = getCanvaCredentials();
    if (clientId && clientSecret) {
      const body = new URLSearchParams({ token });
      await fetch("https://api.canva.com/rest/v1/oauth/revoke", {
        method: "POST",
        headers: {
          "Authorization": `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body
      }).catch(() => undefined);
    }
  }
  canvaTokens = undefined;
  await removeCanvaTokenFile();
}

export async function exportGeneratedCandidatesToCanva(request: ExportRequest): Promise<CanvaExportResponse> {
  const accessToken = await getCanvaAccessToken();
  const { selected } = await resolveCandidatesForExport(request);
  if (selected.length === 0) throw new Error("No approved generated images are ready for Canva.");

  const assets: CanvaExportResponse["assets"] = [];
  for (const candidate of selected) {
    try {
      const source = path.resolve(candidate.filePath);
      if (!isInsideDirectory(source, getGeneratedRoot())) {
        throw new Error("Image is outside the generated output directory.");
      }
      const assetId = await uploadCanvaAsset(source, candidate.filename, accessToken);
      assets.push({ candidateId: candidate.candidateId, filename: candidate.filename, assetId, status: "success" });
    } catch (error) {
      assets.push({
        candidateId: candidate.candidateId,
        filename: candidate.filename,
        status: "failed",
        error: error instanceof Error ? error.message : "Upload failed."
      });
    }
  }
  const exportedCount = assets.filter((asset) => asset.status === "success").length;
  return { exportedCount, failedCount: assets.length - exportedCount, assets };
}

async function uploadCanvaAsset(filePath: string, filename: string, accessToken: string): Promise<string> {
  const data = await fs.readFile(filePath);
  if (data.byteLength >= 50 * 1024 * 1024) throw new Error("Canva accepts image files smaller than 50 MB.");
  const assetName = path.basename(filename, path.extname(filename)).slice(0, 50) || "bulkIMG export";
  const rateLimitWaitMs = Math.max(0, 2_050 - (Date.now() - lastCanvaUploadStartedAt));
  if (rateLimitWaitMs > 0) await sleep(rateLimitWaitMs);
  lastCanvaUploadStartedAt = Date.now();
  const response = await fetch("https://api.canva.com/rest/v1/asset-uploads", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${accessToken}`,
      "Content-Type": "application/octet-stream",
      "Asset-Upload-Metadata": JSON.stringify({ name_base64: Buffer.from(assetName, "utf8").toString("base64") })
    },
    body: data
  });
  const body = await readResponseBody(response);
  if (!response.ok) throw new Error(extractCanvaApiError(body, response.status, "Canva upload could not be started"));
  const jobId = typeof body.job?.id === "string" ? body.job.id : undefined;
  if (!jobId) throw new Error("Canva did not return an upload job ID.");
  if (body.job?.status === "success" && typeof body.job?.asset?.id === "string") return body.job.asset.id;

  for (let attempt = 0; attempt < 100; attempt += 1) {
    await sleep(600);
    const jobResponse = await fetch(`https://api.canva.com/rest/v1/asset-uploads/${encodeURIComponent(jobId)}`, {
      headers: { "Authorization": `Bearer ${accessToken}` }
    });
    const jobBody = await readResponseBody(jobResponse);
    if (!jobResponse.ok) throw new Error(extractCanvaApiError(jobBody, jobResponse.status, "Could not check Canva upload"));
    if (jobBody.job?.status === "success" && typeof jobBody.job?.asset?.id === "string") return jobBody.job.asset.id;
    if (jobBody.job?.status === "failed") {
      throw new Error(extractCanvaApiError(jobBody.job, undefined, "Canva could not import the image"));
    }
  }
  throw new Error("Canva did not finish importing the image within 60 seconds.");
}

async function getCanvaAccessToken(): Promise<string> {
  await ensureCanvaTokenReady();
  if (!canvaTokens) throw new Error("Connect your Canva account before exporting.");
  if (canvaTokens.expiresAt <= Date.now() + 60_000) await refreshCanvaToken();
  if (!canvaTokens?.accessToken) throw new Error("Connect your Canva account again.");
  return canvaTokens.accessToken;
}

async function refreshCanvaToken(): Promise<void> {
  if (!canvaTokens?.refreshToken) throw new Error("The Canva session expired. Connect your account again.");
  const token = await requestCanvaToken({ grant_type: "refresh_token", refresh_token: canvaTokens.refreshToken });
  const previous = canvaTokens;
  canvaTokens = {
    ...toCanvaTokenRecord(token),
    refreshToken: token.refresh_token || previous.refreshToken,
    displayName: previous.displayName
  };
  await persistCanvaTokens();
}

async function requestCanvaToken(parameters: Record<string, string>): Promise<Record<string, any>> {
  const { clientId, clientSecret } = getCanvaCredentials();
  if (!clientId || !clientSecret) throw new Error("Canva integration credentials are missing.");
  const response = await fetch("https://api.canva.com/rest/v1/oauth/token", {
    method: "POST",
    headers: {
      "Authorization": `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: new URLSearchParams(parameters)
  });
  const body = await readResponseBody(response);
  if (!response.ok || typeof body.access_token !== "string") {
    throw new Error(extractCanvaApiError(body, response.status, "Could not connect to Canva"));
  }
  return body;
}

function toCanvaTokenRecord(token: Record<string, any>): CanvaTokenRecord {
  return {
    accessToken: String(token.access_token),
    refreshToken: typeof token.refresh_token === "string" ? token.refresh_token : undefined,
    expiresAt: Date.now() + Math.max(60, Number(token.expires_in) || 14_400) * 1000,
    scope: typeof token.scope === "string" ? token.scope : undefined
  };
}

async function fetchCanvaDisplayName(accessToken: string): Promise<string | undefined> {
  const response = await fetch("https://api.canva.com/rest/v1/users/me/profile", {
    headers: { "Authorization": `Bearer ${accessToken}` }
  });
  if (!response.ok) return undefined;
  const body = await readResponseBody(response);
  return typeof body.profile?.display_name === "string" ? sanitizeHistoryText(body.profile.display_name) : undefined;
}

function getCanvaCredentials(): { clientId?: string; clientSecret?: string } {
  return {
    clientId: process.env.CANVA_CLIENT_ID?.trim(),
    clientSecret: process.env.CANVA_CLIENT_SECRET?.trim()
  };
}

function getCanvaRedirectUri(request: IncomingMessage): string {
  const configured = process.env.CANVA_REDIRECT_URI?.trim();
  if (configured) return configured;
  const host = request.headers.host || "127.0.0.1:5173";
  return `http://${host}/api/canva/oauth/callback`;
}

function pruneCanvaAuthorizationSessions(now = Date.now()): void {
  for (const [state, session] of canvaAuthorizationSessions) {
    if (now - session.createdAt > 10 * 60 * 1000) canvaAuthorizationSessions.delete(state);
  }
}

function getCanvaTokenPath(): string {
  return path.join(getGeneratedRoot(), ".canva-connection.json");
}

async function ensureCanvaTokenReady(): Promise<void> {
  if (!canvaTokenReady) {
    canvaTokenReady = (async () => {
      try {
        const stored = JSON.parse(await fs.readFile(getCanvaTokenPath(), "utf8")) as Partial<CanvaTokenRecord>;
        if (typeof stored.accessToken === "string" && typeof stored.expiresAt === "number") {
          canvaTokens = stored as CanvaTokenRecord;
        }
      } catch {
        canvaTokens = undefined;
      }
    })();
  }
  await canvaTokenReady;
}

async function persistCanvaTokens(): Promise<void> {
  if (!canvaTokens) return;
  const tokenPath = getCanvaTokenPath();
  await fs.mkdir(path.dirname(tokenPath), { recursive: true });
  await atomicWriteJson(tokenPath, canvaTokens);
  await fs.chmod(tokenPath, 0o600).catch(() => undefined);
}

async function removeCanvaTokenFile(): Promise<void> {
  await fs.rm(getCanvaTokenPath(), { force: true }).catch(() => undefined);
}

function extractCanvaApiError(body: Record<string, any>, status: number | undefined, fallback: string): string {
  const detail = body.error?.message ?? body.error_description ?? body.message ?? body.error?.code ?? body.error;
  return `${status ? `HTTP ${status}: ` : ""}${typeof detail === "string" && detail ? detail : fallback}.`;
}

function writeCanvaCallbackHtml(response: ServerResponse, success: boolean, message: string): void {
  const safeMessage = escapeHtml(message);
  const payload = JSON.stringify({ type: "bulkimg:canva-connection", success, message }).replace(/</gu, "\\u003c");
  response.statusCode = success ? 200 : 400;
  response.setHeader("Content-Type", "text/html; charset=utf-8");
  response.end(`<!doctype html><html><head><meta charset="utf-8"><title>Canva connection</title><style>body{font:16px system-ui;background:#111827;color:#f9fafb;display:grid;place-items:center;min-height:100vh;margin:0}.card{max-width:520px;padding:32px;border:1px solid #374151;border-radius:20px;background:#1f2937}a{color:#67e8f9}</style></head><body><main class="card"><h1>${success ? "Canva connected" : "Could not connect Canva"}</h1><p>${safeMessage}</p><p>You can close this window and return to bulkIMG.</p><a href="/">Return to bulkIMG</a></main><script>if(window.opener){window.opener.postMessage(${payload},window.location.origin);setTimeout(()=>window.close(),700)}</script></body></html>`);
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/gu, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
  })[character] ?? character);
}

export function createExportDestinationToken(destinationPath: string, now = Date.now()): string {
  const validated = validateExportDestinationPath(destinationPath);
  pruneExportDestinationTokens(now);
  const token = `destination_${randomUUID()}`;
  exportDestinationTokens.set(token, { destinationPath: validated, createdAt: now });
  return token;
}

export function validateExportDestinationPath(destinationPath: string): string {
  if (!destinationPath.trim()) throw new Error("Export destination is required.");
  if (destinationPath.includes("\0")) throw new Error("Export destination is invalid.");
  if (destinationPath.split(/[\\/]+/u).includes("..")) {
    throw new Error("Export destination must not contain path traversal segments.");
  }
  if (!path.isAbsolute(destinationPath)) throw new Error("Export destination must be an absolute folder path.");
  const resolved = path.resolve(destinationPath);
  return resolved;
}

function resolveExportDestinationToken(token: string): string {
  pruneExportDestinationTokens();
  const destination = exportDestinationTokens.get(token);
  if (!destination) throw new Error("Export destination is invalid or expired. Choose an export folder again.");
  return destination.destinationPath;
}

function pruneExportDestinationTokens(now = Date.now()): void {
  const maxAgeMs = 15 * 60 * 1000;
  for (const [token, destination] of exportDestinationTokens) {
    if (now - destination.createdAt > maxAgeMs) exportDestinationTokens.delete(token);
  }
}

async function chooseExportDestination(): Promise<ChooseExportDestinationResponse> {
  const selected = await openNativeFolderPicker();
  if (!selected) return { cancelled: true };
  const destinationPath = validateExportDestinationPath(selected);
  const destinationPathOrToken = createExportDestinationToken(destinationPath);
  return { cancelled: false, destinationPath, destinationPathOrToken };
}

async function openNativeFolderPicker(): Promise<string | undefined> {
  try {
    if (process.platform === "win32") {
      const script = [
        "Add-Type -AssemblyName System.Windows.Forms",
        "$dialog = New-Object System.Windows.Forms.FolderBrowserDialog",
        "$dialog.Description = 'Choose where AURORA should create the export folder'",
        "$dialog.ShowNewFolderButton = $true",
        "if ($dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { [Console]::Out.WriteLine($dialog.SelectedPath) }"
      ].join("; ");
      const { stdout } = await execFileAsync("powershell.exe", ["-NoProfile", "-Sta", "-ExecutionPolicy", "Bypass", "-Command", script], { timeout: 5 * 60 * 1000 });
      return stdout.trim() || undefined;
    }

    if (process.platform === "darwin") {
      const { stdout } = await execFileAsync("osascript", ["-e", "POSIX path of (choose folder with prompt \"Choose export folder\")"], { timeout: 5 * 60 * 1000 });
      return stdout.trim() || undefined;
    }

    const { stdout } = await execFileAsync("zenity", ["--file-selection", "--directory", "--title=Choose export folder"], { timeout: 5 * 60 * 1000 });
    return stdout.trim() || undefined;
  } catch (error) {
    if (isNativePickerCancel(error)) return undefined;
    throw error;
  }
}

function isNativePickerCancel(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: unknown; stderr?: unknown };
  return candidate.code === 1 && String(candidate.stderr ?? "").toLowerCase().includes("cancel");
}

async function openExportFolder(exportId: string, input?: { destinationPath?: string }): Promise<void> {
  const record = completedExports.get(exportId);
  const outputDir = validateExportDestinationPath(record?.outputDir ?? input?.destinationPath ?? "");
  const stat = await fs.stat(outputDir);
  if (!stat.isDirectory()) throw new Error("Export destination is not a folder.");

  if (process.platform === "win32") {
    await execFileAsync("explorer.exe", [outputDir]);
    return;
  }
  if (process.platform === "darwin") {
    await execFileAsync("open", [outputDir]);
    return;
  }
  await execFileAsync("xdg-open", [outputDir]);
}

function isExportableCandidate(candidate: Pick<GeneratedCandidate, "status">, includeOnlyApproved: boolean, includeUnreviewed: boolean): boolean {
  if (candidate.status === "rejected") return false;
  if (candidate.status === "approved" || candidate.status === "exported") return true;
  if (includeOnlyApproved) return false;
  return includeUnreviewed && candidate.status === "generated";
}

function selectExportVariantPerAsset(candidates: GeneratedCandidate[]): GeneratedCandidate[] {
  const grouped = new Map<string, GeneratedCandidate[]>();
  for (const candidate of candidates) {
    const key = candidate.sourceAssetId ?? candidate.assetRequestId;
    grouped.set(key, [...(grouped.get(key) ?? []), candidate]);
  }

  return [...grouped.values()].map((group) => {
    const approved = group
      .filter((candidate) => candidate.status === "approved" || candidate.status === "exported")
      .sort(compareCandidateVersionsDesc)[0];
    return approved ?? [...group].sort(compareCandidateVersionsDesc)[0]!;
  });
}

function compareCandidateVersionsDesc(a: GeneratedCandidate, b: GeneratedCandidate): number {
  return (b.version ?? 1) - (a.version ?? 1) || b.generatedAt.localeCompare(a.generatedAt);
}

async function ensureWritableExportDestination(destinationPath: string): Promise<void> {
  await fs.mkdir(destinationPath, { recursive: true });
  const stat = await fs.stat(destinationPath);
  if (!stat.isDirectory()) throw new Error("Export destination is not a folder.");
}

async function nextAvailableExportPath(destinationPath: string, filename: string): Promise<string> {
  const safeName = sanitizeFileName(path.basename(filename));
  const parsed = path.parse(safeName);
  const extension = parsed.ext || ".png";
  const baseName = parsed.name || "asset";
  for (let attempt = 1; attempt < 10_000; attempt += 1) {
    const candidateName = attempt === 1 ? `${baseName}${extension}` : `${baseName}_${attempt}${extension}`;
    const candidatePath = path.join(destinationPath, candidateName);
    if (!isInsideDirectory(candidatePath, destinationPath)) throw new Error("Export filename resolved outside the destination folder.");
    try {
      await fs.access(candidatePath);
    } catch {
      return candidatePath;
    }
  }
  throw new Error(`Could not find an available filename for ${safeName}.`);
}

async function nextAvailableExportDirectory(parentDestinationPath: string, folderName: string): Promise<string> {
  const baseName = sanitizeExportFolderName(folderName) || "aurora-assets";
  for (let attempt = 1; attempt < 1000; attempt += 1) {
    const candidateName = attempt === 1 ? baseName : `${baseName}_${attempt}`;
    const candidatePath = path.join(parentDestinationPath, candidateName);
    if (!isInsideDirectory(candidatePath, parentDestinationPath)) throw new Error("Export folder resolved outside the destination folder.");
    try {
      await fs.access(candidatePath);
    } catch {
      return candidatePath;
    }
  }
  throw new Error("Could not create a unique export folder name.");
}

function buildReadableExportFolderName(input: {
  exportId: string;
  run?: GenerationRunDetail["run"];
  candidates: GeneratedCandidate[];
  createdAt: Date;
}): string {
  const date = input.createdAt.toISOString().slice(0, 10);
  const count = input.candidates.length || "no";
  const label = buildExportContentLabel(input.run, input.candidates);
  const shortId = input.exportId.replace(/^export_/u, "").slice(0, 8);
  return `${date}_${label}_${count}-assets_${shortId}`;
}

function buildExportContentLabel(run: GenerationRunDetail["run"] | undefined, candidates: GeneratedCandidate[]): string {
  const namedSource = [run?.displayName, run?.sourceName]
    .map((value) => sanitizeExportFolderName(stripKnownExtension(value ?? "")))
    .find((value) => value && !/^run-[a-z0-9-]+$/u.test(value));
  if (namedSource) return namedSource;

  const category = mostCommonFolderToken(candidates.map((candidate) => candidate.category));
  const section = mostCommonFolderToken(candidates.map((candidate) => candidate.section));
  if (category && section && category !== section) return `${category}-${section}`;
  if (category || section) return category ?? section!;

  const filenameTokens = collectFilenameTokens(candidates);
  if (filenameTokens.length > 0) return filenameTokens.slice(0, 3).join("-");

  const promptToken = sanitizeExportFolderName(run?.promptPreview ?? candidates[0]?.prompt ?? "");
  return promptToken ? promptToken.split("-").slice(0, 4).join("-") : "aurora-assets";
}

function mostCommonFolderToken(values: Array<string | undefined>): string | undefined {
  const counts = new Map<string, number>();
  for (const value of values) {
    const token = sanitizeExportFolderName(value ?? "");
    if (!token) continue;
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
}

function collectFilenameTokens(candidates: GeneratedCandidate[]): string[] {
  const counts = new Map<string, number>();
  const ignored = new Set(["asset", "image", "img", "png", "jpg", "jpeg", "webp", "final", "new"]);
  for (const candidate of candidates) {
    const stem = stripKnownExtension(candidate.sourceFilename ?? candidate.filename);
    for (const token of sanitizeExportFolderName(stem).split("-")) {
      if (token.length < 3 || ignored.has(token) || /^v?\d+$/u.test(token)) continue;
      counts.set(token, (counts.get(token) ?? 0) + 1);
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([token]) => token);
}

function stripKnownExtension(value: string): string {
  return value.replace(/\.(csv|tsv|txt|json|png|jpe?g|webp)$/iu, "");
}

function sanitizeExportFolderName(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-+|-+$/gu, "")
    .replace(/-{2,}/gu, "-")
    .slice(0, 72);
}

export async function persistCompareResultForDownload(
  resultId: string,
  input: CompareResultPersistRequest,
  generatedRoot = getGeneratedRoot()
): Promise<CompareResultPersistResponse> {
  const safeResultId = sanitizeIdentifier(resultId);
  if (!safeResultId || safeResultId !== resultId) throw new Error("Invalid compare result id.");
  if (!input.imageUrl?.trim()) throw new Error("This compare result has no downloadable image.");
  if (!isApiProviderId(input.providerId)) throw new Error("A valid provider is required.");
  if (!input.compareRunId?.trim() || !input.assetId?.trim() || !input.filename?.trim()) {
    throw new Error("Compare result metadata is incomplete.");
  }

  const records = await readCompareResults(generatedRoot);
  const existing = records.find((record) => record.resultId === safeResultId);
  if (existing) return toComparePersistResponse(existing);

  const candidateId = `compare_candidate_${randomUUID()}`;
  const downloadedFilename = buildCompareDownloadFileName(input.filename, input.providerId, input.compareRunId);
  const fileName = `${sanitizeFileName(path.basename(downloadedFilename, ".png"))}_${candidateId.slice(-8)}.png`;
  const filePath = path.join(compareImagesDirectory(generatedRoot), fileName);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await writeImageUrlToFile(input.imageUrl, filePath, generatedRoot);
  const record: ComparePersistedResult = {
    resultId: safeResultId,
    candidateId,
    compareRunId: sanitizeHistoryText(input.compareRunId),
    sourceType: input.sourceType,
    assetId: sanitizeHistoryText(input.assetId),
    csvRowNumber: Number.isFinite(input.csvRowNumber) ? input.csvRowNumber : undefined,
    providerId: input.providerId,
    model: sanitizeHistoryText(input.model),
    originalFilename: sanitizeHistoryText(input.filename),
    downloadedFilename,
    filePath,
    imageUrl: `/api/generated/${path.relative(generatedRoot, filePath).split(path.sep).join("/")}`,
    createdAt: new Date().toISOString()
  };
  await writeCompareResults([...records, record], generatedRoot);
  return toComparePersistResponse(record);
}

export function buildCompareDownloadFileName(filename: string, providerId: ApiProviderId, compareRunId: string): string {
  const safeFilename = sanitizeHistoryText(filename);
  const base = sanitizeFileName(path.basename(safeFilename, path.extname(safeFilename)));
  const provider = sanitizeFileName(providerId);
  const runSuffix = sanitizeFileName(sanitizeHistoryText(compareRunId).replace(/^compare_/u, "")).slice(0, 18) || "run";
  return `${base}.${provider}.compare-${runSuffix}.png`;
}

export async function getCompareDownloadEvents(generatedRoot = getGeneratedRoot()): Promise<CompareDownloadEvent[]> {
  try {
    const text = await fs.readFile(compareEventsPath(generatedRoot), "utf8");
    return text.split(/\r?\n/u).filter(Boolean).map((line) => JSON.parse(line) as CompareDownloadEvent);
  } catch {
    return [];
  }
}

export async function clearCompareDownloadHistory(generatedRoot = getGeneratedRoot()): Promise<boolean> {
  try {
    await fs.rm(compareRootDirectory(generatedRoot), { recursive: true, force: true });
    return true;
  } catch {
    return false;
  }
}

export async function resolveDownloadCandidate(candidateId: string, generatedRoot = getGeneratedRoot()): Promise<ComparePersistedResult | undefined> {
  const safeCandidateId = sanitizeIdentifier(candidateId);
  if (!safeCandidateId || safeCandidateId !== candidateId) return undefined;
  const records = await readCompareResults(generatedRoot);
  const record = records.find((item) => item.candidateId === safeCandidateId);
  if (!record) return undefined;
  const resolved = path.resolve(record.filePath);
  if (!isInsideDirectory(resolved, generatedRoot)) return undefined;
  return { ...record, filePath: resolved };
}

async function downloadCandidateById(candidateId: string, response: ServerResponse): Promise<void> {
  const compareRecord = await resolveDownloadCandidate(candidateId);
  if (compareRecord) {
    const data = await fs.readFile(compareRecord.filePath);
    await recordCompareResultDownload(candidateId);
    response.statusCode = 200;
    response.setHeader("Content-Type", "image/png");
    response.setHeader("Content-Disposition", `attachment; filename="${compareRecord.downloadedFilename.replace(/"/gu, "")}"`);
    response.end(data);
    return;
  }

  const located = await runStore.findCandidate(candidateId);
  const candidate = located?.candidate;
  if (!candidate?.filePath) throw new Error("Download candidate not found.");
  const filePath = path.resolve(candidate.filePath);
  if (!isInsideDirectory(filePath, getGeneratedRoot())) throw new Error("Download candidate is outside generated storage.");
  const fileName = sanitizeFileName(`${path.basename(candidate.filename, path.extname(candidate.filename))}.${candidate.providerId}.v${candidate.version ?? 1}.png`);
  const data = await fs.readFile(filePath);
  response.statusCode = 200;
  response.setHeader("Content-Type", "image/png");
  response.setHeader("Content-Disposition", `attachment; filename="${fileName.replace(/"/gu, "")}"`);
  response.end(data);
}

async function appendCompareDownloadEvent(record: ComparePersistedResult, generatedRoot = getGeneratedRoot()): Promise<CompareDownloadEvent> {
  const downloadedAt = new Date().toISOString();
  const item: CompareDownloadEvent = {
    eventId: `event_${randomUUID()}`,
    actionType: "download_compare_result",
    compareRunId: sanitizeHistoryText(record.compareRunId),
    sourceType: record.sourceType,
    assetId: sanitizeHistoryText(record.assetId),
    csvRowNumber: Number.isFinite(record.csvRowNumber) ? record.csvRowNumber : undefined,
    candidateId: record.candidateId,
    compareResultId: record.resultId,
    providerId: record.providerId,
    originalFilename: sanitizeHistoryText(record.originalFilename),
    downloadedFilename: sanitizeHistoryText(record.downloadedFilename),
    downloadedAt
  };
  await fs.mkdir(compareRootDirectory(generatedRoot), { recursive: true });
  await fs.appendFile(compareEventsPath(generatedRoot), `${JSON.stringify(item)}\n`, "utf8");
  return item;
}

export async function recordCompareResultDownload(candidateId: string, generatedRoot = getGeneratedRoot()): Promise<CompareDownloadEvent> {
  const record = await resolveDownloadCandidate(candidateId, generatedRoot);
  if (!record) throw new Error("Download candidate not found.");
  return appendCompareDownloadEvent(record, generatedRoot);
}

async function readCompareResults(generatedRoot: string): Promise<ComparePersistedResult[]> {
  try {
    return JSON.parse(await fs.readFile(compareResultsPath(generatedRoot), "utf8")) as ComparePersistedResult[];
  } catch {
    return [];
  }
}

async function writeCompareResults(records: ComparePersistedResult[], generatedRoot: string): Promise<void> {
  await fs.mkdir(compareRootDirectory(generatedRoot), { recursive: true });
  await atomicWriteJson(compareResultsPath(generatedRoot), records.map((record) => ({
    ...record,
    compareRunId: sanitizeHistoryText(record.compareRunId),
    sourceType: record.sourceType,
    assetId: sanitizeHistoryText(record.assetId),
    model: sanitizeHistoryText(record.model),
    originalFilename: sanitizeHistoryText(record.originalFilename),
    downloadedFilename: sanitizeHistoryText(record.downloadedFilename)
  })));
}

function toComparePersistResponse(record: ComparePersistedResult): CompareResultPersistResponse {
  return {
    resultId: record.resultId,
    candidateId: record.candidateId,
    imageUrl: record.imageUrl,
    filePath: record.filePath,
    downloadUrl: `/api/download/candidates/${encodeURIComponent(record.candidateId)}`,
    downloadedFilename: record.downloadedFilename
  };
}

function compareRootDirectory(generatedRoot: string): string {
  return path.join(generatedRoot, "compare");
}

function compareImagesDirectory(generatedRoot: string): string {
  return path.join(compareRootDirectory(generatedRoot), "images");
}

function compareResultsPath(generatedRoot: string): string {
  return path.join(compareRootDirectory(generatedRoot), "results.json");
}

function compareEventsPath(generatedRoot: string): string {
  return path.join(compareRootDirectory(generatedRoot), "events.jsonl");
}

export function selectLatestCandidatePerAsset(candidates: GeneratedCandidate[]): GeneratedCandidate[] {
  const byAsset = new Map<string, GeneratedCandidate>();
  for (const candidate of candidates) {
    const key = candidate.sourceAssetId ?? candidate.assetRequestId;
    const current = byAsset.get(key);
    if (!current || (candidate.version ?? 1) > (current.version ?? 1)) byAsset.set(key, candidate);
  }
  return [...byAsset.values()];
}

export function buildExportManifestForRun(input: {
  exportId: string;
  runId?: string;
  generatedAt: string;
  approvedOnly: boolean;
  includeUnreviewed?: boolean;
  outputDir?: string;
  skippedCount?: number;
  files: string[];
  candidates: GeneratedCandidate[];
}): Record<string, unknown> {
  return {
    exportId: input.exportId,
    runId: input.runId,
    generatedAt: input.generatedAt,
    approvedOnly: input.approvedOnly,
    includeUnreviewed: Boolean(input.includeUnreviewed),
    outputDir: input.outputDir,
    fileCount: input.files.length,
    exportedCount: input.files.length,
    skippedCount: input.skippedCount ?? 0,
    files: input.files.map((filePath, index) => ({
      filename: path.basename(filePath),
      exportedFilename: path.basename(filePath),
      path: filePath,
      candidateId: input.candidates[index]?.candidateId,
      version: input.candidates[index]?.version,
      sourceAssetId: input.candidates[index]?.sourceAssetId ?? input.candidates[index]?.assetRequestId,
      rootCandidateId: input.candidates[index]?.rootCandidateId,
      sourceType: input.candidates[index]?.sourceType,
      parentCandidateId: input.candidates[index]?.parentCandidateId,
      actionType: input.candidates[index]?.actionType,
      refinementMode: input.candidates[index]?.refinementMode
    }))
  };
}

async function generateOpenAiImage(prompt: string, key: string, started: number): Promise<ProviderGenerationResult> {
  const model = getProviderModel("chatgpt");
  const response = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      prompt,
      size: process.env.OPENAI_IMAGE_SIZE ?? "1024x1024",
      quality: process.env.OPENAI_IMAGE_QUALITY ?? "low"
    })
  });
  const body = await readResponseBody(response);
  if (!response.ok) return failed("chatgpt", body, started, response.status, model);
  const image = body?.data?.[0];
  const b64 = typeof image?.b64_json === "string" ? image.b64_json : undefined;
  const url = typeof image?.url === "string" ? image.url : undefined;
  if (!b64 && !url) return failed("chatgpt", { error: "OpenAI returned no image data." }, started, undefined, model);
  return {
    providerId: "chatgpt",
    status: "success",
    model,
    imageUrl: b64 ? `data:image/png;base64,${b64}` : url,
    durationMs: Date.now() - started
  };
}

async function editOpenAiImage(
  prompt: string,
  image: Buffer,
  mimeType: string,
  filename: string,
  key: string,
  started: number
): Promise<ProviderGenerationResult> {
  const model = getProviderModel("chatgpt");
  const form = new FormData();
  form.append("model", model);
  form.append("prompt", prompt);
  form.append("image", new Blob([Uint8Array.from(image)], { type: mimeType }), filename);
  form.append("size", process.env.OPENAI_IMAGE_SIZE ?? "1024x1024");
  form.append("quality", process.env.OPENAI_IMAGE_QUALITY ?? "low");
  const response = await fetch("https://api.openai.com/v1/images/edits", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}` },
    body: form
  });
  const body = await readResponseBody(response);
  if (!response.ok) return failed("chatgpt", body, started, response.status, model, "OpenAI image edit failed");
  const output = body?.data?.[0];
  const b64 = typeof output?.b64_json === "string" ? output.b64_json : undefined;
  const url = typeof output?.url === "string" ? output.url : undefined;
  if (!b64 && !url) return failed("chatgpt", body, started, undefined, model, "OpenAI returned no edited image data");
  return {
    providerId: "chatgpt",
    status: "success",
    model,
    imageUrl: b64 ? `data:image/png;base64,${b64}` : url,
    durationMs: Date.now() - started
  };
}

async function generateGeminiImage(prompt: string, key: string, started: number): Promise<ProviderGenerationResult> {
  const models = getGeminiModelCandidates();
  let lastFailure: ProviderGenerationResult | undefined;
  for (const model of models) {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: {
        "x-goog-api-key": key,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseModalities: ["IMAGE"]
        }
      })
    });
    const body = await readResponseBody(response);
    if (!response.ok) {
      lastFailure = failed("gemini", body, started, response.status, model);
      if (!shouldTryNextGeminiModel(lastFailure.error ?? "", response.status)) return lastFailure;
      continue;
    }
    const inlineData = findGeminiInlineData(body);
    if (!inlineData?.data) {
      lastFailure = failed("gemini", body, started, undefined, model, "Gemini returned no image data");
      continue;
    }
    return {
      providerId: "gemini",
      status: "success",
      model,
      imageUrl: `data:${inlineData.mimeType ?? inlineData.mime_type ?? "image/png"};base64,${inlineData.data}`,
      durationMs: Date.now() - started
    };
  }
  return lastFailure ?? failed("gemini", { error: "Gemini returned no image data." }, started, undefined, getProviderModel("gemini"));
}

async function editGeminiImage(
  prompt: string,
  image: Buffer,
  mimeType: string,
  key: string,
  started: number
): Promise<ProviderGenerationResult> {
  const models = getGeminiModelCandidates();
  let lastFailure: ProviderGenerationResult | undefined;
  for (const model of models) {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: {
        "x-goog-api-key": key,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        contents: [{
          parts: [
            { inlineData: { mimeType, data: image.toString("base64") } },
            { text: prompt }
          ]
        }],
        generationConfig: { responseModalities: ["IMAGE"] }
      })
    });
    const body = await readResponseBody(response);
    if (!response.ok) {
      lastFailure = failed("gemini", body, started, response.status, model, "Gemini image edit failed");
      if (!shouldTryNextGeminiModel(lastFailure.error ?? "", response.status)) return lastFailure;
      continue;
    }
    const inlineData = findGeminiInlineData(body);
    if (!inlineData?.data) {
      lastFailure = failed("gemini", body, started, undefined, model, "Gemini returned no edited image data");
      continue;
    }
    return {
      providerId: "gemini",
      status: "success",
      model,
      imageUrl: `data:${inlineData.mimeType ?? inlineData.mime_type ?? "image/png"};base64,${inlineData.data}`,
      durationMs: Date.now() - started
    };
  }
  return lastFailure ?? failed("gemini", { error: "Gemini returned no edited image data." }, started);
}

function findGeminiInlineData(body: Record<string, any>): { data?: string; mimeType?: string; mime_type?: string } | undefined {
  const parts = body?.candidates?.flatMap((candidate: { content?: { parts?: Array<Record<string, any>> } }) => candidate.content?.parts ?? []) ?? [];
  return parts.find((part: Record<string, any>) => part.inlineData?.data || part.inline_data?.data)?.inlineData
    ?? parts.find((part: Record<string, any>) => part.inlineData?.data || part.inline_data?.data)?.inline_data;
}

function shouldTryNextGeminiModel(message: string, httpStatus?: number): boolean {
  const lower = message.toLowerCase();
  if (httpStatus === 404) return true;
  if (httpStatus === 400 && (lower.includes("not found") || lower.includes("not supported") || lower.includes("unsupported"))) return true;
  return false;
}

function getGeminiModelCandidates(): string[] {
  const configured = getProviderModel("gemini");
  return Array.from(new Set([
    configured,
    "gemini-3.1-flash-image",
    "gemini-2.5-flash-image",
    "gemini-3.1-flash-image-preview"
  ].filter(Boolean)));
}

async function generateGrokImage(prompt: string, key: string, started: number): Promise<ProviderGenerationResult> {
  const model = getProviderModel("grok");
  const response = await fetch("https://api.x.ai/v1/images/generations", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      prompt,
      response_format: "b64_json",
      aspect_ratio: "1:1"
    })
  });
  const body = await readResponseBody(response);
  if (!response.ok) return failed("grok", body, started, response.status, model);
  const image = body?.data?.[0];
  const b64 = typeof image?.b64_json === "string" ? image.b64_json : undefined;
  const url = typeof image?.url === "string" ? image.url : undefined;
  if (!b64 && !url) return failed("grok", { error: "Grok returned no image data." }, started, undefined, model);
  return {
    providerId: "grok",
    status: "success",
    model,
    imageUrl: b64 ? `data:image/png;base64,${b64}` : url,
    durationMs: Date.now() - started
  };
}

async function generateLeonardoImage(prompt: string, key: string, started: number): Promise<ProviderGenerationResult> {
  const model = getProviderModel("leonardo");
  const response = await fetch("https://cloud.leonardo.ai/api/rest/v1/generations", {
    method: "POST",
    headers: {
      accept: "application/json",
      authorization: `Bearer ${key}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      modelId: model,
      prompt,
      width: Number(process.env.LEONARDO_IMAGE_WIDTH ?? 1024),
      height: Number(process.env.LEONARDO_IMAGE_HEIGHT ?? 1024),
      num_images: 1,
      alchemy: process.env.LEONARDO_ALCHEMY === "false" ? false : true,
      public: process.env.LEONARDO_PUBLIC === "true",
      presetStyle: process.env.LEONARDO_PRESET_STYLE ?? "DYNAMIC"
    })
  });
  const body = await readResponseBody(response);
  if (!response.ok) return failed("leonardo", body, started, response.status, model);
  const generationId = extractLeonardoGenerationId(body);
  if (!generationId) return failed("leonardo", body, started, undefined, model, "Leonardo returned no generation id");

  const pollResult = await pollLeonardoGeneration(generationId, key, started, model);
  return pollResult;
}

async function pollLeonardoGeneration(generationId: string, key: string, started: number, model: string): Promise<ProviderGenerationResult> {
  const pollIntervalMs = Number(process.env.LEONARDO_POLL_INTERVAL_MS ?? 1500);
  const timeoutMs = Number(process.env.LEONARDO_GENERATION_TIMEOUT_MS ?? 120000);
  const deadline = Date.now() + timeoutMs;
  let lastBody: Record<string, any> = {};

  while (Date.now() < deadline) {
    await sleep(pollIntervalMs);
    const response = await fetch(`https://cloud.leonardo.ai/api/rest/v1/generations/${encodeURIComponent(generationId)}`, {
      headers: {
        accept: "application/json",
        authorization: `Bearer ${key}`
      }
    });
    const body = await readResponseBody(response);
    lastBody = body;
    if (!response.ok) return failed("leonardo", body, started, response.status, model);

    const status = extractLeonardoGenerationStatus(body);
    const imageUrl = extractLeonardoImageUrl(body);
    if (imageUrl) {
      return {
        providerId: "leonardo",
        status: "success",
        model,
        resultId: generationId,
        imageUrl,
        durationMs: Date.now() - started
      };
    }
    if (status === "FAILED") return failed("leonardo", body, started, undefined, model, "Leonardo generation failed");
  }

  return failed("leonardo", lastBody, started, undefined, model, `Leonardo generation timed out after ${timeoutMs}ms`);
}

function extractLeonardoGenerationId(body: Record<string, any>): string | undefined {
  const candidates = [
    body?.sdGenerationJob?.generationId,
    body?.generationId,
    body?.id,
    body?.data?.generationId,
    body?.generations_by_pk?.id
  ];
  return candidates.find((value): value is string => typeof value === "string" && value.trim().length > 0);
}

function extractLeonardoGenerationStatus(body: Record<string, any>): string | undefined {
  const status = body?.generations_by_pk?.status ?? body?.status ?? body?.data?.status;
  return typeof status === "string" ? status.toUpperCase() : undefined;
}

function extractLeonardoImageUrl(body: Record<string, any>): string | undefined {
  const images = body?.generations_by_pk?.generated_images ?? body?.generated_images ?? body?.data?.generated_images ?? body?.images;
  if (!Array.isArray(images)) return undefined;
  const first = images.find((image: { url?: unknown }) => typeof image?.url === "string" && image.url);
  return typeof first?.url === "string" ? first.url : undefined;
}

async function generateStabilityImage(prompt: string, key: string, started: number): Promise<ProviderGenerationResult> {
  const model = getProviderModel("stability");
  const outputFormat = process.env.STABILITY_OUTPUT_FORMAT ?? "png";
  const form = new FormData();
  form.append("prompt", prompt);
  form.append("model", model);
  form.append("output_format", outputFormat);
  form.append("aspect_ratio", process.env.STABILITY_ASPECT_RATIO ?? "1:1");

  const negativePrompt = process.env.STABILITY_NEGATIVE_PROMPT;
  if (negativePrompt) form.append("negative_prompt", negativePrompt);
  const seed = process.env.STABILITY_SEED;
  if (seed) form.append("seed", seed);

  const response = await fetch("https://api.stability.ai/v2beta/stable-image/generate/sd3", {
    method: "POST",
    headers: {
      authorization: `Bearer ${key}`,
      accept: "application/json"
    },
    body: form
  });
  const body = await readResponseBody(response);
  if (!response.ok) return failed("stability", body, started, response.status, model);

  const imageBase64 = typeof body.image === "string" ? body.image : typeof body.artifacts?.[0]?.base64 === "string" ? body.artifacts[0].base64 : undefined;
  const finishReason = typeof body.finish_reason === "string" ? body.finish_reason : typeof body.artifacts?.[0]?.finishReason === "string" ? body.artifacts[0].finishReason : undefined;
  if (!imageBase64) return failed("stability", body, started, undefined, model, finishReason ? `Stability returned no image data: ${finishReason}` : "Stability returned no image data");

  return {
    providerId: "stability",
    status: "success",
    model,
    imageUrl: `data:image/${outputFormat};base64,${imageBase64}`,
    durationMs: Date.now() - started
  };
}

function failed(providerId: ApiProviderId, body: unknown, started: number, httpStatus?: number, model = getProviderModel(providerId), fallback?: string): ProviderGenerationResult {
  return {
    providerId,
    status: "failed",
    model,
    error: extractProviderError(body, httpStatus, fallback ?? `${formatProviderName(providerId)} generation failed`),
    durationMs: Date.now() - started
  };
}

function classifyStatusFromError(body: unknown): ProviderStatus["status"] {
  return classifyStatusFromMessage(extractProviderError(body).toLowerCase());
}

export function classifyStatusFromMessage(message: string): ProviderStatus["status"] {
  const lower = message.toLowerCase();
  const quotaTerms = [
    "quota",
    "rate limit",
    "too many requests",
    "resource_exhausted",
    "http 429",
    "billing",
    "prepayment",
    "credits are depleted",
    "payment required"
  ];
  if (quotaTerms.some((term) => lower.includes(term))) return "quota_blocked";
  return "failed_probe";
}

function classifyStatusFromProviderFailure(providerId: ApiProviderId, message: string): ProviderStatus["status"] {
  const baseStatus = classifyStatusFromMessage(message);
  if (baseStatus === "quota_blocked" || providerId !== "gemini") return baseStatus;
  const lower = message.toLowerCase();
  const hardFailures = ["missing", "api key", "permission", "forbidden", "unauthorized", "invalid", "access"];
  if (hardFailures.some((term) => lower.includes(term))) return "failed_probe";
  return "key_present_unverified";
}

function getProviderKey(providerId: ApiProviderId): string | undefined {
  for (const name of providerDefaults[providerId].envNames) {
    if (process.env[name]) return process.env[name];
  }
  return undefined;
}

function getProviderModel(providerId: ApiProviderId): string {
  if (providerId === "chatgpt") return process.env.OPENAI_IMAGE_MODEL ?? providerDefaults.chatgpt.model;
  if (providerId === "gemini") return process.env.GEMINI_IMAGE_MODEL ?? process.env.GEMINI_MODEL ?? process.env.GOOGLE_GEMINI_MODEL ?? providerDefaults.gemini.model;
  if (providerId === "grok") return process.env.XAI_IMAGE_MODEL ?? process.env.GROK_IMAGE_MODEL ?? process.env.XAI_MODEL ?? providerDefaults.grok.model;
  if (providerId === "stability") return process.env.STABILITY_MODEL ?? process.env.STABILITY_IMAGE_MODEL ?? providerDefaults.stability.model;
  return process.env.LEONARDO_MODEL_ID ?? providerDefaults.leonardo.model;
}

function isApiProviderId(value: string): value is ApiProviderId {
  return value === "gemini" || value === "chatgpt" || value === "grok" || value === "leonardo" || value === "stability";
}

function isRuntimeAssetReady(asset: RuntimeAssetRequest): boolean {
  return Boolean(asset.assetRequestId?.trim() && asset.filename?.trim() && asset.prompt?.trim());
}

function getGeneratedRoot(): string {
  return path.join(getWorkspaceRoot(), "generated");
}

function getExportsRoot(): string {
  return path.join(getWorkspaceRoot(), "exports");
}

function getWorkspaceRoot(): string {
  let current = path.resolve(process.cwd());
  for (;;) {
    if (existsSync(path.join(current, "pnpm-workspace.yaml"))) return current;
    const parent = path.dirname(current);
    if (parent === current) return path.resolve(process.cwd());
    current = parent;
  }
}

function sanitizeFileName(value: string): string {
  const cleaned = value.replace(/[<>:"/\\|?*\u0000-\u001F]/gu, "_").replace(/\s+/gu, "_").trim();
  return cleaned || `asset_${randomUUID()}.png`;
}

function sanitizeSinglePromptFilename(filename: string | undefined, prompt: string): string {
  const source = filename?.trim() || slugFromPrompt(prompt) || "single_prompt_001";
  const withExtension = path.extname(source) ? source : `${source}.png`;
  return sanitizeFileName(withExtension);
}

function slugFromPrompt(prompt: string): string {
  const words = prompt
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, "_")
    .replace(/^_+|_+$/gu, "")
    .slice(0, 48)
    .replace(/_+$/gu, "");
  return words ? `${words}_001` : "";
}

function sanitizeIdentifier(value: string): string {
  return value.replace(/[^A-Za-z0-9._-]/gu, "_").slice(0, 160);
}

function isInsideDirectory(filePath: string, directory: string): boolean {
  const root = path.resolve(directory);
  const resolved = path.resolve(filePath);
  return resolved === root || resolved.startsWith(`${root}${path.sep}`);
}

function mountedPathname(requestUrl: string, mountPath: string): string {
  const pathname = new URL(requestUrl, "http://localhost").pathname;
  if (pathname === mountPath) return "/";
  if (pathname.startsWith(`${mountPath}/`)) return pathname.slice(mountPath.length);
  return pathname || "/";
}

async function atomicWriteJson(filePath: string, value: unknown): Promise<void> {
  const tmpPath = `${filePath}.${randomUUID()}.tmp`;
  await fs.writeFile(tmpPath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  try {
    await fs.rename(tmpPath, filePath);
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && (error as { code?: string }).code === "EPERM") {
      await fs.rm(filePath, { force: true });
      await fs.rename(tmpPath, filePath);
      return;
    }
    throw error;
  }
}

function formatProviderName(providerId: ApiProviderId): string {
  if (providerId === "chatgpt") return "ChatGPT";
  if (providerId === "gemini") return "Gemini";
  if (providerId === "leonardo") return "Leonardo";
  if (providerId === "stability") return "Stable Diffusion";
  return "Grok";
}

function sleep(durationMs: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, durationMs));
}

async function readJson<T>(request: IncomingMessage): Promise<T> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as T;
}

async function readOptionalJson<T>(request: IncomingMessage): Promise<T | undefined> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  const text = Buffer.concat(chunks).toString("utf8").trim();
  return text ? JSON.parse(text) as T : undefined;
}

async function readResponseBody(response: Response): Promise<Record<string, any>> {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as Record<string, any>;
  } catch {
    return { text };
  }
}

function writeJson(response: ServerResponse, status: number, body: unknown): void {
  response.statusCode = status;
  response.setHeader("Content-Type", "application/json");
  response.end(JSON.stringify(body));
}

export function extractProviderError(body: unknown, httpStatus?: number, fallback = "Provider generation failed"): string {
  const statusPrefix = httpStatus ? `HTTP ${httpStatus}: ` : "";
  if (!body || typeof body !== "object") return `${statusPrefix}${fallback}.`;
  const candidate = body as {
    error?: { message?: string; status?: string; code?: string | number };
    message?: string;
    text?: string;
    promptFeedback?: { blockReason?: string; blockReasonMessage?: string };
    candidates?: Array<{ finishReason?: string; finishMessage?: string }>;
  };
  const message = candidate.error?.message ?? candidate.message ?? candidate.text;
  if (message) return `${statusPrefix}${message}`;
  const promptBlock = candidate.promptFeedback?.blockReasonMessage ?? candidate.promptFeedback?.blockReason;
  if (promptBlock) return `${statusPrefix}${fallback}: ${promptBlock}`;
  const finishReason = candidate.candidates?.find((item) => item.finishMessage || item.finishReason);
  if (finishReason?.finishMessage || finishReason?.finishReason) {
    return `${statusPrefix}${fallback}: ${finishReason.finishMessage ?? finishReason.finishReason}`;
  }
  if (httpStatus) return `${statusPrefix}${fallback}; provider returned no response body. Check API key permissions, billing, and image-model access.`;
  const compact = truncateForBundle(sanitizeHistoryText(JSON.stringify(body)), 260);
  return compact && compact !== "{}" ? `${fallback}: ${compact}` : `${fallback}.`;
}

type StatusBundleErrorInput = {
  source: string;
  message: string;
  providerId?: ApiProviderId;
  context?: Record<string, unknown>;
};

type NormalizedStatusBundleError = StatusBundleErrorInput & {
  occurredAt: string;
};

type StatusBundleDocument = Record<string, unknown> & {
  bundle_version?: number;
  facts_found?: unknown;
  verification_results?: unknown;
  remaining_ambiguity?: unknown;
  error_state?: Record<string, unknown> & {
    recent_errors?: unknown;
  };
};

export async function updateStatusBundleWithErrors(
  errors: StatusBundleErrorInput[],
  options: { startDir?: string; now?: Date } = {}
): Promise<string | undefined> {
  if (errors.length === 0) return undefined;

  const bundleDir = await findStatusBundleDirectory(options.startDir ?? process.cwd());
  if (!bundleDir) return undefined;

  const latestPath = path.join(bundleDir, "status_bundle.latest.json");
  const current = JSON.parse(await fs.readFile(latestPath, "utf8")) as StatusBundleDocument;
  const occurredAt = (options.now ?? new Date()).toISOString();
  const normalizedErrors = errors.map((error) => ({
    ...error,
    message: truncateForBundle(sanitizeHistoryText(error.message), 700),
    occurredAt
  }));
  const latestError = normalizedErrors[0]!;
  const nextVersion = typeof current.bundle_version === "number" ? current.bundle_version + 1 : 1;
  const recentErrors = [
    ...normalizedErrors,
    ...asArray(current.error_state?.recent_errors).filter((item): item is NormalizedStatusBundleError => isBundleError(item))
  ].slice(0, 10);

  const next: StatusBundleDocument = {
    ...current,
    bundle_version: nextVersion,
    status: "failed",
    summary: `Runtime error captured automatically: ${latestError.message}`,
    error_state: {
      status: "active",
      latest_error: latestError,
      recent_errors: recentErrors,
      recommended_next_action: "Correct the latest runtime error, then rerun the affected provider comparison."
    },
    facts_found: appendUniqueStrings(
      current.facts_found,
      normalizedErrors.map((error) => `Runtime error from ${formatErrorSource(error)}: ${error.message}`)
    ),
    verification_results: appendUniqueStrings(current.verification_results, [
      `status_bundle auto-updated after runtime error at ${occurredAt}`
    ]),
    remaining_ambiguity: appendUniqueStrings(current.remaining_ambiguity, [
      "Latest runtime error must be corrected before claiming the provider comparison is fully healthy."
    ]),
    updated_at: occurredAt
  };

  const snapshotPath = path.join(bundleDir, `status_bundle.v${String(nextVersion).padStart(3, "0")}.json`);
  const serialized = `${JSON.stringify(next, null, 2)}\n`;
  await fs.writeFile(latestPath, serialized, "utf8");
  await fs.writeFile(snapshotPath, serialized, "utf8");
  return snapshotPath;
}

async function recordStatusBundleErrors(errors: StatusBundleErrorInput[]): Promise<void> {
  if (errors.length === 0) return;
  statusBundleWriteQueue = statusBundleWriteQueue.then(
    () => updateStatusBundleWithErrors(errors).then(() => undefined).catch(() => undefined),
    () => updateStatusBundleWithErrors(errors).then(() => undefined).catch(() => undefined)
  );
  await statusBundleWriteQueue;
}

async function findStatusBundleDirectory(startDir: string): Promise<string | undefined> {
  let current = path.resolve(startDir);
  for (;;) {
    const candidate = path.join(current, "status_bundle", "status_bundle.latest.json");
    try {
      await fs.access(candidate);
      return path.dirname(candidate);
    } catch {
      const parent = path.dirname(current);
      if (parent === current) return undefined;
      current = parent;
    }
  }
}

function appendUniqueStrings(value: unknown, additions: string[]): string[] {
  const existing = asArray(value).filter((item): item is string => typeof item === "string");
  return [...existing, ...additions.filter((addition) => !existing.includes(addition))];
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function isBundleError(value: unknown): value is NormalizedStatusBundleError {
  return Boolean(value && typeof value === "object" && "source" in value && "message" in value && "occurredAt" in value);
}

function formatErrorSource(error: StatusBundleErrorInput): string {
  return error.providerId ? `${error.source}/${error.providerId}` : error.source;
}

function truncateForBundle(value: string, maxLength: number): string {
  const trimmed = value.trim();
  return trimmed.length > maxLength ? `${trimmed.slice(0, maxLength - 3)}...` : trimmed;
}
