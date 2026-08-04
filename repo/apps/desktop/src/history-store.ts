import { existsSync, promises as fs } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import type {
  ApiProviderId,
  CompareSourceType,
  GeneratedCandidate,
  GeneratedCandidateStatus,
  GenerationRun,
  GenerationRunDetail,
  GenerationRunStatus,
  ProviderGenerationResult,
  ReviewRefineRequest,
  RunHistoryEvent,
  RuntimeAssetRequest
} from "./provider-api.js";

export type GenerateImageForRun = (
  providerId: ApiProviderId,
  prompt: string,
  candidate?: GeneratedCandidate
) => Promise<ProviderGenerationResult>;

export type CreateRunInput = {
  providerId: ApiProviderId;
  model: string;
  assets: RuntimeAssetRequest[];
  sourceName?: string;
};

export type CreateComparisonRunInput = {
  compareRunId: string;
  sourceType: CompareSourceType;
  assetId: string;
  filename: string;
  displayName: string;
  prompt: string;
  category?: string;
  providerIds: ApiProviderId[];
  models: Partial<Record<ApiProviderId, string>>;
  results: ProviderGenerationResult[];
  sourceImageUrl?: string;
  sourceImagePath?: string;
  userEditRequest?: string;
};

export type SynthesizedRefinementInput = Pick<ReviewRefineRequest, "preserveComposition" | "preserveStyle" | "preserveLayout" | "preserveSubject"> & {
  originalPrompt: string;
  userEditRequest: string;
};

type MutableRunDocument = {
  run: GenerationRun;
  candidates: GeneratedCandidate[];
};

const terminalRunStatuses: GenerationRunStatus[] = ["completed", "failed", "cancelled"];
const completedCandidateStatuses: GeneratedCandidateStatus[] = ["generated", "approved", "rejected", "exported"];

export class DurableRunStore {
  private readonly queues = new Map<string, Promise<unknown>>();

  constructor(private readonly generatedRoot: string) {}

  async initialize(): Promise<void> {
    await fs.mkdir(this.runsRoot(), { recursive: true });
    const runs = await this.listRuns();
    for (const run of runs) {
      if (run.status === "running" || run.status === "paused" || run.status === "queued") {
        await this.mutate(run.runId, (document) => {
          const now = new Date().toISOString();
          document.run.status = "interrupted";
          document.run.finishedAt = undefined;
          document.run.lastError = "Run was interrupted before it reached a terminal state.";
          for (const candidate of document.candidates) {
            if (candidate.status === "generating") candidate.status = "queued";
          }
          recalculateCounts(document);
          return event(run.runId, "run.interrupted", "Run marked interrupted during startup recovery.", now);
        });
      }
    }
  }

  async createRun(input: CreateRunInput): Promise<GenerationRunDetail> {
    const runId = `run_${randomUUID()}`;
    const outputDir = path.join(this.runDirectory(runId), "images");
    const now = new Date().toISOString();
    const candidates = input.assets.map((asset): GeneratedCandidate => {
      const candidateId = `candidate_${randomUUID()}`;
      return {
      ...asset,
      candidateId,
      runId,
      sourceType: "batch",
      sourceAssetId: asset.assetRequestId,
      sourceFilename: asset.filename,
      rootCandidateId: candidateId,
      version: 1,
      providerId: input.providerId,
      model: input.model,
      status: "queued",
      actionType: "generate",
      originalPrompt: asset.prompt,
      imageUrl: "",
      filePath: "",
      durationMs: 0,
      createdAt: now,
      generatedAt: ""
    };
    });
    const run: GenerationRun = {
      runId,
      sourceName: input.sourceName,
      providerId: input.providerId,
      model: input.model,
      status: "queued",
      totalCount: candidates.length,
      queuedCount: candidates.length,
      runningCount: 0,
      completedCount: 0,
      failedCount: 0,
      approvedCount: 0,
      rejectedCount: 0,
      exportedCount: 0,
      outputDir,
      createdAt: now
    };
    const document = { run, candidates };
    await fs.mkdir(outputDir, { recursive: true });
    await this.writeDocument(runId, document);
    await this.appendEvent(event(runId, "run.created", `Created run for ${candidates.length} assets.`, now));
    return { ...document, events: await this.listEvents(runId) };
  }

