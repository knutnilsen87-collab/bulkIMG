# UI Specification

## Purpose
This document defines the final production requirements for **UI Specification** in bulkIMG.

## Context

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


## Requirements
- Preserve local-first ownership and complete provenance.
- Use exact source prompts unless the user explicitly enables and records a transform.
- Keep provider adapters behind the shared contract.
- Persist run, job, attempt, candidate, QA, review and export state.
- Surface failures as actionable user states.
- Verify outputs before presenting success.
- Support the same-prompt provider comparison workflow wherever relevant.
- Maintain cost, rate-limit and stop-condition visibility.
- Keep secrets out of renderer, logs and exported artifacts.

## Implementation notes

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


## Acceptance gates
- The area is covered by automated tests.
- User-facing states are represented in UI and docs.
- Data changes have migrations and fixtures.
- Logs are structured and redacted.
- Run history and manifests remain consistent.

## Design-specific requirements
- Clear comparison grids.
- Dense but readable production UI.
- Fast filters and keyboard-friendly gallery.
- Status chips for pending/running/success/failed/approved/rejected/needs-review.
- Accessibility target: WCAG 2.2 AA for core workflows.

---

## Codex Prompt

You are Codex working in the bulkIMG repository. Build the full production-grade product described here, not a throwaway script, prototype or simplified interim path. Preserve package ownership, typed contracts, database migrations, worker state machines, provider boundaries and verification gates. Never mark work complete until lint, typecheck, unit tests, relevant integration tests and relevant Playwright flows pass. Do not introduce broad helper buckets, duplicate core models, renderer secret access or provider-specific coupling in UI code.

### Task
Implement the `UI Specification` area for bulkIMG.

### Scope
Implement and verify the UI Specification area according to this document.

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
Relevant files for `03_Design/UI_Specification.md` and associated product packages.

### Verification
Run:
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- affected contract tests
- affected integration tests
- affected Playwright tests

Also add or update documentation and fixtures for the area.

## Compare Providers on This Batch UI
The UI must include a first-class compare workflow after CSV validation:
- provider multi-select
- sample mode selector
- exact prompt passthrough badge
- cost/time estimate
- side-by-side comparison gallery
- failed provider result cards
- winner selection
- apply winner to batch confirmation
- compare history

The gallery must group by sampled prompt and show one provider card per selected provider. The user must be able to visually compare outputs without leaving the app.

---

# Embedded Complete UI/UX Specification

# Komplett UI/UX-spec

## AI Game Asset Production Studio

Arbeidsnavn: **AURORA Asset Studio**
Designretning: **Dark Studio Minimal**
Kjernefølelse: **rolig, presis, visuelt lekker, ekstremt praktisk**

Dette skal ikke føles som “enda en AI-generator”. Det skal føles som et **profesjonelt studio for å produsere, sammenligne, godkjenne og eksportere game assets**.

Produktet har mange kraftige funksjoner: CSV-import, prompt-validering, multi-provider testing, batch queue, galleri-review, bilde-QA, approve/reject/regenerate, provider comparison, run history og eksport til spillmotorer . Derfor må UI-et gjøre én ting ekstremt godt:

> Skjule kompleksitet helt til brukeren trenger den.

---

# 1. Produktfølelse

## Det skal føles slik

Når brukeren åpner appen:

> “Dette er ryddig. Jeg skjønner hva jeg skal gjøre. Jeg stoler på at dette ikke kaster bort penger eller lager kaos.”

Når brukeren har importert CSV:

> “Appen forstår batchen min før den begynner å generere.”

Når brukeren tester bildegeneratorer:

> “Nå ser jeg faktisk hvilken modell som passer best før jeg kjører hele batchen.”

Når brukeren reviewer bilder:

> “Jeg kan raskt godkjenne, forkaste og regenerere uten å miste oversikt.”

Når brukeren eksporterer:

> “Bare godkjente assets går videre. Jeg har kontroll.”

---

# 2. Designprinsipper

## 2.1 Én hovedhandling per skjerm

