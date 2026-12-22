CREATE TABLE users (
    id            UUID PRIMARY KEY,
    email         VARCHAR(254) NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    display_name  VARCHAR(80)  NOT NULL,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_users_email ON users (lower(email));

CREATE TABLE refresh_tokens (
    id          UUID PRIMARY KEY,
    user_id     UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash  VARCHAR(64) NOT NULL,
    expires_at  TIMESTAMPTZ NOT NULL,
    revoked     BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_refresh_token_hash ON refresh_tokens (token_hash);
CREATE INDEX ix_refresh_tokens_user ON refresh_tokens (user_id);

CREATE TABLE user_settings (
    user_id             UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    theme               VARCHAR(10)  NOT NULL DEFAULT 'system',
    language            VARCHAR(10)  NOT NULL DEFAULT 'pt-BR',
    timezone            VARCHAR(60)  NOT NULL DEFAULT 'America/Sao_Paulo',
    day_start_time      TIME         NOT NULL DEFAULT '00:00',
    closing_time        TIME         NOT NULL DEFAULT '21:30',
    primary_currency    VARCHAR(10)  NOT NULL DEFAULT 'BRL',
    visible_currencies  VARCHAR(120) NOT NULL DEFAULT 'BRL,USD,EUR',
    ai_finance          BOOLEAN      NOT NULL DEFAULT TRUE,
    ai_routine          BOOLEAN      NOT NULL DEFAULT TRUE,
    ai_training         BOOLEAN      NOT NULL DEFAULT TRUE,
    ai_closing          BOOLEAN      NOT NULL DEFAULT TRUE,
    onboarded           BOOLEAN      NOT NULL DEFAULT FALSE,
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE user_photos (
    user_id      UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    content      BYTEA       NOT NULL,
    content_type VARCHAR(40) NOT NULL,
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE gamification_profile (
    user_id            UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    tokens             BIGINT NOT NULL DEFAULT 0,
    xp_finance         BIGINT NOT NULL DEFAULT 0,
    xp_routine         BIGINT NOT NULL DEFAULT 0,
    xp_training        BIGINT NOT NULL DEFAULT 0,
    -- gamification rules are user-defined; defaults are gentle
    grace_days         INT    NOT NULL DEFAULT 2,
    penalty_base       INT    NOT NULL DEFAULT 3,
    penalty_daily_cap  INT    NOT NULL DEFAULT 10,
    token_floor        INT    NOT NULL DEFAULT 0
);

CREATE TABLE gamification_events (
    id          UUID PRIMARY KEY,
    user_id     UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    module      VARCHAR(20)  NOT NULL,
    kind        VARCHAR(20)  NOT NULL,
    tokens      INT          NOT NULL,
    xp          INT          NOT NULL,
    reason      VARCHAR(200) NOT NULL,
    occurred_on DATE         NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_gam_events_user_date ON gamification_events (user_id, occurred_on DESC);

CREATE TABLE fx_rates (
    code        VARCHAR(10) PRIMARY KEY,
    kind        VARCHAR(10)    NOT NULL,
    usd_per_unit NUMERIC(30, 12) NOT NULL,
    fetched_at  TIMESTAMPTZ    NOT NULL
);
