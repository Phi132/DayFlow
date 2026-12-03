import { useLayoutEffect } from 'react';
import { useDayFlowStore } from '../store/useDayFlowStore';

/**
 * Synchronizes `<html class="dark">` cleanly with persisted Zustand theme state.
 * Smooth visual transition is handled purely by GPU-light Ambient Cross-fade CSS on html/body/#root.
 */
export function useThemeSync(): void {
  const theme = useDayFlowStore((s) => s.theme);

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);
}
