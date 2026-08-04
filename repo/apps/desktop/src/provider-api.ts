export type ApiProviderId = "gemini" | "chatgpt" | "grok" | "leonardo" | "stability";
export type CompareSourceType = "csv" | "single_prompt" | "image_edit";

export type ProviderGenerationRequest = {
  providerIds: ApiProviderId[];
  prompt: string;
  sourceType?: CompareSourceType;
  compareRunId?: string;
  assetId?: string;
  filename?: string;
  displayName?: string;
  category?: string;
  csvRowNumber?: number;
};

export type ProviderGenerationResult = {
  providerId: ApiProviderId;
  status: "success" | "failed";
  model?: string;
  resultId?: string;
  runId?: string;
  candidateId?: string;
  imageUrl?: string;
  filePath?: string;
  error?: string;
  durationMs: number;
};

export type ProviderGenerationResponse = {
  results: ProviderGenerationResult[];
  reviewRunId?: string;
};

export type CompareResultPersistRequest = {
  compareRunId: string;
  sourceType?: CompareSourceType;
  assetId: string;
  filename: string;
  csvRowNumber?: number;
  prompt?: string;
  providerId: ApiProviderId;
  model: string;
  imageUrl: string;
};

export type CompareResultPersistResponse = {
  resultId: string;
  candidateId: string;
  imageUrl: string;
  filePath: string;
  downloadUrl: string;
  downloadedFilename: string;
};

export type ProviderStatus = {
  providerId: ApiProviderId;
  configured: boolean;
  ready: boolean;
  status: "missing_key" | "ready" | "key_present_unverified" | "failed_probe" | "quota_blocked";
  message: string;
  model: string;
  lastCheckedAt: string;
};

export type RuntimeAssetRequest = {
  assetRequestId: string;
  filename: string;
  prompt: string;
  category?: string;
  section?: string;
};

export type GenerationRunStatus = "queued" | "running" | "paused" | "completed" | "failed" | "cancelled" | "interrupted";
export type GeneratedCandidateStatus = "queued" | "generating" | "generated" | "failed" | "approved" | "rejected" | "exported" | "cancelled";
export type GeneratedCandidateActionType = "generate" | "regenerate" | "refine";

export type GenerationRun = {
  runId: string;
  sourceType?: CompareSourceType | "batch";
  displayName?: string;
  promptPreview?: string;
  compareRunId?: string;
  providerIds?: ApiProviderId[];
  selectedWinnerProviderId?: ApiProviderId;
  sourceName?: string;
  providerId: ApiProviderId;
  model: string;
  status: GenerationRunStatus;
  totalCount: number;
  queuedCount: number;
  runningCount: number;
  completedCount: number;
  failedCount: number;
  approvedCount: number;
  rejectedCount: number;
  exportedCount: number;
  outputDir: string;
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
  lastError?: string;
};

export type GeneratedCandidate = RuntimeAssetRequest & {
  candidateId: string;
  runId?: string;
  sourceType?: CompareSourceType | "batch" | "review" | "compare";
  sourceAssetId?: string;
  sourceFilename?: string;
  rootCandidateId?: string;
  version?: number;
  parentCandidateId?: string;
  actionType?: GeneratedCandidateActionType;
  originalPrompt?: string;
  userEditRequest?: string;
  editRequest?: string;
  synthesizedEditPrompt?: string;
  preserveComposition?: boolean;
  preserveStyle?: boolean;
  preserveLayout?: boolean;
  preserveSubject?: boolean;
  sourceImageUrl?: string;
  refinementMode?: "image_edit" | "image_reference" | "prompt_regenerate_fallback" | "provider_image_edit" | "prompt_preservation_fallback";
  providerId: ApiProviderId;
  model: string;
  status?: GeneratedCandidateStatus;
  imageUrl: string;
  filePath: string;
  durationMs: number;
  error?: string;
  reviewedAt?: string;
  exportedAt?: string;
  createdAt?: string;
  generatedAt: string;
};

export type StructuredRefinementFields = {
  colorMood?: string;
  shape?: string;
  fontStyle?: string;
  textColor?: string;
  glowIntensity?: string;
  textSize?: string;
  textPosition?: string;
  logoPosition?: string;
  contrastBrightness?: string;
  backgroundIntensity?: string;
  polishReadability?: boolean;
};