Hver skjerm skal ha én tydelig primærhandling:

| Skjerm        | Primærhandling         |
| ------------- | ---------------------- |
| Home          | Import CSV             |
| Import        | Test providers         |
| Provider Test | Use winner for batch   |
| Generate      | Start / Pause batch    |
| Review        | Approve selected       |
| Export        | Export approved assets |

Dette følger AURORA-prinsippet om at kompleksitet skal være skjult til den trengs, og at én tydelig primærhandling skal dominere hvert steg .

## 2.2 Bildet først, UI-et i bakgrunnen

Siden bildevisning og preview er en av de viktigste delene, skal UI-et nesten forsvinne rundt bildene.

Det betyr:

* mørk studio-modus som default
* store bildeflater
* lite tekst rundt bildene
* metadata sekundært
* kontroller samlet og konsekvente
* ingen sterke provider-farger som konkurrerer med bildet

## 2.3 Profesjonell kontroll uten rot

Brukeren skal kunne kjøre 50, 500 eller 5000 bilder, men aldri føle at skjermen er overfylt.

Kontrollene finnes, men grupperes:

* vanlige handlinger synlig
* avanserte handlinger i inspector eller `More`
* tekniske logs skjult bak “View details”
* QA-resultater som korte badges

## 2.4 Trust før automasjon

Appen skal aldri bare “sette i gang” uten at brukeren forstår kostnad, risiko, valgt provider og output. Dette matcher AURORA-linjen om sikkerhet, godkjenning, audit og kontroll .

---

# 3. Overordnet layout

Desktop-layouten bør være en ren 3-delt struktur:

```text
┌──────────────────┬──────────────────────────────────────┬──────────────────────┐
│ Sidebar          │ Main Workspace                       │ Inspector            │
│                  │                                      │                      │
│ Project          │ Active screen                        │ Selected item        │
│ Runs             │ CSV preview / Provider test / Gallery│ Prompt / QA / Actions│
│ Assets           │ Queue / Export                       │ Metadata             │
│ Providers        │                                      │                      │
│ Settings         │                                      │                      │
└──────────────────┴──────────────────────────────────────┴──────────────────────┘
```

Dette bygger videre på anbefalt AURORA desktop-struktur med sidebar, chat/workspace og detaljpanel, men tilpasset en asset production workflow .

---

# 4. App navigation

## Venstre sidebar

Sidebar skal være smal, rolig og stabil.

```text
AURORA Asset Studio

Dashboard
Import
Provider Test
Generate
Review
Export
Runs
Settings
```

## Sidebar-regler

* Ingen undermenyer i produkt.
* Aktiv seksjon markeres med subtil accent.
* Ikke bruk store fargede bakgrunner.
* Ikke vis tall overalt, kun viktige badges.

Eksempel:

```text
Review      12
Export      140
```

---

# 5. Visuell stil

## 5.1 Tema

Default tema:

> **Dark Studio Neutral**

Ikke ren svart. Ikke neon. Ikke “AI SaaS lilla”.
Det skal føles som et bilde-/designstudio.

## 5.2 Fargepalett

```css
:root {
  --bg-app: #0E0F11;
  --bg-panel: #14161A;
  --bg-card: #191B20;
  --bg-card-hover: #1E2128;
  --bg-elevated: #20232A;
  --bg-image-well: #101114;

  --border-subtle: #2A2E36;
  --border-strong: #3A404B;

  --text-primary: #F2F3F5;
  --text-secondary: #A6ABB4;
  --text-muted: #6F7682;

  --accent: #8B9CFF;
  --accent-hover: #A5B2FF;
  --accent-soft: rgba(139, 156, 255, 0.14);

  --success: #58C88A;
  --warning: #E6B450;
  --danger: #FF6B6B;
  --info: #6EA8FF;
}
```

## 5.3 Bruk av farger

Accent brukes kun til:

* valgt bilde
* primærknapp
* aktiv tab
* focus ring
* anbefalt handling

Statusfarger brukes kun som små chips:

```text
Approved
Needs review
Rejected
Failed
Generating
```

