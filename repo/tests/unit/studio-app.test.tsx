import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  StudioApp,
  buildUserEditRequest,
  buildComparisonCards,
  canCompareGenerators,
  canGenerateWithProvider,
  cancelCompareRun,
  createCompareRun,
  createSinglePromptAsset,
  demoProviders,
  getCompareEtaText,
  getImportIssueMessage,
  hasComparablePrompt,
  getReviewableAssets,
  getReviewAssetsByFilter,
  getVisibleCsvRows,
  hasGeneratedImage,
  isCsvFileCandidate,
  parseCsvTextToAssetRequests,
  promptWasMutated,
  selectAdjacentCsvPromptAsset,
  selectNextComparisonAsset,
  setCompareRunWinner,
  validateSelectedCsvPrompt,
  type AssetRequest
} from "../../apps/desktop/src/studio-app";

const assets: AssetRequest[] = [
  { assetRequestId: "a1", filename: "apple_01.png", prompt: "Glossy apple tile", category: "fruit", status: "ready" },
  { assetRequestId: "a2", filename: "gear_01.png", prompt: "Settings gear icon", category: "ui", status: "ready" },
  { assetRequestId: "a3", filename: "tree_bad.png", prompt: "Tree prop", category: "environment", status: "blocked" }
];

const mixedReviewAssets: AssetRequest[] = [
  { assetRequestId: "g1", filename: "generated_alpha_with_a_very_long_filename_that_should_not_expand_columns.png", prompt: "Alpha", category: "icons", status: "generated", imageUrl: "data:image/png;base64,alpha", filePath: "generated/alpha.png" },
  { assetRequestId: "r1", filename: "ready_only_should_not_be_in_main_grid.png", prompt: "Ready", category: "icons", status: "ready" },
  { assetRequestId: "g2", filename: "approved_beta.png", prompt: "Beta", category: "icons", status: "approved", imageUrl: "data:image/png;base64,beta", filePath: "generated/beta.png" },
  { assetRequestId: "g3", filename: "rejected_gamma.png", prompt: "Gamma", category: "icons", status: "rejected", imageUrl: "data:image/png;base64,gamma", filePath: "generated/gamma.png" },
  { assetRequestId: "r2", filename: "warning_not_generated.png", prompt: "Warning", category: "icons", status: "warning" }
];

const variantReviewAssets: AssetRequest[] = [
  {
    assetRequestId: "asset-variant",
    candidateId: "candidate-v1",
    filename: "cover.png",
    prompt: "Original cover prompt",
    originalPrompt: "Original cover prompt",
    providerId: "gemini",
    model: "imagen",
    version: 1,
    actionType: "generate",
    status: "generated",
    imageUrl: "data:image/png;base64,v1",
    filePath: "generated/v1.png"
  },
  {
    assetRequestId: "asset-variant",
    candidateId: "candidate-v2",
    parentCandidateId: "candidate-v1",
    filename: "cover.png",
    prompt: "Edit selected image prompt",
    originalPrompt: "Original cover prompt",
    editRequest: "Make the title yellow",
    synthesizedEditPrompt: "Edit the selected generated image. Apply these requested refinements: Make the title yellow",
    providerId: "gemini",
    model: "imagen",
    version: 2,
    actionType: "refine",
    refinementMode: "prompt_preservation_fallback",
    status: "approved",
    imageUrl: "data:image/png;base64,v2",
    filePath: "generated/v2.png"
  }
];

function renderApp(element: React.ReactElement) {
  return renderToStaticMarkup(element);
}

