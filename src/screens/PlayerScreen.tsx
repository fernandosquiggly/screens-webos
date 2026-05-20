import { useEffect, useState, useRef, useCallback } from 'react'
import { prefs } from '../storage/prefs'
import { getFilesByCampaign, getAllCampaignNames, toBlobUrl, type MediaFile } from '../storage/db'
import { syncIfChanged, type SyncStatus } from '../sync/syncContent'
import { getCommands, reportTelemetry, reportState, reportContent } from '../api'

interface Props { onUnpaired: () => void }

interface PlaylistItem {
  blobUrl: string
  filename: string
  campaignName: string
  mimeType: string
  order: number
}

const IMAGE_RE = /image\//
const VIDEO_RE = /video\//
const HEARTBEAT_MS  = 5 * 60 * 1000   // 5 min
const CMD_POLL_MS   = 30 * 1000        // 30s
const SYNC_POLL_MS  = 5 * 60 * 1000   // 5 min

export function PlayerScreen({ onUnpaired }: Props) {
  const [playlist, setPlaylist]       = useState<PlaylistItem[]>([])
  const [currentIdx, setCurrentIdx]   = useState(0)
  const [syncStatus, setSyncStatus]   = useState<SyncStatus>({ type: 'idle' })
  const [blobUrls, setBlobUrls]       = useState<string[]>([])
  const videoRef = useRef<HTMLVideoElement>(null)
  const imageTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const currentIdxRef = useRef(0)

  // ── Build playlist from IndexedDB ─────────────────────────────────────────

  const buildPlaylist = useCallback(async () => {
    const names = await getAllCampaignNames()
    const allFiles: MediaFile[] = []
    for (const name of names) {
      const files = await getFilesByCampaign(name)
      allFiles.push(...files)
    }
    // Revoke old blob URLs
    setBlobUrls(prev => { prev.forEach(u => URL.revokeObjectURL(u)); return [] })

    const items: PlaylistItem[] = allFiles.map(f => ({
      blobUrl:     toBlobUrl(f),
      filename:    f.filename,
      campaignName:f.campaignName,
      mimeType:    f.mimeType,
      order:       f.order,
    }))

    setBlobUrls(items.map(i => i.blobUrl))
    setPlaylist(items)
    setCurrentIdx(0)
    currentIdxRef.current = 0
  }, [])

  // ── Sync ─────────────────────────────────────────────────────────────────

  const runSync = useCallback(async () => {
    const changed = await syncIfChanged(setSyncStatus)
    if (changed) await buildPlaylist()
  }, [buildPlaylist])

  // Initial load
  useEffect(() => {
    buildPlaylist().then(runSync)
  }, [buildPlaylist, runSync])

  // Periodic sync
  useEffect(() => {
    const t = setInterval(runSync, SYNC_POLL_MS)
    return () => clearInterval(t)
  }, [runSync])

  // ── Slide advance ─────────────────────────────────────────────────────────

  const advance = useCallback(() => {
    setCurrentIdx(i => {
      const next = playlist.length > 0 ? (i + 1) % playlist.length : 0
      currentIdxRef.current = next
      return next
    })
  }, [playlist.length])

  const item = playlist[currentIdx]

  // Image timer
  useEffect(() => {
    if (!item || !IMAGE_RE.test(item.mimeType)) return
    if (imageTimerRef.current) clearTimeout(imageTimerRef.current)
    imageTimerRef.current = setTimeout(advance, 10_000)
    return () => { if (imageTimerRef.current) clearTimeout(imageTimerRef.current) }
  }, [item, advance])

  // ── Command polling ───────────────────────────────────────────────────────

  useEffect(() => {
    const poll = async () => {
      const screenId = prefs.screenId
      if (!screenId) return
      try {
        const { results } = await getCommands(screenId)
        for (const cmd of results) {
          if (cmd.type === 'Reboot') {
            // WebOS: request reboot via Luna (requires certified app)
            // For now, reload the app
            window.location.reload()
          }
        }
      } catch (err: any) {
        if (err.message?.includes('401') || err.message?.includes('403')) {
          prefs.clear()
          onUnpaired()
        }
      }
    }
    poll()
    const t = setInterval(poll, CMD_POLL_MS)
    return () => clearInterval(t)
  }, [onUnpaired])

  // ── Heartbeat ─────────────────────────────────────────────────────────────

  useEffect(() => {
    const state = playlist.length > 0 ? 'playing' : 'idle'
    if (prefs.screenName) reportState(prefs.screenName, state).catch(() => {})
    if (prefs.screenName) reportTelemetry(prefs.screenName, '1.0.0').catch(() => {})

    const hb = setInterval(() => {
      const s = playlist.length > 0 ? 'playing' : 'idle'
      if (prefs.screenName) reportState(prefs.screenName, s).catch(() => {})
    }, HEARTBEAT_MS)

    return () => clearInterval(hb)
  }, [playlist.length])

  // ── Content report on slide change ───────────────────────────────────────

  useEffect(() => {
    if (!prefs.screenName || playlist.length === 0) return
    const payload = playlist.map((p, i) => ({
      type: IMAGE_RE.test(p.mimeType) ? 'image' : 'video',
      file: p.filename,
      position: i + 1,
      is_playing: i === currentIdx,
    }))
    reportContent(prefs.screenName, payload).catch(() => {})
  }, [currentIdx, playlist])

  // ── D-pad: hold OK+Back 3s to unpair (maintenance mode) ──────────────────

  useEffect(() => {
    let holdTimer: ReturnType<typeof setTimeout> | null = null
    const down = new Set<string>()

    const onKey = (e: KeyboardEvent) => {
      down.add(e.key)
      // Remote OK (Enter) + Back (Backspace/GoBack) held = reset pairing
      if ((down.has('Enter') || down.has('ArrowUp')) && (down.has('Backspace') || down.has('GoBack'))) {
        if (!holdTimer) holdTimer = setTimeout(() => {
          prefs.clear()
          onUnpaired()
        }, 3000)
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      down.delete(e.key)
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = null }
    }

    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKeyUp)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKeyUp) }
  }, [onUnpaired])

  // ── Render ────────────────────────────────────────────────────────────────

  const isDownloading = syncStatus.type === 'downloading'
  const isEmpty = playlist.length === 0

  return (
    <div style={{ width: '100%', height: '100%', background: '#000', position: 'relative', overflow: 'hidden' }}>

      {/* Media */}
      {item && IMAGE_RE.test(item.mimeType) && (
        <img
          key={item.blobUrl}
          src={item.blobUrl}
          alt=""
          style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
        />
      )}
      {item && VIDEO_RE.test(item.mimeType) && (
        <video
          key={item.blobUrl}
          ref={videoRef}
          src={item.blobUrl}
          autoPlay muted
          style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
          onEnded={advance}
          onError={advance}
        />
      )}

      {/* Empty state */}
      {isEmpty && !isDownloading && (
        <div style={{
          position: 'absolute', inset: 0,
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          color: '#E2E8F0',
        }}>
          <svg width="80" height="80" viewBox="0 0 32 32" fill="none" style={{ marginBottom: 24 }}>
            <rect x="2" y="5" width="28" height="18" rx="2" stroke="#4FC3F7" strokeWidth="2"/>
            <line x1="16" y1="23" x2="16" y2="27" stroke="#4FC3F7" strokeWidth="2" strokeLinecap="round"/>
            <line x1="11" y1="27" x2="21" y2="27" stroke="#4FC3F7" strokeWidth="2" strokeLinecap="round"/>
          </svg>
          <p style={{ fontSize: 32, fontWeight: 600, color: '#94A3B8' }}>Sin contenido</p>
          <p style={{ fontSize: 20, color: '#475569', marginTop: 8 }}>Asigná y publicá una campaña desde el dashboard</p>
        </div>
      )}

      {/* Download overlay */}
      {isDownloading && (
        <div style={{
          position: 'absolute', bottom: 40, left: '50%', transform: 'translateX(-50%)',
          background: 'rgba(10,15,26,0.9)', border: '1px solid rgba(79,195,247,0.3)',
          borderRadius: 12, padding: '16px 32px', color: '#E2E8F0', textAlign: 'center',
          backdropFilter: 'blur(8px)',
        }}>
          <p style={{ fontSize: 20, marginBottom: 10 }}>
            Descargando {(syncStatus as any).campaign}… {(syncStatus as any).progress}%
          </p>
          <div style={{ width: 400, height: 4, background: '#1E3A5F', borderRadius: 2 }}>
            <div style={{
              height: '100%', borderRadius: 2, background: '#4FC3F7',
              width: `${(syncStatus as any).progress}%`, transition: 'width 0.2s',
            }} />
          </div>
        </div>
      )}
    </div>
  )
}
