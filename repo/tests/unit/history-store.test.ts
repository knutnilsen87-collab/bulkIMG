import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildSynthesizedEditPrompt, DurableRunStore, GenerationRunController, sanitizeHistoryText, type GenerateImageForRun } from "../../apps/desktop/src/history-store.js";
import type { GeneratedCandidate, ProviderGenerationResult } from "../../apps/desktop/src/provider-api.js";

const onePixelPng = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=";

let workspace: string;

beforeEach(async () => {
  workspace = await mkdtemp(path.join(tmpdir(), "aurora-history-"));
});

afterEach(async () => {
  await rm(workspace, { recursive: true, force: true });
});

const assets = [
  { assetRequestId: "a1", filename: "alpha.png", prompt: "Alpha prompt" },
  { assetRequestId: "a2", filename: "beta.png", prompt: "Beta prompt" }
];

function successGenerator(): GenerateImageForRun {
  return async (providerId) => ({ providerId, status: "success", imageUrl: onePixelPng, durationMs: 5 });
}

function waitUntil(assertion: () => Promise<boolean>, timeoutMs = 1500): Promise<void> {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const check = async () => {
      if (await assertion()) {
        resolve();
        return;
      }
      if (Date.now() - started > timeoutMs) {
        reject(new Error("Timed out waiting for condition."));
        return;
      }
      setTimeout(check, 10);
    };
    void check();
  });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((innerResolve) => {
    resolve = innerResolve;
  });
  return { promise, resolve };
}

