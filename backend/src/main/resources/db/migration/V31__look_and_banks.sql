-- "Tom puro": dark turns near-black and light turns pure white, following the system too
ALTER TABLE user_settings ADD COLUMN theme_pure BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE user_settings SET theme = 'dark', theme_pure = TRUE WHERE theme = 'black';
UPDATE user_settings SET theme = 'light', theme_pure = TRUE WHERE theme = 'white';
-- Lilás moved to the shop as the Ametista palette: whoever was using it keeps it, for free, and in use
INSERT INTO user_items (user_id, item_code, price)
SELECT user_id, 'PALETTE_AMETHYST', 0 FROM user_settings WHERE theme = 'lilac' ON CONFLICT DO NOTHING;
UPDATE user_settings SET palette = 'PALETTE_AMETHYST' WHERE theme = 'lilac';
UPDATE user_settings SET theme = 'light' WHERE theme = 'lilac';

-- the bank or payment institution behind an account (null: other, wallet or cash)
ALTER TABLE finance_accounts ADD COLUMN institution VARCHAR(24);
