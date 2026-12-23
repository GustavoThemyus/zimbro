-- One row per achievement tier reached. "seen" lets any device celebrate it once.
CREATE TABLE user_achievements (
    user_id     UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    code        VARCHAR(40) NOT NULL,
    tier        INT         NOT NULL CHECK (tier BETWEEN 1 AND 3),
    unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    seen        BOOLEAN     NOT NULL DEFAULT FALSE,
    PRIMARY KEY (user_id, code, tier)
);
CREATE INDEX user_achievements_unseen ON user_achievements (user_id) WHERE NOT seen;
