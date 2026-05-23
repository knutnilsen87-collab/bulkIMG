import { promises as fs } from "node:fs";
import path from "node:path";
import type { BulkImgRepository } from "@bulkimg/db";
import {
  chooseWinner,
  createCompareResults,
  createCompareRun,
  createProviderStrategyFromDecisions,
  hashText,
  makeId,
  nowIso,
  resolveCompareRunTerminalStatus,
  type AssetRequest,
  type CandidateImage,
  type CompareDecision,
  type CompareResult,
  type CompareRun,
  type Id,
  type ProviderRecord,
  type ReviewDecision,
  type SampleMode,
  type SourceFile
} from "@bulkimg/domain";
import { summarizeQa, verifyImageFile } from "@bulkimg/image-qa";
import type { ImageProviderAdapter, ProviderRegistry } from "@bulkimg/providers";
import { createRunManifest, type StructuredLogger } from "@bulkimg/observability";

export class CompareArtifactService {
  constructor(private readonly workspacePath: string) {}

  async initializeRun(run: CompareRun): Promise<string> {
    const runPath = this.runPath(run.compareRunId);
    await fs.mkdir(runPath, { recursive: true });
    await fs.writeFile(path.join(runPath, "compare_run.json"), JSON.stringify(run, null, 2), "utf8");
    return runPath;
  }

  async writePrompt(result: CompareResult): Promise<void> {
    const rowPath = this.resultProviderPath(result);
    await fs.mkdir(rowPath, { recursive: true });
    await fs.writeFile(path.join(path.dirname(rowPath), "prompt.txt"), result.promptText, "utf8");
    await fs.writeFile(
      path.join(path.dirname(rowPath), "prompt_metadata.json"),
      JSON.stringify(
        {
          sourceRowNumber: result.sourceRowNumber,
          filename: result.filename,
          promptHash: result.promptHash
        },
        null,
        2
      ),
      "utf8"
    );
  }

  async writeProviderResult(result: CompareResult, imageBytes: Uint8Array, providerResponse: Record<string, unknown>): Promise<string> {
    const rowPath = this.resultProviderPath(result);
    await fs.mkdir(rowPath, { recursive: true });
    await fs.writeFile(path.join(rowPath, "provider_request.json"), JSON.stringify(result.providerRequest, null, 2), "utf8");
    await fs.writeFile(path.join(rowPath, "provider_response.json"), JSON.stringify(providerResponse, null, 2), "utf8");
    const imagePath = path.join(rowPath, "image.png");
    await fs.writeFile(imagePath, imageBytes);
    await fs.writeFile(path.join(rowPath, "thumbnail.webp"), imageBytes);
    return imagePath;
  }

  async writeVerification(result: CompareResult, verification: unknown): Promise<void> {
    const rowPath = this.resultProviderPath(result);
    await fs.mkdir(rowPath, { recursive: true });
    await fs.writeFile(path.join(rowPath, "verification.json"), JSON.stringify(verification, null, 2), "utf8");
  }

  async writeManifest(run: CompareRun, results: CompareResult[]): Promise<string> {
    const manifestPath = path.join(this.runPath(run.compareRunId), "manifest.json");
    const manifest = createRunManifest({
      runId: run.compareRunId,
      status: run.status,
      sourceFileId: run.sourceFileId,
      resultCount: results.length,
      successCount: results.filter((result) => result.status === "success").length,
      failureCount: results.filter((result) => result.status === "failed").length,
      artifacts: results.map((result) => result.outputPath).filter((item): item is string => Boolean(item))
    });
    await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), "utf8");
    return manifestPath;
  }

  private runPath(compareRunId: Id): string {
    return path.join(this.workspacePath, "compare_runs", compareRunId);
  }

  private resultProviderPath(result: CompareResult): string {
    return path.join(
      this.workspacePath,
      "compare_runs",
      result.compareRunId,
      "prompts",
      `row_${result.sourceRowNumber}_${result.assetRequestId}`,
      result.providerId
    );
  }
}

export class CompareWorkflowService {
  constructor(
    private readonly repo: BulkImgRepository,
    private readonly registry: ProviderRegistry,
    private readonly artifacts: CompareArtifactService,
    private readonly logger?: StructuredLogger
  ) {}

