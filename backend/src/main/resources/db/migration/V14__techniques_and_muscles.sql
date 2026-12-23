-- Muscles each exercise works: "primary|secondary" lists of codes. NULL = not classified yet.
ALTER TABLE training_exercises
    ADD COLUMN muscles        VARCHAR(200),
    ADD COLUMN muscles_source VARCHAR(6) NOT NULL DEFAULT 'AUTO',
    ADD CONSTRAINT ck_muscles_source CHECK (muscles_source IN ('AUTO', 'MANUAL', 'AI'));

-- Jiu-jitsu techniques the user has learned: how well they know each one and how much it suits their game.
CREATE TABLE bjj_techniques (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name            VARCHAR(80)  NOT NULL,
    position        VARCHAR(10)  NOT NULL DEFAULT 'OTHER',
    mastery         SMALLINT     NOT NULL DEFAULT 1 CHECK (mastery BETWEEN 1 AND 5),
    affinity        SMALLINT     NOT NULL DEFAULT 3 CHECK (affinity BETWEEN 1 AND 5),
    notes           VARCHAR(500) NOT NULL DEFAULT '',
    last_drilled_on DATE,
    drilled_count   INT          NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT ck_technique_position CHECK (position IN ('GUARD', 'PASSING', 'SWEEP', 'SUBMISSION', 'DEFENSE', 'TAKEDOWN', 'MOUNT', 'BACK', 'OTHER'))
);
CREATE UNIQUE INDEX ux_technique_name ON bjj_techniques (user_id, lower(name));

-- Which techniques were drilled in a jiu-jitsu session.
CREATE TABLE bjj_session_techniques (
    session_id   UUID NOT NULL REFERENCES training_sessions (id) ON DELETE CASCADE,
    technique_id UUID NOT NULL REFERENCES bjj_techniques (id) ON DELETE CASCADE,
    PRIMARY KEY (session_id, technique_id)
);
