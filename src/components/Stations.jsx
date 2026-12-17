import React from 'react'
import { api } from '../api'

const inputSm = {
  padding: '9px 10px', borderRadius: 9, border: '1.5px solid #D8E2EF',
  fontSize: 13, color: '#10233F', background: '#fff', outline: 'none', width: '100%',
}

const STATUS_TONES = {
  available: { bg: 'rgba(19,122,69,.12)', fg: '#0F5F36' },
  occupied: { bg: 'rgba(8,124,240,.1)', fg: '#0768C9' },
  security_blocked: { bg: 'rgba(192,57,43,.1)', fg: '#A93226' },
}

const TYPE_TONES = {
  key: { bg: 'rgba(217,154,0,.16)', fg: '#8A6300' },
  mailbox: { bg: 'rgba(8,124,240,.1)', fg: '#0768C9' },
}

const CLOSED_MANI = ['COMPLETADO', 'COMPLETADO_CON_INCIDENCIAS', 'TRANSFERIDO']
const COMP_STATUSES = ['available', 'occupied', 'security_blocked']

const thStyle = { padding: '8px 12px', fontSize: 11, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: '#6C82A6', textAlign: 'left', borderBottom: '1px solid #E3EAF4' }
const tdStyle = { padding: '10px 12px', borderBottom: '1px solid #EDF2F8', fontSize: 13, verticalAlign: 'middle' }
const btnSm = {
  padding: '6px 12px', borderRadius: 8, border: '1px solid #D8E2EF',
  background: '#fff', color: '#4A5D7E', fontSize: 12, fontWeight: 700, cursor: 'pointer',
}
const badge = (tone) => ({
  display: 'inline-block', padding: '3px 10px', borderRadius: 100, fontSize: 12, fontWeight: 700,
  background: tone.bg, color: tone.fg,
})

