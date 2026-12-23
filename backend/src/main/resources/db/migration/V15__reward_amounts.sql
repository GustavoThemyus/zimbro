-- What each routine reward actually paid, so undoing the action (unchecking a habit, reopening a task) takes back exactly that.
ALTER TABLE routine_reward ADD COLUMN tokens INT;
ALTER TABLE routine_reward ADD COLUMN xp INT;
