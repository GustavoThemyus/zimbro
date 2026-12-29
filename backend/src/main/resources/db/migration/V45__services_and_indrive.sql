-- A subscription can name a known service (to show its logo); inDrive joins the ride apps.
ALTER TABLE finance_recurrences ADD COLUMN service VARCHAR(20) CHECK (service IS NULL OR service ~ '^[a-z0-9]{2,20}$');
ALTER TABLE finance_transactions DROP CONSTRAINT ck_fin_tx_ride;
ALTER TABLE finance_transactions ADD CONSTRAINT ck_fin_tx_ride CHECK (ride IS NULL OR ride IN ('UBER', 'NINETY9', 'INDRIVE'));
