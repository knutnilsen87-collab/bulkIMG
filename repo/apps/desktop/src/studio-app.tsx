import React from "react";
import type {
  ApiProviderId,
  BatchJob,
  BatchStartResponse,
  CanvaConnectionStatus,
  CanvaExportResponse,
  CompareDownloadHistoryEvent,
  CompareSourceType,
  CompareResultPersistResponse,
  ExportResponse,
  GeneratedCandidate,
  GenerationRun,
  GenerationRunDetail,
  HistoryResponse,
  ProviderGenerationResponse,
  ProviderStatus,
  ReviewRefineRequest,
  RunHistorySummary,
  StructuredRefinementFields,
  UploadedImageEditRequest
} from "./provider-api.js";

export type AssetStatus = "ready" | "warning" | "blocked" | "generated" | "approved" | "rejected";
export type Stage = "import" | "generators" | "compare" | "generate" | "review" | "export" | "history" | "settings";

export type AssetRequest = {
  assetRequestId: string;
  filename: string;
  prompt: string;
  category?: string;
  section?: string;
  status: AssetStatus;
  rowNumber?: number;
  statusReason?: string;
  foundColumns?: string[];
  imageUrl?: string;
  filePath?: string;
  candidateId?: string;
  runId?: string;
  sourceType?: CompareSourceType | "batch" | "review" | "compare";
  rootCandidateId?: string;
  version?: number;
  providerId?: string;
  model?: string;
  parentCandidateId?: string;
  actionType?: "generate" | "regenerate" | "refine";
  originalPrompt?: string;
  userEditRequest?: string;
  editRequest?: string;
  synthesizedEditPrompt?: string;
  preserveComposition?: boolean;
  preserveStyle?: boolean;
  preserveLayout?: boolean;
  preserveSubject?: boolean;
  sourceImageUrl?: string;
  refinementMode?: GeneratedCandidate["refinementMode"];
};

export type InputMode = CompareSourceType;

export type ProviderRecord = {
  providerId: string;
  displayName: string;
  modelIds: string[];
  enabled: boolean;
  credentialStatus: "missing" | "valid" | "invalid" | "not_required";
  capabilityStatus: "unknown" | "ready" | "unsupported";
  previewTone: string;
  readinessStatus?: ProviderStatus["status"];
  readinessMessage?: string;
  lastCheckedAt?: string;
};

export type BatchSummary = {
  totalAssets: number;
  readyCount: number;
  warningCount: number;
  blockedCount: number;
  categoryCount: number;
};

export type ComparisonCard = {
  providerId: string;
  providerName: string;
  promptSent: string;
  previewTone: string;
};

export type CompareRunStatus = "idle" | "starting" | "running" | "complete" | "failed" | "cancelled";
export type CompareJobStatus = "queued" | "generating" | "success" | "failed" | "cancelled";

export type CompareJob = {
  providerId: string;
  status: CompareJobStatus;
  resultId?: string;
  runId?: string;
  candidateId?: string;
  parentCandidateId?: string;
  version?: number;
  actionType?: "generate" | "regenerate" | "refine";
  imageUrl?: string;
  persistedImageUrl?: string;
  filePath?: string;
  downloadUrl?: string;
  downloadedFilename?: string;
  error?: string;
  startedAt?: number;
  completedAt?: number;
};

export type CompareRun = {
  id: string;
  sourceType: CompareSourceType;
  assetId: string;
  csvRowNumber?: number;
  filename: string;
  displayName: string;
  prompt: string;
  category?: string;
  providerIds: string[];
  status: CompareRunStatus;
  selectedProviderIds: string[];
  results: CompareJob[];
  jobs: CompareJob[];
  selectedWinnerProviderId?: string;
  reviewRunId?: string;
  variantJobs?: CompareJob[];
  createdAt: number;
  startedAt: number;
  completedAt?: number;
};

export type CsvFileCandidate = {
  name: string;
  type?: string;
};

const filenameHeaderAliases = [
  "filename",
  "file",
  "file_name",
  "asset",
  "asset_name",
  "asset_filename",
  "image",
  "image_name",
  "image_filename",
  "output",
  "output_filename",
  "name",
  "navn",
  "filnavn",
  "fil"
];

const promptHeaderAliases = [
  "prompt",
  "prompts",
  "image_prompt",
  "asset_prompt",
  "description",
  "desc",
  "text",
  "generation_prompt",
  "prompt_text",
  "positive_prompt",
  "bildeprompt",
  "beskrivelse"
];

const instructionHeaderAliases = [
  "instruction",
  "instructions",
  "instruction_text",
  "generation_instructions",
  "extra_instructions",
  "instruks",
  "instruksjon",
  "instruksjoner",
  "instrukser"
];

const stageLabels: Record<Stage, string> = {
  import: "Import",
  generators: "Generators",
  compare: "Compare",
  generate: "Generate",
  review: "Review",
  export: "Export",
  history: "History",
  settings: "Settings"
};

export const demoAssets: AssetRequest[] = [
  {
    assetRequestId: "a1",
    filename: "blueberry_tile_01.png",
    prompt: "Blueberry match-3 tile, glossy, cute, centered, transparent background",
    category: "fruit",
    section: "tiles",
    status: "ready"
  },
  {
    assetRequestId: "a2",
    filename: "gold_coin_01.png",
    prompt: "Gold coin game currency icon, centered, transparent background",
    category: "currency",
    section: "icons",
    status: "ready"
  },
  {
    assetRequestId: "a3",
    filename: "wooden_crate_01.png",
    prompt: "Wooden crate game prop, clean silhouette, transparent background",
    category: "environment",
    section: "props",
    status: "ready"
  },
  {
    assetRequestId: "a4",
    filename: "settings_icon_01.png",
    prompt: "Settings gear UI icon, crisp edges, transparent background",
    category: "ui",
    section: "icons",
    status: "warning"
  },
  {
    assetRequestId: "a5",
    filename: "tree?.png",
    prompt: "Small fantasy tree prop, transparent background",
    category: "environment",
    section: "props",
    status: "blocked"
  }
];

export const demoProviders: ProviderRecord[] = [
  {
    providerId: "gemini",
    displayName: "Gemini / Imagen",
    modelIds: ["gemini-3.1-flash-image"],
    enabled: true,
    credentialStatus: "valid",
    capabilityStatus: "ready",
    previewTone: "pearl"
  },
  {
    providerId: "chatgpt",
    displayName: "ChatGPT Images",
    modelIds: ["gpt-image-1"],
    enabled: true,
    credentialStatus: "valid",
    capabilityStatus: "ready",
    previewTone: "blue"
  },
  {
    providerId: "grok",
    displayName: "Grok",
    modelIds: ["grok-imagine-image-quality"],
    enabled: true,
    credentialStatus: "valid",
    capabilityStatus: "ready",
    previewTone: "green"
  },
  {
    providerId: "leonardo",
    displayName: "Leonardo AI",
    modelIds: ["b24e16ff-06e3-43eb-8d33-4416c2d75876"],
    enabled: true,
    credentialStatus: "valid",
    capabilityStatus: "ready",
    previewTone: "amber"
  },
  {
    providerId: "stability",
    displayName: "Stable Diffusion",
    modelIds: ["sd3.5-medium"],
    enabled: true,
    credentialStatus: "valid",
    capabilityStatus: "ready",
    previewTone: "violet"
  }
];

export function getBatchSummary(assets: AssetRequest[]): BatchSummary {
  return {
    totalAssets: assets.length,
    readyCount: assets.filter((asset) => asset.status === "ready" || asset.status === "generated" || asset.status === "approved").length,
    warningCount: assets.filter((asset) => asset.status === "warning").length,
    blockedCount: assets.filter((asset) => asset.status === "blocked").length,
    categoryCount: new Set(assets.map((asset) => asset.category?.trim()).filter(Boolean)).size
  };
}

export function isCsvFileCandidate(file: CsvFileCandidate | undefined | null): boolean {
  if (!file) return false;
  return file.name.trim().toLowerCase().endsWith(".csv") || file.type === "text/csv";
}

export function parseCsvTextToAssetRequests(csvText: string): AssetRequest[] {
  const [headerRow, ...dataRows] = parseCsvRows(csvText, detectCsvDelimiter(csvText));
  if (!headerRow) return [];

  const headers = headerRow.map(normalizeCsvHeader);
  const foundColumns = headerRow.map((header) => header.replace(/^\uFEFF/u, "").trim()).filter(Boolean);
  const filenameHeader = findCsvHeader(headers, filenameHeaderAliases);
  const promptHeader = findCsvHeader(headers, promptHeaderAliases);
  const instructionHeader = findCsvHeader(headers, instructionHeaderAliases);
  const categoryHeader = findCsvHeader(headers, ["category", "type"]);
  const sectionHeader = findCsvHeader(headers, ["section", "group"]);
  const records = dataRows
    .filter((row) => row.some((cell) => cell.trim().length > 0))
    .map((row, rowIndex) => ({
      rowNumber: rowIndex + 2,
      values: Object.fromEntries(headers.map((header, headerIndex) => [header, row[headerIndex]?.trim() ?? ""]))
    }));
  const filenameCounts = new Map<string, number>();
  const promptCounts = new Map<string, number>();
  for (const record of records) {
    const filename = getCsvMappedValue(record.values, filenameHeader).trim().toLowerCase();
    const prompt = buildCsvPrompt(
      getCsvMappedValue(record.values, promptHeader),
      getCsvMappedValue(record.values, instructionHeader)
    ).trim();
    if (filename) filenameCounts.set(filename, (filenameCounts.get(filename) ?? 0) + 1);
    if (prompt) promptCounts.set(prompt, (promptCounts.get(prompt) ?? 0) + 1);
  }

  return records
    .map((record, index) => {
      const filename = getCsvMappedValue(record.values, filenameHeader);
      const prompt = buildCsvPrompt(
        getCsvMappedValue(record.values, promptHeader),
        getCsvMappedValue(record.values, instructionHeader)
      );
      const reasons: string[] = [];
      if (!filenameHeader) reasons.push(`Could not find filename column. Found columns: ${foundColumns.join(", ") || "none"}.`);
      if (!promptHeader && !instructionHeader) reasons.push(`Could not find prompt column. Found columns: ${foundColumns.join(", ") || "none"}.`);
      if (filenameHeader && !filename) reasons.push("missing filename");
      if ((promptHeader || instructionHeader) && !prompt) reasons.push("missing prompt");
      if (filename && /[<>:"/\\|?*\u0000-\u001F]/u.test(filename)) reasons.push("invalid filename");
      const duplicateFilename = filename && (filenameCounts.get(filename.toLowerCase()) ?? 0) > 1;
      const duplicatePrompt = prompt && (promptCounts.get(prompt) ?? 0) > 1;
      if (duplicateFilename) reasons.push("duplicate filename");
      if (duplicatePrompt) reasons.push("duplicate prompt");
      if (prompt.length > 1800) reasons.push("prompt longer than 1800 characters");
      const blocked = reasons.some((reason) =>
        reason.startsWith("Could not find") ||
        reason === "missing filename" ||
        reason === "missing prompt" ||
        reason === "invalid filename"
      );
      const warning = !blocked && (
        duplicateFilename ||
        duplicatePrompt ||
        prompt.length > 1800
      );

      return {
        assetRequestId: `csv-${index + 1}`,
        filename,
        prompt,
        category: getCsvMappedValue(record.values, categoryHeader) || undefined,
        section: getCsvMappedValue(record.values, sectionHeader) || undefined,
        status: blocked ? "blocked" : warning ? "warning" : "ready",
        rowNumber: record.rowNumber,
        statusReason: reasons.join("; "),
        foundColumns
      };
    });
}

export function canCompareGenerators(selectedProviderIds: string[]): boolean {
  return selectedProviderIds.length >= 2;
}

export function canGenerateWithProvider(provider: ProviderRecord): boolean {
  const hasCredential = provider.credentialStatus === "valid" || provider.credentialStatus === "not_required";
  const blocked = provider.readinessStatus === "missing_key" || provider.readinessStatus === "quota_blocked" || provider.readinessStatus === "failed_probe";
  const canAttemptUnverified = provider.readinessStatus === "key_present_unverified";
  return provider.enabled && hasCredential && !blocked && (provider.capabilityStatus === "ready" || canAttemptUnverified);
}

let compareRunSequence = 0;
let singlePromptSequence = 0;

export function createCompareResultId(compareRunId: string, providerId: string, attempt = 1): string {
  return `${compareRunId}_${providerId}_${attempt}`.replace(/[^A-Za-z0-9._-]/gu, "_");
}

export function createSinglePromptAsset(prompt: string, now = Date.now(), displayName = "", category = ""): AssetRequest {
  singlePromptSequence += 1;
  const fallbackBase = slugPromptForFilename(prompt) || "single_prompt";
  const providedBase = displayName.trim() ? displayName.trim() : `${fallbackBase}_${String(singlePromptSequence).padStart(3, "0")}`;
  const filename = ensurePngFilename(sanitizeAssetFilename(providedBase));
  return {
    assetRequestId: `single_prompt_${now}`,
    filename,
    prompt,
    category: category.trim() || undefined,
    status: "ready"
  };
}

export function createCompareRun(
  selectedProviderIds: string[],
  now = Date.now(),
  asset?: Pick<AssetRequest, "assetRequestId" | "filename" | "prompt" | "category" | "rowNumber">,
  sourceType: CompareSourceType = "csv"
): CompareRun {
  compareRunSequence += 1;
  const runId = `compare_${now}_${compareRunSequence}`;
  const jobs = selectedProviderIds.map((providerId) => ({
    providerId,
    resultId: createCompareResultId(runId, providerId),
    status: "queued" as const
  }));
  return {
    id: runId,
    sourceType,
    assetId: asset?.assetRequestId ?? "selected-prompt",
    csvRowNumber: sourceType === "csv" ? asset?.rowNumber : undefined,
    filename: asset?.filename ?? "Selected prompt",
    displayName: sourceType === "single_prompt" ? asset?.filename ?? shortPromptTitle(asset?.prompt ?? "") : asset?.filename ?? "Selected prompt",
    prompt: asset?.prompt ?? "",
    category: asset?.category,
    providerIds: selectedProviderIds,
    status: "running",
    selectedProviderIds,
    results: jobs,
    jobs,
    createdAt: now,
    startedAt: now,
  };
}

export function withCompareJobs(compareRun: CompareRun, jobs: CompareJob[]): CompareRun {
  return { ...compareRun, jobs, results: jobs };
}

export function getCompareProgress(compareRun: CompareRun): { completed: number; total: number } {
  const completed = compareRun.jobs.filter((job) => job.status === "success" || job.status === "failed" || job.status === "cancelled").length;
  return { completed, total: compareRun.jobs.length };
}

export function getCompareEtaText(compareRun: CompareRun, now = Date.now()): string {
  const completedJobs = compareRun.jobs.filter((job) => job.completedAt && job.startedAt && (job.status === "success" || job.status === "failed"));
  const remaining = compareRun.jobs.filter((job) => job.status === "queued" || job.status === "generating").length;
  if (remaining === 0) return "Complete";
  if (completedJobs.length === 0) return "Estimating time...";

  const averageDurationMs = completedJobs.reduce((total, job) => total + ((job.completedAt ?? now) - (job.startedAt ?? compareRun.startedAt)), 0) / completedJobs.length;
  return `About ${formatDuration(averageDurationMs * remaining)} left`;
}

export function cancelCompareRun(compareRun: CompareRun, now = Date.now()): CompareRun {
  return withCompareJobs({
    ...compareRun,
    status: "cancelled",
    completedAt: now
  }, compareRun.jobs.map((job) =>
    job.status === "queued" || job.status === "generating"
      ? { ...job, status: "cancelled", completedAt: now }
      : job
  ));
}

export function selectDefaultTestPrompt(assets: AssetRequest[]): AssetRequest | undefined {
  return assets.find((asset) => asset.status === "ready" && hasComparablePrompt(asset))
    ?? assets.find((asset) => asset.status !== "blocked" && hasComparablePrompt(asset))
    ?? assets.find((asset) => asset.status === "blocked" && hasComparablePrompt(asset));
}

export function validateSelectedCsvPrompt(asset: AssetRequest | undefined): string {
  if (!asset) return "No CSV prompt selected.";
  if (!asset.prompt.trim()) return "Selected CSV row has no usable prompt.";
  if (!hasComparablePrompt(asset)) {
    if (asset.status === "blocked" && asset.statusReason) return `Selected CSV row is blocked: ${asset.statusReason}`;
    return "Selected CSV row has no usable prompt.";
  }
  return "";
}

export function selectAdjacentCsvPromptAsset(assets: AssetRequest[], selectedAssetId: string | undefined, direction: "next" | "previous"): AssetRequest | undefined {
  const selectable = assets.filter(hasComparablePrompt);
  if (selectable.length === 0) return undefined;
  const selectedIndex = selectable.findIndex((asset) => asset.assetRequestId === selectedAssetId);
  if (selectedIndex === -1) return selectable[0];
  const offset = direction === "next" ? 1 : -1;
  return selectable[(selectedIndex + offset + selectable.length) % selectable.length];
}

export function selectNextComparisonAsset(assets: AssetRequest[], runs: CompareRun[], activeRun?: CompareRun): AssetRequest | undefined {
  const promptRows = assets.filter(hasComparablePrompt);
  const candidates = [
    ...promptRows.filter((asset) => asset.status === "ready"),
    ...promptRows.filter((asset) => asset.status !== "ready" && asset.status !== "blocked"),
    ...promptRows.filter((asset) => asset.status === "blocked")
  ];
  if (candidates.length === 0) return undefined;
  const comparedAssetIds = new Set(runs.map((run) => run.assetId));
  const untested = candidates.find((asset) => !comparedAssetIds.has(asset.assetRequestId));
  if (untested) return untested;
  const activeIndex = candidates.findIndex((asset) => asset.assetRequestId === activeRun?.assetId);
  return candidates[(activeIndex + 1) % candidates.length] ?? candidates[0];
}

export function hasComparablePrompt(asset: Pick<AssetRequest, "filename" | "prompt" | "status">): boolean {
  const hasPrompt = asset.prompt.trim().length > 0;
  if (asset.status === "blocked") return hasPrompt && asset.filename.trim().length > 0 && !/[<>:"/\\|?*\u0000-\u001F]/u.test(asset.filename);
  return hasPrompt;
}

export function setCompareRunWinner(compareRun: CompareRun, providerId: string): CompareRun {
  return { ...compareRun, selectedWinnerProviderId: providerId };
}

export function buildComparisonCards(prompt: string, providers: ProviderRecord[], selectedProviderIds: string[]): ComparisonCard[] {
  const selected = new Set(selectedProviderIds);
  return providers
    .filter((provider) => selected.has(provider.providerId))
    .map((provider) => ({
      providerId: provider.providerId,
      providerName: provider.displayName,
      promptSent: prompt,
      previewTone: provider.previewTone
    }));
}

export function promptWasMutated(sourcePrompt: string, promptSent: string): boolean {
  return sourcePrompt !== promptSent;
}

export function getVisibleCsvRows(assets: AssetRequest[], open: boolean): AssetRequest[] {
  return open ? assets : [];
}

export function getApprovedExportAssets(assets: AssetRequest[]): AssetRequest[] {
  return assets.filter((asset) => asset.status === "approved" && Boolean(asset.filePath));
}

export function hasGeneratedImage(asset: Pick<AssetRequest, "imageUrl" | "filePath"> & { generatedUrl?: string; outputUrl?: string; outputPath?: string }): boolean {
  return Boolean(asset.generatedUrl || asset.imageUrl || asset.outputUrl || asset.outputPath || asset.filePath);
}

export function countGeneratedAssetGroups(assets: AssetRequest[]): number {
  return new Set(assets.filter((asset) => hasGeneratedImage(asset)).map(getVariantGroupKey)).size;
}

export function getReviewAssetId(asset: Pick<AssetRequest, "assetRequestId" | "candidateId">): string {
  return asset.candidateId ?? asset.assetRequestId;
}

export type ReviewFilter = "All" | "Needs review" | "Approved" | "Rejected";

export function getReviewableAssets(assets: AssetRequest[]): AssetRequest[] {
  return assets.filter(hasGeneratedImage);
}

export function getReviewAssetsByFilter(assets: AssetRequest[], filter: ReviewFilter): AssetRequest[] {
  const reviewable = getReviewableAssets(assets);
  if (filter === "Needs review") return reviewable.filter((asset) => asset.status !== "approved" && asset.status !== "rejected");
  if (filter === "Approved") return reviewable.filter((asset) => asset.status === "approved");
  if (filter === "Rejected") return reviewable.filter((asset) => asset.status === "rejected");
  return reviewable;
}

function parseCsvRows(text: string, delimiter = ","): string[][] {
  const rows: string[][] = [];
  let cell = "";
  let row: string[] = [];
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];
    if (char === "\"" && next === "\"") {
      cell += "\"";
      index += 1;
    } else if (char === "\"") {
      inQuotes = !inQuotes;
    } else if (char === delimiter && !inQuotes) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char ?? "";
    }
  }

  row.push(cell);
  rows.push(row);
  return rows.filter((csvRow) => csvRow.some((value) => value.trim().length > 0));
}

