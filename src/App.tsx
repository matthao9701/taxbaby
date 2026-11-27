import { useEffect, useMemo, useState } from 'react';
import { Calculator, History, KeyRound, Save } from 'lucide-react';
import { runTaxHarness } from './cu/harness';
import {
  appendHistory,
  clearLicense,
  loadDraft,
  loadHistory,
  loadLicense,
  saveDraft,
  saveLicense,
  type HistoryEntry,
  type LicenseState,
} from './memory/local-store';
import type { RawBillInput } from './types/tax';
import { InputPanel } from './components/InputPanel';
import { OutputPanel } from './components/OutputPanel';
import { CheckoutModal } from './components/CheckoutModal';

export function App() {
  const [draft, setDraft] = useState<RawBillInput>(() => loadDraft());
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [license, setLicense] = useState<LicenseState>(() => loadLicense());
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  useEffect(() => {
    saveDraft(draft);
  }, [draft]);

  const outcome = useMemo(() => runTaxHarness(draft), [draft]);

  const handleSaveSnapshot = () => {
    if (!outcome.ok) return;
    const entry: HistoryEntry = {
      id: `${Date.now()}`,
      createdAt: new Date().toLocaleString('zh-CN'),
      monthlyIncome: draft.monthlyIncome ?? 0,
      totalTax: outcome.result.totalTax,
      totalIndirectTax: outcome.result.totalIndirectTax,
      indirectTaxPctOfIncome: outcome.result.indirectTaxPctOfIncome,
      ruleVersion: outcome.result.ruleVersion,
    };
    setHistory(appendHistory(entry));
    setHistoryOpen(true);
  };

  const handleUnlocked = (nextState: LicenseState) => {
    saveLicense(nextState);
    setLicense(nextState);
  };

  const handleRevokeLicense = () => {
    clearLicense();
    setLicense({ unlocked: false });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center">
              <Calculator className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-slate-900">TaxBaby</h1>
                <span className="hidden sm:inline-block text-[10px] font-mono bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                  FETCH → DECODE → EXECUTE → VERIFY
                </span>
              </div>
              <p className="text-[11px] text-slate-500">个人显性与隐形税负计算汇总</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {outcome.ok && (
              <button
                type="button"
                onClick={handleSaveSnapshot}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">存为历史</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setHistoryOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <History className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">记录 ({history.length})</span>
            </button>

            {license.unlocked ? (
              <button
                type="button"
                onClick={handleRevokeLicense}
                title="点击重置本地激活状态"
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-xs font-medium text-emerald-700"
              >
                <KeyRound className="w-3.5 h-3.5" />
                已激活
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCheckoutOpen(true)}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
              >
                <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                解锁明细
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 space-y-6">
        {historyOpen && (
          <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                本地测算历史（Local Storage）
              </h3>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="text-xs text-slate-500 hover:text-slate-900"
              >
                收起
              </button>
            </div>
            {history.length === 0 ? (
              <p className="text-xs text-slate-500">暂无保存记录，点击右上角“存为历史”即可留存当前测算。</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {history.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs flex items-center justify-between"
                  >
                    <div>
                      <p className="font-semibold text-slate-800">
                        月入 ¥{h.monthlyIncome.toLocaleString()} · 隐形税 ¥{h.totalIndirectTax.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {h.createdAt} · {h.ruleVersion}
                      </p>
                    </div>
                    <span className="font-mono font-semibold text-amber-700">
                      {h.indirectTaxPctOfIncome.toFixed(1)}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5">
            <InputPanel
              draft={draft}
              onChange={setDraft}
              clarifications={!outcome.ok ? outcome.clarifications : undefined}
            />
          </div>
          <div className="lg:col-span-7">
            <OutputPanel
              outcome={outcome}
              unlocked={license.unlocked}
              onOpenCheckout={() => setCheckoutOpen(true)}
            />
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 px-4 text-center text-xs text-slate-500">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>本工具基于公开税务信息进行估算，不构成正式税务申报或法律建议</p>
          <p className="font-mono text-[11px] text-slate-400">
            规则库版本：{outcome.ok ? outcome.result.ruleVersion : 'cn-2026.1.0'} · 零后端数据库 · 本地存储
          </p>
        </div>
      </footer>

      <CheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        onUnlocked={handleUnlocked}
      />
    </div>
  );
}

export default App;
