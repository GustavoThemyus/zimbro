-- Prayer collection (Rotina > Oração): prayers, novenas and litanies the user keeps, what was prayed each day,
-- novenas in progress, and habits a prayer completes. Praying pays nothing by itself; a linked habit pays as usual.
CREATE TABLE prayers (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    kind        VARCHAR(6)   NOT NULL CHECK (kind IN ('PRAYER', 'NOVENA', 'LITANY')),
    name        VARCHAR(120) NOT NULL,
    purpose     VARCHAR(200) NOT NULL DEFAULT '',
    description VARCHAR(500) NOT NULL DEFAULT '',
    body        TEXT         NOT NULL DEFAULT '',
    beads       INT          NOT NULL DEFAULT 1 CHECK (beads BETWEEN 1 AND 200),
    days        INT          NOT NULL DEFAULT 9 CHECK (days BETWEEN 2 AND 60),
    pack_key    VARCHAR(40),
    position    INT          NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (user_id, pack_key)
);
CREATE INDEX prayers_user ON prayers (user_id);

CREATE TABLE prayer_logs (
    prayer_id UUID NOT NULL REFERENCES prayers (id) ON DELETE CASCADE,
    user_id   UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    day       DATE NOT NULL,
    PRIMARY KEY (prayer_id, day)
);

-- One novena run at a time per novena: days prayed so far, the last one, and the day a gap was accepted ("continue").
CREATE TABLE novena_runs (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    prayer_id   UUID NOT NULL REFERENCES prayers (id) ON DELETE CASCADE,
    user_id     UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    started_on  DATE NOT NULL,
    prayed      INT  NOT NULL DEFAULT 0,
    last_on     DATE,
    gap_ok_on   DATE,
    finished_on DATE
);
CREATE UNIQUE INDEX novena_runs_open ON novena_runs (prayer_id) WHERE finished_on IS NULL;

CREATE TABLE habit_prayers (
    habit_id  UUID NOT NULL REFERENCES routine_habits (id) ON DELETE CASCADE,
    prayer_id UUID NOT NULL REFERENCES prayers (id) ON DELETE CASCADE,
    PRIMARY KEY (habit_id, prayer_id)
);
-- ANY: one linked prayer prayed today completes the habit; ALL: every linked prayer must be prayed.
ALTER TABLE routine_habits ADD COLUMN prayer_rule VARCHAR(3) NOT NULL DEFAULT 'ANY' CHECK (prayer_rule IN ('ANY', 'ALL'));