  async importAndPrepare(input: {
    projectId: Id;
    sourceFile: SourceFile;
    assetRequests: AssetRequest[];
    providers: ProviderRecord[];
  }): Promise<void> {
    await this.repo.saveSourceFile(input.sourceFile);
    await this.repo.saveAssetRequests(input.assetRequests);
    await this.repo.saveProviders(input.providers);
  }

  async createRun(input: {
    projectId: Id;
    sourceFile: SourceFile;
    assetRequests: AssetRequest[];
    selectedProviderIds: Id[];
    selectedModelIds: Record<Id, string>;
    sampleMode: SampleMode;
    aspectRatio: string;
  }): Promise<{ run: CompareRun; results: CompareResult[] }> {
    const { run, selectedAssets } = createCompareRun({ ...input, promptPolicy: "exact_csv_passthrough" });
    const results = createCompareResults(run, selectedAssets);
    await this.repo.saveCompareRun(run);
    await this.repo.saveCompareResults(results);
    await this.artifacts.initializeRun(run);
    this.logger?.info("compare_run_created", { compareRunId: run.compareRunId, selectedProviders: input.selectedProviderIds });
    return { run, results };
  }

  async validatePreflight(compareRunId: Id): Promise<CompareRun> {
    const run = await this.requireRun(compareRunId);
    const providers = await this.repo.listProviders();
    for (const providerId of run.selectedProviderIds) {
      const providerRecord = providers.find((provider) => provider.providerId === providerId);
      if (!providerRecord) throw new Error(`Selected provider is missing: ${providerId}`);
      if (providerRecord.credentialStatus !== "valid" && providerRecord.credentialStatus !== "not_required") {
        throw new Error(`Selected provider credential is not valid: ${providerId}`);
      }
      const adapter = this.registry.get(providerId);
      const capabilities = await adapter.getCapabilities();
      if (!capabilities.supportedAspectRatios.includes(run.aspectRatio)) {
        throw new Error(`Provider ${providerId} does not support aspect ratio ${run.aspectRatio}`);
      }
    }
    const updated = { ...run, status: "ready" as const, updatedAt: nowIso() };
    await this.repo.saveCompareRun(updated);
    this.logger?.info("compare_run_preflight_ready", { compareRunId });
    return updated;
  }

  async startRun(compareRunId: Id): Promise<CompareRun> {
    const ready = await this.validatePreflight(compareRunId);
    const running = { ...ready, status: "running" as const, startedAt: nowIso(), updatedAt: nowIso() };
    await this.repo.saveCompareRun(running);
    const results = await this.repo.listCompareResults(compareRunId);
    for (const result of results) await this.executeResult(running, result);
    const finalResults = await this.repo.listCompareResults(compareRunId);
    const terminal = { ...running, status: resolveCompareRunTerminalStatus(finalResults), completedAt: nowIso(), updatedAt: nowIso() };
    await this.repo.saveCompareRun(terminal);
    await this.artifacts.writeManifest(terminal, finalResults);
    this.logger?.info("compare_run_finished", { compareRunId, status: terminal.status });
    return terminal;
  }

  async choosePromptWinner(input: {
    compareRunId: Id;
    assetRequestId: Id;
    selectedProviderId: Id;
    selectedModelId: string;
    decidedBy: string;
    rationale?: string;
  }): Promise<CompareDecision> {
    await this.assertWinnerReferencesSuccess(input.compareRunId, input.assetRequestId, input.selectedProviderId);
    const existing = await this.repo.listCompareDecisions(input.compareRunId);
    const decision = chooseWinner({ ...input, decisionScope: "prompt", existingDecisions: existing });
    await this.repo.saveCompareDecision(decision);
    return decision;
  }

  async chooseCategoryWinner(input: {
    compareRunId: Id;
    category: string;
    selectedProviderId: Id;
    selectedModelId: string;
    decidedBy: string;
    rationale?: string;
  }): Promise<CompareDecision> {
    const existing = await this.repo.listCompareDecisions(input.compareRunId);
    const decision = chooseWinner({ ...input, decisionScope: "category", existingDecisions: existing });
    await this.repo.saveCompareDecision(decision);
    return decision;
  }

  async chooseBatchWinner(input: {
    compareRunId: Id;
    selectedProviderId: Id;
    selectedModelId: string;
    decidedBy: string;
    rationale?: string;
  }): Promise<CompareDecision> {
    const existing = await this.repo.listCompareDecisions(input.compareRunId);
    const decision = chooseWinner({ ...input, decisionScope: "batch", existingDecisions: existing });
    await this.repo.saveCompareDecision(decision);
    return decision;
  }

