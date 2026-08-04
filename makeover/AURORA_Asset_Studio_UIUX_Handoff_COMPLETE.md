# AURORA Asset Studio
## Full Screen-by-Screen UI/UX Handoff
### Trendsetting 2026–2028 Award-Winning Local AI Image Production Tool

**Version:** 2.0 – Complete Visual + Functional Specification  
**Date:** 31 July 2026  
**Goal:** Every single page fully designed both visually and in workflow so the entire app is production-ready for high-fidelity implementation.

---

## Design System Quick Reference (Aurora Liquid)

**Background:** Deep polar night `#05010F` with living, slow-drifting aurora layers (teal / purple / blue / soft pink, very low opacity).  
**Surfaces:** Liquid Glass – `rgba(12,18,32,0.55)` + `backdrop-blur(28px) saturate(1.4)` + 1px white 10% border + multi-layer soft shadow.  
**Primary accent:** Aurora Teal `#64FFDA`  
**Secondary:** Arctic Blue `#82B1FF` + Mystical Purple `#B388FF`  
**Text:** `#E8F4FD` primary, `#A0B4C8` secondary  
**Typography:** Inter / SF Pro, fluid scale, optical sizing  
**Motion:** 180–320 ms, cubic-bezier(0.22,1,0.36,1), purposeful only  
**Accessibility:** WCAG 2.2 AA+, visible focus rings, color + text + icon, full keyboard, reduced-motion support

**Global chrome (every page):**
- Left collapsible rail (64px icons → 240px labels): Home, New, Review, History, Export, Providers, Settings
- Top bar: Logo + current job name (if any) + search/⌘K trigger + user/local storage indicator
- Bottom status bar: subtle, always present – current progress / connection health / Canva status

---

## 1. Home / Dashboard

### Visual Layout
- Full living aurora background.
- Center: three large asymmetric Liquid Glass Quick Start cards in bento layout.
  - **CSV Batch** (largest, teal accent border, icon of stacked files)
  - **Single Prompt** (medium, blue accent)
  - **Edit Image** (medium, purple accent)
- Each card has soft hover scale + aurora dust particles + short description + “Start” button.
- Right floating glass panel: **Provider Health** – live status dots (green/amber/red), quota remaining bars, last checked timestamp.
- Below cards: “Recent Jobs” horizontal scroll of small glass cards (thumbnail + name + status + date).
- Empty state (no history): calm aurora illustration + single sentence + the three Quick Start cards still visible.

### Functionality
- Click any Quick Start → goes directly into that mode.
- Click provider status → jumps to Providers page focused on that provider.
- Recent job click → opens that job in Review Hub.
- ⌘K available immediately.

### States
- Loading providers: shimmer skeletons in the health panel.
- No API keys set: gentle amber banner “Connect at least one provider to start generating”.

---

## 2. New Work – Mode Selection

### Visual
- Three full-height vertical Liquid Glass cards side-by-side (or stacked on smaller screens).
- Large centered icon + title + 2-line description + primary “Start” button + “Recent templates” link under each.
- Background aurora slightly dimmed to focus attention.

### Functionality
- Click Start → enters the specific flow (CSV / Single / Edit).
- Recent templates open a small floating picker of previously used CSV structures or prompt styles.

---

## 3. CSV Batch – Import & Validation

### Visual Layout
- Top: large dashed Liquid Glass drop zone with upload icon + “Drop CSV or click to browse”. On drag-over: strong teal pulse + “Release to import”.
- Center: virtualized data table inside glass container.
  - Columns: Checkbox | Filename | Prompt (truncated + expand) | Category | Section | Status (colored chip) | Actions (edit / delete)
  - Status chips: green “Ready”, amber “Warning”, red “Error” with tooltip explaining exactly what is wrong.
- Right sticky panel: **Validation Summary**
  - Counts: Ready / Warnings / Errors
  - Progress circle
  - “AI Fix Common Issues” button (teal)
  - List of most common problems with one-click fix suggestions
- Bottom sticky bar: “Validate & Continue” (disabled until zero critical errors) + “Cancel”

