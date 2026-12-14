import React from 'react'
import { api } from '../api'
import { COUNTRY_NAMES, PHONE_FORMATS, detectDialCountry } from '../lib/countries'
import { loadStripe } from '@stripe/stripe-js'
import { Elements, CardElement, useStripe, useElements } from '@stripe/react-stripe-js'
import { DeliveryIcon } from './PricingCalc'
import Script from 'next/script'
import { PrintableLabel } from './ShipmentLabel'

const GOOGLE_MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY

const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
  || 'pk_test_51U9oCHLy571aG6WWmqNdtAiM9E7ZVDjTeB2Qs62VvLjOhv0Y253OGaFztaJseVBUhhkiZ3Q3CxaY8Fy9S2VHOg8L00mmeKsQQK'

const PAYPAL_CLIENT_ID = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID

let paypalSdk = null
function loadPayPal() {
  if (typeof window === 'undefined' || !PAYPAL_CLIENT_ID) return Promise.reject(new Error('PayPal no está configurado.'))
  if (window.paypal) return Promise.resolve(window.paypal)
  if (!paypalSdk) {
    paypalSdk = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(PAYPAL_CLIENT_ID)}&currency=USD&intent=capture&components=buttons`
      s.async = true
      s.onload = () => resolve(window.paypal)
      s.onerror = () => { paypalSdk = null; reject(new Error('No se pudo cargar PayPal. Revisa tu conexión.')) }
      document.body.appendChild(s)
    })
  }
  return paypalSdk
}

function PayPalButton({ createOrder, onApprove, onError }) {
  const ref = React.useRef(null)
  const handlers = React.useRef({})
  handlers.current = { createOrder, onApprove, onError }
  const [failed, setFailed] = React.useState('')
  React.useEffect(() => {
    let alive = true
    let buttons
    loadPayPal().then((paypal) => {
      if (!alive || !ref.current) return
      buttons = paypal.Buttons({
        style: { layout: 'horizontal', tagline: false, height: 44 },
        createOrder: () => handlers.current.createOrder(),
        onApprove: (d) => handlers.current.onApprove(d.orderID),
        onError: (e) => handlers.current.onError(e),
      })
      buttons.render(ref.current)
    }).catch((e) => { if (alive) setFailed(e.message) })
    return () => { alive = false; try { buttons && buttons.close() } catch (e) {} }
  }, [])
  if (failed) return <div style={{ color: '#B91C1C', fontSize: 13 }}>{failed}</div>
  return <div ref={ref} style={{ minWidth: 260 }} />
}

const ADDRESS_KEYS = ['name', 'address', 'country', 'phone', 'email']
const ADDRESS_REQUIRED = ['name', 'address', 'city', 'country', 'zip', 'phone', 'email']
const ADDRESS_SPAN2 = ['address', 'country', 'phone', 'email']

const COUNTRY_LABELS = { DO: 'República Dominicana', CR: 'Costa Rica' }

const CITIES = [
  'San Juan', 'Santo Domingo', 'Punta Cana', 'Miami', 'New York', 'Atlanta',
  'Montego Bay', 'Seoul', 'Tokyo', 'Shanghai', 'Caracas', 'Valencia',
  'Maracaibo', 'Montevideo', 'Punta del Este', 'Paysandú', 'Salto', 'Colonia',
]


const CITY_COUNTRY = {
  'San Juan': 'PR',
  'Santo Domingo': 'DO',
  'Punta Cana': 'DO',
  'Miami': 'US',
  'New York': 'US',
  'Atlanta': 'US',
  'Montego Bay': 'JM',
  'Seoul': 'KR',
  'Tokyo': 'JP',
  'Shanghai': 'CN',
  'Caracas': 'VE',
  'Valencia': 'VE',
  'Maracaibo': 'VE',
  'Montevideo': 'UY',
  'Punta del Este': 'UY',
  'Paysandú': 'UY',
  'Salto': 'UY',
  'Colonia': 'UY',
}


const emptyAddress = () => ({
  addressId: '', name: '', company: '', address: '', city: '', country: '', zip: '', phone: '', phoneCountry: '', email: '',
})

const emptyPackage = () => ({
  type: 'package', length: '', width: '', height: '', weight: '', weightUnit: 'kg',
  pieces: '1', declaredValue: '', content: '', fragile: false,
})

const migratePackage = (pkg = {}) => {
  const merged = { ...emptyPackage(), ...pkg }
  if (!merged.length && pkg.dimensions) {
    const m = String(pkg.dimensions).match(/(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)/i)
    if (m) {
      merged.length = m[1]
      merged.width = m[2]
      merged.height = m[3]
    }
  }
  merged.weightUnit = 'kg'
  return merged
}

const emptyService = () => ({
  service: 'Terrestre', delivery: 'standard', pickupDate: '', timeWindow: '', notes: '',
})

const payBrandBadge = (txt, bg, fg) => (
  <span style={{
    width: 26, height: 26, borderRadius: 7, background: bg, color: fg,
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    fontSize: 12, fontWeight: 800, flexShrink: 0,
  }}>{txt}</span>
)

const payMethodIcon = (value) => (
  value === 'card' ? (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
  ) : value === 'transfer' ? (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M7 16V4M7 4L3 8M7 4l4 4"/><path d="M17 8v12m0 0l4-4m-4 4l-4-4"/></svg>
  ) : value === 'paypal' ? payBrandBadge('P', '#012169', '#fff')
  : value === 'affirm' ? payBrandBadge('A', '#4A4AF4', '#fff')
  : value === 'klarna' ? payBrandBadge('K', '#FFB3C7', '#17120F')
  : value === 'apple_pay' ? (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/></svg>
  ) : value === 'google_pay' ? (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 7H4a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z"/><path d="M16 7V5a2 2 0 0 0-2-2H4"/></svg>
  ) : (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 10h.01M6 14h.01M18 10h.01M18 14h.01"/></svg>
  )
)

const emptyPayment = () => ({
  method: '', paymentMethod: '', chargeToAccount: '', cardholderName: '', billingZip: '', bank: '', reference: '', prohibited: false, prohibitedDocId: null,
})

const CONTRACT_T = {
  es: {
    active: (u) => `Este envío se descuenta del cupo de tu contrato${u?.code ? ` ${u.code}` : ''}. Te quedan ${u?.remaining ?? '—'} de ${u?.quota ?? '—'} envíos${u?.days_left != null ? ` · ${u.days_left} días de vigencia` : ''}. No se realizará ningún cobro.`,
    exhausted: 'El cupo de tu contrato está agotado. Contacta al administrador para ampliar la cuota antes de crear envíos.',
    expired: 'Tu contrato está vencido. Contacta al administrador para renovarlo.',
    suspended: 'Tu contrato está suspendido. Contacta al administrador.',
    noneAgent: 'Tu acceso de agente no tiene un contrato activo. Pide al propietario de la empresa que lo gestione.',
    requestPending: 'Tu solicitud de contrato está pendiente de aprobación. Mientras tanto puedes crear envíos pagando como cliente normal.',
  },
  en: {
    active: (u) => `This shipment is charged to your contract quota${u?.code ? ` ${u.code}` : ''}. You have ${u?.remaining ?? '—'} of ${u?.quota ?? '—'} shipments left${u?.days_left != null ? ` · ${u.days_left} days left` : ''}. No payment will be charged.`,
    exhausted: 'Your contract quota is exhausted. Contact the administrator to increase it before creating shipments.',
    expired: 'Your contract has expired. Contact the administrator to renew it.',
    suspended: 'Your contract is suspended. Contact the administrator.',
    noneAgent: 'Your agent access has no active contract. Ask the company owner to manage it.',
    requestPending: 'Your contract request is pending approval. Meanwhile you can create shipments paying as a regular customer.',
  },
  'zh-CN': {
    active: (u) => `此运单将从您的合同额度中扣除${u?.code ? ` ${u.code}` : ''}。剩余 ${u?.remaining ?? '—'}/${u?.quota ?? '—'} 单${u?.days_left != null ? ` · 剩余 ${u.days_left} 天` : ''}。无需付款。`,
    exhausted: '您的合同额度已用完。请联系管理员增加额度后再创建运单。',
    expired: '您的合同已过期。请联系管理员续期。',
    suspended: '您的合同已被暂停。请联系管理员。',
    noneAgent: '您的代理身份没有有效合同。请让公司所有者处理。',
    requestPending: '您的合同申请正在审核中。在此期间您可以像普通客户一样付款创建运单。',
  },
}

const getInitials = (text = '') => {
  const words = text.trim().split(/\s+/).filter(Boolean)
  const first = words[0]?.[0] || ''
  const second = words[1]?.[0] || words[0]?.[1] || ''
  return (first + second).toUpperCase()
}

const PKG_TYPES = ['package', 'box', 'envelope', 'pallet', 'other']

/* Dimension fields per package type: envelopes are flat (no height). */
const PKG_DIMS = {
  package: ['length', 'width', 'height'],
  box: ['length', 'width', 'height'],
  envelope: ['length', 'width'],
  pallet: ['length', 'width', 'height'],
  other: ['length', 'width', 'height'],
}
const pkgDims = (type) => PKG_DIMS[type] || PKG_DIMS.package
const pkgRequired = (pkg) => [...pkgDims(pkg.type), 'weight']

function PkgIcon({ name, size = 22 }) {
  const p = {
    width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
  }
  switch (name) {
    case 'package':
      return <svg {...p}><path d="M12 2.6l8.5 4.8v9.2L12 21.4l-8.5-4.8V7.4L12 2.6z"/><path d="M3.6 7.4L12 12.1l8.4-4.7"/><path d="M12 12.1v9.2"/></svg>
    case 'box':
      return <svg {...p}><path d="M4 9h16v11H4V9z"/><path d="M4 9l2.6-4.5h10.8L20 9"/><path d="M10 9v4h4V9"/></svg>
    case 'envelope':
      return <svg {...p}><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/></svg>
    case 'pallet':
      return <svg {...p}><rect x="3" y="6.5" width="18" height="5" rx="1"/><path d="M4.5 11.5V18"/><path d="M12 11.5V18"/><path d="M19.5 11.5V18"/><path d="M3 18.5h18"/></svg>
    case 'ruler':
      return <svg {...p}><rect x="2.5" y="9" width="19" height="7" rx="1.5"/><path d="M7 9v3"/><path d="M11 9v4"/><path d="M15 9v3"/><path d="M18.5 9v4"/></svg>
    case 'weight':
      return <svg {...p}><circle cx="12" cy="5" r="2.2"/><path d="M12 7.2V9"/><path d="M5.2 21L6.8 9h10.4L18.8 21H5.2z"/></svg>
    case 'volume':
      return <svg {...p}><path d="M12 3l7.5 4.3v8.4L12 20l-7.5-4.3V7.3L12 3z"/><path d="M4.6 7.3L12 11.5l7.4-4.2"/><path d="M12 11.5V20"/></svg>
    default:
      return <svg {...p}><circle cx="5.5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.4" fill="currentColor" stroke="none"/></svg>
  }
}

const fmtNum = (n) => Number(n).toLocaleString('en-US', { maximumFractionDigits: 4 })

function PackagePanel({ icon, title, subtitle, children }) {
  return (
    <div style={{ background: '#F4F9FF', border: '1px solid #E2EDFB', borderRadius: 16, padding: '18px 20px 20px' }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 16 }}>
        <span style={{ color: '#087CF0', display: 'flex', marginTop: 2 }}>{icon}</span>
        <div>
          <div style={{ fontFamily: 'Montserrat, sans-serif', fontWeight: 700, fontSize: 15, color: '#001B45' }}>{title}</div>
          <div style={{ fontSize: 13, color: '#6C82A6', marginTop: 3 }}>{subtitle}</div>
        </div>
      </div>
      {children}
    </div>
  )
}

function PackageList({ c, packages, onPackageChange, onAddPackage, onRemovePackage }) {
  const p = c.package || {}
  const types = p.types || {}
  const num = (v) => v.replace(/[^0-9.]/g, '').replace(/(\..*?)\./g, '$1')
  const input = { width: '100%', padding: '13px 14px', border: '1.5px solid #DCE6F5', borderRadius: 11, background: '#fff', font: 'inherit', fontSize: 15, color: '#001B45', outline: 'none' }
  const fieldLabel = { fontSize: 13, fontWeight: 600, color: '#10233F' }
  const unitTag = { marginLeft: 'auto', fontSize: 12, fontWeight: 600, color: '#8B9DBA' }

  const summary = (pkg) => {
    const keys = pkgDims(pkg.type)
    const dims = keys.map((k) => parseFloat(pkg[k]))
    const ok = dims.every((n) => Number.isFinite(n) && n > 0)
    const vol = ok && keys.length === 3 ? dims[0] * dims[1] * dims[2] : 0
    return {
      dims: ok ? `${dims.map(fmtNum).join(' × ')} cm` : '—',
      dimsSub: ok ? (keys.length === 3 ? (p.dimsCaption || '') : (p.dimsCaptionLw || '')) : '',
      vol: vol ? `${fmtNum(vol)} cm³` : '—',
      volSub: vol ? `(${fmtNum(vol / 1e6)} m³)` : '',
      weight: Number(pkg.weight) > 0 ? `${fmtNum(Number(pkg.weight))} ${pkg.weightUnit || 'kg'}` : '—',
    }
  }

  const dimField = (pkg, i, key, label) => (
    <div key={key}>
      <div style={{ display: 'flex', alignItems: 'baseline', marginBottom: 8 }}>
        <span style={fieldLabel}>{label}</span>
        <span style={unitTag}>cm</span>
      </div>
      <input
        inputMode="decimal"
        value={pkg[key]}
        onChange={(e) => onPackageChange(i, key, num(e.target.value))}
        placeholder="0"
        style={input}
      />
    </div>
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <span style={{ color: '#001B45', display: 'flex', marginTop: 2 }}><PkgIcon name="package" size={26} /></span>
        <div>
          <div style={{ fontFamily: 'Montserrat, sans-serif', fontWeight: 700, fontSize: 17, color: '#001B45' }}>{p.title || 'Datos del paquete'}</div>
          <div style={{ fontSize: 13, color: '#6C82A6', marginTop: 3 }}>{p.subtitle || ''}</div>
        </div>
      </div>
      {packages.map((pkg, i) => {
        const s = summary(pkg)
        return (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 20, paddingTop: i ? 22 : 0, borderTop: i ? '1px solid #E2EDFB' : 'none' }}>
            {packages.length > 1 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontFamily: 'Montserrat, sans-serif', fontWeight: 700, fontSize: 13, color: '#001B45' }}>{(p.packageN || 'Paquete {n}').replace('{n}', i + 1)}</span>
                <button
                  type="button"
                  onClick={() => onRemovePackage(i)}
                  style={{ width: 28, height: 28, border: '1.5px solid #C0392B', borderRadius: 8, background: '#fff', color: '#C0392B', fontSize: 18, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  −
                </button>
              </div>
            )}
            <div>
              <span style={{ display: 'block', fontSize: 11, fontWeight: 600, letterSpacing: '.12em', textTransform: 'uppercase', color: '#6C82A6', marginBottom: 10 }}>{p.typeLabel || 'Tipo de paquete'}</span>
              <div className='pkg-type-grid'>
                {PKG_TYPES.map((t) => {
                  const active = (pkg.type || 'package') === t
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => onPackageChange(i, 'type', t)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px',
                        border: `1.5px solid ${active ? '#087CF0' : '#DCE6F5'}`, borderRadius: 13,
                        background: active ? 'rgba(8,124,240,.07)' : '#fff',
                        cursor: 'pointer', font: 'inherit', textAlign: 'left',
                      }}
                    >
                      <span style={{ color: active ? '#0768C9' : '#10233F', display: 'flex', flex: '0 0 auto' }}><PkgIcon name={t} /></span>
                      <span style={{ flex: 1, fontSize: 14, fontWeight: 600, color: '#001B45' }}>{types[t] || t}</span>
                      <span style={{ width: 18, height: 18, borderRadius: '50%', border: `1.5px solid ${active ? '#087CF0' : '#C4D4EA'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fff', flex: '0 0 auto' }}>
                        {active && <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#087CF0' }} />}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
            <PackagePanel icon={<PkgIcon name="ruler" />} title={p.dimsTitle || 'Dimensiones del paquete'} subtitle={p.dimsSubtitle || ''}>
              <div className='pkg-dims-grid' style={{ display: 'grid', gridTemplateColumns: `repeat(${pkgDims(pkg.type).length}, 1fr)`, gap: 16 }}>
                {pkgDims(pkg.type).map((k) => dimField(pkg, i, k, p[k]))}
              </div>
              {(p.measureHints || {})[pkg.type || 'package'] && (
                <p style={{ margin: '12px 0 0', fontSize: 12, lineHeight: 1.6, color: '#6C82A6' }}>
                  {(p.measureHints || {})[pkg.type || 'package']}
                </p>
              )}
              {(pkg.type === 'other') && (
                <div style={{ marginTop: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', marginBottom: 8 }}>
                    <span style={fieldLabel}>{p.otherDesc || 'Descripción de la pieza'}</span>
                  </div>
                  <input
                    value={pkg.content}
                    onChange={(e) => onPackageChange(i, 'content', e.target.value)}
                    placeholder={p.otherDescPh || ''}
                    style={input}
                  />
                </div>
              )}
            </PackagePanel>
            <PackagePanel icon={<PkgIcon name="weight" />} title={p.weightTitle || 'Peso del paquete'} subtitle={p.weightSubtitle || ''}>
              <div className='pkg-weight-grid'>
                <div>
                  <div style={{ display: 'flex', alignItems: 'baseline', marginBottom: 8 }}>
                    <span style={fieldLabel}>{(p.fields && p.fields.weight) || 'Peso'}</span>
                    <span style={unitTag}>{pkg.weightUnit || 'kg'}</span>
                  </div>
                  <input
                    inputMode="decimal"
                    value={pkg.weight}
                    onChange={(e) => onPackageChange(i, 'weight', num(e.target.value))}
                    placeholder="0"
                    style={input}
                  />
                </div>
              </div>
            </PackagePanel>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14, padding: '10px 14px', border: `1.5px solid ${pkg.fragile ? '#D99A00' : '#DCE6F5'}`, borderRadius: 11, cursor: 'pointer', background: pkg.fragile ? 'rgba(217,154,0,.08)' : '#fff' }}>
              <input type="checkbox" checked={!!pkg.fragile} onChange={(e) => onPackageChange(i, 'fragile', e.target.checked)} style={{ width: 17, height: 17, accentColor: '#D99A00', cursor: 'pointer' }} />
              <span style={{ fontSize: 14, fontWeight: 600, color: '#001B45' }}>Frágil — manejar con cuidado</span>
            </label>
            <div className='pkg-summary'>
              {[
                { icon: 'package', label: (p.summary && p.summary.dimensions) || 'Dimensiones', value: s.dims, sub: s.dimsSub },
                { icon: 'volume', label: (p.summary && p.summary.volume) || 'Volumen', value: s.vol, sub: s.volSub },
                { icon: 'weight', label: (p.summary && p.summary.weight) || 'Peso', value: s.weight, sub: '' },
              ].map((col, ci) => (
                <div key={ci} className='pkg-summary-item'>
                  <span style={{ color: '#087CF0', display: 'flex', flex: '0 0 auto' }}><PkgIcon name={col.icon} size={24} /></span>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: '#6C82A6' }}>{col.label}</div>
                    <div style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 16, fontWeight: 700, color: '#001B45' }}>{col.value}</div>
                    {col.sub ? <div style={{ fontSize: 12, color: '#8B9DBA' }}>{col.sub}</div> : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      })}
      <button
        type="button"
        onClick={onAddPackage}
        style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 8, padding: '10px 16px', border: '1.5px solid #087CF0', borderRadius: 11, background: 'rgba(8,124,240,.08)', color: '#0768C9', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
      >
        <span style={{ fontSize: 18 }}>+</span> {p.addPackage || 'Agregar paquete'}
      </button>
    </div>
  )
}

