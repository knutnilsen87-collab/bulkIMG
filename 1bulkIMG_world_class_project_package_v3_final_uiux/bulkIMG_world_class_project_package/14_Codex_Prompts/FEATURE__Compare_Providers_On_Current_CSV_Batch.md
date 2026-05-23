# Codex Prompt — Compare Providers on Current CSV Batch

You are Codex working in the bulkIMG repository.

## Mission
Implement the production-grade “Compare Providers on This Batch” feature. This feature runs the same exact prompt from the imported CSV through multiple selected image providers, generates one image from each provider, displays the results side by side, lets the user choose the best provider, and applies the chosen provider strategy to the full batch.

## Non-negotiable product rule
In compare mode, the application must use the prompt exactly as it appears in the CSV row after parsing. Do not add style prefixes, suffixes, negative prompts, provider-specific prompt rewriting, cleanup, translation, hidden prompt engineering, or any automatic augmentation.

Only allow prompt transformation when there is an explicit advanced PromptTransform object, explicit user consent, and visible audit metadata. Default compare mode is exact CSV prompt passthrough.

## Required implementation
Build the feature end to end:
1. UI entry point after CSV validation: “Compare Providers on This Batch”.
2. Provider multi-select with credentials/capability status.
3. Sample mode selector:
   - first valid prompt
   - random N prompts with stored seed
   - selected rows
   - one prompt per category
   - stratified category/section sample
4. Preflight validation:
   - CSV loaded and valid
   - at least two providers selected
   - credentials valid
   - model capabilities compatible
   - output path writable
   - sample resolves at least one prompt
5. Compare run creation:
   - persist CompareRun
   - persist CompareResult records/jobs
   - create exactly prompts × providers jobs
6. Worker execution:
   - imageCount = 1
   - same prompt for all providers in a prompt group
   - same aspect ratio unless preflight rejects unsupported provider
   - route through provider abstraction only
7. Artifact output:
   - deterministic compare_runs/{compare_run_id}/... folder structure
   - prompt.txt
   - prompt_metadata.json
   - provider_request.json
   - provider_response.json
   - image file
   - thumbnail
   - verification.json
8. Verification:
   - image exists
   - image readable
   - dimensions captured
   - prompt hash stored
   - prompt exactness verified
9. UI gallery:
   - one group per sampled prompt
   - one provider card per provider
   - show success and failure cards
   - choose winner per prompt
   - choose category winner if categories exist
   - choose whole-batch winner
10. Apply strategy:
   - create ProviderStrategy
   - strategy references compare run
   - user confirms before applying
   - generation batch uses selected provider strategy
11. Reopen history:
   - list compare runs
   - reopen compare run
   - reconstruct side-by-side gallery and decisions
12. Retry:
   - retry failed provider result
   - retry all failed results

## Architecture requirements
Respect clean ownership:
- UI layer owns screens and interactions only.
- Application/service layer owns compare orchestration.
- Provider layer owns provider SDK calls behind shared adapter interface.
- Worker layer owns queue execution and retries.
- DB/persistence layer owns CompareRun, CompareResult, CompareDecision and ProviderStrategy.
- File/artifact layer owns deterministic output writing.
- Verification layer owns file and prompt exactness verification.

Do not:
- call provider SDKs directly from UI
- put provider-specific branches in gallery components
- duplicate provider abstractions
- create broad helpers/misc files
- store raw API keys in renderer state/logs/manifests
- mark compare result successful before file verification

## Data model to add
Add migrations/models/repositories for:
- compare_runs
- compare_results
- compare_decisions
- provider_strategies
- compare_result_attempts if the existing job/attempt model does not already cover retries

Fields must include the required fields from:
- 02_Product/Provider_Comparison_Current_CSV_Batch.md
- 04_Technical/Compare_Providers_Architecture.md

## Tests required
Add automated tests for:
1. exact prompt passthrough
2. no hidden prompt augmentation
3. first/random/selected/category/stratified sampling
4. at least two providers required
5. provider preflight capability checks
6. prompts × providers job count
7. partial provider failure preserves successful cards
8. winner decision persistence
9. category strategy fallback
10. apply provider strategy to batch
11. reopen compare session
12. retry failed provider result
13. file verification required before success

## Acceptance criteria
- User imports a CSV and validates it.
- User can start Compare Providers on This Batch.
- User must select at least two providers.
- App sends the exact same CSV prompt to all selected providers.
- App generates one image per selected provider per sampled prompt.
- App shows results side by side.
- Failed providers appear as failure cards.
- User can select winner.
- User can apply winner as full-batch provider strategy.
- Comparison session persists and can be reopened.
- Tests pass.
- Lint/typecheck pass.
- Repo health is preserved.

## Verification to run
Run:
- package manager install if needed
- lint
- typecheck
- unit tests
- integration tests for compare workflow
- relevant UI/e2e tests

## Final response format
Report:
- files changed
- behavior added
- tests run
- verification result
- unresolved risks
- repo health verdict: improved/preserved/degraded
