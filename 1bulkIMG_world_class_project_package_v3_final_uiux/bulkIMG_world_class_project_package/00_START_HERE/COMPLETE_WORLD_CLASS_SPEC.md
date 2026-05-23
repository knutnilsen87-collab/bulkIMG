# Complete World-Class Product Specification

bulkIMG is a production-grade AI game asset production platform. It is not a simple image loop. It is a full workflow product for importing structured prompt files, validating data, comparing image generators side-by-side with the same prompt, selecting winners, running controlled batches, reviewing generated candidates, applying automated image quality checks, versioning approved assets, tracking cost and provenance, and exporting engine-ready assets.

Core product pillars:
1. Import intelligence: drag/drop CSV/JSON/Sheets, column mapping, validation, preview, duplicate detection, filename normalization and source snapshots.
2. Multi-provider generation: Gemini/Imagen, OpenAI Images, Stability, Replicate/HTTP providers and future plugin providers behind one strict contract.
3. Same-prompt comparison: one image from each selected provider for the exact same prompt, side-by-side review, winner selection and category/provider learning.
4. Durable job execution: database-backed queue, pause, resume, cancel, retry failed, retry selected, stop-after-error thresholds, crash recovery and run manifests.
5. Visual review: fast gallery, filters, thumbnails, approve/reject/favorite/needs-edit, regenerate selected, compare versions and promote to final.
6. Image QA: verify file exists, image decodes, dimensions match, alpha/transparent background when configured, object is not empty, output is not corrupt, duplicates are detected and file metadata is saved.
7. Export pipeline: Unity, Godot, Unreal, Phaser, web folders, spritesheet/atlas JSON, trim/pad/resize/compress, approved-only default and export manifest.
8. Security: OS credential vault, renderer isolation, no secret logging, local API disabled by default, redacted diagnostics and explicit provider terms.
9. Provenance: every final asset traces to source row, prompt, provider, model, run, job, attempt, QA result, review decision and export package.
10. Local-first ownership: project workspace, SQLite database and artifacts live on the user machine.



Implementation stack:
- pnpm monorepo
- Electron + Vite + React + TypeScript
- Electron main process as trusted boundary
- React renderer with no raw credential access
- SQLite with Drizzle ORM for local project state
- Filesystem artifact store for images, manifests and exports
- Zod for canonical schemas and runtime validation
- Node worker processes for generation, QA and export
- Sharp/pngjs for image inspection and transformations
- keytar for OS credential storage
- Vitest, Playwright and contract tests


## Best-in-class features

### Multi-provider comparison
The user can choose several providers and generate exactly one candidate from each for the same source prompt. The UI groups candidates by asset request and shows provider, model, cost estimate, latency, QA status and review controls. Winner decisions are persisted and feed provider scorecards.

### Tournament mode
For selected prompts, the user can run provider tournaments. The app tracks winner rate, approval rate, QA failure rate, latency and estimated cost. Provider recommendations can be applied globally or by category.

### Provider strategy
Strategies:
- manual provider per row
- winning provider from compare run
- best provider by category
- cheapest acceptable provider
- fastest acceptable provider
- quality-first provider

### Review system
Every candidate can be approved, rejected, favorited, marked needs-edit or regenerated. Approved candidates become versioned assets only through explicit promotion.

### QA system
QA profiles can check dimensions, alpha channel, corrupt files, duplicate candidates, file size, aspect ratio, transparency, empty image risk, and configured engine constraints.

### Export system
Exporters produce engine-ready output and manifest. Approved-only export is default.

### Security system
Credentials are in OS vault. Renderer never sees raw keys. Logs and diagnostic bundles are redacted.

### Provenance system
Every final file traces back to the source row, prompt, provider, model, run, job, attempt, QA result, review decision and export package.

## Complete implementation command for Codex

Build the full bulkIMG app as specified across this package. Start with domain contracts, database and package boundaries; then implement Electron shell, import validation, provider contracts, workers, compare mode, gallery review, QA, exporters, security, local API, tests and packaging. Do not create a separate simplified tool.

---

## Codex Prompt

You are Codex working in the bulkIMG repository. Build the full production-grade product described here, not a throwaway script, prototype or simplified interim path. Preserve package ownership, typed contracts, database migrations, worker state machines, provider boundaries and verification gates. Never mark work complete until lint, typecheck, unit tests, relevant integration tests and relevant Playwright flows pass. Do not introduce broad helper buckets, duplicate core models, renderer secret access or provider-specific coupling in UI code.

### Task
Implement the `Complete World-Class Product Specification` area for bulkIMG.

### Scope
Implement the complete bulkIMG product from this specification package.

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
Entire repository.

### Verification
Run:
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- affected contract tests
- affected integration tests
- affected Playwright tests

Also add or update documentation and fixtures for the area.


---

# Complete UI/UX Product Experience

The final product experience is defined by `03_Design/Complete_UI_UX_Specification.md`.

The UI must present bulkIMG as a calm, dark, professional game-asset production studio. The product must hide complexity until needed, keep images visually dominant, and make provider comparison, queue control, review, QA and export feel safe and production-ready.

The canonical user flow is:

```text
Home
-> Import CSV
-> Validate CSV
-> Provider Test Bench
-> Choose winning provider/rules
-> Start batch generation
-> Review gallery
-> Approve / reject / regenerate
-> Export approved assets
-> Save run history
```

The key wow moment is:

```text
CSV imported.
Representative prompts selected.
Test them across connected image generators before generating the full batch.
```

Provider comparison is a first-class workflow and must use the original CSV prompt exactly as written unless the user explicitly enables an advanced prompt-transform setting.
