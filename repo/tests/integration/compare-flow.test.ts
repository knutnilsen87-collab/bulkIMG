import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { InMemoryBulkImgRepository } from "@bulkimg/db";
import { importCsvToAssetRequests, nowIso, type Project } from "@bulkimg/domain";
import { ExportService } from "@bulkimg/exporters";
import { createDefaultProviderRegistry, MockProvider, ProviderRegistry } from "@bulkimg/providers";
import { CompareArtifactService, BatchGenerationService, CompareWorkflowService, ReviewService, createProviderRecordsFromAdapters } from "@bulkimg/workers";

let workspace: string;

beforeEach(async () => {
  workspace = await mkdtemp(path.join(tmpdir(), "bulkimg-"));
});

afterEach(async () => {
  await rm(workspace, { recursive: true, force: true });
});

const csv = `filename,prompt,category,section
apple_01,Glossy apple tile,fruit,tiles
gear_01,Settings gear icon,ui,icons`;

describe("full local-first workflow", () => {
  it("imports CSV, compares providers, applies winner, generates, reviews and exports approved assets", async () => {
    const repo = new InMemoryBulkImgRepository();
    const registry = createDefaultProviderRegistry();
    const service = new CompareWorkflowService(repo, registry, new CompareArtifactService(workspace));
    const project: Project = { projectId: "p1", name: "Demo", workspacePath: workspace, createdAt: nowIso(), updatedAt: nowIso() };
    await repo.saveProject(project);
    const imported = importCsvToAssetRequests({ projectId: project.projectId, snapshotPath: "snap.csv", csvText: csv });
    const providerRecords = await createProviderRecordsFromAdapters(registry.list());
    await service.importAndPrepare({ projectId: project.projectId, sourceFile: imported.sourceFile, assetRequests: imported.assetRequests, providers: providerRecords });

    const { run, results } = await service.createRun({
      projectId: project.projectId,
      sourceFile: imported.sourceFile,
      assetRequests: imported.assetRequests,
      selectedProviderIds: ["mock-gemini", "mock-openai"],
      selectedModelIds: { "mock-gemini": "imagen-mock", "mock-openai": "gpt-image-mock" },
      sampleMode: { type: "one_per_category" },
      aspectRatio: "1:1"
    });

    expect(results).toHaveLength(4);
    const terminal = await service.startRun(run.compareRunId);
    expect(terminal.status).toBe("completed");
    const completedResults = await repo.listCompareResults(run.compareRunId);
    expect(completedResults.every((result) => result.promptText === imported.assetRequests.find((asset) => asset.assetRequestId === result.assetRequestId)?.prompt)).toBe(true);
    expect(completedResults.every((result) => result.fileVerified)).toBe(true);

    await service.chooseBatchWinner({
      compareRunId: run.compareRunId,
      selectedProviderId: "mock-gemini",
      selectedModelId: "imagen-mock",
      decidedBy: "tester"
    });
    await service.applyProviderStrategyToBatch(run.compareRunId);

    const batch = new BatchGenerationService(repo, registry, workspace);
    const candidates = await batch.generateApprovedCandidates({ sourceFileId: imported.sourceFile.sourceFileId });
    expect(candidates).toHaveLength(2);

    const review = new ReviewService(repo);
    await review.decide({ candidateId: candidates[0]!.candidateId, assetRequestId: candidates[0]!.assetRequestId, decision: "approved", reviewer: "tester" });

    const exporter = new ExportService(repo);
    const exported = await exporter.exportApprovedAssets({ projectId: project.projectId, destinationPath: path.join(workspace, "export"), profile: "unity" });
    expect(exported.fileCount).toBe(1);
  });

  it("preserves failed provider cards while successful providers complete", async () => {
    const repo = new InMemoryBulkImgRepository();
    const registry = new ProviderRegistry();
    registry.register(new MockProvider({ providerId: "mock-good", displayName: "Good Mock" }));
    registry.register(new MockProvider({ providerId: "mock-fail", displayName: "Fail Mock", failPrompts: ["apple"] }));
    const service = new CompareWorkflowService(repo, registry, new CompareArtifactService(workspace));
    const imported = importCsvToAssetRequests({ projectId: "p1", snapshotPath: "snap.csv", csvText: csv });
    await service.importAndPrepare({
      projectId: "p1",
      sourceFile: imported.sourceFile,
      assetRequests: imported.assetRequests,
      providers: await createProviderRecordsFromAdapters(registry.list())
    });

    const { run } = await service.createRun({
      projectId: "p1",
      sourceFile: imported.sourceFile,
      assetRequests: imported.assetRequests,
      selectedProviderIds: ["mock-good", "mock-fail"],
      selectedModelIds: { "mock-good": "a", "mock-fail": "b" },
      sampleMode: { type: "first_valid" },
      aspectRatio: "1:1"
    });
    const terminal = await service.startRun(run.compareRunId);
    const results = await repo.listCompareResults(run.compareRunId);
    expect(terminal.status).toBe("completed_with_failures");
    expect(results.some((result) => result.status === "success")).toBe(true);
    expect(results.some((result) => result.status === "failed")).toBe(true);
  });
});
