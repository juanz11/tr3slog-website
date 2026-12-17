const API_URL = process.env.NEXT_PUBLIC_API_URL
  || import.meta.env?.VITE_API_URL
  || 'http://localhost:8000/api'

const API_BASE = API_URL.replace(/\/api\/?$/, '')
export const MEDIA_URL = `${API_BASE}/storage`

function headers(token) {
  const h = {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
  }
  if (token) h['Authorization'] = `Bearer ${token}`
  return h
}

async function handle(res) {
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    const details = Object.values(data.errors || {}).flat().join(' · ')
    const err = new Error(details || data.message || 'Error del servidor')
    err.code = data.code
    err.status = res.status
    throw err
  }
  return res.status === 204 ? null : res.json()
}

export const api = {
  register: (data) => fetch(`${API_URL}/register`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(data),
  }).then(handle),

  verifyPhone: (data) => fetch(`${API_URL}/verify-phone`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(data),
  }).then(handle),

  verifyCode: (data) => fetch(`${API_URL}/verify-code`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(data),
  }).then(handle),

  verifyInvitation: (token) => fetch(`${API_URL}/invitations/verify`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ token }),
  }).then(handle),

  acceptInvitation: (data) => fetch(`${API_URL}/invitations/accept`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(data),
  }).then(handle),

  login: (data) => fetch(`${API_URL}/login`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(data),
  }).then(handle),

  me: (token) => fetch(`${API_URL}/user`, {
    headers: headers(token),
  }).then(handle),

  changePassword: (data, token) => fetch(`${API_URL}/user/password`, {
    method: 'PUT',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(async (res) => {
    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      const details = Object.values(body.errors || {}).flat().join(' · ')
      const err = new Error(details || body.message_es || body.message || 'Error del servidor')
      err.body = body
      err.status = res.status
      throw err
    }
    return body
  }),

  updateUser: (id, data, token) => fetch(`${API_URL}/users/${id}`, {
    method: 'PUT',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  logout: (token) => fetch(`${API_URL}/logout`, {
    method: 'POST',
    headers: headers(token),
  }).then(handle),

  forgot: (data) => fetch(`${API_URL}/forgot-password`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(data),
  }).then(handle),

  reset: (data) => fetch(`${API_URL}/reset-password`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(data),
  }).then(handle),

  createQuote: (data) => fetch(`${API_URL}/app/quotes`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(data),
  }).then(handle),

  cancelShipment: (id, token) => fetch(`${API_URL}/shipments/${id}/cancel`, {
    method: 'POST',
    headers: headers(token),
  }).then(handle),

  reviewShipmentReturn: (id, token) => fetch(`${API_URL}/shipments/${id}/return-review`, {
    method: 'POST',
    headers: headers(token),
  }).then(handle),

  /* Empresas por contrato: admin */
  getContracts: (token) => fetch(`${API_URL}/contracts`, {
    headers: headers(token),
  }).then(handle),

  createContract: (data, token) => fetch(`${API_URL}/contracts`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  updateContract: (id, data, token) => fetch(`${API_URL}/contracts/${id}`, {
    method: 'PATCH',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  approveContract: (id, data, token) => fetch(`${API_URL}/contracts/${id}/approve`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data || {}),
  }).then(handle),

  rejectContract: (id, token) => fetch(`${API_URL}/contracts/${id}/reject`, {
    method: 'POST',
    headers: headers(token),
  }).then(handle),

  addContractQuota: (id, extra, token) => fetch(`${API_URL}/contracts/${id}/add-quota`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify({ extra }),
  }).then(handle),

  /* Empresa por contrato: ejecutivo/agente */
  createBulkImport: (data, token) => fetch(`${API_URL}/bulk-imports`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  updateBulkImport: (id, data, token) => fetch(`${API_URL}/bulk-imports/${id}`, {
    method: 'PATCH',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  getBulkImports: (token) => fetch(`${API_URL}/bulk-imports`, {
    headers: headers(token),
  }).then(handle),

  createBulkManifest: (id, data, token) => fetch(`${API_URL}/bulk-imports/${id}/manifest`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  parseBulkImport: (data, token) => fetch(`${API_URL}/bulk-import/parse`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  getCompany: (token) => fetch(`${API_URL}/company`, {
    headers: headers(token),
  }).then(handle),

  requestCompanyContract: (data, token) => fetch(`${API_URL}/company/contract-request`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  inviteTeamMember: (data, token) => fetch(`${API_URL}/company/team/invite`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  setTeamMemberStatus: (id, status, token) => fetch(`${API_URL}/company/team/${id}/status`, {
    method: 'PATCH',
    headers: headers(token),
    body: JSON.stringify({ status }),
  }).then(handle),

  removeTeamMember: (id, token) => fetch(`${API_URL}/company/team/${id}`, {
    method: 'DELETE',
    headers: headers(token),
  }).then(handle),

  cancelTeamInvitation: (id, token) => fetch(`${API_URL}/company/invitations/${id}`, {
    method: 'DELETE',
    headers: headers(token),
  }).then(handle),

  processShipmentReturn: (id, token) => fetch(`${API_URL}/shipments/${id}/return-process`, {
    method: 'POST',
    headers: headers(token),
  }).then(handle),

  getPendingReturnsCount: (token) => fetch(`${API_URL}/shipments/returns/pending-count`, {
    headers: headers(token),
  }).then(handle),

  getUnmanifestedCount: (token) => fetch(`${API_URL}/shipments/unmanifested-count`, {
    headers: headers(token),
  }).then(handle),

  trackShipment: (code) => fetch(`${API_URL}/app/shipments/track/${encodeURIComponent(code)}`, {
    headers: headers(),
  }).then(handle),

  trackQuote: (code) => fetch(`${API_URL}/app/quotes/track/${encodeURIComponent(code)}`, {
    headers: headers(),
  }).then(handle),

  getQuotes: (token) => fetch(`${API_URL}/quotes`, {
    headers: headers(token),
  }).then(handle),

  getMyQuotes: (token) => fetch(`${API_URL}/quotes/mine`, {
    headers: headers(token),
  }).then(handle),

  getPendingQuotesCount: (token) => fetch(`${API_URL}/quotes/pending-count`, {
    headers: headers(token),
  }).then(handle),

  updateQuoteStatus: (id, status, token) => fetch(`${API_URL}/quotes/${id}/status`, {
    method: 'PATCH',
    headers: headers(token),
    body: JSON.stringify({ status }),
  }).then(handle),

  getDrivers: (token) => fetch(`${API_URL}/drivers`, {
    headers: headers(token),
  }).then(handle),

  getLiveDriverLocations: (token) => fetch(`${API_URL}/driver-locations/live`, {
    headers: headers(token),
  }).then(handle),

  getDispatchBoard: (token) => fetch(`${API_URL}/dispatch-board`, {
    headers: headers(token),
  }).then(handle),

  getVehicleInspections: (token) => fetch(`${API_URL}/vehicle-inspections`, {
    headers: headers(token),
  }).then(handle),

  getClients: (token) => fetch(`${API_URL}/users/clients`, {
    headers: headers(token),
  }).then(handle),

  getZones: (token) => fetch(`${API_URL}/zones`, {
    headers: headers(token),
  }).then(handle),

  getCompanyVehicles: (token) => fetch(`${API_URL}/company-vehicles`, {
    headers: headers(token),
  }).then(handle),

  getCompanyVehicleTypes: (token) => fetch(`${API_URL}/company-vehicles/types`, {
    headers: headers(token),
  }).then(handle),

  createCompanyVehicle: (data, token) => fetch(`${API_URL}/company-vehicles`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  updateCompanyVehicle: (id, data, token) => fetch(`${API_URL}/company-vehicles/${id}`, {
    method: 'PUT',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  deleteCompanyVehicle: (id, token) => fetch(`${API_URL}/company-vehicles/${id}`, {
    method: 'DELETE',
    headers: headers(token),
  }).then(handle),

  getStations: (token) => fetch(`${API_URL}/stations`, {
    headers: headers(token),
  }).then(handle),

  createStation: (data, token) => fetch(`${API_URL}/stations`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  updateStation: (id, data, token) => fetch(`${API_URL}/stations/${id}`, {
    method: 'PUT',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  deleteStation: (id, token) => fetch(`${API_URL}/stations/${id}`, {
    method: 'DELETE',
    headers: headers(token),
  }).then(handle),

  createCompartment: (stationId, data, token) => fetch(`${API_URL}/stations/${stationId}/compartments`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  updateCompartment: (id, data, token) => fetch(`${API_URL}/compartments/${id}`, {
    method: 'PUT',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  deleteCompartment: (id, token) => fetch(`${API_URL}/compartments/${id}`, {
    method: 'DELETE',
    headers: headers(token),
  }).then(handle),

  issueAccessCode: (compartmentId, data, token) => fetch(`${API_URL}/compartments/${compartmentId}/access-codes`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  revokeAccessCodes: (compartmentId, token) => fetch(`${API_URL}/compartments/${compartmentId}/access-codes`, {
    method: 'DELETE',
    headers: headers(token),
  }).then(handle),

  getMessageThreads: (token) => fetch(`${API_URL}/driver-messages/threads`, {
    headers: headers(token),
  }).then(handle),

  getDriverMessages: (userId, token) => fetch(`${API_URL}/drivers/${userId}/messages`, {
    headers: headers(token),
  }).then(handle),

  sendDriverMessage: (userId, body, token) => fetch(`${API_URL}/drivers/${userId}/messages`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify({ body }),
  }).then(handle),

  markDriverThreadRead: (userId, token) => fetch(`${API_URL}/drivers/${userId}/messages/read-all`, {
    method: 'POST',
    headers: headers(token),
  }).then(handle),

  getUsers: (token) => fetch(`${API_URL}/users`, {
    headers: headers(token),
  }).then(handle),

  updateUserStatus: (id, status, token) => fetch(`${API_URL}/users/${id}/status`, {
    method: 'PATCH',
    headers: headers(token),
    body: JSON.stringify({ status }),
  }).then(handle),

  getRoles: (token) => fetch(`${API_URL}/roles`, {
    headers: headers(token),
  }).then(handle),

  getPermissions: (token) => fetch(`${API_URL}/permissions`, {
    headers: headers(token),
  }).then(handle),

  getPendingDocuments: (token) => fetch(`${API_URL}/documents/pending`, {
    headers: headers(token),
  }).then(handle),

  reviewDocument: (id, data, token) => fetch(`${API_URL}/documents/${id}/review`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  updateDriver: (userId, data, token) => fetch(`${API_URL}/drivers/${userId}`, {
    method: 'PATCH',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  createDriver: (formData, token) => {
    const h = { 'Accept': 'application/json' }
    if (token) h['Authorization'] = `Bearer ${token}`
    return fetch(`${API_URL}/drivers`, {
      method: 'POST',
      headers: h,
      body: formData,
    }).then(handle)
  },

  getIncidents: (token) => fetch(`${API_URL}/incidents`, {
    headers: headers(token),
  }).then(handle),

  createIncident: (data, token) => fetch(`${API_URL}/incidents`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  updateIncidentStatus: (id, status, token) => fetch(`${API_URL}/incidents/${id}/status`, {
    method: 'PATCH',
    headers: headers(token),
    body: JSON.stringify({ status }),
  }).then(handle),

  getShipments: (token) => fetch(`${API_URL}/shipments`, {
    headers: headers(token),
  }).then(handle),

  getShipment: (id, token) => fetch(`${API_URL}/shipments/${id}`, {
    headers: headers(token),
  }).then(handle),

  getShipmentDriverLocation: (id, token) => fetch(`${API_URL}/shipments/${id}/driver-location`, {
    headers: headers(token),
  }).then(handle),

  geoDirections: (params, token) => fetch(`${API_URL}/geo/directions?${new URLSearchParams(params)}`, {
    headers: headers(token),
  }).then(handle),

  geoGeocode: (address, token) => fetch(`${API_URL}/geo/geocode?${new URLSearchParams({ address })}`, {
    headers: headers(token),
  }).then(handle),

  updateShipmentStatus: (id, status, token) => fetch(`${API_URL}/shipments/${id}`, {
    method: 'PUT',
    headers: headers(token),
    body: JSON.stringify({ status }),
  }).then(handle),

  assignShipmentDriver: (id, driverId, token) => fetch(`${API_URL}/shipments/${id}/driver`, {
    method: 'PATCH',
    headers: headers(token),
    body: JSON.stringify({ driver_id: driverId || null }),
  }).then(handle),

  getShipmentRequests: (token, status) => fetch(`${API_URL}/shipments/requests/list${status ? `?status=${status}` : ''}`, {
    headers: headers(token),
  }).then(handle),

  getPendingShipmentRequestsCount: (token) => fetch(`${API_URL}/shipments/requests/pending-count`, {
    headers: headers(token),
  }).then(handle),

  getNotifications: (token) => fetch(`${API_URL}/notifications`, {
    headers: headers(token),
  }).then(handle),

  markNotificationRead: (id, token) => fetch(`${API_URL}/notifications/${id}/read`, {
    method: 'POST',
    headers: headers(token),
  }).then(handle),

  updateShipmentRequest: (id, data, token) => fetch(`${API_URL}/shipments/requests/${id}`, {
    method: 'PATCH',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  createPaymentIntent: (data, token) => fetch(`${API_URL}/payments/intent`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  createPayPalOrder: (data, token) => fetch(`${API_URL}/payments/paypal/order`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  getShippingQuote: (data, token) => fetch(`${API_URL}/pricing-config/quote`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  createShipment: (data, token) => fetch(`${API_URL}/shipments`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  getAddresses: (token) => fetch(`${API_URL}/addresses`, {
    headers: headers(token),
  }).then(handle),

  createAddress: (data, token) => fetch(`${API_URL}/addresses`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  updateAddress: (id, data, token) => fetch(`${API_URL}/addresses/${id}`, {
    method: 'PUT',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  deleteAddress: (id, token) => fetch(`${API_URL}/addresses/${id}`, {
    method: 'DELETE',
    headers: headers(token),
  }).then(handle),

  contact: (data) => fetch(`${API_URL}/contact`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(data),
  }).then(handle),

  getSupportTickets: (token) => fetch(`${API_URL}/support`, {
    headers: headers(token),
  }).then(handle),

  createSupport: (data, token) => fetch(`${API_URL}/support`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  getSupportTicket: (id, token) => fetch(`${API_URL}/support/${id}`, {
    headers: headers(token),
  }).then(handle),

  getAuditFiles: (token) => fetch(`${API_URL}/audit-files`, {
    headers: headers(token),
  }).then(handle),

  uploadAuditFile: (formData, token) => {
    const h = { 'Accept': 'application/json' }
    if (token) h['Authorization'] = `Bearer ${token}`
    return fetch(`${API_URL}/audit-files`, {
      method: 'POST',
      headers: h,
      body: formData,
    }).then(handle)
  },

  deleteAuditFile: (id, token) => fetch(`${API_URL}/audit-files/${id}`, {
    method: 'DELETE',
    headers: headers(token),
  }).then(handle),

  getLegalDocument: (type, token) => fetch(`${API_URL}/legal-documents/${type}/active`, {
    headers: headers(token),
  }).then(handle),

  getPricingConfig: (token) => fetch(`${API_URL}/pricing-config`, {
    headers: headers(token),
  }).then(handle),

  updatePricingConfig: (data, token) => fetch(`${API_URL}/pricing-config`, {
    method: 'PUT',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  getFinanceOverview: (token) => fetch(`${API_URL}/finance/overview`, {
    headers: headers(token),
  }).then(handle),

  getClientPayments: (token) => fetch(`${API_URL}/finance/client-payments`, {
    headers: headers(token),
  }).then(handle),

  reviewShipmentPayment: (id, data, token) => fetch(`${API_URL}/finance/shipments/${id}/payment`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  /* ---- Manifiestos — mesa de operaciones (Gestión de Manifiestos) ---- */

  getManifests: (token, status) => fetch(`${API_URL}/manifests${status ? `?status=${status}` : ''}`, {
    headers: headers(token),
  }).then(handle),

  getManifest: (id, token) => fetch(`${API_URL}/manifests/${id}`, {
    headers: headers(token),
  }).then(handle),

  createManifest: (data, token) => fetch(`${API_URL}/manifests`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data), // { codigo?, stops: [{tracking_code, shipment_id?}] }
  }).then(handle),

  /* Asignar chofer + vehículo (CREADO → ASIGNADO). */
  updateManifestStops: (id, stops, token) => fetch(`${API_URL}/manifests/${id}/stops`, {
    method: 'PUT',
    headers: headers(token),
    body: JSON.stringify({ stops }),
  }).then(handle),

  createTransferRequest: (data, token) => fetch(`${API_URL}/transfer-requests`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  resolveTransferRequest: (id, data, token) => fetch(`${API_URL}/transfer-requests/${id}/resolve`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data),
  }).then(handle),

  assignManifest: (id, data, token) => fetch(`${API_URL}/manifests/${id}/assignment`, {
    method: 'PATCH',
    headers: headers(token),
    body: JSON.stringify(data), // { driver_id, vehicle_id }
  }).then(handle),

  /* Traspasos */
  getTransferRequests: (token, status) => fetch(`${API_URL}/transfer-requests${status ? `?status=${status}` : ''}`, {
    headers: headers(token),
  }).then(handle),

  /* Operaciones aprueba o rechaza (rechazo: manifiesto vuelve a EN_RUTA). */
  resolveTransferRequest: (id, data, token) => fetch(`${API_URL}/transfer-requests/${id}/resolve`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data), // { approve, replacement_driver_id, replacement_vehicle_id, reject_reason }
  }).then(handle),

  /* ---- Manifiestos — Driver App (/driver/*) ---- */

  getDriverManifests: (token) => fetch(`${API_URL}/driver/manifests`, {
    headers: headers(token),
  }).then(handle),

  getDriverManifest: (id, token) => fetch(`${API_URL}/driver/manifests/${id}`, {
    headers: headers(token),
  }).then(handle),

  /* Chofer acepta o rechaza la asignación (rechazo: ASIGNADO → CREADO). */
  respondManifestAssignment: (id, accept, reason, token) => fetch(`${API_URL}/driver/manifests/${id}/assignment-response`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify({ accept, reason }),
  }).then(handle),

  startManifestRoute: (id, token) => fetch(`${API_URL}/driver/manifests/${id}/start`, {
    method: 'POST',
    headers: headers(token),
  }).then(handle),

  finalizeManifest: (id, token) => fetch(`${API_URL}/driver/manifests/${id}/finalize`, {
    method: 'POST',
    headers: headers(token),
  }).then(handle),

  /* POD: entrega exitosa por QR o ingreso manual (via: 'QR' | 'MANUAL').
     `data` puede ser JSON o FormData con archivo `evidence`. */
  registerManifestDelivery: (id, data, token) => {
    const isForm = typeof FormData !== 'undefined' && data instanceof FormData
    const h = { 'Accept': 'application/json' }
    if (token) h['Authorization'] = `Bearer ${token}`
    if (!isForm) h['Content-Type'] = 'application/json'
    return fetch(`${API_URL}/driver/manifests/${id}/deliveries`, {
      method: 'POST',
      headers: h,
      body: isForm ? data : JSON.stringify(data), // { detail_id?, code, via, evidence_url|foto_data_url, lat, lng, gps_accuracy, strict }
    }).then(handle)
  },

  /* Incidencia de entrega: motivo obligatorio (NO_ENTREGADO). */
  registerManifestFailure: (id, data, token) => fetch(`${API_URL}/driver/manifests/${id}/failures`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data), // { detail_id, reason, lat, lng }
  }).then(handle),

  /* Solicitud de traspaso (selección parcial vía detail_ids). */
  createTransferRequest: (manifestId, data, token) => fetch(`${API_URL}/driver/manifests/${manifestId}/transfer-requests`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data), // { reason, detail_ids }
  }).then(handle),

  /* El chofer confirma que llegó la asistencia vial tras un rechazo. */
  resolveManifestAssistance: (id, token) => fetch(`${API_URL}/driver/manifests/${id}/assistance-resolved`, {
    method: 'POST',
    headers: headers(token),
  }).then(handle),

  /* Handover físico (doble escaneo en punto de avería). */
  getHandoverStatus: (derivadoId, token) => fetch(`${API_URL}/driver/manifests/${derivadoId}/handover`, {
    headers: headers(token),
  }).then(handle),

  scanHandover: (derivadoId, data, token) => fetch(`${API_URL}/driver/manifests/${derivadoId}/handover/scan`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data), // { code, phase: 'out' | 'in', lat, lng }
  }).then(handle),

  closeHandover: (derivadoId, token) => fetch(`${API_URL}/driver/manifests/${derivadoId}/handover/close`, {
    method: 'POST',
    headers: headers(token),
  }).then(handle),

  /* ---- Hub / almacén (DCU-08) ---- */

  getHubManifests: (token) => fetch(`${API_URL}/hub/manifests`, {
    headers: headers(token),
  }).then(handle),

  /* Manifiesto + conciliación + escaneos. */
  getHubManifest: (id, token) => fetch(`${API_URL}/hub/manifests/${id}`, {
    headers: headers(token),
  }).then(handle),

  /* Escaneo de entrada (in) o salida (out) por paquete. */
  scanHubManifest: (id, data, token) => fetch(`${API_URL}/hub/manifests/${id}/scan`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data), // { codigo, phase: 'in' | 'out', notes? }
  }).then(handle),

  /* Marca la recepción del manifiesto en el hub. */
  receiveHubManifest: (id, token) => fetch(`${API_URL}/hub/manifests/${id}/receive`, {
    method: 'POST',
    headers: headers(token),
  }).then(handle),

  /* Despacho con escaneo de salida — bloqueado por diferencias sin ajuste. */
  dispatchHubManifest: (id, token) => fetch(`${API_URL}/hub/manifests/${id}/dispatch`, {
    method: 'POST',
    headers: headers(token),
  }).then(handle),

  /* Confirmación de entrega: escanea la etiqueta y marca el envío delivered. */
  deliverHubScan: (id, data, token) => fetch(`${API_URL}/hub/manifests/${id}/deliver-scan`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data), // { code }
  }).then(handle),

  /* Ajuste de inventario (solo anexado). type: FALTANTE|SOBRANTE|AVERIADO|OTRO */
  createHubAdjustment: (id, data, token) => fetch(`${API_URL}/hub/manifests/${id}/adjustments`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data), // { codigo, type, reason }
  }).then(handle),

  /* Supervisor aprueba/rechaza el ajuste pendiente. */
  resolveHubAdjustment: (id, data, token) => fetch(`${API_URL}/hub/adjustments/${id}/resolve`, {
    method: 'POST',
    headers: headers(token),
    body: JSON.stringify(data), // { approve, reason? }
  }).then(handle),

  /* Bitácora propia: escaneos registrados por el usuario actual. */
  hubMyScans: (token) => fetch(`${API_URL}/hub/my-scans`, {
    headers: headers(token),
  }).then(handle),
}
