import { createHash, randomUUID } from "node:crypto";

export type Id = string;

export type PromptPolicy = "exact_csv_passthrough" | "explicit_user_transform";
export type CompareRunStatus =
  | "draft"
  | "preflight_validating"
  | "ready"
  | "running"
  | "paused"
  | "canceling"
  | "canceled"
  | "completed"
  | "completed_with_failures"
  | "failed"
  | "archived";
export type CompareResultStatus =
  | "queued"
  | "provider_calling"
  | "provider_returned"
  | "writing_file"
  | "verifying_file"
  | "thumbnailing"
  | "success"
  | "failed"
  | "skipped"
  | "canceled";
export type GenerationJobStatus =
  | "pending"
  | "validating"
  | "generating"
  | "success"
  | "failed"
  | "skipped"
  | "needs_review"
  | "approved"
  | "rejected";
export type ReviewDecisionValue = "approved" | "rejected" | "favorite" | "needs_edit";
export type DecisionScope = "prompt" | "category" | "batch" | "row";
export type ProviderStrategyType = "whole_batch" | "category" | "manual_rows";
export type ProviderErrorCode =
  | "provider_auth_error"
  | "provider_rate_limit"
  | "provider_capability_error"
  | "provider_safety_block"
  | "provider_timeout"
  | "provider_generation_error"
  | "provider_unavailable"
  | "provider_unknown_error";

export type Project = {
  projectId: Id;
  name: string;
  workspacePath: string;
  createdAt: string;
  updatedAt: string;
};

export type SourceFile = {
  sourceFileId: Id;
  projectId: Id;
  originalPath?: string;
  snapshotPath: string;
  contentHash: string;
  rowCount: number;
  validationStatus: "ready" | "warnings" | "blocked";
  importedAt: string;
};

export type AssetRequest = {
  assetRequestId: Id;
  projectId: Id;
  sourceFileId: Id;
  sourceRowNumber: number;
  filename: string;
  prompt: string;
  section?: string;
  category?: string;
  tags: string[];
  status: "ready" | "warning" | "blocked" | "generated" | "approved" | "rejected";
  issues: ValidationIssue[];
  createdAt: string;
};

export type ValidationIssue = {
  severity: "warning" | "blocked";
  code:
    | "missing_prompt"
    | "missing_filename"
    | "invalid_filename"
    | "duplicate_filename"
    | "duplicate_prompt"
    | "prompt_too_long"
    | "output_exists";
  message: string;
};

export type ProviderRecord = {
  providerId: Id;
  displayName: string;
  modelIds: string[];
  enabled: boolean;
  credentialStatus: "missing" | "valid" | "invalid" | "not_required";
  capabilityStatus: "unknown" | "ready" | "unsupported";
  supportedAspectRatios: string[];
  estimatedCostPerImage?: number;
  limitationNotes?: string[];
  lastProbeAt?: string;
};

export type ProviderError = {
  code: ProviderErrorCode;
  message: string;
  retryable: boolean;
  redactedDetails?: Record<string, unknown>;
};

export type ProviderCapabilities = {
  providerId: Id;
  modelIds: string[];
  supportedAspectRatios: string[];
  supportsTransparentBackground: boolean;
  estimatedCostPerImage?: number;
};

export type CredentialProbeInput = {
  providerId: Id;
  credentialRef?: string;
};

export type CredentialProbeResult =
  | { ok: true; providerId: Id; checkedAt: string }
  | { ok: false; providerId: Id; checkedAt: string; error: ProviderError };

export type GenerateImageInput = {
  runId: Id;
  jobId: Id;
  providerId: Id;
  modelId: string;
  assetRequestId: Id;
  sourceRowNumber: number;
  filename: string;
  prompt: string;
  promptPolicy: PromptPolicy;
  promptTransformId?: Id;
  imageCount: 1;
  aspectRatio: string;
  outputIntent: "provider_comparison" | "batch_generation" | "regeneration";
};

export type GenerateImageResult =
  | {
      status: "success";
      providerId: Id;
      modelId: string;
      imageBytes: Uint8Array;
      mimeType: "image/png";
      providerRequest: Record<string, unknown>;
      providerResponse: Record<string, unknown>;
      generationTimeMs: number;
      estimatedCost?: number;
      actualCost?: number;
    }
  | {
      status: "failed";
      providerId: Id;
      modelId: string;
      providerRequest: Record<string, unknown>;
      normalizedError: ProviderError;
      generationTimeMs: number;
      estimatedCost?: number;
      actualCost?: number;
    };

