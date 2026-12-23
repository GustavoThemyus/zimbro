-- Personal and professional goals: progress by steps (ticked) or by a number toward a target; may lean on habits.
CREATE TABLE life_goals (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       UUID          NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    area          VARCHAR(12)   NOT NULL CHECK (area IN ('PERSONAL', 'PROFESSIONAL')),
    name          VARCHAR(80)   NOT NULL,
    why           VARCHAR(280),
    mode          VARCHAR(6)    NOT NULL CHECK (mode IN ('STEPS', 'NUMBER')),
    target        NUMERIC(14, 2),
    current       NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (current >= 0),
    unit          VARCHAR(20),
    deadline      DATE,
    completed_on  DATE,
    image         VARCHAR(40),
    image_focus   SMALLINT      NOT NULL DEFAULT 50 CHECK (image_focus BETWEEN 0 AND 100),
    image_version BIGINT        NOT NULL DEFAULT 0,
    position      INT           NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CHECK (mode = 'STEPS' OR target > 0)
);
CREATE INDEX life_goals_user ON life_goals (user_id);

CREATE TABLE life_goal_steps (
    id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    goal_id  UUID         NOT NULL REFERENCES life_goals (id) ON DELETE CASCADE,
    title    VARCHAR(120) NOT NULL,
    position INT          NOT NULL DEFAULT 0,
    done_on  DATE
);
CREATE INDEX life_goal_steps_goal ON life_goal_steps (goal_id);

CREATE TABLE life_goal_habits (
    goal_id  UUID NOT NULL REFERENCES life_goals (id) ON DELETE CASCADE,
    habit_id UUID NOT NULL REFERENCES routine_habits (id) ON DELETE CASCADE,
    PRIMARY KEY (goal_id, habit_id)
);

CREATE TABLE life_goal_images (
    goal_id UUID PRIMARY KEY REFERENCES life_goals (id) ON DELETE CASCADE,
    mime    VARCHAR(16) NOT NULL,
    bytes   BYTEA       NOT NULL
);

-- What each reward key paid, so taking it back returns exactly that (same idea as routine_reward).
CREATE TABLE life_goal_reward (
    user_id UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    key     VARCHAR(120) NOT NULL,
    day     DATE         NOT NULL,
    tokens  INT          NOT NULL,
    xp      INT          NOT NULL,
    PRIMARY KEY (user_id, key)
);
