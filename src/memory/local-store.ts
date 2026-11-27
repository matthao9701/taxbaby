import type { RawBillInput } from '../types/tax';

const DRAFT_KEY = 'taxbaby:draft:v1';
const HISTORY_KEY = 'taxbaby:history:v1';
const LICENSE_KEY = 'taxbaby:license:v1';

export interface HistoryEntry {
  id: string;
  createdAt: string;
  monthlyIncome: number;
  totalTax: number;
  totalIndirectTax: number;
  indirectTaxPctOfIncome: number;
  ruleVersion: string;
}

export interface LicenseState {
  unlocked: boolean;
  licenseKey?: string;
  activatedAt?: string;
  mode?: 'dev' | 'creem';
}

export const DEFAULT_DRAFT: RawBillInput = {
  regionId: 'cn-2026',
  monthlyIncome: 18000,
  socialSecurityRate: 0.105,
  housingMode: 'mortgage',
  housingMonthlyCost: 5000,
  hasMortgageDeduction: true,
  hasRentDeduction: false,
  monthlyFuel: 800,
  monthlyTobaccoAlcohol: 300,
  monthlyDigital: 500,
  monthlyEcommerce: 2000,
  monthlyDining: 1800,
};

function safeGetStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage access errors in restricted contexts.
  }
  return null;
}

export function loadDraft(): RawBillInput {
  const storage = safeGetStorage();
  if (!storage) return { ...DEFAULT_DRAFT };
  try {
    const raw = storage.getItem(DRAFT_KEY);
    if (!raw) return { ...DEFAULT_DRAFT };
    const parsed = JSON.parse(raw) as Partial<RawBillInput>;
    return { ...DEFAULT_DRAFT, ...parsed };
  } catch {
    return { ...DEFAULT_DRAFT };
  }
}

export function saveDraft(draft: RawBillInput): void {
  const storage = safeGetStorage();
  if (!storage) return;
  try {
    storage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore quota errors.
  }
}

export function loadHistory(): HistoryEntry[] {
  const storage = safeGetStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function appendHistory(entry: HistoryEntry): HistoryEntry[] {
  const current = loadHistory();
  const next = [entry, ...current].slice(0, 10);
  const storage = safeGetStorage();
  if (storage) {
    try {
      storage.setItem(HISTORY_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors.
    }
  }
  return next;
}

export function loadLicense(): LicenseState {
  const storage = safeGetStorage();
  if (!storage) return { unlocked: false };
  try {
    const raw = storage.getItem(LICENSE_KEY);
    if (!raw) return { unlocked: false };
    const parsed = JSON.parse(raw) as Partial<LicenseState>;
    return {
      unlocked: Boolean(parsed.unlocked),
      licenseKey: parsed.licenseKey,
      activatedAt: parsed.activatedAt,
      mode: parsed.mode,
    };
  } catch {
    return { unlocked: false };
  }
}

export function saveLicense(state: LicenseState): void {
  const storage = safeGetStorage();
  if (!storage) return;
  try {
    storage.setItem(LICENSE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors.
  }
}

export function clearLicense(): void {
  const storage = safeGetStorage();
  if (!storage) return;
  try {
    storage.removeItem(LICENSE_KEY);
  } catch {
    // Ignore.
  }
}
