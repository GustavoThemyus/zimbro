-- Goal card picture: a ready-made one (key) or the user's own ('custom', bytes below), and where the strip crops it (0 top … 100 bottom).
ALTER TABLE finance_goals ADD COLUMN image VARCHAR(40);
ALTER TABLE finance_goals ADD COLUMN image_focus SMALLINT NOT NULL DEFAULT 50 CHECK (image_focus BETWEEN 0 AND 100);
ALTER TABLE finance_goals ADD COLUMN image_version BIGINT NOT NULL DEFAULT 0;

CREATE TABLE finance_goal_images (
    goal_id UUID PRIMARY KEY REFERENCES finance_goals (id) ON DELETE CASCADE,
    mime    VARCHAR(16) NOT NULL,
    bytes   BYTEA       NOT NULL
);
