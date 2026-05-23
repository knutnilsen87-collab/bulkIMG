# Compare Providers Technical Architecture

## Ownership boundaries
The provider comparison feature must be implemented across clear layers:

- UI layer: setup screens, comparison gallery, winner controls
- application layer: compare workflow orchestration
- provider layer: normalized provider calls only
- worker layer: queue execution and retries
- persistence layer: compare sessions, results, decisions and provider strategies
- file layer: deterministic artifact writing
- verification layer: file verification and prompt exactness checks

No UI component may call a provider SDK directly.
No provider adapter may write to SQLite directly.
No worker may mutate prompt text unless it receives an explicit PromptTransform object.

## Core services

### CompareWorkflowService
Responsibilities:
- create compare run
- validate preflight
- resolve sample rows
- create compare jobs
- start/pause/cancel/retry compare work
- aggregate results
- apply provider strategy

### CompareSamplingService
Responsibilities:
- first valid prompt
- random N prompts with stored seed
- selected rows
- one per category
- stratified category/section sample
- deterministic replay of prior samples

### PromptExactnessService
Responsibilities:
- compute prompt hash
- verify provider prompt equals CSV prompt when prompt_policy = exact_csv_passthrough
- block hidden prompt augmentation
- record transform metadata only when explicit transform exists

### CompareDecisionService
Responsibilities:
- record prompt winner
- record category winner
- record batch winner
- supersede prior decisions immutably
- create provider strategy from decisions

### CompareArtifactService
Responsibilities:
- create compare output folder
- write prompt.txt
- write provider_request.json
- write provider_response.json
- write image file
- write thumbnail
- write verification.json
- write compare manifest

## Provider request contract in compare mode
```ts
type CompareGenerateRequest = {
  compareRunId: string;
  compareResultId: string;
  providerId: string;
  modelId: string;
  assetRequestId: string;
  sourceRowNumber: number;
  filename: string;
  prompt: string;
  promptPolicy: "exact_csv_passthrough" | "explicit_user_transform";
  promptTransformId?: string;
  imageCount: 1;
  aspectRatio: string;
  outputIntent: "provider_comparison";
};
```

## Provider result contract in compare mode
```ts
type CompareGenerateResult = {
  compareResultId: string;
  providerId: string;
  modelId: string;
  status: "success" | "failed";
  imagePath?: string;
  thumbnailPath?: string;
  providerRequestJsonPath: string;
  providerResponseJsonPath?: string;
  normalizedError?: ProviderError;
  generationTimeMs: number;
  estimatedCost?: number;
  actualCost?: number;
  promptHash: string;
  fileVerified: boolean;
};
```

## Job creation rules
For P selected prompts and N selected providers, create exactly P × N compare jobs.

Each job must:
- use imageCount = 1
- use same aspect ratio for all providers where supported
- preserve exact prompt
- share compare_run_id
- produce one visible result card

## Capability normalization
Before running comparison:
- query provider capabilities
- ensure selected aspect ratio is supported or warn user
- do not silently change aspect ratio per provider
- if a provider cannot support selected settings, mark it unavailable before start

## Credential validation
Preflight must validate:
- provider credential exists
- credential can be probed
- model is available
- required permissions exist
- provider is not disabled

## Partial failure behavior
Comparison is evidence collection. One provider failure must not fail the entire comparison unless all providers fail for all prompts.

Rules:
- all results failed -> compare run failed
- at least one success and one failure -> completed_with_failures
- all success -> completed
- canceled by user -> canceled

## Reopen behavior
A reopened compare session must reconstruct:
- selected CSV snapshot
- sampled rows
- prompt groups
- provider cards
- image paths
- failure cards
- winner decisions
- provider strategy

## Apply strategy behavior
Applying a strategy must not start generation automatically unless user explicitly confirms.
It must update the batch generation configuration with:
- selected provider strategy id
- source compare run id
- strategy scope
- prompt exactness policy

## Tests required
- unit: sampling service
- unit: prompt exactness service
- unit: decision superseding
- unit: provider strategy generation
- integration: compare run creates P×N jobs
- integration: provider failure preserves other result cards
- integration: reopen compare session
- integration: apply provider strategy to batch
- e2e: import CSV -> compare providers -> choose winner -> apply strategy

## Repo-health requirements
- provider comparison domain logic must not live in UI components
- no duplicate provider abstraction
- no provider-specific branching in comparison gallery
- no broad helpers folder
- all new types must be canonical
- persistence migrations must be reversible where applicable
