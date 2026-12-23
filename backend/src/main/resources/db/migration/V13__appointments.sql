-- Appointments: something on a given day (and maybe time), optionally repeating on chosen weekdays until it is done.
CREATE TABLE routine_appointments (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id          UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title            VARCHAR(120) NOT NULL,
    description      VARCHAR(500) NOT NULL DEFAULT '',
    notes            VARCHAR(500) NOT NULL DEFAULT '',
    location         VARCHAR(160) NOT NULL DEFAULT '',
    priority         VARCHAR(6)   NOT NULL DEFAULT 'NORMAL',
    start_on         DATE         NOT NULL,
    at_time          TIME,
    repeat_weekdays  CHAR(7),             -- Monday..Sunday as 0/1; NULL = does not repeat
    remind_minutes   INT CHECK (remind_minutes IS NULL OR remind_minutes BETWEEN 0 AND 10080),
    last_reminded_on DATE,
    done_on          DATE,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT ck_appt_priority CHECK (priority IN ('LOW', 'NORMAL', 'HIGH')),
    CONSTRAINT ck_appt_repeat CHECK (repeat_weekdays IS NULL OR (repeat_weekdays ~ '^[01]{7}$' AND repeat_weekdays <> '0000000'))
);
CREATE INDEX ix_appt_user ON routine_appointments (user_id, done_on, start_on);
