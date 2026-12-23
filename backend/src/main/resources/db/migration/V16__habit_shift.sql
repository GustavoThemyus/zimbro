-- Optional part of the day a habit belongs to; null = any time. Order is the existing position column.
ALTER TABLE routine_habits ADD COLUMN shift VARCHAR(9);
ALTER TABLE routine_habits ADD CONSTRAINT ck_habit_shift CHECK (shift IS NULL OR shift IN ('MORNING', 'AFTERNOON', 'NIGHT'));
-- habits created before ordering was editable get a stable order: oldest first
UPDATE routine_habits h SET position = r.n FROM (
  SELECT id, row_number() OVER (PARTITION BY user_id ORDER BY position, created_at) AS n FROM routine_habits
) r WHERE r.id = h.id;
