-- Water: a daily goal in millilitres, what was drunk, and the day's reward for reaching the goal (taken back if it drops below).
CREATE TABLE water_settings (
    user_id UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    goal_ml INT  NOT NULL DEFAULT 2000 CHECK (goal_ml BETWEEN 250 AND 8000)
);
CREATE TABLE water_entries (
    id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    day        DATE        NOT NULL,
    ml         INT         NOT NULL CHECK (ml BETWEEN 1 AND 3000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX water_entries_user_day ON water_entries (user_id, day);
CREATE TABLE water_reward (
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    day     DATE NOT NULL,
    tokens  INT  NOT NULL,
    xp      INT  NOT NULL,
    PRIMARY KEY (user_id, day)
);
