import { describe, expect, it } from "vitest";
import {
  createCompareResults,
  createCompareRun,
  createProviderStrategyFromDecisions,
  importCsvToAssetRequests,
  resolveSampleRows,
  verifyPromptExactness,
  chooseWinner
} from "@bulkimg/domain";

const csv = `filename,prompt,category,section
apple_01,Glossy apple tile,fruit,tiles
berry_01,Glossy berry tile,fruit,tiles
gear_01,Settings gear icon,ui,icons
bad?.png,Invalid filename prompt,ui,icons`;

describe("domain import and compare rules", () => {
  it("validates CSV rows before generation", () => {
    const result = importCsvToAssetRequests({ projectId: "p1", snapshotPath: "snap.csv", csvText: csv });
    expect(result.summary.totalRows).toBe(4);
    expect(result.summary.blocked).toBe(1);
    expect(result.summary.categories).toEqual(["fruit", "ui"]);
  });

  it("requires two providers for compare runs", () => {
    const imported = importCsvToAssetRequests({ projectId: "p1", snapshotPath: "snap.csv", csvText: csv });
    expect(() =>
      createCompareRun({
        projectId: "p1",
        sourceFile: imported.sourceFile,
        assetRequests: imported.assetRequests,
        selectedProviderIds: ["mock-gemini"],
        selectedModelIds: { "mock-gemini": "model" },
        sampleMode: { type: "first_valid" },
        aspectRatio: "1:1"
      })
    ).toThrow(/At least two providers/u);
  });

  it("creates exactly prompts times providers compare jobs", () => {
    const imported = importCsvToAssetRequests({ projectId: "p1", snapshotPath: "snap.csv", csvText: csv });
    const { run, selectedAssets } = createCompareRun({
      projectId: "p1",
      sourceFile: imported.sourceFile,
      assetRequests: imported.assetRequests,
      selectedProviderIds: ["mock-gemini", "mock-openai", "mock-stability"],
      selectedModelIds: { "mock-gemini": "a", "mock-openai": "b", "mock-stability": "c" },
      sampleMode: { type: "one_per_category" },
      aspectRatio: "1:1"
    });
    const results = createCompareResults(run, selectedAssets);
    expect(selectedAssets).toHaveLength(2);
    expect(results).toHaveLength(6);
  });

  it("blocks hidden prompt augmentation in exact mode", () => {
    const exact = verifyPromptExactness({
      sourcePrompt: "Glossy apple tile",
      providerPrompt: "Glossy apple tile, ultra quality",
      promptPolicy: "exact_csv_passthrough"
    });
    expect(exact.ok).toBe(false);
  });

  it("replays seeded sample selection", () => {
    const imported = importCsvToAssetRequests({ projectId: "p1", snapshotPath: "snap.csv", csvText: csv });
    const first = resolveSampleRows(imported.assetRequests, { type: "random_n", count: 2, seed: "stable" });
    const second = resolveSampleRows(imported.assetRequests, { type: "random_n", count: 2, seed: "stable" });
    expect(first.map((asset) => asset.assetRequestId)).toEqual(second.map((asset) => asset.assetRequestId));
  });

  it("supersedes prior winner decisions immutably", () => {
    const first = chooseWinner({
      existingDecisions: [],
      compareRunId: "cmp1",
      decisionScope: "batch",
      selectedProviderId: "mock-gemini",
      selectedModelId: "a",
      decidedBy: "tester"
    });
    const second = chooseWinner({
      existingDecisions: [first],
      compareRunId: "cmp1",
      decisionScope: "batch",
      selectedProviderId: "mock-openai",
      selectedModelId: "b",
      decidedBy: "tester"
    });
    expect(second.supersedesDecisionId).toBe(first.compareDecisionId);
  });

  it("creates provider strategy from decisions", () => {
    const decision = chooseWinner({
      existingDecisions: [],
      compareRunId: "cmp1",
      decisionScope: "category",
      category: "fruit",
      selectedProviderId: "mock-gemini",
      selectedModelId: "a",
      decidedBy: "tester"
    });
    const strategy = createProviderStrategyFromDecisions({
      projectId: "p1",
      sourceFileId: "s1",
      compareRunId: "cmp1",
      decisions: [decision],
      fallbackProviderId: "mock-openai",
      fallbackModelId: "b"
    });
    expect(strategy.strategyType).toBe("category");
    expect(strategy.categoryMapping.fruit?.providerId).toBe("mock-gemini");
  });
});
