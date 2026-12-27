-- Food and calories. The daily target comes from the body profile (Mifflin-St Jeor); meals are logged by hand or drafted by the AI.
CREATE TABLE body_profile (
    user_id     UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    sex         TEXT NOT NULL CHECK (sex IN ('M','F')),
    birth_date  DATE NOT NULL,
    height_cm   INT NOT NULL CHECK (height_cm BETWEEN 100 AND 250),
    weight_kg   NUMERIC(5,1) NOT NULL CHECK (weight_kg BETWEEN 30 AND 300),
    activity    TEXT NOT NULL CHECK (activity IN ('SEDENTARY','LIGHT','MODERATE','ACTIVE','VERY_ACTIVE')),
    goal        TEXT NOT NULL CHECK (goal IN ('LOSE','KEEP','GAIN')),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE weight_log (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day     DATE NOT NULL,
    kg      NUMERIC(5,1) NOT NULL,
    PRIMARY KEY (user_id, day)
);

CREATE TABLE food_entries (
    id         UUID PRIMARY KEY,
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day        DATE NOT NULL,
    meal       TEXT NOT NULL CHECK (meal IN ('BREAKFAST','LUNCH','SNACK','DINNER')),
    name       TEXT NOT NULL,
    qty        TEXT NOT NULL DEFAULT '',
    kcal       INT NOT NULL CHECK (kcal BETWEEN 0 AND 5000),
    protein_g  NUMERIC(6,1) NOT NULL DEFAULT 0,
    carbs_g    NUMERIC(6,1) NOT NULL DEFAULT 0,
    fat_g      NUMERIC(6,1) NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX food_entries_user_day ON food_entries (user_id, day);

-- the AI that drafts meals has its own switch, off by default like the others
ALTER TABLE user_settings ADD COLUMN ai_food BOOLEAN NOT NULL DEFAULT false;
