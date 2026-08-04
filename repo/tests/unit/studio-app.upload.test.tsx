// @vitest-environment jsdom

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StudioApp, createCompareRun, withCompareJobs, type AssetRequest } from "../../apps/desktop/src/studio-app";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const roots: Array<ReturnType<typeof createRoot>> = [];

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  act(() => {
    for (const root of roots) root.unmount();
  });
  roots.length = 0;
  document.body.innerHTML = "";
});

function renderStudioApp(element: React.ReactElement = <StudioApp />) {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => root.render(element));
  return host;
}

function installFetchMock(compareCalls: Array<Record<string, unknown>> = []) {
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes("/api/compare/generate")) {
      const body = JSON.parse(String(init?.body ?? "{}")) as { providerIds: string[]; prompt: string; sourceType?: string };
      compareCalls.push(body);
      return new Response(JSON.stringify({
        reviewRunId: body.sourceType === "single_prompt" ? "run-single-1" : undefined,
        results: body.providerIds.map((providerId, index) => ({
          providerId,
          status: index === 0 ? "success" : "failed",
          imageUrl: index === 0 ? "data:image/png;base64,abc" : undefined,
          runId: body.sourceType === "single_prompt" ? "run-single-1" : undefined,
          candidateId: body.sourceType === "single_prompt" ? `candidate-${providerId}` : undefined,
          error: index === 0 ? undefined : "Provider disabled in test",
          durationMs: 1
        }))
      }));
    }
    throw new Error(`Unexpected fetch in unit test: ${url}`);
  }));
}

function clickButtonByText(host: HTMLElement, text: string) {
  const button = Array.from(host.querySelectorAll("button")).find((item) => item.textContent?.includes(text));
  expect(button).toBeTruthy();
  act(() => button!.dispatchEvent(new MouseEvent("click", { bubbles: true })));
}

