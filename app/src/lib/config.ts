/** Server and Logto addresses. CI can point a build elsewhere with EXPO_PUBLIC_API_URL. */
export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'https://bunny-basket.hosting.home.mxgi.io'
export const LOGTO_ENDPOINT = 'https://auth.bunny-basket.hosting.home.mxgi.io'
export const LOGTO_APP_ID = 'hgnn3qpspdwx1xnzdmep7'
/** API resource indicator in Logto, the audience of our access tokens. */
export const API_RESOURCE = 'https://bunny-basket.hosting.home.mxgi.io/api'
export const REDIRECT_URI = 'bunnybasket://callback'
