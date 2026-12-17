import React from 'react'
import { appI18n } from '../i18n-app'
import NavIcon from './NavIcon'
import ShipmentRequests from './ShipmentRequests'
import ShipmentCreate from './ShipmentCreate'
import ShipmentsList from './ShipmentsList'
import BulkImport from './BulkImport'
import BulkImports from './BulkImports'
import Payments from './Payments'
import Addresses from './Addresses'
import Support from './Support'
import Quotes from './Quotes'
import Dispatch from './Dispatch'
import Drivers from './Drivers'
import Incidents from './Incidents'
import Audits from './Audits'
import PricingCalc from './PricingCalc'
import Users from './Users'
import Roles from './Roles'
import Manifest from './Manifest'
import Returns from './Returns'
import Fleet from './Fleet'
import Stations from './Stations'
import LiveTracking from './LiveTracking'
import ControlCenter from './ControlCenter'
import Hub, { HubScans } from './Hub'
import { AdminDashboardScreen } from './AdminConsole'
import adminDict from '../lib/adminDict'
import Profile from './Profile'
import BusinessPortalEntry from '../business-portal/portalEntry'
import Contracts from './Contracts'
import FinancePortalEntry from '../finance-portal/portalEntry'
import AdvancedOpsPortalEntry from '../advanced-ops-portal/portalEntry'
import { Pagination, usePagination, usePolling } from './Shared'
import { api } from '../api'

const STATUS_TONE = [
  { bg: '#EEF4FC', fg: '#10233F' },
  { bg: 'rgba(8,124,240,.1)', fg: '#0768C9' },
  { bg: 'rgba(217,154,0,.16)', fg: '#8A6300' },
  { bg: 'rgba(19,122,69,.12)', fg: '#0F5F36' },
  { bg: 'rgba(192,57,43,.1)', fg: '#A93226' },
]

const STATUS_COLORS = {
  pending: { bg: 'rgba(217,154,0,.12)', fg: '#8A6300' },
  processing: { bg: 'rgba(8,124,240,.1)', fg: '#0768C9' },
  approved: { bg: 'rgba(19,122,69,.12)', fg: '#0F5F36' },
  rejected: { bg: 'rgba(192,57,43,.1)', fg: '#A93226' },
}