function detectCsvDelimiter(text: string): "," | ";" | "\t" {
  const header = firstCsvRecord(text);
  const candidates = [",", ";", "\t"] as const;
  return candidates
    .map((delimiter) => ({ delimiter, count: countDelimiterOutsideQuotes(header, delimiter) }))
    .sort((left, right) => right.count - left.count)[0]?.delimiter ?? ",";
}

function firstCsvRecord(text: string): string {
  let inQuotes = false;
  let record = "";
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];
    if (char === "\"" && next === "\"") {
      record += char;
      index += 1;
    } else if (char === "\"") {
      inQuotes = !inQuotes;
      record += char;
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      break;
    } else {
      record += char ?? "";
    }
  }
  return record;
}

function countDelimiterOutsideQuotes(text: string, delimiter: "," | ";" | "\t"): number {
  let count = 0;
  let inQuotes = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];
    if (char === "\"" && next === "\"") {
      index += 1;
    } else if (char === "\"") {
      inQuotes = !inQuotes;
    } else if (char === delimiter && !inQuotes) {
      count += 1;
    }
  }
  return count;
}

function normalizeCsvHeader(header: string): string {
  return header
    .replace(/^\uFEFF/u, "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/gu, "_");
}

function findCsvHeader(headers: string[], aliases: string[]): string | undefined {
  return aliases.find((alias) => headers.includes(alias));
}

function getCsvMappedValue(record: Record<string, string>, header: string | undefined): string {
  return header ? record[header] ?? "" : "";
}

function buildCsvPrompt(prompt: string, instructions: string): string {
  const parts = [prompt.trim(), instructions.trim()].filter(Boolean);
  return parts.join("\n\n");
}

export function getComparableAssetCount(assets: AssetRequest[]): number {
  return assets.filter(hasComparablePrompt).length;
}

export function getImportIssueMessage(assets: AssetRequest[]): string {
  if (assets.length === 0) return "CSV has no asset rows. Upload a file with filename and prompt rows.";
  if (getComparableAssetCount(assets) > 0) return "";
  const reasons = [...new Set(assets.map((asset) => asset.statusReason).filter(Boolean))];
  const headerReason = reasons.find((reason) => reason?.includes("Could not find"));
  if (headerReason) return headerReason;
  return "No comparable CSV prompt rows. Open CSV details to see row-level filename and prompt issues.";
}

function formatDuration(durationMs: number): string {
  const seconds = Math.max(1, Math.round(durationMs / 1000));
  if (seconds < 60) return `${seconds}s`;
  return `${Math.max(1, Math.round(seconds / 60))} min`;
}

function shortPromptTitle(prompt: string): string {
  const trimmed = prompt.trim();
  if (!trimmed) return "Selected prompt";
  return trimmed.length > 48 ? `${trimmed.slice(0, 45)}...` : trimmed;
}

function slugPromptForFilename(prompt: string): string {
  return prompt
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, "_")
    .replace(/^_+|_+$/gu, "")
    .slice(0, 48)
    .replace(/_+$/gu, "");
}

