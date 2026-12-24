-- The person's look: work area (frees that area's line-art background), the background in use (and whether it shows),
-- and the bought palette that recolours the app's surfaces. All optional.
ALTER TABLE user_settings
    ADD COLUMN work_area     VARCHAR(16),
    ADD COLUMN background    VARCHAR(24),
    ADD COLUMN background_on BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN palette       VARCHAR(24);
