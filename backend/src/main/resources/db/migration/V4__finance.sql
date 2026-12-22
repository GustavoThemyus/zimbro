-- Phase 3: finance. Amounts are always stored in the account's own currency (never converted on write).
CREATE TABLE finance_accounts (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name            VARCHAR(80)  NOT NULL,
    kind            VARCHAR(12)  NOT NULL,
    currency        VARCHAR(10)  NOT NULL,
    initial_balance NUMERIC(24, 8) NOT NULL DEFAULT 0,
    archived        BOOLEAN      NOT NULL DEFAULT FALSE,
    position        INT          NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT ck_fin_account_kind CHECK (kind IN ('CHECKING', 'WALLET', 'SAVINGS', 'INVESTMENT', 'CRYPTO'))
);
CREATE INDEX ix_fin_accounts_user ON finance_accounts (user_id);

CREATE TABLE finance_categories (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id        UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name           VARCHAR(60)  NOT NULL,
    kind           VARCHAR(8)   NOT NULL,
    icon           VARCHAR(30)  NOT NULL DEFAULT 'tag',
    monthly_limit  NUMERIC(24, 8),
    limit_currency VARCHAR(10),
    archived       BOOLEAN      NOT NULL DEFAULT FALSE,
    CONSTRAINT ck_fin_cat_kind CHECK (kind IN ('EXPENSE', 'INCOME')),
    CONSTRAINT ck_fin_cat_limit CHECK (monthly_limit IS NULL OR (monthly_limit > 0 AND limit_currency IS NOT NULL))
);
CREATE INDEX ix_fin_categories_user ON finance_categories (user_id);

CREATE TABLE finance_recurrences (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    account_id  UUID         NOT NULL REFERENCES finance_accounts (id) ON DELETE CASCADE,
    category_id UUID         REFERENCES finance_categories (id) ON DELETE SET NULL,
    kind        VARCHAR(8)   NOT NULL,
    amount      NUMERIC(24, 8) NOT NULL CHECK (amount > 0),
    note        VARCHAR(200) NOT NULL DEFAULT '',
    frequency   VARCHAR(8)   NOT NULL,
    next_on     DATE         NOT NULL,
    day_anchor  INT          NOT NULL,
    active      BOOLEAN      NOT NULL DEFAULT TRUE,
    CONSTRAINT ck_fin_rec_kind CHECK (kind IN ('EXPENSE', 'INCOME')),
    CONSTRAINT ck_fin_rec_freq CHECK (frequency IN ('WEEKLY', 'MONTHLY'))
);
CREATE INDEX ix_fin_rec_user ON finance_recurrences (user_id);

CREATE TABLE finance_transactions (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    account_id    UUID         NOT NULL REFERENCES finance_accounts (id) ON DELETE CASCADE,
    category_id   UUID         REFERENCES finance_categories (id) ON DELETE SET NULL,
    kind          VARCHAR(8)   NOT NULL,
    amount        NUMERIC(24, 8) NOT NULL CHECK (amount > 0),
    occurred_on   DATE         NOT NULL,
    note          VARCHAR(200) NOT NULL DEFAULT '',
    recurrence_id UUID         REFERENCES finance_recurrences (id) ON DELETE SET NULL,
    import_hash   VARCHAR(64),
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT ck_fin_tx_kind CHECK (kind IN ('EXPENSE', 'INCOME'))
);
CREATE INDEX ix_fin_tx_user_day ON finance_transactions (user_id, occurred_on DESC);
CREATE INDEX ix_fin_tx_account ON finance_transactions (account_id);
CREATE UNIQUE INDEX ux_fin_tx_import ON finance_transactions (user_id, import_hash) WHERE import_hash IS NOT NULL;

CREATE TABLE finance_goals (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name         VARCHAR(80)  NOT NULL,
    currency     VARCHAR(10)  NOT NULL,
    target       NUMERIC(24, 8) NOT NULL CHECK (target > 0),
    saved        NUMERIC(24, 8) NOT NULL DEFAULT 0,
    deadline     DATE,
    completed_on DATE,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_fin_goals_user ON finance_goals (user_id);

CREATE TABLE finance_goal_contributions (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    goal_id     UUID         NOT NULL REFERENCES finance_goals (id) ON DELETE CASCADE,
    user_id     UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    amount      NUMERIC(24, 8) NOT NULL CHECK (amount > 0),
    occurred_on DATE         NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- idempotency for rewards and penalties
CREATE TABLE finance_daily_reward (user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE, day DATE NOT NULL, PRIMARY KEY (user_id, day));
CREATE TABLE finance_budget_reward (user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE, category_id UUID NOT NULL, month CHAR(7) NOT NULL, PRIMARY KEY (user_id, category_id, month));
CREATE TABLE finance_penalty_log (user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE, day DATE NOT NULL, PRIMARY KEY (user_id, day));
