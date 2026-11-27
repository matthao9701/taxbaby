import React from 'react';
import { BarChart3, CheckCircle2, Lock, Lightbulb, ShieldCheck, Unlock } from 'lucide-react';
import type { HarnessOutcome, TaxCalculationResult, TaxInputOperand } from '../types/tax';

interface OutputPanelProps {
  outcome: HarnessOutcome;
  unlocked: boolean;
  onOpenCheckout: () => void;
}

function formatCny(n: number): string {
  return n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function buildCoreInsight(result: TaxCalculationResult): string {
  const top = result.rankedCategories[0];
  if (result.annualIncome <= 0) {
    return '当前税前收入为 0，仍可通过日常消费产生隐形流转税。';
  }
  if (result.totalIndirectTax > result.iitBreakdown.annualIit) {
    return `你的年度隐形消费税负（¥${formatCny(result.totalIndirectTax)}）已超过直接缴纳的个人所得税（¥${formatCny(result.iitBreakdown.annualIit)}），其中「${top.label}」贡献了最高隐形税额。`;
  }
  return `你的综合税负占总收入的 ${result.totalTaxPctOfIncome.toFixed(1)}%，隐形流转税主要来自「${top.label}」（年均 ¥${formatCny(top.totalTax)}）。`;
}

function buildOptimizationTips(result: TaxCalculationResult, operand: TaxInputOperand): string[] {
  const tips: string[] = [];
  const fuelAndTobacco = result.categoryBreakdowns
    .filter((c) => c.key === 'fuel' || c.key === 'tobaccoAlcohol')
    .reduce((acc, c) => acc + c.totalTax, 0);

  if (fuelAndTobacco > 0 && result.totalIndirectTax > 0) {
    const share = ((fuelAndTobacco / result.totalIndirectTax) * 100).toFixed(1);
    tips.push(
      `加油与烟酒仅占部分开销，却贡献了你全部隐形税的 ${share}%（含消费税与城建附加）。适度减少高消费税品类可显著降低隐形税率。`,
    );
  }

  if (operand.housingMode === 'none' && operand.annualIncome > 60000) {
    tips.push(
      '你当前未填报房贷利息或住房租金专项附加扣除。若符合条件，每年可合法减少 12,000 ~ 18,000 元应纳税所得额。',
    );
  } else if (operand.housingMode === 'mortgage') {
    tips.push(
      '已按首套房贷利息 1,000 元/月计入专项附加扣除；若夫妻双方均满足条件或有子女教育/赡养老人支出，可进一步在个人所得税 App 补充申报。',
    );
  } else if (operand.housingMode === 'rent') {
    tips.push(
      '已按一二线城市标准 1,500 元/月计入住房租金专项附加扣除，记得保留租房合同备案信息以备税务核验。',
    );
  }

  if (result.iitBreakdown.marginalRate >= 0.2) {
    tips.push(
      `你当前处于个税 ${Math.round(result.iitBreakdown.marginalRate * 100)}% 边际税率档，合规配置个人养老金（最高 12,000 元/年税前扣除）可按边际税率直接节税。`,
    );
  } else {
    tips.push('你当前个税边际税率较低，总税负大头集中在日常消费端的增值税与消费税。');
  }

  return tips;
}

export const OutputPanel: React.FC<OutputPanelProps> = ({ outcome, unlocked, onOpenCheckout }) => {
  if (!outcome.ok) {
    return (
      <section className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 flex flex-col items-center justify-center text-center min-h-[320px] space-y-2">
        <p className="text-sm font-semibold text-slate-800">控制器（{outcome.stage}）已拦截输出</p>
        <p className="text-xs text-slate-500 max-w-sm">{outcome.error}</p>
      </section>
    );
  }

  const { result, operand, conservationError } = outcome;
  const maxCategoryTax = Math.max(...result.rankedCategories.map((c) => c.totalTax), 1);
  const tips = buildOptimizationTips(result, operand);

  return (
    <section className="space-y-5">
      {/* 免费钩子层 */}
      <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white p-6 shadow-lg space-y-4">
        <div className="flex items-center justify-between text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            Verify 守恒校验通过（误差 {conservationError.toFixed(2)}）
          </span>
          <span className="font-mono bg-white/10 px-2 py-0.5 rounded">{result.ruleVersion}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div>
            <p className="text-xs text-slate-300">年度已交隐形流转税总额</p>
            <p className="text-3xl sm:text-4xl font-extrabold tracking-tight text-amber-400 mt-1">
              ¥{formatCny(result.totalIndirectTax)}
            </p>
          </div>
          <div className="sm:text-right flex flex-col sm:items-end justify-center">
            <p className="text-xs text-slate-300">隐形税占税前总收入比例</p>
            <p className="text-2xl sm:text-3xl font-bold text-white mt-1">
              {result.indirectTaxPctOfIncome.toFixed(2)}%
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-xs">
          <div>
            <span className="text-slate-400 block">年度个税</span>
            <span className="font-semibold text-white">¥{formatCny(result.iitBreakdown.annualIit)}</span>
          </div>
          <div>
            <span className="text-slate-400 block">年度总税负</span>
            <span className="font-semibold text-white">¥{formatCny(result.totalTax)}</span>
          </div>
          <div>
            <span className="text-slate-400 block">综合税负率</span>
            <span className="font-semibold text-emerald-300">{result.totalTaxPctOfIncome.toFixed(2)}%</span>
          </div>
        </div>

        <div className="rounded-xl bg-white/10 px-4 py-3 text-xs leading-relaxed text-slate-100">
          <span className="font-semibold text-amber-300 mr-1">核心洞察：</span>
          {buildCoreInsight(result)}
        </div>
      </div>

      {/* 付费解锁层 */}
      <div className="relative rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-slate-700" />
            <h3 className="text-sm font-bold text-slate-900">逐笔隐形税拆解与结构优化报告</h3>
          </div>
          {unlocked ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
              <Unlock className="w-3.5 h-3.5" />
              已解锁
            </span>
          ) : (
            <button
              type="button"
              onClick={onOpenCheckout}
              className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 bg-amber-100 hover:bg-amber-200 px-2.5 py-1 rounded-full transition"
            >
              <Lock className="w-3.5 h-3.5" />
              点击解锁完整报告
            </button>
          )}
        </div>

        <div className={`p-5 space-y-6 transition ${!unlocked ? 'blur-md select-none pointer-events-none' : ''}`}>
          {/* 1. 消费品类税负排行图 */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              各消费品类隐形税负排行
            </h4>
            <div className="space-y-2.5">
              {result.rankedCategories.map((cat) => {
                const widthPct = Math.max(4, Math.round((cat.totalTax / maxCategoryTax) * 100));
                return (
                  <div key={cat.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">{cat.label}</span>
                      <span className="text-slate-600 font-mono">
                        ¥{formatCny(cat.totalTax)}（综合税率 {cat.effectiveTaxRatePct.toFixed(2)}%）
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-slate-900 transition-all"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2. 逐笔拆解明细表 */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              分税种年度明细表（单位：元）
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 font-medium">消费品类</th>
                    <th className="py-2 px-2 font-medium text-right">年支出</th>
                    <th className="py-2 px-2 font-medium text-right">增值税</th>
                    <th className="py-2 px-2 font-medium text-right">消费税</th>
                    <th className="py-2 px-2 font-medium text-right">城建附加</th>
                    <th className="py-2 pl-2 font-medium text-right">合计税额</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.categoryBreakdowns.map((c) => (
                    <tr key={c.key} className="text-slate-700">
                      <td className="py-2 pr-3 font-medium text-slate-900">{c.label}</td>
                      <td className="py-2 px-2 text-right font-mono">{formatCny(c.annualSpend)}</td>
                      <td className="py-2 px-2 text-right font-mono">{formatCny(c.vat)}</td>
                      <td className="py-2 px-2 text-right font-mono">{formatCny(c.excise)}</td>
                      <td className="py-2 px-2 text-right font-mono">{formatCny(c.surtax)}</td>
                      <td className="py-2 pl-2 text-right font-semibold font-mono text-slate-900">
                        {formatCny(c.totalTax)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 3. 合法消费结构优化建议 */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <Lightbulb className="w-4 h-4 text-amber-500" />
              <span>合法消费与税负结构优化建议</span>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-700">
              {tips.map((tip, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {!unlocked && (
          <div className="absolute inset-0 top-[53px] flex flex-col items-center justify-center bg-white/45 backdrop-blur-[2px] p-6 text-center">
            <div className="max-w-xs space-y-3 bg-white/95 p-5 rounded-2xl shadow-lg border border-slate-200">
              <Lock className="w-7 h-7 text-slate-900 mx-auto" />
              <h4 className="text-sm font-bold text-slate-900">查看完整隐形税拆解与节税建议</h4>
              <p className="text-xs text-slate-600">
                包含 6 大消费品类 VAT/消费税/城建附加明细表、税负占比排行图与合法减税建议。
              </p>
              <button
                type="button"
                onClick={onOpenCheckout}
                className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition"
              >
                立即解锁（支持激活码 TAXBABY-DEV-2026）
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
