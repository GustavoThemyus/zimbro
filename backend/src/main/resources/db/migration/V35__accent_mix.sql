-- Three accents by area (optional): the second paints Routine, Training and Food; the third Finance. Both null = off.
ALTER TABLE user_settings ADD COLUMN accent2 TEXT NULL;
ALTER TABLE user_settings ADD COLUMN accent3 TEXT NULL;