  async createComparisonRun(input: CreateComparisonRunInput): Promise<GenerationRunDetail> {
    const runId = `run_${randomUUID()}`;
    const outputDir = path.join(this.runDirectory(runId), "images");
    const now = new Date().toISOString();
    await fs.mkdir(outputDir, { recursive: true });
    const candidates: GeneratedCandidate[] = [];

    for (const [index, result] of input.results.entries()) {
      const candidateId = `candidate_${randomUUID()}`;
      const model = result.model ?? input.models[result.providerId] ?? result.providerId;
      const baseCandidate: GeneratedCandidate = {
        assetRequestId: input.assetId,
        filename: input.filename,
        prompt: input.prompt,
        category: input.category,
        candidateId,
        runId,
        sourceType: input.sourceType === "single_prompt" ? "single_prompt" : input.sourceType === "image_edit" ? "image_edit" : "compare",
        sourceAssetId: input.assetId,
        sourceFilename: input.filename,
        rootCandidateId: candidateId,
        version: index + 1,
        providerId: result.providerId,
        model,
        status: result.status === "success" && result.imageUrl ? "generated" : "failed",
        actionType: input.sourceType === "image_edit" ? "refine" : "generate",
        originalPrompt: input.prompt,
        userEditRequest: input.userEditRequest,
        editRequest: input.userEditRequest,
        synthesizedEditPrompt: input.sourceType === "image_edit" ? input.prompt : undefined,
        sourceImageUrl: input.sourceImageUrl ?? input.sourceImagePath,
        refinementMode: input.sourceType === "image_edit" ? "provider_image_edit" : undefined,
        imageUrl: "",
        filePath: "",
        durationMs: result.durationMs,
        error: result.status === "failed" ? sanitizeHistoryText(result.error ?? "Provider generation failed.") : undefined,
        createdAt: now,
        generatedAt: result.status === "success" && result.imageUrl ? now : ""
      };

      if (result.status === "success" && result.imageUrl) {
        const absolutePath = path.join(outputDir, candidateFileName(baseCandidate));
        await writeImageUrlToFile(result.imageUrl, absolutePath);
        baseCandidate.filePath = absolutePath;
        baseCandidate.imageUrl = `/api/generated/${path.relative(this.generatedRoot, absolutePath).split(path.sep).join("/")}`;
      }
      candidates.push(baseCandidate);
    }

    const firstProviderId = input.providerIds[0] ?? candidates[0]?.providerId ?? "gemini";
    const run: GenerationRun = {
      runId,
      sourceType: input.sourceType,
      displayName: input.displayName,
      promptPreview: sanitizeHistoryText(input.prompt).slice(0, 240),
      compareRunId: input.compareRunId,
      providerIds: input.providerIds,
      sourceName: input.displayName,
      providerId: firstProviderId,
      model: input.models[firstProviderId] ?? firstProviderId,
      status: candidates.some((candidate) => candidate.status === "generated") ? "completed" : "failed",
      totalCount: candidates.length,
      queuedCount: 0,
      runningCount: 0,
      completedCount: candidates.filter((candidate) => candidate.status === "generated").length,
      failedCount: candidates.filter((candidate) => candidate.status === "failed").length,
      approvedCount: 0,
      rejectedCount: 0,
      exportedCount: 0,
      outputDir,
      createdAt: now,
      startedAt: now,
      finishedAt: now,
      lastError: candidates.find((candidate) => candidate.status === "failed")?.error
    };

    const document = { run, candidates };
    await this.writeDocument(runId, document);
    await this.appendEvent(event(runId, "run.created", `Created ${input.sourceType.replace(/_/gu, " ")} comparison for ${candidates.length} providers.`, now));
    for (const candidate of candidates) {
      await this.appendEvent(event(
        runId,
        candidate.status === "generated" ? "candidate.generated" : "candidate.failed",
        candidate.status === "generated"
          ? `Generated ${candidate.filename} with ${candidate.providerId}.`
          : `${candidate.providerId}: ${candidate.error ?? "Provider generation failed."}`,
        now,
        candidate.candidateId
      ));
    }
    return { ...document, events: await this.listEvents(runId) };
  }