describe("simplified Studio flow", () => {
  it("includes Leonardo AI as a generator option", () => {
    expect(demoProviders.find((provider) => provider.providerId === "leonardo")).toMatchObject({
      displayName: "Leonardo AI",
      modelIds: ["b24e16ff-06e3-43eb-8d33-4416c2d75876"]
    });
  });

  it("includes Stable Diffusion as a generator option", () => {
    expect(demoProviders.find((provider) => provider.providerId === "stability")).toMatchObject({
      displayName: "Stable Diffusion",
      modelIds: ["sd3.5-medium"]
    });
  });

  it("Import screen shows upload-first flow", () => {
    const html = renderApp(<StudioApp assets={assets} initialStage="import" />);
    expect(html).toContain("Drop your CSV here");
    expect(html).toContain("or choose file");
    expect(html).toContain("filename + prompt required");
    expect(html).toContain("type=\"file\"");
    expect(html).toContain("accept=\".csv,text/csv\"");
    expect(html).toContain("Choose CSV file");
  });

  it("Single Prompt import mode shows manual prompt fields and generator selection", () => {
    const html = renderApp(<StudioApp initialStage="import" initialInputMode="single_prompt" />);
    expect(html).toContain("Single Prompt");
    expect(html).toContain("Compare one prompt");
    expect(html).toContain("Single prompt text");
    expect(html).toContain("Optional output filename");
    expect(html).toContain("Optional category or tag");
    expect(html).toContain("Compare generators");
    expect(html).not.toContain("Drop your CSV here");
  });

  it("Import upload accepts CSV candidates and rejects non-CSV files", () => {
    expect(isCsvFileCandidate({ name: "batch.csv" })).toBe(true);
    expect(isCsvFileCandidate({ name: "batch.CSV" })).toBe(true);
    expect(isCsvFileCandidate({ name: "batch.txt", type: "text/plain" })).toBe(false);
  });

  it("CSV parsing preserves exact prompt text from the uploaded file", () => {
    const parsed = parseCsvTextToAssetRequests('filename,prompt,category\napple.png,"Glossy apple, centered",fruit');
    expect(parsed).toHaveLength(1);
    expect(parsed[0]?.filename).toBe("apple.png");
    expect(parsed[0]?.prompt).toBe("Glossy apple, centered");
    expect(parsed[0]?.status).toBe("ready");
  });

  it("CSV parsing accepts semicolon-delimited Excel CSV and BOM headers", () => {
    const parsed = parseCsvTextToAssetRequests('\uFEFFfilename;prompt;category\napple.png;"Glossy apple, centered";fruit');
    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toMatchObject({
      filename: "apple.png",
      prompt: "Glossy apple, centered",
      category: "fruit",
      status: "ready"
    });
  });

  it("CSV parsing accepts common filename and prompt header aliases", () => {
    const parsed = parseCsvTextToAssetRequests("asset filename;image prompt;section\ncoin.png;Gold coin exact prompt;icons");
    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toMatchObject({
      filename: "coin.png",
      prompt: "Gold coin exact prompt",
      section: "icons",
      status: "ready"
    });
  });

  it("CSV parsing accepts Norwegian filename and prompt aliases", () => {
    const parsed = parseCsvTextToAssetRequests("filnavn;beskrivelse\nmynt.png;Eksakt norsk prompt");
    expect(parsed[0]).toMatchObject({
      filename: "mynt.png",
      prompt: "Eksakt norsk prompt",
      status: "ready"
    });
  });

  it("CSV parsing accepts spaced and case-varied headers", () => {
    const parsed = parseCsvTextToAssetRequests(" Image Filename ; Generation Prompt \r\nhero.png;Exact hero prompt");
    expect(parsed[0]).toMatchObject({
      filename: "hero.png",
      prompt: "Exact hero prompt",
      status: "ready"
    });
  });

  it("CSV parsing reads prompt and instructions by header name regardless of column order", () => {
    const instructionsFirst = parseCsvTextToAssetRequests("instructions,filename,prompt\nTransparent background,coin.png,Gold coin");
    const promptFirst = parseCsvTextToAssetRequests("prompt,filename,instrukser\nGold coin,coin.png,Transparent background");
    expect(instructionsFirst[0]).toMatchObject({
      filename: "coin.png",
      prompt: "Gold coin\n\nTransparent background",
      status: "ready"
    });
    expect(promptFirst[0]).toMatchObject({
      filename: "coin.png",
      prompt: "Gold coin\n\nTransparent background",
      status: "ready"
    });
  });

  it("CSV parsing can use instructions as the generation prompt when no prompt column exists", () => {
    const parsed = parseCsvTextToAssetRequests("filnavn;instrukser\ncover.png;Lag et neon cover");
    expect(parsed[0]).toMatchObject({
      filename: "cover.png",
      prompt: "Lag et neon cover",
      status: "ready"
    });
  });

  it("CSV parsing preserves quoted delimiters and multiline prompts", () => {
    const semicolon = parseCsvTextToAssetRequests('filename;prompt\ncoin.png;"Gold coin; centered"');
    const comma = parseCsvTextToAssetRequests('filename,prompt\ncoin.png,"Gold coin, centered"');
    const multiline = parseCsvTextToAssetRequests('filename,prompt\r\nstory.png,"Line one\nLine two"');
    expect(semicolon[0]?.prompt).toBe("Gold coin; centered");
    expect(comma[0]?.prompt).toBe("Gold coin, centered");
    expect(multiline[0]?.prompt).toBe("Line one\nLine two");
    expect(multiline[0]?.status).toBe("ready");
  });

  it("CSV parsing reports unknown headers with found columns", () => {
    const parsed = parseCsvTextToAssetRequests("title;copy\nasset.png;Prompt text");
    expect(parsed).toHaveLength(1);
    expect(parsed[0]?.status).toBe("blocked");
    expect(parsed[0]?.filename).toBe("");
    expect(parsed[0]?.prompt).toBe("");
    expect(parsed[0]?.statusReason).toContain("Could not find filename column. Found columns: title, copy.");
    expect(parsed[0]?.statusReason).toContain("Could not find prompt column. Found columns: title, copy.");
    expect(getImportIssueMessage(parsed)).toContain("Could not find filename column");
  });

  it("CSV parsing warns on duplicate filenames and keeps empty imports empty", () => {
    const parsed = parseCsvTextToAssetRequests("filename,prompt\napple.png,One\napple.png,Two");
    expect(parsed).toHaveLength(2);
    expect(parsed.map((asset) => asset.status)).toEqual(["warning", "warning"]);
    expect(parseCsvTextToAssetRequests("filename,prompt\n")).toEqual([]);
  });

  it("after CSV upload, Import screen is minimal and does not show full table by default", () => {
    const html = renderApp(<StudioApp assets={assets} initialStage="import" initialImported />);
    expect(html).toContain("Your batch is ready");
    expect(html).toContain("3 assets found - 2 ready - 1 need fixing");
    expect(html).toContain("Continue");
    expect(html).toContain("Upload new CSV");
    expect(html).toContain("Start over");
    expect(html).toContain("Upload new CSV file");
    expect(html).toContain("Prompt policy: Exact CSV passthrough");
    expect(html).not.toContain("AURORA recommendation");
    expect(html).not.toContain("apple_01.png");
  });

  it("CSV details expand only after user action", () => {
    expect(getVisibleCsvRows(assets, false)).toHaveLength(0);
    expect(getVisibleCsvRows(assets, true).map((asset) => asset.filename)).toEqual(["apple_01.png", "gear_01.png", "tree_bad.png"]);
    const html = renderApp(<StudioApp assets={assets} initialStage="import" initialImported initialCsvDetailsOpen />);
    expect(html).toContain("apple_01.png");
  });

  it("Generator selection requires at least two generators for comparison", () => {
    expect(canCompareGenerators(["gemini"])).toBe(false);
    expect(canCompareGenerators(["gemini", "chatgpt"])).toBe(true);
    const html = renderApp(<StudioApp initialStage="generators" initialSelectedProviderIds={["gemini"]} />);
    expect(html).toContain("Choose generators");
    expect(html).toContain("Compare selected generators");
    expect(html).toContain("Select at least two ready generators before comparison.");
  });

  it("Generator selection only offers a direct path when ChatGPT is the sole ready provider", () => {
    const providers = demoProviders.map((provider) =>
      provider.providerId === "chatgpt"
        ? provider
        : { ...provider, credentialStatus: "missing" as const, capabilityStatus: "unknown" as const }
    );
    const html = renderApp(
      <StudioApp
        providers={providers}
        initialStage="generators"
        initialSelectedProviderIds={["gemini", "chatgpt", "grok"]}
      />
    );
    expect(html).toContain("Compare selected generators");
    expect(html).toContain("Only ChatGPT Images is ready. Add provider keys to compare results.");
    expect(html).toContain("credentials missing");
  });

  it("Generator selection can retry providers with present but unverified keys", () => {
    expect(canGenerateWithProvider({
      providerId: "gemini",
      displayName: "Gemini / Imagen",
      modelIds: ["gemini-3.1-flash-image"],
      enabled: true,
      credentialStatus: "valid",
      capabilityStatus: "unknown",
      previewTone: "pearl",
      readinessStatus: "key_present_unverified",
      readinessMessage: "Previous Gemini attempt failed; retry allowed."
    })).toBe(true);
    expect(canGenerateWithProvider({
      providerId: "gemini",
      displayName: "Gemini / Imagen",
      modelIds: ["gemini-3.1-flash-image"],
      enabled: true,
      credentialStatus: "valid",
      capabilityStatus: "unknown",
      previewTone: "pearl",
      readinessStatus: "failed_probe",
      readinessMessage: "API key permission failed."
    })).toBe(false);
  });

  it("Provider comparison sends exact CSV prompt to all selected providers", () => {
    const prompt = "Glossy apple tile";
    const cards = buildComparisonCards(prompt, demoProviders, ["gemini", "chatgpt", "grok"]);
    expect(cards).toHaveLength(3);
    expect(cards.every((card) => card.promptSent === prompt)).toBe(true);
  });

  it("Comparison runs keep prompt metadata and exact provider prompt", () => {
    const csvAsset = { ...assets[1]!, rowNumber: 3 };
    const run = createCompareRun(["gemini", "chatgpt"], 1_000, csvAsset);
    expect(run).toMatchObject({
      assetId: "a2",
      sourceType: "csv",
      csvRowNumber: 3,
      filename: "gear_01.png",
      prompt: "Settings gear icon",
      providerIds: ["gemini", "chatgpt"],
      selectedProviderIds: ["gemini", "chatgpt"]
    });
    expect(run.results).toEqual(run.jobs);
    expect(buildComparisonCards(run.prompt, demoProviders, run.selectedProviderIds).every((card) => card.promptSent === assets[1]?.prompt)).toBe(true);
  });

  it("Single prompt comparison runs use synthetic asset metadata without mutating prompt", () => {
    const prompt = "Album cover for Echo Groove, neon yellow text, black background, vinyl record theme";
    const asset = createSinglePromptAsset(prompt, 1_000, "", "album art");
    const run = createCompareRun(["gemini", "chatgpt"], 1_000, asset, "single_prompt");
    expect(asset.assetRequestId).toBe("single_prompt_1000");
    expect(asset.filename).toMatch(/^album_cover_for_echo_groove_neon_yellow_text.*_001\.png$/u);
    expect(run).toMatchObject({
      sourceType: "single_prompt",
      assetId: "single_prompt_1000",
      prompt,
      category: "album art",
      providerIds: ["gemini", "chatgpt"]
    });
    expect(promptWasMutated(prompt, run.prompt)).toBe(false);
  });

  it("Compare another prompt prefers untested CSV rows and cycles after all are compared", () => {
    const first = createCompareRun(["gemini", "chatgpt"], 1_000, assets[0]);
    expect(selectNextComparisonAsset(assets, [first], first)?.assetRequestId).toBe("a2");
    const second = createCompareRun(["gemini", "chatgpt"], 2_000, assets[1]);
    expect(selectNextComparisonAsset(assets, [first, second], second)?.assetRequestId).toBe("a3");
    const third = createCompareRun(["gemini", "chatgpt"], 3_000, assets[2]);
    expect(selectNextComparisonAsset(assets, [first, second, third], third)?.assetRequestId).toBe("a1");
  });

  it("CSV prompt validation and adjacent selection support manual row choice", () => {
    const rows: AssetRequest[] = [
      { assetRequestId: "bad", filename: "", prompt: "Prompt with missing filename", status: "blocked", statusReason: "missing filename", rowNumber: 2 },
      { assetRequestId: "ready-1", filename: "one.png", prompt: "Prompt one", status: "ready", rowNumber: 3 },
      { assetRequestId: "ready-2", filename: "two.png", prompt: "Prompt two", status: "ready", rowNumber: 4 }
    ];
    expect(validateSelectedCsvPrompt(undefined)).toBe("No CSV prompt selected.");
    expect(validateSelectedCsvPrompt({ ...rows[0]! })).toBe("Selected CSV row is blocked: missing filename");
    expect(validateSelectedCsvPrompt(rows[1])).toBe("");
    expect(selectAdjacentCsvPromptAsset(rows, "ready-1", "next")?.assetRequestId).toBe("ready-2");
    expect(selectAdjacentCsvPromptAsset(rows, "ready-1", "previous")?.assetRequestId).toBe("ready-2");
  });

  it("Provider comparison can still select CSV rows that have prompt text but import issues", () => {
    const importIssueRows: AssetRequest[] = [
      { assetRequestId: "blocked-usable", filename: "tree.png", prompt: "Tree prompt", status: "blocked" },
      { assetRequestId: "warn", filename: "coin.png", prompt: "Coin prompt", status: "warning" }
    ];
    expect(selectNextComparisonAsset(importIssueRows, [])?.assetRequestId).toBe("warn");
    expect(selectNextComparisonAsset(importIssueRows.slice(0, 1), [])?.assetRequestId).toBe("blocked-usable");
  });

  it("Comparable prompt selection prefers ready, then warning, then blocked rows with usable metadata", () => {
    expect(hasComparablePrompt({ filename: "", prompt: "Prompt with no filename", status: "blocked" })).toBe(false);
    expect(hasComparablePrompt({ filename: "warn.png", prompt: "Warning prompt", status: "warning" })).toBe(true);
    expect(hasComparablePrompt({ filename: "blocked.png", prompt: "Blocked prompt", status: "blocked" })).toBe(true);
    const rows: AssetRequest[] = [
      { assetRequestId: "blocked-empty-filename", filename: "", prompt: "Do not use", status: "blocked" },
      { assetRequestId: "warn", filename: "coin.png", prompt: "Coin prompt", status: "warning" },
      { assetRequestId: "blocked", filename: "tree.png", prompt: "Tree prompt", status: "blocked" }
    ];
    expect(selectNextComparisonAsset(rows, [])?.assetRequestId).toBe("warn");
    expect(selectNextComparisonAsset(rows.filter((row) => row.status === "blocked"), [])?.assetRequestId).toBe("blocked");
  });

  it("Winner selection is tracked per comparison run", () => {
    const appleRun = setCompareRunWinner(createCompareRun(["gemini", "chatgpt"], 1_000, assets[0]), "gemini");
    const gearRun = setCompareRunWinner(createCompareRun(["gemini", "chatgpt"], 2_000, assets[1]), "chatgpt");
    expect(appleRun.selectedWinnerProviderId).toBe("gemini");
    expect(gearRun.selectedWinnerProviderId).toBe("chatgpt");
  });

  it("Provider comparison displays one image card per selected provider", () => {
    const html = renderApp(<StudioApp assets={assets} initialStage="compare" initialSelectedProviderIds={["gemini", "chatgpt"]} />);
    expect(html).toContain("Ready to test generators");
    expect(html).toContain("Start test");
    expect(html).toContain("Gemini / Imagen");
    expect(html).toContain("ChatGPT Images");
    expect(html).not.toContain("Grok");
  });

  it("Provider comparison running state shows progress, ETA and every selected provider job", () => {
    const compareRun = createCompareRun(["gemini", "chatgpt", "grok"], 1_000);
    const html = renderApp(
      <StudioApp
        assets={assets}
        initialStage="compare"
        initialCompareRun={compareRun}
        initialSelectedProviderIds={["gemini", "chatgpt", "grok"]}
      />
    );
    expect(html).toContain("Testing generators");
    expect(html).toContain("0 / 3 complete");
    expect(html).toContain("Estimating time...");
    expect(html).toContain("Cancel");
    expect(html).toContain("Gemini / Imagen");
    expect(html).toContain("ChatGPT Images");
    expect(html).toContain("Grok");
    expect(html).toContain("Waiting...");
  });

  it("Compare ETA uses average completed duration for remaining jobs", () => {
    const compareRun = {
      ...createCompareRun(["gemini", "chatgpt", "grok"], 1_000),
      jobs: [
        { providerId: "gemini", status: "success" as const, startedAt: 1_000, completedAt: 6_000 },
        { providerId: "chatgpt", status: "generating" as const, startedAt: 2_000 },
        { providerId: "grok", status: "queued" as const }
      ]
    };
    expect(getCompareEtaText(compareRun, 6_000)).toBe("About 10s left");
  });

  it("Cancelled compare runs keep completed results and cancel unfinished jobs", () => {
    const compareRun = {
      ...createCompareRun(["gemini", "chatgpt", "grok"], 1_000),
      jobs: [
        { providerId: "gemini", status: "success" as const, imageUrl: "preview", startedAt: 1_000, completedAt: 2_000 },
        { providerId: "chatgpt", status: "generating" as const, startedAt: 1_500 },
        { providerId: "grok", status: "queued" as const }
      ]
    };
    const cancelled = cancelCompareRun(compareRun, 3_000);
    expect(cancelled.status).toBe("cancelled");
    expect(cancelled.jobs.map((job) => job.status)).toEqual(["success", "cancelled", "cancelled"]);
  });

  it("Failed provider jobs stay visible with Retry", () => {
    const compareRun = {
      ...createCompareRun(["gemini", "chatgpt"], 1_000),
      status: "complete" as const,
      jobs: [
        { providerId: "gemini", status: "success" as const, imageUrl: "preview", startedAt: 1_000, completedAt: 2_000 },
        { providerId: "chatgpt", status: "failed" as const, error: "Provider timeout", startedAt: 1_000, completedAt: 2_500 }
      ]
    };
    const html = renderApp(
      <StudioApp
        assets={assets}
        initialStage="compare"
        initialCompareRun={compareRun}
        initialSelectedProviderIds={["gemini", "chatgpt"]}
      />
    );
    expect(html).toContain("Choose the best result");
    expect(html).toContain("Generation failed");
    expect(html).toContain("Retry");
    expect(html).toContain("Provider timeout");
    const failedCardStart = html.indexOf("ChatGPT Images Generation failed");
    const failedCardHtml = html.slice(failedCardStart, html.indexOf("</article>", failedCardStart));
    expect(failedCardHtml).not.toContain("Download");
  });

  it("Completed comparisons render real generated image URLs", () => {
    const compareRun = {
      ...createCompareRun(["gemini", "chatgpt"], 1_000),
      status: "complete" as const,
      jobs: [
        { providerId: "gemini", status: "success" as const, imageUrl: "data:image/png;base64,abc", startedAt: 1_000, completedAt: 2_000 },
        { providerId: "chatgpt", status: "success" as const, imageUrl: "data:image/png;base64,def", startedAt: 1_000, completedAt: 2_500 }
      ]
    };
    const html = renderApp(
      <StudioApp
        assets={assets}
        initialStage="compare"
        initialCompareRun={compareRun}
        initialSelectedProviderIds={["gemini", "chatgpt"]}
      />
    );
    expect(html).toContain("Test finished. Same exact prompt across connected generators.");
    expect(html).toContain("Compare another prompt");
    expect(html).toContain("Download");
    expect(html).toContain("src=\"data:image/png;base64,abc\"");
    expect(html).toContain("Complete");
  });

  it("Winner selection can apply provider to full batch", () => {
    const html = renderApp(<StudioApp initialStage="compare" initialWinnerId="gemini" />);
    expect(html).toContain("Use Gemini / Imagen for this batch?");
    expect(html).toContain("Use for full batch");
  });

  it("Winner selection in single prompt mode avoids batch strategy actions", () => {
    const run = setCompareRunWinner(createCompareRun(["gemini", "chatgpt"], 1_000, createSinglePromptAsset("Neon music poster", 1_000), "single_prompt"), "gemini");
    const html = renderApp(
      <StudioApp
        initialStage="compare"
        initialCompareRun={run}
        initialSelectedProviderIds={["gemini", "chatgpt"]}
      />
    );
    expect(html).toContain("Gemini / Imagen chosen");
    expect(html).toContain("Send to Review");
    expect(html).toContain("Compare another prompt");
    expect(html).not.toContain("Use Gemini / Imagen for this batch?");
    expect(html).not.toContain("Use for full batch");
  });

  it("Generate screen shows start/pause/stop without full queue by default", () => {
    const ready = renderApp(<StudioApp initialStage="generate" />);
    expect(ready).toContain("Ready to generate");
    expect(ready).toContain("Start generation");
    expect(ready).not.toContain("queue-row");

    const running = renderApp(<StudioApp initialStage="generate" initialGenerationStarted />);
    expect(running).toContain("Pause");
    expect(running).toContain("Stop");
    expect(running).toContain("Show queue");
  });

  it("Generate screen reports runtime progress instead of a fixed placeholder", () => {
    const html = renderApp(
      <StudioApp
        initialStage="generate"
        initialGenerationStarted
        assets={[
          { assetRequestId: "a1", filename: "apple.png", prompt: "Apple", status: "ready" },
          { assetRequestId: "a2", filename: "gear.png", prompt: "Gear", status: "ready" }
        ]}
      />
    );
    expect(html).toContain("0%");
    expect(html).not.toContain("42%");
  });

  it("Review screen supports preview, approve, reject and regenerate", () => {
    const html = renderApp(<StudioApp assets={mixedReviewAssets} initialStage="review" />);
    expect(html).toContain("Review images");
    expect(html).toContain("Generated image review grid");
    expect(html).toContain("Approve");
    expect(html).toContain("Approve selected");
    expect(html).toContain("Approve all");
    expect(html).toContain("Select visible");
    expect(html).toContain("Refine");
    expect(html).toContain("Regenerate");
    expect(html).toContain("Reject");
  });

  it("Review screen shows version lineage, edit metadata, and variant comparison controls", () => {
    const html = renderApp(<StudioApp assets={variantReviewAssets} initialStage="review" />);
    expect(html).toContain("Version v1");
    expect(html).toContain("Variants");
    expect(html).toContain("v1");
    expect(html).toContain("v2");
    expect(html).toContain("Compare variants");
    expect(html).toContain("Original prompt:");
    expect(html).toContain("Original cover prompt");
  });

  it("Review can display refined candidate metadata when v2 is selected", () => {
    const html = renderApp(<StudioApp assets={[variantReviewAssets[1]!, variantReviewAssets[0]!]} initialStage="review" />);
    expect(html).toContain("Make the title yellow");
    expect(html).toContain("prompt preservation fallback");
  });

  it("Structured refinement controls build a traceable user edit request", () => {
    expect(buildUserEditRequest({
      fontStyle: "More elegant font",
      textColor: "yellow",
      glowIntensity: "Weaker glow",
      polishReadability: true
    }, "Keep everything else.")).toBe("More elegant font; Text color: yellow; Weaker glow; General polish and stronger readability; Keep everything else.");
  });

  it("Review main grid renders generated assets without interleaving ready-only cards", () => {
    const html = renderApp(<StudioApp assets={mixedReviewAssets} initialStage="review" />);
    const gridStart = html.indexOf("Generated image review grid");
    const notGeneratedStart = html.indexOf("Not generated yet");
    const gridHtml = html.slice(gridStart, notGeneratedStart);
    expect(gridHtml).toContain("generated_alpha_with_a_very_long_filename");
    expect(gridHtml).toContain("approved_beta.png");
    expect(gridHtml).toContain("rejected_gamma.png");
    expect(gridHtml).not.toContain("ready_only_should_not_be_in_main_grid.png");
    expect(html).toContain("Not generated yet (2)");
  });

  it("Review empty state appears when no generated outputs exist", () => {
    const html = renderApp(<StudioApp assets={assets} initialStage="review" />);
    expect(html).toContain("No generated images ready for review yet.");
    expect(html).toContain("Not generated yet");
    expect(html).not.toContain("preview-panel");
  });

  it("Review filters count and select only generated reviewable assets", () => {
    expect(mixedReviewAssets.map(hasGeneratedImage)).toEqual([true, false, true, true, false]);
    expect(getReviewableAssets(mixedReviewAssets).map((asset) => asset.filename)).toEqual([
      "generated_alpha_with_a_very_long_filename_that_should_not_expand_columns.png",
      "approved_beta.png",
      "rejected_gamma.png"
    ]);
    expect(getReviewAssetsByFilter(mixedReviewAssets, "All")).toHaveLength(3);
    expect(getReviewAssetsByFilter(mixedReviewAssets, "Needs review").map((asset) => asset.filename)).toEqual([
      "generated_alpha_with_a_very_long_filename_that_should_not_expand_columns.png"
    ]);
    expect(getReviewAssetsByFilter(mixedReviewAssets, "Approved").map((asset) => asset.filename)).toEqual(["approved_beta.png"]);
    expect(getReviewAssetsByFilter(mixedReviewAssets, "Rejected").map((asset) => asset.filename)).toEqual(["rejected_gamma.png"]);

    const html = renderApp(<StudioApp assets={mixedReviewAssets} initialStage="review" />);
    expect(html).toContain("All (3)");
    expect(html).toContain("Needs review (1)");
    expect(html).toContain("Approved (1)");
    expect(html).toContain("Rejected (1)");
  });

  it("Review layout CSS uses stable columns and no absolute preview overlay", () => {
    const css = readFileSync(new URL("../../apps/desktop/src/styles.css", import.meta.url), "utf8");
    expect(css).toContain("grid-template-columns: minmax(0, 1fr) minmax(340px, 420px);");
    expect(css).toContain(".review-main-column");
    expect(css).toContain("min-width: 0;");
    expect(css).toContain("position: sticky;");
    expect(css).toContain("grid-template-columns: 1fr;");
    const previewPanelBlocks: string[] = [];
    let previewStart = css.indexOf(".preview-panel {");
    while (previewStart >= 0) {
      previewPanelBlocks.push(css.slice(previewStart, css.indexOf("}", previewStart)));
      previewStart = css.indexOf(".preview-panel {", previewStart + 1);
    }
    expect(previewPanelBlocks.join("\n")).not.toContain("position: absolute;");
  });

  it("Export screen defaults to approved-only", () => {
    const html = renderApp(<StudioApp initialStage="export" />);
    expect(html).toContain("Export approved assets");
    expect(html).toContain("Include unreviewed");
    expect(html).toContain("exports to repo/exports");
    expect(html).toContain("Image folder name");
    expect(html).not.toContain("target /exports/latest");
    expect(html).toContain("disabled");
  });

  it("Settings shows readiness states instead of blanket connected labels", () => {
    const html = renderApp(<StudioApp initialStage="settings" />);
    expect(html).toContain("Provider settings");
    expect(html).toContain("Refresh provider status");
    expect(html).toContain("Provider has not been probed in this session.");
    expect(html).not.toContain(": connected");
  });

  it("Prompt policy remains exact CSV passthrough by default", () => {
    const html = renderApp(<StudioApp assets={assets} initialStage="compare" />);
    expect(html).toContain("Prompt policy: Exact CSV passthrough");
  });

  it("Generator picker exposes provider status refresh", () => {
    const html = renderApp(<StudioApp assets={assets} initialStage="generators" />);
    expect(html).toContain("Choose generators");
    expect(html).toContain("Refresh provider status");
  });

  it("No hidden prompt augmentation is introduced", () => {
    const prompt = "Glossy apple tile";
    const cards = buildComparisonCards(prompt, demoProviders, ["gemini", "chatgpt"]);
    expect(cards.every((card) => !promptWasMutated(prompt, card.promptSent))).toBe(true);
    expect(cards.map((card) => card.promptSent)).not.toContain("style prefix");
    expect(cards.map((card) => card.promptSent)).not.toContain("negative prompt");
  });
});
