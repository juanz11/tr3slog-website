import React from 'react'
import { api } from '../api'
import { Pagination, usePagination } from './Shared'

const T = {
  es: {
    title: 'Cargas masivas',
    sub: 'Archivos Excel/CSV que subieron los clientes corporativos y los destinos importados.',
    cols: ['Fecha', 'Cliente corporativo', 'Archivo', 'Filas', 'Importados', 'Fallidos', 'Estado', ''],
    empty: 'Aún no hay cargas masivas registradas.',
    loading: 'Cargando…',
    destTitle: 'Destinos importados',
    destCols: ['Guía', 'Destinatario', 'Destino', 'Estado'],
    noShipments: 'Sin envíos registrados en este lote.',
    status: { processing: 'Procesando', done: 'Completada', done_with_errors: 'Con errores', failed: 'Fallida' },
    statuses: { pending: 'Pendiente', assigned: 'Asignado', in_transit: 'En tránsito', in_hub: 'En hub', out_for_delivery: 'En ruta de entrega', delivered: 'Entregada', failed_attempt: 'Intento fallido', returned: 'Devuelto', cancelled: 'Cancelado', incident: 'Incidencia', cancel_requested: 'Cancelación solicitada' },
    detail: 'Ver destinos',
    hide: 'Ocultar',
    count: (n) => `${n} carga(s)`,
  },
  en: {
    title: 'Bulk imports',
    sub: 'Excel/CSV files uploaded by corporate clients and their imported destinations.',
    cols: ['Date', 'Corporate client', 'File', 'Rows', 'Imported', 'Failed', 'Status', ''],
    empty: 'No bulk imports recorded yet.',
    loading: 'Loading…',
    destTitle: 'Imported destinations',
    destCols: ['Tracking', 'Recipient', 'Destination', 'Status'],
    noShipments: 'No shipments recorded in this batch.',
    status: { processing: 'Processing', done: 'Completed', done_with_errors: 'With errors', failed: 'Failed' },
    statuses: { pending: 'Pending', assigned: 'Assigned', in_transit: 'In transit', in_hub: 'In hub', out_for_delivery: 'Out for delivery', delivered: 'Delivered', failed_attempt: 'Failed attempt', returned: 'Returned', cancelled: 'Cancelled', incident: 'Incident', cancel_requested: 'Cancel requested' },
    detail: 'View destinations',
    hide: 'Hide',
    count: (n) => `${n} import(s)`,
  },
  'zh-CN': {
    title: '批量导入',
    sub: '企业客户上传的 Excel/CSV 文件及其导入的目的地。',
    cols: ['日期', '企业客户', '文件', '行数', '已导入', '失败', '状态', ''],
    empty: '暂无批量导入记录。',
    loading: '加载中…',
    destTitle: '导入的目的地',
    destCols: ['运单号', '收件人', '目的地', '状态'],
    noShipments: '此批次没有货件记录。',
    status: { processing: '处理中', done: '已完成', done_with_errors: '有错误', failed: '失败' },
    statuses: { pending: '待处理', assigned: '已分配', in_transit: '运输中', in_hub: '已到枢纽', out_for_delivery: '派送中', delivered: '已送达', failed_attempt: '派送失败', returned: '已退回', cancelled: '已取消', incident: '异常', cancel_requested: '已申请取消' },
    detail: '查看目的地',
    hide: '收起',
    count: (n) => `${n} 条记录`,
  },
}

const STATUS_TONE = {
  processing: { bg: 'rgba(217,154,0,.12)', fg: '#8A6300' },
  done: { bg: 'rgba(19,122,69,.12)', fg: '#0F5F36' },
  done_with_errors: { bg: 'rgba(217,154,0,.12)', fg: '#8A6300' },
  failed: { bg: 'rgba(192,57,43,.1)', fg: '#A93226' },
}

const thStyle = { padding: '12px 16px', textAlign: 'left', fontSize: 11.5, letterSpacing: '.08em', textTransform: 'uppercase', color: '#6C82A6', background: '#F6F9FD', whiteSpace: 'nowrap' }
const tdStyle = { padding: '13px 16px', fontSize: 13, borderTop: '1px solid #EDF2F8', verticalAlign: 'top' }