export default function AppShell({ user, lang, langs, setLang, onLogout, onUserUpdate }) {
  const app = appI18n[lang] || appI18n.es
  const userRoles = user?.roles?.map((r) => r.name) || []
  const isAdminRole = userRoles.includes('admin')
  const isOperations = !isAdminRole && userRoles.includes('operations')
  const isOpsSupervisor = !isAdminRole && userRoles.includes('ops_supervisor')
  const isAdmin = isAdminRole || isOperations || isOpsSupervisor
  const isAdministrative = !isAdmin && userRoles.includes('administrative')
  const isHubStaff = !isAdmin && !isAdministrative && (userRoles.includes('hub_operation') || userRoles.includes('hub_supervisor'))
  const isFinance = !isAdmin && !isAdministrative && !isHubStaff && userRoles.includes('finance')
  const isExecutiveClient = !isAdmin && !isAdministrative && !isFinance && userRoles.includes('executive_client')
  const isShipmentAgent = !isAdmin && !isAdministrative && !isFinance && userRoles.includes('shipment_agent')
  const nav = isAdminRole
    ? { dashboard: app.navA.dashboard, incidents: app.navA.incidents, returns: app.navA.returns, imports: app.navA.imports, contracts: app.navA.contracts, audit: app.navA.audit, pricing: app.navA.pricing, users: app.navA.users, roles: app.navA.roles, profile: app.navA.profile }
    : isOpsSupervisor
      ? { ...app.navOps, profile: app.navA.profile }
      : isOperations
        ? Object.fromEntries(Object.entries(app.navA).filter(([k]) => !['console', 'ops', 'users', 'roles', 'pricing', 'hub', 'audit', 'contracts'].includes(k)))
        : isHubStaff
          ? { hub: app.navA.hub, despachos: app.navA.despachos, profile: app.navA.profile }
          : isFinance
            ? { returns: app.navA.returns, profile: app.navA.profile }
          : isAdministrative
            ? { users: app.navA.users, profile: app.navA.profile }
          : isShipmentAgent
            ? { dashboard: app.navC.dashboard, shipments: app.navC.shipments, create: app.navC.create, bulk: app.navC.bulk, addresses: app.navC.addresses, support: app.navC.support, profile: app.navC.profile }
            : Object.fromEntries(Object.entries(app.navC).filter(([k]) => !['contract', 'team', 'bulk'].includes(k)))
  const navGroups = isOpsSupervisor ? app.navOpsGroups : null
  const navKeys = Object.keys(nav)
  const [activeKey, setActiveKey] = React.useState(navKeys[0])
  const [hquery, setHquery] = React.useState('')
  const [searchInput, setSearchInput] = React.useState('')
  const [openShipmentId, setOpenShipmentId] = React.useState(null)
  const [openManifestId, setOpenManifestId] = React.useState(null)

  const submitSearch = () => {
    setHquery(searchInput.trim())
    setSearchInput('')
    setActiveKey(isAdmin ? 'dispatch' : 'shipments')
  }
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const [token, setToken] = React.useState(null)
  const [pendingQuotes, setPendingQuotes] = React.useState(0)
  const [pendingRequests, setPendingRequests] = React.useState(0)
  const [pendingReturns, setPendingReturns] = React.useState(0)
  const [requestToast, setRequestToast] = React.useState(0)
  const [unmanifested, setUnmanifested] = React.useState(0)
  const [manifestToast, setManifestToast] = React.useState(0)
  const maniSeenRef = React.useRef(null)
  const [requestKinds, setRequestKinds] = React.useState({ same_day: 0, driver: 0 })
  const [navTick, setNavTick] = React.useState(0)
  const [agentCompany, setAgentCompany] = React.useState('')
  const reqSeenRef = React.useRef(null)

  const markRequestsSeen = (count) => {
    const n = count ?? pendingRequests
    reqSeenRef.current = n
    try { localStorage.setItem('tr3slog-req-seen', String(n)) } catch (e) {}
    setRequestToast(0)
  }

  const markManifestSeen = () => {
    maniSeenRef.current = unmanifested
    try { localStorage.setItem('tr3slog-unmani-seen', String(unmanifested)) } catch (e) {}
    setManifestToast(0)
  }

  const goSection = (k) => {
    if (k === activeKey && k !== 'create') {
      try {
        if (k === 'addresses') localStorage.removeItem('tr3slog-address-draft')
      } catch (e) {}
      setNavTick((t) => t + 1)
    }
    else if (k !== activeKey) setActiveKey(k)
    setHquery('')
    setOpenShipmentId(null)
    if (k === 'requests') markRequestsSeen()
    if (k === 'manifest') markManifestSeen()
  }

  React.useEffect(() => {
    try {
      setToken(localStorage.getItem('tr3slog-token'))
    } catch (e) {}
  }, [])

  React.useEffect(() => {
    if (!token || !isShipmentAgent) { setAgentCompany(''); return }
    api.getCompany(token)
      .then((res) => setAgentCompany(res?.company?.name || ''))
      .catch(() => setAgentCompany(''))
  }, [token, isShipmentAgent])

  React.useEffect(() => {
    if (!token) return
    const fetchCount = async () => {
      try {
        const data = await api.getPendingQuotesCount(token)
        setPendingQuotes(data?.count ?? 0)
      } catch (e) {}
      if (!isOperations && !isOpsSupervisor) return
      try {
        let count = 0
        let kinds = null
        try {
          const data = await api.getPendingShipmentRequestsCount(token)
          count = data?.count ?? 0
          if (data?.same_day !== undefined || data?.driver !== undefined) {
            kinds = { same_day: data?.same_day ?? 0, driver: data?.driver ?? 0 }
          }
        } catch (e) {}
        if (kinds === null) {
          try {
            const data = await api.getShipmentRequests(token, 'pending')
            const list = Array.isArray(data) ? data : data.data || []
            count = list.length
            kinds = {
              same_day: list.filter((r) => r.type === 'same_day').length,
              driver: list.filter((r) => r.type !== 'same_day').length,
            }
          } catch (e2) {}
        }
        if (kinds !== null) setRequestKinds(kinds)
        if (reqSeenRef.current === null) {
          try { reqSeenRef.current = Number(localStorage.getItem('tr3slog-req-seen') || '0') } catch (e) { reqSeenRef.current = 0 }
        }
        if (count < reqSeenRef.current) {
          reqSeenRef.current = count
          try { localStorage.setItem('tr3slog-req-seen', String(count)) } catch (e) {}
        }
        if (count > reqSeenRef.current) {
          setRequestToast(count - reqSeenRef.current)
        }
        setPendingRequests(count)
      } catch (e) {}
      try {
        const um = await api.getUnmanifestedCount(token)
        const n = um?.count ?? 0
        if (maniSeenRef.current === null) {
          try { maniSeenRef.current = Number(localStorage.getItem('tr3slog-unmani-seen') || '0') } catch (e) { maniSeenRef.current = 0 }
        }
        if (n < maniSeenRef.current) {
          maniSeenRef.current = n
          try { localStorage.setItem('tr3slog-unmani-seen', String(n)) } catch (e) {}
        }
        if (n > maniSeenRef.current) setManifestToast(n - maniSeenRef.current)
        setUnmanifested(n)
      } catch (e) {}
      if (isAdmin || isFinance) {
        try {
          const data = await api.getPendingReturnsCount(token)
          const review = data?.count ?? 0
          const process = data?.pending_process ?? 0
          setPendingReturns(isFinance ? process : isAdminRole ? review + process : review)
        } catch (e) {}
      }
    }
    fetchCount()
    const interval = setInterval(fetchCount, 30000)
    return () => clearInterval(interval)
  }, [token, isOperations, isOpsSupervisor, isAdmin, isAdminRole, isFinance])

  React.useEffect(() => {
    if (!manifestToast) return
    const t = setTimeout(() => setManifestToast(0), 8000)
    return () => clearTimeout(t)
  }, [manifestToast])

  React.useEffect(() => {
    if (!requestToast) return
    const t = setTimeout(() => setRequestToast(0), 8000)
    return () => clearTimeout(t)
  }, [requestToast])

  const accountInitials = (user?.name || 'US').split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
  const accountName = user?.name || user?.email || 'Usuario'
  const isCustomerUser = !isAdmin && !isAdministrative && !isHubStaff && !isFinance &&
    (userRoles.length === 0 || userRoles.some((r) => ['customer', 'company', 'executive_client', 'shipment_agent'].includes(r)))
  const accountRole = isAdmin ? app.shell.admin : isHubStaff ? (app.navA?.hub || 'Hub / almacén') : isFinance ? (app.navA?.finance || 'Finanzas') : isShipmentAgent ? `Agente${agentCompany ? ` · ${agentCompany}` : ''}` : app.shell.portal

  const [shipments, setShipments] = React.useState([])

  const fetchShipments = React.useCallback(async () => {
    if (!token) return
    try {
      const data = await api.getShipments(token)
      setShipments(Array.isArray(data) ? data : data.data || [])
    } catch (e) {}
  }, [token])

  usePolling(fetchShipments, 30000)

  const isDash = activeKey === 'dashboard'
  const isCreate = activeKey === 'create'
  const isShipments = activeKey === 'shipments'
  const isPayments = activeKey === 'payments'
  const isAddresses = activeKey === 'addresses'
  const isSupport = activeKey === 'support'
  const isQuotes = activeKey === 'quotes'
  const isDispatch = activeKey === 'dispatch'
  const isRequests = activeKey === 'requests'
  const isDrivers = activeKey === 'drivers'
  const isIncidents = activeKey === 'incidents'
  const isReturns = activeKey === 'returns'
  const isFleet = activeKey === 'fleet'
  const isStations = activeKey === 'stations'
  const isAudit = activeKey === 'audit'
  const isPricing = activeKey === 'pricing'
  const isUsers = activeKey === 'users'
  const isRoles = activeKey === 'roles'
  const isManifest = activeKey === 'manifest'
  const isContracts = activeKey === 'contracts'
  const isBulk = activeKey === 'bulk'
  const isImports = activeKey === 'imports'
  const isTracking = activeKey === 'tracking'
  const isHub = activeKey === 'hub'
  const isDespachos = activeKey === 'despachos'
  const isAdash = isAdminRole && activeKey === 'dashboard'
  const isProfile = activeKey === 'profile'

  const Nav = ({ compact = false }) => (
    <nav className="app-nav" style={{ gap: compact ? 12 : 18 }}>
      {navGroups ? navGroups.map((g) => (
        <div key={g.key} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <div style={{
            fontSize: 10, fontWeight: 600, letterSpacing: '.16em', textTransform: 'uppercase',
            color: '#8B9DBA', margin: compact ? '0 0 8px' : '0 6px 8px',
          }}>
            {g.title}
          </div>
          {g.keys.map((k) => nav[k] && (
            <button
              key={k}
              onClick={() => { goSection(k); setMobileOpen(false) }}
              className={`app-nav-item ${k === activeKey ? 'on' : ''}`}
            >
              <NavIcon name={k} color={k === activeKey ? '#fff' : '#6C82A6'} />
              <span>{nav[k]}</span>
              {k === 'manifest' && unmanifested > 0 && (
                <span title={app.shell.newShipment} style={{
                  marginLeft: 'auto', minWidth: 20, height: 20, padding: '0 6px',
                  borderRadius: 100, background: '#C0392B', color: '#fff',
                  fontSize: 11, fontWeight: 700, display: 'inline-flex',
                  alignItems: 'center', justifyContent: 'center',
                }}>
                  {unmanifested}
                </span>
              )}
              {k === 'requests' && pendingRequests > 0 && (
                <span style={{
                  marginLeft: 'auto', minWidth: 20, height: 20, padding: '0 6px',
                  borderRadius: 100, background: '#C0392B', color: '#fff',
                  fontSize: 11, fontWeight: 700, display: 'inline-flex',
                  alignItems: 'center', justifyContent: 'center',
                }}>
                  {pendingRequests}
                </span>
              )}
              {k === 'returns' && pendingReturns > 0 && (
                <span style={{
                  marginLeft: 'auto', minWidth: 20, height: 20, padding: '0 6px',
                  borderRadius: 100, background: '#C0392B', color: '#fff',
                  fontSize: 11, fontWeight: 700, display: 'inline-flex',
                  alignItems: 'center', justifyContent: 'center',
                }}>
                  {pendingReturns}
                </span>
              )}
            </button>
          ))}
        </div>
      )) : navKeys.map((k) => {
        const on = k === activeKey
        return (
          <button
            key={k}
            onClick={() => { goSection(k); setMobileOpen(false) }}
            className={`app-nav-item ${on ? 'on' : ''}`}
          >
            <NavIcon name={k} color={on ? '#fff' : '#6C82A6'} />
            <span>{nav[k]}</span>
            {k === 'manifest' && unmanifested > 0 && (
              <span title={app.shell.newShipment} style={{
                marginLeft: 'auto', minWidth: 20, height: 20, padding: '0 6px',
                borderRadius: 100, background: '#C0392B', color: '#fff',
                fontSize: 11, fontWeight: 700, display: 'inline-flex',
                alignItems: 'center', justifyContent: 'center',
              }}>
                {unmanifested}
              </span>
            )}
            {k === 'requests' && pendingRequests > 0 && (
              <span style={{
                marginLeft: 'auto', minWidth: 20, height: 20, padding: '0 6px',
                borderRadius: 100, background: '#C0392B', color: '#fff',
                fontSize: 11, fontWeight: 700, display: 'inline-flex',
                alignItems: 'center', justifyContent: 'center',
              }}>
                {pendingRequests}
              </span>
            )}
            {k === 'returns' && pendingReturns > 0 && (
              <span style={{
                marginLeft: 'auto', minWidth: 20, height: 20, padding: '0 6px',
                borderRadius: 100, background: '#C0392B', color: '#fff',
                fontSize: 11, fontWeight: 700, display: 'inline-flex',
                alignItems: 'center', justifyContent: 'center',
              }}>
                {pendingReturns}
              </span>
            )}
          </button>
        )
      })}
    </nav>
  )

  const Langs = () => (
    <div className="app-langs">
      {langs.map((l) => (
        <button
          key={l.code}
          onClick={() => setLang(l.code)}
          className="app-lang-btn"
          style={{ background: l.bg, color: l.fg, borderColor: l.border }}
        >
          {l.label}
        </button>
      ))}
    </div>
  )

  const Sidebar = ({ mobile = false }) => (
    <>
      {!mobile && (
        <div style={{ fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 22, color: '#001B45', letterSpacing: '-.02em', display: 'flex', alignItems: 'center', gap: 3, margin: '6px 6px 0' }}>
          <span>TR3</span><span style={{ color: '#D99A00' }}>S</span><span>LOG</span>
        </div>
      )}
      {mobile && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 20, color: '#001B45', letterSpacing: '-.02em', display: 'flex', alignItems: 'center', gap: 3 }}>
            <span>TR3</span><span style={{ color: '#D99A00' }}>S</span><span>LOG</span>
          </div>
          <button onClick={() => setMobileOpen(false)} style={{ marginLeft: 'auto', width: 40, height: 40, border: '1.5px solid #DCE6F5', borderRadius: 10, background: '#fff', cursor: 'pointer', color: '#001B45', fontSize: 18, lineHeight: 1 }}>✕</button>
        </div>
      )}
      <div className="app-account" style={mobile ? { padding: 14 } : {}}>
        <span className="app-avatar" style={mobile ? { width: 40, height: 40, fontSize: 14 } : {}}>{accountInitials}</span>
        <div style={{ minWidth: 0 }}>
          <div className="app-account-name" style={mobile ? { fontSize: 14 } : {}}>{accountName}</div>
          <div className="app-account-role" style={mobile ? { fontSize: 12 } : {}}>{accountRole}</div>
        </div>
      </div>
      <Nav compact={mobile} />
      <div className="app-sidebar-foot" style={mobile ? { gap: 12, paddingTop: 16 } : {}}>
        <Langs />
        <button onClick={() => { onLogout(); setMobileOpen(false) }} className="app-signout" style={mobile ? { padding: 14, background: '#EEF4FC', color: '#001B45', borderRadius: 11 } : {}}>{app.shell.signout}</button>
      </div>
    </>
  )

  if (isOpsSupervisor) {
    return <AdvancedOpsPortalEntry lang={lang} setLang={setLang} user={user} token={token} onLogout={onLogout} />
  }

  if (isFinance) {
    return <FinancePortalEntry lang={lang} setLang={setLang} user={user} onLogout={onLogout} />
  }

  if (isExecutiveClient) {
    return <BusinessPortalEntry lang={lang} user={user} onLogout={onLogout} />
  }

  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <Sidebar />
      </aside>

      <div className="app-main">
        <header className="app-header">
          <div className="app-search" style={isHubStaff ? { visibility: 'hidden' } : undefined}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8B9DBA" strokeWidth="1.8">
              <circle cx="11" cy="11" r="7"></circle>
              <path d="M20 20l-4.5-4.5"></path>
            </svg>
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { submitSearch() } }}
              placeholder={app.shell.searchPh}
              aria-label={app.shell.searchHint}
            />
            <button onClick={submitSearch} className="app-search-btn">{app.shell.searchHint}</button>
          </div>
          {!isCreate && isCustomerUser && (
            <button onClick={() => setActiveKey('create')} style={{ marginLeft: 'auto', padding: '12px 18px', background: '#087CF0', border: 'none', borderRadius: 10, color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>
              {app.dash.newShipment}
            </button>
          )}
          <button onClick={() => setMobileOpen(true)} className="app-mobnav" aria-label="Menu">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M4 7h16M4 12h16M4 17h16"></path>
            </svg>
          </button>
        </header>

        {mobileOpen && (
          <div className="app-mob-drawer" onClick={() => setMobileOpen(false)}>
            <div className="app-mob-panel" onClick={(e) => e.stopPropagation()}>
              <Sidebar mobile />
            </div>
          </div>
        )}

        <main className="app-content" key={navTick}>
          {isCreate ? (
            <ShipmentCreate app={app} lang={lang} token={token} user={user} onTrack={(code) => { setHquery(code); setActiveKey('shipments') }} />
          ) : isShipments ? (
            <ShipmentsList app={app} token={token} query={hquery} onQueryChange={setHquery} selectId={openShipmentId} staff={isAdmin} companyName={isShipmentAgent ? agentCompany : null} />
          ) : isPayments ? (
            <Payments app={app} token={token} user={user} />
          ) : isAddresses ? (
            <Addresses app={app} token={token} />
          ) : isSupport ? (
            <Support app={app} token={token} />
          ) : isQuotes ? (
            <Quotes app={app} lang={lang} token={token} customer={!isAdmin} />
          ) : isDispatch ? (
            <Dispatch app={app} lang={lang} token={token} query={hquery} onQueryChange={setHquery} onOpenManifest={(id) => { setOpenManifestId(id ?? null); setActiveKey('manifest') }} />
          ) : isRequests ? (
            <ShipmentRequests app={app} lang={lang} token={token} />
          ) : isDrivers ? (
            <Drivers app={app} lang={lang} token={token} />
          ) : isIncidents ? (
            <Incidents app={app} lang={lang} token={token} />
          ) : isReturns ? (
            <Returns token={token} lang={lang} canReview={isAdmin} canEdit={isAdminRole} canProcess={isAdminRole || isFinance} financeView={isFinance} />
          ) : isFleet ? (
            <Fleet app={app} token={token} />
          ) : isStations ? (
            <Stations app={app} token={token} />
          ) : isAudit ? (
            <Audits app={app} lang={lang} token={token} />
          ) : isPricing ? (
            <PricingCalc app={app} lang={lang} token={token} />
          ) : isUsers ? (
            <Users app={app} lang={lang} token={token} currentUser={user} />
          ) : isRoles ? (
            <Roles lang={lang} token={token} />
          ) : isManifest ? (
            <Manifest app={app} token={token} lang={lang} selectId={openManifestId} />
          ) : isBulk ? (
            <BulkImport app={app} lang={lang} token={token} user={user} onGoAddresses={() => setActiveKey('addresses')} />
          ) : isImports ? (
            <BulkImports token={token} lang={lang} canSeeAll={isAdmin} canManifest={isOperations || isOpsSupervisor || isAdminRole} onOpenManifest={(id) => { setOpenManifestId(id ?? null); setActiveKey('manifest') }} />
          ) : isContracts ? (
            <Contracts app={app} lang={lang} token={token} />
          ) : isTracking ? (
            <LiveTracking app={app} token={token} />
          ) : isHub ? (
            <Hub
              token={token}
              canManage={isAdminRole || userRoles.includes('hub_operation') || userRoles.includes('hub_supervisor')}
              canResolve={isAdminRole || isOpsSupervisor || userRoles.includes('hub_supervisor')}
              userId={user?.id}
            />
          ) : isDespachos ? (
            <HubScans token={token} />
          ) : isAdash ? (
            <AdminDashboardScreen dict={adminDict} lang={lang} token={token} statuses={app.ship?.statuses || []} />
          ) : isProfile ? (
            <Profile app={app} user={user} token={token} onUserUpdate={onUserUpdate} />
          ) : isDash ? (
            <Dashboard app={app} lang={lang} token={token} shipments={shipments} onGo={setActiveKey} onOpenShipment={(id) => { setOpenShipmentId(id); setActiveKey('shipments') }} pendingQuotes={pendingQuotes} hquery={hquery} isAdmin={isAdmin} />
          ) : (
            <div className="app-empty">{app.empty}</div>
          )}
        </main>
      </div>

      {manifestToast > 0 && (
        <button
          onClick={() => { setOpenManifestId(null); setActiveKey('manifest'); markManifestSeen() }}
          style={{
            position: 'fixed', bottom: requestToast > 0 ? 96 : 24, right: 24, zIndex: 200,
            display: 'flex', alignItems: 'center', gap: 12,
            padding: '14px 18px', border: 'none', borderRadius: 12,
            background: '#001B45', color: '#fff', cursor: 'pointer',
            boxShadow: '0 12px 32px rgba(0,27,69,.35)', font: 'inherit', textAlign: 'left',
          }}
        >
          <span style={{
            width: 34, height: 34, borderRadius: 10, background: '#087CF0',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto',
          }}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8">
              <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.7 21a2 2 0 0 1-3.4 0" />
            </svg>
          </span>
          <span>
            <span style={{ display: 'block', fontSize: 13, fontWeight: 700 }}>{app.shell.newShipment || 'Nuevos envíos por manifestar'}</span>
            <span style={{ display: 'block', fontSize: 12, color: '#C6D6EF' }}>{(app.shell.newShipmentSub || '{n} envío(s) nuevo(s) sin manifiesto').replace('{n}', manifestToast)}</span>
          </span>
        </button>
      )}

      {requestToast > 0 && (
        <button
          onClick={() => { setActiveKey('requests'); markRequestsSeen() }}
          style={{
            position: 'fixed', bottom: 24, right: 24, zIndex: 200,
            display: 'flex', alignItems: 'center', gap: 12,
            padding: '14px 18px', border: 'none', borderRadius: 12,
            background: '#001B45', color: '#fff', cursor: 'pointer',
            boxShadow: '0 12px 32px rgba(0,27,69,.35)', font: 'inherit', textAlign: 'left',
          }}
        >
          <span style={{
            width: 34, height: 34, borderRadius: 10, background: '#C0392B',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto',
          }}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8">
              <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.7 21a2 2 0 0 1-3.4 0" />
            </svg>
          </span>
          <span>
            <span style={{ display: 'block', fontSize: 13, fontWeight: 700 }}>
              {requestKinds.same_day > 0
                ? (app.shell.newRequestClient || app.shell.newRequest)
                : app.shell.newRequest}
            </span>
            <span style={{ display: 'block', fontSize: 12, color: '#C6D6EF' }}>{app.shell.newRequestSub.replace('{n}', requestToast)}</span>
          </span>
        </button>
      )}
    </div>
  )
}

