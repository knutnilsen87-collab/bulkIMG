# CODEX_STATUS_BUNDLE_OPERATING_RULES.md

# Codex Status Bundle Operating Rules

**Project:** bulkIMG / AURORA Asset Studio  
**Purpose:** Make `status_bundle` the always-current operational truth for Codex, so every coding session can restart safely, preserve context, avoid false progress, and keep repo health visible.

---

## 1. Non-negotiable rule

Codex must always treat `status_bundle` as the operational truth.

No meaningful work may start, continue, or close unless Codex has:

1. read the latest `status_bundle`;
2. confirmed the current task, scope, assumptions, blockers, and next action;
3. updated the bundle before and after meaningful transitions;
4. written verification evidence before claiming success;
5. recorded repo-health impact before closing.

If no valid `status_bundle` exists, Codex must create one before making code changes.

---

## 2. Recommended file placement

Add this document to the project as:

```text
/docs/governance/CODEX_STATUS_BUNDLE_OPERATING_RULES.md
```

Create these runtime files in the repo:

```text
/status_bundle/
  status_bundle.latest.json
  status_bundle.v001.json
  status_bundle.v002.json
  status_bundle.final.json
  archive/
```

Optional, if you prefer hidden operational files:

```text
.codex/status_bundle.latest.json
.codex/status_bundle.v001.json
.codex/status_bundle.final.json
```

Use one canonical location only. Do not split status across multiple hidden notes, TODO files, scratchpads, or chat summaries.

---

## 3. Why this exists

The project is complex enough that Codex must not rely on memory, vague chat context, or partial assumptions.

The bundle exists to answer, at all times:

```text
What is the current state?
Why is it the current state?
What is the safest next action?
What evidence exists?
What is still unverified?
What must not be changed?
How do we recover if this goes wrong?
```

---

## 4. Codex boot sequence

At the start of every session, Codex must do this before editing files:

```text
1. Locate status_bundle.latest.json.
2. Read it fully.
3. Summarize:
   - current phase
   - current scope
   - locked decisions
   - unresolved ambiguity
   - next action
   - fallback action
   - verification requirements
   - repo-health constraints
4. Inspect only the files needed for the next action.
5. Update the bundle if the session context changes.
6. Only then make changes.
```

If the bundle is missing:

```text
1. Create status_bundle.v001.json.
2. Create status_bundle.latest.json.
3. Set lifecycle_state = "created".
4. Set ambiguity_flags = ["status_bundle_missing_before_session"].
5. Set recommended_next_action = "inspect_project_structure_and_confirm_scope".
6. Do not make feature changes until scope is established.
```

---

## 5. Required update moments

Codex must update `status_bundle` at every meaningful transition.

Required update points:

```text
intake
scope confirmation
repo/file inspection
plan
before code change
after code change
after test/lint/typecheck/build
after failed verification
after replan
after user-facing artifact creation
before final response
when blocked
when assumptions change
when repo-health risk changes
```

A bundle update is required even when the result is failure, partial progress, blocked, or rollback.

---

## 6. Status bundle lifecycle states

Use these states consistently:

```text
created
classified
mapped
planned
gated
executing
verifying
reviewing
succeeded
partial
failed
rolled_back
blocked
```

For bulkIMG, optional domain overlay states may include:

```text
csv_import_mapped
provider_contract_mapped
provider_compare_planned
provider_compare_implemented
generation_queue_implemented
review_gallery_implemented
export_pipeline_implemented
qa_checks_implemented
settings_security_implemented
```

Never invent one-off state names unless the bundle explains why.

---

## 7. Required status bundle schema

Use this JSON structure as the canonical operational contract.

