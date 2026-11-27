export type HousingMode = 'none' | 'mortgage' | 'rent';

export type ConsumptionCategoryKey =
  | 'fuel'
  | 'tobaccoAlcohol'
  | 'digital'
  | 'ecommerce'
  | 'dining'
  | 'housing';

export interface RawBillInput {
  regionId?: string;
  monthlyIncome?: number;
  socialSecurityRate?: number; // 0 ~ 0.35, e.g. 0.105 or 0.22
  housingMode?: HousingMode;
  housingMonthlyCost?: number;
  hasMortgageDeduction?: boolean;
  hasRentDeduction?: boolean;
  monthlyFuel?: number;
  monthlyTobaccoAlcohol?: number;
  monthlyDigital?: number;
  monthlyEcommerce?: number;
  monthlyDining?: number;
}

export interface TaxInputOperand {
  regionId: string;
  annualIncome: number;
  annualSocialSecurity: number;
  housingMode: HousingMode;
  annualHousingCost: number;
  annualSpecialAdditionalDeduction: number;
  annualConsumption: Record<ConsumptionCategoryKey, number>;
}

export interface IitBracket {
  level: number;
  upTo: number | null;
  rate: number;
  quickDeduction: number;
}

export interface ConsumptionRule {
  label: string;
  vatRate: number;
  exciseRateOnPrice: number;
  exciseBasis: string;
}

export interface TaxRuleFirmware {
  version: string;
  region: string;
  currency: string;
  title: string;
  sources: Array<{ name: string; url: string }>;
  iit: {
    annualBasicDeduction: number;
    specialAdditionalDeductions: {
      mortgageInterestMonthly: number;
      rentMonthlyTier1: number;
    };
    brackets: IitBracket[];
  };
  surtax: {
    urbanMaintenanceRate: number;
    educationSurchargeRate: number;
    localEducationSurchargeRate: number;
    combinedRateOnIndirectTax: number;
    note: string;
  };
  consumptionCategories: Record<ConsumptionCategoryKey, ConsumptionRule>;
}

export interface CategoryTaxBreakdown {
  key: ConsumptionCategoryKey;
  label: string;
  annualSpend: number;
  vat: number;
  excise: number;
  surtax: number;
  totalTax: number;
  effectiveTaxRatePct: number;
}

export interface IitBreakdown {
  annualGrossIncome: number;
  annualBasicDeduction: number;
  annualSocialSecurity: number;
  annualSpecialAdditionalDeduction: number;
  taxableIncome: number;
  bracketLevel: number;
  marginalRate: number;
  quickDeduction: number;
  annualIit: number;
}

export interface TaxCalculationResult {
  ruleVersion: string;
  annualIncome: number;
  annualConsumptionTotal: number;
  iitBreakdown: IitBreakdown;
  totalVat: number;
  totalExcise: number;
  totalSurtax: number;
  totalIndirectTax: number;
  totalTax: number;
  indirectTaxPctOfIncome: number;
  totalTaxPctOfIncome: number;
  categoryBreakdowns: CategoryTaxBreakdown[];
  rankedCategories: CategoryTaxBreakdown[];
}

export interface ClarificationQuestion {
  field: keyof RawBillInput | 'housingDeductionConflict';
  message: string;
}

export type HarnessOutcome =
  | {
      ok: true;
      stage: 'VERIFY_PASSED';
      operand: TaxInputOperand;
      result: TaxCalculationResult;
      conservationError: number;
    }
  | {
      ok: false;
      stage: 'FETCH' | 'DECODE' | 'EXECUTE' | 'VERIFY';
      error: string;
      clarifications?: ClarificationQuestion[];
    };