  async getRun(runId: string): Promise<GenerationRunDetail | undefined> {
    try {
      const document = await this.readDocument(runId);
      return { ...document, events: await this.listEvents(runId) };
    } catch {
      return undefined;
    }
  }

  async listRuns(): Promise<GenerationRun[]> {
    await fs.mkdir(this.runsRoot(), { recursive: true });
    const entries = await fs.readdir(this.runsRoot(), { withFileTypes: true });
    const runs: GenerationRun[] = [];
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      try {
        const run = JSON.parse(await fs.readFile(path.join(this.runsRoot(), entry.name, "run.json"), "utf8")) as GenerationRun;
        runs.push(run);
      } catch {
        // Ignore partially-created run folders; atomic writes keep valid runs readable.
      }
    }
    return runs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getCurrentRun(): Promise<GenerationRunDetail | undefined> {
    const runs = await this.listRuns();
    const active = runs.find((run) => run.status === "running" || run.status === "paused" || run.status === "queued");
    if (active) return this.getRun(active.runId);
    const interrupted = runs.find((run) => run.status === "interrupted");
    return interrupted ? this.getRun(interrupted.runId) : undefined;
  }

  async listCandidates(runId?: string): Promise<GeneratedCandidate[]> {
    if (runId) return (await this.getRun(runId))?.candidates ?? [];
    const runs = await this.listRuns();
    const nested = await Promise.all(runs.map((run) => this.listCandidates(run.runId)));
    return nested.flat();
  }

  async deleteRun(runId: string): Promise<{ deleted: boolean; runId: string }> {
    const safeRunId = sanitizeRunId(runId);
    if (!safeRunId || safeRunId !== runId) throw new Error("Invalid run id.");
    const runPath = this.runDirectory(safeRunId);
    try {
      const stat = await fs.stat(runPath);
      if (!stat.isDirectory()) throw new Error("Run path is not a folder.");
    } catch {
      return { deleted: false, runId: safeRunId };
    }
    await fs.rm(runPath, { recursive: true, force: true });
    this.queues.delete(safeRunId);
    return { deleted: true, runId: safeRunId };
  }

  async clearHistory(): Promise<{ deletedCount: number }> {
    const runs = await this.listRuns();
    let deletedCount = 0;
    for (const run of runs) {
      const result = await this.deleteRun(run.runId);
      if (result.deleted) deletedCount += 1;
    }
    return { deletedCount };
  }

  async listEvents(runId: string): Promise<RunHistoryEvent[]> {
    const eventsPath = path.join(this.runDirectory(runId), "events.jsonl");
    try {
      const text = await fs.readFile(eventsPath, "utf8");
      return text.split(/\r?\n/u).filter(Boolean).map((line) => JSON.parse(line) as RunHistoryEvent);
    } catch {
      return [];
    }
  }

  async setRunStatus(runId: string, status: GenerationRunStatus, message: string): Promise<GenerationRunDetail> {
    return this.mutate(runId, (document) => {
      const now = new Date().toISOString();
      document.run.status = status;
      if (status === "running") document.run.startedAt ??= now;
      if (terminalRunStatuses.includes(status)) document.run.finishedAt = now;
      if (status === "cancelled") {
        for (const candidate of document.candidates) {
          if (candidate.status === "queued" || candidate.status === "generating") candidate.status = "cancelled";
        }
      }
      recalculateCounts(document);
      return event(runId, `run.${status}`, message, now);
    });
  }

  async prepareResume(runId: string): Promise<GenerationRunDetail> {
    return this.mutate(runId, (document) => {
      const now = new Date().toISOString();
      for (const candidate of document.candidates) {
        if (candidate.status === "generating") candidate.status = "queued";
      }
      document.run.status = "running";
      document.run.startedAt ??= now;
      document.run.finishedAt = undefined;
      document.run.lastError = undefined;
      recalculateCounts(document);
      return event(runId, "run.resumed", "Run resumed without duplicating completed candidates.", now);
    });
  }

  async queueFailed(runId: string): Promise<GenerationRunDetail> {
    return this.mutate(runId, (document) => {
      const now = new Date().toISOString();
      let count = 0;
      for (const candidate of document.candidates) {
        if (candidate.status === "failed") {
          candidate.status = "queued";
          candidate.error = undefined;
          count += 1;
        }
      }
      document.run.status = "running";
      document.run.finishedAt = undefined;
      recalculateCounts(document);
      return event(runId, "run.retry_failed", `Queued ${count} failed candidates for retry.`, now);
    });
  }

