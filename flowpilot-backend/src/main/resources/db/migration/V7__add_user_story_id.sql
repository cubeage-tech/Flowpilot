ALTER TABLE scrum_tasks
    ADD COLUMN IF NOT EXISTS user_story_id VARCHAR(40);