describe("durable generation history", () => {
  it("creates a durable run with queued candidates and event log", async () => {
    const store = new DurableRunStore(workspace);
    await store.initialize();
    const detail = await store.createRun({ providerId: "gemini", model: "imagen", sourceName: "batch.csv", assets });

    expect(detail.run.runId).toMatch(/^run_/u);
    expect(detail.run.sourceName).toBe("batch.csv");
    expect(detail.run.totalCount).toBe(2);
    expect(detail.candidates.map((candidate) => candidate.status)).toEqual(["queued", "queued"]);
    await expect(readFile(path.join(workspace, "runs", detail.run.runId, "run.json"), "utf8")).resolves.toContain(detail.run.runId);
    await expect(readFile(path.join(workspace, "runs", detail.run.runId, "assets.json"), "utf8")).resolves.toContain("candidate_");
  });

  it("persists generated candidates and completed run counts", async () => {
    const store = new DurableRunStore(workspace);
    await store.initialize();
    const controller = new GenerationRunController(store, successGenerator());
    const detail = await controller.start({ providerId: "gemini", model: "imagen", assets });
    await waitUntil(async () => (await store.getRun(detail.run.runId))?.run.status === "completed");

    const completed = await store.getRun(detail.run.runId);
    expect(completed?.run.completedCount).toBe(2);
    expect(completed?.candidates.every((candidate) => candidate.status === "generated" && candidate.filePath.includes("images"))).toBe(true);
  });

  it("pause prevents starting new queued work while in-flight work completes", async () => {
    const first = deferred<ProviderGenerationResult>();
    let calls = 0;
    const store = new DurableRunStore(workspace);
    await store.initialize();
    const controller = new GenerationRunController(store, async (providerId) => {
      calls += 1;
      if (calls === 1) return first.promise;
      return { providerId, status: "success", imageUrl: onePixelPng, durationMs: 5 };
    });
    const detail = await controller.start({ providerId: "gemini", model: "imagen", assets });
    await waitUntil(async () => (await store.getRun(detail.run.runId))?.run.runningCount === 1);
    await controller.pause(detail.run.runId);
    first.resolve({ providerId: "gemini", status: "success", imageUrl: onePixelPng, durationMs: 5 });
    await waitUntil(async () => (await store.getRun(detail.run.runId))?.run.completedCount === 1);

    const paused = await store.getRun(detail.run.runId);
    expect(paused?.run.status).toBe("paused");
    expect(paused?.run.queuedCount).toBe(1);
    expect(calls).toBe(1);
  });

  it("resume continues queued work without duplicating completed assets", async () => {
    const store = new DurableRunStore(workspace);
    await store.initialize();
    const controller = new GenerationRunController(store, successGenerator());
    const detail = await store.createRun({ providerId: "gemini", model: "imagen", assets });
    await store.markGenerated(detail.run.runId, detail.candidates[0]!.candidateId, { providerId: "gemini", status: "success", imageUrl: onePixelPng, durationMs: 5 });

    await controller.resume(detail.run.runId);
    await waitUntil(async () => (await store.getRun(detail.run.runId))?.run.status === "completed");

    const completed = await store.getRun(detail.run.runId);
    expect(completed?.candidates).toHaveLength(2);
    expect(completed?.run.completedCount).toBe(2);
  });

  it("stop marks remaining queued work cancelled", async () => {
    const store = new DurableRunStore(workspace);
    await store.initialize();
    const detail = await store.createRun({ providerId: "gemini", model: "imagen", assets });
    const controller = new GenerationRunController(store, successGenerator());

    await controller.stop(detail.run.runId);

    const stopped = await store.getRun(detail.run.runId);
    expect(stopped?.run.status).toBe("cancelled");
    expect(stopped?.candidates.map((candidate) => candidate.status)).toEqual(["cancelled", "cancelled"]);
  });

  it("retry failed queues only failed candidates", async () => {
    let badAttempts = 0;
    const store = new DurableRunStore(workspace);
    await store.initialize();
    const controller = new GenerationRunController(store, async (providerId, prompt) => {
      if (prompt.includes("Beta") && badAttempts === 0) {
        badAttempts += 1;
        return { providerId, status: "failed", error: "HTTP 500: transient", durationMs: 4 };
      }
      return { providerId, status: "success", imageUrl: onePixelPng, durationMs: 5 };
    });
    const detail = await controller.start({ providerId: "gemini", model: "imagen", assets });
    await waitUntil(async () => (await store.getRun(detail.run.runId))?.run.status === "completed");
    expect((await store.getRun(detail.run.runId))?.run.failedCount).toBe(1);

    await controller.retryFailed(detail.run.runId);
    await waitUntil(async () => {
      const current = await store.getRun(detail.run.runId);
      return current?.run.failedCount === 0 && current.run.completedCount === 2 && current.run.status === "completed";
    });

    const retried = await store.getRun(detail.run.runId);
    expect(retried?.candidates).toHaveLength(2);
    expect(retried?.run.completedCount).toBe(2);
  });

  it("regenerate creates a new candidate version without deleting v1", async () => {
    const store = new DurableRunStore(workspace);
    await store.initialize();
    const controller = new GenerationRunController(store, successGenerator());
    const detail = await controller.start({ providerId: "gemini", model: "imagen", assets: assets.slice(0, 1) });
    await waitUntil(async () => (await store.getRun(detail.run.runId))?.run.status === "completed");
    const first = (await store.getRun(detail.run.runId))!.candidates[0]!;

    await controller.regenerate(first.candidateId);
    await waitUntil(async () => {
      const current = await store.getRun(detail.run.runId);
      return current?.run.completedCount === 2 && current.run.status === "completed";
    });

    const regenerated = await store.getRun(detail.run.runId);
    expect(regenerated?.candidates.map((candidate) => candidate.version)).toEqual([1, 2]);
    expect(regenerated?.candidates.every((candidate) => candidate.filePath)).toBe(true);
    expect(regenerated?.candidates[1]).toMatchObject({
      parentCandidateId: first.candidateId,
      actionType: "regenerate",
      originalPrompt: "Alpha prompt",
      prompt: "Alpha prompt"
    });
  });

  it("refine creates a linked candidate version and preserves original metadata", async () => {
    const prompts: string[] = [];
    const generatedInputs: GeneratedCandidate[] = [];
    const store = new DurableRunStore(workspace);
    await store.initialize();
    const controller = new GenerationRunController(store, async (providerId, prompt, candidate) => {
      prompts.push(prompt);
      if (candidate) generatedInputs.push(candidate);
      return { providerId, status: "success", imageUrl: onePixelPng, durationMs: 5 };
    });
    const detail = await controller.start({ providerId: "gemini", model: "imagen", assets: assets.slice(0, 1) });
    await waitUntil(async () => (await store.getRun(detail.run.runId))?.run.status === "completed");
    const first = (await store.getRun(detail.run.runId))!.candidates[0]!;

    await controller.refine(first.candidateId, {
      editRequest: "Make the title yellow",
      preserveComposition: true,
      preserveStyle: true,
      preserveLayout: true
    });
    await waitUntil(async () => {
      const current = await store.getRun(detail.run.runId);
      return current?.run.completedCount === 2 && current.run.status === "completed";
    });

    const refined = await store.getRun(detail.run.runId);
    const second = refined?.candidates[1];
    expect(refined?.candidates[0]).toMatchObject({ candidateId: first.candidateId, version: 1, originalPrompt: "Alpha prompt" });
    expect(second).toMatchObject({
      version: 2,
      parentCandidateId: first.candidateId,
      actionType: "refine",
      originalPrompt: "Alpha prompt",
      editRequest: "Make the title yellow",
      userEditRequest: "Make the title yellow",
      refinementMode: "provider_image_edit",
      rootCandidateId: first.candidateId
    });
    expect(second?.synthesizedEditPrompt).toContain("Apply this user-requested change: Make the title yellow");
    expect(second?.prompt).toBe(second?.synthesizedEditPrompt);
    expect(prompts[1]).toBe(second?.synthesizedEditPrompt);
    expect(generatedInputs[1]).toMatchObject({ candidateId: second?.candidateId, sourceImageUrl: first.imageUrl });
    expect(refined?.events.some((item) => item.type === "candidate.refine" && item.candidateId === second?.candidateId)).toBe(true);
  });

  it("builds sanitized traceable edit prompts without mutating the original prompt", () => {
    const prompt = buildSynthesizedEditPrompt({
      originalPrompt: "Exact CSV prompt",
      userEditRequest: "Use a different font and yellow text sk-secret-value",
      preserveComposition: true,
      preserveSubject: true,
      preserveStyle: true,
      preserveLayout: true
    });
    expect(prompt).toContain("Original generation prompt, kept for traceability: Exact CSV prompt");
    expect(prompt).toContain("Use a different font and yellow text");
    expect(prompt).not.toContain("sk-secret-value");
  });

  it("review decisions persist and history lists interrupted runs", async () => {
    const store = new DurableRunStore(workspace);
    await store.initialize();
    const detail = await store.createRun({ providerId: "gemini", model: "imagen", assets: assets.slice(0, 1) });
    await store.markGenerated(detail.run.runId, detail.candidates[0]!.candidateId, { providerId: "gemini", status: "success", imageUrl: onePixelPng, durationMs: 5 });
    await store.review(detail.candidates[0]!.candidateId, "approved");

    const approved = await store.getRun(detail.run.runId);
    expect(approved?.run.approvedCount).toBe(1);

    await store.setRunStatus(detail.run.runId, "running", "simulate restart");
    const recovered = new DurableRunStore(workspace);
    await recovered.initialize();
    expect((await recovered.getRun(detail.run.runId))?.run.status).toBe("interrupted");
    expect((await recovered.listRuns()).some((run) => run.runId === detail.run.runId)).toBe(true);
  });

  it("persists single prompt comparison runs for history and review", async () => {
    const store = new DurableRunStore(workspace);
    await store.initialize();
    const detail = await store.createComparisonRun({
      compareRunId: "compare_single_1",
      sourceType: "single_prompt",
      assetId: "single_prompt_1000",
      filename: "echo_groove_cover.png",
      displayName: "Echo Groove cover",
      prompt: "Album cover for Echo Groove, neon yellow text",
      category: "album art",
      providerIds: ["gemini", "chatgpt"],
      models: { gemini: "imagen", chatgpt: "gpt-image-1" },
      results: [
        { providerId: "gemini", status: "success", imageUrl: onePixelPng, durationMs: 5 },
        { providerId: "chatgpt", status: "failed", error: "HTTP 500: provider failed", durationMs: 3 }
      ]
    });

    expect(detail.run.sourceType).toBe("single_prompt");
    expect(detail.run.promptPreview).toBe("Album cover for Echo Groove, neon yellow text");
    expect(detail.run.providerIds).toEqual(["gemini", "chatgpt"]);
    expect(detail.run.completedCount).toBe(1);
    expect(detail.run.failedCount).toBe(1);
    expect(detail.candidates.map((candidate) => candidate.providerId)).toEqual(["gemini", "chatgpt"]);
    expect(detail.candidates[0]).toMatchObject({
      sourceAssetId: "single_prompt_1000",
      originalPrompt: "Album cover for Echo Groove, neon yellow text",
      status: "generated"
    });
    await store.setWinner(detail.run.runId, "gemini");
    await store.review(detail.candidates[0]!.candidateId, "approved");
    const approved = await store.getRun(detail.run.runId);
    expect(approved?.run.selectedWinnerProviderId).toBe("gemini");
    expect(approved?.run.approvedCount).toBe(1);
  });

  it("persists uploaded image edits with their source image and user instruction", async () => {
    const store = new DurableRunStore(workspace);
    await store.initialize();
    const detail = await store.createComparisonRun({
      compareRunId: "image_edit_1",
      sourceType: "image_edit",
      assetId: "uploaded_1",
      filename: "portrait_edited.png",
      displayName: "Portrait image edit",
      prompt: "Edit the selected uploaded image and make the jacket blue.",
      providerIds: ["gemini"],
      models: { gemini: "gemini-image" },
      results: [{ providerId: "gemini", status: "success", imageUrl: onePixelPng, durationMs: 5 }],
      sourceImageUrl: "/api/generated/uploads/portrait.png",
      userEditRequest: "Make the jacket blue"
    });

    expect(detail.run.sourceType).toBe("image_edit");
    expect(detail.candidates[0]).toMatchObject({
      actionType: "refine",
      refinementMode: "provider_image_edit",
      sourceImageUrl: "/api/generated/uploads/portrait.png",
      userEditRequest: "Make the jacket blue",
      status: "generated"
    });
  });


  it("does not write secrets to history errors or events", async () => {
    const store = new DurableRunStore(workspace);
    await store.initialize();
    const detail = await store.createRun({ providerId: "chatgpt", model: "gpt-image-1", assets: assets.slice(0, 1) });
    await store.markFailed(detail.run.runId, detail.candidates[0]!.candidateId, "Bearer sk-secret-value failed with api_key='AIza123456789012345678901234'");

    const text = await readFile(path.join(workspace, "runs", detail.run.runId, "assets.json"), "utf8");
    const events = await readFile(path.join(workspace, "runs", detail.run.runId, "events.jsonl"), "utf8");
    expect(`${text}\n${events}`).not.toContain("sk-secret-value");
    expect(`${text}\n${events}`).not.toContain("AIza123456789012345678901234");
    expect(sanitizeHistoryText("Authorization Bearer sk-secret-value")).not.toContain("sk-secret-value");
  });

  it("deletes individual runs and clears remaining history from disk", async () => {
    const store = new DurableRunStore(workspace);
    await store.initialize();
    const first = await store.createRun({ providerId: "gemini", model: "imagen", assets: assets.slice(0, 1) });
    const second = await store.createRun({ providerId: "chatgpt", model: "gpt-image-1", assets: assets.slice(1, 2) });

    await expect(readFile(path.join(workspace, "runs", first.run.runId, "run.json"), "utf8")).resolves.toContain(first.run.runId);
    await expect(store.deleteRun(first.run.runId)).resolves.toEqual({ deleted: true, runId: first.run.runId });
    await expect(readFile(path.join(workspace, "runs", first.run.runId, "run.json"), "utf8")).rejects.toThrow();
    expect((await store.listRuns()).map((run) => run.runId)).toEqual([second.run.runId]);

    await expect(store.clearHistory()).resolves.toEqual({ deletedCount: 1 });
    expect(await store.listRuns()).toEqual([]);
  });
});