export type CompareRun = {
  compareRunId: Id;
  projectId: Id;
  sourceFileId: Id;
  csvSnapshotPath: string;
  sampleMode: SampleMode;
  sampleSeed?: string;
  selectedProviderIds: Id[];
  selectedModelIds: Record<Id, string>;
  selectedAssetRequestIds: Id[];
  aspectRatio: string;
  promptPolicy: PromptPolicy;
  promptTransformId?: Id;
  status: CompareRunStatus;
  estimatedCost?: number;
  actualCost?: number;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type CompareResult = {
  compareResultId: Id;
  compareRunId: Id;
  assetRequestId: Id;
  sourceRowNumber: number;
  filename: string;
  promptText: string;
  promptHash: string;
  providerId: Id;
  modelId: string;
  providerRequest: Record<string, unknown>;
  outputPath?: string;
  thumbnailPath?: string;
  status: CompareResultStatus;
  error?: ProviderError;
  durationMs?: number;
  estimatedCost?: number;
  actualCost?: number;
  fileVerified: boolean;
  qaStatus?: "passed" | "warning" | "failed";
  createdAt: string;
  updatedAt: string;
};

export type CompareDecision = {
  compareDecisionId: Id;
  compareRunId: Id;
  decisionScope: DecisionScope;
  assetRequestId?: Id;
  category?: string;
  section?: string;
  selectedProviderId: Id;
  selectedModelId: string;
  rationale?: string;
  decidedBy: string;
  decidedAt: string;
  supersedesDecisionId?: Id;
};

export type ProviderStrategy = {
  providerStrategyId: Id;
  projectId: Id;
  sourceFileId: Id;
  strategyType: ProviderStrategyType;
  defaultProviderId?: Id;
  defaultModelId?: string;
  categoryMapping: Record<string, { providerId: Id; modelId: string }>;
  rowMapping: Record<Id, { providerId: Id; modelId: string }>;
  sourceCompareRunId?: Id;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CandidateImage = {
  candidateId: Id;
  assetRequestId: Id;
  runId: Id;
  providerId: Id;
  modelId: string;
  filePath: string;
  fileHash: string;
  width: number;
  height: number;
  format: "png";
  hasAlpha: boolean;
  verificationStatus: "verified" | "failed";
  createdAt: string;
};

export type ReviewDecision = {
  reviewDecisionId: Id;
  candidateId: Id;
  assetRequestId: Id;
  decision: ReviewDecisionValue;
  reasonCodes: string[];
  note?: string;
  reviewer?: string;
  createdAt: string;
};

export type AssetVersion = {
  assetVersionId: Id;
  assetRequestId: Id;
  versionNumber: number;
  candidateId: Id;
  approvedFilePath: string;
  status: "selected" | "superseded" | "rejected";
  createdAt: string;
};

export type ExportPackage = {
  exportId: Id;
  projectId: Id;
  exportProfileId: "unity" | "godot" | "unreal" | "phaser" | "web" | "custom";
  status: "created" | "completed" | "failed";
  destinationPath: string;
  manifestPath?: string;
  fileCount: number;
  createdAt: string;
  completedAt?: string;
};

export type SampleMode =
  | { type: "first_valid" }
  | { type: "random_n"; count: number; seed: string }
  | { type: "selected_rows"; rowNumbers: number[] }
  | { type: "one_per_category"; maxCategories?: number }
  | { type: "stratified"; count: number; seed: string };

export type CsvImportResult = {
  sourceFile: SourceFile;
  assetRequests: AssetRequest[];
  summary: {
    totalRows: number;
    ready: number;
    warnings: number;
    blocked: number;
    categories: string[];
  };
};

export const nowIso = (): string => new Date().toISOString();
export const makeId = (prefix: string): Id => `${prefix}_${randomUUID()}`;
export const hashText = (value: string): string => createHash("sha256").update(value, "utf8").digest("hex");
export const hashBytes = (value: Uint8Array): string => createHash("sha256").update(value).digest("hex");

export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let current = "";
  let row: string[] = [];
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];
    if (char === '"' && next === '"') {
      current += '"';
      index += 1;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      row.push(current);
      current = "";
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(current);
      if (row.some((cell) => cell.trim().length > 0)) rows.push(row);
      row = [];
      current = "";
    } else {
      current += char ?? "";
    }
  }

  row.push(current);
  if (row.some((cell) => cell.trim().length > 0)) rows.push(row);

  const [headersRaw, ...dataRows] = rows;
  if (!headersRaw) return [];
  const headers = headersRaw.map((header) => header.trim());
  return dataRows.map((cells) =>
    Object.fromEntries(headers.map((header, index) => [header, cells[index]?.trim() ?? ""]))
  );
}

