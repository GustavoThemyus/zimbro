-- Phase 4: routine (habits, tasks, wildcards)
CREATE TABLE routine_settings (
    user_id            UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    wildcards_per_month INT NOT NULL DEFAULT 3 CHECK (wildcards_per_month BETWEEN 0 AND 15)
);

CREATE TABLE routine_habits (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name            VARCHAR(80)  NOT NULL,
    icon            VARCHAR(30)  NOT NULL DEFAULT 'check-circle',
    color           VARCHAR(7)   NOT NULL DEFAULT '#8a8380',
    frequency       VARCHAR(14)  NOT NULL,
    weekdays        VARCHAR(7)   NOT NULL DEFAULT '1111111',
    times_per_week  INT          NOT NULL DEFAULT 3 CHECK (times_per_week BETWEEN 1 AND 7),
    archived        BOOLEAN      NOT NULL DEFAULT FALSE,
    position        INT          NOT NULL DEFAULT 0,
    created_on      DATE         NOT NULL,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT ck_habit_freq CHECK (frequency IN ('DAILY', 'WEEKDAYS', 'TIMES_PER_WEEK'))
);
CREATE INDEX ix_habits_user ON routine_habits (user_id);

CREATE TABLE routine_habit_logs (
    habit_id UUID NOT NULL REFERENCES routine_habits (id) ON DELETE CASCADE,
    user_id  UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    day      DATE NOT NULL,
    status   VARCHAR(4) NOT NULL,
    PRIMARY KEY (habit_id, day),
    CONSTRAINT ck_habit_log_status CHECK (status IN ('DONE', 'SKIP'))
);
CREATE INDEX ix_habit_logs_user_day ON routine_habit_logs (user_id, day);

CREATE TABLE routine_excused_days (
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    day     DATE NOT NULL,
    PRIMARY KEY (user_id, day)
);

CREATE TABLE routine_tasks (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title      VARCHAR(160) NOT NULL,
    notes      VARCHAR(500) NOT NULL DEFAULT '',
    priority   VARCHAR(6)   NOT NULL DEFAULT 'NORMAL',
    due_on     DATE,
    done_on    DATE,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT ck_task_priority CHECK (priority IN ('LOW', 'NORMAL', 'HIGH'))
);
CREATE INDEX ix_tasks_user ON routine_tasks (user_id, done_on, due_on);

-- one row per reward already paid, so nothing is paid twice
CREATE TABLE routine_reward (
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    key     VARCHAR(120) NOT NULL,
    day     DATE NOT NULL,
    PRIMARY KEY (user_id, key)
);
CREATE TABLE routine_penalty_log (user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE, day DATE NOT NULL, PRIMARY KEY (user_id, day));
