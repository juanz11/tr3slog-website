import React, { useCallback, useEffect, useState } from 'react'
import { api } from '../api'
import { C, FONT_HEAD, card } from '../business-portal/tokens.js'

const T = {
  es: {
    loading: 'Cargando pagos…', error: 'No se pudieron cargar los pagos.',
    pendingT: 'Pendientes de confirmar', reviewedT: 'Revisados recientemente',
    cols: ['Guía', 'Cliente', 'Método', 'Banco', 'Referencia', 'Monto', 'Creado', ''],
    colsReviewed: ['Guía', 'Cliente', 'Método', 'Monto', 'Resultado', 'Revisado por', 'Fecha', 'Motivo'],
    confirm: 'Confirmar pago', reject: 'Rechazar',
    confirmAsk: (s) => `¿Confirmas que llegó el pago de ${s.amount} de la guía ${s.tracking}?`,
    rejectAsk: 'Motivo del rechazo (el cliente deberá volver a pagar):',
    confirmed: 'Pago confirmado.', rejected: 'Pago rechazado.',
    empty: 'No hay pagos pendientes de confirmar.', emptyReviewed: 'Todavía no hay pagos revisados.',
    methods: { transfer: 'Transferencia', paypal: 'PayPal' },
    status: { paid: 'Confirmado', rejected: 'Rechazado' },
  },
  en: {
    loading: 'Loading payments…', error: 'Payments could not be loaded.',
    pendingT: 'Pending confirmation', reviewedT: 'Recently reviewed',
    cols: ['Tracking', 'Customer', 'Method', 'Bank', 'Reference', 'Amount', 'Created', ''],
    colsReviewed: ['Tracking', 'Customer', 'Method', 'Amount', 'Result', 'Reviewed by', 'Date', 'Reason'],
    confirm: 'Confirm payment', reject: 'Reject',
    confirmAsk: (s) => `Confirm that the ${s.amount} payment for ${s.tracking} was received?`,
    rejectAsk: 'Reason for rejection (the customer will need to pay again):',
    confirmed: 'Payment confirmed.', rejected: 'Payment rejected.',
    empty: 'No payments pending confirmation.', emptyReviewed: 'No reviewed payments yet.',
    methods: { transfer: 'Bank transfer', paypal: 'PayPal' },
    status: { paid: 'Confirmed', rejected: 'Rejected' },
  },
  'zh-CN': {
    loading: '正在加载付款…', error: '无法加载付款。',
    pendingT: '待确认', reviewedT: '最近已审核',
    cols: ['运单号', '客户', '方式', '银行', '参考号', '金额', '创建时间', ''],
    colsReviewed: ['运单号', '客户', '方式', '金额', '结果', '审核人', '日期', '原因'],
    confirm: '确认付款', reject: '拒绝',
    confirmAsk: (s) => `确认已收到运单 ${s.tracking} 的 ${s.amount} 付款？`,
    rejectAsk: '拒绝原因（客户需重新付款）：',
    confirmed: '付款已确认。', rejected: '付款已拒绝。',
    empty: '没有待确认的付款。', emptyReviewed: '暂无已审核付款。',
    methods: { transfer: '转账', paypal: 'PayPal' },
    status: { paid: '已确认', rejected: '已拒绝' },
  },
}

