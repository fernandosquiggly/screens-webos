import { prefs } from '../storage/prefs'

const DEFAULT_API = 'https://75zxe2fmp5.execute-api.us-east-1.amazonaws.com'

function baseUrl() {
  return (prefs.isPaired ? prefs.apiUrl : null) ?? DEFAULT_API
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const url = `${baseUrl()}${path}`
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (prefs.token) headers['Authorization'] = `Token ${prefs.token}`

  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  const json = await res.json()
  if (!json.success) throw new Error(json.error ?? `HTTP ${res.status}`)
  return json.data as T
}

export const api = {
  get:  <T>(path: string)              => request<T>('GET',  path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
}