  async nextQueuedCandidate(runId: string): Promise<GeneratedCandidate | undefined> {
    return (await this.getRun(runId))?.candidates.find((candidate) => candidate.status === "queued");
  }

  async markGenerating(runId: string, candidateId: string): Promise<GenerationRunDetail> {
    return this.mutate(runId, (document) => {
      const now = new Date().toISOString();
      const candidate = requireCandidate(document, candidateId);
      candidate.status = "generating";
      document.run.status = "running";
      document.run.startedAt ??= now;
      recalculateCounts(document);
      return event(runId, "candidate.generating", `Generating ${candidate.filename}.`, now, candidateId);
    });
  }

  async markGenerated(runId: string, candidateId: string, result: ProviderGenerationResult): Promise<GenerationRunDetail> {
    return this.mutate(runId, async (document) => {
      const now = new Date().toISOString();
      const candidate = requireCandidate(document, candidateId);
      const fileName = candidateFileName(candidate);
      const absolutePath = path.join(this.runDirectory(runId), "images", fileName);
      await fs.mkdir(path.dirname(absolutePath), { recursive: true });
      await writeImageUrlToFile(result.imageUrl!, absolutePath);
      candidate.status = "generated";
      candidate.filePath = absolutePath;
      candidate.imageUrl = `/api/generated/${path.relative(this.generatedRoot, absolutePath).split(path.sep).join("/")}`;
      candidate.durationMs = result.durationMs;
      candidate.model = result.model ?? candidate.model;
      candidate.generatedAt = now;
      candidate.error = undefined;
      recalculateCounts(document);
      return event(runId, "candidate.generated", `Generated ${candidate.filename} v${candidate.version ?? 1}.`, now, candidateId);
    });
  }

  async markFailed(runId: string, candidateId: string, errorMessage: string): Promise<GenerationRunDetail> {
    return this.mutate(runId, (document) => {
      const now = new Date().toISOString();
      const candidate = requireCandidate(document, candidateId);
      const sanitized = sanitizeHistoryText(errorMessage);
      candidate.status = "failed";
      candidate.error = sanitized;
      document.run.lastError = sanitized;
      recalculateCounts(document);
      return event(runId, "candidate.failed", `${candidate.filename}: ${sanitized}`, now, candidateId);
    });
  }

  async completeIfIdle(runId: string): Promise<GenerationRunDetail> {
    return this.mutate(runId, (document) => {
      const now = new Date().toISOString();
      const hasQueued = document.candidates.some((candidate) => candidate.status === "queued" || candidate.status === "generating");
      if (!hasQueued && document.run.status !== "cancelled") {
        document.run.status = document.run.completedCount > 0 || document.run.failedCount === 0 ? "completed" : "failed";
        document.run.finishedAt = now;
      }
      recalculateCounts(document);
      return hasQueued ? undefined : event(runId, `run.${document.run.status}`, `Run ${document.run.status}.`, now);
    });
  }

  async review(candidateId: string, decision: "approved" | "rejected"): Promise<GenerationRunDetail> {
    const located = await this.findCandidate(candidateId);
    if (!located) throw new Error(`Candidate not found: ${candidateId}`);
    return this.mutate(located.runId, (document) => {
      const now = new Date().toISOString();
      const candidate = requireCandidate(document, candidateId);
      candidate.status = decision;
      candidate.reviewedAt = now;
      recalculateCounts(document);
      return event(located.runId, `candidate.${decision}`, `${candidate.filename} marked ${decision}.`, now, candidateId);
    });
  }

  async setWinner(runId: string, providerId: ApiProviderId): Promise<GenerationRunDetail> {
    return this.mutate(runId, (document) => {
      const now = new Date().toISOString();
      document.run.selectedWinnerProviderId = providerId;
      return event(runId, "compare.winner_selected", `${providerId} chosen as comparison winner.`, now);
    });
  }

