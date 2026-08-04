import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { extractProviderError, updateStatusBundleWithErrors } from "../../apps/desktop/src/server-provider-api";

let workspace: string;

beforeEach(async () => {
  workspace = await mkdtemp(path.join(tmpdir(), "bulkimg-status-bundle-"));
});

afterEach(async () => {
  await rm(workspace, { recursive: true, force: true });
});

describe("runtime status_bundle updates", () => {
  it("surfaces provider-specific image generation failure reasons", () => {
    expect(extractProviderError({ error: { message: "model not found" } }, 404, "Gemini generation failed")).toBe("HTTP 404: model not found");
    expect(extractProviderError({ promptFeedback: { blockReason: "SAFETY" } }, undefined, "Gemini returned no image data")).toBe("Gemini returned no image data: SAFETY");
    expect(extractProviderError({ candidates: [{ finishReason: "IMAGE_SAFETY" }] }, undefined, "Gemini returned no image data")).toBe("Gemini returned no image data: IMAGE_SAFETY");
  });

  it("writes latest and versioned status bundle snapshots when provider errors occur", async () => {
    const statusBundleDir = path.join(workspace, "status_bundle");
    const nestedStartDir = path.join(workspace, "repo", "apps", "desktop");
    await mkdir(statusBundleDir, { recursive: true });
    await mkdir(nestedStartDir, { recursive: true });
    await writeLatestStatusBundle(statusBundleDir, {
      bundle_id: "SB-test",
      bundle_version: 21,
      project: "bulkIMG / AURORA Asset Studio",
      status: "verified",
      summary: "Previous healthy state.",
      facts_found: [],
      verification_results: [],
      remaining_ambiguity: [],
      updated_at: "2026-05-23T16:30:00.000Z"
    });

    const snapshotPath = await updateStatusBundleWithErrors(
      [
        {
          source: "provider_comparison",
          providerId: "gemini",
          message: "gemini API key is not configured.",
          context: { model: "gemini-3.1-flash-image" }
        }
      ],
      { startDir: nestedStartDir, now: new Date("2026-05-23T17:00:00.000Z") }
    );

    expect(snapshotPath).toBe(path.join(statusBundleDir, "status_bundle.v022.json"));
    const latest = JSON.parse(await readFile(path.join(statusBundleDir, "status_bundle.latest.json"), "utf8"));
    const snapshot = JSON.parse(await readFile(snapshotPath!, "utf8"));
    expect(latest).toEqual(snapshot);
    expect(latest.bundle_version).toBe(22);
    expect(latest.status).toBe("failed");
    expect(latest.error_state.latest_error).toMatchObject({
      source: "provider_comparison",
      providerId: "gemini",
      message: "gemini API key is not configured.",
      occurredAt: "2026-05-23T17:00:00.000Z"
    });
    expect(latest.facts_found).toContain("Runtime error from provider_comparison/gemini: gemini API key is not configured.");
    expect(latest.verification_results).toContain("status_bundle auto-updated after runtime error at 2026-05-23T17:00:00.000Z");
  });

  it("redacts secrets before writing status bundle snapshots", async () => {
    const statusBundleDir = path.join(workspace, "status_bundle");
    await writeLatestStatusBundle(statusBundleDir, {
      bundle_version: 1,
      facts_found: [],
      verification_results: [],
      remaining_ambiguity: []
    });

    await updateStatusBundleWithErrors(
      [{ source: "provider_api", message: "Authorization Bearer sk-secret-value failed" }],
      { startDir: workspace, now: new Date("2026-05-23T17:30:00.000Z") }
    );

    const latestText = await readFile(path.join(statusBundleDir, "status_bundle.latest.json"), "utf8");
    expect(latestText).not.toContain("sk-secret-value");
    expect(latestText).toContain("[redacted");
  });
});

async function writeLatestStatusBundle(statusBundleDir: string, body: unknown): Promise<void> {
  await mkdir(statusBundleDir, { recursive: true });
  await writeFile(path.join(statusBundleDir, "status_bundle.latest.json"), `${JSON.stringify(body, null, 2)}\n`, "utf8");
}
