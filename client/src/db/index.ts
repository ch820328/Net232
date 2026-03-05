import { Database } from '@nozbe/watermelondb';
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';
import schema from './schema';
import { SalaryProfile, RsuGrant, RsuVesting, BudgetEntry, RecurringRule } from './models';

console.log('[WatermelonDB] Initializing LokiJS adapter for Web...');
const adapter = new LokiJSAdapter({
    schema,
    useWebWorker: false,
    useIncrementalIndexedDB: true,
});
console.log('[WatermelonDB] Adapter created.');

const database = new Database({
    adapter,
    modelClasses: [SalaryProfile, RsuGrant, RsuVesting, BudgetEntry, RecurringRule],
});
console.log('[WatermelonDB] Database instance created.');

export default database;
