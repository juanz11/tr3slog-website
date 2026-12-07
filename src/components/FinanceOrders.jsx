import React, { useEffect, useMemo, useState } from 'react'
import { api } from '../api'
import { C, FONT_HEAD, FONT_BODY, card } from '../business-portal/tokens.js'

const T = {
  es: {
    loading: 'Cargando estadísticas…',
    error: 'No se pudieron cargar los datos.',
    orders: 'Pedidos realizados', ordersSub: 'Envíos registrados en el sistema.',
    manifests: 'Manifiestos hechos', manifestsSub: 'Manifiestos de ruta creados por operaciones.',
    inTransit: 'En tránsito', delivered: 'Entregados', completedManifests: 'Manifiestos completados',
    salesTotal: 'Ventas registradas', avgTicket: 'Ticket promedio',
    byStatus: 'Pedidos por estado', manifestList: 'Manifiestos realizados',
    salesAnalysis: 'Análisis de ventas', byService: 'Ventas por servicio',
    colsStatus: ['Estado', 'Pedidos', 'Participación'],
    colsService: ['Servicio', 'Pedidos', 'Ventas', 'Ticket prom.'],
    colsManifest: ['Código', 'Estado', 'Conductor', 'Vehículo', 'Tipo', 'Paradas', 'Monto', 'Creado'],
    amount: 'Monto', total: 'Total',
    none: '—', empty: 'Sin datos todavía.',
    prev: 'Anterior', next: 'Siguiente', pageOf: 'Página', of: 'de',
    status: {
      pending: 'Pendiente', in_transit: 'En tránsito', out_for_delivery: 'En reparto',
      delivered: 'Entregado', completed: 'Completado', cancelled: 'Cancelado',
      returned: 'Devuelto', failed_attempt: 'Intento fallido', incident: 'Incidencia',
      cancel_requested: 'Cancelación solicitada', creado: 'Creado', asignado: 'Asignado',
      en_ruta: 'En ruta', completado: 'Completado', transferido: 'Transferido',
    },
    manifestStatus: {
      CREADO: 'Creado', ASIGNADO: 'Asignado', EN_RUTA: 'En ruta',
      EN_SOLICITUD_TRASPASO: 'Solicitud de traspaso', COMPLETADO: 'Completado',
      COMPLETADO_CON_INCIDENCIAS: 'Completado c/ incidencias', TRANSFERIDO: 'Transferido',
    },
    tipo: { masivo: 'Carga masiva', local: 'Local' },
  },
  en: {
    loading: 'Loading statistics…',
    error: 'Could not load data.',
    orders: 'Orders placed', ordersSub: 'Shipments registered in the system.',
    manifests: 'Manifests created', manifestsSub: 'Route manifests created by operations.',
    inTransit: 'In transit', delivered: 'Delivered', completedManifests: 'Completed manifests',
    salesTotal: 'Registered sales', avgTicket: 'Average ticket',
    byStatus: 'Orders by status', manifestList: 'Manifests created',
    salesAnalysis: 'Sales analysis', byService: 'Sales by service',
    colsStatus: ['Status', 'Orders', 'Share'],
    colsService: ['Service', 'Orders', 'Sales', 'Avg. ticket'],
    colsManifest: ['Code', 'Status', 'Driver', 'Vehicle', 'Type', 'Stops', 'Amount', 'Created'],
    amount: 'Amount', total: 'Total',
    none: '—', empty: 'No data yet.',
    prev: 'Previous', next: 'Next', pageOf: 'Page', of: 'of',
    status: {
      pending: 'Pending', in_transit: 'In transit', out_for_delivery: 'Out for delivery',
      delivered: 'Delivered', completed: 'Completed', cancelled: 'Cancelled',
      returned: 'Returned', failed_attempt: 'Failed attempt', incident: 'Incident',
      cancel_requested: 'Cancellation requested', creado: 'Created', asignado: 'Assigned',
      en_ruta: 'In route', completado: 'Completed', transferido: 'Transferred',
    },
    manifestStatus: {
      CREADO: 'Created', ASIGNADO: 'Assigned', EN_RUTA: 'In route',
      EN_SOLICITUD_TRASPASO: 'Transfer requested', COMPLETADO: 'Completed',
      COMPLETADO_CON_INCIDENCIAS: 'Completed w/ incidents', TRANSFERIDO: 'Transferred',
    },
    tipo: { masivo: 'Bulk import', local: 'Local' },
  },
  'zh-CN': {
    loading: '正在加载统计数据…',
    error: '无法加载数据。',
    orders: '已创建订单', ordersSub: '系统中登记的运单。',
    manifests: '已创建运单批次', manifestsSub: '运营创建的路线清单。',
    inTransit: '运输中', delivered: '已送达', completedManifests: '已完成清单',
    salesTotal: '已登记销售额', avgTicket: '平均客单价',
    byStatus: '按状态统计订单', manifestList: '已创建清单',
    salesAnalysis: '销售分析', byService: '按服务统计销售',
    colsStatus: ['状态', '订单数', '占比'],
    colsService: ['服务', '订单数', '销售额', '平均客单价'],
    colsManifest: ['编号', '状态', '司机', '车辆', '类型', '站点', '金额', '创建时间'],
    amount: '金额', total: '合计',
    none: '—', empty: '暂无数据。',
    prev: '上一页', next: '下一页', pageOf: '第', of: '页，共',
    status: {
      pending: '待处理', in_transit: '运输中', out_for_delivery: '派送中',
      delivered: '已送达', completed: '已完成', cancelled: '已取消',
      returned: '已退回', failed_attempt: '派送失败', incident: '异常',
      cancel_requested: '申请取消', creado: '已创建', asignado: '已分配',
      en_ruta: '在途中', completado: '已完成', transferido: '已转移',
    },
    manifestStatus: {
      CREADO: '已创建', ASIGNADO: '已分配', EN_RUTA: '在途中',
      EN_SOLICITUD_TRASPASO: '申请转移', COMPLETADO: '已完成',
      COMPLETADO_CON_INCIDENCIAS: '完成（有异常）', TRANSFERIDO: '已转移',
    },
    tipo: { masivo: '批量导入', local: '本地' },
  },
}

