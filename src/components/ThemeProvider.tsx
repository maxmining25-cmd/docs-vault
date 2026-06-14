'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

type Theme = 'light' | 'dark';
type FontScale = 'small' | 'medium' | 'large';

interface ThemeContextType {
  theme: Theme;
  fontScale: FontScale;
  toggleTheme: () => void;
  setFontScale: (scale: FontScale) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>('dark');
  const [fontScale, setScaleState] = useState<FontScale>('medium');

  // Load preferences on mount
  useEffect(() => {
    const savedTheme = localStorage.getItem('docvault-theme') as Theme;
    const savedScale = localStorage.getItem('docvault-scale') as FontScale;
    
    if (savedTheme) {
      setTheme(savedTheme);
    }
    if (savedScale) {
      setScaleState(savedScale);
    }
  }, []);

  // Update theme classes
  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light-theme', 'dark-theme');
    if (theme === 'light') {
      root.classList.add('light-theme');
    }
    localStorage.setItem('docvault-theme', theme);
  }, [theme]);

  // Update font scale classes
  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('scale-small', 'scale-medium', 'scale-large');
    root.classList.add(`scale-${fontScale}`);
    localStorage.setItem('docvault-scale', fontScale);
  }, [fontScale]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const setFontScale = (scale: FontScale) => {
    setScaleState(scale);
  };

  return (
    <ThemeContext.Provider value={{ theme, fontScale, toggleTheme, setFontScale }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
