import type {
  AssetRequest,
  AssetVersion,
  CandidateImage,
  CompareDecision,
  CompareResult,
  CompareRun,
  ExportPackage,
  Id,
  Project,
  ProviderRecord,
  ProviderStrategy,
  ReviewDecision,
  SourceFile
} from "@bulkimg/domain";

export type BulkImgRepository = {
  saveProject(project: Project): Promise<void>;
  getProject(projectId: Id): Promise<Project | undefined>;
  saveSourceFile(sourceFile: SourceFile): Promise<void>;
  saveAssetRequests(assetRequests: AssetRequest[]): Promise<void>;
  listAssetRequests(sourceFileId: Id): Promise<AssetRequest[]>;
  saveProviders(providers: ProviderRecord[]): Promise<void>;
  listProviders(): Promise<ProviderRecord[]>;
  getProvider(providerId: Id): Promise<ProviderRecord | undefined>;
  saveCompareRun(run: CompareRun): Promise<void>;
  getCompareRun(compareRunId: Id): Promise<CompareRun | undefined>;
  listCompareRuns(projectId: Id): Promise<CompareRun[]>;
  saveCompareResults(results: CompareResult[]): Promise<void>;
  updateCompareResult(result: CompareResult): Promise<void>;
  listCompareResults(compareRunId: Id): Promise<CompareResult[]>;
  saveCompareDecision(decision: CompareDecision): Promise<void>;
  listCompareDecisions(compareRunId: Id): Promise<CompareDecision[]>;
  saveProviderStrategy(strategy: ProviderStrategy): Promise<void>;
  getActiveProviderStrategy(sourceFileId: Id): Promise<ProviderStrategy | undefined>;
  saveCandidate(candidate: CandidateImage): Promise<void>;
  listCandidates(assetRequestId?: Id): Promise<CandidateImage[]>;
  saveReviewDecision(decision: ReviewDecision): Promise<void>;
  listReviewDecisions(assetRequestId?: Id): Promise<ReviewDecision[]>;
  saveAssetVersion(version: AssetVersion): Promise<void>;
  listAssetVersions(assetRequestId: Id): Promise<AssetVersion[]>;
  saveExportPackage(exportPackage: ExportPackage): Promise<void>;
  listExportPackages(projectId: Id): Promise<ExportPackage[]>;
};

export class InMemoryBulkImgRepository implements BulkImgRepository {
  private projects = new Map<Id, Project>();
  private sourceFiles = new Map<Id, SourceFile>();
  private assetRequests = new Map<Id, AssetRequest>();
  private providers = new Map<Id, ProviderRecord>();
  private compareRuns = new Map<Id, CompareRun>();
  private compareResults = new Map<Id, CompareResult>();
  private compareDecisions = new Map<Id, CompareDecision>();
  private providerStrategies = new Map<Id, ProviderStrategy>();
  private candidates = new Map<Id, CandidateImage>();
  private reviewDecisions = new Map<Id, ReviewDecision>();
  private assetVersions = new Map<Id, AssetVersion>();
  private exportPackages = new Map<Id, ExportPackage>();

  async saveProject(project: Project): Promise<void> {
    this.projects.set(project.projectId, structuredClone(project));
  }

  async getProject(projectId: Id): Promise<Project | undefined> {
    return clone(this.projects.get(projectId));
  }

  async saveSourceFile(sourceFile: SourceFile): Promise<void> {
    this.sourceFiles.set(sourceFile.sourceFileId, structuredClone(sourceFile));
  }

  async saveAssetRequests(assetRequests: AssetRequest[]): Promise<void> {
    for (const asset of assetRequests) this.assetRequests.set(asset.assetRequestId, structuredClone(asset));
  }

  async listAssetRequests(sourceFileId: Id): Promise<AssetRequest[]> {
    return clone([...this.assetRequests.values()].filter((asset) => asset.sourceFileId === sourceFileId));
  }

  async saveProviders(providers: ProviderRecord[]): Promise<void> {
    for (const provider of providers) this.providers.set(provider.providerId, structuredClone(provider));
  }

