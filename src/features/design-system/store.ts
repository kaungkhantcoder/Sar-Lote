import { create } from 'zustand';
import type { ColorMode, ThemeId } from '../../lib/schemas.ts';

export type ToastTone = 'success' | 'gentle' | 'error';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
  actionLabel?: string;
  onAction?: () => void;
}

interface DesignSystemState {
  themeId: ThemeId;
  colorMode: ColorMode;
  dailyGoalMinutes: 15 | 30;
  timezone: string;
  toasts: ToastItem[];
  setTheme: (themeId: ThemeId, colorMode?: ColorMode) => void;
  setColorMode: (colorMode: ColorMode) => void;
  setDailyGoalMinutes: (minutes: 15 | 30) => void;
  setTimezone: (timezone: string) => void;
  hydratePreferences: (prefs: {
    themeId: ThemeId;
    colorMode: ColorMode;
    dailyGoalMinutes: 15 | 30;
    timezone: string;
  }) => void;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const STORAGE_KEY = 'sarlote:theme-prefs:v1';

function readCachedPrefs(): { themeId: ThemeId; colorMode: ColorMode; dailyGoalMinutes: 15 | 30 } {
  if (typeof window === 'undefined') {
    return { themeId: 'matcha', colorMode: 'light', dailyGoalMinutes: 15 };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { themeId: 'matcha', colorMode: 'light', dailyGoalMinutes: 15 };
    const parsed = JSON.parse(raw) as Partial<{
      themeId: ThemeId;
      colorMode: ColorMode;
      dailyGoalMinutes: 15 | 30;
    }>;
    const validTheme: ThemeId =
      parsed.themeId === 'matcha' ||
      parsed.themeId === 'strawberry' ||
      parsed.themeId === 'blueberry' ||
      parsed.themeId === 'midnight'
        ? parsed.themeId
        : 'matcha';
    const validMode: ColorMode = parsed.colorMode === 'dark' ? 'dark' : 'light';
    const validGoal: 15 | 30 = parsed.dailyGoalMinutes === 30 ? 30 : 15;
    return { themeId: validTheme, colorMode: validMode, dailyGoalMinutes: validGoal };
  } catch {
    return { themeId: 'matcha', colorMode: 'light', dailyGoalMinutes: 15 };
  }
}

export function applyDomTheme(themeId: ThemeId, colorMode: ColorMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', themeId);
  if (colorMode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

function cachePrefs(themeId: ThemeId, colorMode: ColorMode, dailyGoalMinutes: 15 | 30): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ themeId, colorMode, dailyGoalMinutes }),
    );
  } catch {
    // Ignore storage quota issues in restricted browsers
  }
}

const initial = readCachedPrefs();
applyDomTheme(initial.themeId, initial.colorMode);

const defaultTimezone =
  typeof Intl !== 'undefined'
    ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    : 'UTC';

export const useDesignSystemStore = create<DesignSystemState>((set, get) => ({
  themeId: initial.themeId,
  colorMode: initial.colorMode,
  dailyGoalMinutes: initial.dailyGoalMinutes,
  timezone: defaultTimezone,
  toasts: [],

  setTheme: (themeId, explicitMode) => {
    const nextMode = explicitMode ?? (themeId === 'midnight' ? 'dark' : get().colorMode);
    applyDomTheme(themeId, nextMode);
    cachePrefs(themeId, nextMode, get().dailyGoalMinutes);
    set({ themeId, colorMode: nextMode });
  },

  setColorMode: (colorMode) => {
    const themeId = get().themeId;
    applyDomTheme(themeId, colorMode);
    cachePrefs(themeId, colorMode, get().dailyGoalMinutes);
    set({ colorMode });
  },

  setDailyGoalMinutes: (dailyGoalMinutes) => {
    cachePrefs(get().themeId, get().colorMode, dailyGoalMinutes);
    set({ dailyGoalMinutes });
  },

  setTimezone: (timezone) => set({ timezone }),

  hydratePreferences: (prefs) => {
    applyDomTheme(prefs.themeId, prefs.colorMode);
    cachePrefs(prefs.themeId, prefs.colorMode, prefs.dailyGoalMinutes);
    set({
      themeId: prefs.themeId,
      colorMode: prefs.colorMode,
      dailyGoalMinutes: prefs.dailyGoalMinutes,
      timezone: prefs.timezone,
    });
  },

  pushToast: (toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({
      toasts: [...state.toasts.slice(-3), { ...toast, id }],
    }));
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        get().dismissToast(id);
      }, 4200);
    }
  },

  dismissToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((item) => item.id !== id),
    }));
  },
}));