### Functionality & Workflow
1. User drops or selects CSV.
2. App parses instantly, shows table, runs validation (filename collisions, empty prompts, invalid characters, length warnings, missing required columns).
3. User can edit cells inline, bulk select + delete, or use AI Fix.
4. When all critical errors are gone → Continue button activates → goes to Generator Selection / Compare setup for the batch.
5. Validation state is saved with the job so user can leave and return.

### Edge states
- Invalid file type → clear error toast + instructions.
- Huge CSV (1000+ rows) → progressive loading + “Showing first 200, full validation in background”.

---

## 4. Single Prompt Studio

### Visual
- Large central glass prompt editor (tall, comfortable, optional monospace toggle).
- Token counter + character count in bottom right of editor.
- “Improve with AI” button (subtle) next to editor.
- Below editor: horizontal row of **Generator chips** (ChatGPT Images, Gemini, Grok, Leonardo AI, Stable Diffusion). Each chip shows live status dot + name. Multi-select.
- Right collapsible parameters panel: Aspect ratio presets, style strength, seed (with randomize), quality, etc.
- Bottom: large “Generate Comparison” primary button.

### Functionality
- User writes prompt → selects one or more generators → optional parameters → Generate.
- “Improve with AI” rewrites the prompt while keeping original intent (shows diff).
- After generation the view morphs smoothly into Compare View with the same prompt preserved.

---

## 5. Compare Results View

### Visual Layout
- Top bar: Original prompt (editable) + action buttons (Send Winner to Review / Use Winner for Full Batch / Regenerate All).
- Main area: responsive grid of result cards (2–5 columns depending on window width).
  - Each card: image thumbnail (hover = larger preview), provider logo + model name, generation time, estimated cost, status.
  - Winner card gets persistent teal glow + checkmark badge.
  - Hover reveals floating action row: Download | Vary | Edit | Send to Review | Set as Winner.
- Empty / loading: skeleton cards with aurora shimmer.

### Functionality
- Click “Set as Winner” → marks it and enables “Use for Full Batch”.
- “Vary” creates a new variant of that specific result.
- “Edit” opens the natural language edit panel on that image.
- “Send Winner to Review” moves the chosen image into Review Hub as pending.
- User can generate more providers without losing previous results.

---

## 6. Batch Generation Theater (Progress View)

### Visual
- Calm, almost meditative full view.
- Center: live masonry grid of completed thumbnails that fade + scale in as they finish.
- Left glass panel: Current filename + overall progress bar (aurora shimmer) + ETA + completed / total count.
- Right glass panel: transparent live log (filterable: All / Errors only).
- Bottom center: large Pause / Resume / Stop buttons in glass.
- User can minimize this theater and continue working in Review on already finished images.

### Functionality
- Job is durable (saved locally). Pause / Resume / Stop work correctly.
- Failed items can be retried individually or as a group later.
- Progress survives app restart.

---

## 7. Review Hub (Core of the Product)

### Visual – Gallery Mode
- Infinite calm masonry / bento of all assets belonging to the current job (or filtered).
- Left filter rail: Status (Pending / Approved / Rejected / All), Provider, Date range, Category, Search.
- Multi-select mode: floating bottom action bar appears with Approve Selected / Reject / Download / Send to Canva / Regenerate.
- Each thumbnail shows small status badge + version count.

### Visual – Spatial Detail View (click any image)
- Center: large high-quality image.
- Bottom or side: **Version Timeline** – horizontal floating depth cards showing Original → Edit 1 → Edit 2… with soft parallax. Click any version to load it.
- Right Liquid Glass panel:
  - Natural language instruction field (“Make lighting warmer, keep exact face and composition”)
  - Preserve chips: Identity / Composition / Style / Layout (toggleable)
  - Provider selector for the edit (defaults to ChatGPT Images or Gemini for true img2img)
  - “Generate Edit” button
- Large Approve / Reject buttons with aurora glow.

### Functionality
- Every edit creates a new immutable version with full metadata (original prompt + user instruction + provider + model + parent ID).
- Approve moves to Approved section and is ready for export.
- Reject keeps it but marks it so it is never exported unless forced.
- Multi-select works across the whole gallery.
- “Approve All Pending” available as power action.

