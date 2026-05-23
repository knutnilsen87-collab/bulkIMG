import { promises as fs } from "node:fs";
import path from "node:path";
import type { BulkImgRepository } from "@bulkimg/db";
import { makeId, nowIso, type ExportPackage, type Id } from "@bulkimg/domain";

export type ExportOptions = {
  projectId: Id;
  destinationPath: string;
  profile: ExportPackage["exportProfileId"];
  approvedOnly?: boolean;
  resizeTo?: { width: number; height: number };
  trimTransparentPadding?: boolean;
  addPaddingPx?: number;
  createMetadataJson?: boolean;
  createSpritesheet?: boolean;
};

export class ExportService {
  constructor(private readonly repo: BulkImgRepository) {}

  async exportApprovedAssets(options: ExportOptions): Promise<ExportPackage> {
    const approvedOnly = options.approvedOnly ?? true;
    const decisions = await this.repo.listReviewDecisions();
    const approvedCandidateIds = new Set(decisions.filter((decision) => decision.decision === "approved").map((decision) => decision.candidateId));
    const candidates = (await this.repo.listCandidates()).filter((candidate) => !approvedOnly || approvedCandidateIds.has(candidate.candidateId));
    await fs.mkdir(options.destinationPath, { recursive: true });

    const copied: string[] = [];
    for (const candidate of candidates) {
      const fileName = path.basename(candidate.filePath);
      const target = path.join(options.destinationPath, fileName);
      await fs.copyFile(candidate.filePath, target);
      copied.push(target);
    }

    const manifest = {
      profile: options.profile,
      approvedOnly,
      generatedAt: nowIso(),
      rules: {
        resizeTo: options.resizeTo,
        trimTransparentPadding: Boolean(options.trimTransparentPadding),
        addPaddingPx: options.addPaddingPx ?? 0,
        createSpritesheet: Boolean(options.createSpritesheet)
      },
      files: copied
    };
    const manifestPath = path.join(options.destinationPath, "export_manifest.json");
    if (options.createMetadataJson ?? true) {
      await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), "utf8");
    }

    const exportPackage: ExportPackage = {
      exportId: makeId("export"),
      projectId: options.projectId,
      exportProfileId: options.profile,
      status: "completed",
      destinationPath: options.destinationPath,
      manifestPath,
      fileCount: copied.length,
      createdAt: manifest.generatedAt,
      completedAt: nowIso()
    };
    await this.repo.saveExportPackage(exportPackage);
    return exportPackage;
  }
}
