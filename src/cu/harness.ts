import cn2026Rule from '../memory/rules/cn-2026.json';
import { calculateTax, round2 } from '../alu/tax-engine';
import type {
  ClarificationQuestion,
  HarnessOutcome,
  HousingMode,
  RawBillInput,
  TaxCalculationResult,
  TaxInputOperand,
  TaxRuleFirmware,
} from '../types/tax';

const RULE_REGISTRY: Record<string, TaxRuleFirmware> = {
  'cn-2026': cn2026Rule as TaxRuleFirmware,
};

export function fetchFirmware(regionId = 'cn-2026'): TaxRuleFirmware | null {
  return RULE_REGISTRY[regionId] ?? null;
}

function isValidNonNegative(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0;
}

export function decodeInput(
  raw: RawBillInput,
  firmware: TaxRuleFirmware,
): { ok: true; operand: TaxInputOperand } | { ok: false; clarifications: ClarificationQuestion[] } {
  const clarifications: ClarificationQuestion[] = [];

  if (raw.monthlyIncome === undefined || raw.monthlyIncome === null || !isValidNonNegative(raw.monthlyIncome)) {
    clarifications.push({
      field: 'monthlyIncome',
      message: '请提供有效的税前月收入金额（非负数字）。',
    });
  }

  const ssRate = raw.socialSecurityRate ?? 0;
  if (typeof ssRate !== 'number' || !Number.isFinite(ssRate) || ssRate < 0 || ssRate > 0.35) {
    clarifications.push({
      field: 'socialSecurityRate',
      message: '五险一金个人扣缴比例应在 0% 到 35% 之间。',
    });
  }

  if (raw.hasMortgageDeduction && raw.hasRentDeduction) {
    clarifications.push({
      field: 'housingDeductionConflict',
      message: '同一纳税年度内，住房贷款利息与住房租金专项附加扣除不可同时享受，请二选一。',
    });
  }

  const numericFields: Array<[keyof RawBillInput, string]> = [
    ['housingMonthlyCost', '月度房租/房贷支出'],
    ['monthlyFuel', '月度加油支出'],
    ['monthlyTobaccoAlcohol', '月度烟酒支出'],
    ['monthlyDigital', '月度数码电子支出'],
    ['monthlyEcommerce', '月度日常网购支出'],
    ['monthlyDining', '月度餐饮外卖支出'],
  ];

  for (const [key, label] of numericFields) {
    const val = raw[key];
    if (val !== undefined && !isValidNonNegative(val)) {
      clarifications.push({
        field: key,
        message: `${label}必须为非负数字。`,
      });
    }
  }

  if (clarifications.length > 0) {
    return { ok: false, clarifications };
  }

  const monthlyIncome = raw.monthlyIncome as number;
  const annualIncome = round2(monthlyIncome * 12);
  const annualSocialSecurity = round2(annualIncome * ssRate);

  const housingMode: HousingMode = raw.housingMode ?? (raw.hasMortgageDeduction ? 'mortgage' : raw.hasRentDeduction ? 'rent' : 'none');
  const applyMortgage = raw.hasMortgageDeduction ?? housingMode === 'mortgage';
  const applyRent = raw.hasRentDeduction ?? housingMode === 'rent';

  let annualSpecialAdditionalDeduction = 0;
  if (applyMortgage && !applyRent) {
    annualSpecialAdditionalDeduction = firmware.iit.specialAdditionalDeductions.mortgageInterestMonthly * 12;
  } else if (applyRent && !applyMortgage) {
    annualSpecialAdditionalDeduction = firmware.iit.specialAdditionalDeductions.rentMonthlyTier1 * 12;
  }

  const operand: TaxInputOperand = {
    regionId: raw.regionId ?? 'cn-2026',
    annualIncome,
    annualSocialSecurity,
    housingMode,
    annualHousingCost: round2((raw.housingMonthlyCost ?? 0) * 12),
    annualSpecialAdditionalDeduction,
    annualConsumption: {
      fuel: round2((raw.monthlyFuel ?? 0) * 12),
      tobaccoAlcohol: round2((raw.monthlyTobaccoAlcohol ?? 0) * 12),
      digital: round2((raw.monthlyDigital ?? 0) * 12),
      ecommerce: round2((raw.monthlyEcommerce ?? 0) * 12),
      dining: round2((raw.monthlyDining ?? 0) * 12),
      housing: round2((raw.housingMonthlyCost ?? 0) * 12),
    },
  };

  return { ok: true, operand };
}

export function verifyConservation(result: TaxCalculationResult): {
  valid: boolean;
  conservationError: number;
  reason?: string;
} {
  const taxSum = round2(
    result.iitBreakdown.annualIit +
      result.totalVat +
      result.totalExcise +
      result.totalSurtax,
  );
  const categoryIndirectSum = round2(
    result.categoryBreakdowns.reduce((acc, c) => acc + c.totalTax, 0),
  );
  const categoryTaxPartsSum = round2(
    result.categoryBreakdowns.reduce((acc, c) => acc + c.vat + c.excise + c.surtax, 0),
  );

  const errTotal = Math.abs(taxSum - result.totalTax);
  const errCategoryIndirect = Math.abs(categoryIndirectSum - result.totalIndirectTax);
  const errCategoryParts = Math.abs(categoryTaxPartsSum - result.totalIndirectTax);
  const maxErr = Math.max(errTotal, errCategoryIndirect, errCategoryParts);

  if (maxErr >= 0.01) {
    return {
      valid: false,
      conservationError: maxErr,
      reason: `税额守恒校验失败：最大误差 ${maxErr.toFixed(4)} >= 0.01`,
    };
  }

  if (
    result.iitBreakdown.annualIit < 0 ||
    result.totalVat < 0 ||
    result.totalExcise < 0 ||
    result.totalSurtax < 0 ||
    result.totalTax < 0
  ) {
    return {
      valid: false,
      conservationError: maxErr,
      reason: '税额不可为负数',
    };
  }

  return { valid: true, conservationError: maxErr };
}

export function runTaxHarness(raw: RawBillInput): HarnessOutcome {
  // 1. FETCH
  const regionId = raw.regionId ?? 'cn-2026';
  const firmware = fetchFirmware(regionId);
  if (!firmware) {
    return {
      ok: false,
      stage: 'FETCH',
      error: `未找到地区规则固件: ${regionId}`,
    };
  }

  // 2. DECODE
  const decoded = decodeInput(raw, firmware);
  if (!decoded.ok) {
    return {
      ok: false,
      stage: 'DECODE',
      error: '输入校验未通过，需要补充或修正字段',
      clarifications: decoded.clarifications,
    };
  }

  // 3. EXECUTE
  let result: TaxCalculationResult;
  try {
    result = calculateTax(decoded.operand, firmware);
  } catch (err) {
    return {
      ok: false,
      stage: 'EXECUTE',
      error: err instanceof Error ? err.message : 'ALU 执行异常',
    };
  }

  // 4. VERIFY
  const check = verifyConservation(result);
  if (!check.valid) {
    return {
      ok: false,
      stage: 'VERIFY',
      error: check.reason ?? '守恒校验失败',
    };
  }

  return {
    ok: true,
    stage: 'VERIFY_PASSED',
    operand: decoded.operand,
    result,
    conservationError: check.conservationError,
  };
}
