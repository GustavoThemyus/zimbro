-- A ceiling for the whole month's spending (category ceilings stay on finance_categories).
CREATE TABLE finance_budget (
    user_id  UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    amount   NUMERIC(24, 8) NOT NULL CHECK (amount > 0),
    currency VARCHAR(10)    NOT NULL
);
