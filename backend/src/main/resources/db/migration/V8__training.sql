-- Phase 5: training (strength, jiu-jitsu, weekly frequency)
CREATE TABLE training_settings (
    user_id     UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    weekly_goal INT NOT NULL DEFAULT 3 CHECK (weekly_goal BETWEEN 1 AND 7),
    belt        VARCHAR(8) NOT NULL DEFAULT 'WHITE',
    stripes     INT NOT NULL DEFAULT 0 CHECK (stripes BETWEEN 0 AND 4),
    CONSTRAINT ck_belt CHECK (belt IN ('WHITE', 'BLUE', 'PURPLE', 'BROWN', 'BLACK'))
);

CREATE TABLE training_exercises (
    id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name    VARCHAR(80)  NOT NULL
);
CREATE UNIQUE INDEX ux_exercise_name ON training_exercises (user_id, lower(name));

CREATE TABLE training_routines (
    id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id  UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name     VARCHAR(60) NOT NULL,
    position INT         NOT NULL DEFAULT 0
);
CREATE TABLE training_routine_exercises (
    routine_id  UUID NOT NULL REFERENCES training_routines (id) ON DELETE CASCADE,
    exercise_id UUID NOT NULL REFERENCES training_exercises (id) ON DELETE CASCADE,
    position    INT  NOT NULL,
    PRIMARY KEY (routine_id, exercise_id)
);

CREATE TABLE training_sessions (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    day          DATE         NOT NULL,
    kind         VARCHAR(8)   NOT NULL,
    routine_id   UUID REFERENCES training_routines (id) ON DELETE SET NULL,
    name         VARCHAR(80)  NOT NULL DEFAULT '',
    duration_min INT CHECK (duration_min BETWEEN 1 AND 600),
    bjj_type     VARCHAR(12),
    notes        VARCHAR(1000) NOT NULL DEFAULT '',
    source       VARCHAR(8)   NOT NULL DEFAULT 'MANUAL',
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT ck_session_kind CHECK (kind IN ('STRENGTH', 'BJJ', 'OTHER')),
    CONSTRAINT ck_bjj_type CHECK (bjj_type IS NULL OR bjj_type IN ('TECHNIQUE', 'SPARRING', 'COMPETITION', 'OPEN_MAT')),
    CONSTRAINT ck_session_source CHECK (source IN ('MANUAL', 'CLOSING'))
);
CREATE INDEX ix_sessions_user_day ON training_sessions (user_id, day DESC);

CREATE TABLE training_sets (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id  UUID NOT NULL REFERENCES training_sessions (id) ON DELETE CASCADE,
    exercise_id UUID NOT NULL REFERENCES training_exercises (id) ON DELETE CASCADE,
    set_no      INT  NOT NULL,
    reps        INT  NOT NULL CHECK (reps BETWEEN 1 AND 100),
    weight      NUMERIC(8, 2) NOT NULL CHECK (weight >= 0 AND weight <= 1000)
);
CREATE INDEX ix_sets_exercise ON training_sets (exercise_id);

CREATE TABLE training_reward (
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    key     VARCHAR(120) NOT NULL,
    day     DATE NOT NULL,
    PRIMARY KEY (user_id, key)
);