Ikke store fargede kort. Ikke farger som dekor.

Dette følger Taste Engine-prinsippet: premium UI kommer fra sterk spacing, konsekvente tokens, rolig overflate, tydelige states og bevisst bruk av aksent — ikke pynt .

---

# 6. Typografi

## Font-retning

Bruk en moderne, nøytral sans-serif:

* Inter
* Geist
* SF Pro
* eller tilsvarende

## Typografisk skala

```text
Page title:       28–32 px / semibold
Section title:    18–20 px / semibold
Card title:       14–15 px / medium
Body:             14–15 px / regular
Metadata:         12–13 px / regular
Tiny label:       11–12 px / medium
```

## Regel

Ikke bruk for mange størrelser. Premium-følelsen kommer fra ro og konsistens.

---

# 7. Spacing og radius

## Spacing system

```text
4 / 8 / 12 / 16 / 24 / 32 / 48
```

## Radius

```text
Small controls:       8 px
Inputs/buttons:       10–12 px
Cards:                16 px
Large preview panels: 20–22 px
```

## Shadows

Nesten ingen tunge skygger.

Bruk heller:

* border
* subtil elevation
* mørkere image well
* selected ring

---

# 8. Hovedflyten

Dette er den ideelle flyten:

```text
Home
→ Import CSV
→ Validate CSV
→ Provider Test Bench
→ Choose winning provider/rules
→ Start batch generation
→ Review gallery
→ Approve / reject / regenerate
→ Export approved assets
→ Save run history
```

Denne flyten matcher de fem viktigste verdensklasse-funksjonene fra produktbeskrivelsen: CSV-preview, job queue, galleri-review, automatisk bilde-QA og eksportpipeline .

---

# 9. Home

## Formål

Gi brukeren en rolig start og tre tydelige valg.

## Layout

```text
Good morning.
What do you want to produce today?

[ Import CSV ]     [ Compare providers ]     [ Continue last run ]

Recent runs

Match-3 Fruit Tiles
182 assets · 140 approved · Last edited today

Fantasy Inventory
64 assets · 51 approved · Last edited yesterday

Cozy Farm Objects
310 assets · 290 exported · Last edited last week
```

## Primærhandling

```text
Import CSV
```

## UX-regel

Ikke vis dashboard-statistikk først. Først skal brukeren bare komme i gang.

---

# 10. Import CSV

## Formål

Appen skal forstå CSV-en før den gjør API-kall.

CSV-en bør sjekkes for:

* manglende prompt
* manglende filename
* dupliserte filnavn
* ugyldige filnavn
* for lange prompts
* tomme prompts
* manglende category/section
* samme prompt brukt flere ganger
* output-fil finnes allerede

Dette er kritisk fordi input-feil ellers blir dyre output-feil .

## Import-resultat

```text
CSV analyzed

182 assets found
169 ready
7 warnings
4 blocked

Recommended next step:
Test image providers before running the full batch.

[Test providers]   [Fix issues]   [Skip test]
```

## CSV preview

```text
┌──────────────────────────────────────────────────────────────┐
│ match3_assets.csv                                             │
│ 182 rows · 169 ready · 7 warnings · 4 blocked                  │
├──────────────────────────────────────────────────────────────┤
│ Search filename or prompt...                                  │
│ [All] [Ready] [Warnings] [Blocked] [Duplicates]               │
├─────┬────────────────┬────────────┬──────────┬───────────────┤
│     │ Filename       │ Category   │ Status   │ Prompt        │
├─────┼────────────────┼────────────┼──────────┼───────────────┤
│ ✓   │ apple_01.png   │ fruit      │ ready    │ glossy apple… │
│ !   │ berry_01.png   │ fruit      │ warning  │ may include…  │
│ ✕   │ tree?.png      │ env        │ blocked  │ invalid name  │
└─────┴────────────────┴────────────┴──────────┴───────────────┘
```

## Inspector ved valgt rad