export type ReviewRefineRequest = {
  assetId?: string;
  providerId?: ApiProviderId;
  originalPrompt?: string;
  editRequest?: string;
  userEditRequest?: string;
  structuredEdits?: StructuredRefinementFields;
  preserveComposition?: boolean;
  preserveSubject?: boolean;
  preserveStyle?: boolean;
  preserveLayout?: boolean;
};

export type UploadedImageEditRequest = {
  filename: string;
  mimeType: "image/png" | "image/jpeg" | "image/webp";
  imageDataUrl: string;
  editRequest: string;
  providerId: ApiProviderId;
  preserveComposition?: boolean;
  preserveSubject?: boolean;
  preserveStyle?: boolean;
  preserveLayout?: boolean;
};

export type BatchJobItemStatus = "queued" | "generating" | "success" | "failed" | "cancelled";
export type BatchJobStatus = "queued" | "running" | "paused" | "completed" | "completed_with_failures" | "failed" | "cancelled" | "interrupted";

export type BatchJobItem = RuntimeAssetRequest & {
  status: BatchJobItemStatus;
  imageUrl?: string;
  filePath?: string;
  error?: string;
  startedAt?: string;
  completedAt?: string;
};

export type BatchJob = {
  jobId: string;
  providerId: ApiProviderId;
  model: string;
  status: BatchJobStatus;
  items: BatchJobItem[];
  candidates: GeneratedCandidate[];
  outputDir: string;
  startedAt: string;
  completedAt?: string;
  error?: string;
};

export type BatchStartRequest = {
  providerId: ApiProviderId;
  assets: RuntimeAssetRequest[];
  sourceName?: string;
};

export type BatchStartResponse = {
  job: BatchJob;
};

export type BatchActionRequest = {
  jobId: string;
};

export type ExportRequest = {
  runId?: string;
  candidateIds?: string[];
  candidates?: Array<GeneratedCandidate & { decision?: "approved" | "rejected" | "generated" }>;
  destinationPathOrToken?: string;
  folderName?: string;
  includeOnlyApproved?: boolean;
  includeUnreviewed?: boolean;
  approvedOnly?: boolean;
};

export type ChooseExportDestinationResponse = {
  cancelled: boolean;
  destinationPath?: string;
  destinationPathOrToken?: string;
};

export type ExportResponse = {
  exportId: string;
  outputDir: string;
  destinationPath: string;
  manifestPath: string;
  exportedCount: number;
  skippedCount: number;
  fileCount: number;
  files: string[];
};

export type CanvaConnectionStatus = {
  configured: boolean;
  connected: boolean;
  displayName?: string;
  redirectUri: string;
  message: string;
};

export type CanvaConnectResponse = {
  authorizationUrl: string;
};

export type CanvaExportResponse = {
  exportedCount: number;
  failedCount: number;
  assets: Array<{
    candidateId: string;
    filename: string;
    assetId?: string;
    status: "success" | "failed";
    error?: string;
  }>;
};

export type RunHistoryEvent = {
  eventId: string;
  runId: string;
  candidateId?: string;
  type: string;
  message: string;
  createdAt: string;
  exportId?: string;
  destinationPath?: string;
  manifestPath?: string;
  files?: string[];
};

export type CompareDownloadHistoryEvent = {
  eventId: string;
  actionType: "download_compare_result";
  compareRunId: string;
  sourceType?: CompareSourceType;
  assetId: string;
  csvRowNumber?: number;
  candidateId: string;
  compareResultId: string;
  providerId: ApiProviderId;
  originalFilename: string;
  downloadedFilename: string;
  downloadedAt: string;
};

export type GenerationRunDetail = {
  run: GenerationRun;
  candidates: GeneratedCandidate[];
  events: RunHistoryEvent[];
};

export type HistoryResponse = {
  runs: GenerationRun[];
  runSummaries?: RunHistorySummary[];
  compareDownloads?: CompareDownloadHistoryEvent[];
};

export type RunHistorySummary = {
  runId: string;
  displayName: string;
  sourceLabel: string;
  providerLabel: string;
  searchText?: string;
  thumbnailUrls: string[];
  latestExport?: {
    exportId?: string;
    destinationPath?: string;
    manifestPath?: string;
    files: string[];
    createdAt: string;
  };
};
