/**
 * DB write helpers — every write automatically triggers a push to the server.
 * Import these instead of writing to database directly so sync stays consistent.
 */
import database from './index';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
    SalaryProfile, BudgetEntry, BudgetGroup, RsuGrant,
    RsuVesting, SalaryComponent, Asset, RecurringRule
} from './models';
import { Q } from '@nozbe/watermelondb';
import { pushChanges } from './syncService';

// ── Salary Profile ─────────────────────────────────────────────────────────────
export async function upsertSalaryProfile(data: {
    id?: string;
    userId: string;
    payday?: number;
    components?: SalaryComponent[];
    // keep old fields for fallback if needed
    grossPay?: number;
    foodAllowance?: number;
    laborIns?: number;
    healthIns?: number;
    welfare?: number;
    withholdingTax?: number;
}) {
    const collection = database.collections.get<SalaryProfile>('salary_profiles');

    await database.write(async () => {
        if (data.id) {
            const existing = await collection.find(data.id).catch(() => null);
            if (existing) {
                await existing.update(r => {
                    if (data.payday !== undefined) r.payday = data.payday;
                    if (data.components !== undefined) (r as any).componentsJson = JSON.stringify(data.components);
                    if (data.grossPay !== undefined) r.grossPay = data.grossPay;
                    if (data.foodAllowance !== undefined) r.foodAllowance = data.foodAllowance;
                    if (data.laborIns !== undefined) r.laborIns = data.laborIns;
                    if (data.healthIns !== undefined) r.healthIns = data.healthIns;
                    if (data.welfare !== undefined) r.welfare = data.welfare;
                    if (data.withholdingTax !== undefined) r.withholdingTax = data.withholdingTax;
                });
                return;
            }
        }
        await collection.create(r => {
            (r as any).userId = data.userId;
            r.payday = data.payday;
            if (data.components) (r as any).componentsJson = JSON.stringify(data.components);
            r.grossPay = data.grossPay ?? 0;
            r.foodAllowance = data.foodAllowance ?? 0;
            r.laborIns = data.laborIns ?? 0;
            r.healthIns = data.healthIns ?? 0;
            r.welfare = data.welfare ?? 0;
            r.withholdingTax = data.withholdingTax ?? 0;
        });
    });

    // Immediately push to server after writing locally
    pushChanges().catch(console.error);
}

import { getDeviceId } from '../utils/deviceId';

/**
 * Ensures the DB has the default salary profile upon fresh load.
 */
export async function seedDefaultSalaryProfile() {
    try {
        const collection = database.collections.get<SalaryProfile>('salary_profiles');
        const profiles = await collection.query().fetch();
        if (profiles.length === 0) {
            console.log('[Seed] No salary profile found. Seeding default...');
            const deviceId = await getDeviceId();
            await upsertSalaryProfile({
                userId: deviceId,
                payday: 5,
                components: [
                    { id: Math.random().toString(), name: '本薪', amount: 93857, type: 'income' },
                    { id: Math.random().toString(), name: '伙食津貼', amount: 3000, type: 'income', isTaxFree: true },
                    { id: Math.random().toString(), name: '福利金', amount: 484, type: 'expense' },
                    { id: Math.random().toString(), name: '勞保費', amount: 1145, type: 'expense' },
                    { id: Math.random().toString(), name: '健保費', amount: 3136, type: 'expense' },
                    { id: Math.random().toString(), name: '預扣所得稅', amount: 4693, type: 'expense', isTaxWithheld: true }
                ]
            });
        }
    } catch (e) {
        console.error('Failed to seed default salary profile', e);
    }
}

/**
 * Checks if payday has arrived for the current month and generates budget entries if needed.
 */