function CompartmentRow({ comp, station, d, units, routes, drivers, token, busy, onStatus, onLink, onRemove }) {
  const [codeOpen, setCodeOpen] = React.useState(false)
  const [codeDriver, setCodeDriver] = React.useState('')
  const [issued, setIssued] = React.useState(null)
  const [codeMsg, setCodeMsg] = React.useState('')
  const [codeBusy, setCodeBusy] = React.useState(false)

  const issue = async () => {
    if (!codeDriver) return
    setCodeBusy(true)
    try {
      setIssued(await api.issueAccessCode(comp.id, { driver_id: codeDriver }, token))
      setCodeMsg('')
    } catch (e) {
      setIssued(null)
      setCodeMsg(e?.message || 'Error')
    } finally {
      setCodeBusy(false)
    }
  }

  const revoke = async () => {
    setCodeBusy(true)
    try {
      const r = await api.revokeAccessCodes(comp.id, token)
      setIssued(null)
      setCodeMsg((d.codeRevoked || '{n} revoked').replace('{n}', r.revoked ?? 0))
    } catch (e) {
      setCodeMsg(e?.message || 'Error')
    } finally {
      setCodeBusy(false)
    }
  }
  const [blockReason, setBlockReason] = React.useState('')
  const [blocking, setBlocking] = React.useState(false)
  const isKey = station.type === 'key'
  const linkValue = isKey ? (comp.vehicle_id || '') : (comp.manifest_id || '')
  const options = isKey ? units : routes
  const currentMissing = linkValue && !options.some((o) => o.id === linkValue)

  const changeStatus = (value) => {
    if (value === 'security_blocked') { setBlocking(true); setBlockReason(comp.blocked_reason || ''); return }
    onStatus(comp, { status: value })
  }

  const confirmBlock = () => {
    if (!blockReason.trim()) return
    onStatus(comp, { status: 'security_blocked', blocked_reason: blockReason.trim() })
    setBlocking(false)
  }

  return (
    <>
    <tr>
      <td style={tdStyle}><span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#10233F' }}>{comp.label}</span></td>
      <td style={tdStyle}>
        {blocking ? (
          <span style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              placeholder={d.blockedPh}
              style={{ ...inputSm, flex: '1 1 160px', width: 'auto' }}
            />
            <button onClick={confirmBlock} disabled={busy === comp.id || !blockReason.trim()} style={{ ...btnSm, border: 'none', background: '#A93226', color: '#fff' }}>{d.confirmBlock}</button>
            <button onClick={() => setBlocking(false)} style={btnSm}>{d.cancel}</button>
          </span>
        ) : (
          <span style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <select
              value={comp.status}
              disabled={busy === comp.id}
              onChange={(e) => changeStatus(e.target.value)}
              style={{ ...inputSm, width: 'auto', padding: '6px 8px', cursor: 'pointer', fontWeight: 600, color: (STATUS_TONES[comp.status] || STATUS_TONES.available).fg }}
            >
              {COMP_STATUSES.map((s) => <option key={s} value={s}>{(d.statuses || {})[s] || s}</option>)}
            </select>
            {comp.status === 'security_blocked' && comp.blocked_reason && (
              <span style={{ fontSize: 12, color: '#A93226' }}>{comp.blocked_reason}</span>
            )}
          </span>
        )}
      </td>
      <td style={tdStyle}>
        <select
          value={linkValue}
          disabled={busy === comp.id}
          onChange={(e) => onLink(comp, isKey ? { vehicle_id: e.target.value || null } : { manifest_id: e.target.value || null })}
          style={{ ...inputSm, width: 'auto', minWidth: 180, padding: '6px 8px', cursor: 'pointer' }}
        >
          <option value="">{d.noLink}</option>
          {currentMissing && <option value={linkValue}>{isKey ? (comp.vehicle?.plate || `#${linkValue}`) : (comp.manifest?.code || `#${linkValue}`)}</option>}
          {options.map((o) => <option key={o.id} value={o.id}>{o.text}</option>)}
        </select>
      </td>
      <td style={{ ...tdStyle, textAlign: 'right' }}>
        <span style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <button onClick={() => { setCodeOpen(true); setIssued(null); setCodeMsg('') }} style={{ ...btnSm, border: '1px solid #0A4E96', color: '#0A4E96' }}>{d.issueCode}</button>
          <button onClick={revoke} disabled={codeBusy} style={{ ...btnSm, border: '1px solid #B07600', color: '#B07600' }}>{d.revokeCodes}</button>
          <button onClick={() => onRemove(comp)} disabled={busy === comp.id} style={{ ...btnSm, border: '1px solid #E3B8B1', color: '#A93226' }}>{d.remove}</button>
        </span>
      </td>
    </tr>
    {codeOpen && (
      <tr>
        <td colSpan={4} style={{ ...tdStyle, background: '#F6F9FE' }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: '#10233F' }}>{d.codeTitle} · {comp.label}</span>
            <select
              value={codeDriver}
              onChange={(e) => setCodeDriver(e.target.value)}
              style={{ ...inputSm, width: 'auto', minWidth: 200, padding: '6px 8px', cursor: 'pointer' }}
            >
              <option value="">{d.codeDriverPh}</option>
              {(drivers || []).map((dr) => <option key={dr.id} value={dr.id}>{dr.text}</option>)}
            </select>
            <button onClick={issue} disabled={codeBusy || !codeDriver} style={{ ...btnSm, border: 'none', background: '#0A4E96', color: '#fff' }}>{d.codeIssue}</button>
            <button onClick={() => setCodeOpen(false)} style={btnSm}>{d.close}</button>
          </div>
          {issued && (
            <div style={{ marginTop: 10, display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12.5, fontWeight: 700, color: '#137A45' }}>{d.codeIssued}</span>
              <span style={{ fontSize: 13, color: '#10233F' }}>{d.codePin}: <b style={{ fontFamily: 'monospace', fontSize: 16 }}>{issued.pin}</b></span>
              <span style={{ fontSize: 13, color: '#10233F', fontFamily: 'monospace', wordBreak: 'break-all' }}>{d.codeQr}: {issued.qr_payload}</span>
              {issued.expires_at && <span style={{ fontSize: 12, color: '#8B9DBA' }}>{d.codeExpires}: {new Date(issued.expires_at).toLocaleString()}</span>}
            </div>
          )}
          {codeMsg && <div style={{ marginTop: 8, fontSize: 12.5, color: '#B07600' }}>{codeMsg}</div>}
        </td>
      </tr>
    )}
    </>
  )
}

