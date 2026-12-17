import React from 'react'
import { api } from '../api'
import { usePolling } from './Shared'

const POLL_MS = 30000

const TONES = {
  en_ruta: { bg: '#E3F0FF', fg: '#087CF0' },
  inspeccionando: { bg: '#FFF4DB', fg: '#B07600' },
  llave_pendiente: { bg: '#FFF4DB', fg: '#B07600' },
  bloqueo_seguridad: { bg: '#FDE8E5', fg: '#C0392B' },
  devuelto: { bg: '#E3F5EC', fg: '#137A45' },
  disponible: { bg: '#E3F5EC', fg: '#137A45' },
  sin_actividad: { bg: '#EEF4FC', fg: '#6C82A6' },
}

const STATUS_ORDER = [
  'bloqueo_seguridad',
  'llave_pendiente',
  'inspeccionando',
  'en_ruta',
  'disponible',
  'devuelto',
  'sin_actividad',
]

/** Centro de control: KPIs operativos en vivo + tabla filtrable del estado
 *  de cada chofer (derivado de custodia, inspección, manifiesto y ruta). */
export default function ControlCenter({ app, token }) {
  const t = app.control || {}
  const st = t.statuses || {}
  const it = t.inspections || {}
  const [board, setBoard] = React.useState(null)
  const [inspections, setInspections] = React.useState(null)
  const [openInsp, setOpenInsp] = React.useState(null)
  const [threads, setThreads] = React.useState(null)
  const [chat, setChat] = React.useState(null)
  const [filter, setFilter] = React.useState('all')
  const [query, setQuery] = React.useState('')

  const load = React.useCallback(async () => {
    if (!token) return
    try {
      setBoard(await api.getDispatchBoard(token))
    } catch (_) {}
    try {
      setInspections(await api.getVehicleInspections(token))
    } catch (_) {}
    try {
      setThreads(await api.getMessageThreads(token))
    } catch (_) {}
  }, [token])

  usePolling(load, POLL_MS)

  const kpis = board?.kpis || {}
  const rows = (board?.rows || []).filter((r) => {
    if (filter !== 'all' && r.status_key !== filter) return false
    if (!query) return true
    const q = query.toLowerCase()
    return [r.driver_name, r.driver_code, r.vehicle_label, r.vehicle_plate, r.manifest_code]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q))
  })

  const presentStatuses = STATUS_ORDER.filter(
    (k) => (board?.rows || []).some((r) => r.status_key === k)
  )

  const kpiDefs = [
    { key: 'drivers_assigned', label: t.kpiDrivers, icon: '🚚' },
    { key: 'keys_delivered', label: t.kpiKeys, icon: '🔑' },
    { key: 'pending_inspections', label: t.kpiInspections, icon: '📋' },
    { key: 'vehicles_unavailable', label: t.kpiUnavailable, icon: '⛔' },
  ]

  return (
    <div style={{ marginBottom: 20 }}>
      <div className="app-card-title" style={{ marginBottom: 12 }}>
        {t.title || 'Centro de control'}
      </div>

      <div className="app-kpis" style={{ marginBottom: 16 }}>
        {kpiDefs.map((k) => (
          <div key={k.key} className="app-kpi">
            <div className="app-kpi-label">{k.label}</div>
            <div className="app-kpi-value">{kpis[k.key] ?? '—'}</div>
            <div className="app-kpi-note">{t.liveNote}</div>
          </div>
        ))}
      </div>

      <div className="app-card" style={{ padding: 0 }}>
        <div className="app-card-head" style={{ padding: '16px 22px 0' }}>
          <span className="app-card-title">{t.tableTitle}</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.search}
            style={{
              border: '1px solid #DCE6F5',
              borderRadius: 10,
              padding: '7px 12px',
              fontSize: 13,
              minWidth: 200,
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: '12px 22px 0' }}>
          {['all', ...presentStatuses].map((k) => {
            const tone = k === 'all' ? { bg: '#EEF4FC', fg: '#001B45' } : TONES[k]
            const active = filter === k
            return (
              <button
                key={k}
                onClick={() => setFilter(k)}
                style={{
                  border: `1px solid ${active ? tone.fg : '#DCE6F5'}`,
                  background: active ? tone.bg : '#fff',
                  color: tone.fg,
                  borderRadius: 100,
                  padding: '5px 12px',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {k === 'all' ? t.filterAll : st[k] || k}
              </button>
            )
          })}
        </div>

        <div className="app-table-scroll" style={{ marginTop: 8 }}>
          <div className="app-table" style={{ minWidth: 720 }}>
            <div className="app-table-head" style={{ gridTemplateColumns: '1.4fr 1.1fr 1fr 1fr .8fr' }}>
              <span>{t.colDriver}</span>
              <span>{t.colVehicle}</span>
              <span>{t.colStatus}</span>
              <span>{t.colManifest}</span>
              <span>{t.colHub}</span>
            </div>
            {rows.map((r) => {
              const tone = TONES[r.status_key] || TONES.sin_actividad
              return (
                <div
                  key={r.driver_id}
                  className="app-table-row"
                  style={{ gridTemplateColumns: '1.4fr 1.1fr 1fr 1fr .8fr', cursor: 'default' }}
                >
                  <span className="app-table-id">
                    {r.driver_name}
                    {r.driver_code ? (
                      <span style={{ color: '#8B9DBA', fontWeight: 500 }}> · {r.driver_code}</span>
                    ) : null}
                  </span>
                  <span className="app-table-text">
                    {[r.vehicle_label, r.vehicle_plate].filter(Boolean).join(' · ') || '—'}
                  </span>
                  <span className="app-status" style={{ background: tone.bg, color: tone.fg }}>
                    {st[r.status_key] || r.status_key}
                    {r.status_key === 'llave_pendiente' && r.detail ? ` (${r.detail})` : ''}
                  </span>
                  <span className="app-table-text">{r.manifest_code || '—'}</span>
                  <span className="app-table-text">{r.hub || '—'}</span>
                </div>
              )
            })}
            {!rows.length && (
              <div style={{ padding: '26px 22px', color: '#6C82A6', fontSize: 14 }}>
                {board ? t.empty : '…'}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="app-card" style={{ padding: 0, marginTop: 16 }}>
        <div className="app-card-head" style={{ padding: '16px 22px 0' }}>
          <span className="app-card-title">{t.msgTitle}</span>
          <select
            defaultValue=""
            onChange={(e) => {
              const id = Number(e.target.value)
              if (!id) return
              const row = (board?.rows || []).find((r) => r.driver_id === id)
              setChat({ driver_id: id, driver_name: row?.driver_name || `#${id}` })
              e.target.value = ''
            }}
            style={{
              border: '1px solid #DCE6F5', borderRadius: 10, padding: '7px 12px',
              fontSize: 13, cursor: 'pointer', color: '#001B45', background: '#fff',
            }}
          >
            <option value="">{t.msgPickDriver}</option>
            {(board?.rows || []).map((r) => (
              <option key={r.driver_id} value={r.driver_id}>{r.driver_name}</option>
            ))}
          </select>
        </div>
        <div>
          {(threads || []).map((th) => (
            <div
              key={th.driver_id}
              onClick={() => setChat({ driver_id: th.driver_id, driver_name: th.driver_name })}
              style={{
                display: 'flex', alignItems: 'center', gap: 12, padding: '12px 22px',
                borderBottom: '1px solid #F0F5FB', cursor: 'pointer',
              }}
            >
              <span style={{ flex: '0 0 200px', fontWeight: 700, fontSize: 13, color: '#10233F' }}>
                {th.driver_name || `#${th.driver_id}`}
              </span>
              <span style={{
                flex: 1, fontSize: 13, color: '#6C82A6', overflow: 'hidden',
                textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>
                {th.last_sender === 'ops' ? `${t.msgOps}: ` : ''}{th.last_body}
              </span>
              {th.unread > 0 && (
                <span style={{
                  background: '#C0392B', color: '#fff', borderRadius: 100,
                  padding: '2px 9px', fontSize: 12, fontWeight: 700,
                }}>
                  {th.unread}
                </span>
              )}
              <span style={{ fontSize: 12, color: '#8B9DBA', whiteSpace: 'nowrap' }}>
                {th.last_at ? new Date(th.last_at).toLocaleString() : ''}
              </span>
            </div>
          ))}
          {!threads?.length && (
            <div style={{ padding: '22px', color: '#6C82A6', fontSize: 14 }}>
              {threads ? t.msgEmpty : '…'}
            </div>
          )}
        </div>
      </div>

      <div className="app-card" style={{ padding: 0, marginTop: 16 }}>
        <div className="app-card-head" style={{ padding: '16px 22px 0' }}>
          <span className="app-card-title">{it.title}</span>
        </div>
        <div className="app-table-scroll" style={{ marginTop: 8 }}>
          <div className="app-table" style={{ minWidth: 720 }}>
            <div className="app-table-head" style={{ gridTemplateColumns: '1fr 1.4fr 1.2fr .8fr .8fr .5fr' }}>
              <span>{it.colDate}</span>
              <span>{t.colDriver}</span>
              <span>{t.colVehicle}</span>
              <span>{it.colOdometer}</span>
              <span>{it.colDefects}</span>
              <span></span>
            </div>
            {(inspections || []).map((i) => {
              const defects = (i.items || []).filter((x) => x.status !== 'ok')
              return (
                <div
                  key={i.id}
                  className="app-table-row"
                  style={{ gridTemplateColumns: '1fr 1.4fr 1.2fr .8fr .8fr .5fr' }}
                  onClick={() => setOpenInsp(i)}
                >
                  <span className="app-table-text">
                    {i.submitted_at ? new Date(i.submitted_at).toLocaleString() : '—'}
                  </span>
                  <span className="app-table-id">{i.driver?.name || '—'}</span>
                  <span className="app-table-text">
                    {[i.vehicle?.label, i.vehicle?.plate].filter(Boolean).join(' · ') || '—'}
                  </span>
                  <span className="app-table-text">{i.odometer_start?.toLocaleString() ?? '—'} km</span>
                  <span className="app-table-text">
                    {i.has_critical_defect ? (
                      <span className="app-status" style={{ background: '#FDE8E5', color: '#C0392B' }}>
                        {defects.length} · {it.statuses?.critical || 'Crítico'}
                      </span>
                    ) : defects.length ? (
                      <span className="app-status" style={{ background: '#FFF4DB', color: '#B07600' }}>
                        {defects.length} · {it.statuses?.minor || 'Leve'}
                      </span>
                    ) : (
                      <span className="app-status" style={{ background: '#E3F5EC', color: '#137A45' }}>
                        {it.statuses?.ok || 'OK'}
                      </span>
                    )}
                  </span>
                  <span className="app-table-text" style={{ color: '#087CF0', fontWeight: 600 }}>{it.view}</span>
                </div>
              )
            })}
            {!inspections?.length && (
              <div style={{ padding: '26px 22px', color: '#6C82A6', fontSize: 14 }}>
                {inspections ? it.empty : '…'}
              </div>
            )}
          </div>
        </div>
      </div>

      {openInsp && <InspectionModal insp={openInsp} it={it} onClose={() => setOpenInsp(null)} />}
      {chat && <ChatModal chat={chat} t={t} token={token} onClose={() => setChat(null)} />}
    </div>
  )
}

const ITEM_TONES = {
  ok: { bg: '#E3F5EC', fg: '#137A45' },
  minor: { bg: '#FFF4DB', fg: '#B07600' },
  critical: { bg: '#FDE8E5', fg: '#C0392B' },
}

/** Visor de inspección pre-viaje: 4 fotos, odómetro, checklist de defectos
 *  y firma del chofer. */
function InspectionModal({ insp, it, onClose }) {
  const statuses = it.statuses || {}
  const photos = it.photos || {}
  const itemLabels = it.items || {}
  const photoUrls = insp.photo_urls || {}

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(16,35,63,.45)', zIndex: 100,
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#fff', borderRadius: 16, width: '100%', maxWidth: 760,
          maxHeight: '90vh', overflow: 'auto', boxShadow: '0 20px 60px rgba(0,27,69,.25)',
        }}
      >
        <div style={{
          display: 'flex', alignItems: 'center', gap: 12, padding: '18px 24px',
          borderBottom: '1px solid #E3EAF4', position: 'sticky', top: 0, background: '#fff',
        }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 16, color: '#001B45' }}>
              {[insp.vehicle?.label, insp.vehicle?.plate].filter(Boolean).join(' · ') || '—'}
            </div>
            <div style={{ fontSize: 13, color: '#6C82A6' }}>
              {insp.driver?.name} · {insp.submitted_at ? new Date(insp.submitted_at).toLocaleString() : ''} · {it.colOdometer}: {insp.odometer_start?.toLocaleString() ?? '—'} km
            </div>
          </div>
          {insp.has_critical_defect && (
            <span className="app-status" style={{ background: '#FDE8E5', color: '#C0392B' }}>
              {it.criticalFlag}
            </span>
          )}
          <button
            onClick={onClose}
            style={{
              border: '1px solid #DCE6F5', background: '#fff', borderRadius: 10,
              padding: '7px 14px', fontSize: 13, fontWeight: 600, cursor: 'pointer', color: '#001B45',
            }}
          >
            {it.close}
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, padding: '18px 24px 0' }}>
          {Object.keys(photos).map((key) => (
            <div key={key}>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#6C82A6', marginBottom: 4 }}>{photos[key]}</div>
              {photoUrls[key] ? (
                <img
                  src={photoUrls[key]}
                  alt={photos[key]}
                  style={{ width: '100%', aspectRatio: '4/3', objectFit: 'cover', borderRadius: 10, background: '#EEF4FC' }}
                />
              ) : (
                <div style={{ width: '100%', aspectRatio: '4/3', borderRadius: 10, background: '#EEF4FC' }} />
              )}
            </div>
          ))}
        </div>

        <div style={{ padding: '18px 24px' }}>
          {(insp.items || []).map((x) => {
            const tone = ITEM_TONES[x.status] || ITEM_TONES.ok
            return (
              <div
                key={x.key || x.id}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0',
                  borderBottom: '1px solid #F0F5FB',
                }}
              >
                <span style={{ flex: 1, fontSize: 13, color: '#001B45' }}>{itemLabels[x.key] || x.key}</span>
                {x.note ? <span style={{ fontSize: 12, color: '#6C82A6' }}>{x.note}</span> : null}
                <span className="app-status" style={{ background: tone.bg, color: tone.fg }}>
                  {statuses[x.status] || x.status}
                </span>
              </div>
            )
          })}
        </div>

        <div style={{ padding: '0 24px 22px' }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#6C82A6', marginBottom: 6 }}>{it.signature}</div>
          {insp.signature?.url ? (
            <img
              src={insp.signature.url}
              alt={it.signature}
              style={{ maxWidth: 260, border: '1px solid #E3EAF4', borderRadius: 10, background: '#fff' }}
            />
          ) : (
            <span style={{ fontSize: 13, color: '#6C82A6' }}>{it.noSignature}</span>
          )}
        </div>
      </div>
    </div>
  )
}

