import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildExportManifestForRun,
  createExportDestinationToken,
  exportGeneratedCandidates,
  selectLatestCandidatePerAsset,
  validateExportDestinationPath
} from "../../apps/desktop/src/server-provider-api";
import type { GeneratedCandidate } from "../../apps/desktop/src/provider-api";

const cleanupPaths: string[] = [];

afterEach(async () => {
  await Promise.all(cleanupPaths.splice(0).map((item) => fs.rm(item, { recursive: true, force: true })));
});

describe("export manifest history contract", () => {
  it("references approved candidate run ids and versions", () => {
    const candidate: GeneratedCandidate = {
      assetRequestId: "asset-1",
      candidateId: "candidate-1",
      runId: "run-1",
      sourceAssetId: "asset-1",
      sourceFilename: "alpha.png",
      version: 2,
      parentCandidateId: "candidate-0",
      actionType: "refine",
      filename: "alpha.png",
      prompt: "Alpha",
      originalPrompt: "Original Alpha",
      editRequest: "Make title yellow",
      providerId: "gemini",
      model: "imagen",
      status: "approved",
      imageUrl: "/api/generated/runs/run-1/images/alpha.png",
      filePath: "F:/generated/runs/run-1/images/alpha.png",
      durationMs: 12,
      generatedAt: "2026-05-26T10:00:00.000Z"
    };

    const manifest = buildExportManifestForRun({
      exportId: "export-1",
      runId: "run-1",
      generatedAt: "2026-05-26T10:05:00.000Z",
      approvedOnly: true,
      files: ["F:/exports/export-1/assets/alpha.png"],
      candidates: [candidate]
    }) as { runId?: string; files: Array<{ candidateId?: string; version?: number; sourceAssetId?: string; parentCandidateId?: string; actionType?: string; editRequest?: string }> };

    expect(manifest.runId).toBe("run-1");
    expect(manifest.files[0]).toMatchObject({
      candidateId: "candidate-1",
      version: 2,
      sourceAssetId: "asset-1",
      parentCandidateId: "candidate-0",
      actionType: "refine"
    });
    expect(manifest.files[0]?.editRequest).toBeUndefined();
  });

  it("keeps only the latest approved variant per asset for default approved exports", () => {
    const variants: GeneratedCandidate[] = [
      {
        assetRequestId: "asset-1",
        candidateId: "candidate-1",
        sourceAssetId: "asset-1",
        version: 1,
        filename: "alpha.png",
        prompt: "Alpha",
        providerId: "gemini",
        model: "imagen",
        status: "approved",
        imageUrl: "/api/generated/a.png",
        filePath: "F:/generated/a.png",
        durationMs: 1,
        generatedAt: "2026-05-26T10:00:00.000Z"
      },
      {
        assetRequestId: "asset-1",
        candidateId: "candidate-2",
        sourceAssetId: "asset-1",
        version: 2,
        parentCandidateId: "candidate-1",
        actionType: "refine",
        filename: "alpha.png",
        prompt: "Edit prompt",
        originalPrompt: "Alpha",
        editRequest: "yellow text",
        providerId: "gemini",
        model: "imagen",
        status: "approved",
        imageUrl: "/api/generated/b.png",
        filePath: "F:/generated/b.png",
        durationMs: 1,
        generatedAt: "2026-05-26T10:01:00.000Z"
      }
    ];

    expect(selectLatestCandidatePerAsset(variants).map((candidate) => candidate.candidateId)).toEqual(["candidate-2"]);
  });

  it("copies approved images into the selected destination with collision-safe names and a manifest", async () => {
    const generatedDir = path.join(process.cwd(), "generated", `unit-export-${randomUUID()}`);
    const destinationDir = path.join(process.cwd(), "tmp", `selected-export-${randomUUID()}`);
    cleanupPaths.push(generatedDir, destinationDir);
    await fs.mkdir(generatedDir, { recursive: true });
    await fs.mkdir(destinationDir, { recursive: true });
    await fs.writeFile(path.join(generatedDir, "approved.png"), "approved");
    await fs.writeFile(path.join(generatedDir, "rejected.png"), "rejected");
    await fs.writeFile(path.join(generatedDir, "generated.png"), "generated");
    await fs.writeFile(path.join(destinationDir, "cover.png"), "existing");

    const candidates: GeneratedCandidate[] = [
      testCandidate({ candidateId: "approved-1", assetRequestId: "asset-1", filename: "cover.png", status: "approved", filePath: path.join(generatedDir, "approved.png") }),
      testCandidate({ candidateId: "rejected-1", assetRequestId: "asset-2", filename: "rejected.png", status: "rejected", filePath: path.join(generatedDir, "rejected.png") }),
      testCandidate({ candidateId: "generated-1", assetRequestId: "asset-3", filename: "generated.png", status: "generated", filePath: path.join(generatedDir, "generated.png") })
    ];

    const token = createExportDestinationToken(destinationDir);
    const result = await exportGeneratedCandidates({
      destinationPathOrToken: token,
      candidates,
      includeOnlyApproved: true,
      includeUnreviewed: false
    });

    expect(path.dirname(result.outputDir)).toBe(destinationDir);
    expect(path.basename(result.outputDir)).toMatch(/^\d{4}-\d{2}-\d{2}-cover-1-assets-[a-f0-9]+$/u);
    expect(result.exportedCount).toBe(1);
    expect(result.skippedCount).toBe(2);
    expect(path.basename(result.files[0]!)).toBe("cover.png");
    await expect(fs.readFile(path.join(destinationDir, "cover.png"), "utf8")).resolves.toBe("existing");
    await expect(fs.readFile(path.join(result.outputDir, "cover.png"), "utf8")).resolves.toBe("approved");
    await expect(fs.stat(path.join(result.outputDir, "manifest.json"))).resolves.toBeTruthy();

    const manifestText = await fs.readFile(path.join(result.outputDir, "manifest.json"), "utf8");
    const manifest = JSON.parse(manifestText) as { outputDir: string; exportedCount: number; skippedCount: number; files: Array<{ exportedFilename: string }> };
    expect(manifest.outputDir).toBe(result.outputDir);
    expect(manifest.exportedCount).toBe(1);
    expect(manifest.skippedCount).toBe(2);
    expect(manifest.files[0]?.exportedFilename).toBe("cover.png");
    expect(manifestText).not.toContain("sk-secret-value");
  });

  it("allows unreviewed images only when explicitly requested", async () => {
    const generatedDir = path.join(process.cwd(), "generated", `unit-export-${randomUUID()}`);
    const destinationDir = path.join(process.cwd(), "tmp", `selected-export-${randomUUID()}`);
    cleanupPaths.push(generatedDir, destinationDir);
    await fs.mkdir(generatedDir, { recursive: true });
    await fs.mkdir(destinationDir, { recursive: true });
    await fs.writeFile(path.join(generatedDir, "approved.png"), "approved");
    await fs.writeFile(path.join(generatedDir, "generated.png"), "generated");

    const token = createExportDestinationToken(destinationDir);
    const result = await exportGeneratedCandidates({
      destinationPathOrToken: token,
      candidates: [
        testCandidate({ candidateId: "approved-1", assetRequestId: "asset-1", filename: "approved.png", status: "approved", filePath: path.join(generatedDir, "approved.png") }),
        testCandidate({ candidateId: "generated-1", assetRequestId: "asset-2", filename: "generated.png", status: "generated", filePath: path.join(generatedDir, "generated.png") })
      ],
      includeOnlyApproved: false,
      includeUnreviewed: true
    });

    expect(result.exportedCount).toBe(2);
    expect(path.dirname(result.outputDir)).toBe(destinationDir);
    await expect(fs.readFile(path.join(result.outputDir, "approved.png"), "utf8")).resolves.toBe("approved");
    await expect(fs.readFile(path.join(result.outputDir, "generated.png"), "utf8")).resolves.toBe("generated");
  });

  it("exports image folders under the repo exports directory when no destination token is provided", async () => {
    const generatedDir = path.join(process.cwd(), "generated", `unit-export-${randomUUID()}`);
    cleanupPaths.push(generatedDir);
    await fs.mkdir(generatedDir, { recursive: true });
    await fs.writeFile(path.join(generatedDir, "approved.png"), "approved");

    const result = await exportGeneratedCandidates({
      folderName: "Client Folder 01",
      candidates: [
        testCandidate({ candidateId: "approved-1", assetRequestId: "asset-1", filename: "approved.png", status: "approved", filePath: path.join(generatedDir, "approved.png") })
      ],
      includeOnlyApproved: true,
      includeUnreviewed: false
    });
    cleanupPaths.push(result.outputDir);

    expect(path.dirname(result.outputDir)).toBe(path.join(process.cwd(), "exports"));
    expect(path.basename(result.outputDir)).toBe("client-folder-01");
    await expect(fs.readFile(path.join(result.outputDir, "approved.png"), "utf8")).resolves.toBe("approved");
  });

  it("rejects unsafe destinations and arbitrary export paths", async () => {
    expect(() => validateExportDestinationPath("..\\outside")).toThrow(/absolute folder path|path traversal/u);
    expect(() => createExportDestinationToken(`${process.cwd()}\\..\\outside`)).toThrow(/path traversal/u);
    await expect(exportGeneratedCandidates({
      destinationPathOrToken: path.join(process.cwd(), "tmp", "not-a-picker-token"),
      candidates: [],
      includeOnlyApproved: true,
      includeUnreviewed: false
    })).rejects.toThrow(/invalid or expired/u);
  });
});

function testCandidate(input: Pick<GeneratedCandidate, "candidateId" | "assetRequestId" | "filename" | "status" | "filePath">): GeneratedCandidate {
  return {
    assetRequestId: input.assetRequestId,
    candidateId: input.candidateId,
    filename: input.filename,
    prompt: `Prompt without secrets for ${input.filename}`,
    providerId: "gemini",
    model: "imagen",
    status: input.status,
    imageUrl: `/api/generated/${input.filename}`,
    filePath: input.filePath,
    durationMs: 1,
    error: "sk-secret-value",
    generatedAt: "2026-05-26T10:00:00.000Z"
  };
}
