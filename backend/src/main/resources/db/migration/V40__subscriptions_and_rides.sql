-- Recurring entries can be subscriptions, charged on a card (credit goes to the invoice) and repeat yearly.
ALTER TABLE finance_recurrences ADD COLUMN subscription BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE finance_recurrences ADD COLUMN card_id UUID REFERENCES finance_cards (id) ON DELETE SET NULL;
ALTER TABLE finance_recurrences DROP CONSTRAINT ck_fin_rec_freq;
ALTER TABLE finance_recurrences ADD CONSTRAINT ck_fin_rec_freq CHECK (frequency IN ('WEEKLY', 'MONTHLY', 'YEARLY'));
-- A ride app on a transport expense, to show its mark.
ALTER TABLE finance_transactions ADD COLUMN ride VARCHAR(8);
ALTER TABLE finance_transactions ADD CONSTRAINT ck_fin_tx_ride CHECK (ride IS NULL OR ride IN ('UBER', 'NINETY9'));
