# Provider Comparison for Current CSV Batch

## Purpose
This document defines the production-grade provider comparison workflow for bulkIMG. After a user imports a CSV batch, the application must let the user test representative prompts from that exact batch across multiple image generators, render the outputs side by side, and choose the provider or provider strategy that should be used for the full batch.

This is a core product capability, not an optional experiment. It prevents expensive full-batch mistakes, improves quality selection, and turns provider choice from guesswork into evidence-backed visual review.

## Non-negotiable rule: exact CSV prompt passthrough
In comparison mode, every selected provider must receive the prompt exactly as stored in the selected CSV row after CSV parsing/normalization only.

The application must not add:
- style prefixes
- suffixes
- hidden system prompt text
- negative prompts
- provider-specific prompt rewriting
- automatic “game asset” text
- background instructions
- quality boosters
- translation
- summarization
- cleanup beyond preserving the literal CSV prompt value

Prompt augmentation is allowed only when the user explicitly enables a named advanced transform. When enabled, the UI must show:
- original prompt
- transform name
- transformed prompt
- provider prompt actually sent
- audit record of user consent

Default compare mode must always be exact passthrough.

## Core user outcome
The user can answer:
1. Which image generator produces the best style for this CSV batch?
2. Which provider should generate the full batch?
3. Does provider choice vary by category?
4. What did each provider output for the same prompt?
5. What did the user choose and why?

## Required flow
1. User imports CSV.
2. CSV validation passes.
3. App shows “Compare Providers on This Batch”.
4. User selects at least two available providers.
5. App validates credentials and provider capabilities.
6. User chooses sample mode:
   - first valid prompt
   - random N prompts
   - selected rows
   - one prompt per category
   - stratified sample by category and section
7. App creates a compare run.
8. For each selected prompt and provider, app creates one compare job.
9. Each compare job sends image_count = 1 using the exact CSV prompt.
10. App writes each image to a deterministic compare folder.
11. App verifies file existence, readability and metadata capture.
12. App shows one comparison group per prompt.
13. Each group shows one card per provider side by side.
14. User marks winners:
   - winner for this prompt
   - optional provider winner for category
   - optional provider winner for full batch
15. App stores winner decisions.
16. App can apply selected provider strategy to the production batch.

## Sample modes

### First valid prompt
Use the first CSV row that:
- has a non-empty prompt
- has a valid filename
- is not excluded by active filters
- is not marked invalid by CSV validation

### Random N prompts
Use a reproducible random sample with stored seed. The user may choose N. The generated sample must be replayable.

### Selected rows
Use rows selected from CSV preview grid. The app must preserve source row numbers.

### One prompt per category
If the CSV contains a category column, select one valid prompt per category. If there are many categories, allow user to cap sample size while preserving coverage visibility.

### Stratified sample by category and section
If CSV contains both category and section, pick samples across both dimensions. Store sampling method, seed and selected row ids.

## UI requirements

### Compare entry point
After a valid import, show:
- “Compare Providers on This Batch”
- selected CSV name
- valid prompt count
- categories detected
- current provider availability status
- estimated comparison image count

### Provider selector
Must show:
- provider name
- model name
- credential status
- capability status
- supported aspect ratios
- estimated cost per image if available
- known limitation notes
- last probe time
- enable checkbox

Start must be disabled until at least two providers are selected.

### Sample selector
Must show:
- sample mode
- number of prompts
- selected row count
- projected images = selected prompt count × selected provider count
- estimated time
- estimated cost
- warning if selected sample is too small to represent all categories

### Comparison gallery
Each prompt group must show:
- source filename
- source row number
- section
- category
- exact prompt text
- prompt hash
- cards for each provider

Each provider card must show:
- provider
- model
- generated image thumbnail
- status
- generation duration
- estimated cost
- output path
- error message if failed
- “choose winner” button
- “regenerate this provider result” button
- “open image” button
- “open folder” button

### Winner selection
User can choose:
- winner for a prompt
- winner for a category
- overall winner for this CSV batch

The UI must clearly distinguish:
- prompt-level winner
- category-level provider strategy
- full-batch provider strategy

### Apply to batch
When the user clicks “Use Winner for Full Batch”, app must show a confirmation summary:
- chosen provider
- affected prompts
- strategy scope
- comparison evidence count
- cost/time implication
- exact-prompt mode status
- any failed providers not considered

## Provider strategy outputs

### Whole-batch provider strategy
All generation jobs use one selected provider.

### Category provider strategy
Each row uses provider selected for its category. Rows with no category use fallback provider chosen by user.