---

## 8. Edit Image (Standalone Mode)

### Visual
- Left: large upload drop zone (or current image).
- Center: dual Before / After view with draggable comparison slider.
- Right: same natural language edit panel + preserve options as in Review Detail.
- Bottom: Generate + version history strip.

### Functionality
- Supports PNG / JPG / WebP up to 20 MB.
- True image-to-image with ChatGPT Images and Gemini.
- Same versioning system as Review Hub.
- Can send result directly into a Review job or export immediately.

---

## 9. Export Center

### Visual
- Two large equal Liquid Glass cards side by side.

**Left card – To This Machine**
- Current export folder path (click to change)
- Naming pattern preview
- Toggle: Include unreviewed results
- Toggle: Generate manifest (JSON + CSV)
- Large “Export to Disk” button

**Right card – Direct to Canva**
- Connection status (Connected / Not connected) + “Connect with Canva / Google”
- Library / folder selector inside Canva
- Same include toggles
- “Send to Canva” button

### Functionality
- Local export creates clean folder structure + handles name collisions + writes manifest with full provenance.
- Canva uses secure OAuth, uploads only approved (or explicitly included) assets.
- Progress overlay with cancel.
- Success state shows “Open folder” or “View in Canva”.

---

## 10. History

### Visual
- Search bar + advanced filters (type, status, provider, date).
- List or card view toggle.
- Each row/card: Name (editable), Type (CSV / Single / Edit), Status, Providers used, Created, Item count, Actions (Open in Review, Re-export, Continue if interrupted, Rename, Delete).

### Functionality
- Full-text search across names, prompts, filenames.
- Jobs can be reopened in exact previous state.
- Soft delete with undo.

---

## 11. Providers & Keys

### Visual
- Vertical list of provider cards (ChatGPT Images, Gemini, Grok, Leonardo AI, Stable Diffusion).
- Each card: logo, live status indicator, model selector (where applicable), masked API key field + “Update Key”, “Test Connection”, usage stats (local only), quota bar if available.

### Functionality
- Keys stored only in OS secure storage / Electron safeStorage.
- Test Connection runs a lightweight check and updates status immediately.
- Status is also reflected on the Dashboard health panel.

---

## 12. Settings

### Sections (accordion or tabs)
- Appearance: Theme intensity, Reduced motion, High contrast mode, Aurora animation strength
- Storage: Default export path, temp folder, history retention
- Canva: Connection management + disconnect
- Keyboard shortcuts overview
- Data: Clear history / Clear all local data (with strong confirmation)
- About: Version + local data location

---

## Global Interactions (available everywhere)

- **⌘K Command Palette**: fuzzy search for any action, job, provider, or recent prompt. AI-powered suggestions.
- **Co-Pilot Sidebar** (toggle): contextual help, “Why did this generation fail?”, prompt improvement suggestions, transparent reasoning.
- Keyboard navigation complete.
- All destructive actions have confirmation + undo where possible.
- Toasts are glass, non-blocking, and auto-dismiss or actionable.

---

## Complete Workflow Map (End-to-End)

1. Home → choose CSV / Single / Edit
2. CSV path: Import → Validate → (optional) Compare sample → Generate Batch → Review Hub → Approve → Export
3. Single path: Prompt Studio → Compare → (optional) Edit → Review → Export
4. Edit path: Upload → Instruct → Generate → Version → Approve / Export
5. At any point: pause, resume, reopen from History, re-export, or send to Canva.

Every step is durable, versioned, and local-first.

---

## Implementation Priority for Visual Fidelity

1. Liquid Glass system + aurora background (foundation)
2. Review Hub spatial versioning (the differentiating feature)
3. Compare View + Batch Theater
4. CSV validation table
5. Export + Providers
6. Polish empty/loading/error states

This document + the generated concept images together constitute a complete visual and functional specification of the entire application. Every page is defined both in how it looks and how it behaves in the full production workflow.

**Handoff is now complete at production-ready depth.**