```text
tree?.png

Issue
Filename contains invalid character: ?

Suggested fix
tree_01.png

Prompt quality
✓ Not empty
✓ Good length
! Does not mention transparent background

Actions
[Apply suggested fix]
[Edit row]
[Ignore warning]
```

---

# 11. Provider Test Bench

Dette er en av de viktigste skjermene i hele appen.

## Formål

Brukeren skal kunne teste én eller flere prompts fra CSV-en i flere bildegeneratorer, se resultatene side by side og velge hvilken generator som passer best for akkurat denne batchen.

Dette er direkte basert på behovet om å sende samme prompt til flere image generators, sammenligne resultatene, velge vinner og eventuelt bruke den generatoren videre i batchen .

---

## 11.1 Steg 1: Velg test-prompts

Appen bør automatisk foreslå representative prompts.

```text
Choose sample prompts

AURORA selected 4 prompts from different categories.

[x] blueberry_tile_01.png      fruit tile
[x] gold_coin_01.png           currency
[x] wooden_crate_01.png        environment
[x] settings_icon_01.png       UI icon
[ ] character_hat_01.png       wearable

[Continue]
```

## Regel

Ikke bare test første rad. Velg prompts fra ulike categories/sections.

---

## 11.2 Steg 2: Velg providers

```text
Choose providers to compare

[x] Gemini / Imagen
[x] OpenAI Images
[x] Stability
[ ] Replicate
[ ] Local model

Output
1 image per provider per prompt

[Run provider test]
```

## Advanced, collapsed

```text
Advanced
Aspect ratio
Transparent background
Style profile
Seed behavior
Quality level
```

Advanced skal være skjult som default.

---

## 11.3 Steg 3: Side-by-side comparison

Dette er hovedopplevelsen.

```text
Provider Test Bench

Prompt
“Blueberry match-3 tile, glossy, cute, centered, transparent background”

┌──────────────────┐ ┌──────────────────┐ ┌──────────────────┐
│ Gemini       8.2s│ │ OpenAI      11.1s│ │ Stability   14.3s│
│                  │ │                  │ │                  │
│      IMAGE       │ │      IMAGE       │ │      IMAGE        │
│                  │ │                  │ │                  │
│ ✓ Transparent    │ │ ✓ Centered       │ │ ! Weak silhouette │
│ ✓ Clean edge     │ │ ! Slight crop    │ │ ✓ Correct size    │
│                  │ │                  │ │                  │
│ [Choose]         │ │ [Choose]         │ │ [Regenerate]      │
└──────────────────┘ └──────────────────┘ └──────────────────┘
```

## Viktig

Bildene skal være store. Provider Test Bench må ikke føles som en tabell. Det skal føles som et visuelt prøverom.

---

# 12. Bilde-preview-system

Dette må være på topp.

## 12.1 Preview modes

Brukeren bør kunne bytte mellom:

```text
Grid
Focus
Compare
Inspect
```

## Grid

For rask sammenligning av flere providers eller assets.

## Focus

Ett bilde stort i midten.

## Compare

To eller flere bilder side-by-side.

## Inspect

Zoom, QA, metadata og prompt.

---

## 12.2 Preview backgrounds

Selve appen er mørk, men bildet må kunne testes på ulike bakgrunner:

```text
Background:
[Checker] [Dark] [Light] [Game UI] [Custom]
```

## Bakgrunner

```text
Checkerboard light:  #E6E8EC / #F7F8FA
Checkerboard dark:   #2A2D33 / #1C1E23
Dark preview:        #111318
Light preview:       #F4F5F7
Game UI preview:     user preset
```

Dette er viktig fordi transparent game assets kan se bra ut på mørk bakgrunn og dårlig ut på lys bakgrunn.

---

## 12.3 Preview tools

Minimum:

```text
Fit
100%
200%
Zoom
Pan
Checkerboard
Safe area
Silhouette
```

## Safe area

Viser om motivet er for nær kanten.

## Silhouette mode

Gjør motivet svart/hvitt for å vurdere lesbar form.

Dette er spesielt viktig for:

* match-3 tiles
* inventory icons
* UI icons
* små game objects