### Manual row provider strategy
Selected rows can use selected providers. This is for advanced workflows and must be visibly more complex than whole-batch mode.

## Persistence requirements

### CompareRun
Fields:
- compare_run_id
- project_id
- source_file_id
- csv_snapshot_path
- sample_mode
- sample_seed
- selected_provider_ids_json
- selected_model_ids_json
- selected_asset_request_ids_json
- aspect_ratio
- prompt_policy
- prompt_transform_id nullable
- status
- estimated_cost
- actual_cost
- started_at
- completed_at
- created_at
- updated_at

### CompareResult
Fields:
- compare_result_id
- compare_run_id
- asset_request_id
- source_row_number
- filename
- prompt_text
- prompt_hash
- provider_id
- model_id
- provider_request_json
- output_path
- thumbnail_path
- status
- error_code
- error_message
- duration_ms
- estimated_cost
- actual_cost
- file_verified
- qa_status
- created_at
- updated_at

### CompareDecision
Fields:
- compare_decision_id
- compare_run_id
- decision_scope
- asset_request_id nullable
- category nullable
- section nullable
- selected_provider_id
- selected_model_id
- rationale nullable
- decided_by
- decided_at
- supersedes_decision_id nullable

### ProviderStrategy
Fields:
- provider_strategy_id
- project_id
- source_file_id
- strategy_type
- default_provider_id
- default_model_id
- category_mapping_json
- row_mapping_json
- source_compare_run_id
- active
- created_at
- updated_at

## Folder structure
Comparison outputs must be deterministic:

```text
workspace/
  compare_runs/
    {compare_run_id}/
      compare_run.json
      manifest.json
      prompts/
        row_{source_row_number}_{asset_request_id}/
          prompt.txt
          prompt_metadata.json
          {provider_id}/
            image.png
            thumbnail.webp
            provider_request.json
            provider_response.json
            verification.json
```

## API/service behavior
The compare workflow must expose service operations:
- createCompareRun
- validateCompareRunPreflight
- startCompareRun
- pauseCompareRun
- cancelCompareRun
- retryCompareResult
- retryFailedCompareResults
- listCompareRuns
- getCompareRun
- getCompareResults
- choosePromptWinner
- chooseCategoryWinner
- chooseBatchWinner
- createProviderStrategyFromCompareRun
- applyProviderStrategyToBatch

## State machine

### CompareRun states
- draft
- preflight_validating
- ready
- running
- paused
- canceling
- canceled
- completed
- completed_with_failures
- failed
- archived

### CompareResult states
- queued
- provider_calling
- provider_returned
- writing_file
- verifying_file
- thumbnailing
- success
- failed
- skipped
- canceled

## Failure handling
Provider failure must never hide other provider results. If one provider fails:
- render a failed provider card
- store normalized error
- allow retry for that provider only
- allow user to still choose from successful providers
- mark the compare run completed_with_failures if at least one result succeeded and at least one failed

## Verification requirements
A compare result is not successful until:
- provider returned an image payload or file reference
- app wrote image to the compare output path
- image exists
- image is readable
- file size > 0
- dimensions are captured
- prompt hash is stored
- provider metadata is stored
- result card can load thumbnail or show verified fallback

## Exactness verification
For every compare result:
- store prompt_text exactly as sent
- store prompt_hash
- store source asset_request.prompt
- test that prompt_text == source prompt when prompt_policy = exact_csv_passthrough
- reject success if hidden transform exists without explicit prompt_transform_id and user consent

## Analytics
Track:
- compare_run_created
- compare_run_started
- compare_result_completed
- compare_result_failed
- compare_prompt_winner_selected
- compare_category_winner_selected
- compare_batch_winner_selected
- provider_strategy_applied_to_batch
- compare_prompt_exactness_violation_blocked

## Acceptance criteria
- CSV can be imported and validated.
- User can launch provider comparison from the imported CSV.
- User cannot start compare with fewer than two providers.
- User can choose first/random/selected/category/stratified sample.
- Same exact prompt is sent to every selected provider.
- One image per provider per selected prompt is generated.
- Results are shown side by side.
- Failed providers show failure cards without hiding successful results.
- User can choose winner per prompt.
- User can choose a batch-level provider.
- User can apply selected provider strategy to the full batch.
- Compare session can be reopened later.
- Prompt exactness is covered by automated tests.
- No provider-specific generation logic leaks into UI code.

## Product principle
The function is not “generate a preview.” It is evidence-backed provider selection for the current CSV batch.
