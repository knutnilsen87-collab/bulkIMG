# Compare Providers UI Specification

## Screen: CSV Import Complete
After CSV import and validation, show a clear decision area:

- CSV filename
- valid prompt count
- invalid row count
- detected categories
- detected sections
- current output destination
- provider readiness summary
- primary action: Compare Providers on This Batch
- secondary action: Skip Comparison and Configure Batch Manually

The compare action is recommended when:
- more than one provider is configured
- CSV has more than one category
- user has not previously selected a provider strategy for this source file

## Screen: Compare Setup

### Left panel: sample selection
Controls:
- Sample mode dropdown:
  - First valid prompt
  - Random N prompts
  - Selected rows
  - One prompt per category
  - Stratified category/section sample
- N selector when applicable
- random seed display + regenerate seed
- row picker button
- category coverage preview

### Right panel: providers
Provider cards:
- checkbox
- provider name
- model selector
- credential status
- capability status
- aspect support
- cost estimate
- last probe
- warning badges

### Footer
Show:
- selected prompts
- selected providers
- total comparison images
- estimated cost
- estimated time
- exact CSV prompt passthrough badge

Primary action:
- Start Comparison

Disabled states:
- no CSV loaded
- CSV invalid
- fewer than 2 providers selected
- no valid sample prompts
- output path unavailable
- credentials missing
- provider unavailable

## Screen: Comparison Running
Show:
- progress by prompt group
- progress by provider
- live result cards as they complete
- cancel button
- pause button if worker supports safe pause
- retry failed after completion

No success toast may appear until all terminal results have been persisted and file-verified.

## Screen: Side-by-Side Comparison Gallery

### Prompt group header
Show:
- filename
- source row
- category
- section
- exact prompt text in expandable block
- prompt hash
- sample mode
- “copy prompt” button

### Provider result card
Card content:
- provider name
- model name
- image thumbnail
- status badge
- duration
- estimated cost
- file verification status
- QA quick flags
- open image
- open folder
- retry this provider
- choose as prompt winner

Card states:
- queued
- running
- success
- failed
- retrying
- chosen winner
- superseded winner

### Winner interaction
When user clicks “Choose”, card becomes highlighted. The group shows:
- selected provider
- chosen model
- decision timestamp
- optional rationale field

### Batch strategy panel
Sticky side panel:
- prompt winners summary
- category winner summary
- provider win counts
- cost/speed summary
- quality notes
- action: Use provider for full batch
- action: Use category winners for full batch
- action: Continue comparing more prompts

## Screen: Apply Provider Strategy
Confirmation modal must show:
- strategy type
- affected rows
- provider mapping
- evidence source compare run
- any unresolved failed provider cards
- exact-prompt mode confirmation
- expected batch cost/time

Buttons:
- Apply Strategy
- Cancel
- Back to Comparison

## Screen: Compare History
Show previous compare runs:
- date
- CSV source
- sample mode
- providers
- result status
- selected winner
- reopen button
- duplicate comparison button

## Accessibility
- Keyboard-select provider cards.
- Winner state must not rely only on color.
- Prompt text must be selectable.
- Image cards must have alt text generated from filename/provider/status.
- Error cards must be readable by screen readers.

## Empty states
- No providers configured: show setup provider credentials action.
- No valid prompts: show CSV validation error list.
- No category column: hide category strategy option but keep whole-batch strategy.

## Copy rules
The UI must explicitly state:
“Comparison uses the exact prompt from the CSV. No extra prompt text is added.”

## Design standard
The compare workflow must feel like a professional visual benchmark, not a debug screen.


---

# Integrated Provider Test Bench Requirements

The Provider Test Bench is a primary product experience, not an optional technical utility.

## Purpose

After CSV validation, the user must be able to test representative prompts from the current CSV across multiple connected image providers, view the results side by side, and choose the provider strategy that best fits the current batch.

## UX feeling

The screen must feel like a visual fitting room:

- large image surfaces
- minimal text around images
- provider metadata as secondary information
- clear Choose action on each card
- no provider colors that compete with the image
- no table-first layout for image comparison

## Prompt integrity rule

For provider comparison, the prompt sent to each provider must be the exact prompt from the CSV row. No style prefix, negative prompt, suffix, hidden provider prompt, automatic rewrite, or “helpful” prompt augmentation is allowed unless the user explicitly enables an advanced prompt-transform setting.

## Recommended sample selection

The app should automatically suggest representative prompts from different categories or sections, rather than only using the first row.

Supported modes:

```text
First valid prompt
Random N prompts
Selected rows
One prompt per category
Stratified category/section sample
```

## Comparison group layout

Each sampled prompt renders as one comparison group. Within the group, one card appears per selected provider.

Each card includes:

```text
Provider name
Generation duration
Image preview
QA badges
Choose button
Overflow menu for secondary actions
```

The image must dominate the card. Secondary controls must be hidden behind a compact menu.

## Winner application flow

When the user chooses a result, show:

```text
Apply this choice to:
[ ] This asset only
[ ] This category
[ ] Similar prompts
[ ] Entire batch
```

After several selections, show provider rules:

```text
fruit_tiles  -> Gemini
ui_icons     -> OpenAI
environment  -> Stability
fallback     -> Gemini
```

The user can then apply these rules to full-batch generation.

## Provider summary

After a provider test, the app shows:

```text
Prompts tested
Providers compared
Images generated
Wins by provider
Recommended fallback provider
Recommended category overrides
```

The summary must be objective and quiet. Do not overstate model quality. Show evidence: selected winners, failures, QA flags, speed and estimated cost where available.