function sanitizeAssetFilename(value: string): string {
  return value.replace(/[<>:"/\\|?*\u0000-\u001F]/gu, "_").replace(/\s+/gu, "_").replace(/^_+|_+$/gu, "") || "single_prompt";
}

function ensurePngFilename(value: string): string {
  return /\.[A-Za-z0-9]+$/u.test(value) ? value.replace(/\.[A-Za-z0-9]+$/u, ".png") : `${value}.png`;
}

function isApiProviderId(providerId: string): providerId is ApiProviderId {
  return providerId === "gemini" || providerId === "chatgpt" || providerId === "grok" || providerId === "leonardo" || providerId === "stability";
}

function startBrowserDownload(downloadUrl: string, filename: string): void {
  if (typeof document === "undefined") return;
  const anchor = document.createElement("a");
  anchor.href = downloadUrl;
  anchor.download = filename;
  anchor.rel = "noopener";
  anchor.style.display = "none";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
}

function mergeCandidates(current: GeneratedCandidate[], incoming: GeneratedCandidate[]): GeneratedCandidate[] {
  const byId = new Map(current.map((candidate) => [candidate.candidateId, candidate]));
  for (const candidate of incoming) byId.set(candidate.candidateId, candidate);
  return [...byId.values()];
}

function markGeneratedCandidatesReviewed(current: GeneratedCandidate[], candidateIds: Set<string>, status: "approved" | "rejected"): GeneratedCandidate[] {
  if (candidateIds.size === 0) return current;
  return current.map((candidate) => candidateIds.has(candidate.candidateId) ? { ...candidate, status } : candidate);
}

function candidateToReviewAsset(candidate: GeneratedCandidate): AssetRequest {
  return {
    assetRequestId: candidate.sourceAssetId ?? candidate.assetRequestId,
    candidateId: candidate.candidateId,
    runId: candidate.runId,
    sourceType: candidate.sourceType,
    rootCandidateId: candidate.rootCandidateId,
    version: candidate.version,
    parentCandidateId: candidate.parentCandidateId,
    actionType: candidate.actionType,
    originalPrompt: candidate.originalPrompt,
    userEditRequest: candidate.userEditRequest,
    editRequest: candidate.editRequest,
    synthesizedEditPrompt: candidate.synthesizedEditPrompt,
    preserveComposition: candidate.preserveComposition,
    preserveStyle: candidate.preserveStyle,
    preserveLayout: candidate.preserveLayout,
    preserveSubject: candidate.preserveSubject,
    sourceImageUrl: candidate.sourceImageUrl,
    refinementMode: candidate.refinementMode,
    providerId: candidate.providerId,
    model: candidate.model,
    filename: candidate.sourceFilename ?? candidate.filename,
    prompt: candidate.prompt,
    category: candidate.category,
    section: candidate.section,
    status: candidate.status === "approved" || candidate.status === "exported" ? "approved" : candidate.status === "rejected" ? "rejected" : "generated",
    imageUrl: candidate.imageUrl,
    filePath: candidate.filePath
  };
}

function assetToExportCandidate(asset: AssetRequest): GeneratedCandidate {
  return {
    assetRequestId: asset.assetRequestId,
    candidateId: asset.candidateId ?? asset.assetRequestId,
    runId: asset.runId,
    sourceType: asset.sourceType,
    sourceAssetId: asset.assetRequestId,
    sourceFilename: asset.filename,
    rootCandidateId: asset.rootCandidateId,
    version: asset.version,
    parentCandidateId: asset.parentCandidateId,
    actionType: asset.actionType,
    originalPrompt: asset.originalPrompt,
    userEditRequest: asset.userEditRequest,
    editRequest: asset.editRequest,
    synthesizedEditPrompt: asset.synthesizedEditPrompt,
    preserveComposition: asset.preserveComposition,
    preserveStyle: asset.preserveStyle,
    preserveLayout: asset.preserveLayout,
    preserveSubject: asset.preserveSubject,
    sourceImageUrl: asset.sourceImageUrl,
    refinementMode: asset.refinementMode,
    providerId: toApiProviderId(asset.providerId),
    model: asset.model ?? "unknown",
    filename: asset.filename,
    prompt: asset.prompt,
    category: asset.category,
    section: asset.section,
    status: asset.status === "approved" ? "approved" : asset.status === "rejected" ? "rejected" : "generated",
    imageUrl: asset.imageUrl ?? "",
    filePath: asset.filePath ?? "",
    durationMs: 0,
    generatedAt: new Date(0).toISOString()
  };
}

function toApiProviderId(providerId: string | undefined): ApiProviderId {
  return providerId === "chatgpt" || providerId === "grok" || providerId === "gemini" || providerId === "leonardo" || providerId === "stability" ? providerId : "gemini";
}

function isActiveBatchJob(job: BatchJob | undefined): boolean {
  return Boolean(job && (job.status === "queued" || job.status === "running" || job.status === "paused" || job.status === "interrupted"));
}

function toBatchJobFromDetail(detail: GenerationRunDetail): BatchJob {
  return {
    jobId: detail.run.runId,
    providerId: detail.run.providerId,
    model: detail.run.model,
    status: detail.run.status,
    items: detail.candidates.map((candidate) => ({
      assetRequestId: candidate.sourceAssetId ?? candidate.assetRequestId,
      filename: candidate.filename,
      prompt: candidate.prompt,
      category: candidate.category,
      section: candidate.section,
      status: candidate.status === "generated" || candidate.status === "approved" || candidate.status === "rejected" || candidate.status === "exported"
        ? "success"
        : candidate.status === "generating"
          ? "generating"
          : candidate.status === "failed"
            ? "failed"
            : candidate.status === "cancelled"
              ? "cancelled"
              : "queued",
      imageUrl: candidate.imageUrl || undefined,
      filePath: candidate.filePath || undefined,
      error: candidate.error
    })),
    candidates: detail.candidates.filter((candidate) => Boolean(candidate.imageUrl || candidate.filePath)),
    outputDir: detail.run.outputDir,
    startedAt: detail.run.startedAt ?? detail.run.createdAt,
    completedAt: detail.run.finishedAt,
    error: detail.run.lastError
  };
}

function formatRunDuration(start: string, finish?: string): string {
  const startMs = Date.parse(start);
  const finishMs = finish ? Date.parse(finish) : Date.now();
  if (!Number.isFinite(startMs) || !Number.isFinite(finishMs)) return "unknown duration";
  const seconds = Math.max(0, Math.round((finishMs - startMs) / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ${seconds % 60}s`;
}

type StudioAppProps = {
  initialStage?: Stage;
  initialInputMode?: InputMode;
  initialImported?: boolean;
  initialSelectedProviderIds?: string[];
  initialWinnerId?: string | null;
  initialCsvDetailsOpen?: boolean;
  initialGenerationStarted?: boolean;
  initialCompareRun?: CompareRun;
  assets?: AssetRequest[];
  providers?: ProviderRecord[];
};

export function StudioApp({
  initialStage = "import",
  initialInputMode = "csv",
  initialImported = false,
  initialSelectedProviderIds = ["gemini", "chatgpt"],
  initialWinnerId = null,
  initialCsvDetailsOpen = false,
  initialGenerationStarted = false,
  initialCompareRun,
  assets = demoAssets,
  providers = demoProviders
}: StudioAppProps) {
  const [stage, setStage] = React.useState<Stage>(initialStage);
  const [inputMode, setInputMode] = React.useState<InputMode>(initialInputMode);
  const [currentAssets, setCurrentAssets] = React.useState(assets);
  const [imported, setImported] = React.useState(initialImported);
  const [csvDetailsOpen, setCsvDetailsOpen] = React.useState(initialCsvDetailsOpen);
  const [selectedProviderIds, setSelectedProviderIds] = React.useState(initialSelectedProviderIds);
  const [winnerId, setWinnerId] = React.useState<string | null>(initialWinnerId);
  const [comparisonRuns, setComparisonRuns] = React.useState<CompareRun[]>(initialCompareRun ? [initialCompareRun] : []);
  const [activeCompareRunId, setActiveCompareRunId] = React.useState<string | undefined>(initialCompareRun?.id);
  const [generationStarted, setGenerationStarted] = React.useState(initialGenerationStarted);
  const [batchJob, setBatchJob] = React.useState<BatchJob | undefined>();
  const [generatedCandidates, setGeneratedCandidates] = React.useState<GeneratedCandidate[]>([]);
  const [historyRuns, setHistoryRuns] = React.useState<GenerationRun[]>([]);
  const [historySummaries, setHistorySummaries] = React.useState<RunHistorySummary[]>([]);
  const [compareDownloadEvents, setCompareDownloadEvents] = React.useState<CompareDownloadHistoryEvent[]>([]);
  const [selectedRunId, setSelectedRunId] = React.useState<string | undefined>();
  const [historyDetail, setHistoryDetail] = React.useState<GenerationRunDetail | undefined>();
  const [generationError, setGenerationError] = React.useState("");
  const [exportResult, setExportResult] = React.useState<ExportResponse | undefined>();
  const [exportError, setExportError] = React.useState("");
  const [exportFolderName, setExportFolderName] = React.useState("");
  const [includeUnreviewedExport, setIncludeUnreviewedExport] = React.useState(false);
  const [exporting, setExporting] = React.useState(false);
  const [canvaStatus, setCanvaStatus] = React.useState<CanvaConnectionStatus | undefined>();
  const [canvaExporting, setCanvaExporting] = React.useState(false);
  const [canvaExportResult, setCanvaExportResult] = React.useState<CanvaExportResponse | undefined>();
  const [canvaError, setCanvaError] = React.useState("");
  const [importError, setImportError] = React.useState("");
  const [compareStartError, setCompareStartError] = React.useState("");
  const [compareDownloadError, setCompareDownloadError] = React.useState("");
  const [compareDownloadMessage, setCompareDownloadMessage] = React.useState("");
  const [reviewActionError, setReviewActionError] = React.useState("");
  const [reviewActionMessage, setReviewActionMessage] = React.useState("");
  const [singlePromptText, setSinglePromptText] = React.useState("");
  const [singlePromptName, setSinglePromptName] = React.useState("");
  const [singlePromptCategory, setSinglePromptCategory] = React.useState("");
  const [imageEditSubmitting, setImageEditSubmitting] = React.useState(false);
  const [imageEditError, setImageEditError] = React.useState("");
  const [paletteOpen, setPaletteOpen] = React.useState(false);
  const [selectedAssetId, setSelectedAssetId] = React.useState(assets[0]?.assetRequestId ?? "");
  const [selectedCsvPromptAssetId, setSelectedCsvPromptAssetId] = React.useState(selectDefaultTestPrompt(assets)?.assetRequestId ?? "");
  const [providerStatuses, setProviderStatuses] = React.useState<ProviderStatus[]>([]);
  const [sourceName, setSourceName] = React.useState<string | undefined>();
  const compareAbortRef = React.useRef<AbortController | null>(null);
  const [reviewState, setReviewState] = React.useState<Record<string, AssetStatus>>({
    a1: "approved",
    a2: "generated",
    a3: "generated",
    a4: "rejected"
  });

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
      if (event.key === "Escape") {
        setPaletteOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  React.useEffect(() => () => compareAbortRef.current?.abort(), []);

  const refreshCanvaStatus = React.useCallback(async () => {
    return fetch("/api/canva/status")
      .then(async (response) => {
        if (!response.ok) return undefined;
        const status = await response.json() as CanvaConnectionStatus;
        setCanvaStatus(status);
        return status;
      })
      .catch(() => undefined);
  }, []);

  React.useEffect(() => {
    if (stage !== "export") return;
    void refreshCanvaStatus();
  }, [stage, refreshCanvaStatus]);

  React.useEffect(() => {
    const refreshOnFocus = () => {
      if (stage === "export") void refreshCanvaStatus();
    };
    window.addEventListener("focus", refreshOnFocus);
    return () => window.removeEventListener("focus", refreshOnFocus);
  }, [stage, refreshCanvaStatus]);

  React.useEffect(() => {
    const handleCanvaConnection = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.data?.type !== "bulkimg:canva-connection") return;
      if (!event.data.success) setCanvaError(String(event.data.message || "Could not connect Canva."));
      else setCanvaError("");
      void refreshCanvaStatus();
    };
    window.addEventListener("message", handleCanvaConnection);
    return () => window.removeEventListener("message", handleCanvaConnection);
  }, [refreshCanvaStatus]);

  const refreshProviderStatuses = React.useCallback(async (force = false) => {
    const url = force ? "/api/providers/status?refresh=1" : "/api/providers/status";
    return fetch(url)
      .then((response) => response.ok ? response.json() as Promise<ProviderStatus[]> : [])
      .then((statuses) => {
        setProviderStatuses(statuses);
      })
      .catch(() => undefined);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    void fetch("/api/providers/status")
      .then((response) => response.ok ? response.json() as Promise<ProviderStatus[]> : [])
      .then((statuses) => {
        if (!cancelled) setProviderStatuses(statuses);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const summary = getBatchSummary(currentAssets);
  const readyAssets = currentAssets.filter((asset) => asset.status !== "blocked");
  const providerStatusById = new Map(providerStatuses.map((status) => [status.providerId, status]));
  const effectiveProviders = providers.map((provider) => {
    const status = providerStatusById.get(provider.providerId as ApiProviderId);
    if (!status) return provider;
    return {
      ...provider,
      modelIds: [status.model],
      credentialStatus: status.configured ? "valid" as const : "missing" as const,
      capabilityStatus: status.ready ? "ready" as const : "unknown" as const,
      readinessStatus: status.status,
      readinessMessage: status.message,
      lastCheckedAt: status.lastCheckedAt
    };
  });
  const enabledProviders = effectiveProviders.filter((provider) => provider.enabled);
  const generationReadyProviders = enabledProviders.filter(canGenerateWithProvider);
  const selectedProviders = selectedProviderIds.filter((id) => generationReadyProviders.some((provider) => provider.providerId === id));
  const compareRun = comparisonRuns.find((run) => run.id === activeCompareRunId);
  const activeCompareProviderIds = compareRun?.selectedProviderIds ?? selectedProviders;
  const selectedProviderRecords = generationReadyProviders.filter((provider) => activeCompareProviderIds.includes(provider.providerId));
  const selectedCsvPromptAsset = currentAssets.find((asset) => asset.assetRequestId === selectedCsvPromptAssetId);
  const selectedPromptAsset = compareRun
    ? currentAssets.find((asset) => asset.assetRequestId === compareRun.assetId)
    : selectedCsvPromptAsset ?? selectDefaultTestPrompt(currentAssets);
  const selectedPrompt = compareRun?.prompt ?? selectedPromptAsset?.prompt ?? "";
  const selectedPromptFilename = compareRun?.filename ?? selectedPromptAsset?.filename ?? "Selected prompt";
  const comparisonCards = buildComparisonCards(selectedPrompt, effectiveProviders, activeCompareProviderIds);
  const activeWinnerProviderId = compareRun?.selectedWinnerProviderId ?? winnerId;
  const winner = effectiveProviders.find((provider) => provider.providerId === activeWinnerProviderId);
  const latestCandidateByAssetId = new Map<string, GeneratedCandidate>();
  for (const candidate of generatedCandidates) latestCandidateByAssetId.set(candidate.assetRequestId, candidate);
  const persistedReviewAssets = generatedCandidates
    .filter((candidate) => Boolean(candidate.imageUrl || candidate.filePath))
    .map(candidateToReviewAsset);
  const reviewAssets = persistedReviewAssets.length > 0
    ? persistedReviewAssets
    : readyAssets.map((asset) => {
      const candidate = latestCandidateByAssetId.get(asset.assetRequestId);
      return {
        ...asset,
        candidateId: candidate?.candidateId ?? asset.candidateId,
        runId: candidate?.runId ?? asset.runId,
        sourceType: candidate?.sourceType ?? asset.sourceType,
        rootCandidateId: candidate?.rootCandidateId ?? asset.rootCandidateId,
        version: candidate?.version ?? asset.version,
        parentCandidateId: candidate?.parentCandidateId ?? asset.parentCandidateId,
        actionType: candidate?.actionType ?? asset.actionType,
        originalPrompt: candidate?.originalPrompt ?? asset.originalPrompt,
        userEditRequest: candidate?.userEditRequest ?? asset.userEditRequest,
        editRequest: candidate?.editRequest ?? asset.editRequest,
        synthesizedEditPrompt: candidate?.synthesizedEditPrompt ?? asset.synthesizedEditPrompt,
        preserveComposition: candidate?.preserveComposition ?? asset.preserveComposition,
        preserveStyle: candidate?.preserveStyle ?? asset.preserveStyle,
        preserveLayout: candidate?.preserveLayout ?? asset.preserveLayout,
        preserveSubject: candidate?.preserveSubject ?? asset.preserveSubject,
        sourceImageUrl: candidate?.sourceImageUrl ?? asset.sourceImageUrl,
        refinementMode: candidate?.refinementMode ?? asset.refinementMode,
        imageUrl: candidate?.imageUrl ?? asset.imageUrl,
        filePath: candidate?.filePath ?? asset.filePath,
        status: reviewState[asset.assetRequestId] ?? (candidate ? "generated" as const : asset.status)
      };
    });
  const approvedAssets = getApprovedExportAssets(reviewAssets);
  const generatedExportAssetCount = countGeneratedAssetGroups(reviewAssets);
  const totalExportAssetCount = Math.max(readyAssets.length, generatedExportAssetCount);
  const exportableAssetCount = includeUnreviewedExport
    ? reviewAssets.filter((asset) => asset.status !== "rejected" && hasGeneratedImage(asset)).length
    : approvedAssets.length;

  React.useEffect(() => {
    if (providerStatuses.length === 0) return;
    const readyIds = generationReadyProviders.map((provider) => provider.providerId);
    setSelectedProviderIds((current) => {
      const stillReady = current.filter((id) => readyIds.includes(id));
      return stillReady.length > 0 ? stillReady : readyIds.slice(0, 2);
    });
  }, [providerStatuses]);

  React.useEffect(() => {
    if (!imported) return;
    setSelectedCsvPromptAssetId((current) => {
      if (currentAssets.some((asset) => asset.assetRequestId === current)) return current;
      return selectDefaultTestPrompt(currentAssets)?.assetRequestId ?? "";
    });
  }, [currentAssets, imported]);

  const importCsvFile = async (file: File) => {
    if (!isCsvFileCandidate(file)) return;
    const parsedAssets = parseCsvTextToAssetRequests(await file.text());
    setCurrentAssets(parsedAssets);
    setImported(true);
    setSourceName(file.name);
    setImportError(getImportIssueMessage(parsedAssets));
    setCsvDetailsOpen(false);
    setSelectedAssetId(parsedAssets[0]?.assetRequestId ?? "");
    setSelectedCsvPromptAssetId(selectDefaultTestPrompt(parsedAssets)?.assetRequestId ?? "");
    setComparisonRuns((current) => current.filter((run) => run.sourceType === "single_prompt"));
    setActiveCompareRunId((current) => current && comparisonRuns.find((run) => run.id === current && run.sourceType === "single_prompt") ? current : undefined);
    setCompareStartError("");
    setWinnerId(null);
    setGenerationStarted(false);
    setBatchJob(undefined);
    setGeneratedCandidates([]);
    setSelectedRunId(undefined);
    setHistoryDetail(undefined);
    setReviewState({});
    setExportResult(undefined);
    setExportError("");
    setInputMode("csv");
  };

  const startNewCsvImport = () => {
    compareAbortRef.current?.abort();
    setImported(false);
    setSourceName(undefined);
    setCsvDetailsOpen(false);
    setSelectedCsvPromptAssetId("");
    setComparisonRuns((current) => current.filter((run) => run.sourceType === "single_prompt"));
    setActiveCompareRunId((current) => current && comparisonRuns.find((run) => run.id === current && run.sourceType === "single_prompt") ? current : undefined);
    setCompareStartError("");
    setWinnerId(null);
    setGenerationStarted(false);
    setBatchJob(undefined);
    setGeneratedCandidates([]);
    setSelectedRunId(undefined);
    setHistoryDetail(undefined);
    setReviewState({});
    setGenerationError("");
    setExportResult(undefined);
    setExportError("");
    setImportError("");
    setCompareDownloadError("");
    setCompareDownloadMessage("");
    setStage("import");
  };

  const toggleProvider = (providerId: string) => {
    setCompareStartError("");
    setSelectedProviderIds((current) => current.includes(providerId)
      ? current.filter((id) => id !== providerId)
      : [...current, providerId]);
  };

  const selectCsvPromptAsset = (assetId: string) => {
    setCompareStartError("");
    setSelectedCsvPromptAssetId(assetId);
  };

  const upsertComparisonRun = (run: CompareRun) => {
    setComparisonRuns((current) => current.some((item) => item.id === run.id)
      ? current.map((item) => item.id === run.id ? run : item)
      : [...current, run]);
    setActiveCompareRunId(run.id);
  };

  const updateComparisonRun = (runId: string, update: (run: CompareRun) => CompareRun) => {
    setComparisonRuns((current) => current.map((run) => run.id === runId ? update(run) : run));
  };

  const startComparisonForAsset = (asset: AssetRequest | undefined, providerIds = selectedProviders, sourceType: CompareSourceType = "csv"): CompareRun | undefined => {
    if (!asset) return undefined;
    if (sourceType === "csv") setSelectedCsvPromptAssetId(asset.assetRequestId);
    const run = createCompareRun(providerIds, Date.now(), asset, sourceType);
    upsertComparisonRun(run);
    setStage("compare");
    void runLiveProviderComparison(run, run.prompt);
    return run;
  };

  const startSinglePromptComparison = () => {
    setCompareStartError("");
    setCompareDownloadError("");
    setCompareDownloadMessage("");
    const providerIds = selectedProviders.filter((providerId) =>
      generationReadyProviders.some((provider) => provider.providerId === providerId)
    );
    if (!singlePromptText.trim()) {
      setCompareStartError("Enter a prompt to compare generators.");
      return;
    }
    if (!canCompareGenerators(providerIds)) {
      setCompareStartError("Select at least two available generators.");
      return;
    }
    const now = Date.now();
    const asset = createSinglePromptAsset(singlePromptText, now, singlePromptName, singlePromptCategory);
    setWinnerId(null);
    startComparisonForAsset(asset, providerIds, "single_prompt");
  };

  const submitUploadedImageEdit = async (request: UploadedImageEditRequest) => {
    setImageEditError("");
    setImageEditSubmitting(true);
    try {
      const response = await fetch("/api/image-edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request)
      });
      const payload = await response.json() as GenerationRunDetail & { job?: BatchJob; error?: string };
      if (!response.ok || !payload.run || !payload.candidates) {
        throw new Error(payload.error ?? "Could not edit the uploaded image.");
      }
      if (payload.job) setBatchJob(payload.job);
      setGeneratedCandidates(payload.candidates);
      setSelectedRunId(payload.run.runId);
      const edited = payload.candidates.find((candidate) => candidate.status === "generated" && candidate.imageUrl);
      setSelectedAssetId(edited?.candidateId ?? payload.candidates[0]?.candidateId ?? "");
      setHistoryDetail(payload);
      setReviewState({});
      setStage("review");
      void refreshHistoryRuns();
    } catch (error) {
      setImageEditError(error instanceof Error ? error.message : "Could not edit the uploaded image.");
    } finally {
      setImageEditSubmitting(false);
    }
  };

  const handleCompareSelectedGenerators = () => {
    setCompareStartError("");
    setCompareDownloadError("");
    setCompareDownloadMessage("");
    const providerIds = selectedProviders.filter((providerId) =>
      generationReadyProviders.some((provider) => provider.providerId === providerId)
    );
    if (!canCompareGenerators(providerIds)) {
      setCompareStartError("Select at least two available generators.");
      return;
    }
    const asset = currentAssets.find((item) => item.assetRequestId === selectedCsvPromptAssetId);
    const validationError = validateSelectedCsvPrompt(asset);
    if (validationError) {
      setCompareStartError(validationError);
      return;
    }
    setWinnerId(null);
    const run = startComparisonForAsset(asset, providerIds);
    if (!run) setCompareStartError("Provider comparison could not start. Check provider status.");
  };

  const compareAnotherPrompt = () => {
    const providerIds = compareRun?.selectedProviderIds ?? selectedProviders;
    if (!canCompareGenerators(providerIds)) {
      setCompareStartError("Select at least two available generators.");
      return;
    }
    if (compareRun?.sourceType === "single_prompt") {
      setInputMode("single_prompt");
      setSinglePromptText("");
      setSinglePromptName("");
      setSinglePromptCategory("");
      setCompareStartError("");
      setStage("import");
      return;
    }
    const asset = selectAdjacentCsvPromptAsset(currentAssets, selectedCsvPromptAssetId || compareRun?.assetId, "next");
    if (!asset) {
      setCompareStartError("No CSV prompt selected.");
      return;
    }
    setSelectedCsvPromptAssetId(asset.assetRequestId);
    setCompareStartError("");
    setCompareDownloadError("");
    setCompareDownloadMessage("");
  };

  const selectAdjacentCsvPrompt = (direction: "next" | "previous") => {
    const asset = selectAdjacentCsvPromptAsset(currentAssets, selectedCsvPromptAssetId || compareRun?.assetId, direction);
    if (!asset) {
      setCompareStartError("No CSV prompt selected.");
      return;
    }
    setCompareStartError("");
    setSelectedCsvPromptAssetId(asset.assetRequestId);
  };

  const cancelProviderComparison = () => {
    compareAbortRef.current?.abort();
    if (compareRun) updateComparisonRun(compareRun.id, (current) => cancelCompareRun(current));
  };

  const retryProviderJob = (providerId: string) => {
    const currentRun = compareRun;
    if (!currentRun) return;
    const updatedRun = withCompareJobs(
      {
        ...currentRun,
        status: "running" as const,
        completedAt: undefined
      },
      currentRun.jobs.map((job) => job.providerId === providerId
        ? { providerId, resultId: createCompareResultId(currentRun.id, providerId, Date.now()), status: "queued" as const }
        : job)
    );
    upsertComparisonRun(updatedRun);
    void runLiveProviderComparison(updatedRun, updatedRun.prompt, [providerId]);
  };

  const chooseProviderForActiveRun = (providerId: string) => {
    setWinnerId(providerId);
    if (compareRun) updateComparisonRun(compareRun.id, (current) => setCompareRunWinner(current, providerId));
    if (compareRun?.sourceType === "single_prompt" && compareRun.reviewRunId && isApiProviderId(providerId)) {
      void fetch(`/api/history/runs/${encodeURIComponent(compareRun.reviewRunId)}/winner`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ providerId })
      }).then(() => refreshHistoryRuns()).catch(() => undefined);
    }
  };

  const downloadCompareResult = async (run: CompareRun, job: CompareJob, provider: ProviderRecord) => {
    setCompareDownloadError("");
    setCompareDownloadMessage("");
    if (job.status !== "success" || !job.imageUrl) {
      setCompareDownloadError("This compare result has no downloadable image.");
      return;
    }
    if (!isApiProviderId(job.providerId)) {
      setCompareDownloadError("Could not prepare this image for download.");
      return;
    }
    const resultId = job.resultId ?? createCompareResultId(run.id, job.providerId);
    try {
      const response = await fetch(`/api/compare/results/${encodeURIComponent(resultId)}/persist`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          compareRunId: run.id,
          sourceType: run.sourceType,
          assetId: run.assetId,
          filename: run.filename,
          csvRowNumber: run.csvRowNumber,
          prompt: run.prompt,
          providerId: job.providerId,
          model: provider.modelIds[0] ?? job.providerId,
          imageUrl: job.imageUrl
        })
      });
      const payload = await response.json() as CompareResultPersistResponse | { error?: string };
      if (!response.ok || !("downloadUrl" in payload)) {
        throw new Error("error" in payload && payload.error ? payload.error : "Could not prepare this image for download.");
      }
      updateComparisonRun(run.id, (current) => withCompareJobs(current, current.jobs.map((item) => item.providerId === job.providerId
        ? {
            ...item,
            resultId: payload.resultId,
            candidateId: payload.candidateId,
            persistedImageUrl: payload.imageUrl,
            filePath: payload.filePath,
            downloadUrl: payload.downloadUrl,
            downloadedFilename: payload.downloadedFilename
          }
        : item)));
      startBrowserDownload(payload.downloadUrl, payload.downloadedFilename);
      setCompareDownloadMessage(`Downloaded ${payload.downloadedFilename}. You can continue comparing.`);
    } catch (error) {
      setCompareDownloadError(error instanceof Error ? error.message : "Download failed. Please try again.");
    }
  };

  const sendCompareResultToReview = (run: CompareRun, job?: CompareJob) => {
    setReviewActionError("");
    setReviewActionMessage("");
    if (run.sourceType !== "single_prompt" || !run.reviewRunId) {
      setReviewActionError("Send to Review is available after a single prompt result is generated.");
      return;
    }
    if (job?.candidateId) setSelectedAssetId(job.candidateId);
    void openRunInReview(run.reviewRunId);
  };

  const regenerateCompareVariant = async (run: CompareRun, job: CompareJob) => {
    setReviewActionError("");
    setReviewActionMessage("");
    if (run.sourceType !== "single_prompt" || !job.candidateId) {
      setReviewActionError("Regenerate variant is available after this single prompt result is saved for Review.");
      return;
    }
    try {
      const response = await fetch(`/api/review/${encodeURIComponent(job.candidateId)}/regenerate`, { method: "POST" });
      const payload = await response.json() as { job?: BatchJob; candidates?: GeneratedCandidate[]; error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not regenerate this image.");
      if (payload.job) applyBatchJob(payload.job);
      if (payload.candidates) {
        setGeneratedCandidates(payload.candidates);
        const newest = payload.candidates
          .filter((candidate) => candidate.providerId === job.providerId)
          .sort((left, right) => (right.version ?? 1) - (left.version ?? 1))[0];
        setSelectedAssetId(newest?.candidateId ?? job.candidateId);
      }
      void refreshHistoryRuns();
      setCompareDownloadMessage("Variant queued for Review. You can continue comparing.");
    } catch (error) {
      setReviewActionError(error instanceof Error ? error.message : "Could not regenerate this image.");
    }
  };

  const refineCompareResult = async (run: CompareRun, job: CompareJob, request: ReviewRefineRequest) => {
    setCompareDownloadError("");
    setCompareDownloadMessage("");
    if (job.status !== "success" || !job.candidateId || !job.imageUrl) {
      setCompareDownloadError("No selected image available.");
      return;
    }
    try {
      const response = await fetch(`/api/candidates/${encodeURIComponent(job.candidateId)}/refine`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...request,
          providerId: isApiProviderId(job.providerId) ? job.providerId : undefined,
          originalPrompt: request.originalPrompt ?? run.prompt
        })
      });
      const payload = await response.json() as GenerationRunDetail & { job?: BatchJob; error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not refine this image.");
      if (payload.job) applyBatchJob(payload.job);
      setGeneratedCandidates(payload.candidates);
      const newest = payload.candidates
        .filter((candidate) => candidate.parentCandidateId === job.candidateId)
        .sort((left, right) => (right.version ?? 1) - (left.version ?? 1))[0];
      if (newest) {
        updateComparisonRun(run.id, (current) => ({
          ...current,
          variantJobs: [
            ...(current.variantJobs ?? []),
            {
              providerId: newest.providerId,
              runId: newest.runId,
              candidateId: newest.candidateId,
              parentCandidateId: newest.parentCandidateId,
              version: newest.version,
              actionType: "refine",
              status: newest.status === "failed" ? "failed" : "success",
              imageUrl: newest.imageUrl,
              filePath: newest.filePath,
              completedAt: Date.now(),
              resultId: newest.candidateId
            }
          ]
        }));
        setSelectedAssetId(newest.candidateId);
      }
      void refreshHistoryRuns();
      setCompareDownloadMessage("New refined preview created");
    } catch (error) {
      setCompareDownloadError(error instanceof Error ? error.message : "Could not refine this image.");
    }
  };

  const downloadCandidate = (candidateId: string, filename = "refined-preview.png") => {
    startBrowserDownload(`/api/download/candidates/${encodeURIComponent(candidateId)}`, filename);
  };

  const selectComparisonRun = (runId: string) => {
    setActiveCompareRunId(runId);
    const selectedRun = comparisonRuns.find((run) => run.id === runId);
    if (selectedRun?.selectedWinnerProviderId) setWinnerId(selectedRun.selectedWinnerProviderId);
    if (selectedRun?.sourceType === "csv") setSelectedCsvPromptAssetId(selectedRun.assetId);
  };

  React.useEffect(() => {
    void refreshCurrentBatch();
    void refreshHistoryRuns();
  }, []);

  React.useEffect(() => {
    const activeJob = batchJob;
    if (!activeJob || !isActiveBatchJob(activeJob)) return;
    const timer = window.setInterval(() => {
      void refreshBatchJob(activeJob.jobId);
      void refreshHistoryRuns();
    }, 1000);
    return () => window.clearInterval(timer);
  }, [batchJob?.jobId, batchJob?.status]);

  const runLiveProviderComparison = async (run: CompareRun, prompt: string, providerIds = run.selectedProviderIds) => {
    const controller = new AbortController();
    compareAbortRef.current?.abort();
    compareAbortRef.current = controller;

    updateComparisonRun(run.id, (current) => withCompareJobs({
      ...current,
      status: "running"
    }, current.jobs.map((job) => providerIds.includes(job.providerId)
      ? {
          ...job,
          resultId: job.resultId ?? createCompareResultId(current.id, job.providerId),
          status: "generating",
          startedAt: Date.now(),
          completedAt: undefined,
          error: undefined,
          imageUrl: undefined,
          candidateId: undefined,
          persistedImageUrl: undefined,
          filePath: undefined,
          downloadUrl: undefined,
          downloadedFilename: undefined
        }
      : job)));

    try {
      const response = await fetch("/api/compare/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerIds: providerIds.filter(isApiProviderId),
          prompt,
          sourceType: run.sourceType,
          compareRunId: run.id,
          assetId: run.assetId,
          filename: run.filename,
          displayName: run.displayName,
          category: run.category,
          csvRowNumber: run.csvRowNumber
        }),
        signal: controller.signal
      });
      const payload = await response.json() as ProviderGenerationResponse | { error?: string };
      if (!response.ok || !("results" in payload)) {
        throw new Error("error" in payload ? payload.error : "Provider generation failed.");
      }

      updateComparisonRun(run.id, (current) => {
        if (current.status === "cancelled") return current;
        const updatedJobs = current.jobs.map((job) => {
          const result = payload.results.find((item) => item.providerId === job.providerId);
          if (!result) return job;
          return {
            ...job,
            resultId: job.resultId ?? createCompareResultId(current.id, job.providerId),
            runId: result.runId,
            candidateId: result.candidateId,
            status: result.status,
            imageUrl: result.imageUrl,
            filePath: result.filePath,
            error: result.error,
            completedAt: Date.now()
          };
        });
        const complete = updatedJobs.every((job) => job.status === "success" || job.status === "failed" || job.status === "cancelled");
        return withCompareJobs({
          ...current,
          reviewRunId: payload.reviewRunId ?? current.reviewRunId,
          status: complete ? "complete" : "running",
          completedAt: complete ? Date.now() : current.completedAt
        }, updatedJobs);
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      updateComparisonRun(run.id, (current) => withCompareJobs({
        ...current,
        status: "failed"
      }, current.jobs.map((job) => providerIds.includes(job.providerId)
          ? { ...job, status: "failed", error: error instanceof Error ? error.message : "Provider generation failed.", completedAt: Date.now() }
          : job)));
    }
  };

  const refreshBatchJob = async (jobId: string) => {
    const response = await fetch(`/api/batch/status?jobId=${encodeURIComponent(jobId)}`);
    if (!response.ok) return;
    const payload = await response.json() as { job: BatchJob; run?: GenerationRun };
    applyBatchJob(payload.job);
    if (payload.run) setSelectedRunId((current) => current ?? payload.run?.runId);
  };

  const refreshCurrentBatch = async () => {
    try {
      const response = await fetch("/api/batch/current");
      if (!response.ok) return;
      const payload = await response.json() as { job?: BatchJob; run?: GenerationRun };
      if (payload.job) {
        applyBatchJob(payload.job);
        setSelectedRunId(payload.job.jobId);
      }
    } catch {
      // Unit tests and static renders do not have a Vite API origin.
    }
  };

  const refreshHistoryRuns = async () => {
    try {
      const response = await fetch("/api/history");
      if (!response.ok) return;
      const payload = await response.json() as HistoryResponse;
      setHistoryRuns(payload.runs);
      setHistorySummaries(payload.runSummaries ?? []);
      setCompareDownloadEvents(payload.compareDownloads ?? []);
    } catch {
      // Unit tests and static renders do not have a Vite API origin.
    }
  };

  const openRunInReview = async (runId: string) => {
    const response = await fetch(`/api/history/runs/${encodeURIComponent(runId)}`);
    if (!response.ok) return;
    const detail = await response.json() as GenerationRunDetail;
    setHistoryDetail(detail);
    setBatchJob(toBatchJobFromDetail(detail));
    setGeneratedCandidates(detail.candidates);
    setSelectedRunId(runId);
    setSelectedAssetId(detail.candidates.find((candidate) => candidate.imageUrl || candidate.filePath)?.candidateId ?? "");
    setStage("review");
  };

  const openRunForExport = async (runId: string) => {
    const response = await fetch(`/api/history/runs/${encodeURIComponent(runId)}`);
    if (!response.ok) return;
    const detail = await response.json() as GenerationRunDetail;
    setHistoryDetail(detail);
    setBatchJob(toBatchJobFromDetail(detail));
    setGeneratedCandidates(detail.candidates);
    setSelectedRunId(runId);
    setStage("export");
  };

  const renameHistoryRun = async (runId: string, displayName: string) => {
    const response = await fetch(`/api/history/runs/${encodeURIComponent(runId)}/rename`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName })
    });
    if (!response.ok) return;
    const detail = await response.json() as GenerationRunDetail;
    setHistoryDetail((current) => current?.run.runId === runId ? detail : current);
    setHistoryRuns((current) => current.map((run) => run.runId === runId ? detail.run : run));
    void refreshHistoryRuns();
  };

  const deleteHistoryRun = async (runId: string) => {
    const run = historyRuns.find((item) => item.runId === runId);
    const label = run?.displayName ?? run?.sourceName ?? runId;
    const confirmed = window.confirm(`Delete history for "${label}"? Generated run files will be removed, but exported folders stay on disk.`);
    if (!confirmed) return;
    const response = await fetch(`/api/history/runs/${encodeURIComponent(runId)}`, { method: "DELETE" });
    if (!response.ok) return;
    setHistoryRuns((current) => current.filter((item) => item.runId !== runId));
    setHistorySummaries((current) => current.filter((item) => item.runId !== runId));
    setHistoryDetail((current) => current?.run.runId === runId ? undefined : current);
    if (selectedRunId === runId) {
      setSelectedRunId(undefined);
      setGeneratedCandidates([]);
      setBatchJob(undefined);
    }
    void refreshHistoryRuns();
  };

  const clearHistory = async () => {
    const confirmed = window.confirm("Clear all history? Generated run files and compare download history will be removed, but exported folders stay on disk.");
    if (!confirmed) return;
    const response = await fetch("/api/history", { method: "DELETE" });
    if (!response.ok) return;
    setHistoryRuns([]);
    setHistorySummaries([]);
    setCompareDownloadEvents([]);
    setHistoryDetail(undefined);
    setSelectedRunId(undefined);
    setGeneratedCandidates([]);
    setBatchJob(undefined);
    void refreshHistoryRuns();
  };

  const duplicateHistoryRunSettings = async (runId: string) => {
    const response = await fetch(`/api/history/runs/${encodeURIComponent(runId)}`);
    if (!response.ok) return;
    const detail = await response.json() as GenerationRunDetail;
    const providerIds = detail.run.providerIds?.length ? detail.run.providerIds : [detail.run.providerId];
    setSelectedProviderIds(providerIds);
    setWinnerId(detail.run.selectedWinnerProviderId ?? providerIds[0] ?? null);
    setSourceName(detail.run.sourceName);
    const assetsById = new Map<string, AssetRequest>();
    for (const candidate of detail.candidates) {
      const assetId = candidate.sourceAssetId ?? candidate.assetRequestId;
      if (!assetsById.has(assetId)) {
        assetsById.set(assetId, {
          assetRequestId: assetId,
          filename: candidate.sourceFilename ?? candidate.filename,
          prompt: candidate.originalPrompt ?? candidate.prompt,
          category: candidate.category,
          section: candidate.section,
          status: "ready"
        });
      }
    }
    if (assetsById.size > 0) {
      const duplicatedAssets = [...assetsById.values()];
      setCurrentAssets(duplicatedAssets);
      setImported(true);
      setSelectedAssetId(duplicatedAssets[0]?.assetRequestId ?? "");
      setSelectedCsvPromptAssetId(duplicatedAssets[0]?.assetRequestId ?? "");
    }
    setBatchJob(undefined);
    setGeneratedCandidates([]);
    setHistoryDetail(detail);
    setStage("generators");
  };

  const applyBatchJob = (job: BatchJob) => {
    setBatchJob(job);
    setGenerationStarted(job.status === "running" || job.status === "paused" || job.status === "interrupted" || job.status === "queued");
    if (job.candidates.length > 0) {
      setGeneratedCandidates((current) => mergeCandidates(current, job.candidates));
      setCurrentAssets((current) => current.map((asset) => {
        const candidate = job.candidates.find((item) => (item.sourceAssetId ?? item.assetRequestId) === asset.assetRequestId);
        return candidate ? { ...asset, imageUrl: candidate.imageUrl, filePath: candidate.filePath, status: "generated" } : asset;
      }));
      setReviewState((current) => {
        const next = { ...current };
        for (const candidate of job.candidates) {
          const assetId = candidate.sourceAssetId ?? candidate.assetRequestId;
          if (!next[assetId]) next[assetId] = candidate.status === "approved" ? "approved" : candidate.status === "rejected" ? "rejected" : "generated";
        }
        return next;
      });
      setSelectedAssetId((current) => current || job.candidates[0]?.candidateId || job.candidates[0]?.assetRequestId || "");
    }
  };

  const startBatchGeneration = async (assetsToGenerate = readyAssets) => {
    const provider = winner ?? generationReadyProviders[0];
    if (!provider || !isApiProviderId(provider.providerId)) {
      setGenerationError("No ready provider is selected.");
      return;
    }
    setGenerationError("");
    setExportResult(undefined);
    setExportError("");
    setGenerationStarted(true);
    const response = await fetch("/api/batch/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        providerId: provider.providerId,
        sourceName,
        assets: assetsToGenerate.map((asset) => ({
          assetRequestId: asset.assetRequestId,
          filename: asset.filename,
          prompt: asset.prompt,
          category: asset.category,
          section: asset.section
        }))
      })
    });
    const payload = await response.json() as BatchStartResponse | { error?: string };
    if (!response.ok || !("job" in payload)) {
      setGenerationStarted(false);
      setGenerationError("error" in payload && payload.error ? payload.error : "Batch generation failed.");
      return;
    }
    applyBatchJob(payload.job);
    setSelectedRunId(payload.job.jobId);
    void refreshHistoryRuns();
  };

  const updateBatchJobAction = async (action: "pause" | "resume" | "stop") => {
    if (!batchJob) return;
    const response = await fetch(`/api/batch/runs/${encodeURIComponent(batchJob.jobId)}/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" }
    });
    const payload = await response.json() as { job?: BatchJob; candidates?: GeneratedCandidate[]; error?: string };
    if (!response.ok || !payload.job) {
      setGenerationError(payload.error ?? "Batch action failed.");
      return;
    }
    applyBatchJob(payload.job);
    if (payload.candidates) setGeneratedCandidates(payload.candidates);
    void refreshHistoryRuns();
  };

  const regenerateAsset = (assetId: string) => {
    const asset = reviewAssets.find((item) => item.candidateId === assetId || item.assetRequestId === assetId)
      ?? readyAssets.find((item) => item.assetRequestId === assetId);
    setReviewActionError("");
    if (!asset) {
      setReviewActionError("Could not regenerate this image.");
      return;
    }
    if (asset.candidateId) {
      void fetch(`/api/review/${encodeURIComponent(asset.candidateId)}/regenerate`, { method: "POST" })
        .then(async (response) => {
          const payload = await response.json() as { job?: BatchJob; candidates?: GeneratedCandidate[]; error?: string };
          if (!response.ok) throw new Error(payload.error ?? "Could not regenerate this image.");
          return payload;
        })
        .then((payload) => {
          if (payload.job) applyBatchJob(payload.job);
          if (payload.candidates) {
            setGeneratedCandidates(payload.candidates);
            const newest = payload.candidates
              .filter((candidate) => (candidate.sourceAssetId ?? candidate.assetRequestId) === asset.assetRequestId)
              .sort((left, right) => (right.version ?? 1) - (left.version ?? 1))[0];
            setSelectedAssetId(newest?.candidateId ?? asset.candidateId ?? asset.assetRequestId);
          }
          void refreshHistoryRuns();
        })
        .catch((error) => setReviewActionError(error instanceof Error ? error.message : "Could not regenerate this image."));
      return;
    }
    setReviewState((current) => ({ ...current, [asset.assetRequestId]: "generated" }));
    void startBatchGeneration([asset]);
  };

  const refineAsset = async (asset: AssetRequest, request: ReviewRefineRequest) => {
    setReviewActionError("");
    if (!asset.candidateId || !hasGeneratedImage(asset)) {
      setReviewActionError("No selected generated image available for editing.");
      return;
    }
    const response = await fetch(`/api/candidates/${encodeURIComponent(asset.candidateId)}/refine`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...request,
        assetId: asset.assetRequestId,
        providerId: isApiProviderId(asset.providerId ?? "") ? asset.providerId : undefined,
        originalPrompt: request.originalPrompt ?? asset.originalPrompt ?? asset.prompt
      })
    });
    const payload = await response.json() as { job?: BatchJob; candidates?: GeneratedCandidate[]; error?: string };
    if (!response.ok) {
      setReviewActionError(payload.error ?? "Edit generation failed. Please retry.");
      return;
    }
    if (payload.job) applyBatchJob(payload.job);
    if (payload.candidates) {
      setGeneratedCandidates(payload.candidates);
      const newest = payload.candidates
        .filter((candidate) => (candidate.sourceAssetId ?? candidate.assetRequestId) === asset.assetRequestId)
        .sort((left, right) => (right.version ?? 1) - (left.version ?? 1))[0];
      setSelectedAssetId(newest?.candidateId ?? asset.candidateId);
      setReviewActionMessage("New refined preview created");
    }
    void refreshHistoryRuns();
  };

  const persistReviewDecisions = (assetsToReview: AssetRequest[], status: "approved" | "rejected") => {
    const uniqueAssets = [...new Map(assetsToReview.map((asset) => [getReviewAssetId(asset), asset])).values()];
    if (uniqueAssets.length === 0) return;
    const reviewedCandidateIds = new Set(uniqueAssets.map((asset) => asset.candidateId).filter(Boolean) as string[]);
    setReviewActionError("");
    setReviewState((current) => {
      const next = { ...current };
      for (const asset of uniqueAssets) next[asset.assetRequestId] = status;
      return next;
    });
    setGeneratedCandidates((current) => markGeneratedCandidatesReviewed(current, reviewedCandidateIds, status));
    const firstReviewedId = getReviewAssetId(uniqueAssets[0]!);
    setSelectedAssetId(firstReviewedId);
    const persistentAssets = uniqueAssets.filter((asset): asset is AssetRequest & { candidateId: string } => Boolean(asset.candidateId));
    if (persistentAssets.length === 0) return;

    void Promise.all(persistentAssets.map(async (asset) => {
      const response = await fetch(`/api/review/${encodeURIComponent(asset.candidateId)}/${status === "approved" ? "approve" : "reject"}`, { method: "POST" });
      const payload = await response.json() as { job?: BatchJob; candidates?: GeneratedCandidate[]; error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Review action failed.");
      return payload;
    }))
      .then((payloads) => {
        for (const payload of payloads) {
          if (payload.job) applyBatchJob(payload.job);
          if (payload.candidates) {
            const candidates = payload.candidates;
            setGeneratedCandidates((current) => markGeneratedCandidatesReviewed(mergeCandidates(current, candidates), reviewedCandidateIds, status));
          }
        }
        void refreshHistoryRuns();
      })
      .catch((error) => setReviewActionError(error instanceof Error ? error.message : "Review action failed."));
  };

  const persistReviewDecision = (asset: AssetRequest, status: "approved" | "rejected") => {
    persistReviewDecisions([asset], status);
  };

  const retryFailedRun = async (runId: string) => {
    const response = await fetch(`/api/batch/runs/${encodeURIComponent(runId)}/retry-failed`, { method: "POST" });
    if (!response.ok) return;
    const detail = await response.json() as GenerationRunDetail & { job?: BatchJob };
    if (detail.job) applyBatchJob(detail.job);
    setGeneratedCandidates(detail.candidates);
    setSelectedRunId(runId);
    void refreshHistoryRuns();
  };

  const buildExportPayload = () => {
    const runId = selectedRunId ?? batchJob?.jobId;
    const exportCandidates = generatedCandidates.length > 0
      ? generatedCandidates
      : reviewAssets.filter((asset) => hasGeneratedImage(asset)).map(assetToExportCandidate);
    const candidatesWithDecisions = exportCandidates.map((candidate) => ({
      ...candidate,
      decision: candidate.status === "approved" || candidate.status === "exported"
        ? "approved" as const
        : candidate.status === "rejected"
          ? "rejected" as const
          : reviewState[candidate.sourceAssetId ?? candidate.assetRequestId] === "approved"
            ? "approved" as const
            : reviewState[candidate.sourceAssetId ?? candidate.assetRequestId] === "rejected"
              ? "rejected" as const
              : "generated" as const
    }));
    return {
      runId,
      candidates: candidatesWithDecisions,
      folderName: exportFolderName,
      includeOnlyApproved: !includeUnreviewedExport,
      approvedOnly: !includeUnreviewedExport,
      includeUnreviewed: includeUnreviewedExport
    };
  };

  const confirmPartialExport = () => {
    if (generatedExportAssetCount >= totalExportAssetCount) return true;
    return window.confirm(`Only ${generatedExportAssetCount} of ${totalExportAssetCount} assets have generated images. Export approved generated assets only?`);
  };

  const exportApprovedAssets = async () => {
    setExportError("");
    setExportResult(undefined);
    if (!confirmPartialExport()) return;

    setExporting(true);
    try {
      const response = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildExportPayload())
      });
      const payload = await response.json() as ExportResponse | { error?: string };
      if (!response.ok || !("exportId" in payload)) {
        setExportError("error" in payload && payload.error ? payload.error : "Export failed.");
        return;
      }
      setExportResult(payload);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : "Export failed.");
    } finally {
      setExporting(false);
    }
  };

  const connectCanva = () => {
    setCanvaError("");
    try {
      window.open("/api/canva/oauth/authorize", "_blank", "noopener");
    } catch (error) {
      setCanvaError(error instanceof Error ? error.message : "Could not start Canva connection.");
    }
  };

  const disconnectCanva = async () => {
    setCanvaError("");
    const response = await fetch("/api/canva/disconnect", { method: "POST" });
    const payload = await response.json().catch(() => ({})) as CanvaConnectionStatus | { error?: string };
    if (!response.ok || !("connected" in payload)) {
      setCanvaError("error" in payload && payload.error ? payload.error : "Could not disconnect Canva.");
      return;
    }
    setCanvaStatus(payload);
    setCanvaExportResult(undefined);
  };

  const exportApprovedAssetsToCanva = async () => {
    setCanvaError("");
    setCanvaExportResult(undefined);
    if (!confirmPartialExport()) return;
    setCanvaExporting(true);
    try {
      const response = await fetch("/api/canva/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildExportPayload())
      });
      const payload = await response.json() as CanvaExportResponse | { error?: string };
      if (!response.ok || !("assets" in payload)) {
        setCanvaError("error" in payload && payload.error ? payload.error : "Canva export failed.");
        return;
      }
      setCanvaExportResult(payload);
    } catch (error) {
      setCanvaError(error instanceof Error ? error.message : "Canva export failed.");
    } finally {
      setCanvaExporting(false);
    }
  };

  const openExportFolder = async (exportId: string, destinationPath?: string) => {
    setExportError("");
    const response = await fetch(`/api/export/${encodeURIComponent(exportId)}/open-folder`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ destinationPath })
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({})) as { error?: string };
      setExportError(payload.error ?? "Could not open export folder.");
    }
  };

  const commandActions = [
    { label: "Import CSV", stage: "import" as const },
    { label: "Choose generators", stage: "generators" as const },
    { label: "Compare providers", stage: "compare" as const },
    { label: "Start generation", stage: "generate" as const, effect: () => void startBatchGeneration() },
    { label: "Pause generation", stage: "generate" as const, effect: () => void updateBatchJobAction("pause") },
    { label: "Stop generation", stage: "generate" as const, effect: () => void updateBatchJobAction("stop") },
    { label: "Retry failed", stage: "history" as const, effect: () => batchJob ? void retryFailedRun(batchJob.jobId) : undefined },
    { label: "Review images", stage: "review" as const },
    { label: "Export approved", stage: "export" as const },
    { label: "Open history", stage: "history" as const },
    { label: "Open settings", stage: "settings" as const }
  ];

  return (
    <main className="studio-shell">
      <aside className="glass-sidebar" aria-label="Studio navigation">
        <div className="brand-lockup">
          <span>AURORA</span>
          <strong>Asset Studio</strong>
        </div>
        <nav>
          {(["import", "generators", "compare", "generate", "review", "export", "history"] as Stage[]).map((item) => (
            <button className={stage === item ? "nav-item active" : "nav-item"} key={item} onClick={() => setStage(item)}>
              <span>{stageLabels[item]}</span>
            </button>
          ))}
        </nav>
        <button className="palette-hint" onClick={() => setPaletteOpen(true)}>Ctrl K</button>
      </aside>

      <section className="studio-workspace">
        <GlobalProgress
          job={batchJob}
          onPause={() => void updateBatchJobAction("pause")}
          onResume={() => void updateBatchJobAction("resume")}
          onStop={() => void updateBatchJobAction("stop")}
          onHistory={() => setStage("history")}
        />
        {stage === "import" && (
          <ImportStep
            inputMode={inputMode}
            onInputModeChange={setInputMode}
            imported={imported}
            summary={summary}
            assets={currentAssets}
            csvDetailsOpen={csvDetailsOpen}
            importError={importError}
            singlePromptText={singlePromptText}
            singlePromptName={singlePromptName}
            singlePromptCategory={singlePromptCategory}
            imageEditSubmitting={imageEditSubmitting}
            imageEditError={imageEditError}
            providers={enabledProviders}
            selectedProviderIds={selectedProviders}
            compareStartError={compareStartError}
            readyProviderCount={generationReadyProviders.length}
            onlyReadyProvider={generationReadyProviders.length === 1 ? generationReadyProviders[0] : undefined}
            onCsvFile={importCsvFile}
            onSinglePromptTextChange={setSinglePromptText}
            onSinglePromptNameChange={setSinglePromptName}
            onSinglePromptCategoryChange={setSinglePromptCategory}
            onToggleProvider={toggleProvider}
            onCompareSinglePrompt={startSinglePromptComparison}
            onEditUploadedImage={(request) => void submitUploadedImageEdit(request)}
            onContinue={() => setStage("generators")}
            onFixIssues={() => {
              setCsvDetailsOpen(true);
              setStage("import");
            }}
            onToggleDetails={() => setCsvDetailsOpen((open) => !open)}
            onStartNewCsv={startNewCsvImport}
          />
        )}
        {stage === "generators" && (
          <GeneratorStep
            providers={enabledProviders}
            selectedProviderIds={selectedProviders}
            csvAssets={currentAssets}
            selectedCsvPromptAssetId={selectedCsvPromptAssetId}
            onToggleProvider={toggleProvider}
            onSelectCsvPrompt={selectCsvPromptAsset}
            onCompare={handleCompareSelectedGenerators}
            onRefreshProviderStatuses={() => void refreshProviderStatuses(true)}
            compareStartError={compareStartError}
            readyProviderCount={generationReadyProviders.length}
            onlyReadyProvider={generationReadyProviders.length === 1 ? generationReadyProviders[0] : undefined}
          />
        )}
        {stage === "compare" && (
          <CompareStep
            assetName={selectedPromptFilename}
            prompt={selectedPrompt}
            cards={comparisonCards}
            providers={selectedProviderRecords}
            compareRun={compareRun}
            comparisonRuns={comparisonRuns}
            compareStartError={compareStartError}
            compareDownloadError={compareDownloadError}
            compareDownloadMessage={compareDownloadMessage}
            winner={winner}
            csvAssets={currentAssets}
            selectedCsvPromptAssetId={selectedCsvPromptAssetId}
            onChoose={chooseProviderForActiveRun}
            onDownload={downloadCompareResult}
            onCancel={cancelProviderComparison}
            onRetry={retryProviderJob}
            onSendToReview={sendCompareResultToReview}
            onRegenerateVariant={(run, job) => void regenerateCompareVariant(run, job)}
            onRefineVariant={(run, job, request) => void refineCompareResult(run, job, request)}
            onDownloadCandidate={downloadCandidate}
            onStart={handleCompareSelectedGenerators}
            onCompareAnother={compareAnotherPrompt}
            onSelectCsvPrompt={selectCsvPromptAsset}
            onSelectAdjacentCsvPrompt={selectAdjacentCsvPrompt}
            onSelectRun={selectComparisonRun}
            onUseBatch={() => setStage("generate")}
          />
        )}
        {stage === "generate" && (
          <GenerateStep
            assetCount={readyAssets.length}
            providerName={winner?.displayName ?? enabledProviders[0]?.displayName ?? "No provider selected"}
            generationStarted={generationStarted}
            batchJob={batchJob}
            generationError={generationError}
            currentFile={batchJob?.items.find((item) => item.status === "generating")?.filename ?? readyAssets[0]?.filename ?? "Waiting"}
            onStart={() => void startBatchGeneration()}
            onPause={() => void updateBatchJobAction("pause")}
            onResume={() => void updateBatchJobAction("resume")}
            onStop={() => void updateBatchJobAction("stop")}
            onReview={() => setStage("review")}
          />
        )}
        {stage === "review" && (
          <ReviewStep
            assets={reviewAssets}
            selectedAssetId={selectedAssetId}
            onSelect={setSelectedAssetId}
            onDecision={persistReviewDecision}
            onDecisionMany={persistReviewDecisions}
            onRegenerate={regenerateAsset}
            onRefine={(asset, request) => void refineAsset(asset, request)}
            onDownloadCandidate={downloadCandidate}
            actionError={reviewActionError}
            actionMessage={reviewActionMessage}
          />
        )}
        {stage === "export" && (
          <ExportStep
            approvedCount={approvedAssets.length}
            generatedCount={generatedExportAssetCount}
            totalAssetCount={totalExportAssetCount}
            exportableAssetCount={exportableAssetCount}
            includeUnreviewed={includeUnreviewedExport}
            folderName={exportFolderName}
            exporting={exporting}
            exportResult={exportResult}
            exportError={exportError}
            canvaStatus={canvaStatus}
            canvaExporting={canvaExporting}
            canvaExportResult={canvaExportResult}
            canvaError={canvaError}
            onIncludeUnreviewedChange={setIncludeUnreviewedExport}
            onFolderNameChange={setExportFolderName}
            onExport={() => void exportApprovedAssets()}
            onOpenExportFolder={(exportId) => void openExportFolder(exportId)}
            onConnectCanva={() => void connectCanva()}
            onDisconnectCanva={() => void disconnectCanva()}
            onExportToCanva={() => void exportApprovedAssetsToCanva()}
          />
        )}
        {stage === "history" && (
          <HistoryStep
            runs={historyRuns}
            summaries={historySummaries}
            compareDownloads={compareDownloadEvents}
            detail={historyDetail}
            onOpenRun={async (runId) => {
              const response = await fetch(`/api/history/runs/${encodeURIComponent(runId)}`);
              if (!response.ok) return;
              setHistoryDetail(await response.json() as GenerationRunDetail);
            }}
            onOpenReview={(runId) => void openRunInReview(runId)}
            onRetryFailed={(runId) => void retryFailedRun(runId)}
            onRenameRun={(runId, displayName) => void renameHistoryRun(runId, displayName)}
            onDeleteRun={(runId) => void deleteHistoryRun(runId)}
            onClearHistory={() => void clearHistory()}
            onDuplicateSettings={(runId) => void duplicateHistoryRunSettings(runId)}
            onExport={(runId) => {
              void openRunForExport(runId);
            }}
            onOpenExportFolder={(exportId, destinationPath) => void openExportFolder(exportId, destinationPath)}
            onRefineCandidate={(candidate, request) => void refineAsset(candidateToReviewAsset(candidate), request)}
            onDownloadCandidate={downloadCandidate}
          />
        )}
        {stage === "settings" && <SettingsStep providers={enabledProviders} statuses={providerStatuses} onRefresh={() => void refreshProviderStatuses(true)} />}
      </section>

      {paletteOpen ? (
        <div className="palette-backdrop" onClick={() => setPaletteOpen(false)}>
          <section className="command-palette" aria-label="Command palette" onClick={(event) => event.stopPropagation()}>
            <span className="overline">Command palette</span>
            <h2>Go to action</h2>
            {commandActions.map((action) => (
              <button
                key={action.label}
                onClick={() => {
                  action.effect?.();
                  setStage(action.stage);
                  setPaletteOpen(false);
                }}
              >
                {action.label}
              </button>
            ))}
          </section>
        </div>
      ) : null}
    </main>
  );
}