```json
{
  "bundle_id": "SB-bulkimg-0001",
  "bundle_version": 1,
  "project": "bulkIMG / AURORA Asset Studio",
  "domain": "ai_game_asset_production",
  "run_id": "RUN-YYYYMMDD-HHMM",
  "created_at": "YYYY-MM-DDTHH:MM:SSZ",
  "updated_at": "YYYY-MM-DDTHH:MM:SSZ",

  "current_state": {
    "lifecycle_state": "created",
    "domain_overlay_state": null,
    "status": "active",
    "blocked": false,
    "terminal_state": false,
    "promotion_allowed": false
  },

  "summary": {
    "short_summary": "",
    "technical_summary": "",
    "user_visible_summary": ""
  },

  "scope_lock": {
    "current_task": "",
    "in_scope": [],
    "out_of_scope": [],
    "must_not_change": [],
    "allowed_files_or_areas": [],
    "sensitive_files_or_areas": []
  },

  "locked_decisions": [
    {
      "decision": "Use exact CSV prompt passthrough by default.",
      "reason": "Provider comparison must be fair and traceable.",
      "source": "project_spec",
      "can_reopen_if": "User explicitly enables prompt transformation."
    }
  ],

  "facts": [],
  "assumptions": [],
  "ambiguity_flags": [],

  "plan": {
    "bounded_plan": [],
    "rollback_path": "",
    "stop_conditions": [],
    "verification_plan": []
  },

  "execution_contract": {
    "next_action_type": "inspect | design_patch | code_patch | verify_only | review | replan",
    "next_action_target": "",
    "next_action_instruction": "",
    "success_condition_for_next_action": "",
    "verification_for_next_action": ""
  },

  "progress_tracking": {
    "phase": "",
    "percent": 0,
    "blocker": null,
    "completed": [],
    "remaining": []
  },

  "evidence_layer": {
    "artifact_refs": [],
    "files_inspected": [],
    "files_changed": [],
    "commands_run": [],
    "test_results": [],
    "known_gaps": []
  },

  "verification_state": {
    "status": "not_started",
    "must_check": [],
    "maybe_check": [],
    "defer_if_reversible": [],
    "passed_checks": [],
    "failed_checks": [],
    "false_green_risk": "unknown",
    "residual_risk": "unknown"
  },

  "repo_health": {
    "status": "unknown",
    "structure_fit": "",
    "ownership_fit": "",
    "duplication_risk": "unknown",
    "boundary_violation_risk": "unknown",
    "temporary_mess_introduced": false,
    "cleanup_performed": [],
    "follow_up_required": [],
    "repo_health_verdict": "unknown"
  },

  "authority_trace": {
    "policy": "not_checked",
    "risk": "not_checked",
    "trust": "not_checked",
    "approval": "not_required",
    "orchestrator_decision": "continue"
  },

  "recommended_next_action": "",
  "fallback_action": "",
  "stop_path_signal": "",
  "restart_layer": {
    "how_to_resume": "",
    "first_file_to_open": "",
    "first_command_to_run": ""
  },

  "closure_readiness": {
    "can_claim_success": false,
    "blocked_by": [
      "verification_not_run"
    ],
    "required_before_success": []
  }
}
```

---

## 8. Minimum bundle fields that must never be empty

Before Codex edits code, these fields must be populated:

```text
current_state.lifecycle_state
summary.short_summary
scope_lock.current_task
scope_lock.in_scope
scope_lock.out_of_scope
execution_contract.next_action_type
execution_contract.next_action_target
execution_contract.next_action_instruction
execution_contract.success_condition_for_next_action
execution_contract.verification_for_next_action
recommended_next_action
fallback_action
restart_layer.how_to_resume
closure_readiness.can_claim_success
repo_health.status
```

If any of these are unknown, Codex must stop and fill them before continuing.

---

## 9. Exact prompt passthrough rule for bulkIMG

For provider comparison and batch generation, the bundle must track whether prompts are exact or transformed.

Default:

```json
{
  "prompt_policy": {
    "mode": "exact_csv_passthrough",
    "style_prefix_enabled": false,
    "negative_prompt_enabled": false,
    "provider_specific_rewrite_enabled": false,
    "allowed_transformations": []
  }
}
```

Hard rule:

```text
In compare mode, the app must send the exact CSV prompt to every selected provider unless the user explicitly enables a prompt transformation feature.
```

Codex must add or preserve tests that prove this.

---

## 10. Provider comparison status tracking

When working on provider comparison, include this in the bundle:

```json
{
  "provider_compare_state": {
    "csv_loaded": false,
    "csv_validation_status": "not_started",
    "selected_sample_mode": null,
    "selected_providers": [],
    "minimum_provider_count_required": 2,
    "same_prompt_to_all_providers": true,
    "image_count_per_provider_per_prompt": 1,
    "comparison_gallery_status": "not_started",
    "winner_selection_status": "not_started",
    "apply_winner_to_batch_status": "not_started"
  }
}
```