---

## 12.4 Bildekort

Hvert bildekort skal være rent:

```text
┌──────────────────────────────┐
│ Gemini                 8.2s  │
│                              │
│          IMAGE               │
│                              │
│ ✓ Transparent  ✓ Centered    │
│                              │
│ [Choose]                    │
└──────────────────────────────┘
```

## Ikke slik

```text
[Approve] [Reject] [Regenerate] [Details] [Copy] [Open] [Save]
```

For mange knapper ødelegger roen.

## Slik

```text
[Choose]
•••
```

Alt sekundært ligger under menyen.

---

# 13. Velge vinner

Når brukeren velger et bilde:

```text
Gemini selected for blueberry_tile_01.png

Apply this choice to:

[ ] This asset only
[x] This category: fruit tiles
[ ] Similar prompts
[ ] Entire batch

[Apply choice]
```

## Provider rules

Etter flere valg:

```text
Provider rules for this batch

fruit_tiles      → Gemini
ui_icons         → OpenAI
environment      → Stability
fallback         → Gemini

[Use these rules for full batch]
```

Dette er der appen begynner å føles virkelig smart.

---

# 14. Provider summary

Etter test:

```text
Provider test summary

4 prompts tested
3 providers compared
12 images generated

Wins
Gemini       3
OpenAI       1
Stability    0

Recommendation
Use Gemini as fallback provider.
Use OpenAI for UI icons.

[Use recommended setup]   [Edit rules]
```

Dette bør være rolig og objektivt. Ikke overdriv med AI-språk.

---

# 15. Generate / Batch Queue

## Formål

Gi full kontroll over batchen uten å overvelde.

Batch-motoren bør støtte:

* pending
* validating
* generating
* success
* failed
* skipped
* needs_review
* approved
* rejected
* pause
* resume
* cancel
* retry failed
* retry selected
* regenerate single asset
* skip existing
* continue from last run

Dette er kjernen i en profesjonell batch-motor .

## Layout

```text
Generate

Ready to start batch

182 assets
Provider rules:
- fruit tiles → Gemini
- UI icons → OpenAI
- fallback → Gemini

Estimated cost: $7.80
Estimated time: 18 min
Existing files: 12 skipped

[Start batch]
```

Under kjøring:

```text
Generating

182 total · 5 generating · 140 success · 12 failed
Estimated remaining: 11 min
Current cost: $4.82

[Pause] [Retry failed] [Cancel]

Queue
blueberry_01.png     generating     Gemini
apple_01.png         success        Gemini
settings_icon.png    success        OpenAI
cherry_02.png        failed         rate limit
coin_gold.png        pending        Gemini
```

## Error UX

Dårlig:

```text
API error 429.
```

Bra:

```text
Rate limit from Gemini.

The app paused this provider for 60 seconds and will retry automatically.

[View technical log]
[Retry now]
```

---

# 16. Review Gallery

Dette er produksjonsskjermen.

## Layout

```text
Review

[All] [Needs review] [Approved] [Rejected] [Failed] [Favorites]

Search filename, category or prompt...

┌────────────┐ ┌────────────┐ ┌────────────┐ ┌────────────┐
│ image      │ │ image      │ │ image      │ │ image      │
│ apple_01   │ │ berry_01   │ │ coin_01    │ │ tree_01    │
│ Approved   │ │ Needs rev. │ │ Rejected   │ │ Approved   │
└────────────┘ └────────────┘ └────────────┘ └────────────┘
```

## Inspector

```text
apple_01.png

Status
Approved

Prompt
Glossy red apple match-3 tile, cute, centered, transparent background...

Provider
Gemini / Imagen

QA
✓ Transparent background
✓ 512 × 512
✓ Object centered
✓ Clean silhouette
! Slight shadow near edge

Versions
v001
v002 selected

Actions
[Approve]
[Reject]
[Regenerate]
[Compare providers]
```

Galleri med thumbnails, metadata, review-status og handlinger er en av de viktigste delene av et profesjonelt produksjonsverktøy .