function ImportStep({
  inputMode,
  onInputModeChange,
  imported,
  summary,
  assets,
  csvDetailsOpen,
  importError,
  singlePromptText,
  singlePromptName,
  singlePromptCategory,
  imageEditSubmitting,
  imageEditError,
  providers,
  selectedProviderIds,
  compareStartError,
  readyProviderCount,
  onlyReadyProvider,
  onCsvFile,
  onSinglePromptTextChange,
  onSinglePromptNameChange,
  onSinglePromptCategoryChange,
  onToggleProvider,
  onCompareSinglePrompt,
  onEditUploadedImage,
  onContinue,
  onFixIssues,
  onToggleDetails,
  onStartNewCsv
}: {
  inputMode: InputMode;
  onInputModeChange: (mode: InputMode) => void;
  imported: boolean;
  summary: BatchSummary;
  assets: AssetRequest[];
  csvDetailsOpen: boolean;
  importError: string;
  singlePromptText: string;
  singlePromptName: string;
  singlePromptCategory: string;
  imageEditSubmitting: boolean;
  imageEditError: string;
  providers: ProviderRecord[];
  selectedProviderIds: string[];
  compareStartError: string;
  readyProviderCount: number;
  onlyReadyProvider?: ProviderRecord;
  onCsvFile: (file: File) => void;
  onSinglePromptTextChange: (value: string) => void;
  onSinglePromptNameChange: (value: string) => void;
  onSinglePromptCategoryChange: (value: string) => void;
  onToggleProvider: (providerId: string) => void;
  onCompareSinglePrompt: () => void;
  onEditUploadedImage: (request: UploadedImageEditRequest) => void;
  onContinue: () => void;
  onFixIssues: () => void;
  onToggleDetails: () => void;
  onStartNewCsv: () => void;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = React.useState(false);
  const [fileError, setFileError] = React.useState("");
  const comparableCount = getComparableAssetCount(assets);
  const canContinue = summary.totalAssets > 0 && comparableCount > 0;
  const modeTabs = (
    <div className="input-mode-tabs" role="tablist" aria-label="Input mode">
      <button className={inputMode === "csv" ? "filter-chip active" : "filter-chip"} role="tab" aria-selected={inputMode === "csv"} onClick={() => onInputModeChange("csv")}>CSV Batch</button>
      <button className={inputMode === "single_prompt" ? "filter-chip active" : "filter-chip"} role="tab" aria-selected={inputMode === "single_prompt"} onClick={() => onInputModeChange("single_prompt")}>Single Prompt</button>
      <button className={inputMode === "image_edit" ? "filter-chip active" : "filter-chip"} role="tab" aria-selected={inputMode === "image_edit"} onClick={() => onInputModeChange("image_edit")}>Edit Image</button>
    </div>
  );

  const handleFiles = (files: FileList | null) => {
    const file = Array.from(files ?? []).find(isCsvFileCandidate);
    if (!file) {
      setFileError("Choose a CSV file.");
      return;
    }
    setFileError("");
    onCsvFile(file);
  };

  if (inputMode === "single_prompt") {
    return (
      <section className="focus-screen single-prompt-screen" aria-labelledby="single-prompt-title">
        <div className="screen-copy wide">
          {modeTabs}
          <span className="overline">Single Prompt</span>
          <h1 id="single-prompt-title">Compare one prompt</h1>
        </div>
        <div className="single-prompt-form">
          <label>
            <span>Prompt</span>
            <textarea
              value={singlePromptText}
              onChange={(event) => onSinglePromptTextChange(event.target.value)}
              placeholder="Album cover for Echo Groove, neon yellow text, black background, vinyl record theme"
              aria-label="Single prompt text"
            />
          </label>
          <div className="single-prompt-fields">
            <label>
              <span>Output name</span>
              <input value={singlePromptName} onChange={(event) => onSinglePromptNameChange(event.target.value)} placeholder="echo_groove_cover.png" aria-label="Optional output filename" />
            </label>
            <label>
              <span>Category</span>
              <input value={singlePromptCategory} onChange={(event) => onSinglePromptCategoryChange(event.target.value)} placeholder="album art" aria-label="Optional category or tag" />
            </label>
          </div>
          <ProviderPicker providers={providers} selectedProviderIds={selectedProviderIds} onToggleProvider={onToggleProvider} />
          <button className="primary screen-primary" type="button" onClick={onCompareSinglePrompt}>Compare generators</button>
          {compareStartError ? <p className="file-error" role="alert">{compareStartError}</p> : null}
          {!canCompareGenerators(selectedProviderIds) ? (
            <p className="quiet-note">
              {readyProviderCount === 1 && onlyReadyProvider
                ? `Only ${onlyReadyProvider.displayName} is ready. Add provider keys to compare results.`
                : "Select at least two ready generators before comparison."}
            </p>
          ) : null}
        </div>
      </section>
    );
  }

  if (inputMode === "image_edit") {
    return (
      <ImageEditPanel
        modeTabs={modeTabs}
        providers={providers}
        submitting={imageEditSubmitting}
        error={imageEditError}
        onSubmit={onEditUploadedImage}
      />
    );
  }

  if (!imported) {
    return (
      <section className="focus-screen import-empty" aria-labelledby="drop-title">
        {modeTabs}
        <div
          className={dragActive ? "drop-zone drag-active" : "drop-zone"}
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragEnter={(event) => {
            event.preventDefault();
            setDragActive(true);
          }}
          onDragOver={(event) => {
            event.preventDefault();
            event.dataTransfer.dropEffect = "copy";
            setDragActive(true);
          }}
          onDragLeave={(event) => {
            event.preventDefault();
            setDragActive(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragActive(false);
            handleFiles(event.dataTransfer.files);
          }}
          aria-describedby="csv-format-hint"
        >
          <input
            ref={inputRef}
            className="file-input"
            type="file"
            accept=".csv,text/csv"
            aria-label="Choose CSV file"
            onChange={(event) => {
              handleFiles(event.currentTarget.files);
              event.currentTarget.value = "";
            }}
          />
          <span className="drop-icon">CSV</span>
          <h1 id="drop-title">Drop your CSV here</h1>
          <p>or choose file</p>
          <small id="csv-format-hint">filename + prompt required</small>
          {fileError ? <span className="file-error" role="alert">{fileError}</span> : null}
        </div>
      </section>
    );
  }

  return (
    <section className="focus-screen import-ready" aria-labelledby="batch-ready-title">
      <div className="decision-card">
        {modeTabs}
        <input
          ref={inputRef}
          className="file-input"
          type="file"
          accept=".csv,text/csv"
          aria-label="Upload new CSV file"
          onChange={(event) => {
            handleFiles(event.currentTarget.files);
            event.currentTarget.value = "";
          }}
        />
        <span className="overline">CSV imported</span>
        <h1 id="batch-ready-title">Your batch is ready</h1>
        <p className="count-line">
          {summary.totalAssets} assets found - {summary.readyCount} ready - {summary.blockedCount} need fixing
        </p>
        {importError ? <p className="file-error" role="alert">{importError}</p> : null}
        <div className="decision-actions">
          <button className="primary" onClick={onContinue} disabled={!canContinue}>Continue</button>
          <button className="secondary" onClick={() => inputRef.current?.click()}>Upload new CSV</button>
          <button className="ghost" onClick={onStartNewCsv}>Start over</button>
          {summary.blockedCount > 0 || !canContinue ? <button className="secondary" onClick={onFixIssues}>Fix issues</button> : null}
        </div>
        {!canContinue && summary.totalAssets > 0 ? (
          <p className="quiet-note">Continue is disabled until at least one row has both a filename and exact prompt.</p>
        ) : null}
        <p className="policy-line">Prompt policy: Exact CSV passthrough</p>
        <details className="details-panel" open={csvDetailsOpen}>
          <summary onClick={(event) => {
            event.preventDefault();
            onToggleDetails();
          }}>
            Show CSV details
          </summary>
          <div className="csv-detail-list" aria-label="CSV details">
            {getVisibleCsvRows(assets, csvDetailsOpen).map((asset) => (
              <div className="csv-detail-row" key={asset.assetRequestId}>
                <span>
                  Row {asset.rowNumber ?? "-"} - filename: {asset.filename || "(missing)"} - prompt: {asset.prompt ? shortPromptTitle(asset.prompt) : "(missing)"}
                  {asset.statusReason ? ` - ${asset.statusReason}` : ""}
                </span>
                <StatusPill status={asset.status} />
              </div>
            ))}
          </div>
        </details>
      </div>
    </section>
  );
}

function ImageEditPanel({
  modeTabs,
  providers,
  submitting,
  error,
  onSubmit
}: {
  modeTabs: React.ReactNode;
  providers: ProviderRecord[];
  submitting: boolean;
  error: string;
  onSubmit: (request: UploadedImageEditRequest) => void;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [file, setFile] = React.useState<{ name: string; mimeType: UploadedImageEditRequest["mimeType"]; dataUrl: string }>();
  const [fileError, setFileError] = React.useState("");
  const [editRequest, setEditRequest] = React.useState("");
  const [providerId, setProviderId] = React.useState<ApiProviderId | "">("");
  const [dragActive, setDragActive] = React.useState(false);
  const [preserveComposition, setPreserveComposition] = React.useState(true);
  const [preserveSubject, setPreserveSubject] = React.useState(true);
  const [preserveStyle, setPreserveStyle] = React.useState(true);
  const [preserveLayout, setPreserveLayout] = React.useState(true);
  const capableProviders = providers.filter((provider) =>
    (provider.providerId === "chatgpt" || provider.providerId === "gemini") && canGenerateWithProvider(provider)
  );

  React.useEffect(() => {
    if (providerId && capableProviders.some((provider) => provider.providerId === providerId)) return;
    setProviderId((capableProviders[0]?.providerId as ApiProviderId | undefined) ?? "");
  }, [capableProviders, providerId]);

  const loadFile = async (selected: File | undefined) => {
    setFileError("");
    if (!selected) return;
    const mimeType = normalizeUploadedImageMimeType(selected);
    if (!mimeType) {
      setFileError("Choose a PNG, JPG, or WebP image.");
      return;
    }
    if (selected.size > 20 * 1024 * 1024) {
      setFileError("The image must be 20 MB or smaller.");
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(selected);
      setFile({ name: selected.name, mimeType, dataUrl });
    } catch {
      setFileError("Could not read this image.");
    }
  };

  const canSubmit = Boolean(file && editRequest.trim() && providerId && !submitting);
  const quickEdits = ["Remove the background", "Make the colors warmer", "Increase contrast", "Make it look more professional"];

  return (
    <section className="focus-screen image-edit-screen" aria-labelledby="image-edit-title">
      <div className="screen-copy wide">
        {modeTabs}
        <span className="overline">Image to image</span>
        <h1 id="image-edit-title">Upload an image and tweak it</h1>
        <p>The original is preserved. Your edited result becomes a new version in Review.</p>
      </div>
      <div className="image-edit-workspace">
        <div
          className={dragActive ? "image-edit-dropzone drag-active" : "image-edit-dropzone"}
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") inputRef.current?.click();
          }}
          onDragEnter={(event) => {
            event.preventDefault();
            setDragActive(true);
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragActive(false);
            void loadFile(event.dataTransfer.files[0]);
          }}
        >
          <input
            ref={inputRef}
            className="file-input"
            type="file"
            accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
            aria-label="Choose image to edit"
            onChange={(event) => {
              void loadFile(event.currentTarget.files?.[0]);
              event.currentTarget.value = "";
            }}
          />
          {file ? (
            <>
              <img src={file.dataUrl} alt={`Preview of ${file.name}`} />
              <strong>{file.name}</strong>
              <small>Click or drop another image to replace it</small>
            </>
          ) : (
            <>
              <span className="drop-icon">IMG</span>
              <h2>Drop an image here</h2>
              <p>PNG, JPG or WebP · maximum 20 MB</p>
            </>
          )}
          {fileError ? <span className="file-error" role="alert">{fileError}</span> : null}
        </div>
        <div className="image-edit-controls">
          <label>
            <span>What should change?</span>
            <textarea
              value={editRequest}
              onChange={(event) => setEditRequest(event.target.value)}
              placeholder="For example: Remove the background, make the jacket blue, and keep the person's face unchanged."
              aria-label="Image edit request"
            />
          </label>
          <div className="quick-edit-chips" aria-label="Quick edit suggestions">
            {quickEdits.map((edit) => (
              <button key={edit} type="button" className="filter-chip" onClick={() => setEditRequest((current) => current ? `${current}; ${edit}` : edit)}>
                {edit}
              </button>
            ))}
          </div>
          <label>
            <span>Image editor</span>
            <select value={providerId} onChange={(event) => setProviderId(event.target.value as ApiProviderId)} aria-label="Image editing provider">
              {capableProviders.length === 0 ? <option value="">No image editor is ready</option> : null}
              {capableProviders.map((provider) => (
                <option key={provider.providerId} value={provider.providerId}>{provider.displayName} · {provider.modelIds[0]}</option>
              ))}
            </select>
          </label>
          <fieldset className="preserve-options">
            <legend>Keep from the original</legend>
            <label><input type="checkbox" checked={preserveSubject} onChange={(event) => setPreserveSubject(event.target.checked)} /> Main subject / identity</label>
            <label><input type="checkbox" checked={preserveComposition} onChange={(event) => setPreserveComposition(event.target.checked)} /> Composition</label>
            <label><input type="checkbox" checked={preserveStyle} onChange={(event) => setPreserveStyle(event.target.checked)} /> Style</label>
            <label><input type="checkbox" checked={preserveLayout} onChange={(event) => setPreserveLayout(event.target.checked)} /> Layout</label>
          </fieldset>
          <button
            className="primary screen-primary"
            type="button"
            disabled={!canSubmit}
            onClick={() => {
              if (!file || !providerId) return;
              onSubmit({
                filename: file.name,
                mimeType: file.mimeType,
                imageDataUrl: file.dataUrl,
                editRequest: editRequest.trim(),
                providerId,
                preserveComposition,
                preserveSubject,
                preserveStyle,
                preserveLayout
              });
            }}
          >
            {submitting ? "Editing image..." : "Create edited version"}
          </button>
          {capableProviders.length === 0 ? <p className="quiet-note">Connect a ChatGPT or Gemini API key in Settings to use true image editing.</p> : null}
          {error ? <p className="file-error" role="alert">{error}</p> : null}
        </div>
      </div>
    </section>
  );
}

function normalizeUploadedImageMimeType(file: Pick<File, "name" | "type">): UploadedImageEditRequest["mimeType"] | undefined {
  if (file.type === "image/png" || file.type === "image/jpeg" || file.type === "image/webp") return file.type;
  const extension = file.name.toLowerCase().split(".").pop();
  if (extension === "png") return "image/png";
  if (extension === "jpg" || extension === "jpeg") return "image/jpeg";
  if (extension === "webp") return "image/webp";
  return undefined;
}

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Invalid image data.")));
    reader.addEventListener("error", () => reject(reader.error ?? new Error("Could not read image.")));
    reader.readAsDataURL(file);
  });
}

