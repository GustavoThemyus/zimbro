-- Items bought with tokens (titles, avatar frames, extra accents, effects). Bought once, kept forever.
CREATE TABLE user_items (
    user_id   UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    item_code VARCHAR(40) NOT NULL,
    price     INT         NOT NULL,
    bought_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, item_code)
);
ALTER TABLE user_settings ADD COLUMN active_title    VARCHAR(40);
ALTER TABLE user_settings ADD COLUMN active_frame    VARCHAR(40);
ALTER TABLE user_settings ADD COLUMN effects_enabled BOOLEAN NOT NULL DEFAULT TRUE;
-- the extra accents are longer than the original four
ALTER TABLE user_settings ALTER COLUMN accent TYPE VARCHAR(20);

-- Rewards the user defines for themself ("pizza on Saturday — 300").
CREATE TABLE personal_rewards (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name       VARCHAR(80)  NOT NULL,
    icon       VARCHAR(30)  NOT NULL DEFAULT 'gift',
    price      INT          NOT NULL CHECK (price BETWEEN 1 AND 100000),
    archived   BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX personal_rewards_user ON personal_rewards (user_id);
CREATE TABLE personal_reward_redemptions (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reward_id   UUID         NOT NULL REFERENCES personal_rewards (id) ON DELETE CASCADE,
    user_id     UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    name        VARCHAR(80)  NOT NULL,
    price       INT          NOT NULL,
    redeemed_on DATE         NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX personal_reward_redemptions_user ON personal_reward_redemptions (user_id, created_at DESC);
