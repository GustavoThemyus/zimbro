-- A task can be "in progress": started and not done yet (the middle column of the tasks board).
ALTER TABLE routine_tasks ADD COLUMN started_on DATE;
