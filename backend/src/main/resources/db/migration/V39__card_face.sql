-- A card's own bank (when it isn't the account's), its network and the last four digits, to draw it like the real card.
ALTER TABLE finance_cards ADD COLUMN institution VARCHAR(24);
ALTER TABLE finance_cards ADD COLUMN network VARCHAR(12);
ALTER TABLE finance_cards ADD COLUMN last4 CHAR(4);
ALTER TABLE finance_cards ADD CONSTRAINT ck_fin_card_network CHECK (network IS NULL OR network IN ('VISA', 'MASTERCARD', 'ELO', 'AMEX', 'HIPERCARD', 'OTHER'));
ALTER TABLE finance_cards ADD CONSTRAINT ck_fin_card_last4 CHECK (last4 IS NULL OR last4 ~ '^[0-9]{4}$');
