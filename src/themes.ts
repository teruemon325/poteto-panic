import type { ThemeId } from './story';

export interface Theme {
  background: string; // CSS background of the play area
  particle: string; // color of the drifting background dots
  rain?: boolean;
}

export const THEMES: Record<ThemeId | 'home', Theme> = {
  home: { background: '#ffe4e1', particle: '#f9a8d4' },
  farm: { background: 'linear-gradient(#effae3, #d9efc2)', particle: '#9ccc65' },
  rain: { background: 'linear-gradient(#e3e9f0, #c8d4e0)', particle: '#94a3b8', rain: true },
  sunset: { background: 'linear-gradient(#ffe1b8, #ffb39a)', particle: '#fb923c' },
  mountain: { background: 'linear-gradient(#e0f2fe, #dcfce7)', particle: '#ffffff' },
  legend: { background: 'radial-gradient(circle at 50% 40%, #fffbe6, #fde68a)', particle: '#facc15' },
};