  async applyProviderStrategyToBatch(compareRunId: Id): Promise<void> {
    const run = await this.requireRun(compareRunId);
    const decisions = await this.repo.listCompareDecisions(compareRunId);
    const strategy = createProviderStrategyFromDecisions({
      projectId: run.projectId,
      sourceFileId: run.sourceFileId,
      compareRunId,
      decisions,
      fallbackProviderId: run.selectedProviderIds[0] ?? "mock-gemini",
      fallbackModelId: run.selectedModelIds[run.selectedProviderIds[0] ?? "mock-gemini"] ?? "default"
    });
    await this.repo.saveProviderStrategy(strategy);
    this.logger?.info("provider_strategy_applied_to_batch", { compareRunId, strategyType: strategy.strategyType });
  }

  private async executeResult(run: CompareRun, result: CompareResult): Promise<void> {
    const adapter = this.registry.get(result.providerId);
    const providerRequest = {
      runId: run.compareRunId,
      jobId: result.compareResultId,
      providerId: result.providerId,
      modelId: result.modelId,
      assetRequestId: result.assetRequestId,
      sourceRowNumber: result.sourceRowNumber,
      filename: result.filename,
      prompt: result.promptText,
      promptPolicy: run.promptPolicy,
      promptTransformId: run.promptTransformId,
      imageCount: 1 as const,
      aspectRatio: run.aspectRatio,
      outputIntent: "provider_comparison" as const
    };
    await this.artifacts.writePrompt(result);
    const calling = { ...result, status: "provider_calling" as const, providerRequest, updatedAt: nowIso() };
    await this.repo.updateCompareResult(calling);
    const generated = await adapter.generateImage(providerRequest);
    if (generated.status === "failed") {
      await this.repo.updateCompareResult({
        ...calling,
        status: "failed",
        error: generated.normalizedError,
        durationMs: generated.generationTimeMs,
        estimatedCost: generated.estimatedCost,
        actualCost: generated.actualCost,
        updatedAt: nowIso()
      });
      this.logger?.warn("compare_result_failed", { compareRunId: run.compareRunId, providerId: result.providerId, error: generated.normalizedError });
      return;
    }
    const imagePath = await this.artifacts.writeProviderResult(calling, generated.imageBytes, generated.providerResponse);
    const verification = await verifyImageFile(imagePath);
    await this.artifacts.writeVerification(calling, verification);
    const status = verification.fileVerified ? "success" : "failed";
    await this.repo.updateCompareResult({
      ...calling,
      status,
      outputPath: imagePath,
      thumbnailPath: imagePath.replace(/image\.png$/u, "thumbnail.webp"),
      durationMs: generated.generationTimeMs,
      estimatedCost: generated.estimatedCost,
      actualCost: generated.actualCost,
      fileVerified: verification.fileVerified,
      qaStatus: summarizeQa(verification),
      error: verification.fileVerified
        ? undefined
        : { code: "provider_generation_error", message: `Image verification failed: ${verification.failures.join(", ")}`, retryable: true },
      updatedAt: nowIso()
    });
    this.logger?.info("compare_result_completed", { compareRunId: run.compareRunId, providerId: result.providerId, fileVerified: verification.fileVerified });
  }

  private async assertWinnerReferencesSuccess(compareRunId: Id, assetRequestId: Id, providerId: Id): Promise<void> {
    const results = await this.repo.listCompareResults(compareRunId);
    const result = results.find(
      (candidate) => candidate.assetRequestId === assetRequestId && candidate.providerId === providerId && candidate.status === "success"
    );
    if (!result) throw new Error("Winner decision must reference a successful compare result.");
  }

  private async requireRun(compareRunId: Id): Promise<CompareRun> {
    const run = await this.repo.getCompareRun(compareRunId);
    if (!run) throw new Error(`Compare run not found: ${compareRunId}`);
    return run;
  }
}

export class BatchGenerationService {
  constructor(
    private readonly repo: BulkImgRepository,
    private readonly registry: ProviderRegistry,
    private readonly artifactRoot: string
  ) {}

