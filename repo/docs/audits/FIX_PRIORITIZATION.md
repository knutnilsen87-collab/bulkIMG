# Fix Prioritization

Audit date: 2026-05-23  
Status: audited_partial

## P0 issues

### BUG-004: Batch generation is UI-only

Batch generation does not call a runtime route, does not generate images for the full batch, does not write output files, and shows static progress (`42%`). Start, pause, and stop are local UI state toggles.

Fix after provider readiness is truthful. Batch generation should be backed by a real runtime route or service call, durable job state, output paths, per-row status, and cancellation semantics.

### BUG-005: Export does not create an output package

The Export button has no handler. Clicking it did not create `repo/exports` or any package files. The UI says `/exports/latest`, but no filesystem output exists.

Fix after generated candidates exist. Export must consume approved real candidates, exclude rejected/unapproved assets by default, and write manifest/metadata as promised.

## P1 issues

### BUG-001: Provider status reports key presence as readiness

`/api/providers/status` returned `configured: true` for all providers. Gemini still failed quota, and Grok failed generic generation. Settings displayed all providers as connected.

This is the recommended first fix because every downstream workflow depends on knowing which providers can actually generate.

### BUG-003: Grok failure is generic

Grok returned `Provider generation failed.` without actionable provider detail. The route should preserve provider error response text/status without exposing secrets.

### BUG-006: Review gallery is not wired to outputs

Review displays initials placeholders and demo assets rather than generated image files. Approve/reject/regenerate are local state transitions, not review decisions over real candidates.

### BUG-007: Winner/apply strategy is not persisted

Choosing ChatGPT affects the local Generate screen, but no runtime provider strategy is persisted in the desktop flow. Navigating or reloading can lose decision context.

### BUG-008: CSV validation is incomplete

Duplicate filenames are not detected. Empty CSV falls back to demo data, which risks generating/exporting the wrong assets. Missing prompt/filename and invalid filename are detected as blocked, but issue inspection/fixing is limited.

### BUG-009: Settings lacks real credential management

Settings only prints `connected`; it does not show last probe, failure state, missing/quota status, redacted key preview, refresh, add/update/delete key actions, or actionable fixes.

## P2 issues

### BUG-010: Start/pause/stop controls are not real job controls

Controls toggle local UI. They should bind to batch job state after batch runtime wiring exists.

### BUG-011: Retry failed is limited

Compare-card retry exists, but durable retry failed/retry selected/retry all failed is not wired for batch jobs.

### BUG-013: Command palette needs completion pass

Command palette opens and lists actions, but keyboard shortcut/Escape behavior was not fully verified by the current browser automation wrapper.

## Configuration-only issues

### BUG-002: Gemini quota/billing blocks image generation

Gemini has a key present but returned quota errors with limit 0. This is not a prompt or UI bug by itself, but the UI must not call it "connected" or comparison-ready.

## Quick wins

- Change provider status labels from `connected` to explicit states: `key present`, `ready`, `quota blocked`, `failed probe`, `missing key`.
- Block provider comparison unless at least two providers have a successful generation probe or explicit user opts into failed-card diagnostics.
- Make empty CSV stay empty with an actionable error instead of falling back to demo assets.
- Show Grok raw provider status/message when available, with key redaction.
- Disable Export until at least one real approved generated candidate exists.

## Risky fixes

- Full batch generation queue with pause/resume/cancel and file persistence touches provider API, UI state, filesystem, review, and export.
- Credential management touches security boundaries and must avoid exposing keys in the client bundle.
- Replacing the local React-only workflow with repository-backed runtime state may require a broader desktop backend contract.

## Recommended first fix

Implement truthful provider readiness probing and UI gating.

Minimum safe scope:

1. Extend `/api/providers/status` to include `configured`, `ready`, `status`, `message`, `lastCheckedAt`, and model.
2. Probe generation readiness without creating a paid image where possible; if a provider lacks a cheap probe, classify it as `key_present_unverified` rather than `ready`.
3. Update Settings and Generator selection to use readiness states.
4. If fewer than two providers are ready, show single-provider generation mode and block comparison.
5. Preserve exact prompt passthrough and do not fake unavailable provider success.

Why first: it creates certainty before fixing batch generation and prevents repeated false starts through providers that are not actually usable.

## Fallback fix

If provider readiness probing cannot be made cheap/safe immediately, hard-gate comparison to ChatGPT-only single-provider mode unless the user explicitly enables diagnostic comparison. Label Gemini/Grok as `key present, generation not verified` and require a manual "test provider" action before they can be selected.
