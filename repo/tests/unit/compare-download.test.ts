import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  buildCompareDownloadFileName,
  getCompareDownloadEvents,
  persistCompareResultForDownload,
  recordCompareResultDownload,
  resolveDownloadCandidate
} from "../../apps/desktop/src/server-provider-api";

const onePixelPng = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=";

let workspace: string;

beforeEach(async () => {
  workspace = await mkdtemp(path.join(tmpdir(), "aurora-compare-download-"));
});

afterEach(async () => {
  await rm(workspace, { recursive: true, force: true });
});

describe("compare result download persistence", () => {
  it("builds clean traceable download filenames", () => {
    expect(buildCompareDownloadFileName("gygo cover:02?.png", "chatgpt", "compare_123/unsafe")).toBe("gygo_cover_02_.chatgpt.compare-123_unsafe.png");
  });

  it("persists transient compare results once and reuses the same candidate on repeated downloads", async () => {
    const first = await persistCompareResultForDownload("compare_1_chatgpt_1", {
      compareRunId: "compare_1",
      assetId: "asset-1",
      filename: "gygo_cover_02.png",
      providerId: "chatgpt",
      model: "gpt-image-1",
      imageUrl: onePixelPng
    }, workspace);
    const second = await persistCompareResultForDownload("compare_1_chatgpt_1", {
      compareRunId: "compare_1",
      assetId: "asset-1",
      filename: "gygo_cover_02.png",
      providerId: "chatgpt",
      model: "gpt-image-1",
      imageUrl: onePixelPng
    }, workspace);

    expect(second.candidateId).toBe(first.candidateId);
    expect(second.filePath).toBe(first.filePath);
    expect(await readdir(path.join(workspace, "compare", "images"))).toHaveLength(1);
    await expect(readFile(first.filePath)).resolves.toBeInstanceOf(Buffer);
  });

  it("records sanitized compare download history events", async () => {
    const persisted = await persistCompareResultForDownload("compare_1_gemini_1", {
      compareRunId: "compare_1",
      assetId: "asset-1",
      filename: "cover.png",
      providerId: "gemini",
      model: "gemini-model",
      imageUrl: onePixelPng
    }, workspace);

    await recordCompareResultDownload(persisted.candidateId, workspace);
    const events = await getCompareDownloadEvents(workspace);

    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      actionType: "download_compare_result",
      compareRunId: "compare_1",
      assetId: "asset-1",
      candidateId: persisted.candidateId,
      compareResultId: "compare_1_gemini_1",
      providerId: "gemini",
      originalFilename: "cover.png",
      downloadedFilename: "cover.gemini.compare-1.png"
    });
  });

  it("persists already-generated single prompt images from /api/generated paths", async () => {
    const sourcePath = path.join(workspace, "runs", "run-single", "images", "cover.png");
    await mkdir(path.dirname(sourcePath), { recursive: true });
    await writeFile(sourcePath, Buffer.from("image-bytes"));

    const persisted = await persistCompareResultForDownload("compare_single_gemini_1", {
      compareRunId: "compare_single",
      sourceType: "single_prompt",
      assetId: "single_prompt_1000",
      filename: "cover.png",
      providerId: "gemini",
      model: "gemini-model",
      imageUrl: "/api/generated/runs/run-single/images/cover.png"
    }, workspace);
    await recordCompareResultDownload(persisted.candidateId, workspace);

    await expect(readFile(persisted.filePath, "utf8")).resolves.toBe("image-bytes");
    expect((await getCompareDownloadEvents(workspace))[0]).toMatchObject({
      sourceType: "single_prompt",
      originalFilename: "cover.png"
    });
  });


  it("rejects arbitrary candidate ids and path traversal", async () => {
    await expect(resolveDownloadCandidate("../outside", workspace)).resolves.toBeUndefined();
    await expect(persistCompareResultForDownload("../bad", {
      compareRunId: "compare_1",
      assetId: "asset-1",
      filename: "cover.png",
      providerId: "grok",
      model: "grok",
      imageUrl: onePixelPng
    }, workspace)).rejects.toThrow("Invalid compare result id.");
  });

  it("does not write secrets to compare download metadata or events", async () => {
    const persisted = await persistCompareResultForDownload("compare_secret_grok_1", {
      compareRunId: "compare_secret",
      assetId: "asset-1",
      filename: "Bearer sk-secret-value cover.png",
      providerId: "grok",
      model: "grok xai-secret",
      prompt: "Authorization Bearer sk-secret-value",
      imageUrl: onePixelPng
    }, workspace);
    await recordCompareResultDownload(persisted.candidateId, workspace);

    const combined = `${await readFile(path.join(workspace, "compare", "results.json"), "utf8")}\n${await readFile(path.join(workspace, "compare", "events.jsonl"), "utf8")}`;
    expect(combined).not.toContain("sk-secret-value");
    expect(combined).not.toContain("Authorization Bearer");
  });
});
