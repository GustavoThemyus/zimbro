-- The three-accents-by-area option was removed; its columns go with it.
ALTER TABLE user_settings DROP COLUMN accent2;
ALTER TABLE user_settings DROP COLUMN accent3;
