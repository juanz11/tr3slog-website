import React from 'react'
import { useRouter } from 'next/router'
import { api } from '../api'
import { PageHero, ImageSlot } from '../components/Shared'

export default function Track({ t }) {
  const router = useRouter()
  const [code, setCode] = React.useState('')
  const [trackState, setTrackState] = React.useState('empty')
  const [trackError, setTrackError] = React.useState('')
  const [shownCode, setShownCode] = React.useState('TR3-260729-PRSJ-08821')
  const [quote, setQuote] = React.useState(null)
  const [shipment, setShipment] = React.useState(null)

  const onTrack = async (forcedCode = '') => {
    const raw = (forcedCode || code || '').trim().toUpperCase()
    if (!raw) { setTrackError(t.trk.errEmpty); setTrackState('empty'); return }
    if (!/^TR3-\d{6}-[A-Z]{4}-\d{5}$/.test(raw) && !/^TR3S?-\d{6}-[A-Z0-9]{4}-[A-Z0-9]{5,7}$/.test(raw)) { setTrackError(t.trk.errFormat); setTrackState('empty'); return }
    setCode(raw)
    setTrackError(''); setTrackState('loading')
    setShipment(null); setQuote(null)
    try {
      const sres = await api.trackShipment(raw)
      setShipment(sres?.shipment || sres)
      setShownCode(raw)
      setTrackState('ok')
      return
    } catch (e) { /* intentar cotización */ }
    try {
      const data = await api.trackQuote(raw)
      setQuote(data)
      setShownCode(raw)
      setTrackState('ok')
    } catch (e) {
      setTrackError((t.trk && t.trk.notFound) ? t.trk.notFound : 'No se encontró un envío con ese código.')
      setTrackState('empty')
    }
  }

  React.useEffect(() => {
    if (router.isReady && router.query.code) {
      onTrack(String(router.query.code))
    }
  }, [router.isReady])

  // Actualización en vivo: mientras el rastreo esté visible, re-consulta
  // el estado del envío cada 20s para reflejar cambios de status.
  const hasShipment = shipment !== null
  React.useEffect(() => {
    if (trackState !== 'ok' || !shownCode || !hasShipment) return
    let alive = true
    const id = setInterval(async () => {
      try {
        const sres = await api.trackShipment(shownCode)
        if (alive) setShipment(sres?.shipment || sres)
      } catch (e) { /* mantener último estado conocido */ }
    }, 20000)
    return () => { alive = false; clearInterval(id) }
  }, [trackState, shownCode, hasShipment])

  const statusLabels = { pending: 'Pendiente', processing: 'En proceso', approved: 'Aprobada', rejected: 'Rechazada' }
  const shipStatusLabels = { pending: 'Solicitud recibida', assigned: 'Conductor asignado', picked_up: 'Mercancía recibida', in_hub: 'En procesamiento', in_transit: 'En tránsito', transit: 'En tránsito', out_for_delivery: 'En ruta de entrega', delivered: 'Entregada', entregado: 'Entregada', incident: 'Incidencia' }

  const dateLocale = () => {
    if (t.label === 'EN') return 'en-US'
    if (t.label === '中文') return 'zh-CN'
    return 'es-ES'
  }

  const fmtDate = (d) => {
    if (!d) return ''
    return d.toLocaleString(dateLocale(), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true })
  }

  const dateAfter = (base, days, h, m) => {
    const d = new Date(base)
    d.setDate(d.getDate() + days)
    d.setHours(h, m, 0, 0)
    return d
  }

  const parseDateFromCode = (code) => {
    const m = (code || '').match(/^TR3S?-(\d{6})-[A-Z]{4}-G?\d{5,6}$/)
    if (!m) return null
    const y = 2000 + parseInt(m[1].slice(0, 2), 10)
    const mo = parseInt(m[1].slice(2, 4), 10) - 1
    const d = parseInt(m[1].slice(4, 6), 10)
    const out = new Date(y, mo, d, 8, 0, 0)
    if (isNaN(out.getTime())) return null
    return out
  }

  const serverCreated = (shipment?.created_at || quote?.created_at) ? new Date(shipment?.created_at || quote?.created_at) : null
  const creationDate = (serverCreated && !isNaN(serverCreated.getTime())) ? serverCreated : parseDateFromCode(shownCode)

  const etaVal = creationDate
    ? fmtDate(dateAfter(creationDate, 3, 16, 30))
    : t.trk.etaVal

  const trackFacts = shipment ? [
    { l: t.trk.status, v: shipStatusLabels[shipment.status] || shipment.status },
  ] : quote ? [
    { l: (t.quo && t.quo.f && t.quo.f.origin) ? t.quo.f.origin : 'Origen', v: quote.origin },
    { l: (t.quo && t.quo.f && t.quo.f.dest) ? t.quo.f.dest : 'Destino', v: quote.destination },
    { l: (t.quo && t.quo.f && t.quo.f.type) ? t.quo.f.type : 'Servicio', v: quote.service_type || '-' },
    { l: t.trk.status, v: statusLabels[quote.status] || quote.status },
  ] : [
    { l: t.trk.location, v: t.trk.locationVal },
    { l: t.trk.eta, v: etaVal },
    { l: t.trk.service, v: t.trk.serviceVal },
    { l: t.trk.status, v: t.trk.statusVal },
  ]

  if (creationDate) {
    trackFacts.push({ l: t.trk.created || 'Creado', v: fmtDate(creationDate) })
  }

  const rawStatus = String(shipment?.status || '').toLowerCase()
  const isIncident = ['incident', 'incidencia', 'failed_attempt'].includes(rawStatus)
  const SHIP_STEP = { pending: 0, assigned: 1, picked_up: 2, recogido: 2, in_hub: 3, en_hub: 3, in_transit: 4, transit: 4, out_for_delivery: 5, delivered: 6, entregado: 6, entregada: 6 }
  const HUB_STEP = 3
  const isDirectRoute = shipment?.route_type === 'directo'
  const current = shipment ? (isIncident ? 6 : (SHIP_STEP[rawStatus] ?? 0)) : 5
  const timelineOffsets = [
    { d: 0, h: 8, m: 0 },
    { d: 0, h: 8, m: 30 },
    { d: 0, h: 9, m: 15 },
    { d: 1, h: 6, m: 0 },
    { d: 1, h: 14, m: 0 },
    { d: 2, h: 9, m: 0 },
    null,
  ]
  const baseSteps = (shipment
    ? t.trk.timeline.map((s, i) => ({
        ...s,
        label: isIncident && i === 6 ? (shipStatusLabels.incident || 'Incidencia') : s.label,
        place: '',
        time: i === 0 ? fmtDate(creationDate) : (i === current && ['delivered', 'entregado', 'entregada'].includes(rawStatus) && shipment.delivered_at ? fmtDate(new Date(shipment.delivered_at)) : (i <= current && shipment.updated_at ? fmtDate(new Date(shipment.updated_at)) : '')),
      }))
    : creationDate ? t.trk.timeline.map((s, i) => {
    const o = timelineOffsets[i]
    if (!o) return s
    return { ...s, time: fmtDate(dateAfter(creationDate, o.d, o.h, o.m)) }
  }) : t.trk.timeline)
  const timeline = baseSteps.map((s, i) => {
    const isErrStep = isIncident && i === 6
    return {
      ...s,
      dot: isErrStep ? '#C0392B' : (i < current ? '#087CF0' : (i === current ? '#D99A00' : '#fff')),
      ring: isErrStep ? 'rgba(192,57,43,.2)' : (i <= current ? 'rgba(8,124,240,.18)' : '#DCE6F5'),
      line: i < current ? '#087CF0' : '#DCE6F5',
      fg: isErrStep ? '#C0392B' : (i <= current ? '#001B45' : '#8B9DBA'),
    }
  }).filter((s, i) => !(isDirectRoute && i === HUB_STEP))

  return (
    <div>
      <PageHero title={t.trk.title} sub={t.trk.sub}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, maxWidth: 620, marginTop: 26 }}>
          <input
            value={code}
            onChange={e => setCode(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') onTrack() }}
            placeholder={t.trk.ph}
            aria-label={t.trk.guide}
            style={{
              flex: '1 1 240px', padding: 16,
              border: '1.5px solid #DCE6F5', borderRadius: 11,
              fontSize: 15, fontWeight: 600, letterSpacing: '.05em',
              background: '#fff', color: '#001B45', outline: 'none',
            }}
          />
          <button onClick={() => onTrack()} style={{
            padding: '16px 26px', background: '#087CF0', border: 'none',
            borderRadius: 11, color: '#fff', fontSize: 14, fontWeight: 600, cursor: 'pointer',
          }}>{trackState === 'loading' ? t.common.loading : t.trk.btn}</button>
        </div>
        {trackError && (
          <div style={{ marginTop: 12, display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, fontWeight: 600, color: '#FFB4A6' }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16.2v.1" />
            </svg>{trackError}
          </div>
        )}
      </PageHero>

      <section className="section-pad" style={{ background: '#fff', padding: '64px 32px 88px' }}>
        <div style={{ maxWidth: 1240, margin: '0 auto' }}>
          {(trackState === 'empty' || trackState === 'loading') && (
            <div style={{
              border: '1px dashed #DCE6F5', borderRadius: 18,
              padding: '60px 32px', textAlign: 'center', background: '#EEF4FC',
            }}>
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#8B9DBA" strokeWidth="1.6" style={{ marginBottom: 14 }}>
                <circle cx="11" cy="11" r="7" /><path d="M20 20l-4.5-4.5" />
              </svg>
              <p style={{ margin: '0 auto', fontSize: 15, color: '#10233F', maxWidth: 420 }}>{t.trk.empty}</p>
            </div>
          )}
          {trackState === 'ok' && (
            <div className="grid-split" style={{
              display: 'grid', gridTemplateColumns: '1.15fr .85fr', gap: 24, alignItems: 'start',
            }}>
              <div style={{ border: '1px solid #DCE6F5', borderRadius: 18, overflow: 'hidden' }}>
                <div style={{
                  padding: '24px 26px', borderBottom: '1px solid #DCE6F5',
                  background: '#EEF4FC', display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'center',
                }}>
                  <div>
                    <div style={{ fontSize: 11, letterSpacing: '.12em', textTransform: 'uppercase', color: '#6C82A6' }}>{t.trk.guide}</div>
                    <div style={{ fontFamily: 'Montserrat, sans-serif', fontWeight: 700, fontSize: 20, letterSpacing: '.02em' }}>{shownCode}</div>
                  </div>
                  <span style={{
                    marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 8,
                    padding: '9px 16px', borderRadius: 100,
                    background: 'rgba(8,124,240,.1)', color: '#0768C9',
                    fontSize: 12, fontWeight: 600, letterSpacing: '.06em', textTransform: 'uppercase',
                  }}>{shipment ? (shipStatusLabels[shipment.status] || shipment.status) : (statusLabels[quote?.status] || quote?.status || t.trk.statusVal)}</span>
                </div>
                <div className="grid-c2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1px', background: '#DCE6F5' }}>
                  {trackFacts.map((f, i) => (
                    <div key={i} style={{ background: '#fff', padding: '20px 26px' }}>
                      <div style={{ fontSize: 11, letterSpacing: '.12em', textTransform: 'uppercase', color: '#6C82A6', marginBottom: 6 }}>{f.l}</div>
                      <div style={{ fontSize: 15, fontWeight: 600 }}>{f.v}</div>
                    </div>
                  ))}
                </div>
                <div style={{ padding: 26 }}>
                  <div style={{ fontFamily: 'Montserrat, "Noto Sans SC", sans-serif', fontWeight: 700, fontSize: 16, marginBottom: 20 }}>{t.trk.timelineTitle}</div>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    {timeline.map((s, i) => (
                      <div key={i} style={{ display: 'grid', gridTemplateColumns: '24px 1fr', gap: 16 }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                          <span style={{ width: 14, height: 14, borderRadius: '50%', background: s.dot, border: `3px solid ${s.ring}`, flex: '0 0 auto' }} />
                          <span style={{ flex: 1, width: 2, background: s.line, minHeight: 34 }} />
                        </div>
                        <div style={{ paddingBottom: 18 }}>
                          <div style={{ fontFamily: 'Montserrat, "Noto Sans SC", sans-serif', fontWeight: 600, fontSize: 15, color: s.fg }}>{s.label}</div>
                          <div style={{ fontSize: 13, color: '#6C82A6', marginTop: 3 }}>{s.time} · {s.place}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              {(!shipment || ['delivered', 'entregado', 'entregada'].includes(shipment.status)) && (
              <div style={{ border: '1px solid #DCE6F5', borderRadius: 18, padding: 26, background: '#fff' }}>
                <div style={{ fontFamily: 'Montserrat, "Noto Sans SC", sans-serif', fontWeight: 700, fontSize: 16, marginBottom: 16 }}>{t.trk.proofTitle}</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', border: '1px solid #DCE6F5', borderRadius: 12 }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#087CF0" strokeWidth="1.7"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" /></svg>
                    <span style={{ fontSize: 14, fontWeight: 600, flex: 1 }}>{t.trk.receivedBy}</span>
                    <span style={{ fontSize: 12, color: '#6C82A6' }}>{shipment ? (shipment.received_by || '—') : 'J. González'}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', border: '1px solid #DCE6F5', borderRadius: 12 }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#087CF0" strokeWidth="1.7"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
                    <span style={{ fontSize: 14, fontWeight: 600, flex: 1 }}>{t.trk.deliveredAt}</span>
                    <span style={{ fontSize: 12, color: '#6C82A6' }}>{shipment && shipment.delivered_at ? fmtDate(new Date(shipment.delivered_at)) : (shipment && shipment.updated_at ? fmtDate(new Date(shipment.updated_at)) : t.trk.etaVal)}</span>
                  </div>
                </div>
              </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
