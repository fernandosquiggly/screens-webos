import JSZip from 'jszip'
import { prefs } from '../storage/prefs'
import { getCampaigns, getChecksum, getPresignedUrl } from '../api'
import { saveFile, deleteCampaign, getAllCampaignNames } from '../storage/db'

const IMAGE_TYPES: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg',
  png: 'image/png', webp: 'image/webp', gif: 'image/gif',
}
const VIDEO_TYPES: Record<string, string> = {
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime',
}

function mimeForFilename(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() ?? ''
  return IMAGE_TYPES[ext] ?? VIDEO_TYPES[ext] ?? 'application/octet-stream'
}

export type SyncStatus =
  | { type: 'idle' }
  | { type: 'checking' }
  | { type: 'downloading'; campaign: string; progress: number }
  | { type: 'done' }
  | { type: 'error'; message: string }

export async function syncIfChanged(
  onStatus: (s: SyncStatus) => void
): Promise<boolean> {
  const screenId = prefs.screenId
  if (!screenId) return false

  onStatus({ type: 'checking' })

  try {
    const checksum = await getChecksum(screenId)
    const cachedNames = await getAllCampaignNames()

    if (checksum.hash === prefs.lastHash && cachedNames.length > 0) {
      onStatus({ type: 'idle' })
      return false
    }

    const { results: serverCampaigns } = await getCampaigns(screenId)
    const serverNames = new Set(serverCampaigns.map(c => c.name))

    // Remove stale campaigns
    for (const name of cachedNames) {
      if (!serverNames.has(name)) await deleteCampaign(name)
    }

    // Download new or changed campaigns
    for (const campaign of serverCampaigns) {
      const existing = cachedNames.includes(campaign.name)
      if (existing && checksum.hash === prefs.lastHash) continue

      onStatus({ type: 'downloading', campaign: campaign.name, progress: 0 })

      const { url } = await getPresignedUrl(`${campaign.name}.zip`)
      const zip = await downloadAndExtract(url, (p) =>
        onStatus({ type: 'downloading', campaign: campaign.name, progress: p })
      )

      await deleteCampaign(campaign.name)

      const entries = Object.keys(zip.files)
        .filter(name => !name.endsWith('/'))
        .sort()

      for (let i = 0; i < entries.length; i++) {
        const filename = entries[i]
        const data = await zip.files[filename].async('arraybuffer')
        await saveFile({
          key: `${campaign.name}/${filename}`,
          campaignName: campaign.name,
          filename,
          mimeType: mimeForFilename(filename),
          data,
          order: i,
        })
      }
    }

    prefs.lastHash = checksum.hash
    onStatus({ type: 'done' })
    return true
  } catch (err: any) {
    onStatus({ type: 'error', message: err.message ?? 'Sync failed' })
    return false
  }
}

async function downloadAndExtract(url: string, onProgress: (p: number) => void): Promise<JSZip> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Download failed: ${res.status}`)

  const reader = res.body!.getReader()
  const contentLength = Number(res.headers.get('content-length') ?? 0)
  const chunks: Uint8Array[] = []
  let received = 0

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    received += value.length
    if (contentLength > 0) onProgress(Math.round(received * 100 / contentLength))
  }

  const buffer = new Uint8Array(chunks.reduce((acc, c) => acc + c.length, 0))
  let offset = 0
  for (const chunk of chunks) { buffer.set(chunk, offset); offset += chunk.length }

  return JSZip.loadAsync(buffer)
}