function ShipmentForm({ c, step, section, config, data, savedAddresses, surcharges, onSelectAddress, submitted, error, submitting, result, onChange, onPackageChange, onAddPackage, onRemovePackage, isAfterHours, afterHoursMsg, onBack, onNext, onFinish, paypalCheckout, srvQuote, srvQuoteErr, onRetryQuote, onCancelAll, prohibitedDoc, prohibitedDocError, contractInfo }) {
  const placesContainers = React.useRef({})
  const [prohibitedModal, setProhibitedModal] = React.useState(null)

  React.useEffect(() => {
    if (section === 'payment' && !submitted && !data.payment.prohibited) setProhibitedModal('rules')
  }, [section]) // eslint-disable-line react-hooks/exhaustive-deps
  const [placesReady, setPlacesReady] = React.useState(false)
  const [placesError, setPlacesError] = React.useState(false)
  const [manualAddr, setManualAddr] = React.useState({})

  React.useEffect(() => {
    if (window.google?.maps?.places) setPlacesReady(true)
  }, [])

  React.useEffect(() => {
    if (!placesReady || !GOOGLE_MAPS_KEY || placesError || !section) return
    const container = placesContainers.current[section]
    if (!container || data[section]?.addressId !== 'manual' || manualAddr[section] || container.firstChild) return
    const widget = document.createElement('gmp-place-autocomplete')
    widget.setAttribute('aria-label', 'Dirección')
    widget.style.cssText = 'width:100%;display:block;--gmpx-color-surface:transparent;--gmpx-color-on-surface:#001B45;--gmpx-color-outline:transparent;background:transparent;border:none;outline:none;'
    widget.addEventListener('gmp-select', async ({ placePrediction }) => {
      try {
        const place = placePrediction.toPlace()
        await place.fetchFields({ fields: ['formattedAddress', 'addressComponents', 'location'] })
        const part = (t) => place.addressComponents?.find((cc) => cc.types.includes(t))
        const text = (t) => part(t)?.longText || ''
        const country = part('country')?.shortText?.toUpperCase() || ''
        if (place.formattedAddress) onChange('address', place.formattedAddress)
        const loc = place.location
        if (loc) { onChange('lat', loc.lat()); onChange('lng', loc.lng()) }
        if (country) onChange('country', country)
        const city = text('locality') || text('postal_town') || text('administrative_area_level_2')
        if (city) onChange('city', city)
        const zip = [text('postal_code'), text('postal_code_suffix')].filter(Boolean).join('-')
        if (zip) onChange('zip', zip)
      } catch { setPlacesError(true) }
    })
    widget.addEventListener('gmp-error', () => {
      try {
        const typed = widget.shadowRoot?.querySelector('input')?.value
          || widget.querySelector?.('input')?.value
        if (typed) onChange('address', typed)
      } catch { /* noop */ }
      setPlacesError(true)
    })
    container.appendChild(widget)
  }, [placesReady, placesError, manualAddr, section, data[section]?.addressId, onChange])

  const isLastStep = step === c.steps.length - 1
  const isComplete = section
    ? (section === 'package'
      ? data[section].every((pkg) => pkgRequired(pkg).every((k) => String(pkg[k] || '').trim() !== ''))
      : config.required.every((k) => String(data[section][k] || '').trim() !== ''))
    : true
  const isServiceAvailable = section !== 'service' || data.service.service === 'Terrestre'
  const contractBlocked = section === 'payment' && contractInfo?.blocked
  const canContinue = isComplete && isServiceAvailable && !contractBlocked
  const today = new Date()
  const minBase = isAfterHours ? new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1) : today
  const minDate = `${minBase.getFullYear()}-${String(minBase.getMonth() + 1).padStart(2, '0')}-${String(minBase.getDate()).padStart(2, '0')}`

  return (
    <div style={{ background: '#fff', border: '1px solid #DCE6F5', borderRadius: 16, padding: 26 }}>
      {isAfterHours && (
        <div style={{ marginBottom: 20, padding: 16, borderRadius: 12, background: '#FEF3C7', color: '#92400E', fontSize: 14, lineHeight: 1.6 }}>
          {afterHoursMsg}
        </div>
      )}

      {section === 'package' && (
        <PackageList
          c={c}
          packages={data.package}
          onPackageChange={onPackageChange}
          onAddPackage={onAddPackage}
          onRemovePackage={onRemovePackage}
        />
      )}
      {section === 'service' && (
        <div style={{ marginBottom: 20 }}>
          <span style={{ display: 'block', fontSize: 11, fontWeight: 600, letterSpacing: '.12em', textTransform: 'uppercase', color: '#6C82A6', marginBottom: 10 }}>{c.deliveryT}</span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
            {['standard', 'same_day'].map((m) => {
              const s = (surcharges || {})[m] || {}
              const active = (data.service.delivery || 'standard') === m
              const val = parseFloat(s.value) || 0
              const badge = s.type === 'fixed' ? `+$${val}` : `+${val}%`
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => onChange('delivery', m)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px',
                    border: `1.5px solid ${active ? '#087CF0' : '#DCE6F5'}`, borderRadius: 13,
                    background: active ? 'rgba(8,124,240,.07)' : '#fff',
                    cursor: 'pointer', font: 'inherit', textAlign: 'left',
                  }}
                >
                  <span style={{ color: active ? '#0768C9' : '#6C82A6', display: 'flex', flex: '0 0 auto' }}>
                    <DeliveryIcon mode={m} color="currentColor" size={24} />
                  </span>
                  <span style={{ flex: 1 }}>
                    <span style={{ display: 'block', fontSize: 14, fontWeight: 700, color: '#001B45' }}>{c.delivery[m]}</span>
                    <span style={{ display: 'block', fontSize: 12, color: '#8B9DBA', marginTop: 2 }}>{(c.deliverySub || {})[m] || ''}</span>
                  </span>
                  {val > 0 && (
                    <span style={{
                      fontSize: 12, fontWeight: 700, padding: '4px 10px', borderRadius: 100,
                      background: active ? '#087CF0' : '#EEF4FC', color: active ? '#fff' : '#6C82A6', flex: '0 0 auto',
                    }}>{badge}</span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        {GOOGLE_MAPS_KEY && (
          <Script
            id="google-places-sc"
            src={`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_KEY)}&libraries=places&v=weekly`}
            onReady={() => setPlacesReady(true)}
            onError={() => setPlacesError(true)}
          />
        )}
        {config.keys.map((key) => (
          <React.Fragment key={key}>
            <label style={{ gridColumn: (config.span2.includes(key) || key === 'method') ? 'span 2' : 'span 1', display: 'block' }}>
            <span style={{
              display: 'flex', gap: 8, alignItems: 'baseline',
              fontSize: 11, fontWeight: 600, letterSpacing: '.12em',
              textTransform: 'uppercase', color: '#6C82A6', marginBottom: 8,
            }}>
              {config.fields[key]}
              <span style={{ fontSize: 10, letterSpacing: '.06em', color: '#8B9DBA' }}>
                {config.required.includes(key) ? c.required : c.optional}
              </span>
            </span>
            {key === 'phone' && config.countryOptions ? (
              <div style={{ display: 'flex', gap: 10, alignItems: 'stretch' }}>
                <select
                  value={section ? (data[section].phoneCountry || data[section].country || '') : ''}
                  onChange={(e) => onChange('phoneCountry', e.target.value)}
                  style={{
                    flex: '0 0 130px', padding: '14px 15px',
                    border: '1.5px solid #DCE6F5', borderRadius: 11,
                    background: '#EEF4FC', font: 'inherit', color: '#001B45',
                    outline: 'none', cursor: 'pointer',
                  }}
                >
                  <option value="">Código</option>
                  {config.countryOptions.map((o) => (
                    <option key={o.code} value={o.code}>{o.flag} {o.short}</option>
                  ))}
                </select>
                <input
                  type="text"
                  inputMode="tel"
                  placeholder={config.phoneExample}
                  value={section ? data[section].phone : ''}
                  onChange={(e) => onChange('phone', e.target.value)}
                  style={{
                    flex: 1, padding: '14px 15px',
                    border: '1.5px solid #DCE6F5', borderRadius: 11,
                    background: '#EEF4FC', font: 'inherit', color: '#001B45',
                    outline: 'none',
                  }}
                />
                <span style={{ fontSize: 12, color: '#8B9DBA', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center' }}>
                  Ej: {config.phoneExample}
                </span>
              </div>
            ) : key === 'method' && config.options && config.options.method ? (
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                {config.options.method.map((opt) => {
                  const value = opt.value
                  const label = opt.label
                  const active = (section ? data[section][key] : '') === value
                  const icon = payMethodIcon(value)
                  return (
                    <button
                      key={value}
                      type="button"
                      title={label}
                      onClick={() => onChange(key, value)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 10,
                        padding: '14px 18px', borderRadius: 11, border: '1.5px solid',
                        borderColor: active ? '#087CF0' : '#DCE6F5',
                        background: active ? 'rgba(8,124,240,.08)' : '#fff',
                        color: active ? '#0768C9' : '#001B45',
                        font: 'inherit', fontSize: 14, fontWeight: 600,
                        cursor: 'pointer', transition: 'all .15s ease',
                      }}
                    >
                      {icon}
                      {label}
                    </button>
                  )
                })}
              </div>
            ) : key === 'country' ? (
              <div style={{ display: 'grid', gridTemplateColumns: '0.8fr 1.2fr 1fr', gap: 12 }}>
                <label style={{ display: 'block' }}>
                  <span style={{ display: 'flex', gap: 8, alignItems: 'baseline', fontSize: 11, fontWeight: 600, letterSpacing: '.12em', textTransform: 'uppercase', color: '#6C82A6', marginBottom: 8 }}>{config.fields.country}</span>
                  <select
                    value={section ? data[section].country : ''}
                    onChange={(e) => onChange('country', e.target.value)}
                    style={{ width: '100%', padding: '14px 15px', border: '1.5px solid #DCE6F5', borderRadius: 11, background: '#EEF4FC', font: 'inherit', color: '#001B45', outline: 'none', cursor: 'pointer' }}
                  >
                    <option value="">{config.placeholders.country}</option>
                    {config.options.country.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </label>
                <label style={{ display: 'block' }}>
                  <span style={{ display: 'flex', gap: 8, alignItems: 'baseline', fontSize: 11, fontWeight: 600, letterSpacing: '.12em', textTransform: 'uppercase', color: '#6C82A6', marginBottom: 8 }}>{config.fields.city}</span>
                  <input
                    type="text"
                    list={config.datalist && config.datalist.city ? 'city-suggestions' : undefined}
                    placeholder={config.placeholders.city}
                    value={section ? data[section].city : ''}
                    onChange={(e) => onChange('city', e.target.value)}
                    style={{ width: '100%', padding: '14px 15px', border: '1.5px solid #DCE6F5', borderRadius: 11, background: '#EEF4FC', font: 'inherit', color: '#001B45', outline: 'none' }}
                  />
                  {config.datalist && config.datalist.city && (
                    <datalist id="city-suggestions">
                      {config.datalist.city.map((opt) => (<option key={opt} value={opt} />))}
                    </datalist>
                  )}
                </label>
                <label style={{ display: 'block' }}>
                  <span style={{ display: 'flex', gap: 8, alignItems: 'baseline', fontSize: 11, fontWeight: 600, letterSpacing: '.12em', textTransform: 'uppercase', color: '#6C82A6', marginBottom: 8 }}>{config.fields.zip}</span>
                  <input
                    type="text"
                    placeholder={config.placeholders.zip}
                    value={section ? data[section].zip : ''}
                    onChange={(e) => onChange('zip', e.target.value)}
                    style={{ width: '100%', padding: '14px 15px', border: '1.5px solid #DCE6F5', borderRadius: 11, background: '#EEF4FC', font: 'inherit', color: '#001B45', outline: 'none' }}
                  />
                </label>
              </div>
            ) : config.options && config.options[key] ? (
              <select
                value={section ? data[section][key] : ''}
                onChange={(e) => onChange(key, e.target.value)}
                style={{
                  width: '100%', padding: '14px 15px',
                  border: '1.5px solid #DCE6F5', borderRadius: 11,
                  background: '#EEF4FC', font: 'inherit', color: '#001B45',
                  outline: 'none', cursor: 'pointer',
                }}
              >
                <option value="">{config.placeholders[key]}</option>
                {config.options[key].map((opt) => {
                  const value = typeof opt === 'object' ? opt.value : opt
                  const label = typeof opt === 'object' ? opt.label : opt
                  return (
                    <option key={value} value={value}>{label}</option>
                  )
                })}
              </select>
            ) : key === 'paypalInfo' ? (
              <div style={{
                padding: '16px 18px', borderRadius: 11,
                background: '#F0F7FF', border: '1px solid #CDE3FA',
                display: 'flex', gap: 14, alignItems: 'flex-start',
              }}>
                <span style={{
                  width: 34, height: 34, borderRadius: 9, background: '#012169', color: '#fff',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 15, fontWeight: 800, flexShrink: 0,
                }}>P</span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#012169', marginBottom: 6 }}>
                    {c.payment.paypalTitle}
                  </div>
                  <div style={{ fontSize: 13, color: '#1E3A6E' }}>
                    {c.payment.paypalNote}
                  </div>
                </div>
              </div>
            ) : key === 'paymentMethod' && section === 'payment' ? (
              <div style={{ width: '100%', padding: '14px 15px', border: '1.5px solid #DCE6F5', borderRadius: 11, background: '#EEF4FC' }}>
                <CardElement
                  onChange={(e) => {
                    onChange('paymentMethod', e.complete ? 'card' : '')
                  }}
                  options={{ style: { base: { fontSize: '14px', color: '#001B45', '::placeholder': { color: '#8B9DBA' } } } }}
                />
              </div>
            ) : key === 'weight' ? (
              <div style={{ display: 'flex', gap: 10, alignItems: 'stretch' }}>
                <input
                  type="text"
                  inputMode="decimal"
                  pattern="\\d+(\\.\\d+)?"
                  placeholder={config.placeholders[key]}
                  value={section ? data[section][key] : ''}
                  onChange={(e) => onChange(key, e.target.value.replace(/[^0-9.]/g, '').replace(/(\\..*?)\\./g, '$1'))}
                  style={{
                    flex: 1, padding: '14px 15px',
                    border: '1.5px solid #DCE6F5', borderRadius: 11,
                    background: '#EEF4FC', font: 'inherit', color: '#001B45',
                    outline: 'none',
                  }}
                />
                <div style={{ display: 'flex', flex: '0 0 auto', border: '1.5px solid #DCE6F5', borderRadius: 11, overflow: 'hidden' }}>
                  {['kg','lb'].map((u) => {
                    const active = (data[section].weightUnit || 'kg') === u
                    return (
                      <button
                        key={u}
                        type="button"
                        onClick={() => onChange('weightUnit', u)}
                        style={{
                          padding: '0 14px', border: 'none',
                          background: active ? '#087CF0' : '#fff',
                          color: active ? '#fff' : '#10233F',
                          fontSize: 13, fontWeight: 600, cursor: 'pointer',
                        }}
                      >
                        {u}
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : key === 'address' && section && GOOGLE_MAPS_KEY && !placesError && !manualAddr[section] ? (
              <div>
                <div
                  ref={(el) => { placesContainers.current[section] = el }}
                  style={{ border: '1.5px solid #DCE6F5', borderRadius: 11, background: '#EEF4FC', minHeight: 52, padding: '2px 10px' }}
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
                  <button type="button" onClick={() => setManualAddr((m) => ({ ...m, [section]: true }))}
                    style={{ background: 'none', border: 'none', padding: 0, fontSize: 11.5, color: '#6C82A6', cursor: 'pointer', textDecoration: 'underline' }}>
                    Escribir manualmente
                  </button>
                </div>
              </div>
            ) : (
              <>
                <input
                    type={key === 'pickupDate' ? 'date' : 'text'}
                    min={key === 'pickupDate' ? minDate : undefined}
                    list={config.datalist && config.datalist[key] ? `${key}-suggestions` : undefined}
                    inputMode={key === 'pieces' ? 'numeric' : key === 'pickupDate' ? undefined : 'text'}
                    pattern={key === 'pieces' ? '\\d*' : key === 'dimensions' ? '\\d+(\\.\\d+)?\\s*x\\s*\\d+(\\.\\d+)?\\s*x\\s*\\d+(\\.\\d+)?(\\s*(cm|in|m))?' : undefined}
                    placeholder={config.placeholders[key]}
                    value={section ? data[section][key] : ''}
                    onChange={(e) => onChange(key, key === 'pieces' ? e.target.value.replace(/\\D/g, '') : e.target.value)}
                    style={{
                      width: '100%', padding: '14px 15px',
                      border: '1.5px solid #DCE6F5', borderRadius: 11,
                      background: '#EEF4FC', font: 'inherit', color: '#001B45',
                      outline: 'none',
                    }}
                  />
                {config.datalist && config.datalist[key] && (
                  <datalist id={`${key}-suggestions`}>
                    {config.datalist[key].map((opt) => (
                      <option key={opt} value={opt} />
                    ))}
                  </datalist>
                )}
              </>
            )}
          </label>
          {(section === 'sender' || section === 'recipient') && key === 'name' && (
            <div style={{ gridColumn: 'span 2' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span style={{
                  fontSize: 11, fontWeight: 600, letterSpacing: '.12em',
                  textTransform: 'uppercase', color: '#6C82A6',
                }}>
                  {c.selectAddress || 'Dirección'}
                </span>
                <select
                  value={data[section].addressId || ''}
                  onChange={(e) => onSelectAddress(section, e.target.value)}
                  style={{
                    width: '100%', padding: '14px 15px',
                    border: '1.5px solid #DCE6F5', borderRadius: 11,
                    background: '#EEF4FC', font: 'inherit', color: '#001B45',
                    outline: 'none', cursor: 'pointer',
                  }}
                >
                  <option value="">{c.selectHere || '— Seleccione aquí —'}</option>
                  <option value="manual">{c.manualAddress || 'Ingresar manualmente'}</option>
                  {savedAddresses.filter((addr) => {
                    if (section !== 'recipient') return true
                    if (!data.sender.addressId || data.sender.addressId === 'manual') return true
                    return String(addr.id) !== String(data.sender.addressId)
                  }).map((addr) => {
                    const label = [addr.name || addr.address, addr.city].filter(Boolean).join(' · ')
                    return (
                      <option key={addr.id} value={String(addr.id)}>
                        {label}
                      </option>
                    )
                  })}
                </select>
              </label>
            </div>
          )}
          </React.Fragment>
        ))}
      </div>

      {section === 'service' && data.service.service !== 'Terrestre' && data.service.service && (
        <div style={{
          marginTop: 20, padding: 14, borderRadius: 12,
          background: '#FEF3C7', color: '#92400E', fontSize: 14,
        }}>
          {c.serviceUnavailable || 'Servicio no disponible. Pronto estará habilitado.'}
        </div>
      )}

      {section === 'payment' && (
        <div style={{ marginTop: 20, padding: '16px 18px', borderRadius: 12, border: '1.5px solid #087CF0', background: '#F4F9FF', display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: '#0768C9' }}>{c.payment.totalDue}</div>
            {srvQuote ? (
              <>
                <div style={{ fontSize: 26, fontWeight: 800, color: '#001B45', marginTop: 2 }}>${Number(srvQuote.amount).toFixed(2)}</div>
                <div style={{ fontSize: 12, color: '#6C82A6', marginTop: 4, lineHeight: 1.6 }}>
                  {srvQuote.km != null && <>Distancia {Number(srvQuote.km).toFixed(1)} km · </>}
                  {srvQuote.weight_lb > 0 && <>Peso facturable {Number(srvQuote.weight_lb).toFixed(1)} lb × ${Number(srvQuote.per_lb).toFixed(2)} · </>}
                  Base ${Number(srvQuote.base).toFixed(2)}{srvQuote.km_rate > 0 ? ` + km × $${Number(srvQuote.km_rate).toFixed(2)}` : ''}{srvQuote.surcharge > 0 ? ` + recargo $${Number(srvQuote.surcharge).toFixed(2)}` : ''}
                </div>
              </>
            ) : srvQuoteErr ? (
              <div style={{ fontSize: 13, color: '#A93226', marginTop: 4, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span>{c.payment.totalErr}</span>
                {onRetryQuote && (
                  <button type="button" onClick={onRetryQuote}
                    style={{ padding: '5px 12px', borderRadius: 8, border: '1.5px solid #A93226', background: '#fff', color: '#A93226', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                    Reintentar
                  </button>
                )}
              </div>
            ) : (
              <div style={{ fontSize: 14, color: '#6C82A6', marginTop: 4 }}>{c.payment.totalCalc}</div>
            )}
          </div>
          {contractInfo?.active && (
            <div style={{ fontSize: 12.5, fontWeight: 600, color: '#0F5F36', background: '#fff', border: '1px solid #137A45', borderRadius: 9, padding: '8px 12px' }}>{c.payment.totalContract}</div>
          )}
        </div>
      )}

      {section === 'payment' && contractInfo?.active && (
        <div style={{ marginTop: 20, padding: '14px 16px', borderRadius: 12, border: '1.5px solid #137A45', background: 'rgba(19,122,69,.06)' }}>
          <div style={{ fontSize: 13.5, lineHeight: 1.6, color: '#0F5F36' }}>{contractInfo.message}</div>
        </div>
      )}
      {section === 'payment' && contractInfo?.blocked && (
        <div style={{ marginTop: 20, padding: '14px 16px', borderRadius: 12, border: '1.5px solid #D99A00', background: 'rgba(217,154,0,.08)' }}>
          <div style={{ fontSize: 13.5, lineHeight: 1.6, color: '#8A6300' }}>{contractInfo.message}</div>
        </div>
      )}

      {section === 'payment' && (
        <div style={{ marginTop: 20, padding: '14px 16px', borderRadius: 12, border: `1.5px solid ${data.payment.prohibited ? '#137A45' : '#DCE6F5'}`, background: data.payment.prohibited ? 'rgba(19,122,69,.06)' : '#F8FAFE' }}>
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
            <input type="checkbox" checked={!!data.payment.prohibited}
              onChange={(e) => { if (e.target.checked) setProhibitedModal('rules'); else { onChange('prohibited', false); onChange('prohibitedDocId', null) } }}
              style={{ width: 17, height: 17, marginTop: 2, accentColor: '#087CF0', cursor: 'pointer', flexShrink: 0 }} />
            <span style={{ fontSize: 13.5, lineHeight: 1.6, color: '#10233F' }}>
              Declaro que el contenido de este envío <strong>no incluye artículos prohibidos</strong> según la lista vigente.
            </span>
          </label>
          <button type="button" onClick={() => setProhibitedModal('rules')}
            style={{ marginTop: 6, marginLeft: 27, background: 'none', border: 'none', padding: 0, fontSize: 12.5, color: '#0768C9', fontWeight: 600, cursor: 'pointer', textDecoration: 'underline' }}>
            Ver lista de artículos prohibidos
          </button>
        </div>
      )}

      {prohibitedModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,27,69,.55)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div role="dialog" aria-modal="true" style={{ background: '#fff', borderRadius: 16, maxWidth: 480, width: '100%', padding: 26, boxShadow: '0 20px 60px rgba(0,27,69,.3)' }}>
            {prohibitedModal === 'rules' ? (
              <>
                <h3 style={{ margin: '0 0 6px', fontFamily: 'Montserrat, sans-serif', fontSize: 19, fontWeight: 800, color: '#001B45' }}>{prohibitedDoc?.title || 'Artículos prohibidos'}</h3>
                <p style={{ margin: '0 0 12px', fontSize: 13.5, color: '#6C82A6', lineHeight: 1.6 }}>
                  Para continuar debes declarar que tu envío no contiene ninguno de estos artículos:
                </p>
                {prohibitedDocError ? (
                  <p style={{ margin: 0, fontSize: 13.5, color: '#C0392B', lineHeight: 1.6 }}>{prohibitedDocError}</p>
                ) : !prohibitedDoc ? (
                  <p style={{ margin: 0, fontSize: 13.5, color: '#6C82A6', lineHeight: 1.6 }}>Cargando lista…</p>
                ) : (
                  <>
                    <ul style={{ margin: 0, paddingLeft: 20, fontSize: 13.5, lineHeight: 1.8, color: '#10233F' }}>
                      {prohibitedDoc.content.split('\n').filter(Boolean).map((item, i) => <li key={i}>{item}</li>)}
                    </ul>
                    <div style={{ marginTop: 10, fontSize: 11, fontStyle: 'italic', color: '#8B9DBA' }}>
                      Versión {prohibitedDoc.version}{prohibitedDoc.version.includes('provisional') ? ' — pendiente la versión definitiva de Compliance.' : ''}
                    </div>
                  </>
                )}
                <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 22 }}>
                  <button type="button" onClick={() => setProhibitedModal('cancel')}
                    style={{ padding: '12px 20px', borderRadius: 11, border: '1.5px solid #DCE6F5', background: '#fff', color: '#10233F', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
                    Cancelar
                  </button>
                  <button type="button" disabled={!prohibitedDoc}
                    onClick={() => { onChange('prohibited', true); onChange('prohibitedDocId', prohibitedDoc.id); setProhibitedModal(null) }}
                    style={{ padding: '12px 20px', borderRadius: 11, border: 'none', background: '#087CF0', color: '#fff', fontSize: 14, fontWeight: 600, cursor: prohibitedDoc ? 'pointer' : 'not-allowed', opacity: prohibitedDoc ? 1 : 0.55 }}>
                    Acepto
                  </button>
                </div>
              </>
            ) : (
              <>
                <h3 style={{ margin: '0 0 8px', fontFamily: 'Montserrat, sans-serif', fontSize: 19, fontWeight: 800, color: '#001B45' }}>¿Desea cancelar el envío?</h3>
                <p style={{ margin: 0, fontSize: 13.5, color: '#6C82A6', lineHeight: 1.6 }}>
                  Sin aceptar la declaración no se puede crear el envío. Si cancela, se borrará toda la información ingresada.
                </p>
                <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 22 }}>
                  <button type="button" onClick={() => setProhibitedModal('rules')}
                    style={{ padding: '12px 20px', borderRadius: 11, border: '1.5px solid #DCE6F5', background: '#fff', color: '#10233F', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
                    No, volver
                  </button>
                  <button type="button" onClick={() => { setProhibitedModal(null); onCancelAll && onCancelAll() }}
                    style={{ padding: '12px 20px', borderRadius: 11, border: 'none', background: '#C0392B', color: '#fff', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
                    Sí, cancelar envío
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {step === 4 && submitted && result && (
        <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{
            display: 'flex', gap: 10, alignItems: 'flex-start',
            padding: 16, border: '1px solid #C6E6D4',
            background: '#F1FAF5', borderRadius: 12,
            fontSize: 14, lineHeight: 1.6, color: '#0F5F36',
          }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#137A45" strokeWidth="1.9" style={{ flex: '0 0 auto' }}>
              <circle cx="12" cy="12" r="9" />
              <path d="M8.5 12.5l2.5 2.5 4.5-5" />
            </svg>
            Envío creado. Se asignó la guía {result.tracking_number || result.id || result.guide || ''}.
          </div>
        </div>
      )}

      {error && (
        <div style={{
          marginTop: 20, padding: 14, borderRadius: 12,
          background: '#FDECEC', color: '#B91C1C', fontSize: 14,
        }}>
          {error}
        </div>
      )}

      <div style={{ display: 'flex', gap: 10, marginTop: 24, paddingTop: 20, borderTop: '1px solid #DCE6F5', alignItems: 'center' }}>
        {step > 0 && (
          <button
            onClick={onBack}
            disabled={submitting}
            style={{
              padding: '14px 8px', background: 'transparent',
              border: 'none',
              color: '#001B45', fontSize: 14, fontWeight: 600,
              cursor: submitting ? 'not-allowed' : 'pointer',
              opacity: submitting ? .6 : 1,
              display: 'flex', alignItems: 'center', gap: 6,
            }}
          ><span style={{ fontSize: 15 }}>←</span> {c.back}</button>
        )}
        {isLastStep && paypalCheckout ? (
          <div style={{ marginLeft: 'auto', opacity: canContinue && !submitting ? 1 : .5, pointerEvents: canContinue && !submitting ? 'auto' : 'none' }}>
            {submitting ? <span style={{ fontSize: 14, color: '#6C82A6' }}>Procesando…</span> : paypalCheckout}
          </div>
        ) : (
        <button
          onClick={() => {
            if (isLastStep) {
              onFinish()
            } else if (canContinue) {
              onNext()
            }
          }}
          disabled={!canContinue || submitting}
          style={{
            marginLeft: 'auto', padding: '14px 24px',
            background: (canContinue && !submitting) ? '#087CF0' : '#8FC6F7',
            border: 'none', borderRadius: 11,
            color: '#fff', fontSize: 14, fontWeight: 600,
            cursor: (canContinue && !submitting) ? 'pointer' : 'not-allowed',
            display: 'flex', alignItems: 'center', gap: 8,
          }}
        >{isLastStep ? (submitting ? 'Procesando…' : c.payment.submit) : c.continue}{!isLastStep && <span style={{ fontSize: 15 }}>→</span>}</button>
        )}
      </div>
    </div>
  )
}

function ShipmentSuccess({ app, result, token, onNew, onTrack }) {
  const [copied, setCopied] = React.useState(false)
  const [showLabel, setShowLabel] = React.useState(false)
  const [full, setFull] = React.useState(null)
  const [popupMsg, setPopupMsg] = React.useState('')
  const guide = result.tracking_number || result.id || result.guide || ''
  React.useEffect(() => {
    if (!result?.id || !token) return
    let alive = true
    api.getShipment(result.id, token).then((d) => { if (alive) setFull(d) }).catch(() => {})
    return () => { alive = false }
  }, [result?.id, token])
  const labelData = full || result
  const copy = async () => {
    if (!guide) return
    try {
      await navigator.clipboard.writeText(guide)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (e) {}
  }
  return (
    <div style={{
      background: '#fff', border: '1px solid #DCE6F5', borderRadius: 16,
      padding: 40, textAlign: 'center', color: '#6C82A6', fontSize: 15,
    }}>
      <div style={{
        width: 72, height: 72, borderRadius: '50%',
        background: '#F1FAF5', color: '#0F5F36',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        margin: '0 auto 20px', fontSize: 28,
      }}>
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M8.5 12.5l2.5 2.5 4.5-5" />
        </svg>
      </div>
      <h2 style={{
        fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 24,
        color: '#001B45', margin: '0 0 8px',
      }}>Envío creado</h2>
      <p style={{ margin: '0 0 24px', color: '#6C82A6' }}>Se asignó la guía</p>
      <div style={{
        display: 'inline-block', padding: '14px 24px', borderRadius: 12,
        background: '#F6FAFF', border: '1px solid #DCE6F5',
        color: '#001B45', fontSize: 20, fontWeight: 700, letterSpacing: '.02em',
        wordBreak: 'break-word',
      }}>
        {guide}
      </div>
      <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 28, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={copy}
          style={{
            padding: '12px 20px', borderRadius: 11, border: '1.5px solid #DCE6F5',
            background: '#fff', color: '#001B45', fontSize: 14, fontWeight: 600,
            cursor: 'pointer',
          }}
        >{copied ? 'Copiado' : 'Copiar guía'}</button>
        <button
          type="button"
          onClick={() => setShowLabel((v) => !v)}
          style={{
            padding: '12px 20px', borderRadius: 11, border: '1.5px solid #087CF0',
            background: showLabel ? '#087CF0' : '#fff', color: showLabel ? '#fff' : '#087CF0', fontSize: 14, fontWeight: 600,
            cursor: 'pointer',
          }}
        >{showLabel ? 'Ocultar etiqueta' : 'Ver etiqueta QR'}</button>
        {onTrack && (
          <button
            type="button"
            onClick={() => onTrack(guide)}
            style={{
              padding: '12px 20px', borderRadius: 11, border: 'none',
              background: '#087CF0', color: '#fff', fontSize: 14, fontWeight: 600,
              cursor: 'pointer',
            }}
          >Rastrear envío</button>
        )}
        <button
          type="button"
          onClick={onNew}
          style={{
            padding: '12px 20px', borderRadius: 11, border: 'none',
            background: '#001B45', color: '#fff', fontSize: 14, fontWeight: 600,
            cursor: 'pointer',
          }}
        >Crear otro envío</button>
      </div>
      {showLabel && (
        <div style={{ marginTop: 28, paddingTop: 24, borderTop: '1px solid #DCE6F5', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <p style={{ margin: 0, fontSize: 13.5, color: '#6C82A6' }}>Pago confirmado. Imprime esta etiqueta y pégala en el paquete; el QR enlaza al rastreo y el código es legible para el personal del hub.</p>
          <div style={{ width: '100%', maxWidth: 560 }}>
            <PrintableLabel shipment={labelData} compact onPopupBlocked={() => setPopupMsg('Permite ventanas emergentes para imprimir la etiqueta.')} />
          </div>
          {popupMsg && <div style={{ fontSize: 13, color: '#B91C1C' }}>{popupMsg}</div>}
        </div>
      )}
    </div>
  )
}

function ShipmentCreateInner({ app, lang, token, onTrack, user }) {
  const c = app.create
  const ct = CONTRACT_T[lang] || CONTRACT_T.es
  const [step, setStep] = React.useState(0)
  const [submitted, setSubmitted] = React.useState(false)
  const [submitting, setSubmitting] = React.useState(false)
  const [error, setError] = React.useState('')
  const [result, setResult] = React.useState(null)
  const [dupShipment, setDupShipment] = React.useState(null)
  const [checkingDup, setCheckingDup] = React.useState(false)
  const [savedAddresses, setSavedAddresses] = React.useState([])
  const [surcharges, setSurcharges] = React.useState({})
  const [, setPricingCfg] = React.useState({})
  const [srvQuote, setSrvQuote] = React.useState(null)
  const [srvQuoteErr, setSrvQuoteErr] = React.useState(false)
  const [quoteRetry, setQuoteRetry] = React.useState(0)
  const [prohibitedDoc, setProhibitedDoc] = React.useState(null)
  const [prohibitedDocError, setProhibitedDocError] = React.useState('')
  const [companyInfo, setCompanyInfo] = React.useState(null)
  const [data, setData] = React.useState({
    sender: emptyAddress(),
    recipient: emptyAddress(),
    package: [emptyPackage()],
    service: emptyService(),
    payment: emptyPayment(),
  })
  const [draftLoaded, setDraftLoaded] = React.useState(false)
  const draftKey = React.useMemo(
    () => (user?.id ? `tr3slog-shipment-draft-${user.id}` : 'tr3slog-shipment-draft'),
    [user?.id]
  )

  const emptyData = React.useCallback(() => ({
    sender: emptyAddress(),
    recipient: emptyAddress(),
    package: [emptyPackage()],
    service: emptyService(),
    payment: emptyPayment(),
  }), [])

  React.useEffect(() => {
    setDraftLoaded(false)
    try {
      const raw = localStorage.getItem(draftKey)
      if (raw) {
        const parsed = JSON.parse(raw)
        const draft = parsed.data || {}
        setData({
          sender: { ...emptyAddress(), ...draft.sender },
          recipient: { ...emptyAddress(), ...draft.recipient },
          package: (Array.isArray(draft.package) && draft.package.length ? draft.package : [emptyPackage()]).map(migratePackage),
          service: { ...emptyService(), ...draft.service },
          payment: { ...emptyPayment(), ...draft.payment },
        })
        setStep(typeof parsed.step === 'number' ? parsed.step : 0)
      } else {
        setData(emptyData())
        setStep(0)
      }
    } catch (e) {
      setData(emptyData())
      setStep(0)
    }
    setDraftLoaded(true)
  }, [draftKey, emptyData])

  React.useEffect(() => {
    if (!draftLoaded) return
    if (submitted) {
      try { localStorage.removeItem(draftKey) } catch (e) {}
      return
    }
    try {
      localStorage.setItem(draftKey, JSON.stringify({ data, step }))
    } catch (e) {}
  }, [data, step, submitted, draftKey, draftLoaded])

  const afterHours = React.useCallback(() => {
    const hour = Number(new Date().toLocaleString('en-US', { timeZone: 'America/Santo_Domingo', hour: 'numeric', hour12: false }))
    return hour >= 20
  }, [])

  const [isAfterHours, setIsAfterHours] = React.useState(afterHours)
  const afterHoursMsg = c.afterHours || 'Los envíos se pueden recoger hasta las 8:00 p.m. (hora de República Dominicana). Estaremos abiertos de lunes a viernes, de 8:00 a.m. a 6:00 p.m. Si desea, puede programar su recogida para mañana.'

  React.useEffect(() => {
    const id = setInterval(() => setIsAfterHours(afterHours()), 60000)
    return () => clearInterval(id)
  }, [afterHours])

  React.useEffect(() => {
    setError('')
  }, [step])

  React.useEffect(() => {
    if (!token) return
    api.getAddresses(token)
      .then((res) => setSavedAddresses(Array.isArray(res) ? res : res.addresses || []))
      .catch(() => setSavedAddresses([]))
    api.getPricingConfig(token)
      .then((res) => { setSurcharges(res?.surcharges || {}); setPricingCfg(res || {}) })
      .catch(() => {})
  }, [token])

  const fetchProhibitedDoc = React.useCallback(() => {
    if (!token) return
    setProhibitedDocError('')
    api.getLegalDocument('prohibited_items', token)
      .then((doc) => setProhibitedDoc(doc))
      .catch((e) => { setProhibitedDoc(null); setProhibitedDocError(e?.message || 'No se pudo cargar la lista de artículos prohibidos.') })
  }, [token])

  React.useEffect(() => { fetchProhibitedDoc() }, [fetchProhibitedDoc])

  const userRoles = React.useMemo(() => (user?.roles || []).map((r) => r.name || r), [user])
  const isContractUser = userRoles.some((r) => ['executive_client', 'company', 'shipment_agent'].includes(r))

  React.useEffect(() => {
    if (!token || !isContractUser) { setCompanyInfo(null); return }
    api.getCompany(token).then(setCompanyInfo).catch(() => setCompanyInfo(null))
  }, [token, isContractUser])

  const contractState = companyInfo?.state
  const contractUsage = companyInfo?.usage
  const myMember = (companyInfo?.team || []).find((m) => m.is_me)
  const isAgentMember = myMember?.role === 'agent' || (!myMember && userRoles.includes('shipment_agent'))
  const contractMode = contractState === 'active' && (contractUsage?.remaining ?? 0) > 0
  const contractBlocked = isContractUser && !contractMode && (
    ['exhausted', 'expired', 'suspended'].includes(contractState) ||
    (isAgentMember && contractState !== 'active')
  )

  const sectionMap = { 0: 'sender', 1: 'recipient', 2: 'package', 3: 'service', 4: 'payment' }
  const section = sectionMap[step]

  const contractInfo = section === 'payment' ? {
    active: contractMode,
    blocked: contractBlocked,
    message: contractMode
      ? ct.active(contractUsage)
      : contractState === 'request' && !isAgentMember
        ? ct.requestPending
        : contractState === 'exhausted' ? ct.exhausted
        : contractState === 'expired' ? ct.expired
        : contractState === 'suspended' ? ct.suspended
        : ct.noneAgent,
  } : null

  const quotePayload = () => {
    const origin = [data.sender.address, data.sender.city, data.sender.country].filter(Boolean).join(', ')
    const destination = [data.recipient.address, data.recipient.city, data.recipient.country].filter(Boolean).join(', ')
    if (!origin || !destination) return null
    return {
      origin,
      destination,
      origin_lat: data.sender.lat ?? null,
      origin_lng: data.sender.lng ?? null,
      dest_lat: data.recipient.lat ?? null,
      dest_lng: data.recipient.lng ?? null,
      service_type: data.service.service,
      delivery_mode: data.service.delivery || 'standard',
      packages: (data.package || []).map((pkg) => {
        const keys = pkgDims(pkg.type)
        return {
          weight: pkg.weight || null,
          weight_unit: pkg.weightUnit || 'kg',
          length_cm: pkg.length || null,
          width_cm: pkg.width || null,
          height_cm: keys.includes('height') ? (pkg.height || null) : null,
        }
      }),
    }
  }

  const pkgSig = JSON.stringify((data.package || []).map((p) => [p.type, p.weight, p.weightUnit, p.length, p.width, p.height]))
  React.useEffect(() => {
    const payload = quotePayload()
    if (!payload || !token) { setSrvQuote(null); setSrvQuoteErr(false); return }
    let alive = true
    const h = setTimeout(async () => {
      try {
        const res = await api.getShippingQuote(payload, token)
        if (alive) { setSrvQuote(res?.quote || null); setSrvQuoteErr(!res?.quote) }
      } catch { if (alive) { setSrvQuote(null); setSrvQuoteErr(true) } }
    }, 700)
    return () => { alive = false; clearTimeout(h) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.sender.address, data.sender.city, data.sender.country, data.sender.lat, data.sender.lng, data.recipient.address, data.recipient.city, data.recipient.country, data.recipient.lat, data.recipient.lng, data.service.service, data.service.delivery, pkgSig, token, quoteRetry, step])

  const getPhoneExample = (section) => {
    const country = section ? (data[section].phoneCountry || data[section].country) : ''
    return country && PHONE_FORMATS[country] ? PHONE_FORMATS[country].example : '+1 000 000 0000'
  }

  const getConfig = () => {
    const phoneExample = getPhoneExample(section)
    if (step === 2) {
      return {
        keys: [],
        required: c.package.required,
      }
    }
    if (step === 3) {
      return {
        keys: Object.keys(c.service.fields).filter((k) => k !== 'service'),
        fields: c.service.fields,
        placeholders: c.service.placeholders,
        required: c.service.required,
        span2: c.service.span2,
        options: {
          service: ['Terrestre', 'Consolidado', 'Marítimo', 'Aéreo', 'Última milla'],
          timeWindow: c.service.windows,
        },
      }
    }
    if (step === 4) {
      if (contractMode || contractBlocked) {
        return {
          keys: [],
          fields: {},
          placeholders: {},
          required: [],
          span2: [],
          payment: c.payment,
        }
      }
      const method = data.payment.method || ''
      const baseKeys = ['method']
      const extraKeys = []
      const extraRequired = []
      if (method === 'card') {
        extraKeys.push('paymentMethod', 'cardholderName', 'billingZip')
        extraRequired.push('paymentMethod', 'cardholderName', 'billingZip')
      } else if (method === 'paypal') {
        extraKeys.push('paypalInfo')
      } else if (method === 'transfer') {
        extraKeys.push('bank', 'reference')
        extraRequired.push('bank', 'reference')
      }
      const methodOptions = c.payment.methodOptions
        ? Object.keys(c.payment.methodOptions)
          .filter((k) => k !== 'paypal' || PAYPAL_CLIENT_ID)
          .map((k) => ({ value: k, label: c.payment.methodOptions[k] }))
        : [{ value: 'card', label: 'Tarjeta' }, { value: 'transfer', label: 'Transferencia' }]
      return {
        keys: [...baseKeys, ...extraKeys],
        fields: c.payment.fields,
        placeholders: c.payment.placeholders,
        required: ['method', ...extraRequired],
        span2: c.payment.span2,
        payment: c.payment,
        options: {
          method: methodOptions,
          bank: [
            { value: 'bhd', label: 'BHD León' },
            { value: 'popular', label: 'Banco Popular' },
            { value: 'santacruz', label: 'Banco Santa Cruz' },
            { value: 'reservas', label: 'BanReservas' },
            { value: 'international', label: 'Transferencia internacional' },
          ],
        },
      }
    }
    const isManual = data[section]?.addressId === 'manual'
    const isHiddenIfSaved = (k) => k === 'address' || k === 'city' || k === 'zip' || k === 'country'
    const countryOptions = Object.keys(PHONE_FORMATS).filter((k) => k === 'DO' || k === 'CR').map((k) => ({
      code: k, short: k, flag: PHONE_FORMATS[k].code,
    }))
    return {
      keys: ADDRESS_KEYS.filter((k) => !isHiddenIfSaved(k) || isManual),
      fields: c.fields,
      placeholders: c.placeholders,
      required: section === 'recipient' ? ADDRESS_REQUIRED.filter((k) => k !== 'email') : ADDRESS_REQUIRED,
      span2: ADDRESS_SPAN2,
      datalist: {
        city: CITIES,
      },
      options: {
        country: countryOptions.map((o) => ({ value: o.code, label: COUNTRY_LABELS[o.code] || COUNTRY_NAMES[o.code] })),
      },
      countryOptions,
      phoneExample,
    }
  }

  const config = getConfig()

  const stripe = useStripe()
  const elements = useElements()

  const onBack = React.useCallback(() => {
    setStep((s) => Math.max(0, s - 1))
  }, [])

  const validateAddress = (section) => {
    const addr = data[section]
    const country = addr.phoneCountry || addr.country
    if (section !== 'recipient') {
      if (!addr.email.trim() || !/^\S+@\S+\.\S+$/.test(addr.email.trim())) {
        return c.errEmail
      }
    }
    if (!addr.phone.trim()) {
      return c.errPhone
    }
    if (country && PHONE_FORMATS[country] && !PHONE_FORMATS[country].pattern.test(addr.phone.trim())) {
      return c.errPhoneFmt.replace('{country}', COUNTRY_NAMES[country]).replace('{example}', PHONE_FORMATS[country].example)
    }
    return ''
  }

  const validatePackage = () => {
    const positive = (v) => /^\d+(\.\d+)?$/.test(String(v).trim()) && Number(v) > 0
    for (const pkg of data.package) {
      if (!positive(pkg.weight)) {
        return c.errWeight
      }
      if (!pkgDims(pkg.type).every((k) => positive(pkg[k]))) {
        return c.errDimensions
      }
    }
    return ''
  }

  const validateService = () => {
    const { service, pickupDate, timeWindow } = data.service
    if (service !== 'Terrestre') {
      return c.serviceUnavailable || 'Servicio no disponible. Pronto estará habilitado.'
    }
    if (!pickupDate && !timeWindow) return ''
    // Sin fecha = recogida hoy (igual que el servidor); "hoy" en hora RD.
    const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santo_Domingo' })
    const pickup = pickupDate || todayStr
    if (pickup < todayStr) return c.errPickupDate
    if (pickup === todayStr && afterHours()) {
      return c.errPickupAfterHours || c.errTimeWindow
    }
    if (pickup === todayStr && timeWindow) {
      const end = timeWindow.split(' - ')[1]
      const [endHour, endMin] = end.split(':').map(Number)
      const currentTime = new Date().toLocaleTimeString('en-US', { timeZone: 'America/Santo_Domingo', hour12: false })
      const [currentHour, currentMin] = currentTime.split(':').map(Number)
      const currentMinutes = currentHour * 60 + currentMin
      const endMinutes = endHour * 60 + endMin
      if (currentMinutes >= endMinutes) {
        return c.errTimeWindow || 'La ventana de horario ya no está disponible para hoy. Seleccione una fecha futura.'
      }
    }
    return ''
  }

  const digits = (v) => (v || '').replace(/\D/g, '')
  const normTxt = (v) => String(v || '').trim().toLowerCase()

  const findSimilarShipment = React.useCallback(async () => {
    const res = await api.getShipments(token)
    const list = Array.isArray(res) ? res : res.data || []
    const rec = data.recipient
    const phone7 = digits(rec.phone).slice(-7)
    const name = normTxt(rec.name)
    const placeHints = [rec.address, rec.city].map(normTxt).filter((v) => v.length > 2)
    return list.find((s) => {
      const st = normTxt(s.status)
      if (['delivered', 'cancelled', 'entregado', 'entregada', 'cancelada'].includes(st)) return false
      const sameName = name.length > 1 && normTxt(s.recipient_name) === name
      if (!sameName) return false
      const samePhone = phone7.length === 7 && digits(s.recipient_phone).slice(-7) === phone7
      const samePlace = placeHints.some((h) => normTxt(s.destination).includes(h))
      return samePhone || samePlace
    })
  }, [token, data.recipient])

  const onNext = React.useCallback(async () => {
    if (section === 'sender' || section === 'recipient') {
      const err = validateAddress(section)
      if (err) { setError(err); return }
    }
    if (section === 'package') {
      const err = validatePackage()
      if (err) { setError(err); return }
    }
    if (section === 'service') {
      const err = validateService()
      if (err) { setError(err); return }
    }
    if (section === 'recipient') {
      setCheckingDup(true)
      try {
        const dup = await findSimilarShipment()
        if (dup) { setDupShipment(dup); return }
      } catch (e) {}
      finally { setCheckingDup(false) }
    }
    setStep((s) => Math.min(s + 1, c.steps.length - 1))
  }, [c, data, section, token, findSimilarShipment])

  const validatePayment = () => {
    const p = data.payment
    if (!p.prohibited) {
      return c.errStep
    }
    if (contractMode) {
      return ''
    }
    if (!p.method) {
      return c.errStep
    }
    if (p.method === 'card' && (!p.paymentMethod || !p.cardholderName.trim() || !p.billingZip.trim())) {
      return c.errStep
    }
    if (p.method === 'transfer' && (!p.bank || !p.reference.trim())) {
      return c.errStep
    }
    return ''
  }

  const validateAll = () => {
    const sections = ['sender', 'recipient']
    for (const sec of sections) {
      const err = validateAddress(sec)
      if (err) return err
    }
    const pkgErr = validatePackage()
    if (pkgErr) return pkgErr
    const payErr = validatePayment()
    if (payErr) return payErr
    return validateService()
  }

  // Ruta y paquetes para que el servidor calcule el monto a cobrar.
  const paymentQuoteBody = () => {
    const qp = quotePayload()
    return {
      amount: Number(srvQuote?.amount) || undefined,
      origin: [data.sender.address, data.sender.city, data.sender.country].filter(Boolean).join(', '),
      destination: [data.recipient.address, data.recipient.city, data.recipient.country].filter(Boolean).join(', '),
      service_type: data.service.service,
      delivery_mode: data.service.delivery || 'standard',
      packages: qp?.packages,
      origin_lat: qp?.origin_lat ?? undefined,
      origin_lng: qp?.origin_lng ?? undefined,
      dest_lat: qp?.dest_lat ?? undefined,
      dest_lng: qp?.dest_lng ?? undefined,
    }
  }

  const onPayPalCreateOrder = async () => {
    setError('')
    const err = !token ? 'Inicie sesión para crear un envío.' : validateAll()
    if (err) {
      setError(err)
      throw new Error(err)
    }
    try {
      const res = await api.createPayPalOrder(paymentQuoteBody(), token)
      return res.order_id
    } catch (e) {
      setError(e.message || 'No se pudo iniciar el pago con PayPal.')
      throw e
    }
  }

  const onFinish = React.useCallback(async (paypalOrderId) => {
    if (submitting) return
    if (!token) {
      setError('Inicie sesión para crear un envío.')
      return
    }
    const err = validateAll()
    if (err) {
      setError(err)
      return
    }
    setSubmitting(true)
    setError('')
    let payment_method_id = data.payment.method
    let payment_meta = {}
    let payment_intent_id = null
    if (contractMode) {
      payment_method_id = 'contract'
    } else if (data.payment.method === 'card') {
      const cardElement = elements.getElement(CardElement)
      if (!stripe || !cardElement) {
        setError('La pasarela de pago aún no está lista.')
        setSubmitting(false)
        return
      }
      // 1) El backend crea el PaymentIntent con el monto calculado en
      //    servidor (tarifa del admin + distancia real), no el del cliente.
      let intent
      try {
        intent = await api.createPaymentIntent(paymentQuoteBody(), token)
      } catch (e) {
        setError(e.message || 'No se pudo iniciar el pago con tarjeta.')
        setSubmitting(false)
        return
      }
      // 2) El cliente confirma el cargo con la tarjeta (3D Secure incluido).
      const { error: stripeError, paymentIntent } = await stripe.confirmCardPayment(intent.client_secret, {
        payment_method: {
          card: cardElement,
          billing_details: {
            name: data.payment.cardholderName,
            address: { postal_code: data.payment.billingZip },
          },
        },
      })
      if (stripeError) {
        setError(stripeError.message)
        setSubmitting(false)
        return
      }
      if (paymentIntent?.status !== 'succeeded') {
        setError('El pago con tarjeta no se completó. Inténtalo de nuevo.')
        setSubmitting(false)
        return
      }
      payment_intent_id = intent.payment_intent_id
      payment_method_id = typeof paymentIntent.payment_method === 'string'
        ? paymentIntent.payment_method
        : paymentIntent.payment_method?.id
    } else if (data.payment.method === 'paypal') {
      if (typeof paypalOrderId !== 'string' || !paypalOrderId) {
        setError(c.payment.paypalUseButton || 'Paga con el botón de PayPal para crear el envío.')
        setSubmitting(false)
        return
      }
      payment_meta = { paypal_order_id: paypalOrderId }
    } else if (data.payment.method === 'transfer') {
      payment_meta = { payment_bank: data.payment.bank, payment_reference: data.payment.reference }
    }
    try {
      const payload = {
        origin: data.sender.city,
        destination: data.recipient.city,
        sender_name: data.sender.name,
        sender_company: data.sender.company,
        sender_address: data.sender.address,
        sender_city: data.sender.city,
        sender_country: data.sender.country,
        sender_zip: data.sender.zip,
        sender_phone: data.sender.phone,
        sender_email: data.sender.email,
        recipient_name: data.recipient.name,
        recipient_company: data.recipient.company,
        recipient_address: data.recipient.address,
        recipient_city: data.recipient.city,
        recipient_country: data.recipient.country,
        recipient_zip: data.recipient.zip,
        recipient_phone: data.recipient.phone,
        recipient_email: data.recipient.email,
        service_type: data.service.service,
        delivery_mode: data.service.delivery || 'standard',
        pickup_date: data.service.pickupDate || undefined,
        pickup_window: data.service.timeWindow || undefined,
        amount: Number(srvQuote?.amount) || undefined,
        distance_km: srvQuote?.km ?? undefined,
        origin_lat: data.sender.lat ?? undefined,
        origin_lng: data.sender.lng ?? undefined,
        dest_lat: data.recipient.lat ?? undefined,
        dest_lng: data.recipient.lng ?? undefined,
        packages: data.package.map((pkg) => {
          const keys = pkgDims(pkg.type)
          return {
            type: pkg.type,
            pieces: pkg.pieces || '1',
            weight: pkg.weight,
            weight_unit: pkg.weightUnit || 'kg',
            length_cm: pkg.length || null,
            width_cm: pkg.width || null,
            height_cm: keys.includes('height') ? (pkg.height || null) : null,
            dimensions: keys.every((k) => pkg[k]) ? `${keys.map((k) => pkg[k]).join('x')} cm` : '',
            declared_value: pkg.declaredValue,
            content: pkg.content,
            fragile: !!pkg.fragile,
          }
        }),
        notes: data.service.notes,
        payment_method: contractMode ? 'contract' : data.payment.method,
        prohibited_accepted: !!data.payment.prohibited,
        prohibited_document_id: data.payment.prohibitedDocId,
        payment_method_id,
        payment_intent_id: payment_intent_id || undefined,
        ...payment_meta,
        charge_to_account: data.payment.chargeToAccount || undefined,
      }
      const res = await api.createShipment(payload, token)
      setResult(res)
      setSubmitted(true)
      if (contractMode) api.getCompany(token).then(setCompanyInfo).catch(() => {})
    } catch (err) {
      setError(err.message || 'No se pudo crear el envío.')
      if (err.status === 422) {
        setData((prev) => ({ ...prev, payment: { ...prev.payment, prohibited: false, prohibitedDocId: null } }))
        fetchProhibitedDoc()
      }
    } finally {
      setSubmitting(false)
    }
  }, [data, token, stripe, elements, c, fetchProhibitedDoc, contractMode])

  const onNew = React.useCallback(() => {
    setSubmitted(false)
    setResult(null)
    setError('')
    setStep(0)
    setData({
      sender: emptyAddress(),
      recipient: emptyAddress(),
      package: [emptyPackage()],
      service: emptyService(),
      payment: emptyPayment(),
    })
  }, [])

  const onSelectAddress = React.useCallback((sec, id) => {
    if (!id) {
      setData((prev) => ({ ...prev, [sec]: { ...prev[sec], addressId: '' } }))
      return
    }
    if (id === 'manual') {
      setData((prev) => ({
        ...prev,
        [sec]: {
          ...emptyAddress(),
          addressId: 'manual',
          name: prev[sec].name || '',
          company: prev[sec].company || '',
        },
      }))
      return
    }
    const found = savedAddresses.find((a) => String(a.id) === id)
    if (!found) return
    setData((prev) => ({
      ...prev,
      [sec]: {
        ...prev[sec],
        addressId: String(found.id),
        name: prev[sec].name || '',
        company: '',
        address: found.address || '',
        city: found.city || '',
        country: found.country || '',
        zip: found.zip_code || '',
        phone: found.phone || '',
        phoneCountry: detectDialCountry(found.phone, found.country, ['DO', 'CR']),
      },
    }))
  }, [savedAddresses])

  const onPackageChange = React.useCallback((index, key, value) => {
    setError('')
    setData((prev) => {
      const packages = [...prev.package]
      packages[index] = { ...packages[index], [key]: value }
      return { ...prev, package: packages }
    })
  }, [])

  const onAddPackage = React.useCallback(() => {
    setData((prev) => ({ ...prev, package: [...prev.package, emptyPackage()] }))
  }, [])

  const onRemovePackage = React.useCallback((index) => {
    setData((prev) => ({ ...prev, package: prev.package.filter((_, i) => i !== index) }))
  }, [])

  const onChange = React.useCallback((key, value) => {
    if (!section) return
    setError('')
    setData((prev) => ({
      ...prev,
      [section]: { ...prev[section], [key]: value },
    }))
  }, [section])

  return (
    <div style={{ maxWidth: 900 }}>
      <div style={{ display: 'flex', gap: 4, marginBottom: 14 }}>
        <span style={{ width: 24, height: 5, background: '#D99A00', transform: 'skewX(-24deg)' }}></span>
        <span style={{ width: 9, height: 5, background: '#087CF0', transform: 'skewX(-24deg)' }}></span>
      </div>

      <h1 style={{
        fontFamily: 'Montserrat, "Noto Sans SC", sans-serif',
        fontWeight: 800,
        fontSize: 30,
        letterSpacing: '-.02em',
        margin: '0 0 20px',
        color: '#001B45',
      }}>{c.title}</h1>

      {!submitted && (<div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
        {c.steps.map((label, i) => {
          const on = i === step
          return (
            <div
              key={i}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '11px 16px',
                border: `1.5px solid ${on ? '#087CF0' : '#DCE6F5'}`,
                borderRadius: 100,
                background: on ? 'rgba(8,124,240,.08)' : '#fff',
                color: on ? '#0768C9' : '#6C82A6',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'default',
              }}
            >
              <span style={{
                width: 20, height: 20, borderRadius: '50%',
                background: on ? '#087CF0' : '#EEF4FC',
                color: on ? '#fff' : '#6C82A6',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 11, fontWeight: 700,
              }}>{i + 1}</span>
              {label}
            </div>
          )
        })}
      </div>)}

      {submitted && result ? (
        <ShipmentSuccess app={app} result={result} token={token} onNew={onNew} onTrack={onTrack} />
      ) : (
        section ? (
          <ShipmentForm
            c={c}
            step={step}
            section={section}
            config={config}
            data={data}
            savedAddresses={savedAddresses}
            surcharges={surcharges}
            onSelectAddress={onSelectAddress}
            submitted={submitted}
            error={error}
            submitting={submitting || checkingDup}
            result={result}
            onChange={onChange}
            onPackageChange={onPackageChange}
            onAddPackage={onAddPackage}
            onRemovePackage={onRemovePackage}
            isAfterHours={isAfterHours}
            afterHoursMsg={afterHoursMsg}
            onBack={onBack}
            onNext={onNext}
            onFinish={onFinish}
            paypalCheckout={!contractMode && data.payment.method === 'paypal' && PAYPAL_CLIENT_ID ? (
              <PayPalButton
                createOrder={onPayPalCreateOrder}
                onApprove={(orderId) => onFinish(orderId)}
                onError={() => setError((prev) => prev || 'No se pudo completar el pago con PayPal.')}
              />
            ) : null}
            srvQuote={srvQuote}
            srvQuoteErr={srvQuoteErr}
            onRetryQuote={() => setQuoteRetry((r) => r + 1)}
            onCancelAll={onNew}
            prohibitedDoc={prohibitedDoc}
            prohibitedDocError={prohibitedDocError}
            contractInfo={contractInfo}
          />
        ) : (
          <div style={{
            background: '#fff', border: '1px solid #DCE6F5', borderRadius: 16,
            padding: 40, textAlign: 'center', color: '#6C82A6', fontSize: 15,
          }}>
            <div style={{ fontFamily: 'Montserrat, sans-serif', fontWeight: 700, color: '#001B45', marginBottom: 8, fontSize: 16 }}>
              {c.steps[step]}
            </div>
            {app.empty}
          </div>
        )
      )}

      {dupShipment && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 300,
          background: 'rgba(0,27,69,.45)', backdropFilter: 'blur(3px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
        }}>
          <div style={{
            background: '#fff', borderRadius: 18, width: '100%', maxWidth: 460,
            padding: 30, boxShadow: '0 24px 60px rgba(0,27,69,.3)',
          }}>
            <div style={{
              width: 52, height: 52, borderRadius: '50%', marginBottom: 18,
              background: 'rgba(217,154,0,.14)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#8A6300" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
                <path d="M12 9v4" /><path d="M12 17h.01" />
              </svg>
            </div>
            <h2 style={{
              fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 21,
              color: '#001B45', margin: '0 0 10px',
            }}>{c.dupTitle}</h2>
            <p style={{ margin: '0 0 18px', fontSize: 14, lineHeight: 1.65, color: '#6C82A6' }}>
              {(c.dupMsg || '').replace('{tracking}', dupShipment.tracking_number || `#${dupShipment.id}`).replace('{destination}', dupShipment.destination || '—')}
            </p>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px',
              background: '#F6FAFF', border: '1px solid #DCE6F5', borderRadius: 12,
              marginBottom: 22,
            }}>
              <span style={{
                padding: '5px 12px', borderRadius: 100, fontSize: 12, fontWeight: 700,
                background: 'rgba(8,124,240,.1)', color: '#0768C9', whiteSpace: 'nowrap',
              }}>{dupShipment.tracking_number || `#${dupShipment.id}`}</span>
              <span style={{ fontSize: 13, color: '#001B45', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {dupShipment.recipient_name || '—'} · {dupShipment.destination || '—'}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                onClick={() => setDupShipment(null)}
                style={{
                  flex: 1, padding: '13px', borderRadius: 11, cursor: 'pointer',
                  border: '1.5px solid #DCE6F5', background: '#fff',
                  color: '#001B45', fontSize: 14, fontWeight: 600,
                }}
              >{c.dupCancel}</button>
              <button
                type="button"
                onClick={() => { setDupShipment(null); setStep((s) => Math.min(s + 1, c.steps.length - 1)) }}
                style={{
                  flex: 1, padding: '13px', borderRadius: 11, cursor: 'pointer',
                  border: 'none', background: '#087CF0',
                  color: '#fff', fontSize: 14, fontWeight: 600,
                }}
              >{c.dupContinue}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function ShipmentCreate(props) {
  const [stripe, setStripe] = React.useState(null)
  React.useEffect(() => {
    let mounted = true
    loadStripe(PUBLISHABLE_KEY).then((s) => { if (mounted) setStripe(s) })
    return () => { mounted = false }
  }, [])
  if (!stripe) {
    return <div style={{ padding: 40, textAlign: 'center', color: '#6C82A6' }}>Cargando pasarela de pago…</div>
  }
  return (
    <Elements stripe={stripe}>
      <ShipmentCreateInner {...props} />
    </Elements>
  )
}
