-- The 66-day challenge is opt-in per habit: only habits with it on show n/66 and can pay the formed-habit bonus.
ALTER TABLE routine_habits ADD COLUMN challenge BOOLEAN NOT NULL DEFAULT FALSE;