export default function Stations({ app, token }) {
  const d = app.stations || {}
  const [stations, setStations] = React.useState([])
  const [zones, setZones] = React.useState([])
  const [units, setUnits] = React.useState([])
  const [driverList, setDriverList] = React.useState([])
  const [routes, setRoutes] = React.useState([])
  const [loading, setLoading] = React.useState(true)
  const [busy, setBusy] = React.useState(null)
  const [error, setError] = React.useState('')
  const [editing, setEditing] = React.useState(null)
  const [hubFilter, setHubFilter] = React.useState('')
  const [form, setForm] = React.useState({ code: '', name: '', type: 'key', hub: '' })
  const [newComp, setNewComp] = React.useState({})

  const load = React.useCallback(() => {
    setLoading(true)
    api.getStations(token)
      .then((data) => setStations(Array.isArray(data) ? data : data.data || []))
      .catch(() => setStations([]))
      .finally(() => setLoading(false))
  }, [token])

  React.useEffect(() => { load() }, [load])

  React.useEffect(() => {
    if (!token) return
    api.getZones(token)
      .then((data) => setZones((data.zones || []).filter((z) => z.is_active)))
      .catch(() => setZones([]))
    api.getDrivers(token)
      .then((data) => {
        const raw = Array.isArray(data) ? data : data.data || []
        setDriverList(raw.map((drv) => ({
          id: drv.user_id || drv.id,
          text: [drv.name || drv.n, drv.user_id || drv.id].filter(Boolean).join(' · '),
        })))
        const list = raw
          .flatMap((drv) => (drv.vehicles || []).map((v) => ({
            id: v.id,
            text: [v.label, v.plate].filter(Boolean).join(' · ') || `#${v.id}`,
          })))
        setUnits(list)
      })
      .catch(() => setUnits([]))
    api.getManifests(token)
      .then((data) => {
        const list = (Array.isArray(data) ? data : data.data || [])
          .filter((m) => !CLOSED_MANI.includes(m.estado))
          .map((m) => ({ id: m.id, text: `${m.codigo} · ${m.estado}` }))
        setRoutes(list)
      })
      .catch(() => setRoutes([]))
  }, [token])

  const patchStation = (updated) => {
    setStations((list) => list.map((s) => (s.id === updated.id ? { ...s, ...updated } : s)))
  }

  const patchCompartment = (stationId, comp) => {
    setStations((list) => list.map((s) => s.id !== stationId ? s : {
      ...s,
      compartments: (s.compartments || []).map((c) => (c.id === comp.id ? { ...c, ...comp } : c)),
    }))
  }

  const submit = async () => {
    if (!form.code.trim() || !form.name.trim() || !form.type) { setError(d.errFields || 'Complete los campos.'); return }
    setBusy('form')
    setError('')
    try {
      if (editing) {
        const updated = await api.updateStation(editing.id, { ...form }, token)
        patchStation(updated)
        cancelEdit()
      } else {
        await api.createStation({ ...form, active: true }, token)
        setForm({ code: '', name: '', type: 'key', hub: '' })
        load()
      }
    } catch (e) {
      const taken = e?.errors?.code || /unique|taken/i.test(e.message || '')
      setError(taken ? (d.errCodeTaken || 'Ese código ya está registrado.') : (e.message || 'Error'))
    } finally {
      setBusy(null)
    }
  }

  const startEdit = (s) => {
    setEditing(s)
    setError('')
    setForm({ code: s.code || '', name: s.name || '', type: s.type || 'key', hub: s.hub || '' })
  }

  const cancelEdit = () => {
    setEditing(null)
    setError('')
    setForm({ code: '', name: '', type: 'key', hub: '' })
  }

  const toggle = async (s) => {
    setBusy(s.id)
    try {
      const updated = await api.updateStation(s.id, { active: !s.active }, token)
      patchStation(updated)
    } catch (e) {
      alert(e.message || 'Error')
    } finally {
      setBusy(null)
    }
  }

  const removeStation = async (s) => {
    if (!window.confirm(d.confirmRemove || '¿Eliminar esta estación y sus compartimentos?')) return
    setBusy(s.id)
    try {
      await api.deleteStation(s.id, token)
      setStations((list) => list.filter((x) => x.id !== s.id))
    } catch (e) {
      alert(e.message || 'Error')
    } finally {
      setBusy(null)
    }
  }

  const addComp = async (s) => {
    const label = (newComp[s.id] || '').trim()
    if (!label) return
    setBusy(`comp-${s.id}`)
    try {
      const comp = await api.createCompartment(s.id, { label, status: 'available' }, token)
      setStations((list) => list.map((x) => x.id !== s.id ? x : { ...x, compartments: [...(x.compartments || []), comp] }))
      setNewComp((m) => ({ ...m, [s.id]: '' }))
    } catch (e) {
      alert(e.message || 'Error')
    } finally {
      setBusy(null)
    }
  }

  const updateComp = async (comp, data) => {
    setBusy(comp.id)
    try {
      const updated = await api.updateCompartment(comp.id, data, token)
      patchCompartment(comp.station_id, updated)
    } catch (e) {
      alert(e?.errors?.blocked_reason?.[0] || e.message || 'Error')
    } finally {
      setBusy(null)
    }
  }

  const removeComp = async (comp) => {
    if (!window.confirm(d.confirmRemoveComp || '¿Eliminar este compartimento?')) return
    setBusy(comp.id)
    try {
      await api.deleteCompartment(comp.id, token)
      setStations((list) => list.map((s) => s.id !== comp.station_id ? s : {
        ...s,
        compartments: (s.compartments || []).filter((c) => c.id !== comp.id),
      }))
    } catch (e) {
      alert(e.message || 'Error')
    } finally {
      setBusy(null)
    }
  }

  const hubs = React.useMemo(() => {
    const set = new Set(stations.map((s) => s.hub).filter(Boolean))
    return [...set].sort()
  }, [stations])

  const visible = React.useMemo(() => {
    const list = hubFilter ? stations.filter((s) => (s.hub || '') === hubFilter) : stations
    const byHub = {}
    list.forEach((s) => {
      const k = s.hub || '—'
      ;(byHub[k] = byHub[k] || []).push(s)
    })
    return Object.entries(byHub).sort((a, b) => a[0].localeCompare(b[0]))
  }, [stations, hubFilter])

  return (
    <div>
      <div style={{ marginBottom: 18 }}>
        <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#10233F' }}>{d.title || 'Estaciones'}</h2>
        <p style={{ margin: '4px 0 0', fontSize: 13, color: '#6C82A6' }}>{d.sub}</p>
      </div>

      <div style={{ background: '#fff', borderRadius: 14, border: '1px solid #E3EAF4', padding: 18, marginBottom: 16 }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: '#10233F', marginBottom: 12 }}>{editing ? d.editTitle : d.addTitle}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
          <div>
            <div style={{ fontSize: 11.5, color: '#6C82A6', fontWeight: 600, marginBottom: 5 }}>{d.code}</div>
            <input value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} placeholder={d.codePh} style={inputSm} />
          </div>
          <div>
            <div style={{ fontSize: 11.5, color: '#6C82A6', fontWeight: 600, marginBottom: 5 }}>{d.name}</div>
            <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder={d.namePh} style={inputSm} />
          </div>
          <div>
            <div style={{ fontSize: 11.5, color: '#6C82A6', fontWeight: 600, marginBottom: 5 }}>{d.type}</div>
            <select value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))} style={inputSm}>
              <option value="key">{(d.types || {}).key || 'Llaves'}</option>
              <option value="mailbox">{(d.types || {}).mailbox || 'Buzón'}</option>
            </select>
          </div>
          <div>
            <div style={{ fontSize: 11.5, color: '#6C82A6', fontWeight: 600, marginBottom: 5 }}>{d.hub}</div>
            <select value={form.hub} onChange={(e) => setForm((f) => ({ ...f, hub: e.target.value }))} style={inputSm}>
              <option value="">{d.hubPh}</option>
              {form.hub && !zones.some((z) => z.name === form.hub) && <option value={form.hub}>{form.hub}</option>}
              {zones.map((z) => <option key={z.id} value={z.name}>{z.name}</option>)}
            </select>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 14 }}>
          <button
            onClick={submit}
            disabled={busy === 'form'}
            style={{
              padding: '9px 18px', borderRadius: 9, border: 'none',
              background: '#0A4E96', color: '#fff', fontSize: 13, fontWeight: 700,
              cursor: busy === 'form' ? 'wait' : 'pointer', opacity: busy === 'form' ? .6 : 1,
            }}
          >{editing ? (busy === 'form' ? d.saving : d.save) : (busy === 'form' ? d.adding : d.add)}</button>
          {editing && (
            <button onClick={cancelEdit} style={{ ...btnSm, padding: '9px 18px' }}>{d.cancel}</button>
          )}
          {error && <span style={{ fontSize: 12.5, color: '#A93226', fontWeight: 600 }}>{error}</span>}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: '#6C82A6', textTransform: 'uppercase', letterSpacing: '.08em' }}>{d.hub}</span>
        <select value={hubFilter} onChange={(e) => setHubFilter(e.target.value)} style={{ ...inputSm, width: 'auto' }}>
          <option value="">{d.allHubs}</option>
          {hubs.map((h) => <option key={h} value={h}>{h}</option>)}
        </select>
      </div>

      {loading ? (
        <div style={{ padding: 32, textAlign: 'center', color: '#6C82A6', fontSize: 13, background: '#fff', borderRadius: 14, border: '1px solid #E3EAF4' }}>…</div>
      ) : visible.length === 0 ? (
        <div style={{ padding: 32, textAlign: 'center', color: '#6C82A6', fontSize: 13, background: '#fff', borderRadius: 14, border: '1px solid #E3EAF4' }}>{d.empty}</div>
      ) : visible.map(([hub, list]) => (
        <div key={hub} style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: '.1em', textTransform: 'uppercase', color: '#6C82A6', marginBottom: 8 }}>{hub}</div>
          {list.map((s) => (
            <div key={s.id} style={{ background: '#fff', borderRadius: 14, border: '1px solid #E3EAF4', overflow: 'hidden', marginBottom: 12, opacity: s.active ? 1 : .65 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 18px', borderBottom: '1px solid #EDF2F8', flexWrap: 'wrap' }}>
                <span style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: 14, color: '#10233F' }}>{s.code}</span>
                <span style={badge(TYPE_TONES[s.type] || TYPE_TONES.key)}>{(d.types || {})[s.type] || s.type}</span>
                <span style={{ fontWeight: 700, fontSize: 13, color: '#10233F' }}>{s.name}</span>
                <span style={badge(s.active ? STATUS_TONES.available : { bg: 'rgba(108,130,166,.14)', fg: '#4A5D7E' })}>{s.active ? d.active : d.inactive}</span>
                <span style={{ fontSize: 12, color: '#8B9DBA' }}>{(d.compCount || '{n} compartimentos').replace('{n}', (s.compartments || []).length)}</span>
                <span style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
                  <button onClick={() => startEdit(s)} disabled={busy === s.id} style={{ ...btnSm, color: '#0768C9' }}>{d.edit}</button>
                  <button onClick={() => toggle(s)} disabled={busy === s.id} style={btnSm}>{s.active ? d.deactivate : d.activate}</button>
                  <button onClick={() => removeStation(s)} disabled={busy === s.id} style={{ ...btnSm, border: '1px solid #E3B8B1', color: '#A93226' }}>{d.remove}</button>
                </span>
              </div>

              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>{d.colLabel}</th>
                    <th style={thStyle}>{d.colStatus}</th>
                    <th style={thStyle}>{s.type === 'key' ? d.colUnit : d.colRoute}</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}></th>
                  </tr>
                </thead>
                <tbody>
                  {(s.compartments || []).map((c) => (
                    <CompartmentRow
                      key={c.id}
                      comp={c}
                      station={s}
                      d={d}
                      units={units}
                      routes={routes}
                      drivers={driverList}
                      token={token}
                      busy={busy}
                      onStatus={updateComp}
                      onLink={updateComp}
                      onRemove={removeComp}
                    />
                  ))}
                  <tr>
                    <td style={tdStyle}>
                      <input
                        value={newComp[s.id] || ''}
                        onChange={(e) => setNewComp((m) => ({ ...m, [s.id]: e.target.value }))}
                        placeholder={d.compPh}
                        style={{ ...inputSm, maxWidth: 140 }}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addComp(s) } }}
                      />
                    </td>
                    <td style={tdStyle} colSpan={3}>
                      <button onClick={() => addComp(s)} disabled={busy === `comp-${s.id}` || !(newComp[s.id] || '').trim()} style={{ ...btnSm, border: '1.5px solid #0A4E96', color: '#0A4E96' }}>+ {d.addComp}</button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
