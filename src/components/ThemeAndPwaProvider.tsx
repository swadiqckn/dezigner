'use client';

import { useEffect, useState } from 'react';
import { useEditorStore } from '@/store/useEditorStore';

export type ThemeMode = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'dezigner-theme';
const THEME_CHANGE_EVENT = 'dezigner-theme-change';

function resolveIsDark(mode: ThemeMode): boolean {
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function applyThemeMode(mode: ThemeMode) {
  if (typeof document === 'undefined') return;
  const isDark = resolveIsDark(mode);
  const root = document.documentElement;
  root.classList.toggle('dark', isDark);
  root.dataset.theme = isDark ? 'dark' : 'light';
  root.style.colorScheme = isDark ? 'dark' : 'light';
}

export function getStoredThemeMode(): ThemeMode {
  if (typeof window === 'undefined') return 'system';
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  return 'system';
}

export function setStoredThemeMode(mode: ThemeMode) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, mode);
  applyThemeMode(mode);
  window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: mode }));
}

export function useThemeMode() {
  const [mode, setMode] = useState<ThemeMode>('system');

  useEffect(() => {
    setMode(getStoredThemeMode());
    const handleCustom = (e: Event) => {
      const next = (e as CustomEvent<ThemeMode>).detail;
      if (next) setMode(next);
    };
    window.addEventListener(THEME_CHANGE_EVENT, handleCustom);
    return () => window.removeEventListener(THEME_CHANGE_EVENT, handleCustom);
  }, []);

  const cycleMode = () => {
    const order: ThemeMode[] = ['system', 'light', 'dark'];
    const next = order[(order.indexOf(mode) + 1) % order.length];
    setStoredThemeMode(next);
    setMode(next);
  };

  return { mode, setMode: setStoredThemeMode, cycleMode };
}

export default function ThemeAndPwaProvider() {
  useEffect(() => {
    const sync = () => applyThemeMode(getStoredThemeMode());
    sync();

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemChange = () => {
      if (getStoredThemeMode() === 'system') {
        applyThemeMode('system');
      }
    };
    mq.addEventListener?.('change', handleSystemChange);
    window.addEventListener(THEME_CHANGE_EVENT, sync);

    if ('serviceWorker' in navigator) {
      if (process.env.NODE_ENV === 'production') {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
      } else {
        // In development a cached worker serves stale code: remove it.
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => regs.forEach((r) => r.unregister()))
          .catch(() => {});
      }
    }

    if ('launchQueue' in window && typeof (window as any).launchQueue?.setConsumer === 'function') {
      (window as any).launchQueue.setConsumer(async (launchParams: { files?: any[] }) => {
        const files = launchParams?.files;
        if (!files || files.length === 0) return;
        (window as any).__dezignerLaunchedWithFile = true;
        for (const handle of files) {
          try {
            const file: File = await handle.getFile();
            const text = await file.text();
            const parsed = JSON.parse(text);
            const store = useEditorStore.getState();
            const lowerName = file.name.toLowerCase();
            if (lowerName.endsWith('.dzc') || parsed?.type === 'dezigner-component') {
              if (Array.isArray(parsed?.layers)) {
                store.importComponentFile(parsed);
              }
            } else if (parsed && Array.isArray(parsed.layers)) {
              store.loadWorkFile(parsed);
            }
          } catch (err) {
            console.error('Failed to open launched file:', err);
          }
        }
      });
    }

    // Disable browser/webapp zoom (Ctrl+Wheel, Ctrl+ +/-/0, Safari pinch gestures)
    // and horizontal swipe history navigation (Back/Forward) without stopping
    // propagation so CanvasWorkspace's own canvas zoom/pan continues working.
    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        return;
      }
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 0) {
        let el = e.target as HTMLElement | null;
        let canScrollX = false;
        while (el && el !== document.documentElement) {
          if (el.scrollWidth > el.clientWidth + 1) {
            const overflowX = window.getComputedStyle(el).overflowX;
            if (overflowX === 'auto' || overflowX === 'scroll') {
              canScrollX = true;
              break;
            }
          }
          el = el.parentElement;
        }
        if (!canScrollX) {
          e.preventDefault();
        }
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && ['+', '=', '-', '_', '0'].includes(e.key)) {
        e.preventDefault();
      }
    };
    const preventGesture = (e: Event) => {
      e.preventDefault();
    };
    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('gesturestart', preventGesture, { passive: false });
    window.addEventListener('gesturechange', preventGesture, { passive: false });

    return () => {
      mq.removeEventListener?.('change', handleSystemChange);
      window.removeEventListener(THEME_CHANGE_EVENT, sync);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('gesturestart', preventGesture);
      window.removeEventListener('gesturechange', preventGesture);
    };
  }, []);

  return null;
}
