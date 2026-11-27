import React, { useState } from 'react';
import { KeyRound, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { LicenseState } from '../memory/local-store';

interface CheckoutModalProps {
  open: boolean;
  onClose: () => void;
  onUnlocked: (state: LicenseState) => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({ open, onClose, onUnlocked }) => {
  const [licenseKey, setLicenseKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = licenseKey.trim();
    if (!trimmed) {
      setError('请输入 License Key');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/verify-license', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ licenseKey: trimmed }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = (await res.json()) as {
          ok: boolean;
          mode?: 'dev' | 'creem';
          licenseKey?: string;
          error?: string;
        };
        if (res.ok && data.ok) {
          onUnlocked({
            unlocked: true,
            licenseKey: data.licenseKey || trimmed,
            activatedAt: new Date().toISOString(),
            mode: data.mode || 'creem',
          });
          onClose();
          return;
        }
        setError(data.error || '激活码校验失败');
        return;
      }

      // 纯静态 vite dev/preview 环境下无 Worker 路由时，允许本地测试码验收
      if (trimmed.toUpperCase() === 'TAXBABY-DEV-2026') {
        onUnlocked({
          unlocked: true,
          licenseKey: 'TAXBABY-DEV-2026',
          activatedAt: new Date().toISOString(),
          mode: 'dev',
        });
        onClose();
        return;
      }
      setError('当前处于静态预览模式，仅支持开发测试激活码 TAXBABY-DEV-2026');
    } catch {
      if (trimmed.toUpperCase() === 'TAXBABY-DEV-2026') {
        onUnlocked({
          unlocked: true,
          licenseKey: 'TAXBABY-DEV-2026',
          activatedAt: new Date().toISOString(),
          mode: 'dev',
        });
        onClose();
        return;
      }
      setError('网络请求失败，请检查后重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 bg-slate-900 text-white">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-400" />
            <h2 className="font-semibold text-base">解锁 TaxBaby 完整税负透视</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/10 text-slate-300"
            aria-label="关闭弹窗"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-semibold text-amber-900">一次性买断 · 永久本地保存</span>
              <span className="text-xl font-bold text-amber-700">¥19.9</span>
            </div>
            <ul className="text-xs text-amber-800 space-y-1">
              <li>• 逐笔隐形流转税拆解明细表（VAT / 消费税 / 城建及附加）</li>
              <li>• 各消费品类隐形税负占比可视化排行</li>
              <li>• 合法个税专项附加扣除与消费结构优化建议</li>
            </ul>
            <a
              href="#creem-checkout"
              onClick={(e) => {
                e.preventDefault();
                setLicenseKey('TAXBABY-DEV-2026');
                setError(null);
              }}
              className="mt-2 inline-flex w-full items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition"
            >
              前往 Creem Checkout 购买（点击可填入演示激活码）
            </a>
          </div>

          <form onSubmit={handleVerify} className="space-y-3">
            <label className="block text-xs font-medium text-slate-700">
              已有激活码（License Key）
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={licenseKey}
                onChange={(e) => setLicenseKey(e.target.value)}
                placeholder="例如：TAXBABY-DEV-2026"
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            {error && (
              <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50 transition"
            >
              <ShieldCheck className="w-4 h-4" />
              {loading ? '正在校验激活码...' : '验证并解锁报告'}
            </button>

            <p className="text-[11px] text-slate-500 text-center">
              开发验收测试码：<code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono">TAXBABY-DEV-2026</code>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
};
