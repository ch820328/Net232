/**
 * DB write helpers — every write automatically triggers a push to the server.
 * Import these instead of writing to database directly so sync stays consistent.
 */
import database from './index';
import { SalaryProfile, BudgetEntry, RsuGrant, RsuVesting } from './models';
import { pushChanges } from './syncService';

// ── Salary Profile ─────────────────────────────────────────────────────────────
export async function upsertSalaryProfile(data: {
    id?: string;
    userId: string;
    grossPay: number;
    foodAllowance: number;
    laborIns: number;
    healthIns: number;
    welfare: number;
    withholdingTax: number;
}) {
    const collection = database.collections.get<SalaryProfile>('salary_profiles');

    await database.write(async () => {
        if (data.id) {
            const existing = await collection.find(data.id).catch(() => null);
            if (existing) {
                await existing.update(r => {
                    r.grossPay = data.grossPay;
                    r.foodAllowance = data.foodAllowance;
                    r.laborIns = data.laborIns;
                    r.healthIns = data.healthIns;
                    r.welfare = data.welfare;
                    r.withholdingTax = data.withholdingTax;
                });
                return;
            }
        }
        await collection.create(r => {
            (r as any).userId = data.userId;
            r.grossPay = data.grossPay;
            r.foodAllowance = data.foodAllowance;
            r.laborIns = data.laborIns;
            r.healthIns = data.healthIns;
            r.welfare = data.welfare;
            r.withholdingTax = data.withholdingTax;
        });
    });

    // Immediately push to server after writing locally
    pushChanges().catch(console.error);
}

// ── Budget Entry ───────────────────────────────────────────────────────────────
export async function upsertBudgetEntry(data: {
    id?: string;
    userId: string;
    month: string;
    categoryId: string;
    amount: number;
    status?: 'AUTO' | 'MANUAL';
}) {
    const collection = database.collections.get<BudgetEntry>('budget_entries');

    await database.write(async () => {
        if (data.id) {
            const existing = await collection.find(data.id).catch(() => null);
            if (existing) {
                await existing.update(r => {
                    r.amount = data.amount;
                    r.status = data.status ?? 'MANUAL';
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
    actualPrice?: number;
    actualFxRate?: number;
    status?: string;
}) {
    const collection = database.collections.get<RsuVesting>('rsu_vestings');
    await database.write(async () => {
        const record = await collection.find(id);
        await record.update(r => {
            if (data.actualPrice !== undefined) r.actualPrice = data.actualPrice;
            if (data.actualFxRate !== undefined) r.actualFxRate = data.actualFxRate;
            if (data.status !== undefined) r.status = data.status;
        });
    });

    pushChanges().catch(console.error);
}