export function importCsvToAssetRequests(input: {
  projectId: Id;
  sourceFileId?: Id;
  snapshotPath: string;
  csvText: string;
  originalPath?: string;
}): CsvImportResult {
  const parsedRows = parseCsv(input.csvText);
  const sourceFileId = input.sourceFileId ?? makeId("src");
  const filenameCounts = new Map<string, number>();
  const promptCounts = new Map<string, number>();

  for (const row of parsedRows) {
    const filename = (row.filename ?? row.file ?? row.name ?? "").trim();
    const prompt = (row.prompt ?? row.description ?? "").trim();
    if (filename) filenameCounts.set(filename.toLowerCase(), (filenameCounts.get(filename.toLowerCase()) ?? 0) + 1);
    if (prompt) promptCounts.set(prompt, (promptCounts.get(prompt) ?? 0) + 1);
  }

  const assetRequests = parsedRows.map((row, index): AssetRequest => {
    const filename = (row.filename ?? row.file ?? row.name ?? "").trim();
    const prompt = (row.prompt ?? row.description ?? "").trim();
    const issues: ValidationIssue[] = [];

    if (!filename) issues.push({ severity: "blocked", code: "missing_filename", message: "Filename is required." });
    if (!prompt) issues.push({ severity: "blocked", code: "missing_prompt", message: "Prompt is required." });
    if (filename && /[<>:"/\\|?*\u0000-\u001F]/u.test(filename)) {
      issues.push({ severity: "blocked", code: "invalid_filename", message: "Filename contains invalid characters." });
    }
    if (filename && (filenameCounts.get(filename.toLowerCase()) ?? 0) > 1) {
      issues.push({ severity: "warning", code: "duplicate_filename", message: "Filename appears more than once." });
    }
    if (prompt && (promptCounts.get(prompt) ?? 0) > 1) {
      issues.push({ severity: "warning", code: "duplicate_prompt", message: "Prompt appears more than once." });
    }
    if (prompt.length > 1800) {
      issues.push({ severity: "warning", code: "prompt_too_long", message: "Prompt is unusually long." });
    }

    const hasBlocker = issues.some((issue) => issue.severity === "blocked");
    const hasWarning = issues.some((issue) => issue.severity === "warning");
    return {
      assetRequestId: makeId("asset"),
      projectId: input.projectId,
      sourceFileId,
      sourceRowNumber: index + 2,
      filename,
      prompt,
      section: optional(row.section),
      category: optional(row.category),
      tags: optional(row.tags)?.split(";").map((tag) => tag.trim()).filter(Boolean) ?? [],
      status: hasBlocker ? "blocked" : hasWarning ? "warning" : "ready",
      issues,
      createdAt: nowIso()
    };
  });

  const blocked = assetRequests.filter((asset) => asset.status === "blocked").length;
  const warnings = assetRequests.filter((asset) => asset.status === "warning").length;
  const ready = assetRequests.filter((asset) => asset.status === "ready").length;
  const categories = [...new Set(assetRequests.map((asset) => asset.category).filter((item): item is string => Boolean(item)))];
  const sourceFile: SourceFile = {
    sourceFileId,
    projectId: input.projectId,
    originalPath: input.originalPath,
    snapshotPath: input.snapshotPath,
    contentHash: hashText(input.csvText),
    rowCount: assetRequests.length,
    validationStatus: blocked > 0 ? "blocked" : warnings > 0 ? "warnings" : "ready",
    importedAt: nowIso()
  };

  return { sourceFile, assetRequests, summary: { totalRows: assetRequests.length, ready, warnings, blocked, categories } };
}

export function resolveSampleRows(assetRequests: AssetRequest[], sampleMode: SampleMode): AssetRequest[] {
  const valid = assetRequests.filter((asset) => asset.status !== "blocked" && asset.prompt && asset.filename);
  if (sampleMode.type === "first_valid") return valid.slice(0, 1);
  if (sampleMode.type === "selected_rows") {
    const wanted = new Set(sampleMode.rowNumbers);
    return valid.filter((asset) => wanted.has(asset.sourceRowNumber));
  }
  if (sampleMode.type === "one_per_category") {
    const byCategory = new Map<string, AssetRequest>();
    for (const asset of valid) {
      const category = asset.category ?? "uncategorized";
      if (!byCategory.has(category)) byCategory.set(category, asset);
    }
    return [...byCategory.values()].slice(0, sampleMode.maxCategories ?? Number.POSITIVE_INFINITY);
  }
  if (sampleMode.type === "random_n") return seededShuffle(valid, sampleMode.seed).slice(0, sampleMode.count);
  return seededShuffle(valid, sampleMode.seed)
    .sort((a, b) => `${a.category ?? ""}:${a.section ?? ""}`.localeCompare(`${b.category ?? ""}:${b.section ?? ""}`))
    .slice(0, sampleMode.count);
}

export function verifyPromptExactness(input: {
  sourcePrompt: string;
  providerPrompt: string;
  promptPolicy: PromptPolicy;
  promptTransformId?: string;
}): { ok: true; promptHash: string } | { ok: false; error: string } {
  if (input.promptPolicy === "exact_csv_passthrough" && input.providerPrompt !== input.sourcePrompt) {
    return { ok: false, error: "Exact CSV prompt passthrough was violated." };
  }
  if (input.promptPolicy === "explicit_user_transform" && !input.promptTransformId) {
    return { ok: false, error: "Prompt transform requires an explicit transform id." };
  }
  return { ok: true, promptHash: hashText(input.providerPrompt) };
}

export function createCompareRun(input: {
  projectId: Id;
  sourceFile: SourceFile;
  assetRequests: AssetRequest[];
  selectedProviderIds: Id[];
  selectedModelIds: Record<Id, string>;
  sampleMode: SampleMode;
  aspectRatio: string;
  promptPolicy?: PromptPolicy;
}): { run: CompareRun; selectedAssets: AssetRequest[] } {
  if (input.selectedProviderIds.length < 2) {
    throw new Error("At least two providers are required for comparison.");
  }
  const selectedAssets = resolveSampleRows(input.assetRequests, input.sampleMode);
  if (selectedAssets.length === 0) throw new Error("No valid prompt rows were selected for comparison.");
  const timestamp = nowIso();
  const run: CompareRun = {
    compareRunId: makeId("cmp"),
    projectId: input.projectId,
    sourceFileId: input.sourceFile.sourceFileId,
    csvSnapshotPath: input.sourceFile.snapshotPath,
    sampleMode: input.sampleMode,
    sampleSeed: "seed" in input.sampleMode ? input.sampleMode.seed : undefined,
    selectedProviderIds: input.selectedProviderIds,
    selectedModelIds: input.selectedModelIds,
    selectedAssetRequestIds: selectedAssets.map((asset) => asset.assetRequestId),
    aspectRatio: input.aspectRatio,
    promptPolicy: input.promptPolicy ?? "exact_csv_passthrough",
    status: "draft",
    createdAt: timestamp,
    updatedAt: timestamp
  };
  return { run, selectedAssets };
}

export function createCompareResults(run: CompareRun, selectedAssets: AssetRequest[]): CompareResult[] {
  const timestamp = nowIso();
  return selectedAssets.flatMap((asset) =>
    run.selectedProviderIds.map((providerId): CompareResult => {
      const exactness = verifyPromptExactness({
        sourcePrompt: asset.prompt,
        providerPrompt: asset.prompt,
        promptPolicy: run.promptPolicy,
        promptTransformId: run.promptTransformId
      });
      if (!exactness.ok) throw new Error(exactness.error);
      return {
        compareResultId: makeId("cmpr"),
        compareRunId: run.compareRunId,
        assetRequestId: asset.assetRequestId,
        sourceRowNumber: asset.sourceRowNumber,
        filename: asset.filename,
        promptText: asset.prompt,
        promptHash: exactness.promptHash,
        providerId,
        modelId: run.selectedModelIds[providerId] ?? "default",
        providerRequest: {},
        status: "queued",
        fileVerified: false,
        createdAt: timestamp,
        updatedAt: timestamp
      };
    })
  );
}

export function resolveCompareRunTerminalStatus(results: CompareResult[]): CompareRunStatus {
  const terminal = results.every((result) => ["success", "failed", "skipped", "canceled"].includes(result.status));
  if (!terminal) return "running";
  const successes = results.filter((result) => result.status === "success").length;
  if (successes === results.length) return "completed";
  if (successes > 0) return "completed_with_failures";
  return "failed";
}

export function chooseWinner(input: {
  existingDecisions: CompareDecision[];
  compareRunId: Id;
  decisionScope: DecisionScope;
  selectedProviderId: Id;
  selectedModelId: string;
  decidedBy: string;
  assetRequestId?: Id;
  category?: string;
  section?: string;
  rationale?: string;
}): CompareDecision {
  const superseded = input.existingDecisions.find(
    (decision) =>
      decision.compareRunId === input.compareRunId &&
      decision.decisionScope === input.decisionScope &&
      decision.assetRequestId === input.assetRequestId &&
      decision.category === input.category &&
      decision.section === input.section
  );
  return {
    compareDecisionId: makeId("decision"),
    compareRunId: input.compareRunId,
    decisionScope: input.decisionScope,
    assetRequestId: input.assetRequestId,
    category: input.category,
    section: input.section,
    selectedProviderId: input.selectedProviderId,
    selectedModelId: input.selectedModelId,
    rationale: input.rationale,
    decidedBy: input.decidedBy,
    decidedAt: nowIso(),
    supersedesDecisionId: superseded?.compareDecisionId
  };
}

export function createProviderStrategyFromDecisions(input: {
  projectId: Id;
  sourceFileId: Id;
  compareRunId: Id;
  decisions: CompareDecision[];
  fallbackProviderId: Id;
  fallbackModelId: string;
}): ProviderStrategy {
  const latest = latestDecisions(input.decisions);
  const batch = latest.find((decision) => decision.decisionScope === "batch");
  const categoryMapping: ProviderStrategy["categoryMapping"] = {};
  const rowMapping: ProviderStrategy["rowMapping"] = {};
  for (const decision of latest) {
    if (decision.decisionScope === "category" && decision.category) {
      categoryMapping[decision.category] = { providerId: decision.selectedProviderId, modelId: decision.selectedModelId };
    }
    if ((decision.decisionScope === "row" || decision.decisionScope === "prompt") && decision.assetRequestId) {
      rowMapping[decision.assetRequestId] = { providerId: decision.selectedProviderId, modelId: decision.selectedModelId };
    }
  }
  return {
    providerStrategyId: makeId("strategy"),
    projectId: input.projectId,
    sourceFileId: input.sourceFileId,
    strategyType: Object.keys(rowMapping).length > 0 ? "manual_rows" : Object.keys(categoryMapping).length > 0 ? "category" : "whole_batch",
    defaultProviderId: batch?.selectedProviderId ?? input.fallbackProviderId,
    defaultModelId: batch?.selectedModelId ?? input.fallbackModelId,
    categoryMapping,
    rowMapping,
    sourceCompareRunId: input.compareRunId,
    active: true,
    createdAt: nowIso(),
    updatedAt: nowIso()
  };
}

export function latestDecisions(decisions: CompareDecision[]): CompareDecision[] {
  const supersededIds = new Set(decisions.map((decision) => decision.supersedesDecisionId).filter(Boolean));
  return decisions.filter((decision) => !supersededIds.has(decision.compareDecisionId));
}

function seededShuffle<T>(items: T[], seed: string): T[] {
  let state = [...seed].reduce((acc, char) => acc + char.charCodeAt(0), 0) || 1;
  const random = (): number => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    const current = shuffled[index];
    const replacement = shuffled[swapIndex];
    if (current !== undefined && replacement !== undefined) {
      shuffled[index] = replacement;
      shuffled[swapIndex] = current;
    }
  }
  return shuffled;
}

function optional(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}