  async listProviders(): Promise<ProviderRecord[]> {
    return clone([...this.providers.values()]);
  }

  async getProvider(providerId: Id): Promise<ProviderRecord | undefined> {
    return clone(this.providers.get(providerId));
  }

  async saveCompareRun(run: CompareRun): Promise<void> {
    this.compareRuns.set(run.compareRunId, structuredClone(run));
  }

  async getCompareRun(compareRunId: Id): Promise<CompareRun | undefined> {
    return clone(this.compareRuns.get(compareRunId));
  }

  async listCompareRuns(projectId: Id): Promise<CompareRun[]> {
    return clone([...this.compareRuns.values()].filter((run) => run.projectId === projectId));
  }

  async saveCompareResults(results: CompareResult[]): Promise<void> {
    for (const result of results) this.compareResults.set(result.compareResultId, structuredClone(result));
  }

  async updateCompareResult(result: CompareResult): Promise<void> {
    if (!this.compareResults.has(result.compareResultId)) {
      throw new Error(`Compare result not found: ${result.compareResultId}`);
    }
    this.compareResults.set(result.compareResultId, structuredClone(result));
  }

  async listCompareResults(compareRunId: Id): Promise<CompareResult[]> {
    return clone([...this.compareResults.values()].filter((result) => result.compareRunId === compareRunId));
  }

  async saveCompareDecision(decision: CompareDecision): Promise<void> {
    this.compareDecisions.set(decision.compareDecisionId, structuredClone(decision));
  }

  async listCompareDecisions(compareRunId: Id): Promise<CompareDecision[]> {
    return clone([...this.compareDecisions.values()].filter((decision) => decision.compareRunId === compareRunId));
  }

  async saveProviderStrategy(strategy: ProviderStrategy): Promise<void> {
    for (const existing of this.providerStrategies.values()) {
      if (existing.sourceFileId === strategy.sourceFileId && strategy.active) {
        this.providerStrategies.set(existing.providerStrategyId, { ...existing, active: false });
      }
    }
    this.providerStrategies.set(strategy.providerStrategyId, structuredClone(strategy));
  }

  async getActiveProviderStrategy(sourceFileId: Id): Promise<ProviderStrategy | undefined> {
    return clone([...this.providerStrategies.values()].find((strategy) => strategy.sourceFileId === sourceFileId && strategy.active));
  }

  async saveCandidate(candidate: CandidateImage): Promise<void> {
    this.candidates.set(candidate.candidateId, structuredClone(candidate));
  }

  async listCandidates(assetRequestId?: Id): Promise<CandidateImage[]> {
    const candidates = [...this.candidates.values()];
    return clone(assetRequestId ? candidates.filter((candidate) => candidate.assetRequestId === assetRequestId) : candidates);
  }

  async saveReviewDecision(decision: ReviewDecision): Promise<void> {
    this.reviewDecisions.set(decision.reviewDecisionId, structuredClone(decision));
  }

  async listReviewDecisions(assetRequestId?: Id): Promise<ReviewDecision[]> {
    const decisions = [...this.reviewDecisions.values()];
    return clone(assetRequestId ? decisions.filter((decision) => decision.assetRequestId === assetRequestId) : decisions);
  }

  async saveAssetVersion(version: AssetVersion): Promise<void> {
    this.assetVersions.set(version.assetVersionId, structuredClone(version));
  }

  async listAssetVersions(assetRequestId: Id): Promise<AssetVersion[]> {
    return clone([...this.assetVersions.values()].filter((version) => version.assetRequestId === assetRequestId));
  }

  async saveExportPackage(exportPackage: ExportPackage): Promise<void> {
    this.exportPackages.set(exportPackage.exportId, structuredClone(exportPackage));
  }

  async listExportPackages(projectId: Id): Promise<ExportPackage[]> {
    return clone([...this.exportPackages.values()].filter((item) => item.projectId === projectId));
  }
}

function clone<T>(value: T): T {
  return value === undefined ? value : structuredClone(value);
}