function GeneratorStep({
  providers,
  selectedProviderIds,
  csvAssets,
  selectedCsvPromptAssetId,
  onToggleProvider,
  onSelectCsvPrompt,
  onCompare,
  onRefreshProviderStatuses,
  compareStartError,
  readyProviderCount,
  onlyReadyProvider
}: {
  providers: ProviderRecord[];
  selectedProviderIds: string[];
  csvAssets: AssetRequest[];
  selectedCsvPromptAssetId: string;
  onToggleProvider: (providerId: string) => void;
  onSelectCsvPrompt: (assetId: string) => void;
  onCompare: () => void;
  onRefreshProviderStatuses: () => void;
  compareStartError: string;
  readyProviderCount: number;
  onlyReadyProvider?: ProviderRecord;
}) {
  const canCompare = canCompareGenerators(selectedProviderIds);
  const canContinueWithOne = !canCompare && readyProviderCount === 1 && Boolean(onlyReadyProvider);

  return (
    <section className="focus-screen" aria-labelledby="generator-title">
      <div className="screen-copy">
        <span className="overline">Step 2</span>
        <h1 id="generator-title">Choose generators</h1>
        <p>Select at least two generators to compare results.</p>
        <button className="secondary" type="button" onClick={onRefreshProviderStatuses}>Refresh provider status</button>
      </div>
      <ProviderPicker providers={providers} selectedProviderIds={selectedProviderIds} onToggleProvider={onToggleProvider} />
      <CsvPromptSelector
        assets={csvAssets}
        selectedAssetId={selectedCsvPromptAssetId}
        onSelect={onSelectCsvPrompt}
      />
      <button className="primary screen-primary" type="button" onClick={onCompare}>
        Compare selected generators
      </button>
      {compareStartError ? <p className="file-error" role="alert">{compareStartError}</p> : null}
      {!canCompare ? (
        <p className="quiet-note">
          {canContinueWithOne
            ? `Only ${onlyReadyProvider?.displayName} is ready. Add provider keys to compare results.`
            : "Select at least two ready generators before comparison."}
        </p>
      ) : null}
    </section>
  );
}

