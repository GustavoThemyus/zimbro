-- A habit can show one of the ready-made pictures as a cover (a key from the gallery; no upload).
ALTER TABLE routine_habits ADD COLUMN image VARCHAR(40);
