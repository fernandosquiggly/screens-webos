const KEY_TOKEN      = 'screens_token'
const KEY_SCREEN_ID  = 'screens_screenId'
const KEY_SCREEN_NAME= 'screens_screenName'
const KEY_API_URL    = 'screens_apiUrl'
const KEY_LAST_HASH  = 'screens_lastHash'

export const prefs = {
  get token()      { return localStorage.getItem(KEY_TOKEN) },
  set token(v)     { v ? localStorage.setItem(KEY_TOKEN, v) : localStorage.removeItem(KEY_TOKEN) },

  get screenId()   { return localStorage.getItem(KEY_SCREEN_ID) },
  set screenId(v)  { v ? localStorage.setItem(KEY_SCREEN_ID, v) : localStorage.removeItem(KEY_SCREEN_ID) },

  get screenName() { return localStorage.getItem(KEY_SCREEN_NAME) },
  set screenName(v){ v ? localStorage.setItem(KEY_SCREEN_NAME, v) : localStorage.removeItem(KEY_SCREEN_NAME) },

  get apiUrl()     { return localStorage.getItem(KEY_API_URL) },
  set apiUrl(v)    { v ? localStorage.setItem(KEY_API_URL, v) : localStorage.removeItem(KEY_API_URL) },

  get lastHash()   { return localStorage.getItem(KEY_LAST_HASH) },
  set lastHash(v)  { v ? localStorage.setItem(KEY_LAST_HASH, v) : localStorage.removeItem(KEY_LAST_HASH) },

  get isPaired()   { return !!(this.token && this.screenId) },

  clear() { [KEY_TOKEN, KEY_SCREEN_ID, KEY_SCREEN_NAME, KEY_API_URL, KEY_LAST_HASH].forEach(k => localStorage.removeItem(k)) },
}