  async regenerate(candidateId: string): Promise<GenerationRunDetail> {
    const located = await this.findCandidate(candidateId);
    if (!located) throw new Error(`Candidate not found: ${candidateId}`);
    return this.mutate(located.runId, (document) => {
      const now = new Date().toISOString();
      const previous = requireCandidate(document, candidateId);
      const version = 1 + Math.max(0, ...document.candidates
        .filter((candidate) => candidate.sourceAssetId === previous.sourceAssetId)
        .map((candidate) => candidate.version ?? 1));
      const next: GeneratedCandidate = {
        assetRequestId: previous.assetRequestId,
        filename: previous.filename,
        prompt: previous.prompt,
        category: previous.category,
        section: previous.section,
        candidateId: `candidate_${randomUUID()}`,
        runId: located.runId,
        sourceType: previous.sourceType ?? document.run.sourceType ?? "review",
        sourceAssetId: previous.sourceAssetId ?? previous.assetRequestId,
        sourceFilename: previous.sourceFilename ?? previous.filename,
        rootCandidateId: previous.rootCandidateId ?? previous.candidateId,
        version,
        parentCandidateId: previous.candidateId,
        actionType: "regenerate",
        originalPrompt: previous.originalPrompt ?? previous.prompt,
        providerId: previous.providerId,
        model: previous.model,
        status: "queued",
        imageUrl: "",
        filePath: "",
        durationMs: 0,
        createdAt: now,
        generatedAt: ""
      };
      document.candidates.push(next);
      document.run.totalCount += 1;
      document.run.status = "running";
      document.run.finishedAt = undefined;
      recalculateCounts(document);
      return event(located.runId, "candidate.regenerate", `Queued ${next.filename} v${version}.`, now, next.candidateId);
    });
  }

  async refine(candidateId: string, input: ReviewRefineRequest): Promise<GenerationRunDetail> {
    const located = await this.findCandidate(candidateId);
    if (!located) throw new Error(`Candidate not found: ${candidateId}`);
    const userEditRequest = sanitizeHistoryText(input.userEditRequest ?? input.editRequest ?? "");
    if (!userEditRequest.trim()) throw new Error("Edit request is required.");
    return this.mutate(located.runId, (document) => {
      const now = new Date().toISOString();
      const previous = requireCandidate(document, candidateId);
      if (!previous.imageUrl && !previous.filePath) throw new Error("No selected generated image available for editing.");
      const originalPrompt = sanitizeHistoryText(input.originalPrompt?.trim() || previous.originalPrompt || previous.prompt);
      if (!originalPrompt.trim()) throw new Error("No original prompt found for this asset.");
      const preserveComposition = input.preserveComposition ?? true;
      const preserveStyle = input.preserveStyle ?? true;
      const preserveLayout = input.preserveLayout ?? true;
      const preserveSubject = input.preserveSubject ?? true;
      const synthesizedEditPrompt = buildSynthesizedEditPrompt({
        originalPrompt,
        userEditRequest,
        preserveComposition,
        preserveStyle,
        preserveLayout,
        preserveSubject
      });
      const sourceAssetId = previous.sourceAssetId ?? previous.assetRequestId;
      const rootCandidateId = previous.rootCandidateId ?? previous.candidateId;
      const version = 1 + Math.max(0, ...document.candidates
        .filter((candidate) => (candidate.rootCandidateId ?? candidate.candidateId) === rootCandidateId)
        .map((candidate) => candidate.version ?? 1));
      const next: GeneratedCandidate = {
        assetRequestId: previous.assetRequestId,
        filename: previous.filename,
        prompt: synthesizedEditPrompt,
        category: previous.category,
        section: previous.section,
        candidateId: `candidate_${randomUUID()}`,
        runId: located.runId,
        sourceType: previous.sourceType ?? document.run.sourceType ?? "review",
        sourceAssetId,
        sourceFilename: previous.sourceFilename ?? previous.filename,
        rootCandidateId,
        version,
        parentCandidateId: previous.candidateId,
        actionType: "refine",
        originalPrompt,
        userEditRequest,
        editRequest: userEditRequest,
        synthesizedEditPrompt,
        preserveComposition,
        preserveStyle,
        preserveLayout,
        preserveSubject,
        sourceImageUrl: previous.imageUrl || previous.filePath,
        refinementMode: (input.providerId ?? previous.providerId) === "chatgpt" || (input.providerId ?? previous.providerId) === "gemini"
          ? "provider_image_edit"
          : "prompt_regenerate_fallback",
        providerId: input.providerId ?? previous.providerId,
        model: previous.model,
        status: "queued",
        imageUrl: "",
        filePath: "",
        durationMs: 0,
        createdAt: now,
        generatedAt: ""
      };
      document.candidates.push(next);
      document.run.totalCount += 1;
      document.run.status = "running";
      document.run.finishedAt = undefined;
      recalculateCounts(document);
      return event(located.runId, "candidate.refine", `Queued ${next.filename} v${version} refinement: ${userEditRequest}`, now, next.candidateId);
    });
  }

