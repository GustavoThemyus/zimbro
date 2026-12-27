-- Cards linked to an account, their invoices, and how the user's financial month is cut.

-- a prepaid card keeps its balance in a hidden account of its own
ALTER TABLE finance_accounts DROP CONSTRAINT ck_fin_account_kind;
ALTER TABLE finance_accounts ADD CONSTRAINT ck_fin_account_kind CHECK (kind IN ('CHECKING', 'WALLET', 'SAVINGS', 'INVESTMENT', 'CRYPTO', 'PREPAID'));

CREATE TABLE finance_cards (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id           UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    account_id        UUID         NOT NULL REFERENCES finance_accounts (id) ON DELETE CASCADE,
    wallet_account_id UUID         REFERENCES finance_accounts (id) ON DELETE SET NULL,
    name              VARCHAR(60)  NOT NULL,
    kind              VARCHAR(8)   NOT NULL,
    closing_day       INT,
    due_day           INT,
    limit_amount      NUMERIC(24, 8),
    color             VARCHAR(7)   NOT NULL DEFAULT '#8a8380',
    auto_pay          BOOLEAN      NOT NULL DEFAULT FALSE,
    archived          BOOLEAN      NOT NULL DEFAULT FALSE,
    position          INT          NOT NULL DEFAULT 0,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT ck_fin_card_kind CHECK (kind IN ('CREDIT', 'DEBIT', 'PREPAID')),
    CONSTRAINT ck_fin_card_days CHECK (
        (kind = 'CREDIT' AND closing_day BETWEEN 1 AND 31 AND due_day BETWEEN 1 AND 31)
        OR (kind <> 'CREDIT' AND closing_day IS NULL AND due_day IS NULL)),
    CONSTRAINT ck_fin_card_limit CHECK (limit_amount IS NULL OR limit_amount > 0)
);
CREATE INDEX ix_fin_cards_user ON finance_cards (user_id);

-- once an invoice's period has passed its dates never change (the past stays as it was)
CREATE TABLE finance_invoices (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    card_id       UUID NOT NULL REFERENCES finance_cards (id) ON DELETE CASCADE,
    period_start  DATE NOT NULL,
    period_end    DATE NOT NULL,
    due_on        DATE NOT NULL,
    paid_on       DATE,
    payment_tx_id UUID,
    CONSTRAINT ck_fin_invoice_period CHECK (period_end >= period_start AND due_on > period_end)
);
CREATE INDEX ix_fin_invoices_card ON finance_invoices (card_id, period_start);

ALTER TABLE finance_transactions DROP CONSTRAINT ck_fin_tx_kind;
ALTER TABLE finance_transactions ADD CONSTRAINT ck_fin_tx_kind CHECK (kind IN ('EXPENSE', 'INCOME', 'TRANSFER'));
ALTER TABLE finance_transactions
    ADD COLUMN card_id           UUID REFERENCES finance_cards (id) ON DELETE SET NULL,
    ADD COLUMN invoice_id        UUID REFERENCES finance_invoices (id) ON DELETE SET NULL,
    ADD COLUMN on_credit         BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN installment_group UUID,
    ADD COLUMN installment_no    INT,
    ADD COLUMN installment_count INT,
    ADD COLUMN purchased_on      DATE,
    ADD COLUMN month_override    CHAR(7),
    ADD COLUMN to_account_id     UUID REFERENCES finance_accounts (id) ON DELETE CASCADE;
ALTER TABLE finance_transactions ADD CONSTRAINT ck_fin_tx_month CHECK (month_override IS NULL OR month_override ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');
ALTER TABLE finance_transactions ADD CONSTRAINT ck_fin_tx_installment CHECK (
    (installment_group IS NULL AND installment_no IS NULL AND installment_count IS NULL)
    OR (installment_count BETWEEN 2 AND 48 AND installment_no BETWEEN 1 AND installment_count));
CREATE INDEX ix_fin_tx_invoice ON finance_transactions (invoice_id);
CREATE INDEX ix_fin_tx_group ON finance_transactions (installment_group);
ALTER TABLE finance_invoices ADD CONSTRAINT fk_fin_invoice_payment FOREIGN KEY (payment_tx_id) REFERENCES finance_transactions (id) ON DELETE SET NULL;

-- how the financial month is cut, from a given month label on (older months keep the rule they had)
CREATE TABLE finance_month_rules (
    user_id        UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    effective_from CHAR(7)     NOT NULL,
    mode           VARCHAR(8)  NOT NULL,
    start_day      INT         NOT NULL,
    card_id        UUID        REFERENCES finance_cards (id) ON DELETE SET NULL,
    PRIMARY KEY (user_id, effective_from),
    CONSTRAINT ck_fin_month_mode CHECK (mode IN ('CALENDAR', 'CLOSING', 'DUE', 'CUSTOM')),
    CONSTRAINT ck_fin_month_day CHECK (start_day BETWEEN 1 AND 31)
);
