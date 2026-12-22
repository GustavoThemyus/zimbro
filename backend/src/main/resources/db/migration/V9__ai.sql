-- Phase 6: AI is opt-in per module. Nothing was ever sent before this phase, so existing users start with everything off.
ALTER TABLE user_settings ALTER COLUMN ai_finance  SET DEFAULT FALSE;
ALTER TABLE user_settings ALTER COLUMN ai_routine  SET DEFAULT FALSE;
ALTER TABLE user_settings ALTER COLUMN ai_training SET DEFAULT FALSE;
ALTER TABLE user_settings ALTER COLUMN ai_closing  SET DEFAULT FALSE;
UPDATE user_settings SET ai_finance = FALSE, ai_routine = FALSE, ai_training = FALSE, ai_closing = FALSE;

CREATE TABLE ai_usage (
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    day     DATE NOT NULL,
    count   INT  NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, day)
);

CREATE TABLE ai_weekly (
    user_id    UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    week_start DATE NOT NULL,
    body       VARCHAR(4000) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, week_start)
);