  async markExported(runId: string, candidateIds: string[], exportId: string, destinationPath?: string, exportedFiles: string[] = [], manifestPath?: string): Promise<GenerationRunDetail> {
    return this.mutate(runId, (document) => {
      const now = new Date().toISOString();
      const wanted = new Set(candidateIds);
      for (const candidate of document.candidates) {
        if (wanted.has(candidate.candidateId)) {
          candidate.status = "exported";
          candidate.exportedAt = now;
        }
      }
      recalculateCounts(document);
      const destination = destinationPath ? ` to ${destinationPath}` : "";
      const files = exportedFiles.length > 0 ? ` Files: ${exportedFiles.join(", ")}.` : "";
      return event(runId, "run.exported", `Export ${exportId} wrote ${candidateIds.length} candidates${destination}.${files}`, now, undefined, {
      exportId,
      destinationPath: destinationPath ? sanitizeHistoryText(destinationPath) : undefined,
      manifestPath: manifestPath ? sanitizeHistoryText(manifestPath) : undefined,
      files: exportedFiles
      });
    });
  }

  async renameRun(runId: string, displayName: string): Promise<GenerationRunDetail> {
    const cleanName = sanitizeHistoryText(displayName).trim().slice(0, 120);
    if (!cleanName) throw new Error("Batch name is required.");
    return this.mutate(runId, (document) => {
      const now = new Date().toISOString();
      document.run.displayName = cleanName;
      return event(runId, "run.renamed", `Renamed batch to ${cleanName}.`, now);
    });
  }

  async findCandidate(candidateId: string): Promise<{ runId: string; candidate: GeneratedCandidate } | undefined> {
    const runs = await this.listRuns();
    for (const run of runs) {
      const candidates = await this.listCandidates(run.runId);
      const candidate = candidates.find((item) => item.candidateId === candidateId);
      if (candidate) return { runId: run.runId, candidate };
    }
    return undefined;
  }

  private async mutate(
    runId: string,
    update: (document: MutableRunDocument) => RunHistoryEvent | undefined | Promise<RunHistoryEvent | undefined>
  ): Promise<GenerationRunDetail> {
    const previous = this.queues.get(runId) ?? Promise.resolve();
    const next = previous.then(async () => {
      const document = await this.readDocument(runId);
      const eventToWrite = await update(document);
      await this.writeDocument(runId, document);
      if (eventToWrite) await this.appendEvent(eventToWrite);
      return { ...document, events: await this.listEvents(runId) };
    });
    this.queues.set(runId, next.catch(() => undefined));
    return next;
  }

  private async readDocument(runId: string): Promise<MutableRunDocument> {
    const run = JSON.parse(await fs.readFile(path.join(this.runDirectory(runId), "run.json"), "utf8")) as GenerationRun;
    const candidates = JSON.parse(await fs.readFile(path.join(this.runDirectory(runId), "assets.json"), "utf8")) as GeneratedCandidate[];
    return { run, candidates };
  }

  private async writeDocument(runId: string, document: MutableRunDocument): Promise<void> {
    recalculateCounts(document);
    await fs.mkdir(this.runDirectory(runId), { recursive: true });
    await atomicWriteJson(path.join(this.runDirectory(runId), "run.json"), document.run);
    await atomicWriteJson(path.join(this.runDirectory(runId), "assets.json"), document.candidates.map(redactCandidate));
  }

  private async appendEvent(item: RunHistoryEvent): Promise<void> {
    await fs.mkdir(this.runDirectory(item.runId), { recursive: true });
    await fs.appendFile(path.join(this.runDirectory(item.runId), "events.jsonl"), `${JSON.stringify(item)}\n`, "utf8");
  }

