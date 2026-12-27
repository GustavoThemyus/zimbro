-- Each celebration effect is switched on or off on its own: the codes listed here are off.
-- Whoever had the single switch off keeps both off.
ALTER TABLE user_settings ADD COLUMN effects_off TEXT NOT NULL DEFAULT '';
UPDATE user_settings SET effects_off = 'EFFECT_CONFETTI,EFFECT_LAURELS', effects_enabled = TRUE WHERE effects_enabled = FALSE;
