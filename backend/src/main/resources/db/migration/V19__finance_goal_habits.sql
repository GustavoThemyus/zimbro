-- Habits linked to a financial goal, shown on its card as support (same shape as life_goal_habits).
CREATE TABLE finance_goal_habits (
    goal_id  UUID NOT NULL REFERENCES finance_goals (id) ON DELETE CASCADE,
    habit_id UUID NOT NULL REFERENCES routine_habits (id) ON DELETE CASCADE,
    PRIMARY KEY (goal_id, habit_id)
);
