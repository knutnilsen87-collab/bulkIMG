# Worker State Machine Specification

## Run states
created, validating, preflight_required, queued, running, pausing, paused, resuming, canceling, canceled, completed, completed_with_failures, failed.

## Job states
pending, ready, running, retry_wait, success, failed, skipped, canceled.

## Attempt states
created, provider_calling, provider_returned, writing_file, verifying_file, qa_pending, success, failed, rate_limited, unsupported, canceled.

## Transition rules
- Run cannot queue until validation and preflight pass.
- Job cannot run when run is paused/canceled.
- Attempt cannot succeed before file verification.
- Retry creates a new attempt and keeps old attempt immutable.
- Terminal run requires all jobs terminal.
- Resume scanner repairs stale running jobs after crash.
- Compare run must create one job per selected provider per selected prompt.
- Provider failure in compare mode creates failed result card, not missing card.

## Stop conditions
- consecutive provider errors above threshold
- total failures above threshold
- estimated cost exceeds confirmed limit
- output directory unavailable
- credentials invalid
- repeated safety blocks

---

## Codex Prompt

You are Codex working in the bulkIMG repository. Build the full production-grade product described here, not a throwaway script, prototype or simplified interim path. Preserve package ownership, typed contracts, database migrations, worker state machines, provider boundaries and verification gates. Never mark work complete until lint, typecheck, unit tests, relevant integration tests and relevant Playwright flows pass. Do not introduce broad helper buckets, duplicate core models, renderer secret access or provider-specific coupling in UI code.

### Task
Implement the `Worker State Machine Specification` area for bulkIMG.

### Scope
Implement durable worker queue, state transitions and recovery.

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
`packages/workers`, `packages/db`, `packages/domain/src/state-machines`

### Verification
Run:
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- affected contract tests
- affected integration tests
- affected Playwright tests

Also add or update documentation and fixtures for the area.

## Compare providers extended state machine
CompareRun states:
draft, preflight_validating, ready, running, paused, canceling, canceled, completed, completed_with_failures, failed, archived.

CompareResult states:
queued, provider_calling, provider_returned, writing_file, verifying_file, thumbnailing, success, failed, skipped, canceled.

Rules:
- compare start requires at least two providers
- job count must equal sampled prompts × selected providers
- compare result success requires file verification
- provider failure creates failed card, not missing card
- apply-to-batch requires winner decision
