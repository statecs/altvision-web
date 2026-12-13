import { act, renderHook } from '@testing-library/react';
import { themedSrc, useIsDark, useTheme } from './theme';

// A system that prefers dark, with listeners we can fire
let systemDark = false;
const listeners = new Set<() => void>();
beforeEach(() => {
  systemDark = false;
  listeners.clear();
  localStorage.clear();
  document.documentElement.className = '';
  window.matchMedia = ((query: string) => ({
    get matches() {
      return query.includes('dark') && systemDark;
    },
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  })) as unknown as typeof window.matchMedia;
});

const isDark = () => document.documentElement.classList.contains('dark');

describe('useTheme', () => {
  it('follows the system by default, also when it changes', () => {
    systemDark = true;
    const { result } = renderHook(() => useTheme());
    expect(result.current.choice).toBe('system');
    expect(isDark()).toBe(true);
    act(() => {
      systemDark = false;
      listeners.forEach((fn) => fn());
    });
    expect(isDark()).toBe(false);
  });

  it('saves an explicit choice and stops following the system', () => {
    systemDark = true;
    const { result } = renderHook(() => useTheme());
    act(() => result.current.choose('light'));
    expect(isDark()).toBe(false);
    expect(localStorage.getItem('altvision_theme')).toBe('light');
    expect(listeners.size).toBe(0);
    act(() => result.current.choose('dark'));
    expect(isDark()).toBe(true);
  });

  it('forgets the choice when going back to system', () => {
    localStorage.setItem('altvision_theme', 'dark');
    const { result } = renderHook(() => useTheme());
    expect(result.current.choice).toBe('dark');
    act(() => result.current.choose('system'));
    expect(localStorage.getItem('altvision_theme')).toBeNull();
    expect(isDark()).toBe(false);
  });
});

describe('useIsDark', () => {
  it('tracks the class on <html>', async () => {
    const { result } = renderHook(() => useIsDark());
    expect(result.current).toBe(false);
    await act(async () => {
      document.documentElement.classList.add('dark');
    });
    expect(result.current).toBe(true);
  });
});

describe('themedSrc', () => {
  it('swaps illustrations only, and only in the dark theme', () => {
    expect(themedSrc('/illustrations/eaa-plan.svg', true)).toBe('/illustrations/eaa-plan-dark.svg');
    expect(themedSrc('/illustrations/eaa-plan.svg', false)).toBe('/illustrations/eaa-plan.svg');
    expect(themedSrc('/screens/browser-extension.webp', true)).toBe('/screens/browser-extension.webp');
  });
});
