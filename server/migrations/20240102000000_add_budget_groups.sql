-- Add budget_groups table for organizing budget entries
CREATE TABLE budget_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL,
    color VARCHAR(7),
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_synced_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ NULL
);
-- Add group_id to budget_entries
ALTER TABLE budget_entries
ADD COLUMN group_id UUID REFERENCES budget_groups(id);