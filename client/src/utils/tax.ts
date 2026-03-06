export function estimateYearEndTax(annualIncomeTwd: number): number {
    // Taiwan 114 (2025) Progressive Tax Brackets
    const brackets = [
        { limit: 590000, rate: 0.05 },
        { limit: 1330000, rate: 0.12 },
        { limit: 2660000, rate: 0.20 },
        { limit: 4980000, rate: 0.30 },
        { limit: Infinity, rate: 0.40 },
    ];

    let tax = 0;
    let remaining = Math.max(0, annualIncomeTwd);
    let previousLimit = 0;

    for (const bracket of brackets) {
        if (remaining <= 0) break;
        const width = bracket.limit - previousLimit;
        const taxableInThisBracket = Math.min(remaining, width);
        tax += taxableInThisBracket * bracket.rate;
        remaining -= taxableInThisBracket;
        previousLimit = bracket.limit;
    }

    return Math.floor(tax);
}

export function estimateTaxWarning(
    monthlyTaxableIncome: number,
    monthlyWithholdingTax: number
): { expectedAnnualTax: number; annualizedWithholding: number; remainingText: number } {
    // Simple annualization
    const annualizedIncome = monthlyTaxableIncome * 12;

    // Simplified deductions (Personal Exemption ~100k + Standard ~137k + Special Salary ~218k = ~455k)
    // We will use 455,000 as the baseline deduction for a single wage earner.
    const taxableIncome = Math.max(0, annualizedIncome - 455000);

    const expectedAnnualTax = estimateYearEndTax(taxableIncome);
    const annualizedWithholding = monthlyWithholdingTax * 12;

    // Tax warning is the remaining tax to be paid (expected - withheld)
    return {
        expectedAnnualTax,
        annualizedWithholding,
        remainingText: expectedAnnualTax - annualizedWithholding
    };
}