  private runsRoot(): string {
    return path.join(this.generatedRoot, "runs");
  }

  private runDirectory(runId: string): string {
    return path.join(this.runsRoot(), runId);
  }
}

export class GenerationRunController {
  private readonly processors = new Set<string>();
  private readonly stopRequests = new Set<string>();

  constructor(
    private readonly store: DurableRunStore,
    private readonly generateImage: GenerateImageForRun
  ) {}

  async start(input: CreateRunInput): Promise<GenerationRunDetail> {
    const detail = await this.store.createRun(input);
    this.startProcessing(detail.run.runId);
    return detail;
  }

  async pause(runId: string): Promise<GenerationRunDetail> {
    return this.store.setRunStatus(runId, "paused", "Run paused. In-flight generation may complete.");
  }

  async resume(runId: string): Promise<GenerationRunDetail> {
    const detail = await this.store.prepareResume(runId);
    this.stopRequests.delete(runId);
    this.startProcessing(runId);
    return detail;
  }

  async stop(runId: string): Promise<GenerationRunDetail> {
    this.stopRequests.add(runId);
    return this.store.setRunStatus(runId, "cancelled", "Run cancelled; queued work was not started.");
  }

  async retryFailed(runId: string): Promise<GenerationRunDetail> {
    const detail = await this.store.queueFailed(runId);
    this.stopRequests.delete(runId);
    this.startProcessing(runId);
    return detail;
  }

  async regenerate(candidateId: string): Promise<GenerationRunDetail> {
    const detail = await this.store.regenerate(candidateId);
    this.stopRequests.delete(detail.run.runId);
    this.startProcessing(detail.run.runId);
    return detail;
  }

  async refine(candidateId: string, input: ReviewRefineRequest): Promise<GenerationRunDetail> {
    const detail = await this.store.refine(candidateId, input);
    this.stopRequests.delete(detail.run.runId);
    this.startProcessing(detail.run.runId);
    return detail;
  }

  async processRunForTest(runId: string): Promise<void> {
    await this.processRun(runId);
  }

  private startProcessing(runId: string): void {
    if (this.processors.has(runId)) return;
    this.processors.add(runId);
    void this.processRun(runId).finally(() => this.processors.delete(runId));
  }

  private async processRun(runId: string): Promise<void> {
    for (;;) {
      const detail = await this.store.getRun(runId);
      if (!detail) return;
      if (detail.run.status === "paused" || detail.run.status === "interrupted") return;
      if (detail.run.status === "cancelled" || detail.run.status === "completed" || detail.run.status === "failed") return;
      if (this.stopRequests.has(runId)) {
        await this.store.setRunStatus(runId, "cancelled", "Run cancelled before the next queued provider call.");
        return;
      }
      const next = await this.store.nextQueuedCandidate(runId);
      if (!next) {
        await this.store.completeIfIdle(runId);
        return;
      }
      await this.store.markGenerating(runId, next.candidateId);
      const running = await this.store.getRun(runId);
      if (!running || running.run.status === "paused" || running.run.status === "cancelled") continue;
      const result = await this.generateImage(next.providerId ?? running.run.providerId, next.prompt, next);
      if (result.status === "success" && result.imageUrl) {
        await this.store.markGenerated(runId, next.candidateId, result);
      } else {
        await this.store.markFailed(runId, next.candidateId, result.error ?? "Provider generation failed.");
      }
    }
  }
}

export function getWorkspaceRoot(startDir = process.cwd()): string {
  let current = path.resolve(startDir);
  for (;;) {
    if (existsSync(path.join(current, "pnpm-workspace.yaml"))) return current;
    const parent = path.dirname(current);
    if (parent === current) return path.resolve(startDir);
    current = parent;
  }
}

export function getGeneratedRoot(startDir = process.cwd()): string {
  return path.join(getWorkspaceRoot(startDir), "generated");
}

