import { useColorScheme } from 'react-native'

/** Token values for native props (tab bar, status bar, icons). Same as src/global.css. */
export const colors = {
  light: { ground: '#F5F7F2', surface: '#FFFFFF', line: '#E2E6DF', ink: '#1C2620', ink2: '#66706A', primary: '#2F7A4B', primarySoft: '#E3F0E6', accent: '#E8743B' },
  dark: { ground: '#141816', surface: '#1E2320', line: '#323934', ink: '#F1F3EE', ink2: '#9DA7A0', primary: '#7BD39A', primarySoft: '#1D3324', accent: '#F2915A' },
}

export type ThemeColors = (typeof colors)['light']

export function useThemeColors(): ThemeColors {
  return colors[useColorScheme() === 'dark' ? 'dark' : 'light']
}