export async function checkAndGenerateSalary() {
    try {
        const profiles = await database.collections.get<SalaryProfile>('salary_profiles').query().fetch();
        // Don't return if no profiles, we still need to process recurring rules


        const now = new Date();
        const currentYear = now.getFullYear();
        const currentMonth = now.getMonth() + 1;
        const currentDay = now.getDate();
        const monthStr = `${currentYear}-${currentMonth.toString().padStart(2, '0')}`;

        await database.write(async () => {
            for (const profile of profiles) {
                if (!profile.payday) continue; // no payday set

                // Check if payday has arrived
                if (currentDay >= profile.payday) {
                    const comps = profile.customComponents;
                    if (comps.length > 0) {
                        const budgetCollection = database.collections.get<BudgetEntry>('budget_entries');
                        const existingCurrent = await budgetCollection.query().fetch();
                        const salaryEntries = existingCurrent.filter(e => e.month === monthStr && e.status === 'AUTO' && e.categoryId.startsWith('薪資:'));

                        // Re-generate if:
                        // 1. Haven't generated for this month yet
                        // 2. We have entries but they are all 0 (likely a failed previous generation)
                        // 3. The count doesn't match (profile might have changed)
                        const allZero = salaryEntries.length > 0 && salaryEntries.every(e => e.amount === 0);
                        const needsUpdate = profile.lastGeneratedMonth !== monthStr || salaryEntries.length === 0 || allZero;

                        if (needsUpdate) {
                            // If they already exist but need update, delete them first
                            if (salaryEntries.length > 0) {
                                for (const entry of salaryEntries) {
                                    await entry.markAsDeleted();
                                }
                            }

                            // Generate fresh entries for each component
                            for (const comp of comps) {
                                await budgetCollection.create(r => {
                                    (r as any).userId = profile.userId;
                                    (r as any).month = monthStr;
                                    (r as any).categoryId = `薪資: ${comp.name}`;
                                    r.amount = comp.type === 'income' ? comp.amount : -comp.amount;
                                    r.status = 'AUTO';
                                });
                            }

                            // Mark profile as generated for this month
                            await profile.update(r => {
                                (r as any).lastGeneratedMonth = monthStr;
                            });
                        }
                    }
                }
            }

            await processRecurringRules(currentMonth, monthStr);
        });

        // Trigger push if we generated anything
        pushChanges().catch(console.error);
    } catch (err) {
        console.error('Failed to auto-generate salary budget entries:', err);
    }
}

async function processRecurringRules(currentMonth: number, monthStr: string) {
    const rules = await database.collections.get<RecurringRule>('recurring_rules').query().fetch();
    const budgetCollection = database.collections.get<BudgetEntry>('budget_entries');

    for (const rule of rules) {
        // Check if rule applies to current month
        let applies = false;
        if (rule.pattern === 'monthly') applies = true;
        else if (rule.pattern === 'bi-monthly:odd') applies = (currentMonth % 2 !== 0);
        else if (rule.pattern === 'bi-monthly:even') applies = (currentMonth % 2 === 0);
        else if (rule.pattern.startsWith('yearly:')) {
            const m = rule.pattern.split(':')[1];
            applies = (currentMonth === parseInt(m));
        }

        if (applies && rule.durationEndDate >= monthStr) {
            const existingEntries = await budgetCollection.query().fetch();
            const existingRuleEntry = existingEntries.find(e =>
                e.month === monthStr &&
                e.status === 'AUTO' &&
                e.categoryId === rule.categoryId &&
                (e.groupId === rule.groupId || (!e.groupId && !rule.groupId))
            );

            if (!existingRuleEntry) {
                await budgetCollection.create(r => {
                    (r as any).userId = rule.userId;
                    (r as any).month = monthStr;
                    (r as any).categoryId = rule.categoryId;
                    r.amount = rule.amount;
                    r.status = 'AUTO';
                    if (rule.groupId) (r as any).groupId = rule.groupId;
                });
            } else if (existingRuleEntry.amount !== rule.amount || existingRuleEntry.groupId !== rule.groupId) {
                // Update if rule changed
                await existingRuleEntry.update(r => {
                    r.amount = rule.amount;
                    (r as any).groupId = rule.groupId || null;
                });
            }
        }
    }
}
// ── Budget Entry ───────────────────────────────────────────────────────────────
export async function upsertBudgetEntry(data: {
    id?: string;
    userId: string;
    month: string;
    categoryId: string;
    amount: number;
    status?: 'AUTO' | 'MANUAL';
    groupId?: string;
}) {
    const collection = database.collections.get<BudgetEntry>('budget_entries');

    await database.write(async () => {
        if (data.id) {
            const existing = await collection.find(data.id).catch(() => null);
            if (existing) {
                await existing.update(r => {
                    r.amount = data.amount;
                    r.status = data.status ?? 'MANUAL';
                    if (data.groupId !== undefined) (r as any).groupId = data.groupId;
                });
                return;
            }
        }
        await collection.create(r => {
            (r as any).userId = data.userId;
            (r as any).month = data.month;
            (r as any).categoryId = data.categoryId;
            r.amount = data.amount;
            r.status = data.status ?? 'MANUAL';
            if (data.groupId) (r as any).groupId = data.groupId;
        });
    });

    pushChanges().catch(console.error);
}