export default function BulkImports({ token, lang, canSeeAll = false }) {
  const d = T[lang] || T.es
  const locale = lang === 'zh-CN' ? 'zh-CN' : lang === 'en' ? 'en-US' : 'es-ES'
  const fmt = (date) => {
    if (!date) return '—'
    const dt = new Date(date)
    return isNaN(dt.getTime()) ? '—' : dt.toLocaleString(locale, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  }

  const [rows, setRows] = React.useState([])
  const [loading, setLoading] = React.useState(true)
  const [openId, setOpenId] = React.useState(null)

  React.useEffect(() => {
    if (!token) return
    api.getBulkImports(token)
      .then((data) => setRows(Array.isArray(data) ? data : data.data || []))
      .catch(() => setRows([]))
      .finally(() => setLoading(false))
  }, [token])

  const pager = usePagination(rows, 10, `${rows.length}`)
  const pageItems = pager.pageItems

  const shipStatus = (s) => d.statuses[s.status] || s.status || '—'

  return (
    <div style={{ width: '100%' }}>
      <div style={{ display: 'flex', gap: 4, marginBottom: 14 }}>
        <span style={{ width: 24, height: 5, background: '#D99A00', transform: 'skewX(-24deg)' }}></span>
        <span style={{ width: 9, height: 5, background: '#087CF0', transform: 'skewX(-24deg)' }}></span>
      </div>
      <h1 style={{ fontFamily: 'Montserrat, "Noto Sans SC", sans-serif', fontWeight: 800, fontSize: 30, letterSpacing: '-.02em', margin: '0 0 6px', color: '#001B45' }}>{d.title}</h1>
      <p style={{ margin: '0 0 20px', color: '#6C82A6', fontSize: 14, maxWidth: 720 }}>{d.sub}</p>

      <div style={{ background: '#fff', borderRadius: 14, border: '1px solid #E3EAF4', overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 32, textAlign: 'center', color: '#6C82A6', fontSize: 13 }}>{d.loading}</div>
        ) : rows.length === 0 ? (
          <div style={{ padding: 32, textAlign: 'center', color: '#6C82A6', fontSize: 13 }}>{d.empty}</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 860 }}>
              <thead>
                <tr>{d.cols.map((c) => <th key={c} style={thStyle}>{c}</th>)}</tr>
              </thead>
              <tbody>
                {pageItems.map((b) => {
                  const tone = STATUS_TONE[b.status] || STATUS_TONE.done
                  const isOpen = openId === b.id
                  const ships = b.shipments || []
                  return (
                    <React.Fragment key={b.id}>
                      <tr>
                        <td style={tdStyle}>{fmt(b.created_at)}</td>
                        <td style={tdStyle}>
                          <div style={{ fontWeight: 700, color: '#10233F' }}>{b.company?.name || b.user?.name || '—'}</div>
                          <div style={{ fontSize: 11.5, color: '#8B9DBA' }}>{b.user?.email || ''}</div>
                        </td>
                        <td style={{ ...tdStyle, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12 }}>{b.filename || '—'}</td>
                        <td style={tdStyle}>{b.total_rows ?? '—'}</td>
                        <td style={{ ...tdStyle, color: '#0F5F36', fontWeight: 700 }}>{b.created_count ?? 0}</td>
                        <td style={{ ...tdStyle, color: b.failed_count ? '#A93226' : '#8B9DBA', fontWeight: b.failed_count ? 700 : 400 }}>{b.failed_count ?? 0}</td>
                        <td style={tdStyle}>
                          <span style={{ display: 'inline-block', padding: '3px 10px', borderRadius: 100, background: tone.bg, color: tone.fg, fontSize: 11.5, fontWeight: 700 }}>{d.status[b.status] || b.status}</span>
                        </td>
                        <td style={tdStyle}>
                          <button
                            onClick={() => setOpenId(isOpen ? null : b.id)}
                            style={{ padding: '7px 14px', borderRadius: 8, border: '1px solid #D8E2EF', background: '#fff', color: '#0768C9', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}
                          >{isOpen ? d.hide : d.detail}</button>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr>
                          <td colSpan={d.cols.length} style={{ padding: 0, background: '#F8FBFF', borderTop: '1px solid #EDF2F8' }}>
                            <div style={{ padding: '14px 24px 18px' }}>
                              <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: '#6C82A6', marginBottom: 10 }}>{d.destTitle}</div>
                              {ships.length === 0 ? (
                                <div style={{ fontSize: 12.5, color: '#8B9DBA' }}>{d.noShipments}</div>
                              ) : (
                                <table style={{ width: '100%', borderCollapse: 'collapse', background: '#fff', borderRadius: 10, overflow: 'hidden', border: '1px solid #E3EBF7' }}>
                                  <thead>
                                    <tr>{d.destCols.map((c) => <th key={c} style={{ ...thStyle, padding: '8px 14px' }}>{c}</th>)}</tr>
                                  </thead>
                                  <tbody>
                                    {ships.map((s) => (
                                      <tr key={s.id}>
                                        <td style={{ ...tdStyle, fontFamily: 'ui-monospace, Menlo, monospace', fontWeight: 700, fontSize: 12 }}>{s.tracking_number || `ENV-${s.id}`}</td>
                                        <td style={tdStyle}>{s.recipient_name || '—'}</td>
                                        <td style={tdStyle}>{s.destination || s.recipient_city || '—'}</td>
                                        <td style={tdStyle}>{shipStatus(s)}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div style={{ marginTop: 12, fontSize: 12, color: '#8B9DBA' }}>{d.count(rows.length)}</div>
      <div style={{ marginTop: 8 }}>
        <Pagination pager={pager} />
      </div>
    </div>
  )
}
