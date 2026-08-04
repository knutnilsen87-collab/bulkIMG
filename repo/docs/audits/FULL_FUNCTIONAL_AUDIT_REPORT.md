# Full Functional Audit Report

Audit date: 2026-05-23  
Application: bulkIMG / AURORA Asset Studio  
Runtime URL tested: http://127.0.0.1:5174/  
Status bundle versions involved: v026 audit start, v027-v031 runtime provider-error snapshots, v032 final audit summary

## Executive summary

The application starts, compiles, and passes the current automated test suite, but the real end-to-end product flow is not healthy.

The only provider that returned a real image during runtime testing was ChatGPT/OpenAI. Gemini has an API key present, but the live request fails with a quota/billing error. Grok also reports configured, but the live image route returns only a generic "Provider generation failed." The provider status endpoint and Settings UI currently report key presence as "connected", which is not the same as generation readiness.

The Compare screen can call the live provider API and render a real ChatGPT PNG data URL. However, the downstream product flow after choosing a winner is mostly UI-only: batch generation does not call a runtime generation endpoint, does not write output files, shows a static 42% progress state, and Review/Export operate on demo/local state rather than real generated assets.

Status bundle runtime updates work: provider failures created versioned snapshots and captured providerId, message, model, prompt preview, and timestamp. This is useful operationally, but it also means product-health status can flip to failed during runtime tests, which is appropriate here.

Overall audit result: audited_partial. Core planned workflows are broken or incomplete beyond comparison.

## Test environment

- OS shell: PowerShell on Windows
- Repo: `F:\prosjekter(MAIN)\bulkIMG\repo`
- Browser URL: `http://127.0.0.1:5174/`
- Vite dev server log: `repo/audit-vite.log`
- Status bundle path: `F:\prosjekter(MAIN)\bulkIMG\status_bundle`
- Audit fixtures: `repo/tmp/audit-fixtures`

## Commands run

| Command | Result |
| --- | --- |
| `corepack pnpm lint` | pass, TypeScript build completed |
| `corepack pnpm typecheck` | pass |
| `corepack pnpm test` | pass, 6 files and 35 tests |
| `corepack pnpm test:contract` | pass, 1 file and 3 tests |
| `corepack pnpm test:integration` | pass, 1 file and 2 tests |
| `corepack pnpm build` | pass, desktop Vite build completed |
| `GET /api/providers/status` | pass as endpoint, but readiness semantics are wrong |
| `POST /api/compare/generate` with all providers | partial: ChatGPT success, Gemini failed quota, Grok failed generic |
| Browser smoke through visible screens | partial: screens render, downstream runtime wiring missing |

## Provider configuration status

| Provider | `/api/providers/status` | Generation result | Classification |
| --- | --- | --- | --- |
| ChatGPT/OpenAI | configured true, model `gpt-image-1` | success, `data:image/png;base64,...`, length 1,792,854 | works |
| Gemini | configured true, model `gemini-3.1-flash-image-preview` | failed: quota/billing/rate-limit message, limit 0 | configuration_gap |
| Grok/xAI | configured true, model `grok-imagine-image-quality` | failed: generic `Provider generation failed.` | high_priority, unknown/server_route_failure |

Important finding: "configured" currently means an environment variable exists. It does not mean the provider can generate an image. Settings currently says all three are connected, which is misleading.

## Runtime provider API evidence

Prompt used:

```text
Audit test icon: one small red circle on transparent background
```

Observed `/api/compare/generate` summary:

```json
{
  "chatgpt": {
    "status": "success",
    "hasImageUrl": true,
    "imageUrlPrefix": "data:image/png;base64,iVBORw0KGg",
    "imageUrlLength": 1792854,
    "durationMs": 10697
  },
  "gemini": {
    "status": "failed",
    "error": "quota exceeded for generate_content_free_tier_requests/input_token_count, limit: 0",
    "durationMs": 136
  },
  "grok": {
    "status": "failed",
    "error": "Provider generation failed.",
    "durationMs": 149
  }
}
```

## Full test matrix

