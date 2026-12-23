-- Highest level the user was already celebrated for. 0 means "not initialised yet":
-- the first summary after this migration sets it to the current level, so nobody gets a retroactive party.
ALTER TABLE gamification_profile ADD COLUMN level_celebrated INT NOT NULL DEFAULT 0;
-- XP that does not belong to a module (achievement bonuses). Counts toward the overall level.
ALTER TABLE gamification_profile ADD COLUMN xp_system BIGINT NOT NULL DEFAULT 0;
