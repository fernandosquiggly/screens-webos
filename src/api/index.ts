import { api } from './client'

// ── Pairing ───────────────────────────────────────────────────────────────────

export interface PairingRequest { pin: string; qrBase64: string; expiresIn: number; expiresAt: string }
export interface PairingStatus  { paired: boolean; expired: boolean; token?: string; screenId?: string; screenName?: string; apiUrl?: string }

export const requestPairing  = () => api.post<PairingRequest>('/pairing/request')
export const getPairingStatus = (pin: string) => api.get<PairingStatus>(`/pairing/status/${pin}`)

// ── Device ────────────────────────────────────────────────────────────────────

export interface ChecksumResponse { hash: string; count: number }
export interface CampaignItem     { name: string; content_hash: string }
export interface CampaignsResponse{ results: CampaignItem[] }
export interface PresignedUrl     { url: string }
export interface CommandItem      { id: string; type: string; payload: string }
export interface CommandsResponse { results: CommandItem[] }

export const getChecksum    = (screenId: string) => api.get<ChecksumResponse>(`/device/campaigns/${screenId}/checksum`)
export const getCampaigns   = (screenId: string) => api.get<CampaignsResponse>(`/device/campaigns/${screenId}`)
export const getPresignedUrl= (zipName: string)  => api.get<PresignedUrl>(`/device/campaigns/presigned/${zipName}`)
export const getCommands    = (screenId: string) => api.get<CommandsResponse>(`/device/screens/command/get/${screenId}`)

export const reportTelemetry = (name: string, appVersion: string) =>
  api.post('/device/screens/set', { name, device_type: 'webos', app_version: appVersion, reported_date: new Date().toISOString() })

export const reportState = (screenName: string, state: string) =>
  api.post(`/device/screens/state/${encodeURIComponent(screenName)}`, { state })

export const reportContent = (screenName: string, files: { type: string; file: string; position: number; is_playing: boolean }[]) =>
  api.post(`/device/screens/content/${encodeURIComponent(screenName)}`, files)
