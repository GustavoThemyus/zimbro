-- A subscription with no known service can carry the user's own logo.
ALTER TABLE finance_recurrences ADD COLUMN logo_version BIGINT NOT NULL DEFAULT 0;
CREATE TABLE finance_recurrence_logos (
    recurrence_id UUID PRIMARY KEY REFERENCES finance_recurrences (id) ON DELETE CASCADE,
    mime          VARCHAR(16) NOT NULL,
    bytes         BYTEA       NOT NULL
);
