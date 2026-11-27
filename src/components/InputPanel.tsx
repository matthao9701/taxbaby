import React, { useState } from 'react';
import { AlertCircle, MessageSquareText, SlidersHorizontal, Sparkles } from 'lucide-react';
import type { ClarificationQuestion, HousingMode, RawBillInput } from '../types/tax';

interface InputPanelProps {
  draft: RawBillInput;
  onChange: (next: RawBillInput) => void;
  clarifications?: ClarificationQuestion[];
}

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  hint?: string;
  onChange: (val: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  min,
  max,
  step,
  unit = '元/月',
  hint,
  onChange,
}) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between text-sm">
      <div>
        <span className="font-medium text-slate-800">{label}</span>
        {hint && <span className="ml-1.5 text-xs text-slate-400">{hint}</span>}
      </div>
      <div className="flex items-center gap-1">
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => {
            const parsed = Number(e.target.value);
            onChange(Number.isFinite(parsed) && parsed >= 0 ? parsed : 0);
          }}
          className="w-24 text-right rounded-md border border-slate-200 px-2 py-1 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
        />
        <span className="text-xs text-slate-500 w-10">{unit}</span>
      </div>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={Math.min(max, Math.max(min, value))}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-slate-900 cursor-pointer"
    />
  </div>
);

const PRESETS: Array<{ name: string; data: Partial<RawBillInput> }> = [
  {
    name: '一线租房白领',
    data: {
      monthlyIncome: 16000,
      socialSecurityRate: 0.105,
      housingMode: 'rent',
      housingMonthlyCost: 4200,
      hasMortgageDeduction: false,
      hasRentDeduction: true,
      monthlyFuel: 0,
      monthlyTobaccoAlcohol: 200,
      monthlyDigital: 400,
      monthlyEcommerce: 1800,
      monthlyDining: 2200,
    },
  },
  {
    name: '有房贷通勤车主',
    data: {
      monthlyIncome: 25000,
      socialSecurityRate: 0.105,
      housingMode: 'mortgage',
      housingMonthlyCost: 7500,
      hasMortgageDeduction: true,
      hasRentDeduction: false,
      monthlyFuel: 1500,
      monthlyTobaccoAlcohol: 600,
      monthlyDigital: 600,
      monthlyEcommerce: 2500,
      monthlyDining: 2000,
    },
  },
  {
    name: '高收入数码党',
    data: {
      monthlyIncome: 45000,
      socialSecurityRate: 0.105,
      housingMode: 'mortgage',
      housingMonthlyCost: 12000,
      hasMortgageDeduction: true,
      hasRentDeduction: false,
      monthlyFuel: 1200,
      monthlyTobaccoAlcohol: 1000,
      monthlyDigital: 3000,
      monthlyEcommerce: 4000,
      monthlyDining: 3500,
    },
  },
];

