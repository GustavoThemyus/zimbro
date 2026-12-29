-- Projects group tasks. Each one belongs to a work area (the onboarding list) and keeps that area's own fields
-- (case number for law, repository for tech...) as a small JSON object checked by ProjectFields.
CREATE TABLE routine_projects (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name        VARCHAR(80) NOT NULL,
    area        VARCHAR(16) NOT NULL DEFAULT 'OTHER',
    color       VARCHAR(7)  NOT NULL DEFAULT '#8a8380',
    deadline    DATE,
    fields      JSONB NOT NULL DEFAULT '{}'::jsonb,
    notes       VARCHAR(500) NOT NULL DEFAULT '',
    archived_on DATE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX routine_projects_user ON routine_projects (user_id);

-- deleting a project leaves its tasks as loose tasks
ALTER TABLE routine_tasks ADD COLUMN project_id UUID REFERENCES routine_projects(id) ON DELETE SET NULL;
CREATE INDEX routine_tasks_project ON routine_tasks (project_id) WHERE project_id IS NOT NULL;
