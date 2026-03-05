#[cfg(test)]
mod tests {
    use crate::core::models::SalaryProfile;
    use crate::core::salary::{calculate_net_pay, estimate_annual_tax};
    use sqlx::types::BigDecimal;
    use std::str::FromStr;
    use uuid::Uuid;
    use chrono::Utc;

    fn build_mock_profile(
        gross: &str,
        food: &str,
        labor: &str,
        health: &str,
        welfare: &str,
        tax: &str
    ) -> SalaryProfile {
        SalaryProfile {
            id: Uuid::new_v4(),
            user_id: Uuid::new_v4(),
            gross_pay: BigDecimal::from_str(gross).unwrap(),
            food_allowance: BigDecimal::from_str(food).unwrap(),
            labor_ins: BigDecimal::from_str(labor).unwrap(),
            health_ins: BigDecimal::from_str(health).unwrap(),
            welfare: BigDecimal::from_str(welfare).unwrap(),
            withholding_tax: BigDecimal::from_str(tax).unwrap(),
            created_at: Utc::now(),
            updated_at: Utc::now(),
            last_synced_at: None,
            deleted_at: None,
        }
    }

    #[test]
    fn test_calculate_net_pay_standard() {
        // Gross: 93857, Food: 3000, Labor: 1145, Health: 3136, Welfare: 484, Tax: 3250
        let profile = build_mock_profile("93857", "3000", "1145", "3136", "484", "3250");
        let net = calculate_net_pay(&profile);
        assert_eq!(net.to_string(), "88842");
    }

    #[test]
    fn test_calculate_net_pay_zero_deductions() {
        let profile = build_mock_profile("50000", "0", "0", "0", "0", "0");
        let net = calculate_net_pay(&profile);
        assert_eq!(net.to_string(), "50000");
    }

    #[test]
    fn test_estimate_annual_tax_low_income() {
        // Under deductions: 97k + 131k + 218k = 446k
        // Monthly 30k * 12 = 360k
        let profile = build_mock_profile("30000", "3000", "1000", "1000", "0", "0");
        let tax = estimate_annual_tax(&profile);
        assert_eq!(tax.to_string(), "0");
    }

    #[test]
    fn test_estimate_annual_tax_standard() {
        // Monthly 100k -> 1.2M annual
        // Deductions: 446k
        // Net taxable: 1.2M - 446k = 754k
        // Taxable between 590001 and 1330000, so rate is 12%, diff 41300
        // 754000 * 0.12 = 90480. 90480 - 41300 = 49180
        let profile = build_mock_profile("100000", "3000", "1145", "3136", "484", "3250");
        let tax = estimate_annual_tax(&profile);
        assert_eq!(tax.to_string(), "49180.00");
    }
}
