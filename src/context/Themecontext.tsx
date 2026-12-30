import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';

type Theme = 'dark' | 'light';

interface ThemeContextValue {
  theme:    Theme;
  isDark:   boolean;
  toggle:   () => void;
  colors:   typeof DARK_COLORS;
}

// ─── Paleta oscura ────────────────────────────────────────────
const DARK_COLORS = {
  bg:         '#0F172A',
  card:       '#1E293B',
  border:     '#334155',
  border2:    '#475569',
  text:       '#F1F5F9',
  textSub:    '#94A3B8',
  textMuted:  '#475569',
  inputBg:    '#1E293B',
  orange:     '#F97316',
  orangeBg:   '#F9731620',
  orangeBorder:'#F9731650',
  green:      '#34D399',
  greenBg:    '#06402020',
  amber:      '#F59E0B',
  amberBg:    '#FEF3C720',
  red:        '#EF4444',
  redBg:      '#7F1D1D20',
  blue:       '#60A5FA',
  blueBg:     '#1D4ED820',
  tabBar:     '#0F172A',
  tabBarBorder:'#1E293B',
  filterChip: '#1E293B',
  statsChip:  '#1E293B',
  dark: true,
};

// ─── Paleta clara ─────────────────────────────────────────────
const LIGHT_COLORS = {
  bg:         '#F8FAFC',
  card:       '#FFFFFF',
  border:     '#E2E8F0',
  border2:    '#CBD5E1',
  text:       '#0F172A',
  textSub:    '#475569',
  textMuted:  '#94A3B8',
  inputBg:    '#F1F5F9',
  orange:     '#EA580C',
  orangeBg:   '#FFF7ED',
  orangeBorder:'#FED7AA',
  green:      '#059669',
  greenBg:    '#ECFDF5',
  amber:      '#D97706',
  amberBg:    '#FFFBEB',
  red:        '#DC2626',
  redBg:      '#FEF2F2',
  blue:       '#2563EB',
  blueBg:     '#EFF6FF',
  tabBar:     '#FFFFFF',
  tabBarBorder:'#E2E8F0',
  filterChip: '#F1F5F9',
  statsChip:  '#F1F5F9',
  dark: false,
};

export type AppColors = typeof DARK_COLORS;

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>('light');

  useEffect(() => {
    SecureStore.getItemAsync('factory_theme')
      .then(t => { if (t === 'light' || t === 'dark') setTheme(t); })
      .catch(() => {});
  }, []);

  const toggle = async () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    await SecureStore.setItemAsync('factory_theme', next).catch(() => {});
  };

  const colors = theme === 'dark' ? DARK_COLORS : LIGHT_COLORS;

  return (
    <ThemeContext.Provider value={{ theme, isDark: theme === 'dark', toggle, colors }}>
      {children}
    </ThemeContext.Provider>
  );
}