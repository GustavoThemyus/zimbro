-- What part of life a habit is about, to tell habits apart at a glance and filter Today by it.
ALTER TABLE routine_habits ADD COLUMN kind VARCHAR(10) NOT NULL DEFAULT 'OTHER'
    CHECK (kind IN ('HEALTH', 'MIND', 'STUDY', 'WORK', 'FAITH', 'HOME', 'SOCIAL', 'FINANCE', 'OTHER'));
