-- Create users table
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Create salary_profiles table
CREATE TABLE salary_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    gross_pay NUMERIC NOT NULL,
    food_allowance NUMERIC NOT NULL DEFAULT 3000,
    labor_ins NUMERIC NOT NULL,
    health_ins NUMERIC NOT NULL,
    welfare NUMERIC NOT NULL,
    withholding_tax NUMERIC NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_synced_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ NULL
);
-- Create rsu_grants table
CREATE TABLE rsu_grants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ticker VARCHAR(10) NOT NULL,
    total_units NUMERIC NOT NULL,
    vesting_schedule JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_synced_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ NULL
);
-- Create rsu_vestings table
CREATE TABLE rsu_vestings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    grant_id UUID NOT NULL REFERENCES rsu_grants(id) ON DELETE CASCADE,
    vest_date DATE NOT NULL,
    units NUMERIC NOT NULL,
    actual_price NUMERIC,
    actual_fx_rate NUMERIC,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_synced_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ NULL
);
-- Create budget_entries table
CREATE TABLE budget_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    month VARCHAR(7) NOT NULL,
    -- e.g., '2024-05'
    category_id VARCHAR(50) NOT NULL,
    amount NUMERIC NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'AUTO',
    -- 'AUTO' or 'MANUAL'
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_synced_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ NULL
);
-- Create recurring_rules table
CREATE TABLE recurring_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category_id VARCHAR(50) NOT NULL,
    pattern VARCHAR(100) NOT NULL,
    -- cron-like
    amount NUMERIC NOT NULL,
    duration_end_date DATE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_synced_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ NULL
);