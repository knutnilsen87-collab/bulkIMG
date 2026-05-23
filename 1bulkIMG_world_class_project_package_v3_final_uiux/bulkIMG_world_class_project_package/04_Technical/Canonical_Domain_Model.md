# Canonical Domain Model

## Canonical objects
No private incompatible variants are allowed.

### Project
`project_id`, `name`, `workspace_path`, `settings`, `created_at`, `updated_at`

### SourceFile
`source_file_id`, `project_id`, `original_path`, `snapshot_path`, `content_hash`, `row_count`, `validation_status`

### AssetRequest
`asset_request_id`, `source_file_id`, `source_row_number`, `filename`, `prompt`, `section`, `category`, `tags`, `status`

### Provider
`provider_id`, `display_name`, `adapter_version`, `enabled`, `credential_ref`, `capability_status`

### ModelCapability
`provider_id`, `model_id`, `supported_aspect_ratios`, `supports_transparency`, `max_images_per_request`, `cost_metadata`, `rate_limit_metadata`

### Run
`run_id`, `project_id`, `run_type`, `status`, `settings_snapshot`, `summary`, `created_at`, `started_at`, `completed_at`

### GenerationJob
`job_id`, `run_id`, `asset_request_id`, `provider_id`, `model_id`, `job_type`, `status`, `priority`, `retry_count`, `heartbeat_at`

### GenerationAttempt
`attempt_id`, `job_id`, `run_id`, `provider_id`, `model_id`, `prompt_used`, `status`, `latency_ms`, `estimated_cost`, `output_candidate_id`, `error_code`, `error_message_redacted`

### CandidateImage
`candidate_id`, `asset_request_id`, `run_id`, `provider_id`, `model_id`, `attempt_id`, `file_path`, `file_hash`, `width`, `height`, `format`, `has_alpha`, `perceptual_hash`, `verification_status`

### QAResult
`qa_result_id`, `candidate_id`, `profile_id`, `status`, `checks`, `warnings`, `failures`

### ReviewDecision
`review_decision_id`, `candidate_id`, `asset_request_id`, `decision`, `reason_codes`, `note`, `reviewer`, `created_at`

### WinnerDecision
`winner_decision_id`, `asset_request_id`, `compare_run_id`, `winning_candidate_id`, `winning_provider_id`, `basis`

### AssetVersion
`asset_version_id`, `asset_request_id`, `version_number`, `candidate_id`, `approved_file_path`, `status`

### ExportPackage
`export_id`, `project_id`, `export_profile_id`, `status`, `destination_path`, `manifest_path`, `file_count`

### RunManifest
`run_id`, `inputs`, `outputs`, `provider_refs`, `settings_snapshot`, `terminal_counts`, `warnings`, `errors`

---

## Codex Prompt

You are Codex working in the bulkIMG repository. Build the full production-grade product described here, not a throwaway script, prototype or simplified interim path. Preserve package ownership, typed contracts, database migrations, worker state machines, provider boundaries and verification gates. Never mark work complete until lint, typecheck, unit tests, relevant integration tests and relevant Playwright flows pass. Do not introduce broad helper buckets, duplicate core models, renderer secret access or provider-specific coupling in UI code.

### Task
Implement the `Canonical Domain Model` area for bulkIMG.

### Scope
Implement Zod schemas, TypeScript types and DB mappings for all canonical objects.

### Required implementation behavior
- Use canonical models from `packages/domain`.
- Persist state through repositories in `packages/db`.
- Route generation through `packages/providers` and `packages/workers`.
- Never mutate prompts unless an explicit user-enabled transform is recorded.
- Never expose raw API keys to renderer state, logs or exported manifests.
- Every generated candidate must be verified after file write before success.
- Every terminal run must write a manifest.
- Every user-facing operation must have actionable error states.

### Expected files/packages
`packages/domain`, `packages/db`, `tests/fixtures`

### Verification
Run:
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- affected contract tests
- affected integration tests
- affected Playwright tests

Also add or update documentation and fixtures for the area.
