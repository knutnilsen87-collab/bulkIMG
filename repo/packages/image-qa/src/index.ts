import { promises as fs } from "node:fs";
import { hashBytes } from "@bulkimg/domain";

export type ImageVerification = {
  fileVerified: boolean;
  fileHash?: string;
  width?: number;
  height?: number;
  format?: "png";
  hasAlpha?: boolean;
  fileSizeBytes?: number;
  failures: string[];
  warnings: string[];
};

export async function verifyImageFile(path: string): Promise<ImageVerification> {
  const failures: string[] = [];
  const warnings: string[] = [];
  let data: Buffer;
  try {
    data = await fs.readFile(path);
  } catch {
    return { fileVerified: false, failures: ["file_missing"], warnings };
  }
  if (data.byteLength === 0) failures.push("file_empty");
  if (!isPng(data)) failures.push("not_png");
  const dimensions = isPng(data) ? parsePngDimensions(data) : undefined;
  if (!dimensions) failures.push("dimensions_unreadable");
  if (dimensions && dimensions.width <= 0) failures.push("width_invalid");
  if (dimensions && dimensions.height <= 0) failures.push("height_invalid");

  return {
    fileVerified: failures.length === 0,
    fileHash: hashBytes(data),
    width: dimensions?.width,
    height: dimensions?.height,
    format: dimensions ? "png" : undefined,
    hasAlpha: dimensions?.colorType === 4 || dimensions?.colorType === 6,
    fileSizeBytes: data.byteLength,
    failures,
    warnings
  };
}

export function summarizeQa(verification: ImageVerification): "passed" | "warning" | "failed" {
  if (!verification.fileVerified) return "failed";
  if (verification.warnings.length > 0) return "warning";
  return "passed";
}

function isPng(data: Buffer): boolean {
  return data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
}

function parsePngDimensions(data: Buffer): { width: number; height: number; colorType: number } | undefined {
  if (data.byteLength < 25) return undefined;
  return {
    width: data.readUInt32BE(16),
    height: data.readUInt32BE(20),
    colorType: data.readUInt8(25)
  };
}
