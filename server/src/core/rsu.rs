use bigdecimal::BigDecimal;
use std::str::FromStr;

/// RSU 行權價值計算
///
/// 計算單次 RSU 歸屬的台幣估值
/// - units:     歸屬股數
/// - price_usd: 股票美元價格
/// - fx_rate:   USD/TWD 匯率
pub fn calc_vesting_value_twd(units: &BigDecimal, price_usd: &BigDecimal, fx_rate: &BigDecimal) -> BigDecimal {
    units * price_usd * fx_rate
}

/// 計算所有 RSU 歸屬的總台幣估值（加權平均）
pub fn calc_total_unvested_value(
    vestings: &[RsuVestingCalc],
    current_price: &BigDecimal,
    current_fx: &BigDecimal,
) -> BigDecimal {
    vestings.iter()
        .filter(|v| v.status == "PENDING")
        .map(|v| calc_vesting_value_twd(&v.units, current_price, current_fx))
        .fold(BigDecimal::from(0), |acc, val| acc + val)
}

/// RSU 稅務計算（台灣）
///
/// 依據所得稅法，RSU 行權時以市價計入薪資所得，
/// 需預扣代繳所得稅。
///
/// 簡化公式（實際需依累進稅率計算年度合併）：
///   應稅所得 = 股數 × (行權當日市價 - 取得成本) × 匯率
///   estimated_tax = taxable_income × effective_rate
pub fn calc_rsu_taxable_income(
    units: &BigDecimal,
    market_price_usd: &BigDecimal,
    grant_price_usd: &BigDecimal,
    fx_rate: &BigDecimal,
) -> BigDecimal {
    let gain_per_unit = market_price_usd - grant_price_usd;
    if gain_per_unit <= BigDecimal::from(0) {
        return BigDecimal::from(0);
    }
    units * &gain_per_unit * fx_rate
}

/// 估算補稅金額
///
/// 全年薪資 + RSU 所得 → 合併計算累進稅率
/// 這裡使用台灣 114 年度簡化級距
pub fn estimate_year_end_tax(annual_income_twd: &BigDecimal) -> BigDecimal {
    // 台灣所得稅率表 114年度
    let brackets: &[(i64, i64, f64)] = &[
        (0,         590_000,  0.05),
        (590_000,   1_330_000, 0.12),
        (1_330_000, 2_660_000, 0.20),
        (2_660_000, 4_980_000, 0.30),
        (4_980_000, i64::MAX,  0.40),
    ];

    let income_i64: i64 = annual_income_twd
        .to_string()
        .split('.')
        .next()
        .and_then(|s| s.parse().ok())
        .unwrap_or(0);

    let mut tax = BigDecimal::from(0);
    let mut remaining = income_i64;

    for &(low, high, rate) in brackets {
        if remaining <= 0 { break; }
        let bracket_width = if high == i64::MAX { remaining } else { (high - low).min(remaining) };
        let bracket_tax = BigDecimal::from_str(&bracket_width.to_string()).unwrap_or_default()
            * BigDecimal::from_str(&format!("{:.2}", rate)).unwrap_or_default();
        tax = tax + bracket_tax;
        remaining -= bracket_width;
    }

    tax
}

/// 資料傳遞用結構（不依賴 sqlx）
pub struct RsuVestingCalc {
    pub units:  BigDecimal,
    pub status: String,         // "PENDING" | "VESTED"
}

#[cfg(test)]
mod tests {
    use super::*;

    fn bd(s: &str) -> BigDecimal { BigDecimal::from_str(s).unwrap() }

    #[test]
    fn test_vesting_value() {
        // 10 股 × $36.5 × 31.8 = 11,607 TWD
        let val = calc_vesting_value_twd(&bd("10"), &bd("36.5"), &bd("31.8"));
        assert_eq!(val, bd("11607.0"));
    }

    #[test]
    fn test_taxable_income_no_gain() {
        let val = calc_rsu_taxable_income(&bd("10"), &bd("36.5"), &bd("40.0"), &bd("31.8"));
        assert_eq!(val, BigDecimal::from(0));
    }

    #[test]
    fn test_taxable_income_with_gain() {
        // 10 × (40 - 30) × 32 = 3200
        let val = calc_rsu_taxable_income(&bd("10"), &bd("40"), &bd("30"), &bd("32"));
        assert_eq!(val, bd("3200"));
    }

    #[test]
    fn test_annual_tax_first_bracket() {
        // 500,000 × 5% = 25,000
        let tax = estimate_year_end_tax(&bd("500000"));
        assert_eq!(tax, bd("25000.00"));
    }

    #[test]
    fn test_annual_tax_two_brackets() {
        // 590,000 × 5% + 410,000 × 12% = 29,500 + 49,200 = 78,700
        let tax = estimate_year_end_tax(&bd("1000000"));
        assert_eq!(tax, bd("78700.00"));
    }
}