/** Hilo de mensajería Operations ↔ chofer, con polling corto. */
function ChatModal({ chat, t, token, onClose }) {
  const [messages, setMessages] = React.useState([])
  const [body, setBody] = React.useState('')
  const [sending, setSending] = React.useState(false)
  const listRef = React.useRef(null)

  const load = React.useCallback(async () => {
    try {
      setMessages(await api.getDriverMessages(chat.driver_id, token))
      api.markDriverThreadRead(chat.driver_id, token).catch(() => {})
    } catch (_) {}
  }, [chat.driver_id, token])

  React.useEffect(() => {
    load()
    const id = setInterval(load, 10000)
    return () => clearInterval(id)
  }, [load])

  React.useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages.length])

  const send = async () => {
    const text = body.trim()
    if (!text || sending) return
    setSending(true)
    try {
      await api.sendDriverMessage(chat.driver_id, text, token)
      setBody('')
      await load()
    } catch (_) {}
    setSending(false)
  }

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(16,35,63,.45)', zIndex: 100,
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#fff', borderRadius: 16, width: '100%', maxWidth: 520,
          maxHeight: '80vh', display: 'flex', flexDirection: 'column',
          boxShadow: '0 20px 60px rgba(0,27,69,.25)', overflow: 'hidden',
        }}
      >
        <div style={{
          display: 'flex', alignItems: 'center', padding: '16px 20px',
          borderBottom: '1px solid #E3EAF4',
        }}>
          <span style={{ flex: 1, fontWeight: 700, fontSize: 15, color: '#001B45' }}>
            {chat.driver_name}
          </span>
          <button
            onClick={onClose}
            style={{
              border: '1px solid #DCE6F5', background: '#fff', borderRadius: 10,
              padding: '6px 12px', fontSize: 13, fontWeight: 600, cursor: 'pointer', color: '#001B45',
            }}
          >
            {t.inspections?.close || '×'}
          </button>
        </div>

        <div ref={listRef} style={{ flex: 1, overflowY: 'auto', padding: '14px 20px', minHeight: 200 }}>
          {messages.map((m) => {
            const mine = m.sender_kind === 'ops'
            return (
              <div key={m.id} style={{ display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start', marginBottom: 8 }}>
                <div style={{
                  maxWidth: '78%', padding: '9px 13px', borderRadius: 14, fontSize: 13.5,
                  background: mine ? '#0A4E96' : '#EEF4FC',
                  color: mine ? '#fff' : '#10233F',
                  borderBottomRightRadius: mine ? 4 : 14,
                  borderBottomLeftRadius: mine ? 14 : 4,
                }}>
                  <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{m.body}</div>
                  <div style={{ fontSize: 10.5, opacity: 0.7, marginTop: 3, textAlign: 'right' }}>
                    {m.created_at ? new Date(m.created_at).toLocaleTimeString() : ''}
                  </div>
                </div>
              </div>
            )
          })}
          {!messages.length && (
            <div style={{ color: '#6C82A6', fontSize: 13, padding: '18px 0', textAlign: 'center' }}>{t.msgEmpty}</div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, padding: '12px 16px', borderTop: '1px solid #E3EAF4' }}>
          <input
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') send() }}
            placeholder={t.msgPh}
            style={{
              flex: 1, border: '1px solid #DCE6F5', borderRadius: 10,
              padding: '9px 12px', fontSize: 13.5, outline: 'none',
            }}
          />
          <button
            onClick={send}
            disabled={sending || !body.trim()}
            style={{
              border: 'none', background: '#0A4E96', color: '#fff', borderRadius: 10,
              padding: '9px 18px', fontSize: 13.5, fontWeight: 700,
              cursor: sending || !body.trim() ? 'default' : 'pointer',
              opacity: sending || !body.trim() ? 0.55 : 1,
            }}
          >
            {t.msgSend}
          </button>
        </div>
      </div>
    </div>
  )
}
