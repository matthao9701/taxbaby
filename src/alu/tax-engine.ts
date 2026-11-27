import type {
  CategoryTaxBreakdown,
  ConsumptionCategoryKey,
  IitBreakdown,
  TaxCalculationResult,
  TaxInputOperand,
  TaxRuleFirmware,
} from '../types/tax';

const CATEGORY_ORDER: ConsumptionCategoryKey[] = [
  'fuel',
  'tobaccoAlcohol',
  'digital',
  'ecommerce',
  'dining',
  'housing',
];

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateIit(
  annualGrossIncome: number,
  annualSocialSecurity: number,
  annualSpecialAdditionalDeduction: number,
  firmware: TaxRuleFirmware,
): IitBreakdown {
  const basic = firmware.iit.annualBasicDeduction;
  const rawTaxable =
    annualGrossIncome - basic - annualSocialSecurity - annualSpecialAdditionalDeduction;
  const taxableIncome = round2(Math.max(0, rawTaxable));

  if (taxableIncome <= 0) {
    return {
      annualGrossIncome: round2(annualGrossIncome),
      annualBasicDeduction: basic,
      annualSocialSecurity: round2(annualSocialSecurity),
      annualSpecialAdditionalDeduction: round2(annualSpecialAdditionalDeduction),
      taxableIncome: 0,
      bracketLevel: 0,
      marginalRate: 0,
      quickDeduction: 0,
      annualIit: 0,
    };
  }

  const brackets = firmware.iit.brackets;
  let matched = brackets[brackets.length - 1];
  for (const b of brackets) {
    if (b.upTo === null || taxableIncome <= b.upTo) {
      matched = b;
      break;
    }
  }

  const annualIit = round2(
    Math.max(0, taxableIncome * matched.rate - matched.quickDeduction),
  );

  return {
    annualGrossIncome: round2(annualGrossIncome),
    annualBasicDeduction: basic,
    annualSocialSecurity: round2(annualSocialSecurity),
    annualSpecialAdditionalDeduction: round2(annualSpecialAdditionalDeduction),
    taxableIncome,
    bracketLevel: matched.level,
    marginalRate: matched.rate,
    quickDeduction: matched.quickDeduction,
    annualIit,
  };
}

export function calculateCategoryTax(
  key: ConsumptionCategoryKey,
  annualSpend: number,
  firmware: TaxRuleFirmware,
): CategoryTaxBreakdown {
  const rule = firmware.consumptionCategories[key];
  const spend = round2(Math.max(0, annualSpend));

  if (spend <= 0) {
    return {
      key,
      label: rule.label,
      annualSpend: 0,
      vat: 0,
      excise: 0,
      surtax: 0,
      totalTax: 0,
      effectiveTaxRatePct: 0,
    };
  }

  const vat = round2(
    rule.vatRate > 0 ? (spend / (1 + rule.vatRate)) * rule.vatRate : 0,
  );
  const excise = round2(
    rule.exciseRateOnPrice > 0 ? spend * rule.exciseRateOnPrice : 0,
  );
  const surtax = round2(
    (vat + excise) * firmware.surtax.combinedRateOnIndirectTax,
  );
  const totalTax = round2(vat + excise + surtax);
  const effectiveTaxRatePct = round2((totalTax / spend) * 100);

  return {
    key,
    label: rule.label,
    annualSpend: spend,
    vat,
    excise,
    surtax,
    totalTax,
    effectiveTaxRatePct,
  };
}

export function calculateTax(
  operand: TaxInputOperand,
  firmware: TaxRuleFirmware,
): TaxCalculationResult {
  const iitBreakdown = calculateIit(
    operand.annualIncome,
    operand.annualSocialSecurity,
    operand.annualSpecialAdditionalDeduction,
    firmware,
  );

  const categoryBreakdowns = CATEGORY_ORDER.map((key) =>
    calculateCategoryTax(key, operand.annualConsumption[key] ?? 0, firmware),
  );

  const totalVat = round2(
    categoryBreakdowns.reduce((acc, item) => acc + item.vat, 0),
  );
  const totalExcise = round2(
    categoryBreakdowns.reduce((acc, item) => acc + item.excise, 0),
  );
  const totalSurtax = round2(
    categoryBreakdowns.reduce((acc, item) => acc + item.surtax, 0),
  );
  const totalIndirectTax = round2(totalVat + totalExcise + totalSurtax);
  const totalTax = round2(iitBreakdown.annualIit + totalIndirectTax);

  const annualConsumptionTotal = round2(
    categoryBreakdowns.reduce((acc, item) => acc + item.annualSpend, 0),
  );

  const indirectTaxPctOfIncome =
    operand.annualIncome > 0
      ? round2((totalIndirectTax / operand.annualIncome) * 100)
      : 0;
  const totalTaxPctOfIncome =
    operand.annualIncome > 0
      ? round2((totalTax / operand.annualIncome) * 100)
      : 0;

  const rankedCategories = [...categoryBreakdowns].sort(
    (a, b) => b.totalTax - a.totalTax,
  );

  return {
    ruleVersion: firmware.version,
    annualIncome: round2(operand.annualIncome),
    annualConsumptionTotal,
    iitBreakdown,
    totalVat,
    totalExcise,
    totalSurtax,
    totalIndirectTax,
    totalTax,
    indirectTaxPctOfIncome,
    totalTaxPctOfIncome,
    categoryBreakdowns,
    rankedCategories,
  };
}
