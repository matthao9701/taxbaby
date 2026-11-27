import { describe, expect, it } from 'vitest';
import goldenData from './golden-cases.json';
import { runTaxHarness, verifyConservation } from '../src/cu/harness';
import type { RawBillInput } from '../src/types/tax';

interface GoldenExpectedPass {
  ok: true;
  stage: 'VERIFY_PASSED';
  bracketLevel: number;
  annualIit: number;
  totalVat: number;
  totalExcise: number;
  totalSurtax: number;
  totalIndirectTax: number;
  totalTax: number;
}

interface GoldenExpectedFail {
  ok: false;
  stage: 'FETCH' | 'DECODE' | 'EXECUTE' | 'VERIFY';
  clarificationField?: string;
}

interface GoldenCase {
  id: string;
  name: string;
  input: RawBillInput;
  expected: GoldenExpectedPass | GoldenExpectedFail;
}

describe('TaxBaby 判例门禁回归测试 (15/15)', () => {
  const cases = goldenData.cases as GoldenCase[];

  it('判例总数必须为 15 条', () => {
    expect(cases.length).toBe(15);
  });

  for (const tc of cases) {
    it(`${tc.id}: ${tc.name}`, () => {
      const outcome = runTaxHarness(tc.input);
      const expected = tc.expected;

      if (expected.ok) {
        expect(outcome.ok).toBe(true);
        if (!outcome.ok) return;

        expect(outcome.stage).toBe('VERIFY_PASSED');
        expect(outcome.conservationError).toBe(0);
        expect(outcome.conservationError).toBeLessThan(0.01);

        const r = outcome.result;
        expect(r.iitBreakdown.bracketLevel).toBe(expected.bracketLevel);
        expect(r.iitBreakdown.annualIit).toBe(expected.annualIit);
        expect(r.totalVat).toBe(expected.totalVat);
        expect(r.totalExcise).toBe(expected.totalExcise);
        expect(r.totalSurtax).toBe(expected.totalSurtax);
        expect(r.totalIndirectTax).toBe(expected.totalIndirectTax);
        expect(r.totalTax).toBe(expected.totalTax);
      } else {
        expect(outcome.ok).toBe(false);
        if (outcome.ok) return;

        expect(outcome.stage).toBe(expected.stage);
        if (expected.clarificationField) {
          expect(
            outcome.clarifications?.some(
              (c) => c.field === expected.clarificationField,
            ),
          ).toBe(true);
        }
      }
    });
  }

  it('反证自检：故意篡改分项税额时 Verify 守恒门禁必须拦截', () => {
    const valid = runTaxHarness({ monthlyIncome: 18000, monthlyFuel: 800 });
    expect(valid.ok).toBe(true);
    if (!valid.ok) return;

    const tampered = {
      ...valid.result,
      totalTax: valid.result.totalTax + 0.05,
    };
    const check = verifyConservation(tampered);
    expect(check.valid).toBe(false);
    expect(check.conservationError).toBeGreaterThanOrEqual(0.01);
  });
});
