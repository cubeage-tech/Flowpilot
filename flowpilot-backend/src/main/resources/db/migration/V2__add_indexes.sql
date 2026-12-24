CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON super_admin_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_qa_test_cases_project ON qa_test_cases (project_id);
CREATE INDEX IF NOT EXISTS idx_scrum_comments_task ON scrum_comments (task_id);
CREATE INDEX IF NOT EXISTS idx_scrum_attachments_task ON scrum_attachments (task_id);