export function sanitizeHistoryText(value: string): string {
  return value
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/giu, "Bearer [redacted]")
    .replace(/sk-[A-Za-z0-9_-]+/gu, "[redacted-openai-key]")
    .replace(/AIza[0-9A-Za-z_-]{20,}/gu, "[redacted-google-key]")
    .replace(/xai-[A-Za-z0-9_-]+/giu, "[redacted-xai-key]")
    .replace(/(?:api[_-]?key|authorization)["':=\s]+[A-Za-z0-9._~+/=-]{12,}/giu, "api_key=[redacted]")
    .slice(0, 1000);
}

function sanitizeRunId(value: string): string {
  return /^[a-zA-Z0-9_-]+$/u.test(value) ? value : "";
}

export function buildSynthesizedEditPrompt(input: SynthesizedRefinementInput): string {
  const preserve: string[] = [];
  if (input.preserveComposition) preserve.push("composition");
  if (input.preserveStyle) preserve.push("style");
  if (input.preserveLayout) preserve.push("layout");
  if (input.preserveSubject) preserve.push("main subject and identity");
  const preservation = preserve.length > 0
    ? `Preserve the overall ${preserve.join(", ")} and recognizable design unless the user explicitly requests otherwise.`
    : "Preserve the selected generated image where possible unless the edit request explicitly changes it.";
  return sanitizeHistoryText([
    "Edit the selected generated image.",
    preservation,
    `Original generation prompt, kept for traceability: ${input.originalPrompt}`,
    `Apply this user-requested change: ${input.userEditRequest}`,
    "Keep the result recognizable as the same design, but update only the requested visual details. Do not add unrelated style changes."
  ].join(" "));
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

function recalculateCounts(document: MutableRunDocument): void {
  const candidates = document.candidates;
  document.run.totalCount = candidates.length;
  document.run.queuedCount = candidates.filter((candidate) => candidate.status === "queued").length;
  document.run.runningCount = candidates.filter((candidate) => candidate.status === "generating").length;
  document.run.completedCount = candidates.filter((candidate) => completedCandidateStatuses.includes(candidate.status ?? "queued")).length;
  document.run.failedCount = candidates.filter((candidate) => candidate.status === "failed").length;
  document.run.approvedCount = candidates.filter((candidate) => candidate.status === "approved" || candidate.status === "exported").length;
  document.run.rejectedCount = candidates.filter((candidate) => candidate.status === "rejected").length;
  document.run.exportedCount = candidates.filter((candidate) => candidate.status === "exported").length;
}

function requireCandidate(document: MutableRunDocument, candidateId: string): GeneratedCandidate {
  const candidate = document.candidates.find((item) => item.candidateId === candidateId);
  if (!candidate) throw new Error(`Candidate not found: ${candidateId}`);
  return candidate;
}

function event(runId: string, type: string, message: string, createdAt: string, candidateId?: string, metadata: Partial<RunHistoryEvent> = {}): RunHistoryEvent {
  return {
    eventId: `event_${randomUUID()}`,
    runId,
    candidateId,
    type,
    message: sanitizeHistoryText(message),
    createdAt,
    ...metadata
  };
}

function redactCandidate(candidate: GeneratedCandidate): GeneratedCandidate {
  return {
    ...candidate,
    error: candidate.error ? sanitizeHistoryText(candidate.error) : undefined
  };
}

function candidateFileName(candidate: GeneratedCandidate): string {
  const extName = path.extname(candidate.filename) || ".png";
  const baseName = sanitizeFileName(candidate.filename.replace(/\.[^.]+$/u, ""));
  return `${baseName}_v${candidate.version ?? 1}_${candidate.candidateId.slice(-8)}${extName === ".png" ? extName : ".png"}`;
}

function sanitizeFileName(value: string): string {
  return value.replace(/[<>:"/\\|?*\u0000-\u001F]/gu, "_").replace(/\s+/gu, "_").trim() || `asset_${randomUUID()}`;
}

async function writeImageUrlToFile(imageUrl: string, destination: string): Promise<void> {
  const dataUrl = /^data:(?<mime>[^;]+);base64,(?<data>.+)$/u.exec(imageUrl);
  if (dataUrl?.groups?.data) {
    await fs.writeFile(destination, Buffer.from(dataUrl.groups.data, "base64"));
    return;
  }
  const response = await fetch(imageUrl);
  if (!response.ok) throw new Error(`Failed to download generated image: ${response.status}`);
  await fs.writeFile(destination, Buffer.from(await response.arrayBuffer()));
}
