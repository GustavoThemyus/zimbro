-- One goal, several parts: it can touch several areas of life and be tracked by steps, a number and money at once.
ALTER TABLE life_goals DROP CONSTRAINT life_goals_area_check;
ALTER TABLE life_goals DROP CONSTRAINT life_goals_mode_check;
ALTER TABLE life_goals DROP CONSTRAINT life_goals_check;
ALTER TABLE life_goals ALTER COLUMN mode DROP NOT NULL;
ALTER TABLE life_goals ADD COLUMN areas VARCHAR(12)[] NOT NULL DEFAULT '{}';
ALTER TABLE life_goals ADD COLUMN has_steps BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE life_goals ADD COLUMN has_number BOOLEAN NOT NULL DEFAULT FALSE;
-- the money part is a savings goal of the Finance tab (contributions keep going through Finance)
ALTER TABLE life_goals ADD COLUMN money_goal_id UUID UNIQUE REFERENCES finance_goals (id) ON DELETE SET NULL;
UPDATE life_goals SET areas = ARRAY[area], has_steps = (mode = 'STEPS'), has_number = (mode = 'NUMBER');
ALTER TABLE life_goals ADD CONSTRAINT life_goals_area_check CHECK (area IN ('PERSONAL', 'PROFESSIONAL', 'FINANCIAL', 'HEALTH', 'STUDY', 'RELATIONSHIP', 'OTHER'));
ALTER TABLE life_goals ADD CONSTRAINT life_goals_number_check CHECK (NOT has_number OR target > 0);

-- every savings goal shows up among the goals too, with the financial area and its picture
INSERT INTO life_goals (user_id, area, areas, name, deadline, completed_on, image, image_focus, image_version, money_goal_id, position, created_at)
SELECT f.user_id, 'FINANCIAL', ARRAY['FINANCIAL']::VARCHAR(12)[], f.name, f.deadline, f.completed_on, f.image, f.image_focus, f.image_version, f.id,
       (SELECT coalesce(max(l.position) + 1, 0) FROM life_goals l WHERE l.user_id = f.user_id), f.created_at
FROM finance_goals f WHERE NOT EXISTS (SELECT 1 FROM life_goals l WHERE l.money_goal_id = f.id);
INSERT INTO life_goal_images (goal_id, mime, bytes)
SELECT l.id, i.mime, i.bytes FROM life_goals l JOIN finance_goal_images i ON i.goal_id = l.money_goal_id
WHERE NOT EXISTS (SELECT 1 FROM life_goal_images x WHERE x.goal_id = l.id);