---

# 17. Review interactions

## Keyboard shortcuts

For rask review:

```text
A = Approve
R = Reject
G = Regenerate
F = Favorite
Space = Preview large
Arrow keys = Next / previous
```

## Batch actions

```text
Approve selected
Reject selected
Regenerate selected
Export selected
```

Men batch actions vises kun når flere er valgt.

---

# 18. Regeneration

Når et bilde er dårlig, skal brukeren slippe å starte på nytt.

## Regenerate menu

```text
Regenerate

[Same prompt]
[Variation]
[Fix transparent background]
[Make more icon-like]
[Improve silhouette]
[Remove unwanted shadow]
[Try another provider]
```

## For rejected assets

```text
Regenerate rejected only
Regenerate failed only
Regenerate selected category
```

Dette matcher ønsket om smart regeneration og kontroll på enkeltassets .

---

# 19. Versioning

Regenerering skal ikke overskrive gamle filer.

Eksempel:

```text
tree_01_v001.png
tree_01_v002.png
tree_01_v003.png
```

## Version UI

```text
Versions

v001   rejected
v002   selected
v003   needs review

[Promote to final]
[Compare versions]
[Restore previous]
```

Dette er spesielt viktig for spillproduksjon, hvor det ofte er nødvendig å sammenligne og gjenopprette tidligere varianter .

---

# 20. QA-system

Automatisk bilde-QA bør vises som rolige badges, ikke som en stor teknisk rapport.

## QA checks

```text
File created
Correct resolution
Transparent background
Not empty
Object centered
Clean silhouette
No visible text
No watermark
Correct aspect ratio
Normal file size
Safe edge padding
```

For game assets:

```text
Object centered
Clean silhouette
Transparent background
Consistent scale
No UI-breaking edges
No unwanted shadows
```

Dette er en sentral forskjell mellom et vanlig generatorverktøy og et profesjonelt asset production tool .

---

# 21. Export

## Formål

Bare godkjente assets skal videre til produksjon.

## Layout

```text
Export approved assets

Target
[Unity] [Godot] [Unreal] [Web] [Custom]

Rules
[x] Approved only
[x] Resize to 512 × 512
[x] Trim transparent padding
[x] Add 24 px padding
[x] Generate metadata JSON
[ ] Create spritesheet
[ ] Create atlas JSON

Output folder
/game/assets/match3/

[Preview export]
```

## Export preview

```text
Export preview

140 approved assets will be exported
0 rejected assets included
12 failed assets skipped
30 pending assets ignored

Files:
- PNG assets
- metadata.json
- thumbnails

[Export now]
```

Export pipeline til Unity, Godot, spritesheets, metadata, resize, padding, thumbnails og approved-only er en killer feature for dette produktet .

---

# 22. Dashboard

Dashboard skal være enkelt, ikke analytisk støy.

```text
Dashboard

Current project
Match-3 Fruit Tiles

182
Total assets

140
Approved

20
Rejected

12
Failed

Progress by category
Fruit tiles      55 / 60 approved
UI icons         50 / 67 approved
Environment      15 / 25 approved
Characters       20 / 30 approved

Next recommended action
12 assets failed because of rate limit.

[Retry failed]
```

## Regel

Dashboard skal alltid ha én anbefalt neste handling.

---

# 23. Settings

Settings skal være tydelig, men ikke dypt teknisk.

```text
Settings

Providers
API keys
Generation defaults
QA rules
Export presets
Safety limits
Project memory
```

## Provider settings

```text
OpenAI Images
Status: Connected
API key: ••••••••••••••••••
Last tested: Today, 13:42

[Test connection]
```

## Connection result

```text
Connection OK
Quota OK
Model available
```

API-nøkler skal aldri vises i klartekst. Dette følger sikkerhetsprinsippet om å beskytte secrets og bruke redacted logging .

---

# 24. Empty states

Gode empty states gjør appen renere.

## Ingen CSV

```text
No assets imported yet.

Start with a CSV file containing filename, prompt and category.

[Import CSV]
```