  async generateApprovedCandidates(input: { sourceFileId: Id; runId?: Id }): Promise<CandidateImage[]> {
    const strategy = await this.repo.getActiveProviderStrategy(input.sourceFileId);
    if (!strategy?.defaultProviderId || !strategy.defaultModelId) throw new Error("No active provider strategy has been applied.");
    const assets = (await this.repo.listAssetRequests(input.sourceFileId)).filter((asset) => asset.status !== "blocked");
    const candidates: CandidateImage[] = [];
    for (const asset of assets) {
      const providerChoice = strategy.rowMapping[asset.assetRequestId] ?? (asset.category ? strategy.categoryMapping[asset.category] : undefined) ?? {
        providerId: strategy.defaultProviderId,
        modelId: strategy.defaultModelId
      };
      const adapter: ImageProviderAdapter = this.registry.get(providerChoice.providerId);
      const generated = await adapter.generateImage({
        runId: input.runId ?? strategy.providerStrategyId,
        jobId: makeId("job"),
        providerId: providerChoice.providerId,
        modelId: providerChoice.modelId,
        assetRequestId: asset.assetRequestId,
        sourceRowNumber: asset.sourceRowNumber,
        filename: asset.filename,
        prompt: asset.prompt,
        promptPolicy: "exact_csv_passthrough",
        imageCount: 1,
        aspectRatio: "1:1",
        outputIntent: "batch_generation"
      });
      if (generated.status === "failed") continue;
      const destination = path.join(this.artifactRoot, "generated", asset.assetRequestId, `${asset.filename}.png`);
      await fs.mkdir(path.dirname(destination), { recursive: true });
      await fs.writeFile(destination, generated.imageBytes);
      const verification = await verifyImageFile(destination);
      if (!verification.fileVerified || !verification.fileHash || !verification.width || !verification.height) continue;
      const candidate: CandidateImage = {
        candidateId: makeId("candidate"),
        assetRequestId: asset.assetRequestId,
        runId: input.runId ?? strategy.providerStrategyId,
        providerId: providerChoice.providerId,
        modelId: providerChoice.modelId,
        filePath: destination,
        fileHash: verification.fileHash,
        width: verification.width,
        height: verification.height,
        format: "png",
        hasAlpha: Boolean(verification.hasAlpha),
        verificationStatus: "verified",
        createdAt: nowIso()
      };
      await this.repo.saveCandidate(candidate);
      candidates.push(candidate);
    }
    return candidates;
  }
}

export class ReviewService {
  constructor(private readonly repo: BulkImgRepository) {}

  async decide(input: {
    candidateId: Id;
    assetRequestId: Id;
    decision: ReviewDecision["decision"];
    reviewer?: string;
    note?: string;
  }): Promise<ReviewDecision> {
    const decision: ReviewDecision = {
      reviewDecisionId: makeId("review"),
      candidateId: input.candidateId,
      assetRequestId: input.assetRequestId,
      decision: input.decision,
      reasonCodes: [],
      note: input.note,
      reviewer: input.reviewer,
      createdAt: nowIso()
    };
    await this.repo.saveReviewDecision(decision);
    if (input.decision === "approved") {
      const versions = await this.repo.listAssetVersions(input.assetRequestId);
      await this.repo.saveAssetVersion({
        assetVersionId: makeId("version"),
        assetRequestId: input.assetRequestId,
        versionNumber: versions.length + 1,
        candidateId: input.candidateId,
        approvedFilePath: (await this.repo.listCandidates(input.assetRequestId)).find((candidate) => candidate.candidateId === input.candidateId)?.filePath ?? "",
        status: "selected",
        createdAt: nowIso()
      });
    }
    return decision;
  }
}

export function createProviderRecordsFromAdapters(adapters: ImageProviderAdapter[]): Promise<ProviderRecord[]> {
  return Promise.all(
    adapters.map(async (adapter) => {
      const capabilities = await adapter.getCapabilities();
      return {
        providerId: adapter.providerId,
        displayName: adapter.displayName,
        modelIds: capabilities.modelIds,
        enabled: true,
        credentialStatus: "not_required",
        capabilityStatus: "ready",
        supportedAspectRatios: capabilities.supportedAspectRatios,
        estimatedCostPerImage: capabilities.estimatedCostPerImage,
        lastProbeAt: nowIso()
      };
    })
  );
}

export { hashText };