const th = { textAlign: 'left', padding: '10px 14px', fontSize: 11, fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase', color: C.textMuted, borderBottom: `1px solid ${C.border}`, whiteSpace: 'nowrap' }
const td = { padding: '11px 14px', fontSize: 13, color: C.navy, borderBottom: `1px solid ${C.border}`, verticalAlign: 'middle' }
const btn = (bg, fg, border) => ({ padding: '7px 12px', border: `1px solid ${border || bg}`, borderRadius: 8, background: bg, color: fg, fontSize: 12, fontWeight: 600, cursor: 'pointer', font: 'inherit', whiteSpace: 'nowrap' })

function Section({ title, count, children }) {
  return (
    <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
      <div style={{ padding: '16px 18px', fontFamily: FONT_HEAD, fontWeight: 700, fontSize: 15, display: 'flex', gap: 10, alignItems: 'center' }}>
        {title}
        <span style={{ padding: '2px 9px', borderRadius: 100, background: C.bg, fontSize: 12, color: C.textSecondary }}>{count}</span>
      </div>
      <div style={{ overflowX: 'auto' }}>{children}</div>
    </div>
  )
}

export default function FinanceClientPayments({ token, lang }) {
  const t = T[lang] || T.es
  const locale = lang === 'zh-CN' ? 'zh-CN' : lang === 'en' ? 'en-US' : 'es-ES'
  const money = (n) => '$' + Number(n || 0).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const [data, setData] = useState({ pending: [], reviewed: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(null)

  const load = useCallback(() => {
    setLoading(true)
    api.getClientPayments(token)
      .then((d) => { setData({ pending: d.pending || [], reviewed: d.reviewed || [] }); setError('') })
      .catch(() => setError(t.error))
      .finally(() => setLoading(false))
  }, [token, t.error])

  useEffect(() => { load() }, [load])

  const review = (s, action) => {
    let note
    if (action === 'confirm') {
      if (!window.confirm(t.confirmAsk({ ...s, amount: money(s.amount) }))) return
    } else {
      note = (window.prompt(t.rejectAsk) || '').trim()
      if (!note) return
    }
    setBusy(s.id)
    setMsg('')
    api.reviewShipmentPayment(s.id, { action, note }, token)
      .then(() => { setMsg(action === 'confirm' ? t.confirmed : t.rejected); load() })
      .catch((e) => setMsg(e.message))
      .finally(() => setBusy(null))
  }

  if (loading && !data.pending.length && !data.reviewed.length) return <div style={{ ...card, padding: 24, color: C.textSecondary }}>{t.loading}</div>
  if (error) return <div style={{ ...card, padding: 24, color: C.red || '#B42318' }}>{error}</div>

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {msg && <div role="status" style={{ ...card, padding: '12px 16px', fontSize: 14 }}>{msg}</div>}

      <Section title={t.pendingT} count={data.pending.length}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 860 }}>
          <thead><tr>{t.cols.map((c, i) => <th key={i} style={th}>{c}</th>)}</tr></thead>
          <tbody>
            {data.pending.length === 0 && <tr><td colSpan={t.cols.length} style={{ ...td, color: C.textMuted }}>{t.empty}</td></tr>}
            {data.pending.map((s) => (
              <tr key={s.id}>
                <td style={{ ...td, fontWeight: 600 }}>{s.tracking}</td>
                <td style={td}>{s.client || '—'}{s.client_email ? <div style={{ fontSize: 11, color: C.textMuted }}>{s.client_email}</div> : null}</td>
                <td style={td}>{t.methods[s.method] || s.method}</td>
                <td style={td}>{s.bank || '—'}</td>
                <td style={td}>{s.reference || '—'}</td>
                <td style={{ ...td, textAlign: 'right', fontWeight: 600 }}>{money(s.amount)}</td>
                <td style={td}>{s.created_at ? new Date(s.created_at.replace(' ', 'T')).toLocaleString(locale) : '—'}</td>
                <td style={{ ...td, textAlign: 'right' }}>
                  <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                    <button type="button" disabled={busy === s.id} onClick={() => review(s, 'confirm')} style={btn(C.green || '#137A45', '#fff')}>{t.confirm}</button>
                    <button type="button" disabled={busy === s.id} onClick={() => review(s, 'reject')} style={btn(C.white, C.navy, C.border)}>{t.reject}</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title={t.reviewedT} count={data.reviewed.length}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 860 }}>
          <thead><tr>{t.colsReviewed.map((c, i) => <th key={i} style={th}>{c}</th>)}</tr></thead>
          <tbody>
            {data.reviewed.length === 0 && <tr><td colSpan={t.colsReviewed.length} style={{ ...td, color: C.textMuted }}>{t.emptyReviewed}</td></tr>}
            {data.reviewed.map((s) => (
              <tr key={s.id}>
                <td style={{ ...td, fontWeight: 600 }}>{s.tracking}</td>
                <td style={td}>{s.client || '—'}</td>
                <td style={td}>{t.methods[s.method] || s.method}</td>
                <td style={{ ...td, textAlign: 'right' }}>{money(s.amount)}</td>
                <td style={{ ...td, fontWeight: 600, color: s.payment_status === 'paid' ? (C.green || '#137A45') : (C.red || '#B42318') }}>{t.status[s.payment_status] || s.payment_status}</td>
                <td style={td}>{s.reviewed_by || '—'}</td>
                <td style={td}>{s.reviewed_at ? new Date(s.reviewed_at.replace(' ', 'T')).toLocaleString(locale) : '—'}</td>
                <td style={td}>{s.note || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </div>
  )
}
