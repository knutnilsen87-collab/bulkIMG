# Codex Prompt — 03_Design/Complete_UI_UX_Specification.md

## Codex Prompt

You are Codex working in the bulkIMG repository.

Implement the final product UI/UX described in `03_Design/Complete_UI_UX_Specification.md`. Do not build a simplified interim version, prototype, MVP, throwaway UI or hidden shortcut path. The target is the production-ready end product.

## Product Identity

Build bulkIMG as a calm, professional AI game asset production studio using the Dark Studio Minimal direction. The interface must make images the visual center, keep controls quiet, and expose complexity only when the user needs it.

## Required final workflow

Implement the complete CSV-to-export workflow:

1. Home
2. Import CSV
3. Validate CSV
4. CSV preview with warnings/blockers
5. Provider Test Bench
6. Side-by-side provider comparison
7. Choose winning provider/rules
8. Batch generation queue
9. Review gallery
10. Approve / reject / regenerate
11. Image versioning
12. Automated QA badges
13. Fullscreen preview with backgrounds
14. Export approved assets
15. Run history and provenance

## Non-negotiable prompt integrity rule

Provider comparison must send the exact original CSV prompt to every selected provider.

Do not add:
- style prefix
- negative prompt
- suffix
- hidden provider prompt
- automatic rewrite
- prompt “improvement”
- provider-specific prompt mutation

Prompt transformation may only happen if the user explicitly enables an advanced setting.

## Required UI structure

Use a stable three-panel desktop structure:

```text
Sidebar | Main Workspace | Inspector
```

Sidebar owns navigation. Main Workspace owns the active workflow screen. Inspector owns selected item metadata, prompt, QA, versions and actions.

## Required visual system

Implement Dark Studio Minimal tokens from the design spec:

- dark neutral surfaces
- subtle borders
- minimal shadows
- restrained accent usage
- status chips instead of large colored cards
- image wells optimized for preview
- WCAG AA contrast
- visible keyboard focus
- reduced-motion support

## Required screens

Build these screens end to end:

- Dashboard/Home
- Import CSV
- CSV validation and preview
- Provider setup
- Provider Test Bench
- Generate / Batch Queue
- Review Gallery
- Fullscreen / Focus Preview
- Export
- Run History
- Settings / API Keys

## Provider Test Bench requirements

After CSV validation, the app must recommend testing representative prompts across connected providers.

The user must be able to:
- select representative prompts
- select providers
- generate one image per provider per prompt
- view images side by side
- see provider, model, duration, status and QA flags
- choose a winner
- apply winner to asset, category, similar prompts or full batch
- save provider rules for the current run

The Provider Test Bench must be visual-first, not table-first.

## Preview requirements

Image preview must support:

- Grid
- Focus
- Compare
- Inspect
- checkerboard background
- dark background
- light background
- game UI/custom background
- safe area overlay
- silhouette mode
- zoom and pan

## Review requirements

Review gallery must support:

- filters for all/needs review/approved/rejected/failed/favorites
- search by filename/category/prompt
- inspector with prompt, provider, QA, metadata and versions
- keyboard shortcuts:
  - A approve
  - R reject
  - G regenerate
  - F favorite
  - Space preview large
  - Arrow keys next/previous
- batch actions only when multiple assets are selected

## Regeneration and versioning

Regeneration must never overwrite prior generated assets. Store versions such as:

```text
tree_01_v001.png
tree_01_v002.png
tree_01_v003.png
```

The UI must allow selecting, comparing, promoting and restoring versions.

## Export requirements

Export defaults to approved assets only.

Export must support:
- Unity
- Godot
- Unreal
- Web
- Custom folder
- resize
- trim transparent padding
- add padding
- metadata JSON
- spritesheet
- atlas JSON
- thumbnails

The export preview must explicitly show how many approved, rejected, failed and pending assets are included or excluded.

## Security requirements

- API keys must never be shown in cleartext.
- Logs must redact secrets.
- Provider settings must include connection testing.
- Generation must not start without provider readiness validation.

## Implementation architecture

Respect existing repository ownership boundaries:

- UI layer owns views and interaction.
- Application/service layer orchestrates workflows.
- Provider layer owns provider API calls.
- Worker layer owns long-running generation tasks.
- Persistence layer owns SQLite/data models.
- Domain layer owns canonical contracts.

Do not duplicate provider calling logic in UI components. Do not create broad helper buckets. Do not introduce vague filenames.

## Tests required

Add tests for:

1. CSV import empty state
2. CSV validation warnings/blockers
3. Provider Test Bench sample selection
4. exact prompt passthrough
5. provider side-by-side rendering
6. winner selection
7. category provider rules
8. batch queue pause/resume/retry/cancel
9. review keyboard shortcuts
10. QA badge rendering
11. version promotion/restoration
12. approved-only export default
13. API key redaction
14. accessible keyboard navigation
15. reduced motion behavior

## Verification required before completion

Run:

- lint
- typecheck
- unit tests
- integration tests for provider comparison and queue
- UI/component tests
- Playwright flows for CSV import -> provider compare -> generate -> review -> export

## Completion report

When finished, report:

- what was implemented
- what files changed
- what tests ran
- what passed
- what remains risky
- repo-health verdict