| Area | Result | Evidence | Classification |
| --- | --- | --- | --- |
| A. App startup | pass | App loaded at `http://127.0.0.1:5174/`, Import screen visible | verified |
| B. CSV import | partial | Unit parsing exists; browser file upload automation was blocked by browser wrapper; code path sets parsed assets or falls back to demo assets | test_gap, code_review_evidence |
| C. CSV validation | fail/partial | Missing filename/prompt/invalid filename are blocked; duplicate filename is not detected; empty CSV falls back to demo assets | high_priority |
| D. Exact prompt passthrough | pass with caveat | Compare details showed prompt sent exactly as source demo prompt; code sends `{ providerIds, prompt }` without mutation; API prompt was provided exactly | verified_caveated |
| E. Generator/provider configuration | fail | Status endpoint reports Gemini/Grok configured, but generation fails | high_priority |
| F. Provider status detection | fail | Key presence is treated as readiness; Settings says connected for failing providers | high_priority |
| G. Generator selection | partial | Providers are selectable if status says configured; Gemini was selected although quota makes it unable to generate | ux_confusion, wrong_provider_status |
| H. Provider comparison | partial | Job cards appear; ChatGPT image renders; Gemini fails clearly; Grok fails generically | configuration_gap + high_priority |
| I. Real image generation | partial | ChatGPT comparison image real; no batch generation runtime path | missing_runtime_wiring |
| J. Side-by-side comparison UI | partial | One real image plus failed card; understandable but "connected generators" copy is too optimistic | ux_confusion |
| K. Winner selection | partial | Choosing ChatGPT shows `Use for full batch`; local providerName changes in Generate | missing persistence |
| L. Apply winner to full batch/category | fail/partial | UI changes local state only; no backend strategy persistence in desktop runtime | missing_runtime_wiring |
| M. Batch generation | fail | Start shows static 42%, no API call found, no output folder created | critical_blocker |
| N. Start/pause/stop | fail/partial | Buttons toggle UI state only; no real cancellation/resume semantics | critical_blocker |
| O. Retry failed | partial | Retry button exists for failed compare card; not tested as durable retry and no retry-all workflow | medium_priority |
| P. Generated image preview | fail | Review uses initials placeholders, not generated image files | high_priority |
| Q. Review gallery | fail/partial | Gallery renders demo assets; approve did not visibly change selected display in smoke test | high_priority |
| R. Approve/reject/regenerate | fail/partial | Local state only; regenerate sets generated status but does not call provider | high_priority |
| S. Export approved assets | fail | Export button has no handler; `repo/exports` folder missing after click | critical_blocker |
| T. Settings/API key handling | fail | Settings only lists `connected`; no redaction details, editing, refresh, or health probe; no key leak observed | high_priority |
| U. Error handling | partial | Provider card details show Gemini quota; Grok error too generic; status_bundle records errors | high_priority |
| V. status_bundle runtime updates | pass | Runtime provider errors updated latest and created snapshots v027-v031 | verified |
| W. Command palette | partial | Palette opens via Ctrl K button; actions visible; keyboard shortcut could not be verified with current browser wrapper | low_priority/test_gap |
| X. Accessibility/basic keyboard | partial | Buttons have labels; focusable elements exist; keyboard Tab/Escape not fully automated; status uses text plus color | low_priority |
| Y. No prompt mutation | pass with caveat | Visible details and server code preserve prompt; no style prefix/negative prompt observed | verified_caveated |

## Browser observations

Startup screen:

```text
AURORA
Asset Studio
Import
Generators
Compare
Generate
Review
Export
CSV
Drop your CSV here
or choose file
filename + prompt required
```

Comparison after runtime generation:

```text
Choose the best result
2 / 2 complete
Test finished. Same exact prompt across connected generators.
Gemini / Imagen
Generation failed
Retry
ChatGPT Images
Complete
Choose
```

Generation screen after winner:

```text
Ready to generate
4 assets - ChatGPT Images - output folder /exports/latest
Start generation
```

After starting generation:

```text
Generating batch
42%
Current file: gold_coin_01.png
Pause
Stop
Show queue
Show errors
Show logs
```

Settings:

```text
Provider settings
Gemini / Imagen: connected
ChatGPT Images: connected
Grok: connected
```

## Console and server errors

The Browser wrapper did not expose console event subscription in this environment (`tab.playwright.on is not a function`), so browser console errors were not captured through that path. The visible app did not show a crash screen.

Vite server log showed startup only. Provider failures were returned in API JSON and status_bundle, not printed as server stack traces.

## Status bundle update evidence

Before audit provider runtime test: status_bundle v026, `audit_in_progress`.

After provider runtime tests: status_bundle reached v031 with `status: failed` and runtime errors for Gemini/Grok.

Recent runtime error entries included:

- `provider_comparison/gemini`, model `gemini-3.1-flash-image-preview`, quota/billing message
- `provider_comparison/grok`, model `grok-imagine-image-quality`, `Provider generation failed.`

No API keys were observed in status_bundle, UI text, or audit output.

## Issues found

| ID | Severity | Title | Root cause |
| --- | --- | --- | --- |
| BUG-001 | high_priority | Provider status reports key presence as generation readiness | wrong_provider_status |
| BUG-002 | configuration_gap | Gemini key exists but quota/billing blocks generation | missing_api_key/quota |
| BUG-003 | high_priority | Grok generation fails with generic error | server_route_failure/unknown |
| BUG-004 | critical_blocker | Batch generation is UI-only and does not generate files | missing_runtime_wiring |
| BUG-005 | critical_blocker | Export button does not create output package | missing_runtime_wiring |
| BUG-006 | high_priority | Review gallery is not wired to generated image outputs | missing_runtime_wiring |
| BUG-007 | high_priority | Winner/apply strategy is local UI state, not persisted runtime state | persistence_bug |
| BUG-008 | high_priority | CSV validation is incomplete and empty CSV can fall back to demo data | client_state_bug |
| BUG-009 | high_priority | Settings screen misrepresents provider health and lacks credential management | unclear_ui/missing_runtime_wiring |
| BUG-010 | medium_priority | Start/pause/stop controls are UI-only | incomplete_feature_wiring |
| BUG-011 | medium_priority | Retry is limited to compare card and not durable job retry | incomplete_feature_wiring |
| BUG-012 | test_gap | Browser-level file upload and keyboard shortcut verification incomplete | test_gap |
| BUG-013 | low_priority | Command palette actions are visible but not fully keyboard-verified | test_gap |

## Overall verdict

The app is not ready to call functionally healthy. It is a partially wired prototype with one working live provider path for comparison and several important mock/UI-only areas after that point.

Recommended first fix: replace provider readiness semantics with a real provider health probe and single-provider/comparison mode gate. This is the smallest safe action that prevents misleading downstream flows and gives future fixes a truthful foundation.
