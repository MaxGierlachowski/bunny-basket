/** Server and Logto addresses. The EXPO_PUBLIC_… variables point a build at your own server (README, Selbst betreiben). */
export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://bunny-basket.hosting.home.mxgi.io'
export const LOGTO_ENDPOINT = process.env.EXPO_PUBLIC_LOGTO_ENDPOINT || 'https://auth.bunny-basket.hosting.home.mxgi.io'
export const LOGTO_APP_ID = process.env.EXPO_PUBLIC_LOGTO_APP_ID || 'hgnn3qpspdwx1xnzdmep7'
/** API resource indicator in Logto, the audience of our access tokens. */
export const API_RESOURCE = process.env.EXPO_PUBLIC_API_RESOURCE || 'https://bunny-basket.hosting.home.mxgi.io/api'
/** Old spelling on purpose: this exact address is registered in Logto (README, Namen und Dienste). */
export const REDIRECT_URI = 'bunnybasket://callback'
export const APP_STORE_ID = '6850352480'
/** Newest TestFlight build, written by .github/workflows/pages.yml (docs/updates.md). */
export const TESTFLIGHT_FILE = 'https://maxgierlachowski.github.io/bunny-basket/testflight.json'
