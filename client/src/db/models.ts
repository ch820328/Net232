import { Model } from '@nozbe/watermelondb';
import { field, readonly, date, text } from '@nozbe/watermelondb/decorators';

export interface SalaryComponent {
    id: string;
    name: string;
    amount: number;
    type: 'income' | 'expense';
    isTaxWithheld?: boolean;
    isTaxFree?: boolean;
}

export class SalaryProfile extends Model {
    static table = 'salary_profiles';

    @text('user_id') userId!: string;
    @field('gross_pay') grossPay!: number;
    @field('food_allowance') foodAllowance!: number;
    @field('labor_ins') laborIns!: number;
    @field('health_ins') healthIns!: number;
    @field('welfare') welfare!: number;
    @field('withholding_tax') withholdingTax!: number;

    @field('payday') payday?: number;
    @text('components') componentsJson?: string;
    @text('last_generated_month') lastGeneratedMonth?: string;

    @readonly @date('updated_at') updatedAt!: Date;
    @date('deleted_at') deletedAt?: Date;

    get customComponents(): SalaryComponent[] {
        try {
            return this.componentsJson ? JSON.parse(this.componentsJson) : [];
        } catch {
            return [];
        }
    }

    get netPay() {
        const comps = this.customComponents;
        if (comps.length > 0) {
            return comps.reduce((sum, c) => sum + (c.type === 'income' ? c.amount : -c.amount), 0);
        }
        // Fallback for old schema
        return (
            this.grossPay + this.foodAllowance
            - this.laborIns - this.healthIns
            - this.welfare - this.withholdingTax
        );
    }

    get totalGrossIncome(): number {
        const comps = this.customComponents;
        if (comps.length > 0) {
            return comps.filter(c => c.type === 'income').reduce((s, c) => s + c.amount, 0);
        }
        return this.grossPay + this.foodAllowance;
    }

    get totalDeductions(): number {
        const comps = this.customComponents;
        if (comps.length > 0) {
            return comps.filter(c => c.type === 'expense').reduce((s, c) => s + c.amount, 0);
        }
        return this.laborIns + this.healthIns + this.welfare + this.withholdingTax;
    }

    get totalMonthlyTaxableIncome(): number {
        const comps = this.customComponents;
        if (comps.length > 0) {
            return comps
                .filter(c => c.type === 'income' && !c.isTaxFree)
                .reduce((s, c) => s + c.amount, 0);
        }
        return this.grossPay; // Assume foodAllowance was tax-free in old schema
    }

    get totalMonthlyWithholding(): number {
        const comps = this.customComponents;
        if (comps.length > 0) {
            return comps
                .filter(c => c.id === 'withholding_tax' || c.isTaxWithheld)
                .reduce((s, c) => s + c.amount, 0);
        }
        return this.withholdingTax;
    }

    get totalTaxWithheld() {
        const comps = this.customComponents;
        return comps.filter(c => c.isTaxWithheld).reduce((sum, c) => sum + c.amount, 0);
    }

    get totalTaxFreeIncome() {
        const comps = this.customComponents;
        return comps.filter(c => c.isTaxFree).reduce((sum, c) => sum + c.amount, 0);
    }
}

export class RsuGrant extends Model {
    static table = 'rsu_grants';

    @text('user_id') userId!: string;
    @text('ticker') ticker!: string;
    @field('total_units') totalUnits!: number;
    @text('vesting_schedule') vestingScheduleJson!: string;
    @readonly @date('updated_at') updatedAt!: Date;
    @date('deleted_at') deletedAt?: Date;

    get vestingSchedule(): Array<{ month: number; units: number }> {
        try { return JSON.parse(this.vestingScheduleJson); }
        catch { return []; }
    }
}

export class RsuVesting extends Model {
    static table = 'rsu_vestings';

    @text('grant_id') grantId!: string;
    @text('vest_date') vestDate!: string;
    @field('units') units!: number;
    @field('actual_price') actualPrice?: number;
    @field('actual_fx_rate') actualFxRate?: number;
    @text('status') status!: string;
    @readonly @date('updated_at') updatedAt!: Date;
    @date('deleted_at') deletedAt?: Date;

    get estimatedValue(): number {
        if (this.actualPrice && this.actualFxRate) {
            return this.units * this.actualPrice * this.actualFxRate;
        }
        return 0;
    }
}

export class BudgetGroup extends Model {
    static table = 'budget_groups';

    @text('user_id') userId!: string;
    @text('name') name!: string;
    @text('color') color?: string;
    @field('sort_order') sortOrder!: number;
    @readonly @date('updated_at') updatedAt!: Date;
    @date('deleted_at') deletedAt?: Date;
}

export class BudgetEntry extends Model {
    static table = 'budget_entries';

    @text('user_id') userId!: string;
    @text('month') month!: string;
    @text('category_id') categoryId!: string;
    @field('amount') amount!: number;
    @text('status') status!: string;
    @text('group_id') groupId?: string;
    @readonly @date('updated_at') updatedAt!: Date;
    @date('deleted_at') deletedAt?: Date;
}

export class RecurringRule extends Model {
    static table = 'recurring_rules';

    @text('user_id') userId!: string;
    @text('category_id') categoryId!: string;
    @text('pattern') pattern!: string;
    @field('amount') amount!: number;
    @text('duration_end_date') durationEndDate!: string;
    @text('group_id') groupId?: string;
    @readonly @date('updated_at') updatedAt!: Date;
    @date('deleted_at') deletedAt?: Date;
}

export class Asset extends Model {
    static table = 'assets';

    @text('user_id') userId!: string;
    @text('name') name!: string;
    @field('amount') amount!: number;
    @text('category') category!: string; // 'liquid', 'investment', 'fixed'
    @readonly @date('updated_at') updatedAt!: Date;
    @date('deleted_at') deletedAt?: Date;
}
