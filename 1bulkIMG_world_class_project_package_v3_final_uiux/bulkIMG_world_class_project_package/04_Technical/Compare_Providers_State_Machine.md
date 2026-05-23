# Compare Providers State Machine

## CompareRun lifecycle
```text
draft
  -> preflight_validating
  -> ready
  -> running
  -> completed | completed_with_failures | failed | paused | canceling
paused -> running | canceling
canceling -> canceled
completed -> archived
completed_with_failures -> archived
failed -> archived
canceled -> archived
```

## CompareResult lifecycle
```text
queued
  -> provider_calling
  -> provider_returned
  -> writing_file
  -> verifying_file
  -> thumbnailing
  -> success

queued -> canceled
provider_calling -> failed
provider_returned -> failed
writing_file -> failed
verifying_file -> failed
thumbnailing -> failed
failed -> queued  // retry creates new attempt record or superseding result attempt
```

## Preconditions

### draft -> preflight_validating
Requires:
- CSV source file exists
- source snapshot exists
- selected sample mode exists
- selected provider count >= 2
- output workspace writable

Denied when:
- CSV not loaded
- fewer than two providers selected
- no valid prompt rows
- output directory unavailable

### preflight_validating -> ready
Requires:
- provider credentials valid
- provider capabilities compatible
- sample rows resolved
- total projected image count calculated
- exact prompt policy confirmed

Denied when:
- any selected provider lacks credentials
- selected aspect ratio unsupported and user has not changed settings
- sample mode resolves zero prompts
- prompt exactness policy cannot be enforced

### ready -> running
Requires:
- compare jobs created
- compare manifest initialized
- output folders initialized

Denied when:
- job creation count does not equal prompts × providers
- manifest write fails

### running -> completed
Requires:
- every compare result terminal
- every compare result success
- files verified

### running -> completed_with_failures
Requires:
- every compare result terminal
- at least one success
- at least one failed/canceled/skipped provider result

### running -> failed
Requires:
- every compare result terminal
- zero successful results
- failure summary stored

### any active -> canceling
Requires:
- user requested cancel or system stop condition triggered

### canceling -> canceled
Requires:
- no provider calls still active or cancel timeout reached
- cancel status persisted

## Stop conditions
- all selected providers fail credential validation
- projected cost exceeds confirmed limit
- output path becomes unavailable
- global cancel requested
- provider exactness violation detected
- repeated internal artifact write failures

## Invariants
- A compare run must never silently mutate prompts.
- A compare run must never hide failed provider results.
- A compare run must never mark success before file verification.
- A compare result must be traceable to source row, provider and model.
- A winner decision must reference a successful compare result.
- A batch provider strategy must reference a compare decision or explicit manual selection.

## Verification gates
Before allowing “Use Winner for Full Batch”:
- at least one successful compare result exists
- selected winner exists
- selected winner references a successful result
- strategy preview can resolve provider for every affected row
- user confirms strategy scope

## Status bundle mapping
The compare workflow must produce a compact operational status object for UI and logs:
- facts
- assumptions
- ambiguity_flags
- verification_state
- recommended_next_action
- fallback_action
- closure_readiness
- repo_health when implementation is changed

This follows the project’s verification-first operating model.