export async function deleteBudgetEntry(id: string) {
    const collection = database.collections.get<BudgetEntry>('budget_entries');
    await database.write(async () => {
        const record = await collection.find(id);
        await record.markAsDeleted();
    });
    pushChanges().catch(console.error);
}

// ── Budget Group ──────────────────────────────────────────────────────────────
export async function upsertBudgetGroup(data: {
    id?: string;
    userId: string;
    name: string;
    color?: string;
    sortOrder?: number;
}) {
    const collection = database.collections.get<BudgetGroup>('budget_groups');

    await database.write(async () => {
        if (data.id) {
            const existing = await collection.find(data.id).catch(() => null);
            if (existing) {
                await existing.update(r => {
                    (r as any).name = data.name;
                    if (data.color !== undefined) (r as any).color = data.color;
                    if (data.sortOrder !== undefined) r.sortOrder = data.sortOrder;
                });
                return;
            }
        }
        await collection.create(r => {
            (r as any).userId = data.userId;
            (r as any).name = data.name;
            if (data.color) (r as any).color = data.color;
            r.sortOrder = data.sortOrder ?? 0;
        });
    });

    pushChanges().catch(console.error);
}

export async function seedDefaultGroups() {
    try {
        const collection = database.collections.get<BudgetGroup>('budget_groups');
        const count = await collection.query().count;
        if (count === 0) {
            const deviceId = await getDeviceId();
            const defaults = [
                { name: '生活', color: '#7A9E9F' },
                { name: '住所', color: '#C4A870' },
                { name: '保險', color: '#9B8EC4' },
                { name: '工作', color: '#8FAF8F' },
                { name: '孝親', color: '#B87878' },
                { name: '其他', color: '#B0B0B0' }
            ];
            await database.write(async () => {
                for (let i = 0; i < defaults.length; i++) {
                    await collection.create(r => {
                        (r as any).userId = deviceId;
                        (r as any).name = defaults[i].name;
                        (r as any).color = defaults[i].color;
                        r.sortOrder = i;
                    });
                }
            });
            pushChanges().catch(console.error);
        }
    } catch (e) {
        console.error('Failed to seed default groups', e);
    }
}

export async function normalizeBudgetGroupOrphans() {
    try {
        const groupCollection = database.collections.get<BudgetGroup>('budget_groups');
        const entryCollection = database.collections.get<BudgetEntry>('budget_entries');
        const ruleCollection = database.collections.get<RecurringRule>('recurring_rules');

        const groups = await groupCollection.query().fetch();
        let otherGroup = groups.find(g => g.name === '其他');

        const deviceId = await getDeviceId();
        if (!otherGroup) {
            await database.write(async () => {
                otherGroup = await groupCollection.create(r => {
                    (r as any).userId = deviceId;
                    (r as any).name = '其他';
                    (r as any).color = '#B0B0B0';
                    r.sortOrder = groups.length;
                });
            });
        }

        if (otherGroup) {
            const otherId = otherGroup.id;
            const entries = await entryCollection.query().fetch();
            const rules = await ruleCollection.query().fetch();

            const orphanEntries = entries.filter(e => !e.groupId && e.amount < 0 && !e.categoryId.startsWith('薪資:'));
            const orphanRules = rules.filter(r => !r.groupId && r.amount < 0);

            if (orphanEntries.length > 0 || orphanRules.length > 0) {
                await database.write(async () => {
                    for (const e of orphanEntries) {
                        await e.update(r => { (r as any).groupId = otherId; });
                    }
                    for (const r of orphanRules) {
                        await r.update(record => { (record as any).groupId = otherId; });
                    }
                });
            }
        }
    } catch (e) {
        console.error('Failed to normalize budget orphans:', e);
    }
}