export const InputPanel: React.FC<InputPanelProps> = ({ draft, onChange, clarifications }) => {
  const [mode, setMode] = useState<'slider' | 'nlp'>('slider');
  const [nlpText, setNlpText] = useState(
    '我税前月薪22000，五险一金扣10.5%，每月还房贷6500，开车加油大概1200，烟酒500，网购2000，外卖聚餐1800，数码400。',
  );
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parseSuccess, setParseSuccess] = useState(false);

  const handleHousingMode = (nextMode: HousingMode) => {
    onChange({
      ...draft,
      housingMode: nextMode,
      hasMortgageDeduction: nextMode === 'mortgage',
      hasRentDeduction: nextMode === 'rent',
      housingMonthlyCost: nextMode === 'none' ? 0 : draft.housingMonthlyCost || 4000,
    });
  };

  const handleParseBill = async () => {
    if (!nlpText.trim()) return;
    setParsing(true);
    setParseError(null);
    setParseSuccess(false);

    try {
      const res = await fetch('/api/parse-bill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: nlpText }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setParseError('当前未连接到 Cloudflare Worker（/api/parse-bill），请部署后使用或直接切换至“快捷滑块模式”。');
        return;
      }

      const json = (await res.json()) as { ok: boolean; data?: RawBillInput; error?: string };
      if (!res.ok || !json.ok || !json.data) {
        setParseError(json.error || '语义解析失败，请稍后重试');
        return;
      }

      onChange({ ...draft, ...json.data });
      setParseSuccess(true);
      setMode('slider');
    } catch {
      setParseError('无法连接解析服务，请改用“快捷滑块模式”（零 API 成本即时测算）。');
    } finally {
      setParsing(false);
    }
  };

  return (
    <section className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">输入设备 · 收支账单</h2>
          <p className="text-xs text-slate-500">所有算术运算均在本地确定性 ALU 执行，不经过大模型</p>
        </div>
        <div className="inline-flex rounded-xl bg-slate-100 p-1 self-start">
          <button
            type="button"
            onClick={() => setMode('slider')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              mode === 'slider' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            快捷滑块
          </button>
          <button
            type="button"
            onClick={() => setMode('nlp')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              mode === 'nlp' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MessageSquareText className="w-3.5 h-3.5" />
            一句话解析
          </button>
        </div>
      </div>

      {clarifications && clarifications.length > 0 && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>控制器（CU）拦截：需要补充或修正以下字段</span>
          </div>
          <ul className="text-xs text-amber-800 space-y-1 pl-5 list-disc">
            {clarifications.map((c) => (
              <li key={c.field}>{c.message}</li>
            ))}
          </ul>
        </div>
      )}

      {parseSuccess && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800">
          已完成自然语言语义提取并映射至下方表单，本地 ALU 已自动重算。
        </div>
      )}

      {mode === 'nlp' ? (
        <div className="space-y-3">
          <label className="block text-xs font-medium text-slate-700">
            粘贴或口述你的月度收入与常见消费习惯：
          </label>
          <textarea
            rows={4}
            value={nlpText}
            onChange={(e) => setNlpText(e.target.value)}
            placeholder="例如：月薪18000，五险一金10.5%，租房每月3500，加油800，烟酒300，网购2000，外卖1500..."
            className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          {parseError && (
            <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {parseError}
            </p>
          )}
          <button
            type="button"
            onClick={handleParseBill}
            disabled={parsing}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition"
          >
            <Sparkles className="w-4 h-4 text-amber-400" />
            {parsing ? '正在提取结构化字段...' : '提取账单字段并送入控制器'}
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => onChange({ ...draft, ...p.data })}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 transition"
              >
                {p.name}
              </button>
            ))}
          </div>

          <div className="space-y-4 pt-1">
            <SliderRow
              label="税前月收入"
              value={draft.monthlyIncome ?? 0}
              min={0}
              max={100000}
              step={500}
              onChange={(val) => onChange({ ...draft, monthlyIncome: val })}
            />

            <SliderRow
              label="五险一金个人扣缴比例"
              value={Number(((draft.socialSecurityRate ?? 0) * 100).toFixed(1))}
              min={0}
              max={35}
              step={0.5}
              unit="%"
              onChange={(val) => onChange({ ...draft, socialSecurityRate: Number((val / 100).toFixed(4)) })}
            />

            <div className="space-y-2">
              <span className="block text-sm font-medium text-slate-800">住房情况（专项附加扣除二选一）</span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['none', '无房贷/房租'],
                    ['mortgage', '首套房贷'],
                    ['rent', '租房（一二线）'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleHousingMode(key)}
                    className={`rounded-xl border px-2 py-2 text-xs font-medium transition ${
                      (draft.housingMode ?? 'none') === key
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {draft.housingMode && draft.housingMode !== 'none' && (
              <SliderRow
                label={draft.housingMode === 'mortgage' ? '月度房贷支出' : '月度房租支出'}
                value={draft.housingMonthlyCost ?? 0}
                min={0}
                max={30000}
                step={200}
                onChange={(val) => onChange({ ...draft, housingMonthlyCost: val })}
              />
            )}
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              月度高频消费（估算隐形流转税）
            </p>
            <SliderRow
              label="汽车加油"
              hint="含约19%成品油消费税+13%VAT"
              value={draft.monthlyFuel ?? 0}
              min={0}
              max={5000}
              step={100}
              onChange={(val) => onChange({ ...draft, monthlyFuel: val })}
            />
            <SliderRow
              label="烟酒消费"
              hint="含约25%消费税+13%VAT"
              value={draft.monthlyTobaccoAlcohol ?? 0}
              min={0}
              max={5000}
              step={100}
              onChange={(val) => onChange({ ...draft, monthlyTobaccoAlcohol: val })}
            />
            <SliderRow
              label="数码电子"
              hint="13% VAT"
              value={draft.monthlyDigital ?? 0}
              min={0}
              max={10000}
              step={100}
              onChange={(val) => onChange({ ...draft, monthlyDigital: val })}
            />
            <SliderRow
              label="日常网购"
              hint="13% VAT"
              value={draft.monthlyEcommerce ?? 0}
              min={0}
              max={15000}
              step={100}
              onChange={(val) => onChange({ ...draft, monthlyEcommerce: val })}
            />
            <SliderRow
              label="餐饮外卖"
              hint="6% VAT"
              value={draft.monthlyDining ?? 0}
              min={0}
              max={10000}
              step={100}
              onChange={(val) => onChange({ ...draft, monthlyDining: val })}
            />
          </div>
        </div>
      )}
    </section>
  );
};
