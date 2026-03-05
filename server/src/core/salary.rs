use super::models::SalaryProfile;
use std::str::FromStr;
use sqlx::types::BigDecimal;

/// Calculate net pay taking into account gross pay, allowances and deductions.
pub fn calculate_net_pay(profile: &SalaryProfile) -> BigDecimal {
    // Net Pay = Gross Pay + Food Allowance - Labor Ins - Health Ins - Welfare - Withholding
    let net = profile.gross_pay.clone()
        + profile.food_allowance.clone()
        - profile.labor_ins.clone()
        - profile.health_ins.clone()
        - profile.welfare.clone()
        - profile.withholding_tax.clone();
    net
}

/// Calculate basic Taiwan annual tax prediction based on single status typical brackets (Simplified)
pub fn estimate_annual_tax(profile: &SalaryProfile) -> BigDecimal {
    // Constants for 2024 general single taxpayer
    let exemption = BigDecimal::from_str("97000").unwrap();
    let standard_deduction = BigDecimal::from_str("131000").unwrap();
    let salary_deduction = BigDecimal::from_str("218000").unwrap();
    
    // Total gross salary annual
    let annual_gross = profile.gross_pay.clone() * BigDecimal::from(12);
    
    // Net taxable income
    let total_deductions = &exemption + &standard_deduction + &salary_deduction;
    
    if annual_gross <= total_deductions {
        return BigDecimal::from_str("0").unwrap();
    }
    
    let net_taxable = annual_gross - total_deductions;
    
    // Simple bracket
    let p05_threshold = BigDecimal::from_str("590000").unwrap();
    let p12_threshold = BigDecimal::from_str("1330000").unwrap();
    let p20_threshold = BigDecimal::from_str("2660000").unwrap();
    
    let tax = if net_taxable <= p05_threshold {
        net_taxable * BigDecimal::from_str("0.05").unwrap()
    } else if net_taxable <= p12_threshold {
        let diff = BigDecimal::from_str("41300").unwrap(); // progressive diff
        net_taxable * BigDecimal::from_str("0.12").unwrap() - diff
    } else if net_taxable <= p20_threshold {
        let diff = BigDecimal::from_str("147700").unwrap();
        net_taxable * BigDecimal::from_str("0.20").unwrap() - diff
    } else {
        // High earner
        let diff = BigDecimal::from_str("413700").unwrap();
        net_taxable * BigDecimal::from_str("0.30").unwrap() - diff
    };
    
    // Tax returns are not negative. Wait, if logic is correct, tax >= 0.
    if tax < BigDecimal::from_str("0").unwrap() {
        BigDecimal::from_str("0").unwrap()
    } else {
        tax
    }
}