export async function seedCompleteUserRules() {
    try {
        const migrated = await AsyncStorage.getItem('has_migrated_user_rules');
        if (migrated === 'true') return;

        const rulesCollection = database.collections.get<RecurringRule>('recurring_rules');
        const budgetCollection = database.collections.get<BudgetEntry>('budget_entries');

        // HARD RESET: Clear all existing rules and entries locally before seeding
        await database.write(async () => {
            const existingRules = await rulesCollection.query().fetch();
            const existingEntries = await budgetCollection.query().fetch();
            for (const r of existingRules) await r.markAsDeleted();
            for (const e of existingEntries) await e.markAsDeleted();
        });

        const groupsCollection = database.collections.get<BudgetGroup>('budget_groups');
        const groups = await groupsCollection.query().fetch();
        const getGroupId = (name: string) => groups.find(g => g.name === name)?.id;
        const deviceId = await getDeviceId();

        const ruleData = [
            // 孝親
            { category: '孝親', amount: -10000, pattern: 'monthly', group: '孝親' },
            { category: '媽媽紅包', amount: -20000, pattern: 'yearly:02', group: '孝親' },
            { category: '岳父母紅包', amount: -20000, pattern: 'yearly:02', group: '孝親' },
            // 住所
            { category: '房屋稅', amount: -18000, pattern: 'yearly:05', group: '住所' },
            { category: '地價稅', amount: -2000, pattern: 'yearly:11', group: '住所' },
            { category: '水費', amount: -500, pattern: 'monthly', group: '住所' },
            { category: '電費', amount: -2500, pattern: 'monthly', group: '住所' },
            { category: '網路費', amount: -600, pattern: 'monthly', group: '住所' },
            { category: '天然氣費', amount: -1200, pattern: 'monthly', group: '住所' },
            { category: '管理費', amount: -4500, pattern: 'monthly', group: '住所' },
            { category: '濾心', amount: -1500, pattern: 'yearly:03', group: '住所' },
            // 生活
            { category: '鈞宇', amount: -6000, pattern: 'monthly', group: '生活' },
            { category: '涵筠', amount: -18000, pattern: 'monthly', group: '生活' },
            { category: '宜宸', amount: -12000, pattern: 'monthly', group: '生活' },
            { category: 'Netflix', amount: -560, pattern: 'monthly', group: '生活' },
            { category: 'Youtube', amount: -479, pattern: 'monthly', group: '生活' },
            { category: '電話費', amount: -600, pattern: 'monthly', group: '生活' },
            // 保險
            { category: '保險費(鈞宇)', amount: -30000, pattern: 'yearly:08', group: '保險' },
            { category: '保險費(涵筠)', amount: -4200, pattern: 'monthly', group: '保險' },
            { category: '保險費(宜宸)', amount: -41000, pattern: 'yearly:09', group: '保險' },
            { category: '保險費(宜宸)-大額', amount: -192300, pattern: 'yearly:11', group: '保險' },
            // 工作
            { category: 'Google AI', amount: -7900, pattern: 'yearly:12', group: '工作' },
            { category: 'LeetCode', amount: -5100, pattern: 'yearly:11', group: '工作' },
            { category: 'Office365', amount: -4190, pattern: 'yearly:02', group: '工作' },
            { category: 'Domain', amount: -400, pattern: 'yearly:11', group: '工作' },
            { category: 'Droplet', amount: -600, pattern: 'monthly', group: '工作' },
        ];

        await database.write(async () => {
            for (const r of ruleData) {
                await rulesCollection.create(record => {
                    (record as any).userId = deviceId;
                    record.categoryId = r.category;
                    record.amount = r.amount;
                    record.pattern = r.pattern;
                    record.durationEndDate = '2030-12-31';
                    record.groupId = getGroupId(r.group);
                });
            }
        });

        // After seeding, trigger a full sync and set a flag so we don't do this every boot
        await AsyncStorage.setItem('has_migrated_user_rules', 'true');
        pushChanges().catch(console.error);
    } catch (e) {
        console.error('Failed to seed complete user rules', e);
    }
}

export async function upsertRecurringRule(data: {
    id?: string;
    userId: string;
    categoryId: string;
    amount: number;
    pattern: string;
    durationEndDate: string;
    groupId?: string;
}) {
    const collection = database.collections.get<RecurringRule>('recurring_rules');
    await database.write(async () => {
        if (data.id) {
            const existing = await collection.find(data.id).catch(() => null);
            if (existing) {
                await existing.update(r => {
                    r.categoryId = data.categoryId;
                    r.amount = data.amount;
                    r.pattern = data.pattern;
                    r.durationEndDate = data.durationEndDate;
                    if (data.groupId !== undefined) (r as any).groupId = data.groupId;
                });
                return;
            }
        }
        await collection.create(r => {
            (r as any).userId = data.userId;
            (r as any).categoryId = data.categoryId;
            r.amount = data.amount;
            r.pattern = data.pattern;
            r.durationEndDate = data.durationEndDate;
            if (data.groupId) (r as any).groupId = data.groupId;
        });
    });
    pushChanges().catch(console.error);
}

