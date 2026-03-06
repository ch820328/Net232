import { Database } from '@nozbe/watermelondb';
import SQLiteAdapter from '@nozbe/watermelondb/adapters/sqlite';
import schema from './schema';
import { SalaryProfile, RsuGrant, RsuVesting, BudgetGroup, BudgetEntry, RecurringRule } from './models';

const adapter = new SQLiteAdapter({
    schema,
    jsi: true,
    onSetUpError: (error) => {
        console.error('[WatermelonDB] Setup error:', error);
    },
});

const database = new Database({
    adapter,
    modelClasses: [SalaryProfile, RsuGrant, RsuVesting, BudgetGroup, BudgetEntry, RecurringRule],
});

export default database;
