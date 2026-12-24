ALTER TABLE scrum_subtasks
    ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'TODO';

UPDATE scrum_subtasks
SET status = CASE WHEN completed = TRUE THEN 'DONE' ELSE 'TODO' END
WHERE status IS NULL;