Codex may not mark provider comparison as complete unless:

```text
- CSV import is validated.
- At least two providers can be selected.
- Same exact prompt is sent to each provider.
- One image per provider per selected prompt is generated.
- Side-by-side UI exists.
- Winner selection persists.
- Winner can be applied to full batch or category rules.
- Failure cards appear when a provider fails.
- Tests prove prompt passthrough and failure handling.
```

---

## 11. Repo-health gate

Before creating or modifying files, Codex must answer:

```text
1. Is this the correct package, module, and layer?
2. Does this preserve canonical contracts?
3. Does this introduce duplicate provider logic?
4. Does this create a parallel state model outside status_bundle?
5. Does this create hidden coupling between UI, provider, and persistence?
6. Is a new file justified?
7. Will another engineer understand where this logic lives?
```

After execution, Codex must set:

```json
{
  "repo_health": {
    "status": "improved | preserved | degraded",
    "repo_health_verdict": "clean_success | contained_risk | must_fix_now | deferred_with_trigger"
  }
}
```

Codex cannot claim clean success if repo health is degraded.

---

## 12. Verification gate

Codex cannot mark success unless verification evidence exists.

At minimum, for code changes:

```text
lint
typecheck
targeted tests
relevant unit tests
integration tests if workflow behavior changed
manual QA notes if UI changed
```

For provider comparison specifically:

```text
test exact prompt passthrough
test provider selection requires 2+ providers
test first/random/selected/category sampling
test partial provider failure
test winner persistence
test apply winner to batch
test per-category rule if category exists
test no prompt augmentation by default
```

If tests cannot be run, Codex must say so in the bundle and final response.

---

## 13. Ambiguity handling

Ambiguity is not success.

If any of these occur, add an ambiguity flag and map it to an action:

```text
coverage_insufficient
causality_unproven
verification_inconclusive
repo_structure_unclear
provider_contract_unclear
csv_schema_unclear
prompt_policy_unclear
ui_behavior_unclear
persistence_model_unclear
api_credentials_unavailable
manual_qa_required
```

Each ambiguity flag must include:

```json
{
  "flag": "provider_contract_unclear",
  "why_it_matters": "",
  "action_to_resolve": "",
  "owner": "codex",
  "blocks_success": true
}
```

---

## 14. Final response requirement for Codex

At the end of every meaningful task, Codex must provide a compact status bundle summary:

```text
Status bundle updated:
- Bundle version:
- Lifecycle state:
- What changed:
- Verification:
- Repo health:
- Remaining ambiguity:
- Recommended next action:
- Fallback:
```

If the bundle was not updated, Codex must not claim success.

---

## 15. Suggested AGENTS.md / CODEX.md instruction block

Paste this into `AGENTS.md`, `CODEX.md`, or your repo-level Codex instruction file.

```text
Codex must use status_bundle as the operational truth for this repository.

Before any meaningful work:
1. Read /status_bundle/status_bundle.latest.json if it exists.
2. If it does not exist, create it before editing code.
3. Summarize current_state, scope_lock, locked_decisions, ambiguity_flags, execution_contract, verification_state, repo_health, recommended_next_action, and fallback_action.
4. Do not execute code changes without a bounded plan in the bundle.
5. Do not claim success without verification evidence in the bundle.
6. Do not claim clean success if repo_health is degraded.

During work:
- Update status_bundle at intake, plan, execution, verification, review, rollback, blocked, and final outcome.
- Write a new versioned snapshot for meaningful transitions.
- Keep status_bundle.latest.json updated.
- Preserve canonical contracts.
- Do not create duplicate provider abstractions or parallel state systems.
- Do not hide uncertainty; add ambiguity_flags and map each to a resolving action.

For bulkIMG:
- Provider comparison must use exact CSV prompt passthrough by default.
- No style prefix, negative prompt, hidden prompt engineering, provider-specific rewrite, or prompt mutation may occur unless explicitly enabled by the user.
- Provider comparison must support multiple providers, side-by-side results, winner selection, persistence, and applying the winner to full batch or category rules.
- Tests must prove exact prompt passthrough and no automatic prompt augmentation.

At task completion:
- Update status_bundle.final.json if the task is terminal.
- Otherwise update status_bundle.latest.json and the next version snapshot.
- Report bundle version, verification result, repo-health verdict, remaining ambiguity, recommended next action, and fallback.
```

