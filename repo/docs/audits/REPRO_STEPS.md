# Reproduction Steps

Audit date: 2026-05-23  
Runtime URL: http://127.0.0.1:5174/

## BUG-001: Provider status reports key presence as generation readiness

Severity: high_priority  
Root cause: wrong_provider_status

Steps:

1. Start the app.
2. Run `GET http://127.0.0.1:5174/api/providers/status`.
3. Open Settings.
4. Run a provider comparison with Gemini and ChatGPT selected.

Expected:

Provider status and Settings distinguish key presence from actual generation readiness. Gemini/Grok should not be labeled connected/ready if generation fails quota or route errors.

Actual:

API returned all providers as `configured: true`. Settings showed `Gemini / Imagen: connected`, `ChatGPT Images: connected`, and `Grok: connected`. Gemini failed quota during generation.

Suggested fix:

Add provider readiness states and a health/probe contract. Update Settings and Generator selection to use readiness, not env-var presence.

Verification after fix:

- GET provider status shows ChatGPT ready.
- Gemini shows quota blocked or key present but not ready.
- Grok shows failed probe or actionable failure.
- Settings no longer says connected for non-ready providers.

## BUG-002: Gemini key exists but quota/billing blocks generation

Severity: configuration_gap  
Root cause: missing_api_key/quota

Steps:

1. Run `POST /api/compare/generate` with providerIds `["gemini"]`.
2. Use prompt `Audit test icon: one small red circle on transparent background`.

Expected:

If configured and ready, Gemini returns an image. If not ready, UI and status explain quota/billing issue.

Actual:

Gemini returned quota errors: free-tier request/token limits were 0 and the response recommended checking plan/billing.

Suggested fix:

Fix Gemini account quota/billing or use a valid model/account. In code, classify this as `quota_blocked` and prevent normal comparison selection until fixed.

Verification after fix:

- Gemini test provider action returns a real image or a specific `quota_blocked` status.
- status_bundle records providerId/model/message without secrets.

## BUG-003: Grok generation fails with generic error

Severity: high_priority  
Root cause: server_route_failure/unknown

Steps:

1. Run `POST /api/compare/generate` with providerIds `["grok"]`.
2. Use prompt `Audit test icon: one small red circle on transparent background`.

Expected:

Grok returns an image or a specific actionable provider error from xAI.

Actual:

Grok returned `Provider generation failed.` with no provider-specific details.

Suggested fix:

Capture xAI response status/body safely and normalize to actionable errors, while redacting secrets. Verify model name and image endpoint contract.

Verification after fix:

- Failure includes provider status code/message.
- Success returns `data:image/...` or URL.
- No API key appears in UI/status_bundle/logs.

## BUG-004: Batch generation is UI-only

Severity: critical_blocker  
Root cause: missing_runtime_wiring

Steps:

1. Run comparison.
2. Choose ChatGPT.
3. Click `Use for full batch`.
4. Click `Start generation`.
5. Inspect UI and filesystem.

Expected:

The app starts a real batch job, sends prompts for each eligible asset, writes outputs, updates per-row progress, and supports real pause/stop behavior.

Actual:

UI immediately shows static `42%` and `Current file: gold_coin_01.png`. No output folder was created at `repo/exports` and no runtime generation route was called.

Suggested fix:

Create a runtime batch generation endpoint/service and connect GenerateStep to real job state and output files.

Verification after fix:

- At least two assets generate with real output files.
- Progress count reflects actual completed/failed jobs.
- Stop cancels or prevents further requests.

## BUG-005: Export button does not create output package

Severity: critical_blocker  
Root cause: missing_runtime_wiring

Steps:

1. Open Export screen.
2. Confirm approved-only checkbox.
3. Click Export.
4. Check `repo/exports` or the configured target folder.

Expected:

Approved real generated assets are copied/exported with manifest/metadata. Rejected/unapproved assets are excluded by default.

Actual:

No output folder existed after clicking Export. The button has no runtime handler in the desktop component.

Suggested fix:

Wire ExportStep to the exporter service after real candidates/review decisions exist.

Verification after fix:

- Export creates files and manifest.
- File count matches approved assets only.
- Exported PNGs open successfully.

## BUG-006: Review gallery is not wired to generated image outputs

Severity: high_priority  
Root cause: incomplete_feature_wiring

Steps:

1. Start generation.
2. Open Review.
3. Inspect gallery and preview.
4. Click Approve/Reject/Regenerate.

Expected:

Review shows actual generated image previews, stores decisions, and regenerate triggers a real provider call/version.

Actual:

Gallery uses filename initials (`BL`, `GO`, etc.) instead of generated images. Approve/Reject are local state changes. Regenerate does not call a provider.

Suggested fix:

