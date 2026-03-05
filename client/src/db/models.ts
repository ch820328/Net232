import { Model } from '@nozbe/watermelondb';
import { field, readonly, date, text } from '@nozbe/watermelondb/decorators';

export class SalaryProfile extends Model {
    static table = 'salary_profiles';

    @text('user_id') userId!: string;
    @field('gross_pay') grossPay!: number;
    @field('food_allowance') foodAllowance!: number;
    @field('labor_ins') laborIns!: number;
    @field('health_ins') healthIns!: number;
    @field('welfare') welfare!: number;
    @field('withholding_tax') withholdingTax!: number;
    @readonly @date('updated_at') updatedAt!: Date;
    @date('deleted_at') deletedAt?: Date;

    get netPay() {
        return (
            this.grossPay + this.foodAllowance
            - this.laborIns - this.healthIns
            - this.welfare - this.withholdingTax
        );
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

export class BudgetEntry extends Model {
    static table = 'budget_entries';

    @text('user_id') userId!: string;
    @text('month') month!: string;
    @text('category_id') categoryId!: string;
    @field('amount') amount!: number;
    @text('status') status!: string;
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
    @readonly @date('updated_at') updatedAt!: Date;
    @date('deleted_at') deletedAt?: Date;
}
