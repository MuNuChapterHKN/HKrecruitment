'use client';

import { useEffect, type ReactNode } from 'react';
import { ThemeProvider as NextThemesProvider, useTheme } from 'next-themes';

export const THEME_STORAGE_KEY = 'hkrecruitment-theme';

function ClearSystemThemePreference() {
  const { theme } = useTheme();

  useEffect(() => {
    if (theme === 'system') {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    }
  }, [theme]);

  return null;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      storageKey={THEME_STORAGE_KEY}
      disableTransitionOnChange
    >
      <ClearSystemThemePreference />
      {children}
    </NextThemesProvider>
  );
}