## Ingen providers

```text
No image providers connected.

Connect at least one provider to generate assets.

[Add provider]
```

## Ingen generated assets

```text
No images generated yet.

Test providers first or start the full batch.

[Test providers]
```

## Ingen rejected assets

```text
Nothing rejected.

Your current batch looks clean so far.
```

---

# 25. Loading states

Loading må føles presist og rolig.

## CSV analysis

```text
Reading CSV
Checking filenames
Validating prompts
Looking for duplicates
Preparing preview
```

## Provider test

```text
Generating provider samples

Gemini       generating
OpenAI       queued
Stability    queued
```

## Batch generation

```text
Generating 5 of 182

Current:
blueberry_01.png
```

Ingen store spinners uten kontekst.

---

# 26. Error states

Errors skal være menneskelige og handlingsbare.

## Provider error

```text
OpenAI returned an error.

No image was saved.
You can retry this asset, switch provider or skip it.

[Retry]
[Try another provider]
[Skip]
```

## CSV error

```text
4 rows are blocked.

These rows cannot be generated until filenames are fixed.

[Review blocked rows]
```

## API key error

```text
Gemini API key failed.

The key may be invalid or missing access to the selected model.

[Test key]
[Edit key]
```

---

# 27. Motion og interaksjon

Motion skal være subtilt, raskt og praktisk.

## Timing

```text
Hover:        80–120 ms
Panel open:   140–180 ms
Modal open:   160–200 ms
Success tick: 180–240 ms
```

## Bruk motion til

* markere valgt bilde
* flytte asset fra needs review til approved
* vise at en provider-test er ferdig
* åpne inspector
* bytte preview background

## Ikke bruk motion til

* store dekorative animasjoner
* konfetti
* lange AI-lasteanimasjoner
* distraherende glow

---

# 28. Accessibility

Mørk modus må fortsatt være tilgjengelig.

## Krav

* tydelig keyboard focus
* alle handlinger tilgjengelig via tastatur
* status ikke kun med farge
* tekstkontrast minimum WCAG AA
* reduced motion-støtte
* bildekort må ha labels
* shortcuts må kunne slås av/på
* hover-info må også være tilgjengelig via focus

AURORA QA-rubrikken krever at accessibility, clear states, loading/error/success og implementation readiness er en del av design-gaten .

---

# 29. Component inventory

## Core components

```text
Sidebar
Top bar
Primary button
Secondary button
Danger button
Icon button
Segmented control
Status chip
Provider chip
Image card
Image well
Preview toolbar
Inspector panel
CSV table
Queue row
QA badge
Export rule checkbox
Run summary card
Empty state
Error callout
Confirmation modal
```

## ImageCard states

```text
Default
Hover
Selected
Generating
Success
Needs review
Approved
Rejected
Failed
Winner
```

## Button hierarchy

```text
Primary: one per screen
Secondary: safe alternatives
Ghost: low-importance actions
Danger: cancel/delete/reject destructive action
```

---

# 30. Intern struktur i UI-et

For å holde det rent bør appen separere:

```text
Navigation
Workspace
Inspector
Preview
Action footer
```

Ikke bland alt i hovedflaten.

## Eksempel

Når brukeren ser på et bilde:

* Workspace viser bildet
* Inspector viser prompt, QA og metadata
* Footer viser primærhandling
* Sidebar viser hvor man er
* Top bar viser project/run context

---

# 31. Endelig produktomfang

Dette er ikke et midlertidig scope eller en redusert versjon. Dette er kravene til det ferdige produktet som skal bygges før bruk.

## Produktet skal ha

```text
Home
CSV import
CSV validation
CSV preview table
Provider setup
Provider Test Bench
Side-by-side image comparison
Choose winning provider
Category-based provider rules
Start batch generation
Queue with pause/resume/retry/cancel
Review gallery
Approve/reject/regenerate
Fullscreen preview
Checkerboard background
Light/dark/custom preview backgrounds
Safe area overlay
Silhouette preview
Image version history
Retry failed only
Export approved assets
Export metadata JSON
Run history
Settings for API keys
Keyboard shortcuts for review
Accessibility-complete navigation
Security-safe provider credential handling
```

