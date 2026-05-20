import { useEffect, useState, useCallback } from 'react'
import { requestPairing, getPairingStatus, type PairingRequest } from '../api'
import { prefs } from '../storage/prefs'

interface Props { onPaired: () => void }

export function PairingScreen({ onPaired }: Props) {
  const [pairing, setPairing] = useState<PairingRequest | null>(null)
  const [error, setError]     = useState('')
  const [dots, setDots]       = useState('')

  const fetchPin = useCallback(async () => {
    setError('')
    setPairing(null)
    try {
      const p = await requestPairing()
      setPairing(p)
    } catch {
      setError('No se pudo conectar al servidor. Verificá la red.')
      setTimeout(fetchPin, 8000)
    }
  }, [])

  useEffect(() => { fetchPin() }, [fetchPin])

  // Animated dots
  useEffect(() => {
    const t = setInterval(() => setDots(d => d.length >= 3 ? '' : d + '.'), 600)
    return () => clearInterval(t)
  }, [])

  // Poll for pairing
  useEffect(() => {
    if (!pairing) return
    const expiresAt = new Date(pairing.expiresAt).getTime()

    const poll = setInterval(async () => {
      if (Date.now() > expiresAt) { clearInterval(poll); fetchPin(); return }
      try {
        const status = await getPairingStatus(pairing.pin)
        if (status.paired && status.token) {
          clearInterval(poll)
          prefs.token      = status.token
          prefs.screenId   = status.screenId ?? null
          prefs.screenName = status.screenName ?? null
          prefs.apiUrl     = status.apiUrl ?? null
          prefs.lastHash   = null
          onPaired()
        }
        if (status.expired) { clearInterval(poll); fetchPin() }
      } catch { /* network hiccup — retry next tick */ }
    }, 3000)

    return () => clearInterval(poll)
  }, [pairing, fetchPin, onPaired])

  return (
    <div style={{
      width: '100%', height: '100%',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      background: '#0A0F1A', color: '#E2E8F0',
      gap: 0,
    }}>
      {/* Logo + title inline */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 48 }}>
        <div style={{
          width: 72, height: 72, borderRadius: 18,
          background: 'rgba(79,195,247,0.08)',
          border: '1.5px solid rgba(79,195,247,0.25)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>
          <svg width="36" height="36" viewBox="0 0 32 32" fill="none">
            <rect x="2" y="5" width="28" height="18" rx="2" stroke="#4FC3F7" strokeWidth="2.5"/>
            <line x1="16" y1="23" x2="16" y2="27" stroke="#4FC3F7" strokeWidth="2.5" strokeLinecap="round"/>
            <line x1="11" y1="27" x2="21" y2="27" stroke="#4FC3F7" strokeWidth="2.5" strokeLinecap="round"/>
          </svg>
        </div>
        <div>
          <h1 style={{ fontSize: 42, fontWeight: 700, lineHeight: 1 }}>Screens</h1>
          <p style={{ fontSize: 20, color: '#64748B', marginTop: 4 }}>Cartelería digital</p>
        </div>
      </div>

      {error ? (
        <div style={{ fontSize: 22, color: '#EF5350', textAlign: 'center' }}>
          {error}<br/>
          <span style={{ color: '#64748B', fontSize: 18 }}>Reintentando{dots}</span>
        </div>
      ) : !pairing ? (
        <p style={{ fontSize: 24, color: '#64748B' }}>Conectando{dots}</p>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 80 }}>
          {/* PIN */}
          <div style={{ textAlign: 'center' }}>
            <p style={{ fontSize: 20, color: '#64748B', marginBottom: 16, letterSpacing: 2, textTransform: 'uppercase' }}>
              Código de emparejamiento
            </p>
            <div style={{
              fontSize: 88, fontWeight: 800, letterSpacing: 20,
              color: '#4FC3F7', fontVariantNumeric: 'tabular-nums',
              background: 'rgba(79,195,247,0.06)',
              border: '1.5px solid rgba(79,195,247,0.2)',
              borderRadius: 16, padding: '16px 40px',
            }}>
              {pairing.pin}
            </div>
            <p style={{ fontSize: 20, color: '#475569', marginTop: 20 }}>
              Ingresá este código en el dashboard
            </p>
            <p style={{ fontSize: 18, color: '#334155', marginTop: 8 }}>
              Expira en {pairing.expiresIn / 60} minutos
            </p>
          </div>

          {/* Divider */}
          <div style={{ width: 1, height: 220, background: '#1E3A5F' }} />

          {/* QR */}
          <div style={{ textAlign: 'center' }}>
            <p style={{ fontSize: 20, color: '#64748B', marginBottom: 16, letterSpacing: 2, textTransform: 'uppercase' }}>
              O escaneá el QR
            </p>
            <div style={{
              background: 'white', padding: 12, borderRadius: 12,
              display: 'inline-block', lineHeight: 0,
            }}>
              <img
                src={`data:image/png;base64,${pairing.qrBase64}`}
                alt="QR pairing"
                width={180} height={180}
                style={{ display: 'block' }}
              />
            </div>
          </div>
        </div>
      )}

      <p style={{ position: 'absolute', bottom: 40, fontSize: 16, color: '#1E3A5F' }}>
        dwmal0p0ewqf4.cloudfront.net
      </p>
    </div>
  )
}