const PAGE_SIZE = 10
const statusKey = (s) => String(s || '').toLowerCase()

function StatCard({ label, value, sub, accent }) {
  return (
    <div style={{ ...card, padding: '18px 20px', borderTop: `3px solid ${accent || C.blue}` }}>
      <div style={{ fontSize: 12, color: C.textSecondary, fontWeight: 600, letterSpacing: '.04em', textTransform: 'uppercase' }}>{label}</div>
      <div style={{ fontFamily: FONT_HEAD, fontWeight: 800, fontSize: 30, marginTop: 6, color: C.navy }}>{value}</div>
      {sub ? <div style={{ fontSize: 12, color: C.textMuted, marginTop: 4 }}>{sub}</div> : null}
    </div>
  )
}

const th = { textAlign: 'left', padding: '10px 14px', fontSize: 11, fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase', color: C.textMuted, borderBottom: `1px solid ${C.border}`, whiteSpace: 'nowrap' }
const td = { padding: '11px 14px', fontSize: 13, color: C.navy, borderBottom: `1px solid ${C.border}`, verticalAlign: 'middle' }
const tdNum = { ...td, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }

function Pagination({ page, pages, onGo, t }) {
  if (pages <= 1) return null
  const nums = []
  const from = Math.max(1, Math.min(page - 2, pages - 4))
  for (let i = from; i <= Math.min(pages, from + 4); i++) nums.push(i)
  const btn = (label, target, disabled, active) => (
    <button key={label} type="button" disabled={disabled} onClick={() => onGo(target)}
      style={{ minWidth: 34, padding: '7px 10px', border: `1px solid ${active ? C.navy : C.border}`, borderRadius: 8, background: active ? C.navy : C.white, color: active ? C.white : C.navy, fontSize: 12, fontWeight: 600, cursor: disabled ? 'default' : 'pointer', opacity: disabled ? .45 : 1, font: 'inherit' }}>
      {label}
    </button>
  )
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '14px', flexWrap: 'wrap' }}>
      {btn(`‹ ${t.prev}`, page - 1, page <= 1)}
      {nums.map(n => btn(n, n, false, n === page))}
      {btn(`${t.next} ›`, page + 1, page >= pages)}
    </div>
  )
}