## Produktet skal også støtte avansert produksjonsflyt

```text
Representative prompt sampling
One prompt per category provider comparison
Provider recommendation summary
Provider rules per category and fallback
Saved comparison sessions
Re-openable run history
Per-asset provenance
Per-version approval state
Approved-only export defaults
Engine export presets
Image QA badges and detailed QA inspection
```

## Eksplisitt ikke tillatt som produktretning

```text
Autonomous prompt rewriting by default
Hidden prompt augmentation
Unreviewed provider switching
Untracked overwrites of generated assets
Export of rejected assets by default
Showing API keys in cleartext
Generation without CSV validation
Full-batch generation before user sees provider/cost/output summary
```

AURORA-produktprinsippet er å bevise tillit før automasjon: brukeren skal forstå input, provider-valg, kostnad, risiko, output og review-status før store batcher kjøres.

# 32. Gjennomgående brukeropplevelse

## Før bruk

Brukeren tenker:

> “Jeg har en CSV med mange prompts. Jeg vet ikke hvilken generator som gir best resultat.”

## Home

Appen sier rolig:

> “Start med CSV. Jeg hjelper deg å teste før du kjører alt.”

Følelse:

> Oversikt. Ikke stress.

## Import

Appen analyserer CSV-en og finner problemer før API-kall.

Følelse:

> Trygt. Profesjonelt.

## Provider Test

Brukeren ser samme prompt generert av flere modeller side by side.

Følelse:

> Aha. Nå kan jeg faktisk velge basert på resultat, ikke gjetting.

## Generate

Brukeren ser kostnad, tid, provider-regler og queue.

Følelse:

> Kontroll. Ingen black box.

## Review

Brukeren går gjennom bilder raskt, med store previews og tydelige handlinger.

Følelse:

> Dette er effektivt. Jeg mister ikke oversikten.

## Export

Kun approved assets eksporteres med regler.

Følelse:

> Ferdig. Rent. Produksjonsklart.

---

# 33. Det viktigste “wow moment”

Det største wow-momentet bør være dette:

```text
CSV imported.

I selected 4 representative prompts from your batch.
Test them across your connected image generators before generating all 182 assets.

[Test providers]
```

Så får brukeren dette:

```text
Blueberry tile

Gemini     [image]
OpenAI     [image]
Stability  [image]

Choose the one that best matches this batch.
```

Dette er både smart, praktisk og visuelt sterkt.

---

# 34. Definition of Done

UI/UX er “done” når:

* [ ] Brukeren kan importere CSV uten å lese dokumentasjon.
* [ ] Appen viser CSV-problemer før generering.
* [ ] Brukeren kan teste samme prompt i flere generators.
* [ ] Side-by-side bildevisning er stor, ren og lett å sammenligne.
* [ ] Brukeren kan velge provider for batch eller category.
* [ ] Full batch viser kostnad, tid og status.
* [ ] Review gallery lar brukeren approve/reject/regenerate raskt.
* [ ] Preview støtter checkerboard, dark, light og zoom.
* [ ] Export tar kun approved assets som default.
* [ ] API keys vises aldri i klartekst.
* [ ] Empty/error/loading states er designet.
* [ ] Tastaturflyt fungerer for review.
* [ ] UI-et føles rolig selv med 500+ assets.

---

# 35. Kort oppsummert

Den beste, enkleste og cleaneste løsningen er:

```text
Dark studio UI
+ tre-panel desktop layout
+ CSV-first workflow
+ Provider Test Bench som primær wow-funksjon
+ stor side-by-side image preview
+ rolig batch queue
+ gallery-based review
+ approve/reject/regenerate
+ approved-only export
```

Kjernefølelsen:

> Et mørkt, rolig produksjonsstudio hvor bildene står i sentrum, appen hjelper deg å velge riktig generator før du bruker penger, og hele batchen flyter fra CSV til spillklar export uten rot.