function CsvPromptSelector({
  assets,
  selectedAssetId,
  onSelect
}: {
  assets: AssetRequest[];
  selectedAssetId: string;
  onSelect: (assetId: string) => void;
}) {
  const [query, setQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | AssetStatus>("all");
  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const categories = [...new Set(assets.map((asset) => asset.category?.trim()).filter((value): value is string => Boolean(value)))].sort();
  const normalizedQuery = query.trim().toLowerCase();
  const visibleAssets = assets.filter((asset) => {
    const matchesStatus = statusFilter === "all" || asset.status === statusFilter;
    const matchesCategory = categoryFilter === "all" || asset.category === categoryFilter;
    const haystack = `${asset.filename} ${asset.prompt} ${asset.category ?? ""} ${asset.rowNumber ?? ""}`.toLowerCase();
    return matchesStatus && matchesCategory && (!normalizedQuery || haystack.includes(normalizedQuery));
  });
  const selectedAsset = assets.find((asset) => asset.assetRequestId === selectedAssetId);

  return (
    <section className="csv-prompt-selector" aria-label="CSV prompt selector">
      <div className="csv-prompt-selector-header">
        <div>
          <span className="overline">CSV prompt</span>
          <h2>Choose row to compare</h2>
          {selectedAsset ? (
            <p>
              Selected row {selectedAsset.rowNumber ?? "-"} - {selectedAsset.filename || "(missing filename)"}
              {selectedAsset.category ? ` - ${selectedAsset.category}` : ""}
            </p>
          ) : <p>No CSV prompt selected.</p>}
        </div>
        {selectedAsset ? <StatusPill status={selectedAsset.status} /> : null}
      </div>
      <div className="csv-prompt-filters">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search filename or prompt"
          aria-label="Search CSV prompts"
        />
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as "all" | AssetStatus)} aria-label="Filter CSV prompts by status">
          <option value="all">All statuses</option>
          <option value="ready">Ready</option>
          <option value="warning">Warning</option>
          <option value="blocked">Blocked</option>
        </select>
        <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} aria-label="Filter CSV prompts by category">
          <option value="all">All categories</option>
          {categories.map((category) => <option key={category} value={category}>{category}</option>)}
        </select>
      </div>
      <div className="csv-prompt-list">
        {visibleAssets.map((asset) => (
          <button
            key={asset.assetRequestId}
            className={asset.assetRequestId === selectedAssetId ? "csv-prompt-option active" : "csv-prompt-option"}
            type="button"
            onClick={() => onSelect(asset.assetRequestId)}
            aria-pressed={asset.assetRequestId === selectedAssetId}
          >
            <span>
              Row {asset.rowNumber ?? "-"} - {asset.filename || "(missing filename)"} - {asset.prompt ? shortPromptTitle(asset.prompt) : "(missing prompt)"}
            </span>
            <small>
              <StatusPill status={asset.status} />
              {asset.category ? <em>{asset.category}</em> : null}
              {asset.statusReason ? <em>{asset.statusReason}</em> : null}
            </small>
          </button>
        ))}
        {visibleAssets.length === 0 ? <p className="quiet-note">No CSV rows match the current search.</p> : null}
      </div>
    </section>
  );
}

function ProviderPicker({
  providers,
  selectedProviderIds,
  onToggleProvider
}: {
  providers: ProviderRecord[];
  selectedProviderIds: string[];
  onToggleProvider: (providerId: string) => void;
}) {
  return (
    <div className="provider-picker">
      {providers.map((provider) => {
        const selected = selectedProviderIds.includes(provider.providerId);
        const ready = canGenerateWithProvider(provider);
        return (
          <button
            className={`${selected ? "provider-card selected" : "provider-card"}${ready ? "" : " unavailable"}`}
            key={provider.providerId}
            onClick={() => {
              if (ready) onToggleProvider(provider.providerId);
            }}
            aria-pressed={selected}
            disabled={!ready}
          >
            <span className="provider-toggle" aria-hidden="true">{selected ? "On" : ""}</span>
            <strong>{provider.displayName}</strong>
            <small>{provider.modelIds[0]}</small>
            <details>
              <summary>Details</summary>
              <p>{provider.readinessStatus ?? provider.capabilityStatus} - credentials {provider.credentialStatus}</p>
              {provider.readinessMessage ? <p>{provider.readinessMessage}</p> : null}
            </details>
          </button>
        );
      })}
    </div>
  );
}

function CompareStep({
  assetName,
  prompt,
  cards,
  providers,
  compareRun,
  comparisonRuns,
  compareStartError,
  compareDownloadError,
  compareDownloadMessage,
  winner,
  csvAssets,
  selectedCsvPromptAssetId,
  onChoose,
  onDownload,
  onCancel,
  onRetry,
  onSendToReview,
  onRegenerateVariant,
  onRefineVariant,
  onDownloadCandidate,
  onStart,
  onCompareAnother,
  onSelectCsvPrompt,
  onSelectAdjacentCsvPrompt,
  onSelectRun,
  onUseBatch
}: {
  assetName: string;
  prompt: string;
  cards: ComparisonCard[];
  providers: ProviderRecord[];
  compareRun?: CompareRun;
  comparisonRuns: CompareRun[];
  compareStartError: string;
  compareDownloadError: string;
  compareDownloadMessage: string;
  winner?: ProviderRecord;
  csvAssets: AssetRequest[];
  selectedCsvPromptAssetId: string;
  onChoose: (providerId: string) => void;
  onDownload: (run: CompareRun, job: CompareJob, provider: ProviderRecord) => void;
  onCancel: () => void;
  onRetry: (providerId: string) => void;
  onSendToReview: (run: CompareRun, job?: CompareJob) => void;
  onRegenerateVariant: (run: CompareRun, job: CompareJob) => void;
  onRefineVariant: (run: CompareRun, job: CompareJob, request: ReviewRefineRequest) => void;
  onDownloadCandidate: (candidateId: string, filename?: string) => void;
  onStart: () => void;
  onCompareAnother: () => void;
  onSelectCsvPrompt: (assetId: string) => void;
  onSelectAdjacentCsvPrompt: (direction: "next" | "previous") => void;
  onSelectRun: (runId: string) => void;
  onUseBatch: () => void;
}) {
  const [refineTarget, setRefineTarget] = React.useState<{ job: CompareJob; provider: ProviderRecord } | undefined>();
  const jobsByProvider = new Map(compareRun?.jobs.map((job) => [job.providerId, job]));
  const progress = compareRun ? getCompareProgress(compareRun) : { completed: 0, total: providers.length };
  const running = compareRun?.status === "running" || compareRun?.status === "starting";
  const done = compareRun ? compareRun.jobs.every((job) => job.status === "success" || job.status === "failed") : false;
  const ready = !compareRun;
  const heading = running ? "Testing generators" : done ? "Choose the best result" : "Ready to test generators";
  const promptTitle = assetName || shortPromptTitle(prompt);
  const showCompareAnother = Boolean(compareRun && (done || compareRun.status === "cancelled" || compareRun.status === "failed"));
  const singlePromptMode = compareRun?.sourceType === "single_prompt";

  return (
    <section className="focus-screen" aria-labelledby="compare-title">
      <div className="screen-copy wide compare-header">
        <span className="overline">Provider comparison</span>
        <h1 id="compare-title">{heading}</h1>
        {running ? (
          <div className="compare-run-bar" aria-label="Provider comparison progress">
            <strong>{progress.completed} / {progress.total} complete</strong>
            <span>{compareRun ? getCompareEtaText(compareRun) : "Estimating time..."}</span>
            <button className="ghost" onClick={onCancel}>Cancel</button>
          </div>
        ) : done ? (
          <div className="compare-run-bar complete" aria-label="Provider comparison complete">
            <strong>{progress.completed} / {progress.total} complete</strong>
            <span>Test finished. Same exact prompt across connected generators.</span>
            <button className="secondary" onClick={onCompareAnother}>Compare another prompt</button>
          </div>
        ) : compareRun?.status === "cancelled" ? (
          <div className="compare-run-bar complete" aria-label="Provider comparison cancelled">
            <strong>{progress.completed} / {progress.total} complete</strong>
            <span>Comparison cancelled. Completed results remain available.</span>
            <button className="secondary" onClick={onCompareAnother}>Compare another prompt</button>
          </div>
        ) : ready ? (
          <div className="compare-run-bar ready" aria-label="Provider comparison ready">
            <strong>{providers.length} generators selected</strong>
            <span>Start a test to compare the same prompt across providers.</span>
            <button className="primary" onClick={onStart}>Start test</button>
          </div>
        ) : null}
        {compareStartError ? <p className="file-error" role="alert">{compareStartError}</p> : null}
        {compareDownloadError ? <p className="file-error" role="alert">{compareDownloadError}</p> : null}
        {compareDownloadMessage ? <p className="download-success" role="status">{compareDownloadMessage}</p> : null}
        <p className="prompt-title">{promptTitle}</p>
        {compareRun ? (
          <p className="compare-metadata">
            Run {comparisonRuns.findIndex((run) => run.id === compareRun.id) + 1} of {Math.max(1, comparisonRuns.length)}
            {compareRun.csvRowNumber ? ` - row ${compareRun.csvRowNumber}` : ""} - {compareRun.filename}
          </p>
        ) : null}
        <details className="prompt-disclosure">
          <summary>Show prompt</summary>
          <p>{prompt}</p>
        </details>
        <small>Prompt policy: {singlePromptMode ? "Exact single prompt passthrough" : "Exact CSV passthrough"}</small>
        {!singlePromptMode ? (
          <div className="csv-compare-controls">
            <CsvPromptSelector assets={csvAssets} selectedAssetId={selectedCsvPromptAssetId} onSelect={onSelectCsvPrompt} />
            <div className="decision-actions">
              <button className="secondary" type="button" onClick={() => onSelectAdjacentCsvPrompt("previous")}>Previous prompt</button>
              <button className="secondary" type="button" onClick={() => onSelectAdjacentCsvPrompt("next")}>Next prompt</button>
              <button className="primary" type="button" onClick={onStart}>Compare selected prompt</button>
            </div>
          </div>
        ) : null}
      </div>
      <div className="comparison-grid">
        {providers.map((provider) => {
          const card = cards.find((item) => item.providerId === provider.providerId);
          const job = jobsByProvider.get(provider.providerId) ?? {
            providerId: provider.providerId,
            status: "queued" as const
          };
          return (
            <ProviderCompareCard
              key={provider.providerId}
              provider={provider}
              job={job}
              promptSent={card?.promptSent ?? prompt}
              singlePromptMode={singlePromptMode}
              onChoose={() => onChoose(provider.providerId)}
              onDownload={() => compareRun ? onDownload(compareRun, job, provider) : undefined}
              onRetry={() => onRetry(provider.providerId)}
              onSendToReview={() => compareRun ? onSendToReview(compareRun, job) : undefined}
              onRegenerateVariant={() => compareRun ? onRegenerateVariant(compareRun, job) : undefined}
              onRefine={() => setRefineTarget({ job, provider })}
              variants={(compareRun?.variantJobs ?? []).filter((variant) => variant.parentCandidateId === job.candidateId)}
              onDownloadCandidate={onDownloadCandidate}
            />
          );
        })}
      </div>
      {compareRun && refineTarget ? (
        <RefineDialog
          asset={compareJobToAsset(compareRun, refineTarget.job, refineTarget.provider)}
          onClose={() => setRefineTarget(undefined)}
          onSubmit={(request) => {
            onRefineVariant(compareRun, refineTarget.job, request);
            setRefineTarget(undefined);
          }}
        />
      ) : null}
      {winner && singlePromptMode ? (
        <div className="winner-confirmation" aria-live="polite">
          <h2>{winner.displayName} chosen</h2>
          <div className="decision-actions">
            <button className="primary" onClick={() => onSendToReview(compareRun)}>Send to Review</button>
            <button className="secondary" onClick={onCompareAnother}>Compare another prompt</button>
          </div>
        </div>
      ) : winner ? (
        <div className="winner-confirmation" aria-live="polite">
          <h2>Use {winner.displayName} for this batch?</h2>
          <div className="decision-actions">
            <button className="primary" onClick={onUseBatch}>Use for full batch</button>
            <button className="secondary">Use for this category</button>
            <button className="ghost" onClick={onCompareAnother}>Compare another prompt</button>
          </div>
        </div>
      ) : null}
      {showCompareAnother && !winner ? (
        <div className="decision-actions">
          <button className="secondary" onClick={onCompareAnother}>Compare another prompt</button>
        </div>
      ) : null}
      {comparisonRuns.length > 1 ? (
        <details className="details-panel compare-history-panel">
          <summary>Comparison runs ({comparisonRuns.length})</summary>
          <div className="comparison-run-list">
            {comparisonRuns.map((run, index) => (
              <button
                key={run.id}
                className={compareRun?.id === run.id ? "comparison-run-item active" : "comparison-run-item"}
                onClick={() => onSelectRun(run.id)}
              >
                <span>Run {index + 1}{run.csvRowNumber ? ` - row ${run.csvRowNumber}` : ""} - {run.filename}</span>
                <small>{run.status}{run.selectedWinnerProviderId ? ` - winner ${run.selectedWinnerProviderId}` : ""}</small>
              </button>
            ))}
          </div>
        </details>
      ) : null}
    </section>
  );
}

function ProviderCompareCard({
  provider,
  job,
  promptSent,
  singlePromptMode,
  onChoose,
  onDownload,
  onRetry,
  onSendToReview,
  onRegenerateVariant,
  onRefine,
  variants,
  onDownloadCandidate
}: {
  provider: ProviderRecord;
  job: CompareJob;
  promptSent: string;
  singlePromptMode: boolean;
  onChoose: () => void;
  onDownload: () => void;
  onRetry: () => void;
  onSendToReview: () => void;
  onRegenerateVariant: () => void;
  onRefine: () => void;
  variants: CompareJob[];
  onDownloadCandidate: (candidateId: string, filename?: string) => void;
}) {
  const success = job.status === "success";
  const failed = job.status === "failed";
  const waiting = job.status === "queued";
  const generating = job.status === "generating";
  const statusLabel = waiting
    ? "Waiting..."
    : generating
      ? "Generating image..."
      : failed
        ? "Generation failed"
        : job.status === "cancelled"
          ? "Cancelled"
          : "Complete";

  return (
    <article className={`comparison-card ${job.status}`} aria-label={`${provider.displayName} ${statusLabel}`}>
      {success && job.imageUrl ? (
        <img className="generated-image real-image" src={job.imageUrl} alt={`${provider.displayName} generated result`} />
      ) : (
        <div className={`skeleton-image ${generating ? "active" : ""}`} />
      )}
      <div className="comparison-footer">
        <div>
          <strong>{provider.displayName}</strong>
          <span className={`job-status ${job.status}`}>{statusLabel}</span>
        </div>
        {success ? (
          <div className="compare-card-actions">
            <button className="secondary" onClick={onChoose}>{singlePromptMode ? "Choose this result" : "Choose"}</button>
            {job.imageUrl ? <button className="secondary" onClick={onDownload}>Download</button> : null}
            {job.imageUrl && job.candidateId ? <button className="secondary" onClick={onRefine}>Refine</button> : null}
            {singlePromptMode ? <button className="secondary" onClick={onSendToReview}>Send to Review</button> : null}
            {singlePromptMode ? <button className="ghost" onClick={onRegenerateVariant}>Regenerate variant</button> : null}
          </div>
        ) : null}
        {failed ? <button className="secondary" onClick={onRetry}>Retry</button> : null}
      </div>
      <details>
        <summary>Details</summary>
        <p>Prompt sent: {promptSent}</p>
        {job.error ? <p>{job.error}</p> : null}
      </details>
      {variants.length > 0 ? (
        <div className="compare-variant-strip" aria-label={`${provider.displayName} refined variants`}>
          {variants.map((variant) => (
            <article key={variant.candidateId ?? variant.resultId}>
              {variant.imageUrl ? <img src={variant.imageUrl} alt={`${provider.displayName} refined v${variant.version ?? 2}`} /> : null}
              <strong>v{variant.version ?? 2}</strong>
              {variant.candidateId ? <button className="secondary" onClick={() => onDownloadCandidate(variant.candidateId!, `${provider.providerId}.v${variant.version ?? 2}.png`)}>Download</button> : null}
            </article>
          ))}
        </div>
      ) : null}
    </article>
  );
}

function compareJobToAsset(run: CompareRun, job: CompareJob, provider: ProviderRecord): AssetRequest {
  return {
    assetRequestId: run.assetId,
    candidateId: job.candidateId,
    runId: job.runId ?? run.reviewRunId,
    filename: run.filename,
    prompt: run.prompt,
    category: run.category,
    status: job.status === "failed" ? "rejected" : "generated",
    imageUrl: job.imageUrl,
    filePath: job.filePath,
    providerId: provider.providerId,
    model: provider.modelIds[0],
    version: job.version ?? 1,
    parentCandidateId: job.parentCandidateId,
    actionType: job.actionType ?? "generate",
    originalPrompt: run.prompt,
    sourceType: run.sourceType === "single_prompt" ? "single_prompt" : "compare"
  };
}

function GenerateStep({
  assetCount,
  providerName,
  generationStarted,
  batchJob,
  generationError,
  currentFile,
  onStart,
  onPause,
  onResume,
  onStop,
  onReview
}: {
  assetCount: number;
  providerName: string;
  generationStarted: boolean;
  batchJob?: BatchJob;
  generationError: string;
  currentFile: string;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onReview: () => void;
}) {
  const completed = batchJob?.items.filter((item) => item.status === "success" || item.status === "failed" || item.status === "cancelled").length ?? 0;
  const total = batchJob?.items.length ?? assetCount;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  const terminal = batchJob?.status === "completed" || batchJob?.status === "completed_with_failures" || batchJob?.status === "failed" || batchJob?.status === "cancelled";
  const failedItems = batchJob?.items.filter((item) => item.status === "failed") ?? [];

  if (!generationStarted) {
    return (
      <section className="focus-screen" aria-labelledby="generate-title">
        <div className="decision-card compact">
          <span className="overline">Generation</span>
          <h1 id="generate-title">Ready to generate</h1>
          <p>{assetCount} assets - {providerName} - output folder /exports/latest</p>
          {generationError ? <p className="file-error" role="alert">{generationError}</p> : null}
          <button className="primary screen-primary" onClick={onStart} disabled={assetCount === 0}>Start generation</button>
          {batchJob?.candidates.length ? <button className="secondary screen-primary" onClick={onReview}>Review generated images</button> : null}
        </div>
      </section>
    );
  }

  return (
    <section className="focus-screen" aria-labelledby="running-title">
      <div className="decision-card compact">
        <span className="overline">Generating</span>
        <h1 id="running-title">{terminal ? "Batch generation finished" : batchJob?.status === "paused" ? "Generation paused" : "Generating batch"}</h1>
        <div className="progress-ring" aria-label="Generation progress" style={{ "--progress": `${percent}%` } as React.CSSProperties}>{percent}%</div>
        <p>Current file: {currentFile}</p>
        <p>{completed} / {total} complete - {batchJob?.candidates.length ?? 0} files written</p>
        {generationError || batchJob?.error ? <p className="file-error" role="alert">{generationError || batchJob?.error}</p> : null}
        <div className="decision-actions">
          {batchJob?.status === "paused"
            ? <button className="secondary" onClick={onResume}>Resume</button>
            : <button className="secondary" onClick={onPause} disabled={terminal}>Pause</button>}
          <button className="ghost" onClick={onStop} disabled={terminal}>Stop</button>
          {batchJob?.candidates.length ? <button className="primary" onClick={onReview}>Review</button> : null}
        </div>
        <details className="details-panel">
          <summary>Show queue</summary>
          {(batchJob?.items ?? []).map((item) => (
            <div className="queue-row" key={item.assetRequestId}>
              <span>{item.filename}</span>
              <StatusPill status={item.status === "success" ? "generated" : item.status === "failed" ? "blocked" : "ready"} />
            </div>
          ))}
        </details>
        <details className="details-panel">
          <summary>Show errors</summary>
          {failedItems.length > 0 ? failedItems.map((item) => <p key={item.assetRequestId}>{item.filename}: {item.error}</p>) : <p>No errors in this run.</p>}
        </details>
        <details className="details-panel">
          <summary>Show logs</summary>
          <p>Output folder: {batchJob?.outputDir ?? "/exports/latest"}</p>
        </details>
      </div>
    </section>
  );
}