export default function FinanceOrders({ token, lang }) {
  const t = T[lang] || T.es
  const locale = lang === 'zh-CN' ? 'zh-CN' : lang === 'en' ? 'en-US' : 'es-ES'
  const [shipments, setShipments] = useState([])
  const [manifests, setManifests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [page, setPage] = useState(1)

  useEffect(() => {
    let alive = true
    setLoading(true)
    Promise.allSettled([api.getShipments(token), api.getManifests(token)])
      .then(([s, m]) => {
        if (!alive) return
        if (s.status === 'fulfilled') setShipments(Array.isArray(s.value) ? s.value : (s.value?.data || []))
        if (m.status === 'fulfilled') setManifests(Array.isArray(m.value) ? m.value : (m.value?.data || []))
        if (s.status === 'rejected' && m.status === 'rejected') setError(true)
      })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [token])

  useEffect(() => { setPage(1) }, [manifests.length])

  const money = (n) => '$' + Number(n || 0).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const num = (n) => Number(n || 0).toLocaleString(locale)

  const manifestAmount = (m) => (m.detalles || []).reduce((a, d) => a + (Number(d.pedido?.monto) || 0), 0)

  const stats = useMemo(() => {
    const byStatus = {}
    let salesTotal = 0
    const byService = {}
    shipments.forEach(s => {
      const k = statusKey(s.status) || 'unknown'
      byStatus[k] = (byStatus[k] || 0) + 1
      const amt = Number(s.amount) || 0
      salesTotal += amt
      const svc = s.service_type || 'Otro'
      byService[svc] = byService[svc] || { count: 0, total: 0 }
      byService[svc].count += 1
      byService[svc].total += amt
    })
    const total = shipments.length
    const inTransit = (byStatus['in_transit'] || 0) + (byStatus['out_for_delivery'] || 0) + (byStatus['en_ruta'] || 0)
    const delivered = (byStatus['delivered'] || 0) + (byStatus['completado'] || 0) + (byStatus['completed'] || 0)
    const mByStatus = {}
    manifests.forEach(m => {
      const k = m.estado || 'unknown'
      mByStatus[k] = (mByStatus[k] || 0) + 1
    })
    const mDone = (mByStatus['COMPLETADO'] || 0) + (mByStatus['COMPLETADO_CON_INCIDENCIAS'] || 0)
    const mSales = manifests.reduce((a, m) => a + manifestAmount(m), 0)
    return { byStatus, total, inTransit, delivered, salesTotal, avgTicket: total ? salesTotal / total : 0, byService, manifestsTotal: manifests.length, mDone, mByStatus, mSales }
  }, [shipments, manifests])

  const statusRows = useMemo(() => Object.entries(stats.byStatus)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => ({ k, v, pct: stats.total ? Math.round((v / stats.total) * 100) : 0 })), [stats])

  const serviceRows = useMemo(() => Object.entries(stats.byService)
    .sort((a, b) => b[1].total - a[1].total), [stats])

  const pages = Math.max(1, Math.ceil(manifests.length / PAGE_SIZE))
  const cur = Math.min(page, pages)
  const pageRows = manifests.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE)
  const pageAmount = pageRows.reduce((a, m) => a + manifestAmount(m), 0)

  const label = (map, key) => map[key] || t.status[key] || key
  const fmtDate = (iso) => {
    if (!iso) return t.none
    try { return new Date(iso).toLocaleDateString(locale) } catch (e) { return t.none }
  }

  if (loading) {
    return <div style={{ ...card, padding: '40px 24px', textAlign: 'center', color: C.textSecondary, fontSize: 14 }}>{t.loading}</div>
  }
  if (error) {
    return <div style={{ ...card, padding: '40px 24px', textAlign: 'center', color: C.textSecondary, fontSize: 14 }}>{t.error}</div>
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
        <StatCard label={t.orders} value={num(stats.total)} sub={t.ordersSub} accent={C.blue} />
        <StatCard label={t.inTransit} value={num(stats.inTransit)} accent={C.gold} />
        <StatCard label={t.delivered} value={num(stats.delivered)} accent={C.green} />
        <StatCard label={t.manifests} value={num(stats.manifestsTotal)} sub={t.manifestsSub} accent={C.navy} />
        <StatCard label={t.completedManifests} value={num(stats.mDone)} accent={C.green} />
        <StatCard label={t.salesTotal} value={money(stats.salesTotal)} accent={C.green} />
        <StatCard label={t.avgTicket} value={money(stats.avgTicket)} accent={C.gold} />
      </div>

      <div style={card}>
        <div style={{ padding: '16px 20px', borderBottom: `1px solid ${C.border}`, fontFamily: FONT_HEAD, fontWeight: 700, fontSize: 16 }}>{t.byStatus}</div>
        {statusRows.length === 0 ? (
          <div style={{ padding: '28px 20px', textAlign: 'center', color: C.textSecondary, fontSize: 14 }}>{t.empty}</div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr>{t.colsStatus.map(c => <th key={c} style={th}>{c}</th>)}</tr></thead>
            <tbody>
              {statusRows.map(r => (
                <tr key={r.k}>
                  <td style={td}>{label(t.status, r.k)}</td>
                  <td style={td}><strong>{num(r.v)}</strong></td>
                  <td style={td}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ flex: 1, maxWidth: 220, height: 7, borderRadius: 99, background: C.border, overflow: 'hidden' }}>
                        <div style={{ width: `${r.pct}%`, height: '100%', background: C.blue }} />
                      </div>
                      <span style={{ fontSize: 12, color: C.textSecondary, minWidth: 38 }}>{r.pct}%</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div style={card}>
        <div style={{ padding: '16px 20px', borderBottom: `1px solid ${C.border}`, fontFamily: FONT_HEAD, fontWeight: 700, fontSize: 16 }}>{t.salesAnalysis} · {t.byService}</div>
        {serviceRows.length === 0 ? (
          <div style={{ padding: '28px 20px', textAlign: 'center', color: C.textSecondary, fontSize: 14 }}>{t.empty}</div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr>{t.colsService.map(c => <th key={c} style={c === t.colsService[0] ? th : tdNum}>{c}</th>)}</tr></thead>
            <tbody>
              {serviceRows.map(([svc, d]) => (
                <tr key={svc}>
                  <td style={td}>{svc}</td>
                  <td style={tdNum}>{num(d.count)}</td>
                  <td style={tdNum}><strong>{money(d.total)}</strong></td>
                  <td style={tdNum}>{money(d.count ? d.total / d.count : 0)}</td>
                </tr>
              ))}
              <tr>
                <td style={{ ...td, fontFamily: FONT_HEAD, fontWeight: 700, borderBottom: 'none' }}>{t.total}</td>
                <td style={{ ...tdNum, fontFamily: FONT_HEAD, fontWeight: 700, borderBottom: 'none' }}>{num(stats.total)}</td>
                <td style={{ ...tdNum, fontFamily: FONT_HEAD, fontWeight: 700, borderBottom: 'none' }}>{money(stats.salesTotal)}</td>
                <td style={{ ...tdNum, fontFamily: FONT_HEAD, fontWeight: 700, borderBottom: 'none' }}>{money(stats.avgTicket)}</td>
              </tr>
            </tbody>
          </table>
        )}
      </div>

      <div style={card}>
        <div style={{ padding: '16px 20px', borderBottom: `1px solid ${C.border}`, display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ fontFamily: FONT_HEAD, fontWeight: 700, fontSize: 16 }}>{t.manifestList}</span>
          <span style={{ fontSize: 13, color: C.textSecondary }}>
            {t.total}: <strong style={{ color: C.navy }}>{money(stats.mSales)}</strong>
            {pages > 1 ? ` · ${t.pageOf} ${cur} ${t.of} ${pages}` : ''}
          </span>
        </div>
        {manifests.length === 0 ? (
          <div style={{ padding: '28px 20px', textAlign: 'center', color: C.textSecondary, fontSize: 14 }}>{t.empty}</div>
        ) : (
          <>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 860 }}>
                <thead><tr>{t.colsManifest.map(c => <th key={c} style={th}>{c}</th>)}</tr></thead>
                <tbody>
                  {pageRows.map(m => {
                    const amt = manifestAmount(m)
                    return (
                      <tr key={m.id}>
                        <td style={{ ...td, fontFamily: FONT_HEAD, fontWeight: 700 }}>{m.codigo || `#${m.id}`}</td>
                        <td style={td}>{t.manifestStatus[m.estado] || m.estado || t.none}</td>
                        <td style={td}>{m.chofer?.nombre || t.none}</td>
                        <td style={td}>{m.vehiculo?.placa || m.vehiculo?.nombre || t.none}</td>
                        <td style={td}>{t.tipo[m.tipo] || m.tipo || t.none}</td>
                        <td style={tdNum}>{Array.isArray(m.detalles) ? m.detalles.length : t.none}</td>
                        <td style={tdNum}><strong>{money(amt)}</strong></td>
                        <td style={td}>{fmtDate(m.fechaCreacion)}</td>
                      </tr>
                    )
                  })}
                  {pages > 1 && (
                    <tr>
                      <td style={{ ...td, fontFamily: FONT_HEAD, fontWeight: 700, borderBottom: 'none' }} colSpan={6}>{t.total} · {t.pageOf} {cur}</td>
                      <td style={{ ...tdNum, fontFamily: FONT_HEAD, fontWeight: 700, borderBottom: 'none' }}>{money(pageAmount)}</td>
                      <td style={{ ...td, borderBottom: 'none' }} />
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pagination page={cur} pages={pages} onGo={setPage} t={t} />
          </>
        )}
      </div>
    </div>
  )
}
