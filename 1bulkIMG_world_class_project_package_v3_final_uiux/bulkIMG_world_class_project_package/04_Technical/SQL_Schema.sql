-- bulkIMG SQLite schema for local-first production workspaces.
PRAGMA foreign_keys = ON;

CREATE TABLE projects (
  project_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  workspace_path TEXT NOT NULL,
  settings_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE source_files (
  source_file_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
  original_path TEXT,
  snapshot_path TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  row_count INTEGER NOT NULL,
  validation_status TEXT NOT NULL,
  imported_at TEXT NOT NULL
);

CREATE TABLE asset_requests (
  asset_request_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
  source_file_id TEXT NOT NULL REFERENCES source_files(source_file_id) ON DELETE CASCADE,
  source_row_number INTEGER NOT NULL,
  filename TEXT NOT NULL,
  prompt TEXT NOT NULL,
  section TEXT,
  category TEXT,
  tags_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE providers (
  provider_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  adapter_version TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 0,
  credential_ref TEXT,
  capability_status TEXT NOT NULL DEFAULT 'unknown',
  settings_json TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE runs (
  run_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
  run_type TEXT NOT NULL,
  status TEXT NOT NULL,
  settings_snapshot_json TEXT NOT NULL,
  summary_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  started_at TEXT,
  completed_at TEXT
);

CREATE TABLE generation_jobs (
  job_id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES runs(run_id) ON DELETE CASCADE,
  asset_request_id TEXT NOT NULL REFERENCES asset_requests(asset_request_id) ON DELETE CASCADE,
  provider_id TEXT NOT NULL,
  model_id TEXT NOT NULL,
  job_type TEXT NOT NULL,
  status TEXT NOT NULL,
  priority INTEGER NOT NULL DEFAULT 0,
  retry_count INTEGER NOT NULL DEFAULT 0,
  heartbeat_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE generation_attempts (
  attempt_id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES generation_jobs(job_id) ON DELETE CASCADE,
  run_id TEXT NOT NULL REFERENCES runs(run_id) ON DELETE CASCADE,
  provider_id TEXT NOT NULL,
  model_id TEXT NOT NULL,
  prompt_used TEXT NOT NULL,
  status TEXT NOT NULL,
  latency_ms INTEGER,
  estimated_cost REAL,
  output_candidate_id TEXT,
  error_code TEXT,
  error_message_redacted TEXT,
  raw_metadata_redacted_json TEXT NOT NULL DEFAULT '{}',
  started_at TEXT,
  completed_at TEXT
);

CREATE TABLE candidate_images (
  candidate_id TEXT PRIMARY KEY,
  asset_request_id TEXT NOT NULL REFERENCES asset_requests(asset_request_id) ON DELETE CASCADE,
  run_id TEXT NOT NULL REFERENCES runs(run_id) ON DELETE CASCADE,
  provider_id TEXT NOT NULL,
  model_id TEXT NOT NULL,
  attempt_id TEXT NOT NULL REFERENCES generation_attempts(attempt_id) ON DELETE CASCADE,
  file_path TEXT NOT NULL,
  file_hash TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  format TEXT NOT NULL,
  has_alpha INTEGER NOT NULL,
  perceptual_hash TEXT,
  verification_status TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE qa_results (
  qa_result_id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL REFERENCES candidate_images(candidate_id) ON DELETE CASCADE,
  profile_id TEXT NOT NULL,
  status TEXT NOT NULL,
  checks_json TEXT NOT NULL,
  warnings_json TEXT NOT NULL DEFAULT '[]',
  failures_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);

CREATE TABLE review_decisions (
  review_decision_id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL REFERENCES candidate_images(candidate_id) ON DELETE CASCADE,
  asset_request_id TEXT NOT NULL REFERENCES asset_requests(asset_request_id) ON DELETE CASCADE,
  decision TEXT NOT NULL,
  reason_codes_json TEXT NOT NULL DEFAULT '[]',
  note TEXT,
  reviewer TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE winner_decisions (
  winner_decision_id TEXT PRIMARY KEY,
  asset_request_id TEXT NOT NULL REFERENCES asset_requests(asset_request_id) ON DELETE CASCADE,
  compare_run_id TEXT NOT NULL REFERENCES runs(run_id) ON DELETE CASCADE,
  winning_candidate_id TEXT NOT NULL REFERENCES candidate_images(candidate_id),
  winning_provider_id TEXT NOT NULL,
  basis TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE asset_versions (
  asset_version_id TEXT PRIMARY KEY,
  asset_request_id TEXT NOT NULL REFERENCES asset_requests(asset_request_id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  candidate_id TEXT NOT NULL REFERENCES candidate_images(candidate_id),
  approved_file_path TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE export_packages (
  export_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
  export_profile_id TEXT NOT NULL,
  status TEXT NOT NULL,
  destination_path TEXT NOT NULL,
  manifest_path TEXT,
  file_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  completed_at TEXT
);

CREATE INDEX idx_asset_requests_project_category ON asset_requests(project_id, category);
CREATE INDEX idx_runs_project_status ON runs(project_id, status, created_at);
CREATE INDEX idx_jobs_run_status ON generation_jobs(run_id, status);
CREATE INDEX idx_attempts_job_status ON generation_attempts(job_id, status);
CREATE INDEX idx_candidates_asset_provider ON candidate_images(asset_request_id, provider_id);

-- Codex Prompt:
-- Implement this schema through Drizzle migrations, repository tests and domain roundtrip fixtures. Do not store image binary blobs in SQLite.


-- Provider comparison on current CSV batch
CREATE TABLE compare_runs (
  compare_run_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
  source_file_id TEXT NOT NULL REFERENCES source_files(source_file_id) ON DELETE CASCADE,
  csv_snapshot_path TEXT NOT NULL,
  sample_mode TEXT NOT NULL,
  sample_seed TEXT,
  selected_provider_ids_json TEXT NOT NULL,
  selected_model_ids_json TEXT NOT NULL DEFAULT '{}',
  selected_asset_request_ids_json TEXT NOT NULL,
  aspect_ratio TEXT NOT NULL,
  prompt_policy TEXT NOT NULL DEFAULT 'exact_csv_passthrough',
  prompt_transform_id TEXT,
  status TEXT NOT NULL,
  estimated_cost REAL,
  actual_cost REAL,
  started_at TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE compare_results (
  compare_result_id TEXT PRIMARY KEY,
  compare_run_id TEXT NOT NULL REFERENCES compare_runs(compare_run_id) ON DELETE CASCADE,
  asset_request_id TEXT NOT NULL REFERENCES asset_requests(asset_request_id) ON DELETE CASCADE,
  source_row_number INTEGER NOT NULL,
  filename TEXT NOT NULL,
  prompt_text TEXT NOT NULL,
  prompt_hash TEXT NOT NULL,
  provider_id TEXT NOT NULL REFERENCES providers(provider_id),
  model_id TEXT NOT NULL,
  provider_request_json TEXT NOT NULL DEFAULT '{}',
  output_path TEXT,
  thumbnail_path TEXT,
  status TEXT NOT NULL,
  error_code TEXT,
  error_message TEXT,
  duration_ms INTEGER,
  estimated_cost REAL,
  actual_cost REAL,
  file_verified INTEGER NOT NULL DEFAULT 0,
  qa_status TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE compare_decisions (
  compare_decision_id TEXT PRIMARY KEY,
  compare_run_id TEXT NOT NULL REFERENCES compare_runs(compare_run_id) ON DELETE CASCADE,
  decision_scope TEXT NOT NULL,
  asset_request_id TEXT REFERENCES asset_requests(asset_request_id) ON DELETE SET NULL,
  category TEXT,
  section TEXT,
  selected_provider_id TEXT NOT NULL REFERENCES providers(provider_id),
  selected_model_id TEXT NOT NULL,
  rationale TEXT,
  decided_by TEXT NOT NULL,
  decided_at TEXT NOT NULL,
  supersedes_decision_id TEXT REFERENCES compare_decisions(compare_decision_id)
);

CREATE TABLE provider_strategies (
  provider_strategy_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
  source_file_id TEXT NOT NULL REFERENCES source_files(source_file_id) ON DELETE CASCADE,
  strategy_type TEXT NOT NULL,
  default_provider_id TEXT REFERENCES providers(provider_id),
  default_model_id TEXT,
  category_mapping_json TEXT NOT NULL DEFAULT '{}',
  row_mapping_json TEXT NOT NULL DEFAULT '{}',
  source_compare_run_id TEXT REFERENCES compare_runs(compare_run_id) ON DELETE SET NULL,
  active INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_compare_runs_project ON compare_runs(project_id);
CREATE INDEX idx_compare_results_run ON compare_results(compare_run_id);
CREATE INDEX idx_compare_results_asset ON compare_results(asset_request_id);
CREATE INDEX idx_compare_decisions_run ON compare_decisions(compare_run_id);
CREATE INDEX idx_provider_strategies_source ON provider_strategies(source_file_id);
