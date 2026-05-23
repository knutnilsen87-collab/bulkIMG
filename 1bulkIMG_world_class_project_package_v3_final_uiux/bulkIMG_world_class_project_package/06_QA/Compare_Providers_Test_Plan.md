# Compare Providers Test Plan

## Unit tests

### Sampling
- first valid prompt skips invalid rows
- random N stores and reuses seed
- selected rows preserve source row numbers
- one prompt per category covers each category
- stratified category/section sample is deterministic

### Prompt exactness
- compare prompt equals CSV prompt
- hidden style prefix is rejected
- negative prompt injection is rejected
- transform requires explicit prompt_transform_id
- prompt hash changes when prompt changes
- exact mode stores prompt sent to provider

### Decisions
- prompt winner can be selected
- prompt winner must reference successful result
- category winner can be selected
- batch winner can be selected
- superseding decision preserves prior decision

### Provider strategy
- whole-batch strategy resolves every row to default provider
- category strategy resolves known categories
- category strategy uses fallback for missing category
- row strategy overrides category/default
- applying strategy does not auto-start generation

## Integration tests
- create compare run from imported CSV
- preflight fails with one provider selected
- preflight fails with missing credentials
- preflight fails with unsupported aspect ratio
- run creates exactly prompts × providers jobs
- provider failure creates failed card and does not hide other cards
- completed_with_failures is used when partial success occurs
- all provider failure marks compare run failed
- compare outputs persist to deterministic folder structure
- reopen compare session reconstructs gallery
- retry failed provider result creates new attempt/result state
- batch run uses applied provider strategy

## End-to-end tests
1. Import CSV with three prompts.
2. Validate CSV.
3. Open Compare Providers on This Batch.
4. Select Gemini mock and OpenAI mock.
5. Choose first valid prompt.
6. Start comparison.
7. Verify side-by-side result cards.
8. Select winner.
9. Apply winner to full batch.
10. Confirm batch configuration uses selected provider.

## Regression tests
- UI must not show style prefix fields in exact compare mode unless advanced transforms enabled.
- Compare result must not be successful if image file missing.
- User cannot apply failed provider result as winner.
- User cannot compare before CSV validation passes.
- Random sample is reproducible from stored seed.

## Manual QA checklist
- Drag CSV into UI.
- Confirm Compare button appears after validation.
- Confirm provider cards show credential status.
- Confirm fewer than 2 providers blocks start.
- Confirm same prompt text displayed above all provider cards.
- Confirm failed provider card is visible and retryable.
- Confirm chosen winner remains after app restart.
- Confirm “Use Winner for Full Batch” updates batch settings.
- Confirm no raw API key appears in logs or manifests.