export async function deleteBudgetGroup(id: string) {
    const collection = database.collections.get<BudgetGroup>('budget_groups');
    await database.write(async () => {
        const record = await collection.find(id);
        await record.markAsDeleted();
    });
    pushChanges().catch(console.error);
}

// ── RSU Grant ─────────────────────────────────────────────────────────────────
export async function upsertRsuGrant(data: {
    id?: string;
    userId: string;
    ticker: string;
    totalUnits: number;
    vestingSchedule: object[];
}) {
    const collection = database.collections.get<RsuGrant>('rsu_grants');

    await database.write(async () => {
        if (data.id) {
            const existing = await collection.find(data.id).catch(() => null);
            if (existing) {
                await existing.update(r => {
                    r.totalUnits = data.totalUnits;
                    r.vestingScheduleJson = JSON.stringify(data.vestingSchedule);
                });
                return;
            }
        }
        await collection.create(r => {
            (r as any).userId = data.userId;
            (r as any).ticker = data.ticker;
            r.totalUnits = data.totalUnits;
            r.vestingScheduleJson = JSON.stringify(data.vestingSchedule);
        });
    });

    pushChanges().catch(console.error);
}

// ── RSU Vesting ────────────────────────────────────────────────────────────────
export async function updateRsuVesting(id: string, data: {
    vestDate?: string;
    units?: number;
    actualPrice?: number;
    actualFxRate?: number;
    status?: string;
}) {
    const collection = database.collections.get<RsuVesting>('rsu_vestings');
    await database.write(async () => {
        const record = await collection.find(id);
        await record.update(r => {
            if (data.vestDate !== undefined) r.vestDate = data.vestDate;
            if (data.units !== undefined) r.units = data.units;
            if (data.actualPrice !== undefined) r.actualPrice = data.actualPrice;
            if (data.actualFxRate !== undefined) r.actualFxRate = data.actualFxRate;
            if (data.status !== undefined) r.status = data.status;
        });
    });

    pushChanges().catch(console.error);
}

export async function deleteRsuGrant(id: string) {
    const grantCollection = database.collections.get<RsuGrant>('rsu_grants');
    const vestingCollection = database.collections.get<RsuVesting>('rsu_vestings');

    await database.write(async () => {
        const grant = await grantCollection.find(id);
        const vestings = await vestingCollection.query(Q.where('grant_id', id)).fetch();

        await grant.markAsDeleted();
        for (const v of vestings) {
            await v.markAsDeleted();
        }
    });

    pushChanges().catch(console.error);
}

// ── RSU Grant + Vestings (create together) ────────────────────────────────────
export async function createRsuGrantWithVestings(data: {
    userId: string;
    ticker: string;
    totalUnits: number;
    vestings: Array<{ vestDate: string; units: number; status?: string }>;
}) {
    const grantCollection = database.collections.get<RsuGrant>('rsu_grants');
    const vestingCollection = database.collections.get<RsuVesting>('rsu_vestings');

    await database.write(async () => {
        const grant = await grantCollection.create(r => {
            (r as any).userId = data.userId;
            (r as any).ticker = data.ticker;
            r.totalUnits = data.totalUnits;
            r.vestingScheduleJson = JSON.stringify(
                data.vestings.map(v => ({ date: v.vestDate, units: v.units }))
            );
        });

        for (const v of data.vestings) {
            await vestingCollection.create(r => {
                (r as any).grantId = grant.id;
                (r as any).vestDate = v.vestDate;
                (r as any).units = v.units;
                (r as any).status = v.status || 'PENDING';
            });
        }
    });

    pushChanges().catch(console.error);
}

// ── Assets ────────────────────────────────────────────────────────────────────
export async function upsertAsset(data: {
    id?: string;
    userId: string;
    name: string;
    amount: number;
    category: string;
}) {
    const collection = database.collections.get<Asset>('assets');
    await database.write(async () => {
        if (data.id) {
            const existing = await collection.find(data.id).catch(() => null);
            if (existing) {
                await existing.update(r => {
                    r.name = data.name;
                    r.amount = data.amount;
                    r.category = data.category;
                });
                return;
            }
        }
        await collection.create(r => {
            (r as any).userId = data.userId;
            r.name = data.name;
            r.amount = data.amount;
            r.category = data.category;
        });
    });
    pushChanges().catch(console.error);
}

export async function deleteAsset(id: string) {
    const collection = database.collections.get<Asset>('assets');
    await database.write(async () => {
        const record = await collection.find(id);
        await record.markAsDeleted();
    });
    pushChanges().catch(console.error);
}
