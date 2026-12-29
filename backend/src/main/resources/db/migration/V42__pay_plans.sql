-- Optional: the days the user gets paid (monthly, twice a month, weekly or every two weeks) and which of those days came in.
CREATE TABLE finance_pay_plans (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID          NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name       VARCHAR(60)   NOT NULL,
    amount     NUMERIC(24, 8) CHECK (amount IS NULL OR amount > 0),
    account_id UUID          REFERENCES finance_accounts (id) ON DELETE SET NULL,
    cadence    VARCHAR(12)   NOT NULL CHECK (cadence IN ('MONTHLY', 'SEMIMONTHLY', 'WEEKLY', 'BIWEEKLY')),
    days       INT[]         NOT NULL DEFAULT '{}',
    start_on   DATE          NOT NULL,
    active     BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX ix_pay_plans_user ON finance_pay_plans (user_id);
-- A pay day marked as received, optionally tied to the income entry that recorded it (deleting that entry un-marks the day).
CREATE TABLE finance_pay_receipts (
    plan_id     UUID NOT NULL REFERENCES finance_pay_plans (id) ON DELETE CASCADE,
    due_on      DATE NOT NULL,
    tx_id       UUID REFERENCES finance_transactions (id) ON DELETE CASCADE,
    received_on DATE NOT NULL,
    PRIMARY KEY (plan_id, due_on)
);