function clickCheckboxByLabel(host: HTMLElement, label: string) {
  const checkbox = Array.from(host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')).find((item) => item.getAttribute("aria-label") === label);
  expect(checkbox).toBeTruthy();
  act(() => checkbox!.dispatchEvent(new MouseEvent("click", { bubbles: true })));
}

async function dropCsv(host: HTMLElement, csvText: string, name = "batch.csv") {
  const dropZone = host.querySelector<HTMLElement>(".drop-zone");
  expect(dropZone).not.toBeNull();
  const csvFile = {
    name,
    type: "text/csv",
    text: async () => csvText
  };
  const dropEvent = new Event("drop", { bubbles: true, cancelable: true });
  Object.defineProperty(dropEvent, "dataTransfer", {
    value: { files: [csvFile] }
  });

  await act(async () => {
    dropZone!.dispatchEvent(dropEvent);
    await Promise.resolve();
  });
}

function setTextareaValue(textarea: HTMLTextAreaElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
  setter?.call(textarea, value);
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
}

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("Import upload interactions", () => {
  it("Settings refresh clears cached provider status through the refresh API", async () => {
    const fetchCalls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      fetchCalls.push(url);
      if (url.includes("/api/providers/status")) return new Response(JSON.stringify([]));
      throw new Error(`Unexpected fetch in unit test: ${url}`);
    }));

    const host = renderStudioApp(<StudioApp initialStage="settings" />);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    clickButtonByText(host, "Refresh provider status");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(fetchCalls).toContain("/api/providers/status");
    expect(fetchCalls).toContain("/api/providers/status?refresh=1");
  });

  it("Single Prompt mode renders and compares without a CSV upload", async () => {
    const compareCalls: Array<Record<string, unknown>> = [];
    installFetchMock(compareCalls);
    const host = renderStudioApp();

    clickButtonByText(host, "Single Prompt");
    expect(host.textContent).toContain("Compare one prompt");
    expect(host.textContent).not.toContain("No CSV prompt available for comparison.");

    const textarea = host.querySelector<HTMLTextAreaElement>('textarea[aria-label="Single prompt text"]');
    const nameInput = host.querySelector<HTMLInputElement>('input[aria-label="Optional output filename"]');
    expect(textarea).toBeTruthy();
    await act(async () => {
      setTextareaValue(textarea!, "Album cover for Echo Groove, neon yellow text, black background, vinyl record theme");
      setInputValue(nameInput!, "echo_groove_cover.png");
      await Promise.resolve();
    });

    clickButtonByText(host, "Compare generators");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(host.textContent).toContain("Provider comparison");
    expect(host.textContent).toContain("echo_groove_cover.png");
    expect(host.textContent).toContain("Download");
    expect(host.textContent).toContain("Send to Review");
    expect(host.textContent).toContain("Generation failed");
    expect(host.textContent).not.toContain("No CSV prompt available for comparison.");
    expect(compareCalls[0]).toMatchObject({
      providerIds: ["gemini", "chatgpt"],
      prompt: "Album cover for Echo Groove, neon yellow text, black background, vinyl record theme",
      sourceType: "single_prompt",
      filename: "echo_groove_cover.png",
      displayName: "echo_groove_cover.png"
    });
  });

  it("Single Prompt mode validates prompt and provider count with CSV-independent copy", async () => {
    installFetchMock();
    const host = renderStudioApp(<StudioApp initialInputMode="single_prompt" initialSelectedProviderIds={["gemini"]} />);

    clickButtonByText(host, "Compare generators");
    expect(host.textContent).toContain("Enter a prompt to compare generators.");
    expect(host.textContent).not.toContain("No CSV prompt available for comparison.");

    const textarea = host.querySelector<HTMLTextAreaElement>('textarea[aria-label="Single prompt text"]');
    await act(async () => {
      setTextareaValue(textarea!, "Exact manual prompt");
      await Promise.resolve();
    });
    clickButtonByText(host, "Compare generators");
    expect(host.textContent).toContain("Select at least two available generators.");
  });

  it("uploads a user image, submits a true image edit request, and opens the result in Review", async () => {
    const editBodies: Array<Record<string, unknown>> = [];
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/api/providers/status")) return new Response(JSON.stringify([]));
      if (url === "/api/image-edit") {
        const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        editBodies.push(body);
        return new Response(JSON.stringify({
          run: {
            runId: "run-image-edit",
            sourceType: "image_edit",
            providerId: "gemini",
            model: "gemini-image",
            status: "completed",
            totalCount: 1,
            queuedCount: 0,
            runningCount: 0,
            completedCount: 1,
            failedCount: 0,
            approvedCount: 0,
            rejectedCount: 0,
            exportedCount: 0,
            outputDir: "generated/runs/run-image-edit/images",
            createdAt: new Date().toISOString()
          },
          candidates: [{
            assetRequestId: "uploaded-1",
            candidateId: "edited-1",
            runId: "run-image-edit",
            filename: "portrait_edited.png",
            prompt: "Edit the uploaded image",
            providerId: "gemini",
            model: "gemini-image",
            status: "generated",
            actionType: "refine",
            refinementMode: "provider_image_edit",
            sourceImageUrl: "/api/generated/uploads/portrait.png",
            userEditRequest: "Make the jacket blue",
            imageUrl: "/api/generated/runs/run-image-edit/images/portrait_edited.png",
            filePath: "generated/runs/run-image-edit/images/portrait_edited.png",
            durationMs: 10,
            generatedAt: new Date().toISOString()
          }],
          events: []
        }));
      }
      throw new Error(`Unexpected fetch in unit test: ${url}`);
    }));
    const host = renderStudioApp();
    clickButtonByText(host, "Edit Image");

    const image = new File([new Uint8Array([137, 80, 78, 71])], "portrait.png", { type: "image/png" });
    const dropEvent = new Event("drop", { bubbles: true, cancelable: true });
    Object.defineProperty(dropEvent, "dataTransfer", { value: { files: [image] } });
    await act(async () => {
      host.querySelector<HTMLElement>(".image-edit-dropzone")!.dispatchEvent(dropEvent);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea[aria-label="Image edit request"]');
    act(() => setTextareaValue(textarea!, "Make the jacket blue"));
    expect(host.querySelector<HTMLButtonElement>("button.primary.screen-primary")?.disabled).toBe(false);
    clickButtonByText(host, "Create edited version");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(editBodies).toHaveLength(1);
    expect(editBodies[0]).toMatchObject({
      filename: "portrait.png",
      mimeType: "image/png",
      editRequest: "Make the jacket blue",
      providerId: "gemini",
      preserveSubject: true
    });
    expect(String(editBodies[0]?.imageDataUrl)).toMatch(/^data:image\/png;base64,/u);
    expect(host.textContent).toContain("Review images");
    expect(host.textContent).toContain("portrait_edited.png");
    expect(host.textContent).toContain("provider image edit");
  });

  it("CSV mode still works after a single prompt comparison", async () => {
    const compareCalls: Array<Record<string, unknown>> = [];
    installFetchMock(compareCalls);
    const host = renderStudioApp();

    clickButtonByText(host, "Single Prompt");
    await act(async () => {
      setTextareaValue(host.querySelector<HTMLTextAreaElement>('textarea[aria-label="Single prompt text"]')!, "Manual prompt first");
      await Promise.resolve();
    });
    clickButtonByText(host, "Compare generators");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    clickButtonByText(host, "Import");
    clickButtonByText(host, "CSV Batch");
    await dropCsv(host, "filename,prompt\ncsv_after_single.png,CSV prompt after single");
    clickButtonByText(host, "Continue");
    clickButtonByText(host, "Compare selected generators");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(compareCalls[0]).toMatchObject({ sourceType: "single_prompt", prompt: "Manual prompt first" });
    expect(compareCalls[1]).toMatchObject({ sourceType: "csv", prompt: "CSV prompt after single" });
    expect(host.textContent).toContain("csv_after_single.png");
  });

  it("Single Prompt mode still works after CSV upload", async () => {
    const compareCalls: Array<Record<string, unknown>> = [];
    installFetchMock(compareCalls);
    const host = renderStudioApp();

    await dropCsv(host, "filename,prompt\ncsv_before_single.png,CSV prompt before single");
    clickButtonByText(host, "Single Prompt");
    await act(async () => {
      setTextareaValue(host.querySelector<HTMLTextAreaElement>('textarea[aria-label="Single prompt text"]')!, "Manual prompt after CSV");
      await Promise.resolve();
    });
    clickButtonByText(host, "Compare generators");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(compareCalls[0]).toMatchObject({ sourceType: "single_prompt", prompt: "Manual prompt after CSV" });
    expect(host.textContent).toContain("Manual prompt after CSV");
    expect(host.textContent).not.toContain("No CSV prompt available for comparison.");
  });

  it("clicking the visible drop-zone opens the hidden CSV file input", () => {
    const host = renderStudioApp();
    const input = host.querySelector<HTMLInputElement>('input[type="file"]');
    const dropZone = host.querySelector<HTMLElement>(".drop-zone");
    expect(input).not.toBeNull();
    expect(dropZone).not.toBeNull();

    const clickInput = vi.spyOn(input!, "click").mockImplementation(() => undefined);
    act(() => dropZone!.dispatchEvent(new MouseEvent("click", { bubbles: true })));

    expect(clickInput).toHaveBeenCalledTimes(1);
  });

  it("dropping a CSV file imports it and keeps CSV details collapsed", async () => {
    const host = renderStudioApp();
    const dropZone = host.querySelector<HTMLElement>(".drop-zone");
    expect(dropZone).not.toBeNull();

    const csvFile = {
      name: "real-batch.csv",
      type: "text/csv",
      text: async () => "filename,prompt,category\nreal_asset.png,Exact dropped prompt,test"
    };
    const dropEvent = new Event("drop", { bubbles: true, cancelable: true });
    Object.defineProperty(dropEvent, "dataTransfer", {
      value: { files: [csvFile] }
    });

    await act(async () => {
      dropZone!.dispatchEvent(dropEvent);
      await Promise.resolve();
    });

    expect(host.textContent).toContain("Your batch is ready");
    expect(host.textContent).toContain("1 assets found - 1 ready - 0 need fixing");
    expect(host.textContent).toContain("Prompt policy: Exact CSV passthrough");
    expect(host.textContent).not.toContain("real_asset.png");
  });

  it("dropping an empty CSV does not fall back to demo data", async () => {
    const host = renderStudioApp();
    const dropZone = host.querySelector<HTMLElement>(".drop-zone");
    expect(dropZone).not.toBeNull();

    const csvFile = {
      name: "empty.csv",
      type: "text/csv",
      text: async () => "filename,prompt\n"
    };
    const dropEvent = new Event("drop", { bubbles: true, cancelable: true });
    Object.defineProperty(dropEvent, "dataTransfer", {
      value: { files: [csvFile] }
    });

    await act(async () => {
      dropZone!.dispatchEvent(dropEvent);
      await Promise.resolve();
    });

    expect(host.textContent).toContain("0 assets found");
    expect(host.textContent).toContain("CSV has no asset rows");
    expect(host.textContent).not.toContain("blueberry_tile_01.png");
  });

  it("command palette opens with Ctrl+K and closes with Escape", () => {
    const host = renderStudioApp();
    expect(host.textContent).not.toContain("Go to action");

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }));
    });
    expect(host.textContent).toContain("Go to action");

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(host.textContent).not.toContain("Go to action");
  });

  it("CSV import to Generators click creates a comparison run and switches to Compare", async () => {
    const compareCalls: Array<Record<string, unknown>> = [];
    installFetchMock(compareCalls);
    const host = renderStudioApp();

    await dropCsv(host, "filename,prompt,category\nreal_asset.png,Exact CSV prompt,test");
    clickButtonByText(host, "Continue");

    expect(host.textContent).toContain("Choose generators");
    clickButtonByText(host, "Compare selected generators");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(host.textContent).toContain("Provider comparison");
    expect(host.textContent).toContain("real_asset.png");
    expect(host.textContent).toContain("Exact CSV prompt");
    expect(host.textContent).toContain("Gemini / Imagen");
    expect(host.textContent).toContain("ChatGPT Images");
    expect(compareCalls[0]).toMatchObject({ providerIds: ["gemini", "chatgpt"], prompt: "Exact CSV prompt", sourceType: "csv" });
  });

  it("CSV prompt selector renders after import and compares the manually selected row exactly", async () => {
    const compareCalls: Array<Record<string, unknown>> = [];
    installFetchMock(compareCalls);
    const host = renderStudioApp();

    await dropCsv(host, [
      "filename,prompt,category",
      "cover_01.png,First exact prompt,covers",
      "cover_02.png,Second exact prompt,covers",
      "cover_03.png,Third exact prompt,posters",
      "cover_04.png,Fourth exact prompt,posters",
      "cover_05.png,Fifth exact prompt,icons"
    ].join("\n"));
    clickButtonByText(host, "Continue");

    expect(host.textContent).toContain("CSV prompt");
    expect(host.textContent).toContain("Row 2 - cover_01.png - First exact prompt");
    expect(host.textContent).toContain("Selected row 2 - cover_01.png - covers");

    clickButtonByText(host, "Row 4");
    expect(host.textContent).toContain("Selected row 4 - cover_03.png - posters");

    clickButtonByText(host, "Compare selected generators");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(host.textContent).toContain("Provider comparison");
    expect(host.textContent).toContain("Run 1 of 1 - row 4 - cover_03.png");
    expect(host.textContent).toContain("Third exact prompt");
    expect(compareCalls[0]).toMatchObject({
      providerIds: ["gemini", "chatgpt"],
      sourceType: "csv",
      prompt: "Third exact prompt",
      filename: "cover_03.png",
      csvRowNumber: 4
    });
  });

  it("Compare another prompt keeps previous runs and allows manual CSV row selection", async () => {
    const compareCalls: Array<Record<string, unknown>> = [];
    installFetchMock(compareCalls);
    const host = renderStudioApp();

    await dropCsv(host, [
      "filename,prompt",
      "cover_01.png,First prompt",
      "cover_02.png,Second prompt",
      "cover_03.png,Third prompt",
      "cover_04.png,Fourth prompt",
      "cover_05.png,Fifth prompt"
    ].join("\n"));
    clickButtonByText(host, "Continue");
    clickButtonByText(host, "Row 3");
    clickButtonByText(host, "Compare selected generators");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    clickButtonByText(host, "Compare another prompt");
    expect(compareCalls).toHaveLength(1);
    clickButtonByText(host, "Row 6");
    clickButtonByText(host, "Compare selected prompt");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(compareCalls).toHaveLength(2);
    expect(compareCalls[0]).toMatchObject({ prompt: "Second prompt", csvRowNumber: 3 });
    expect(compareCalls[1]).toMatchObject({ prompt: "Fifth prompt", csvRowNumber: 6 });
    expect(host.textContent).toContain("Comparison runs (2)");
    expect(host.textContent).toContain("Run 1 - row 3 - cover_02.png");
    expect(host.textContent).toContain("Run 2 - row 6 - cover_05.png");
  });

  it("CSV prompt search works and selected providers persist when changing prompt", async () => {
    const compareCalls: Array<Record<string, unknown>> = [];
    installFetchMock(compareCalls);
    const host = renderStudioApp();

    await dropCsv(host, "filename,prompt,category\nalpha.png,Alpha prompt,icons\nsoulcircus_cover_03.png,Soulcircus exact prompt,covers");
    clickButtonByText(host, "Continue");
    clickButtonByText(host, "Grok");
    const search = host.querySelector<HTMLInputElement>('input[aria-label="Search CSV prompts"]');
    expect(search).toBeTruthy();
    await act(async () => {
      setInputValue(search!, "soulcircus");
      await Promise.resolve();
    });
    expect(host.textContent).toContain("Row 3 - soulcircus_cover_03.png - Soulcircus exact prompt");
    expect(host.textContent).not.toContain("Row 2 - alpha.png - Alpha prompt");

    clickButtonByText(host, "Row 3");
    clickButtonByText(host, "Compare selected generators");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(compareCalls[0]).toMatchObject({
      providerIds: ["gemini", "chatgpt", "grok"],
      prompt: "Soulcircus exact prompt",
      csvRowNumber: 3
    });
  });

  it("Compare selected generators shows a visible error when no comparable prompt exists", async () => {
    installFetchMock();
    const blockedWithoutFilename: AssetRequest[] = [
      { assetRequestId: "bad", filename: "", prompt: "Prompt exists but filename is missing", status: "blocked" }
    ];
    const host = renderStudioApp(
      <StudioApp
        assets={blockedWithoutFilename}
        initialImported
        initialStage="generators"
        initialSelectedProviderIds={["gemini", "chatgpt"]}
      />
    );

    clickButtonByText(host, "Compare selected generators");
    expect(host.textContent).toContain("No CSV prompt selected.");
    expect(host.textContent).toContain("Choose generators");
  });

  it("blocked CSV rows show their reason when selected for comparison", async () => {
    installFetchMock();
    const host = renderStudioApp();

    await dropCsv(host, "filename,prompt\nvalid.png,Valid prompt\nbad?.png,Blocked prompt");
    clickButtonByText(host, "Continue");
    clickButtonByText(host, "Row 3");
    clickButtonByText(host, "Compare selected generators");

    expect(host.textContent).toContain("Selected CSV row is blocked: invalid filename");
    expect(host.textContent).not.toContain("No CSV prompt available for comparison.");
  });

  it("Compare selected generators shows a visible error with fewer than two providers selected", () => {
    installFetchMock();
    const host = renderStudioApp(
      <StudioApp
        initialImported
        initialStage="generators"
        initialSelectedProviderIds={["gemini"]}
      />
    );

    clickButtonByText(host, "Compare selected generators");
    expect(host.textContent).toContain("Select at least two available generators.");
    expect(host.textContent).toContain("Choose generators");
  });

  it("Compare selected generators can use warning rows when no ready row exists", async () => {
    const compareCalls: Array<Record<string, unknown>> = [];
    installFetchMock(compareCalls);
    const host = renderStudioApp();

    await dropCsv(host, "filename,prompt\ncoin.png,Repeated warning prompt\ncoin.png,Repeated warning prompt");
    clickButtonByText(host, "Continue");

    clickButtonByText(host, "Compare selected generators");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(host.textContent).toContain("Compare");
    expect(host.textContent).toContain("coin.png");
    expect(compareCalls[0]).toMatchObject({ providerIds: ["gemini", "chatgpt"], prompt: "Repeated warning prompt", sourceType: "csv" });
  });

  it("CSV import from semicolon-delimited Excel files registers prompts for comparison", async () => {
    const compareCalls: Array<Record<string, unknown>> = [];
    installFetchMock(compareCalls);
    const host = renderStudioApp();

    await dropCsv(host, "\uFEFFfilename;prompt;category\nexcel_asset.png;Exact semicolon prompt;icons", "excel-batch.csv");
    expect(host.textContent).toContain("1 assets found - 1 ready - 0 need fixing");
    clickButtonByText(host, "Continue");
    clickButtonByText(host, "Compare selected generators");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(host.textContent).toContain("excel_asset.png");
    expect(host.textContent).toContain("Exact semicolon prompt");
    expect(host.textContent).not.toContain("No CSV prompt available for comparison.");
    expect(compareCalls[0]).toMatchObject({ providerIds: ["gemini", "chatgpt"], prompt: "Exact semicolon prompt", sourceType: "csv" });
  });

  it("unknown CSV headers show actionable errors and keep Continue disabled", async () => {
    installFetchMock();
    const host = renderStudioApp();

    await dropCsv(host, "title;copy\nasset_01.png;Prompt one\nasset_02.png;Prompt two", "unknown-headers.csv");

    expect(host.textContent).toContain("2 assets found - 0 ready - 2 need fixing");
    expect(host.textContent).toContain("Could not find filename column. Found columns: title, copy.");
    const continueButton = Array.from(host.querySelectorAll("button")).find((button) => button.textContent === "Continue");
    expect(continueButton).toBeTruthy();
    expect(continueButton).toHaveProperty("disabled", true);

    clickButtonByText(host, "Fix issues");
    expect(host.textContent).toContain("Row 2 - filename: (missing) - prompt: (missing)");
    expect(host.textContent).toContain("Could not find prompt column. Found columns: title, copy.");
  });

  it("blocked imports show row-level reasons instead of blank blocked rows", async () => {
    installFetchMock();
    const host = renderStudioApp();

    await dropCsv(host, "filename,prompt\n,Prompt without filename\nvalid.png,\nbad?.png,Prompt with invalid filename", "blocked-rows.csv");

    expect(host.textContent).toContain("3 assets found - 0 ready - 3 need fixing");
    clickButtonByText(host, "Fix issues");
    expect(host.textContent).toContain("Row 2 - filename: (missing) - prompt: Prompt without filename - missing filename");
    expect(host.textContent).toContain("Row 3 - filename: valid.png - prompt: (missing) - missing prompt");
    expect(host.textContent).toContain("Row 4 - filename: bad?.png - prompt: Prompt with invalid filename - invalid filename");
  });

  it("approves only checked review images from the bulk toolbar", async () => {
    const approveCalls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/review/") && url.endsWith("/approve")) {
        approveCalls.push(url);
        return new Response(JSON.stringify({ candidates: [] }));
      }
      if (url.includes("/api/history")) return new Response(JSON.stringify({ runs: [] }));
      if (url.includes("/api/providers/status")) return new Response(JSON.stringify([]));
      throw new Error(`Unexpected fetch in unit test: ${url}`);
    }));
    const host = renderStudioApp(
      <StudioApp
        initialStage="review"
        assets={[
          { assetRequestId: "asset-1", candidateId: "candidate-1", filename: "alpha.png", prompt: "Alpha", status: "generated", imageUrl: "data:image/png;base64,alpha", filePath: "generated/alpha.png" },
          { assetRequestId: "asset-2", candidateId: "candidate-2", filename: "beta.png", prompt: "Beta", status: "generated", imageUrl: "data:image/png;base64,beta", filePath: "generated/beta.png" }
        ]}
      />
    );

    clickCheckboxByLabel(host, "Select alpha.png");
    clickButtonByText(host, "Approve selected");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(approveCalls).toEqual(["/api/review/candidate-1/approve"]);
  });

  it("approves every non-approved review image in one action", async () => {
    const approveCalls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/review/") && url.endsWith("/approve")) {
        approveCalls.push(url);
        return new Response(JSON.stringify({ candidates: [] }));
      }
      if (url.includes("/api/history")) return new Response(JSON.stringify({ runs: [] }));
      if (url.includes("/api/providers/status")) return new Response(JSON.stringify([]));
      throw new Error(`Unexpected fetch in unit test: ${url}`);
    }));
    const host = renderStudioApp(
      <StudioApp
        initialStage="review"
        assets={[
          { assetRequestId: "asset-1", candidateId: "candidate-1", filename: "alpha.png", prompt: "Alpha", status: "generated", imageUrl: "data:image/png;base64,alpha", filePath: "generated/alpha.png" },
          { assetRequestId: "asset-2", candidateId: "candidate-2", filename: "beta.png", prompt: "Beta", status: "rejected", imageUrl: "data:image/png;base64,beta", filePath: "generated/beta.png" },
          { assetRequestId: "asset-3", candidateId: "candidate-3", filename: "gamma.png", prompt: "Gamma", status: "approved", imageUrl: "data:image/png;base64,gamma", filePath: "generated/gamma.png" }
        ]}
      />
    );

    clickButtonByText(host, "Approve all");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(approveCalls.sort()).toEqual(["/api/review/candidate-1/approve", "/api/review/candidate-2/approve"]);
  });

  it("selected review image opens refine flow and submits edit request", async () => {
    const refineBodies: unknown[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/api/candidates/candidate-v1/refine")) {
        refineBodies.push(JSON.parse(String(init?.body ?? "{}")));
        return new Response(JSON.stringify({
          job: {
            jobId: "run-1",
            providerId: "gemini",
            model: "imagen",
            status: "running",
            items: [],
            candidates: [],
            outputDir: "generated/runs/run-1/images",
            startedAt: "2026-05-27T00:00:00.000Z"
          },
          candidates: [
            {
              assetRequestId: "asset-1",
              sourceAssetId: "asset-1",
              candidateId: "candidate-v1",
              filename: "cover.png",
              prompt: "Original prompt",
              originalPrompt: "Original prompt",
              providerId: "gemini",
              model: "imagen",
              version: 1,
              status: "generated",
              imageUrl: "data:image/png;base64,v1",
              filePath: "generated/v1.png",
              durationMs: 1,
              generatedAt: "2026-05-27T00:00:00.000Z"
            },
            {
              assetRequestId: "asset-1",
              sourceAssetId: "asset-1",
              candidateId: "candidate-v2",
              parentCandidateId: "candidate-v1",
              actionType: "refine",
              filename: "cover.png",
              prompt: "Edit prompt",
              originalPrompt: "Original prompt",
              editRequest: "Use a different font",
              synthesizedEditPrompt: "Edit prompt",
              providerId: "gemini",
              model: "imagen",
              version: 2,
              status: "queued",
              imageUrl: "",
              filePath: "",
              durationMs: 0,
              generatedAt: ""
            }
          ]
        }));
      }
      if (url.includes("/api/history")) return new Response(JSON.stringify({ runs: [] }));
      throw new Error(`Unexpected fetch in unit test: ${url}`);
    }));
    const host = renderStudioApp(
      <StudioApp
        initialStage="review"
        assets={[{
          assetRequestId: "asset-1",
          candidateId: "candidate-v1",
          filename: "cover.png",
          prompt: "Original prompt",
          originalPrompt: "Original prompt",
          providerId: "gemini",
          model: "imagen",
          version: 1,
          status: "generated",
          imageUrl: "data:image/png;base64,v1",
          filePath: "generated/v1.png"
        }]}
      />
    );

    clickButtonByText(host, "Refine");
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea[aria-label="Freeform edit request"]');
    expect(textarea).toBeTruthy();
    await act(async () => {
      setTextareaValue(textarea!, "Use a different font");
      await Promise.resolve();
    });
    clickButtonByText(host, "Generate refined preview");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(refineBodies).toHaveLength(1);
    expect(refineBodies[0]).toMatchObject({
      assetId: "asset-1",
      providerId: "gemini",
      originalPrompt: "Original prompt",
      editRequest: "Use a different font",
      userEditRequest: "Use a different font",
      preserveComposition: true,
      preserveStyle: true,
      preserveLayout: true
    });
  });

  it("clicking compare Download persists the result and keeps the compare flow intact", async () => {
    const persistCalls: Array<{ url: string; body: Record<string, unknown> }> = [];
    const anchorClicks: Array<{ href: string; download: string }> = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function click(this: HTMLAnchorElement) {
      anchorClicks.push({ href: this.href, download: this.download });
    });
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/api/compare/results/")) {
        persistCalls.push({ url, body: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown> });
        return new Response(JSON.stringify({
          resultId: "compare_1000_1_gemini_1",
          candidateId: "compare-candidate-1",
          imageUrl: "/api/generated/compare/images/cover.png",
          filePath: "F:/generated/compare/images/cover.png",
          downloadUrl: "/api/download/candidates/compare-candidate-1",
          downloadedFilename: "cover.gemini.compare-1000_1.png"
        }));
      }
      if (url.includes("/api/providers/status")) return new Response(JSON.stringify([]));
      if (url.includes("/api/history")) return new Response(JSON.stringify({ runs: [] }));
      throw new Error(`Unexpected fetch in unit test: ${url}`);
    }));
    const compareRun = {
      ...withCompareJobs(createCompareRun(["gemini", "chatgpt"], 1_000, {
      assetRequestId: "asset-1",
      filename: "cover.png",
      prompt: "Exact compare prompt"
      }), [
      { providerId: "gemini", resultId: "compare_1000_1_gemini_1", status: "success", imageUrl: "data:image/png;base64,abc", completedAt: 2_000 },
      { providerId: "chatgpt", resultId: "compare_1000_1_chatgpt_1", status: "failed", error: "Provider failed", completedAt: 2_000 }
      ]),
      status: "complete" as const
    };
    const host = renderStudioApp(
      <StudioApp
        initialStage="compare"
        initialCompareRun={compareRun}
        initialSelectedProviderIds={["gemini", "chatgpt"]}
      />
    );

    clickButtonByText(host, "Download");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(persistCalls).toHaveLength(1);
    expect(persistCalls[0]?.url).toContain("/api/compare/results/compare_1000_1_gemini_1/persist");
    expect(persistCalls[0]?.body).toMatchObject({
      compareRunId: compareRun.id,
      assetId: "asset-1",
      filename: "cover.png",
      prompt: "Exact compare prompt",
      providerId: "gemini"
    });
    expect(anchorClicks).toHaveLength(1);
    expect(anchorClicks[0]?.href).toContain("/api/download/candidates/compare-candidate-1");
    expect(anchorClicks[0]?.download).toBe("cover.gemini.compare-1000_1.png");
    expect(host.textContent).toContain("Choose the best result");
    expect(host.textContent).toContain("cover.png");
    expect(host.textContent).toContain("Gemini / Imagen");
    expect(host.textContent).toContain("ChatGPT Images");
    expect(host.textContent).toContain("Downloaded cover.gemini.compare-1000_1.png. You can continue comparing.");
    expect(host.textContent).not.toContain("Use Gemini / Imagen for this batch?");
  });

  it("exports approved images directly to the repo exports folder", async () => {
    const exportBodies: Array<Record<string, unknown>> = [];
    const fetchCalls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      fetchCalls.push(url);
      if (url.includes("/api/providers/status")) return new Response(JSON.stringify([]));
      if (url === "/api/export") {
        exportBodies.push(JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>);
        return new Response(JSON.stringify({
          exportId: "export-1",
          outputDir: "F:/projects/bulkIMG/repo/exports/alpha-assets",
          destinationPath: "F:/projects/bulkIMG/repo/exports/alpha-assets",
          manifestPath: "F:/projects/bulkIMG/repo/exports/alpha-assets/manifest.json",
          exportedCount: 1,
          skippedCount: 0,
          fileCount: 1,
          files: ["F:/projects/bulkIMG/repo/exports/alpha-assets/alpha.png"]
        }));
      }
      throw new Error(`Unexpected fetch in unit test: ${url}`);
    }));

    const host = renderStudioApp(
      <StudioApp
        initialStage="export"
        assets={[{
          assetRequestId: "asset-1",
          candidateId: "candidate-1",
          filename: "alpha.png",
          prompt: "Alpha",
          status: "approved",
          imageUrl: "data:image/png;base64,alpha",
          filePath: "generated/alpha.png"
        }]}
      />
    );
    await act(async () => {
      await Promise.resolve();
    });

    clickButtonByText(host, "Export approved images");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(fetchCalls).not.toContain("/api/export/choose-destination");
    expect(exportBodies).toHaveLength(1);
    expect(exportBodies[0]).toMatchObject({
      includeOnlyApproved: true,
      includeUnreviewed: false
    });
    expect(exportBodies[0]).not.toHaveProperty("destinationPathOrToken");
    expect(host.textContent).toContain("Destination: F:/projects/bulkIMG/repo/exports/alpha-assets");
  });

  it("sends a custom export image folder name and can open the exported folder", async () => {
    const exportBodies: Array<Record<string, unknown>> = [];
    const fetchCalls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      fetchCalls.push(url);
      if (url.includes("/api/providers/status")) return new Response(JSON.stringify([]));
      if (url === "/api/export") {
        exportBodies.push(JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>);
        return new Response(JSON.stringify({
          exportId: "export-1",
          outputDir: "F:/projects/bulkIMG/repo/exports/client-folder",
          destinationPath: "F:/projects/bulkIMG/repo/exports/client-folder",
          manifestPath: "F:/projects/bulkIMG/repo/exports/client-folder/manifest.json",
          exportedCount: 1,
          skippedCount: 0,
          fileCount: 1,
          files: ["F:/projects/bulkIMG/repo/exports/client-folder/alpha.png"]
        }));
      }
      if (url.includes("/api/export/export-1/open-folder")) return new Response(JSON.stringify({ ok: true }));
      throw new Error(`Unexpected fetch in unit test: ${url}`);
    }));

    const host = renderStudioApp(
      <StudioApp
        initialStage="export"
        assets={[{
          assetRequestId: "asset-1",
          candidateId: "candidate-1",
          filename: "alpha.png",
          prompt: "Alpha",
          status: "approved",
          imageUrl: "data:image/png;base64,alpha",
          filePath: "generated/alpha.png"
        }]}
      />
    );
    await act(async () => {
      await Promise.resolve();
    });

    const folderInput = host.querySelector<HTMLInputElement>(".export-folder-field input");
    expect(folderInput).toBeTruthy();
    const setInputValue = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
    act(() => {
      setInputValue?.call(folderInput, "client folder");
      folderInput!.dispatchEvent(new Event("input", { bubbles: true }));
    });

    clickButtonByText(host, "Export approved images");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(exportBodies).toHaveLength(1);
    expect(exportBodies[0]).toMatchObject({
      folderName: "client folder",
      includeOnlyApproved: true,
      includeUnreviewed: false
    });
    expect(host.textContent).toContain("1 exported");
    expect(host.textContent).toContain("Destination: F:/projects/bulkIMG/repo/exports/client-folder");
    expect(host.textContent).toContain("Manifest: F:/projects/bulkIMG/repo/exports/client-folder/manifest.json");

    clickButtonByText(host, "Open export folder");
    await act(async () => {
      await Promise.resolve();
    });
    expect(fetchCalls).toContain("/api/export/export-1/open-folder");
  });

  it("warns before exporting a partial batch", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const fetchCalls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      fetchCalls.push(url);
      if (url.includes("/api/providers/status")) return new Response(JSON.stringify([]));
      throw new Error(`Unexpected fetch in unit test: ${url}`);
    }));

    const host = renderStudioApp(
      <StudioApp
        initialStage="export"
        assets={[
          {
            assetRequestId: "asset-1",
            candidateId: "candidate-1",
            filename: "alpha.png",
            prompt: "Alpha",
            status: "approved",
            imageUrl: "data:image/png;base64,alpha",
            filePath: "generated/alpha.png"
          },
          { assetRequestId: "asset-2", filename: "beta.png", prompt: "Beta", status: "ready" }
        ]}
      />
    );
    await act(async () => {
      await Promise.resolve();
    });

    clickButtonByText(host, "Export approved images");
    expect(confirm).toHaveBeenCalledWith("Only 1 of 2 assets have generated images. Export approved generated assets only?");
    expect(fetchCalls).not.toContain("/api/export/choose-destination");
  });

  it("refines a successful compare result without closing the compare flow", async () => {
    const refineBodies: unknown[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/api/candidates/candidate-gemini/refine")) {
        refineBodies.push(JSON.parse(String(init?.body ?? "{}")));
        return new Response(JSON.stringify({
          run: {
            runId: "run-compare",
            providerId: "gemini",
            model: "imagen",
            status: "completed",
            totalCount: 2,
            queuedCount: 0,
            runningCount: 0,
            completedCount: 2,
            failedCount: 0,
            approvedCount: 0,
            rejectedCount: 0,
            exportedCount: 0,
            outputDir: "generated/runs/run-compare/images",
            createdAt: "2026-05-30T00:00:00.000Z"
          },
          candidates: [
            {
              assetRequestId: "asset-1",
              sourceAssetId: "asset-1",
              candidateId: "candidate-gemini",
              filename: "cover.png",
              prompt: "Exact compare prompt",
              originalPrompt: "Exact compare prompt",
              providerId: "gemini",
              model: "imagen",
              version: 1,
              status: "generated",
              imageUrl: "/api/generated/compare/v1.png",
              filePath: "F:/generated/compare/v1.png",
              durationMs: 1,
              generatedAt: "2026-05-30T00:00:00.000Z"
            },
            {
              assetRequestId: "asset-1",
              sourceAssetId: "asset-1",
              candidateId: "candidate-gemini-v2",
              parentCandidateId: "candidate-gemini",
              rootCandidateId: "candidate-gemini",
              actionType: "refine",
              filename: "cover.png",
              prompt: "Edit prompt",
              originalPrompt: "Exact compare prompt",
              userEditRequest: "Make it more candy green",
              editRequest: "Make it more candy green",
              synthesizedEditPrompt: "Edit prompt",
              providerId: "gemini",
              model: "imagen",
              version: 2,
              status: "generated",
              imageUrl: "/api/generated/compare/v2.png",
              filePath: "F:/generated/compare/v2.png",
              durationMs: 2,
              generatedAt: "2026-05-30T00:00:01.000Z"
            }
          ],
          events: []
        }));
      }
      if (url.includes("/api/providers/status")) return new Response(JSON.stringify([]));
      if (url.includes("/api/history")) return new Response(JSON.stringify({ runs: [] }));
      throw new Error(`Unexpected fetch in unit test: ${url}`);
    }));
    const compareRun = {
      ...withCompareJobs(createCompareRun(["gemini", "chatgpt"], 1_000, {
        assetRequestId: "asset-1",
        filename: "cover.png",
        prompt: "Exact compare prompt"
      }), [
        { providerId: "gemini", resultId: "compare_1000_1_gemini_1", runId: "run-compare", candidateId: "candidate-gemini", status: "success", imageUrl: "/api/generated/compare/v1.png", completedAt: 2_000 },
        { providerId: "chatgpt", resultId: "compare_1000_1_chatgpt_1", status: "failed", error: "Provider failed", completedAt: 2_000 }
      ]),
      reviewRunId: "run-compare",
      status: "complete" as const
    };
    const host = renderStudioApp(
      <StudioApp
        initialStage="compare"
        initialCompareRun={compareRun}
        initialSelectedProviderIds={["gemini", "chatgpt"]}
      />
    );

    clickButtonByText(host, "Refine");
    const textarea = host.querySelector<HTMLTextAreaElement>('textarea[aria-label="Freeform edit request"]');
    expect(textarea).toBeTruthy();
    await act(async () => {
      setTextareaValue(textarea!, "Make it more candy green");
      await Promise.resolve();
    });
    clickButtonByText(host, "Generate refined preview");
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(refineBodies).toHaveLength(1);
    expect(refineBodies[0]).toMatchObject({
      providerId: "gemini",
      originalPrompt: "Exact compare prompt",
      userEditRequest: "Make it more candy green"
    });
    expect(host.textContent).toContain("New refined preview created");
    expect(host.textContent).toContain("v2");
    expect(host.textContent).toContain("Choose the best result");
  });
});
