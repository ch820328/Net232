-- Add dynamic salary fields and payday to salary_profiles
ALTER TABLE salary_profiles
ADD COLUMN payday INTEGER,
    ADD COLUMN components JSONB DEFAULT '[]',
    ADD COLUMN last_generated_month VARCHAR(10);
-- Migrate existing fixed fields into components array
UPDATE salary_profiles
SET components = jsonb_build_array(
        jsonb_build_object(
            'id',
            gen_random_uuid(),
            'name',
            '本薪',
            'amount',
            gross_pay,
            'type',
            'income'
        ),
        jsonb_build_object(
            'id',
            gen_random_uuid(),
            'name',
            '伙食津貼',
            'amount',
            food_allowance,
            'type',
            'income'
        ),
        jsonb_build_object(
            'id',
            gen_random_uuid(),
            'name',
            '勞保',
            'amount',
            labor_ins,
            'type',
            'expense'
        ),
        jsonb_build_object(
            'id',
            gen_random_uuid(),
            'name',
            '健保',
            'amount',
            health_ins,
            'type',
            'expense'
        ),
        jsonb_build_object(
            'id',
            gen_random_uuid(),
            'name',
            '福利金',
            'amount',
            welfare,
            'type',
            'expense'
        ),
        jsonb_build_object(
            'id',
            gen_random_uuid(),
            'name',
            '預扣所得稅',
            'amount',
            withholding_tax,
            'type',
            'expense'
        )
    ),
    payday = 5;
-- Option: we will leave the old columns for backward compatibility / easy fallback during transition.
-- In a real prod environment we could drop them later.