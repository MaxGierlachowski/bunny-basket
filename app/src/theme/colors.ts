import { useUniwind } from 'uniwind'

/** Token values for native props (icons, SVG, status bar). Same names and values as src/global.css and Doop. */
export const colors = {
  light: {
    ground: '#F5F7F2', surface: '#FFFFFF', surface2: '#EEF1EB', line: '#E2E6DF', ink: '#1C2620', ink2: '#66706A', ink3: '#9AA39D',
    primary: '#2F7A4B', onPrimary: '#FFFFFF', primarySoft: '#E3F0E6', accent: '#E8743B', accentSoft: '#FCE9DE', prep: '#2F6FA8', prepSoft: '#E2EDF7',
    estimate: '#6E5BC7', estimateSoft: '#ECE8FA', carbs: '#D9A93A', fat: '#7FA68A', danger: '#D93B30', personMax: '#3E7CB1', personDiana: '#C2588F', wheatSoft: '#F6EED8',
  },
  dark: {
    ground: '#141816', surface: '#1E2320', surface2: '#272D29', line: '#323934', ink: '#F1F3EE', ink2: '#9DA7A0', ink3: '#6D766F',
    primary: '#7BD39A', onPrimary: '#0F2418', primarySoft: '#1D3324', accent: '#F2915A', accentSoft: '#3A2618', prep: '#8DB8E8', prepSoft: '#1B2A3A',
    estimate: '#B3A6F0', estimateSoft: '#27223D', carbs: '#E8C26A', fat: '#9CC4A7', danger: '#FF6B60', personMax: '#7FB2E0', personDiana: '#E68BB9', wheatSoft: '#332B1A',
  },
}

export type ThemeColors = (typeof colors)['light']

export function useThemeColors(): ThemeColors {
  return colors[useUniwind().theme === 'dark' ? 'dark' : 'light']
}

/** Colours people get in the household, in join order (Max blue, Diana pink in the design). */
export const personColors = (c: ThemeColors) => [c.personMax, c.personDiana, c.accent, c.prep]