function Dashboard({ app, lang, token, shipments, onGo, onOpenShipment, pendingQuotes, hquery, isAdmin }) {
  const d = app.dash
  const q = app.quotes
  const [quotes, setQuotes] = React.useState([])

  const fetchQuotes = React.useCallback(async () => {
    if (!token) return
    try {
      const data = await api.getQuotes(token)
      setQuotes(Array.isArray(data) ? data : data.data || [])
    } catch (e) {}
  }, [token])

  usePolling(fetchQuotes, 30000)

  const statusToIdx = (status) => {
    let idx = 0
    if (typeof status === 'number') {
      idx = status
    } else {
      const s = String(status || '').toLowerCase()
      if (s === 'in_transit' || s === 'en tránsito' || s === 'en transito') idx = 0
      else if (s === 'in_route' || s === 'en ruta de entrega' || s === 'out_for_delivery') idx = 1
      else if (s === 'delivered' || s === 'entregado' || s === 'entregada') idx = 2
      else if (s === 'pending' || s === 'pendiente' || s === 'solicitud recibida' || s === 'assigned') idx = 3
      else if (s === 'incident' || s === 'incidencia') idx = 4
    }
    if (idx < 0 || idx >= STATUS_TONE.length) idx = 0
    return idx
  }

  const formatDate = (date) => {
    if (!date) return '—'
    const d = new Date(date)
    if (isNaN(d.getTime())) return '—'
    return d.toLocaleDateString(lang === 'es' ? 'es-ES' : lang === 'zh' ? 'zh-CN' : 'en-US', { day: 'numeric', month: 'short' })
  }

  const timeAgo = (date) => {
    if (!date) return ''
    const d = new Date(date)
    if (isNaN(d.getTime())) return ''
    const diff = Math.floor((new Date() - d) / 1000)
    const locale = lang === 'es' ? 'es' : lang === 'zh' ? 'zh-Hans' : 'en'
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
    if (diff < 60) return rtf.format(-diff, 'second')
    const min = Math.floor(diff / 60)
    if (min < 60) return rtf.format(-min, 'minute')
    const h = Math.floor(min / 60)
    if (h < 24) return rtf.format(-h, 'hour')
    const days = Math.floor(h / 24)
    if (days < 30) return rtf.format(-days, 'day')
    const months = Math.floor(days / 30)
    if (months < 12) return rtf.format(-months, 'month')
    const years = Math.floor(months / 12)
    return rtf.format(-years, 'year')
  }

  const ACTIVITY_TITLES = {
    es: {
      delivered: (sh) => `Entregado a ${sh.recipient_name || '—'}`,
      in_transit: () => 'Envío en tránsito',
      in_route: () => 'Conductor recogió la carga',
      pending: () => 'Nuevo envío creado',
      incident: () => 'Incidencia registrada',
      quote: () => 'Solicitud de cotización recibida',
    },
    en: {
      delivered: (sh) => `Delivered to ${sh.recipient_name || '—'}`,
      in_transit: () => 'Shipment in transit',
      in_route: () => 'Driver picked up the cargo',
      pending: () => 'New shipment created',
      incident: () => 'Incident reported',
      quote: () => 'Quote request received',
    },
    zh: {
      delivered: (sh) => `已送达给 ${sh.recipient_name || '—'}`,
      in_transit: () => '运单运输中',
      in_route: () => '司机已取货',
      pending: () => '已创建新运单',
      incident: () => '已报告异常',
      quote: () => '已收到报价请求',
    },
  }
  const labels = ACTIVITY_TITLES[lang] || ACTIVITY_TITLES.es

  const filteredRows = React.useMemo(() => {
    const qry = (hquery || '').trim().toLowerCase()
    const rows = shipments.map((sh) => ({
      id: String(sh.tracking_number || `#${sh.id}`),
      route: `${sh.origin || '—'} → ${sh.destination || '—'}`,
      statusIdx: statusToIdx(sh.status),
      eta: sh.eta || sh.estimated_delivery || formatDate(sh.updated_at || sh.created_at),
      raw: sh,
    }))
    if (!qry) return rows
    return rows.filter((r) =>
      (r.id || '').toLowerCase().includes(qry) ||
      (r.route || '').toLowerCase().includes(qry)
    )
  }, [hquery, shipments, lang])

  const activePager = usePagination(filteredRows, 5, hquery || '')

  const statusColor = (status) => STATUS_COLORS[status] || STATUS_COLORS.pending
  const statusLabel = (status) => (q.statuses?.[status] || status)

  const parseDate = (value) => {
    const date = value ? new Date(value) : null
    return date && !isNaN(date.getTime()) ? date : null
  }

  const inTransit = shipments.filter((sh) => {
    const idx = statusToIdx(sh.status)
    return idx === 0 || idx === 1
  }).length
  const deliveredThisMonth = shipments.filter((sh) => {
    const date = parseDate(sh.updated_at || sh.created_at)
    return statusToIdx(sh.status) === 2 && date && date.getMonth() === new Date().getMonth() && date.getFullYear() === new Date().getFullYear()
  }).length

  const delivered = shipments.filter((sh) => statusToIdx(sh.status) === 2)
  const measuredOnTime = delivered.filter((sh) => {
    const eta = parseDate(sh.eta || sh.estimated_delivery)
    const deliveredAt = parseDate(sh.delivered_at || sh.updated_at || sh.created_at)
    return eta && deliveredAt
  })
  const onTimeCount = measuredOnTime.filter((sh) => {
    const eta = new Date(sh.eta || sh.estimated_delivery)
    const deliveredAt = new Date(sh.delivered_at || sh.updated_at || sh.created_at)
    return deliveredAt <= eta
  }).length
  const onTimeRate = measuredOnTime.length ? `${Math.round((onTimeCount / measuredOnTime.length) * 100)}%` : d.kpis[2].v
  const onTimeLabel = lang === 'zh' ? '准时' : lang === 'en' ? 'on time' : 'a tiempo'
  const onTimeNote = measuredOnTime.length ? `${onTimeCount}/${measuredOnTime.length} ${onTimeLabel}` : d.kpis[2].n

  const activeNote = d.kpis[0].n.replace(/\d+/, String(inTransit))
  const kpis = [
    { ...d.kpis[0], v: String(shipments.length), n: activeNote },
    ...(isAdmin ? [
      { ...d.kpis[1], v: String(deliveredThisMonth) },
      { ...d.kpis[2], v: onTimeRate, n: onTimeNote },
    ] : []),
    { ...d.kpis[3], v: String(pendingQuotes) },
  ]

  const activityItems = shipments.map((sh) => {
    const status = String(sh.status || '').toLowerCase()
    const date = sh.updated_at || sh.created_at
    let title = labels.pending()
    if (status === 'delivered' || status === 'entregado' || status === 'entregada') title = labels.delivered(sh)
    if (status === 'in_transit' || status === 'en tránsito' || status === 'en transito') title = labels.in_transit(sh)
    if (status === 'in_route' || status === 'en ruta de entrega') title = labels.in_route(sh)
    if (status === 'incident' || status === 'incidencia') title = labels.incident(sh)
    return { t: title, m: `${sh.tracking_number || `#${sh.id}`} · ${timeAgo(date)}`, date }
  })
  const quoteItems = quotes.map((quote) => ({
    t: labels.quote(),
    m: `${quote.tracking_code || `#${quote.id}`} · ${timeAgo(quote.created_at)}`,
    date: quote.created_at,
  }))
  const recent = [...activityItems, ...quoteItems]
    .filter((a) => a.date)
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 5)
    .map(({ t, m }) => ({ t, m }))
  return (
    <div>
      <div className="app-motif" aria-hidden="true">
        <span style={{ background: '#D99A00' }}></span>
        <span style={{ background: '#087CF0', width: 9 }}></span>
      </div>
      <div className="app-greeting">{d.greeting}</div>
      <h1 className="app-h1">{d.title}</h1>

      <div className="app-kpis">
        {kpis.map((k, i) => (
          <div key={i} className="app-kpi">
            <div className="app-kpi-label">{k.l}</div>
            <div className="app-kpi-value">{k.v}</div>
            <div className="app-kpi-note">{k.n}</div>
          </div>
        ))}
      </div>

      {isAdmin && <ControlCenter app={app} token={token} />}

      <div className="app-split">
        <div className="app-card">
          <div className="app-card-head">
            <span className="app-card-title">{d.activeT}</span>
            <button onClick={() => {}} className="app-card-link">{d.seeAll}</button>
          </div>
          <div className="app-table-scroll">
            <div className="app-table">
              <div className="app-table-head">
                <span>{app.ship.cols[0]}</span>
                <span>{app.ship.cols[1]}</span>
                <span>{app.ship.cols[3]}</span>
                <span>{app.ship.cols[4]}</span>
              </div>
              {activePager.pageItems.map((r, i) => {
                const tone = STATUS_TONE[r.statusIdx] || STATUS_TONE[0]
                const statusText = app.ship.statuses[r.statusIdx] || '—'
                return (
                  <button key={i} onClick={() => onOpenShipment?.(r.raw.id)} className="app-table-row" style={{ cursor: 'pointer' }}>
                    <span className="app-table-id">{r.id}</span>
                    <span className="app-table-text">{r.route}</span>
                    <span className="app-status" style={{ background: tone.bg, color: tone.fg }}>
                      {statusText}
                    </span>
                    <span className="app-table-text">{r.eta}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <Pagination pager={activePager} labels={app.pager} showPerPage={false} />
        </div>

        <div className="app-stack">
          <div className="app-card" style={{ padding: 20 }}>
            <div className="app-card-title" style={{ marginBottom: 14 }}>{d.quickT}</div>
            <div className="app-quick-grid">
              {d.quick.map((q, i) => {
                const targets = ['create', 'shipments', 'support']
                if (isAdmin && targets[i] === 'create') return null
                return (
                  <button key={i} onClick={() => onGo?.(targets[i])} className="app-quick-btn">{q}</button>
                )
              })}
            </div>
          </div>

          <div className="app-card" style={{ padding: 20 }}>
            <div className="app-card-title" style={{ marginBottom: 14 }}>{q.title || 'Cotizaciones'}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {quotes.length === 0 && (
                <div style={{ color: '#6C82A6', fontSize: 14 }}>{q.empty}</div>
              )}
              {quotes.slice(0, 5).map((quote) => {
                const style = statusColor(quote.status)
                return (
                  <div key={quote.id} className="app-activity-item">
                    <span className="app-dot"></span>
                    <div style={{ minWidth: 0 }}>
                      <div className="app-activity-title">{quote.tracking_code || `#${quote.id}`}</div>
                      <div className="app-activity-meta">{quote.origin} → {quote.destination}</div>
                    </div>
                    <span className="app-status" style={{ marginLeft: 'auto', background: style.bg, color: style.fg }}>
                      {statusLabel(quote.status)}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="app-card" style={{ padding: 20 }}>
            <div className="app-card-title" style={{ marginBottom: 14 }}>{d.activityT}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {(recent.length ? recent : d.activity).map((a, i) => (
                <div key={i} className="app-activity-item">
                  <span className="app-dot"></span>
                  <div>
                    <div className="app-activity-title">{a.t}</div>
                    <div className="app-activity-meta">{a.m}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