function GlobalProgress({
  job,
  onPause,
  onResume,
  onStop,
  onHistory
}: {
  job?: BatchJob;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onHistory: () => void;
}) {
  if (!job || !isActiveBatchJob(job)) return null;
  const completed = job.items.filter((item) => item.status === "success" || item.status === "failed" || item.status === "cancelled").length;
  const total = job.items.length;
  return (
    <section className="global-progress" aria-label="Active generation">
      <div>
        <strong>{job.status === "interrupted" ? "Interrupted" : `Generating ${completed} / ${total}`}</strong>
        <span>{job.providerId} / {job.model}</span>
      </div>
      <div className="global-progress-actions">
        {job.status === "paused" || job.status === "interrupted"
          ? <button className="secondary" onClick={onResume}>Resume</button>
          : <button className="secondary" onClick={onPause}>Pause</button>}
        <button className="ghost" onClick={onStop}>Stop</button>
        <button className="primary" onClick={onHistory}>Open History</button>
      </div>
    </section>
  );
}

function HistoryStep({
  runs,
  summaries,
  compareDownloads,
  detail,
  onOpenRun,
  onOpenReview,
  onRetryFailed,
  onRenameRun,
  onDeleteRun,
  onClearHistory,
  onDuplicateSettings,
  onExport,
  onOpenExportFolder,
  onRefineCandidate,
  onDownloadCandidate
}: {
  runs: GenerationRun[];
  summaries: RunHistorySummary[];
  compareDownloads: CompareDownloadHistoryEvent[];
  detail?: GenerationRunDetail;
  onOpenRun: (runId: string) => void;
  onOpenReview: (runId: string) => void;
  onRetryFailed: (runId: string) => void;
  onRenameRun: (runId: string, displayName: string) => void;
  onDeleteRun: (runId: string) => void;
  onClearHistory: () => void;
  onDuplicateSettings: (runId: string) => void;
  onExport: (runId: string) => void;
  onOpenExportFolder: (exportId: string, destinationPath?: string) => void;
  onRefineCandidate: (candidate: GeneratedCandidate, request: ReviewRefineRequest) => void;
  onDownloadCandidate: (candidateId: string, filename?: string) => void;
}) {
  const [query, setQuery] = React.useState("");
  const [status, setStatus] = React.useState<"all" | "needs_review" | "exported" | GenerationRun["status"]>("all");
  const [source, setSource] = React.useState<"all" | "csv" | "single_prompt" | "image_edit">("all");
  const [provider, setProvider] = React.useState("all");
  const [renameRunId, setRenameRunId] = React.useState("");
  const [renameValue, setRenameValue] = React.useState("");
  const [refineCandidate, setRefineCandidate] = React.useState<GeneratedCandidate | undefined>();
  const summaryByRunId = new Map(summaries.map((summary) => [summary.runId, summary]));
  const providers = [...new Set(runs.flatMap((run) => run.providerIds?.length ? run.providerIds : [run.providerId]))].sort();
  const normalized = query.trim().toLowerCase();
  const filteredRuns = runs.filter((run) => {
    const summary = summaryByRunId.get(run.runId);
    const matchesStatus = status === "all"
      || run.status === status
      || (status === "needs_review" && run.completedCount > run.approvedCount + run.rejectedCount)
      || (status === "exported" && run.exportedCount > 0);
    const matchesSource = source === "all"
      || (source === "single_prompt" && run.sourceType === "single_prompt")
      || (source === "image_edit" && run.sourceType === "image_edit")
      || (source === "csv" && run.sourceType !== "single_prompt" && run.sourceType !== "image_edit");
    const matchesProvider = provider === "all" || run.providerId === provider || run.providerIds?.includes(provider as ApiProviderId);
    const haystack = `${summary?.displayName ?? ""} ${summary?.sourceLabel ?? ""} ${summary?.providerLabel ?? ""} ${summary?.searchText ?? ""} ${run.runId} ${run.status}`.toLowerCase();
    return matchesStatus && matchesSource && matchesProvider && (!normalized || haystack.includes(normalized));
  });
  const grouped = filteredRuns.reduce<Record<string, GenerationRun[]>>((groups, run) => {
    const day = run.createdAt.slice(0, 10);
    groups[day] = [...(groups[day] ?? []), run];
    return groups;
  }, {});
  const detailExportEvents = detail?.events.filter((event) => event.type === "run.exported") ?? [];

  return (
    <section className="history-screen" aria-labelledby="history-title">
      <div className="screen-copy wide">
        <span className="overline">History</span>
        <h1 id="history-title">Batch history</h1>
        <p>Find a batch by name, source file, provider, prompt, filename, review status, or export destination.</p>
      </div>
      <div className="history-toolbar">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search batch, filename, prompt, provider, destination" aria-label="Search history" />
        <select value={status} onChange={(event) => setStatus(event.target.value as "all" | "needs_review" | "exported" | GenerationRun["status"])} aria-label="Filter by status">
          {["all", "needs_review", "exported", "queued", "running", "paused", "completed", "failed", "cancelled", "interrupted"].map((item) => (
            <option key={item} value={item}>{item}</option>
          ))}
        </select>
        <select value={source} onChange={(event) => setSource(event.target.value as "all" | "csv" | "single_prompt" | "image_edit")} aria-label="Filter by source">
          <option value="all">all sources</option>
          <option value="csv">CSV</option>
          <option value="single_prompt">Single Prompt</option>
          <option value="image_edit">Image Edit</option>
        </select>
        <select value={provider} onChange={(event) => setProvider(event.target.value)} aria-label="Filter by provider">
          <option value="all">all providers</option>
          {providers.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <button className="ghost danger-action" type="button" onClick={onClearHistory} disabled={runs.length === 0 && compareDownloads.length === 0}>Clear history</button>
      </div>
      {compareDownloads.length > 0 ? (
        <details className="details-panel compare-download-history">
          <summary>Compare downloads ({compareDownloads.length})</summary>
          <div className="comparison-run-list">
            {compareDownloads.slice(0, 12).map((event) => (
              <div className="comparison-run-item" key={event.eventId}>
                <span>{event.downloadedFilename}</span>
                <small>{event.sourceType === "single_prompt" ? "Single Prompt" : "CSV"} - {event.providerId} - {event.originalFilename} - {event.downloadedAt}</small>
              </div>
            ))}
          </div>
        </details>
      ) : null}
      <div className="history-layout">
        <div className="history-run-list">
          {Object.entries(grouped).map(([day, dayRuns]) => (
            <section key={day}>
              <h2>{day}</h2>
              {dayRuns.map((run) => {
                const summary = summaryByRunId.get(run.runId);
                const exportInfo = summary?.latestExport;
                const isRenaming = renameRunId === run.runId;
                return (
                  <article className="history-run-card" key={run.runId}>
                    <div className="history-card-top">
                      <div>
                        {isRenaming ? (
                          <form
                            className="history-rename"
                            onSubmit={(event) => {
                              event.preventDefault();
                              onRenameRun(run.runId, renameValue);
                              setRenameRunId("");
                            }}
                          >
                            <input value={renameValue} onChange={(event) => setRenameValue(event.target.value)} aria-label="Batch name" />
                            <button className="primary" type="submit">Save</button>
                            <button className="ghost" type="button" onClick={() => setRenameRunId("")}>Cancel</button>
                          </form>
                        ) : (
                          <>
                            <strong>{summary?.displayName ?? run.displayName ?? run.sourceName ?? run.runId}</strong>
                            <button
                              className="text-link"
                              type="button"
                              onClick={() => {
                                setRenameRunId(run.runId);
                                setRenameValue(summary?.displayName ?? run.displayName ?? run.sourceName ?? run.runId);
                              }}
                            >
                              Rename
                            </button>
                          </>
                        )}
                            <p>{summary?.sourceLabel ?? (run.sourceType === "single_prompt" ? "Single Prompt" : run.sourceType === "image_edit" ? "Uploaded Image" : "CSV Batch")} - {summary?.providerLabel ?? `${run.providerId} / ${run.model}`}</p>
                        {run.promptPreview ? <p>{shortPromptTitle(run.promptPreview)}</p> : null}
                        <small>{run.startedAt ?? run.createdAt} - {run.finishedAt ?? "active"} - {formatRunDuration(run.startedAt ?? run.createdAt, run.finishedAt)}</small>
                      </div>
                      <StatusPill status={run.status === "failed" ? "blocked" : run.status === "completed" ? "generated" : "ready"} />
                    </div>
                    {summary?.thumbnailUrls.length ? (
                      <div className="history-thumbnails" aria-label="Batch thumbnails">
                        {summary.thumbnailUrls.map((url, index) => <img key={`${run.runId}-${index}`} src={url} alt={`Batch preview ${index + 1}`} />)}
                      </div>
                    ) : null}
                    <div className="history-metrics compact-metrics">
                      <span>{run.completedCount} generated</span>
                      <span>{run.failedCount} failed</span>
                      <span>{run.approvedCount} approved</span>
                      <span>{run.rejectedCount} rejected</span>
                      <span>{run.exportedCount} exported</span>
                    </div>
                    {exportInfo?.destinationPath ? (
                      <div className="history-export-line">
                        <strong>Latest export</strong>
                        <span>{exportInfo.files.length || run.exportedCount} files - {exportInfo.destinationPath}</span>
                        {exportInfo.manifestPath ? <small>Manifest: {exportInfo.manifestPath}</small> : null}
                      </div>
                    ) : null}
                    <div className="decision-actions">
                      <button className="secondary" onClick={() => onOpenRun(run.runId)}>Open run</button>
                      <button className="secondary" onClick={() => onOpenReview(run.runId)} disabled={run.completedCount === 0}>Open Review</button>
                      <button className="ghost" onClick={() => onRetryFailed(run.runId)} disabled={run.failedCount === 0}>Retry failed</button>
                      <button className="ghost" onClick={() => onDuplicateSettings(run.runId)}>Duplicate settings</button>
                      <button className="ghost danger-action" onClick={() => onDeleteRun(run.runId)}>Delete</button>
                      {exportInfo?.exportId ? <button className="ghost" onClick={() => onOpenExportFolder(exportInfo.exportId!, exportInfo.destinationPath)}>Open export folder</button> : null}
                      <button className="primary" onClick={() => onExport(run.runId)} disabled={run.approvedCount === 0}>Export approved</button>
                    </div>
                  </article>
                );
              })}
            </section>
          ))}
          {filteredRuns.length === 0 ? <div className="review-empty">No generation runs match the current filters.</div> : null}
        </div>
        {detail ? (
          <article className="history-detail">
            <h2>{summaryByRunId.get(detail.run.runId)?.displayName ?? detail.run.displayName ?? detail.run.sourceName ?? detail.run.runId}</h2>
            <p>Source: {summaryByRunId.get(detail.run.runId)?.sourceLabel ?? (detail.run.sourceType === "single_prompt" ? "Single Prompt" : detail.run.sourceType === "image_edit" ? "Uploaded Image" : detail.run.sourceName ?? "CSV Batch")}</p>
            <p>Provider: {summaryByRunId.get(detail.run.runId)?.providerLabel ?? `${detail.run.providerId} / ${detail.run.model}`}</p>
            {detail.run.promptPreview ? <p>{detail.run.promptPreview}</p> : null}
            <p>{detail.run.status} - output: {detail.run.outputDir}</p>
            <div className="history-metrics">
              <span>{detail.run.completedCount} generated</span>
              <span>{detail.run.failedCount} failed</span>
              <span>{detail.run.approvedCount} approved</span>
              <span>{detail.run.exportedCount} exported</span>
            </div>
            <details open>
              <summary>Timeline</summary>
              {detail.events.map((item) => <p key={item.eventId}>{item.createdAt}: {item.message}</p>)}
            </details>
            <details open>
              <summary>Exports ({detailExportEvents.length})</summary>
              {detailExportEvents.length > 0 ? detailExportEvents.map((event) => (
                <div className="history-export-line" key={event.eventId}>
                  <strong>{event.exportId ?? "Export"} - {event.createdAt}</strong>
                  {event.destinationPath ? <span>Destination: {event.destinationPath}</span> : null}
                  {event.manifestPath ? <small>Manifest: {event.manifestPath}</small> : null}
                  {event.files?.length ? <small>Files: {event.files.join(", ")}</small> : null}
                  {event.exportId ? <button className="ghost screen-primary" onClick={() => onOpenExportFolder(event.exportId!, event.destinationPath)}>Open export folder</button> : null}
                </div>
              )) : <p>No exports recorded for this batch yet.</p>}
            </details>
            <details open>
              <summary>Generated assets</summary>
              <div className="gallery-grid">
                {detail.candidates.filter((candidate) => candidate.imageUrl || candidate.filePath).map((candidate) => (
                  <div className="gallery-item" key={candidate.candidateId}>
                    <div className="thumb"><img src={candidate.imageUrl || candidate.filePath} alt={candidate.filename} /></div>
                    <span title={candidate.filename}>{candidate.filename} v{candidate.version ?? 1}</span>
                    <small>{candidate.actionType ?? "generate"}{candidate.parentCandidateId ? " - derived" : ""}</small>
                    {candidate.editRequest ? <small title={candidate.editRequest}>{candidate.editRequest}</small> : null}
                    {candidate.synthesizedEditPrompt ? <small title={candidate.synthesizedEditPrompt}>Prompt trace stored</small> : null}
                    <StatusPill status={candidate.status === "failed" ? "blocked" : candidate.status === "approved" ? "approved" : candidate.status === "rejected" ? "rejected" : "generated"} />
                    <div className="decision-actions compact-actions">
                      <button className="secondary" type="button" onClick={() => setRefineCandidate(candidate)}>Refine</button>
                      <button className="ghost" type="button" onClick={() => onDownloadCandidate(candidate.candidateId, `${candidate.filename}.v${candidate.version ?? 1}.png`)}>Download</button>
                    </div>
                  </div>
                ))}
              </div>
            </details>
            <details open>
              <summary>Failed assets</summary>
              {detail.candidates.filter((candidate) => candidate.status === "failed").map((candidate) => (
                <p key={candidate.candidateId}>{candidate.filename}: {candidate.error}</p>
              ))}
            </details>
          </article>
        ) : null}
      </div>
      {refineCandidate ? (
        <RefineDialog
          asset={candidateToReviewAsset(refineCandidate)}
          onClose={() => setRefineCandidate(undefined)}
          onSubmit={(request) => {
            onRefineCandidate(refineCandidate, request);
            setRefineCandidate(undefined);
          }}
        />
      ) : null}
    </section>
  );
}

function ReviewStep({
  assets,
  selectedAssetId,
  onSelect,
  onDecision,
  onDecisionMany,
  onRegenerate,
  onRefine,
  onDownloadCandidate,
  actionError,
  actionMessage
}: {
  assets: AssetRequest[];
  selectedAssetId: string;
  onSelect: (assetId: string) => void;
  onDecision: (asset: AssetRequest, status: "approved" | "rejected") => void;
  onDecisionMany: (assets: AssetRequest[], status: "approved" | "rejected") => void;
  onRegenerate: (assetId: string) => void;
  onRefine: (asset: AssetRequest, request: ReviewRefineRequest) => void;
  onDownloadCandidate: (candidateId: string, filename?: string) => void;
  actionError: string;
  actionMessage: string;
}) {
  const [activeFilter, setActiveFilter] = React.useState<ReviewFilter>("All");
  const [checkedAssetIds, setCheckedAssetIds] = React.useState<Set<string>>(() => new Set());
  const [refineOpen, setRefineOpen] = React.useState(false);
  const [compareOpen, setCompareOpen] = React.useState(false);
  const [compareLeftId, setCompareLeftId] = React.useState("");
  const [compareRightId, setCompareRightId] = React.useState("");
  const reviewableAssets = getReviewableAssets(assets);
  const visibleAssets = getReviewAssetsByFilter(assets, activeFilter);
  const checkedAssets = reviewableAssets.filter((asset) => checkedAssetIds.has(getReviewAssetId(asset)));
  const selectedAssetsToApprove = checkedAssets.filter((asset) => asset.status !== "approved");
  const assetsToApprove = reviewableAssets.filter((asset) => asset.status !== "approved");
  const visibleAssetIds = visibleAssets.map(getReviewAssetId);
  const allVisibleChecked = visibleAssetIds.length > 0 && visibleAssetIds.every((assetId) => checkedAssetIds.has(assetId));
  const notGeneratedAssets = assets.filter((asset) => !hasGeneratedImage(asset));
  const selected = visibleAssets.find((asset) => (asset.candidateId ?? asset.assetRequestId) === selectedAssetId)
    ?? reviewableAssets.find((asset) => (asset.candidateId ?? asset.assetRequestId) === selectedAssetId)
    ?? visibleAssets[0]
    ?? reviewableAssets[0];
  const variantKey = selected ? getVariantGroupKey(selected) : "";
  const variants = selected
    ? reviewableAssets
      .filter((asset) => getVariantGroupKey(asset) === variantKey)
      .sort((left, right) => (left.version ?? 1) - (right.version ?? 1))
    : [];
  const selectedVersionIndex = variants.findIndex((asset) => (asset.candidateId ?? asset.assetRequestId) === (selected?.candidateId ?? selected?.assetRequestId));
  const previousVariant = selected?.parentCandidateId
    ? variants.find((asset) => asset.candidateId === selected.parentCandidateId)
    : selectedVersionIndex > 0 ? variants[selectedVersionIndex - 1] : undefined;
  const leftCompare = variants.find((asset) => (asset.candidateId ?? asset.assetRequestId) === compareLeftId)
    ?? previousVariant
    ?? variants[0];
  const rightCompare = variants.find((asset) => (asset.candidateId ?? asset.assetRequestId) === compareRightId)
    ?? selected
    ?? variants[1]
    ?? variants[0];
  const filters: ReviewFilter[] = ["All", "Needs review", "Approved", "Rejected"];
  const approveAndClearChecked = (assetsToReview: AssetRequest[]) => {
    if (assetsToReview.length === 0) return;
    onDecisionMany(assetsToReview, "approved");
    const approvedIds = new Set(assetsToReview.map(getReviewAssetId));
    setCheckedAssetIds((current) => new Set([...current].filter((assetId) => !approvedIds.has(assetId))));
  };

  React.useEffect(() => {
    const reviewableIds = new Set(reviewableAssets.map(getReviewAssetId));
    setCheckedAssetIds((current) => {
      const next = new Set([...current].filter((assetId) => reviewableIds.has(assetId)));
      return next.size === current.size ? current : next;
    });
  }, [assets]);

  return (
    <section className="review-screen" aria-labelledby="review-title">
      <div className="screen-copy">
        <span className="overline">Review</span>
        <h1 id="review-title">Review images</h1>
      </div>
      <div className="review-filters" aria-label="Review filters">
        {filters.map((filter) => (
          <button
            className={activeFilter === filter ? "filter-chip active" : "filter-chip"}
            key={filter}
            onClick={() => setActiveFilter(filter)}
            aria-pressed={activeFilter === filter}
          >
            {filter} ({getReviewAssetsByFilter(assets, filter).length})
          </button>
        ))}
      </div>
      <div className="review-layout">
        <div className="review-main-column">
          {reviewableAssets.length > 0 ? (
            <div className="review-bulk-toolbar" aria-label="Bulk review actions">
              <label className="checkbox-line review-select-all">
                <input
                  type="checkbox"
                  checked={allVisibleChecked}
                  onChange={(event) => {
                    const shouldCheck = event.target.checked;
                    setCheckedAssetIds((current) => {
                      const next = new Set(current);
                      for (const assetId of visibleAssetIds) {
                        if (shouldCheck) next.add(assetId);
                        else next.delete(assetId);
                      }
                      return next;
                    });
                  }}
                />
                Select visible
              </label>
              <span>{checkedAssetIds.size} selected</span>
              <button className="secondary" type="button" disabled={selectedAssetsToApprove.length === 0} onClick={() => approveAndClearChecked(selectedAssetsToApprove)}>Approve selected</button>
              <button className="primary" type="button" disabled={assetsToApprove.length === 0} onClick={() => approveAndClearChecked(assetsToApprove)}>Approve all</button>
              <button className="ghost" type="button" disabled={checkedAssetIds.size === 0} onClick={() => setCheckedAssetIds(new Set())}>Clear</button>
            </div>
          ) : null}
          {visibleAssets.length > 0 ? (
            <div className="gallery-grid" aria-label="Generated image review grid">
              {visibleAssets.map((asset) => {
                const assetId = getReviewAssetId(asset);
                return (
                  <article className={(selected?.candidateId ?? selected?.assetRequestId) === assetId ? "gallery-item selected" : "gallery-item"} key={assetId}>
                    <label className="gallery-select">
                      <input
                        type="checkbox"
                        aria-label={`Select ${asset.filename}`}
                        checked={checkedAssetIds.has(assetId)}
                        onChange={(event) => {
                          const checked = event.target.checked;
                          setCheckedAssetIds((current) => {
                            const next = new Set(current);
                            if (checked) next.add(assetId);
                            else next.delete(assetId);
                            return next;
                          });
                        }}
                      />
                      Select
                    </label>
                    <button className="gallery-card-button" type="button" onClick={() => onSelect(assetId)}>
                      <div className="thumb">
                        <img src={asset.imageUrl ?? asset.filePath} alt={`${asset.filename} thumbnail`} />
                      </div>
                      <span title={asset.filename}>{asset.filename}</span>
                      <StatusPill status={asset.status} />
                    </button>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="review-empty" role="status">No generated images ready for review yet.</div>
          )}
          {notGeneratedAssets.length > 0 ? (
            <details className="details-panel not-generated-panel">
              <summary>Not generated yet ({notGeneratedAssets.length})</summary>
              <div className="not-generated-list">
                {notGeneratedAssets.map((asset) => (
                  <div className="queue-row" key={asset.assetRequestId}>
                    <span title={asset.filename}>{asset.filename}</span>
                    <StatusPill status={asset.status} />
                  </div>
                ))}
              </div>
            </details>
          ) : null}
        </div>
        {selected ? (
          <article className="preview-panel">
            <div className="large-preview">
              {hasGeneratedImage(selected) ? <img src={selected.imageUrl ?? selected.filePath} alt={`${selected.filename} generated preview`} /> : selected.filename.slice(0, 2).toUpperCase()}
            </div>
            <h2>{selected.filename}</h2>
            <div className="version-meta">
              <span>Version v{selected.version ?? 1}</span>
              <span>{selected.actionType === "refine" ? "refined" : selected.actionType === "regenerate" ? "regenerated" : "generated"}</span>
              {selected.providerId ? <span>{selected.providerId}{selected.model ? ` / ${selected.model}` : ""}</span> : null}
            </div>
            {previousVariant ? <p className="lineage-note">Derived from v{previousVariant.version ?? 1}</p> : null}
            {variants.length > 1 ? (
              <div className="variant-strip" aria-label="Variants for selected asset">
                <span>Variants</span>
                {variants.map((variant) => {
                  const variantId = variant.candidateId ?? variant.assetRequestId;
                  return (
                    <button
                      className={variantId === (selected.candidateId ?? selected.assetRequestId) ? "variant-chip active" : "variant-chip"}
                      key={variantId}
                      onClick={() => onSelect(variantId)}
                    >
                      v{variant.version ?? 1}
                    </button>
                  );
                })}
              </div>
            ) : null}
            <div className="decision-actions">
              <button className="primary" onClick={() => onDecision(selected, "approved")}>Approve</button>
              <button className="secondary" onClick={() => setRefineOpen(true)}>Refine</button>
              {selected.candidateId ? <button className="secondary" onClick={() => onDownloadCandidate(selected.candidateId!, `${selected.filename}.v${selected.version ?? 1}.png`)}>Download</button> : null}
              <button className="secondary" onClick={() => onRegenerate(selected.candidateId ?? selected.assetRequestId)}>Regenerate</button>
              <button className="ghost" onClick={() => onDecision(selected, "rejected")}>Reject</button>
            </div>
            {variants.length > 1 ? (
              <button className="ghost compare-toggle" onClick={() => {
                setCompareLeftId((previousVariant ?? variants[0])?.candidateId ?? (previousVariant ?? variants[0])?.assetRequestId ?? "");
                setCompareRightId(selected.candidateId ?? selected.assetRequestId);
                setCompareOpen((open) => !open);
              }}>
                Compare variants
              </button>
            ) : null}
            {actionError ? <p className="file-error" role="alert">{actionError}</p> : null}
            {actionMessage ? <p className="download-success" role="status">{actionMessage}</p> : null}
            {compareOpen && variants.length > 1 && leftCompare && rightCompare ? (
              <section className="variant-compare" aria-label="Compare variants">
                <label>
                  <span>Left</span>
                  <select value={leftCompare.candidateId ?? leftCompare.assetRequestId} onChange={(event) => setCompareLeftId(event.target.value)}>
                    {variants.map((variant) => <option key={variant.candidateId ?? variant.assetRequestId} value={variant.candidateId ?? variant.assetRequestId}>v{variant.version ?? 1}</option>)}
                  </select>
                </label>
                <label>
                  <span>Right</span>
                  <select value={rightCompare.candidateId ?? rightCompare.assetRequestId} onChange={(event) => setCompareRightId(event.target.value)}>
                    {variants.map((variant) => <option key={variant.candidateId ?? variant.assetRequestId} value={variant.candidateId ?? variant.assetRequestId}>v{variant.version ?? 1}</option>)}
                  </select>
                </label>
                <div className="variant-compare-grid">
                  {[leftCompare, rightCompare].map((variant) => (
                    <article key={variant.candidateId ?? variant.assetRequestId}>
                      <img src={variant.imageUrl ?? variant.filePath} alt={`${variant.filename} v${variant.version ?? 1}`} />
                      <strong>v{variant.version ?? 1}</strong>
                      <button className="secondary" onClick={() => onDecision(variant, "approved")}>Approve this version</button>
                    </article>
                  ))}
                </div>
              </section>
            ) : null}
            <details className="details-panel">
              <summary>Details</summary>
              <p><strong>Original prompt:</strong> {selected.originalPrompt ?? selected.prompt}</p>
              {selected.editRequest ? <p><strong>Edit request:</strong> {selected.editRequest}</p> : null}
              {selected.synthesizedEditPrompt ? <p><strong>Edit prompt:</strong> {selected.synthesizedEditPrompt}</p> : null}
              {selected.refinementMode ? <p><strong>Refinement mode:</strong> {selected.refinementMode.replace(/_/gu, " ")}</p> : null}
            </details>
          </article>
        ) : null}
      </div>
      {selected && refineOpen ? (
        <RefineDialog
          asset={selected}
          onClose={() => setRefineOpen(false)}
          onSubmit={(request) => {
            onRefine(selected, request);
            setRefineOpen(false);
          }}
        />
      ) : null}
    </section>
  );
}

function RefineDialog({
  asset,
  onClose,
  onSubmit
}: {
  asset: AssetRequest;
  onClose: () => void;
  onSubmit: (request: ReviewRefineRequest) => void;
}) {
  const [structuredEdits, setStructuredEdits] = React.useState<StructuredRefinementFields>({});
  const [freeform, setFreeform] = React.useState("");
  const [preserveComposition, setPreserveComposition] = React.useState(true);
  const [preserveSubject, setPreserveSubject] = React.useState(true);
  const [preserveStyle, setPreserveStyle] = React.useState(true);
  const [preserveLayout, setPreserveLayout] = React.useState(true);
  const [error, setError] = React.useState("");
  const editRequest = buildUserEditRequest(structuredEdits, freeform);

  const updateStructured = (key: keyof StructuredRefinementFields, value: string | boolean) => {
    setStructuredEdits((current) => ({ ...current, [key]: value || undefined }));
  };

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <section className="refine-dialog" role="dialog" aria-modal="true" aria-labelledby="refine-title" onClick={(event) => event.stopPropagation()}>
        <div>
          <span className="overline">Refine v{asset.version ?? 1}</span>
          <h2 id="refine-title">Edit selected image</h2>
          <p>Preserve composition, style and layout unless the request says otherwise.</p>
        </div>
        <div className="refine-control-grid">
          <label>Color mood<input value={structuredEdits.colorMood ?? ""} onChange={(event) => updateStructured("colorMood", event.target.value)} placeholder="candy green, warmer, darker" /></label>
          <label>Shape<input value={structuredEdits.shape ?? ""} onChange={(event) => updateStructured("shape", event.target.value)} placeholder="rounder, sharper, softer" /></label>
          <label>Font style<select value={structuredEdits.fontStyle ?? ""} onChange={(event) => updateStructured("fontStyle", event.target.value)}>
            <option value="">No change</option><option>More elegant font</option><option>Bolder font</option><option>Cleaner sans-serif</option><option>Retro display font</option>
          </select></label>
          <label>Text color<input value={structuredEdits.textColor ?? ""} onChange={(event) => updateStructured("textColor", event.target.value)} placeholder="yellow, white, neon blue" /></label>
          <label>Glow intensity<select value={structuredEdits.glowIntensity ?? ""} onChange={(event) => updateStructured("glowIntensity", event.target.value)}>
            <option value="">No change</option><option>Weaker glow</option><option>Stronger glow</option><option>Remove glow</option>
          </select></label>
          <label>Text size<select value={structuredEdits.textSize ?? ""} onChange={(event) => updateStructured("textSize", event.target.value)}>
            <option value="">No change</option><option>Slightly larger text</option><option>Slightly smaller text</option><option>Improve title readability</option>
          </select></label>
          <label>Text position<select value={structuredEdits.textPosition ?? ""} onChange={(event) => updateStructured("textPosition", event.target.value)}>
            <option value="">No change</option><option>Move text slightly higher</option><option>Move text slightly lower</option><option>Center title better</option>
          </select></label>
          <label>Logo position<select value={structuredEdits.logoPosition ?? ""} onChange={(event) => updateStructured("logoPosition", event.target.value)}>
            <option value="">No change</option><option>Move logo slightly left</option><option>Move logo slightly right</option><option>Move logo slightly higher</option>
          </select></label>
          <label>Contrast / brightness<select value={structuredEdits.contrastBrightness ?? ""} onChange={(event) => updateStructured("contrastBrightness", event.target.value)}>
            <option value="">No change</option><option>Increase contrast</option><option>Reduce contrast</option><option>Make image brighter</option><option>Make image darker</option>
          </select></label>
          <label>Background intensity<select value={structuredEdits.backgroundIntensity ?? ""} onChange={(event) => updateStructured("backgroundIntensity", event.target.value)}>
            <option value="">No change</option><option>Softer background</option><option>Stronger background</option><option>Cleaner composition</option>
          </select></label>
        </div>
        <label className="checkbox-line"><input type="checkbox" checked={Boolean(structuredEdits.polishReadability)} onChange={(event) => updateStructured("polishReadability", event.target.checked)} />General polish and stronger readability</label>
        <div className="quick-chip-row" aria-label="Quick refinement ideas">
          {["More vibrant", "Softer colors", "More contrast", "Rounder", "Cleaner text", "Different font", "Less glow", "More glow", "More premium", "More playful"].map((chip) => (
            <button className="filter-chip" type="button" key={chip} onClick={() => setFreeform((current) => [...current.trim() ? [current.trim()] : [], chip].join("; "))}>{chip}</button>
          ))}
        </div>
        <textarea value={freeform} onChange={(event) => setFreeform(event.target.value)} placeholder="Describe what you want changed..." aria-label="Freeform edit request" />
        <div className="preserve-toggles">
          <label><input type="checkbox" checked={preserveComposition} onChange={(event) => setPreserveComposition(event.target.checked)} />Keep composition</label>
          <label><input type="checkbox" checked={preserveSubject} onChange={(event) => setPreserveSubject(event.target.checked)} />Keep subject</label>
          <label><input type="checkbox" checked={preserveStyle} onChange={(event) => setPreserveStyle(event.target.checked)} />Keep style</label>
          <label><input type="checkbox" checked={preserveLayout} onChange={(event) => setPreserveLayout(event.target.checked)} />Keep layout</label>
        </div>
        {error ? <p className="file-error" role="alert">{error}</p> : null}
        <div className="decision-actions">
          <button className="ghost" onClick={onClose}>Cancel</button>
          <button className="primary" onClick={() => {
            if (!editRequest.trim()) {
              setError("Enter at least one edit request.");
              return;
            }
            onSubmit({
              originalPrompt: asset.originalPrompt ?? asset.prompt,
              editRequest,
              userEditRequest: editRequest,
              structuredEdits,
              preserveComposition,
              preserveSubject,
              preserveStyle,
              preserveLayout
            });
          }}>Generate refined preview</button>
        </div>
      </section>
    </div>
  );
}

function getVariantGroupKey(asset: AssetRequest): string {
  return asset.assetRequestId || asset.filename;
}

export function buildUserEditRequest(structuredEdits: StructuredRefinementFields, freeform: string): string {
  const structured = [
    structuredEdits.colorMood ? `Color mood: ${structuredEdits.colorMood}` : "",
    structuredEdits.shape ? `Shape: ${structuredEdits.shape}` : "",
    structuredEdits.fontStyle,
    structuredEdits.textColor ? `Text color: ${structuredEdits.textColor}` : "",
    structuredEdits.glowIntensity,
    structuredEdits.textSize,
    structuredEdits.textPosition,
    structuredEdits.logoPosition,
    structuredEdits.contrastBrightness,
    structuredEdits.backgroundIntensity,
    structuredEdits.polishReadability ? "General polish and stronger readability" : ""
  ].filter(Boolean);
  return [...structured, freeform.trim()].filter(Boolean).join("; ");
}

function ExportStep({
  approvedCount,
  generatedCount,
  totalAssetCount,
  exportableAssetCount,
  includeUnreviewed,
  folderName,
  exporting,
  exportResult,
  exportError,
  canvaStatus,
  canvaExporting,
  canvaExportResult,
  canvaError,
  onIncludeUnreviewedChange,
  onFolderNameChange,
  onExport,
  onOpenExportFolder,
  onConnectCanva,
  onDisconnectCanva,
  onExportToCanva
}: {
  approvedCount: number;
  generatedCount: number;
  totalAssetCount: number;
  exportableAssetCount: number;
  includeUnreviewed: boolean;
  folderName: string;
  exporting: boolean;
  exportResult?: ExportResponse;
  exportError: string;
  canvaStatus?: CanvaConnectionStatus;
  canvaExporting: boolean;
  canvaExportResult?: CanvaExportResponse;
  canvaError: string;
  onIncludeUnreviewedChange: (include: boolean) => void;
  onFolderNameChange: (folderName: string) => void;
  onExport: () => void;
  onOpenExportFolder: (exportId: string) => void;
  onConnectCanva: () => void;
  onDisconnectCanva: () => void;
  onExportToCanva: () => void;
}) {
  return (
    <section className="focus-screen" aria-labelledby="export-title">
      <div className="decision-card compact">
        <span className="overline">Export</span>
        <h1 id="export-title">Export approved assets</h1>
        <p>{approvedCount} approved assets - {generatedCount} of {totalAssetCount} assets generated - exports to repo/exports</p>
        <label className="export-folder-field">
          <span>Image folder name</span>
          <input
            value={folderName}
            onChange={(event) => onFolderNameChange(event.currentTarget.value)}
            placeholder="Auto name from batch content"
            maxLength={120}
          />
        </label>
        <label className="approved-only">
          <input
            type="checkbox"
            checked={includeUnreviewed}
            onChange={(event) => onIncludeUnreviewedChange(event.currentTarget.checked)}
          />
          Include unreviewed
        </label>
        <div className="export-destinations">
          <div className="export-destination-card">
            <span className="overline">Local files</span>
            <h2>Download to this computer</h2>
            <p>Creates an image folder and manifest under repo/exports.</p>
            <button className="primary screen-primary" disabled={exporting || exportableAssetCount === 0 || generatedCount === 0} onClick={onExport}>
              {exporting ? "Exporting..." : "Export approved images"}
            </button>
            {exportError ? <p className="file-error" role="alert">{exportError}</p> : null}
            {exportResult ? (
              <div className="export-result" aria-live="polite">
                <strong>Export complete</strong>
                <p>{exportResult.exportedCount} exported{exportResult.skippedCount > 0 ? ` - ${exportResult.skippedCount} skipped` : ""}</p>
                <p>Destination: {exportResult.outputDir}</p>
                <small>Manifest: {exportResult.manifestPath}</small>
                <button className="ghost screen-primary" onClick={() => onOpenExportFolder(exportResult.exportId)}>Open export folder</button>
              </div>
            ) : null}
          </div>
          <div className="export-destination-card canva-card">
            <span className="overline">Canva</span>
            <h2>Send directly to Canva</h2>
            <p>{canvaStatus?.message ?? "Checking Canva connection..."}</p>
            {!canvaStatus?.configured ? (
              <>
                <button className="secondary screen-primary" disabled>Canva setup required</button>
                {canvaStatus?.redirectUri ? <small>Redirect URL: {canvaStatus.redirectUri}</small> : null}
              </>
            ) : canvaStatus.connected ? (
              <>
                <div className="canva-account-row">
                  <strong>{canvaStatus.displayName ?? "Canva account connected"}</strong>
                  <button className="ghost" type="button" onClick={onDisconnectCanva}>Disconnect</button>
                </div>
                <button className="primary screen-primary" disabled={canvaExporting || exportableAssetCount === 0 || generatedCount === 0} onClick={onExportToCanva}>
                  {canvaExporting ? "Sending to Canva..." : "Export approved images to Canva"}
                </button>
              </>
            ) : (
              <>
                <button className="canva-connect-button screen-primary" type="button" onClick={onConnectCanva}>Connect Canva account</button>
                <small>On Canva's sign-in page, choose Continue with Google for the quickest setup.</small>
              </>
            )}
            {canvaError ? <p className="file-error" role="alert">{canvaError}</p> : null}
            {canvaExportResult ? (
              <div className="export-result" aria-live="polite">
                <strong>Canva export complete</strong>
                <p>{canvaExportResult.exportedCount} uploaded{canvaExportResult.failedCount > 0 ? ` - ${canvaExportResult.failedCount} failed` : ""}</p>
                <a href="https://www.canva.com/projects" target="_blank" rel="noreferrer">Open Canva Projects</a>
              </div>
            ) : null}
          </div>
        </div>
        <details className="details-panel">
          <summary>Advanced export rules</summary>
          <p>Metadata JSON and spritesheet options stay here until needed.</p>
        </details>
      </div>
    </section>
  );
}

function SettingsStep({ providers, statuses, onRefresh }: { providers: ProviderRecord[]; statuses: ProviderStatus[]; onRefresh: () => void }) {
  const statusById = new Map(statuses.map((status) => [status.providerId, status]));
  return (
    <section className="focus-screen" aria-labelledby="settings-title">
      <div className="decision-card compact">
        <span className="overline">Settings</span>
        <h1 id="settings-title">Provider settings</h1>
        <div className="decision-actions">
          <button className="secondary" type="button" onClick={onRefresh}>Refresh provider status</button>
        </div>
        {providers.map((provider) => {
          const status = statusById.get(provider.providerId as ApiProviderId);
          const label = status?.status ?? provider.readinessStatus ?? provider.capabilityStatus;
          return (
            <div className="settings-provider" key={provider.providerId}>
              <strong>{provider.displayName}: {label}</strong>
              <p>{status?.message ?? provider.readinessMessage ?? "Provider has not been probed in this session."}</p>
              <small>{provider.modelIds[0]}{status?.lastCheckedAt ? ` - checked ${status.lastCheckedAt}` : ""}</small>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function StatusPill({ status }: { status: AssetStatus }) {
  return <span className={`status-pill ${status}`}>{status}</span>;
}
