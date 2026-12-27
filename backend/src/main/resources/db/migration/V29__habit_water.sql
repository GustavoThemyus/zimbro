-- A habit may log water when it is marked done (e.g. "drink 1 L in the morning" adds 1 L to the day's water).
ALTER TABLE routine_habits ADD COLUMN water_ml INT CHECK (water_ml BETWEEN 50 AND 3000);
ALTER TABLE water_entries ADD COLUMN habit_id UUID REFERENCES routine_habits (id) ON DELETE SET NULL;
CREATE UNIQUE INDEX water_entries_habit_day ON water_entries (habit_id, day) WHERE habit_id IS NOT NULL;