Connect ReviewStep to generated candidates and review decision persistence.

Verification after fix:

- Real image thumbnails and preview render.
- Approve/reject status changes are visible and persisted.
- Regenerate creates a new candidate/version.

## BUG-007: Winner/apply strategy is local UI state

Severity: high_priority  
Root cause: persistence_bug

Steps:

1. Complete comparison.
2. Choose ChatGPT.
3. Click `Use for full batch`.
4. Navigate away/back or reload.

Expected:

Winner strategy persists and is used by batch generation and category/full-batch rules.

Actual:

The Generate screen shows ChatGPT via local state, but no desktop runtime strategy persistence was observed.

Suggested fix:

Persist compare decisions/provider strategy in a runtime store or backend service and reload from that store.

Verification after fix:

- Reload preserves selected provider strategy.
- Batch generation uses persisted rule per row/category/full batch.

## BUG-008: CSV validation is incomplete

Severity: high_priority  
Root cause: client_state_bug

Steps:

1. Import a CSV with duplicate filenames.
2. Import an empty CSV with only headers.
3. Import rows with missing prompt, missing filename, and invalid filename.

Expected:

Duplicates are warnings or blockers. Empty CSV is an actionable empty import error. Missing/invalid rows are inspectable and cannot proceed silently.

Actual:

Code detects missing filename/prompt and invalid filename as blocked, but duplicate filenames are not checked. Empty parsed results fall back to demo assets.

Suggested fix:

Add duplicate detection, empty-file error state, and row-level issue reporting. Never fall back to demo assets after a user-selected CSV.

Verification after fix:

- Duplicate filename row is marked warning/blocker.
- Empty CSV does not load demo assets.
- Blocked rows are excluded from generation/export.

## BUG-009: Settings lacks real credential management

Severity: high_priority  
Root cause: unclear_ui/missing_runtime_wiring

Steps:

1. Open Settings.
2. Compare Settings text to provider generation results.

Expected:

Settings shows redacted credential status, readiness, last probe, and actions to add/update/test keys. It does not expose secrets.

Actual:

Settings only says all providers are connected. No API key leak was observed.

Suggested fix:

Build a real provider credentials/settings screen backed by server-side status and safe key management.

Verification after fix:

- No key appears in UI/client bundle/logs.
- Each provider has actionable state and test action.

## BUG-010: Start/pause/stop controls are UI-only

Severity: medium_priority  
Root cause: incomplete_feature_wiring

Steps:

1. Open Generate.
2. Click Start generation.
3. Click Pause and Stop.

Expected:

Pause/stop affect real queued/running jobs.

Actual:

Buttons toggle local UI state between ready and static generating screen.

Suggested fix:

Wire controls after real batch job state exists.

Verification after fix:

- Pause prevents new jobs.
- Stop cancels remaining jobs.
- Resume does not duplicate files.

## BUG-011: Retry failed is limited

Severity: medium_priority  
Root cause: incomplete_feature_wiring

Steps:

1. Run comparison where Gemini fails.
2. Click Retry on Gemini.

Expected:

Only failed provider job retries, status updates, and retry all failed is available where designed.

Actual:

Retry exists for compare card. Durable retry failed/retry selected/retry all failed is not wired for batch.

Suggested fix:

Add retry semantics after durable job model exists.

Verification after fix:

- Retrying one failed job does not duplicate successful jobs.
- Retry all failed operates only on failed set.

## BUG-012: Browser-level file upload and keyboard shortcut verification incomplete

Severity: test_gap  
Root cause: test_gap

Steps:

1. Attempt automated file upload with current browser wrapper.
2. Attempt keyboard shortcut verification.

Expected:

Audit tooling can perform file uploads and keyboard presses.

Actual:

The wrapper exposed locators/clicks but not `setInputFiles` or keyboard press in this session. CSV parsing was verified by tests/code, but full browser upload needs a stronger browser harness.

Suggested fix:

Add Playwright E2E tests or expose a test-only upload fixture harness.

Verification after fix:

- E2E test uploads CSV and verifies parsed rows in UI.
- E2E test covers Ctrl/Cmd+K and Escape.

## BUG-013: Command palette not fully keyboard-verified

Severity: low_priority  
Root cause: test_gap

Steps:

1. Click `Ctrl K`.
2. Observe command palette.

Expected:

Ctrl/Cmd+K opens; Escape closes; actions preserve state.

Actual:

Clicking the visible `Ctrl K` button opened the palette and listed actions. Keyboard shortcut/Escape were not verified due wrapper limitation.

Suggested fix:

Cover with E2E keyboard tests.

Verification after fix:

- Ctrl/Cmd+K opens.
- Escape closes.
- Navigation actions do not lose critical state.
