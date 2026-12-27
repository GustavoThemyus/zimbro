-- Bonus for going past a goal before its deadline: what has been paid so far per goal (base values and what was
-- actually credited, so a drop takes back exactly what was paid).
CREATE TABLE goal_overshoot (
    user_id     UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    goal_kind   VARCHAR(10) NOT NULL,
    goal_id     UUID        NOT NULL,
    base_tokens INT         NOT NULL DEFAULT 0,
    base_xp     INT         NOT NULL DEFAULT 0,
    tokens      INT         NOT NULL DEFAULT 0,
    xp          INT         NOT NULL DEFAULT 0,
    PRIMARY KEY (goal_kind, goal_id)
);
CREATE INDEX goal_overshoot_user ON goal_overshoot (user_id);