---

## 16. Suggested Codex startup prompt

Use this when starting a new Codex session:

```text
Read CODEX_STATUS_BUNDLE_OPERATING_RULES.md and follow it strictly.

First:
1. Locate and read status_bundle.latest.json.
2. If it does not exist, create status_bundle.v001.json and status_bundle.latest.json using the required schema.
3. Summarize current state, scope, locked decisions, ambiguity flags, verification state, repo health, recommended next action, and fallback.
4. Do not modify product code until the bundle contains a bounded plan and verification plan.

Then perform only the recommended_next_action unless new evidence requires replanning.

For every meaningful transition, write a new status_bundle version and update status_bundle.latest.json.

Do not claim success without verification.
Do not claim clean success if repo health is degraded.
For provider comparison and batch generation, preserve exact CSV prompt passthrough by default.
```

---

## 17. Suggested first bundle for this project

Save this as:

```text
/status_bundle/status_bundle.v001.json
/status_bundle/status_bundle.latest.json
```

```json
{
  "bundle_id": "SB-bulkimg-0001",
  "bundle_version": 1,
  "project": "bulkIMG / AURORA Asset Studio",
  "domain": "ai_game_asset_production",
  "run_id": "RUN-initial",
  "created_at": "YYYY-MM-DDTHH:MM:SSZ",
  "updated_at": "YYYY-MM-DDTHH:MM:SSZ",
  "current_state": {
    "lifecycle_state": "created",
    "domain_overlay_state": "project_spec_ready",
    "status": "ready_for_implementation",
    "blocked": false,
    "terminal_state": false,
    "promotion_allowed": false
  },
  "summary": {
    "short_summary": "Project specification package exists; implementation should start from status_bundle-governed workflow.",
    "technical_summary": "bulkIMG requires CSV import, provider comparison, exact prompt passthrough, batch generation queue, review gallery, QA, versioning, settings/security, and export pipeline.",
    "user_visible_summary": "The project is ready for implementation, but Codex must preserve status_bundle as operational truth."
  },
  "scope_lock": {
    "current_task": "Initialize status-bundle-governed development workflow.",
    "in_scope": [
      "Read project docs",
      "Confirm repo structure",
      "Create implementation plan",
      "Preserve exact CSV prompt passthrough",
      "Use provider abstraction for all generators"
    ],
    "out_of_scope": [
      "Ad hoc prompt rewriting",
      "Hidden state outside status_bundle",
      "Duplicate provider logic",
      "Unverified success claims"
    ],
    "must_not_change": [
      "Prompt passthrough default",
      "Canonical provider contract",
      "Approved-only export default",
      "API key redaction requirement"
    ],
    "allowed_files_or_areas": [],
    "sensitive_files_or_areas": [
      ".env",
      "provider credentials",
      "API key storage",
      "secret handling code"
    ]
  },
  "locked_decisions": [
    {
      "decision": "status_bundle is the operational truth.",
      "reason": "Prevents context loss, false progress, and unverified closure.",
      "source": "CODEX_STATUS_BUNDLE_OPERATING_RULES.md",
      "can_reopen_if": "Only if the user explicitly replaces the governance model."
    },
    {
      "decision": "Provider comparison uses exact CSV prompt passthrough by default.",
      "reason": "Fair comparison requires identical prompt input to all providers.",
      "source": "bulkIMG product spec",
      "can_reopen_if": "User explicitly enables prompt transformation."
    }
  ],
  "facts": [
    "The product is bulkIMG / AURORA Asset Studio.",
    "The app must support CSV-driven asset generation.",
    "The app must support comparing multiple image providers on the same CSV prompt.",
    "The app must let the user choose a winning provider for batch or category."
  ],
  "assumptions": [
    "Implementation repository exists or will be created after this documentation package.",
    "Codex has file-system access to the project root."
  ],
  "ambiguity_flags": [
    {
      "flag": "repo_structure_unconfirmed",
      "why_it_matters": "Implementation placement cannot be verified until the repo is inspected.",
      "action_to_resolve": "Inspect project root and identify app, provider, persistence, and UI boundaries.",
      "owner": "codex",
      "blocks_success": true
    }
  ],
  "plan": {
    "bounded_plan": [
      "Inspect repo structure.",
      "Locate existing docs and provider contracts.",
      "Create or confirm status_bundle folder.",
      "Plan first implementation task based on existing ownership boundaries."
    ],
    "rollback_path": "No product code changes until repo structure and scope are confirmed.",
    "stop_conditions": [
      "No clear repo structure",
      "No writable status_bundle location",
      "Conflicting provider contracts",
      "Missing test framework"
    ],
    "verification_plan": [
      "Confirm status_bundle files exist and validate as JSON.",
      "Confirm next action is bounded before code changes."
    ]
  },
  "execution_contract": {
    "next_action_type": "inspect",
    "next_action_target": "project root and documentation package",
    "next_action_instruction": "Inspect repo structure and identify correct ownership boundaries before implementation.",
    "success_condition_for_next_action": "Codex can name the correct files/modules for the first implementation task.",
    "verification_for_next_action": "List inspected files and update status_bundle.latest.json."
  },
  "progress_tracking": {
    "phase": "initialization",
    "percent": 0,
    "blocker": null,
    "completed": [
      "Project documentation package created"
    ],
    "remaining": [
      "Repo inspection",
      "Implementation planning",
      "First code patch",
      "Verification setup"
    ]
  },
  "evidence_layer": {
    "artifact_refs": [],
    "files_inspected": [],
    "files_changed": [],
    "commands_run": [],
    "test_results": [],
    "known_gaps": [
      "Implementation repo not inspected yet"
    ]
  },
  "verification_state": {
    "status": "not_started",
    "must_check": [
      "JSON validity",
      "repo structure",
      "test framework",
      "provider abstraction boundaries"
    ],
    "maybe_check": [],
    "defer_if_reversible": [],
    "passed_checks": [],
    "failed_checks": [],
    "false_green_risk": "high_until_verification_exists",
    "residual_risk": "medium"
  },
  "repo_health": {
    "status": "preserved",
    "structure_fit": "Not inspected yet.",
    "ownership_fit": "Not inspected yet.",
    "duplication_risk": "unknown",
    "boundary_violation_risk": "unknown",
    "temporary_mess_introduced": false,
    "cleanup_performed": [],
    "follow_up_required": [
      "Confirm canonical provider contract before implementation."
    ],
    "repo_health_verdict": "not_ready_for_clean_success"
  },
  "authority_trace": {
    "policy": "not_checked",
    "risk": "not_checked",
    "trust": "not_checked",
    "approval": "not_required",
    "orchestrator_decision": "continue_with_inspection_only"
  },
  "recommended_next_action": "Inspect the project root and identify correct implementation boundaries.",
  "fallback_action": "If repo structure is missing or unclear, create a repo map and ask for confirmation before coding.",
  "stop_path_signal": "Stop if implementation would require guessing file ownership.",
  "restart_layer": {
    "how_to_resume": "Open status_bundle.latest.json, read execution_contract, then inspect the project root.",
    "first_file_to_open": "status_bundle/status_bundle.latest.json",
    "first_command_to_run": "ls"
  },
  "closure_readiness": {
    "can_claim_success": false,
    "blocked_by": [
      "repo_not_inspected",
      "verification_not_run",
      "implementation_not_started"
    ],
    "required_before_success": [
      "Bounded plan",
      "Code changes",
      "Verification evidence",
      "Repo-health verdict"
    ]
  }
}
```

---

## 18. Stop rules

Codex must stop and replan instead of continuing when:

```text
status_bundle is missing and cannot be created
current task is not bounded
verification plan is absent
repo ownership is unclear
provider contract is unclear
code change would duplicate an abstraction
tests fail twice without new information
generated behavior cannot be verified
prompt passthrough cannot be proven
secrets/API keys may be logged
```

---

## 19. Definition of clean success

Codex may only claim clean success when all are true:

```text
status_bundle.latest.json updated
versioned status_bundle snapshot written
task scope satisfied
verification evidence recorded
repo health improved or preserved
no unresolved blocking ambiguity
next action and fallback recorded
no secrets exposed
no duplicate provider/state abstractions introduced
```

If any of these are false, the result is partial, blocked, or failed — not clean success.
