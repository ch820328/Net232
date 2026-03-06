import { appSchema, tableSchema } from '@nozbe/watermelondb';

export default appSchema({
    version: 6,
    tables: [
        tableSchema({
            name: 'salary_profiles',
            columns: [
                { name: 'user_id', type: 'string' },
                { name: 'gross_pay', type: 'number' },
                { name: 'food_allowance', type: 'number' },
                { name: 'labor_ins', type: 'number' },
                { name: 'health_ins', type: 'number' },
                { name: 'welfare', type: 'number' },
                { name: 'withholding_tax', type: 'number' },
                { name: 'payday', type: 'number', isOptional: true },
                { name: 'components', type: 'string', isOptional: true },
                { name: 'last_generated_month', type: 'string', isOptional: true },
                { name: 'updated_at', type: 'number' },
                { name: 'deleted_at', type: 'number', isOptional: true },
            ],
        }),
        tableSchema({
            name: 'rsu_grants',
            columns: [
                { name: 'user_id', type: 'string' },
                { name: 'ticker', type: 'string' },
                { name: 'total_units', type: 'number' },
                { name: 'vesting_schedule', type: 'string' }, // JSON stringified
                { name: 'updated_at', type: 'number' },
                { name: 'deleted_at', type: 'number', isOptional: true },
            ],
        }),
        tableSchema({
            name: 'rsu_vestings',
            columns: [
                { name: 'grant_id', type: 'string' },
                { name: 'vest_date', type: 'string' },
                { name: 'units', type: 'number' },
                { name: 'actual_price', type: 'number', isOptional: true },
                { name: 'actual_fx_rate', type: 'number', isOptional: true },
                { name: 'status', type: 'string' },
                { name: 'updated_at', type: 'number' },
                { name: 'deleted_at', type: 'number', isOptional: true },
            ],
        }),
        tableSchema({
            name: 'budget_groups',
            columns: [
                { name: 'user_id', type: 'string' },
                { name: 'name', type: 'string' },
                { name: 'color', type: 'string', isOptional: true },
                { name: 'sort_order', type: 'number' },
                { name: 'updated_at', type: 'number' },
                { name: 'deleted_at', type: 'number', isOptional: true },
            ],
        }),
        tableSchema({
            name: 'budget_entries',
            columns: [
                { name: 'user_id', type: 'string' },
                { name: 'month', type: 'string' },  // e.g. '2024-05'
                { name: 'category_id', type: 'string' },
                { name: 'amount', type: 'number' },
                { name: 'status', type: 'string' },  // 'AUTO' | 'MANUAL'
                { name: 'group_id', type: 'string', isOptional: true },
                { name: 'updated_at', type: 'number' },
                { name: 'deleted_at', type: 'number', isOptional: true },
            ],
        }),
        tableSchema({
            name: 'recurring_rules',
            columns: [
                { name: 'user_id', type: 'string' },
                { name: 'category_id', type: 'string' },
                { name: 'pattern', type: 'string' },
                { name: 'amount', type: 'number' },
                { name: 'duration_end_date', type: 'string' },
                { name: 'group_id', type: 'string', isOptional: true },
                { name: 'updated_at', type: 'number' },
                { name: 'deleted_at', type: 'number', isOptional: true },
            ],
        }),
        tableSchema({
            name: 'assets',
            columns: [
                { name: 'user_id', type: 'string' },
                { name: 'name', type: 'string' },
                { name: 'amount', type: 'number' },
                { name: 'category', type: 'string' },  // 'liquid', 'investment', 'fixed'
                { name: 'updated_at', type: 'number' },
                { name: 'deleted_at', type: 'number', isOptional: true },
            ],
        }),
    ],
});
