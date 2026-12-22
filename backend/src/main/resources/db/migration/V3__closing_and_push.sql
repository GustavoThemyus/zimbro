-- Daily closing: user-defined questions per topic, answers, per-topic closings and pending-day penalties.
CREATE TABLE closing_questions (
    id              UUID PRIMARY KEY,
    user_id         UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    topic           VARCHAR(10)  NOT NULL,           -- ROUTINE | FINANCE | TRAINING | BJJ
    prompt          VARCHAR(200) NOT NULL,
    qtype           VARCHAR(10)  NOT NULL,           -- YESNO | SCALE | NUMBER | TEXT | CHOICE
    choices         TEXT         NOT NULL DEFAULT '', -- newline separated (CHOICE)
    positive_rule   VARCHAR(10)  NOT NULL DEFAULT 'NONE', -- NONE | YES | NO | GTE | IN
    threshold       NUMERIC(12,2),                   -- GTE
    positive_values TEXT         NOT NULL DEFAULT '', -- newline separated (IN)
    position        INT          NOT NULL DEFAULT 0,
    active          BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_closing_questions_user ON closing_questions (user_id, topic, position);

CREATE TABLE daily_closings (
    user_id   UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    day       DATE        NOT NULL,
    topic     VARCHAR(10) NOT NULL,
    closed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    tokens    INT         NOT NULL DEFAULT 0,
    xp        INT         NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, day, topic)
);

CREATE TABLE closing_answers (
    user_id     UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    day         DATE         NOT NULL,
    question_id UUID         NOT NULL REFERENCES closing_questions (id) ON DELETE CASCADE,
    value       VARCHAR(500) NOT NULL,
    positive    BOOLEAN      NOT NULL,
    PRIMARY KEY (user_id, day, question_id)
);

-- one penalty per pending (day, topic) per calendar day, so repeated ticks never double-charge
CREATE TABLE closing_penalty_log (
    user_id    UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    day        DATE        NOT NULL,
    topic      VARCHAR(10) NOT NULL,
    applied_on DATE        NOT NULL,
    PRIMARY KEY (user_id, day, topic, applied_on)
);

CREATE TABLE push_subscriptions (
    id         UUID PRIMARY KEY,
    user_id    UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    endpoint   VARCHAR(600) NOT NULL UNIQUE,
    p256dh     VARCHAR(200) NOT NULL,
    auth       VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE closing_push_log (
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    day     DATE NOT NULL,
    PRIMARY KEY (user_id, day)
);
