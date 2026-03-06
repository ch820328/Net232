import { Database } from '@nozbe/watermelondb';
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';
import { setGenerator } from '@nozbe/watermelondb/utils/common/randomId';
import schema from './schema';
import { SalaryProfile, RsuGrant, RsuVesting, BudgetGroup, BudgetEntry, RecurringRule, Asset } from './models';
import { generateUUID } from '../utils/uuid';

// Override WatermelonDB's default 16-char generator to standard UUID
setGenerator(() => generateUUID());

console.log('[WatermelonDB] Initializing LokiJS adapter for Web...');
const adapter = new LokiJSAdapter({
    schema,
    useWebWorker: false,
    useIncrementalIndexedDB: true,
});
console.log('[WatermelonDB] Adapter created.');

const database = new Database({
    adapter,
    modelClasses: [SalaryProfile, RsuGrant, RsuVesting, BudgetGroup, BudgetEntry, RecurringRule, Asset],
});
console.log('[WatermelonDB] Database instance created.');

export default database;
