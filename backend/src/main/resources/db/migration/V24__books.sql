-- Reading (Rotina > Leitura): the person's books and the ready library's books they started, with progress.
-- A book counts chapters (each one ticked, with the day) or pages (the page reached, and how many were read each day).
CREATE TABLE books (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title       VARCHAR(160) NOT NULL,
    author      VARCHAR(120) NOT NULL DEFAULT '',
    unit        VARCHAR(7)   NOT NULL CHECK (unit IN ('CHAPTER', 'PAGE')),
    total       INT          NOT NULL CHECK (total BETWEEN 1 AND 20000),
    page        INT          NOT NULL DEFAULT 0 CHECK (page >= 0),
    library_key VARCHAR(40),
    finished_on DATE,
    position    INT          NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (user_id, library_key)
);
CREATE INDEX books_user ON books (user_id);

CREATE TABLE book_chapters (
    book_id UUID NOT NULL REFERENCES books (id) ON DELETE CASCADE,
    n       INT  NOT NULL,
    read_on DATE NOT NULL,
    PRIMARY KEY (book_id, n)
);

CREATE TABLE book_page_logs (
    book_id UUID NOT NULL REFERENCES books (id) ON DELETE CASCADE,
    day     DATE NOT NULL,
    pages   INT  NOT NULL,
    PRIMARY KEY (book_id, day)
);
