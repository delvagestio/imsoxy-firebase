/**
 * MODUL 3: AUTHENTICATION, ZERO-KNOWLEDGE DB2, FIREBASE AUTH & ROLE MANAGEMENT (v1.5.7)
 * Aplikasi : Inbound Management System - Oxygen Commerce Warehouse
 * Created by Delva Gestio • Powered by AI
 */

function toSyntheticFirebaseAuthEmail(usernameOrEmail) {
  const raw = String(usernameOrEmail || '').trim().toLowerCase();
  if (!raw) return '';
  if (raw.includes('@')) return raw;
  const slug = raw.replace(/[^a-z0-9._-]/g, '_');
  return `${slug}@ims-auth.oxygencommerce.local`;
}

function getDeterministicUidForUsername(username) {
  const clean = String(username || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  return clean ? `u_${clean}` : '';
}

function stripSensitiveFieldsFromUser(u) {
  if (!u || typeof u !== 'object') return null;
  const copy = { ...u };
  delete copy.password;
  return copy;
}

// 1. Inisialisasi Aplikasi Saat DOM Selesai Dimuat
window.addEventListener('DOMContentLoaded', async () => {
  if (!localStorage.getItem(CLOUD_URL_STORAGE_KEY)) {
    localStorage.setItem(CLOUD_URL_STORAGE_KEY, DEFAULT_CLOUD_DB_URL.replace(/\/+$/, ''));
  }

  lastCheckedTodayDateStr = getTodayDateStr();
  const initDateIndo = typeof formatIndonesianDateDisplay === 'function'
    ? formatIndonesianDateDisplay(lastCheckedTodayDateStr)
    : lastCheckedTodayDateStr;
  const initialSidebarDate = getEl('sidebarDateText');
  if (initialSidebarDate) initialSidebarDate.textContent = initDateIndo;
  const initialSideToday = getEl('sideTodayDate');
  if (initialSideToday) initialSideToday.textContent = 'Tanggal: ' + initDateIndo;

  initRolesTable();
  initUsersTable();
  populateRoleSelectInAuthModal();

  if (typeof tryAutoDiscoverFirebaseHostingConfig === 'function') {
    await tryAutoDiscoverFirebaseHostingConfig().catch(() => null);
  }

  const customDateEl = getEl('filterCustomDate');
  if (customDateEl) customDateEl.value = lastCheckedTodayDateStr;
  const startDateEl = getEl('filterStartDate');
  if (startDateEl) startDateEl.value = lastCheckedTodayDateStr;
  const endDateEl = getEl('filterEndDate');
  if (endDateEl) endDateEl.value = lastCheckedTodayDateStr;
  const unlCustomDateEl = getEl('unloadingCustomDate');
  if (unlCustomDateEl) unlCustomDateEl.value = lastCheckedTodayDateStr;

  // Pulihkan sesi login & Non-Extractable Session Key Bridge dari IndexedDB (untuk F5 reload)
  const parsedUser = readSavedSession();
  if (parsedUser) {
    if (typeof OxyCrypto !== 'undefined' && OxyCrypto && typeof OxyCrypto.restoreSessionWdkBridge === 'function') {
      await OxyCrypto.restoreSessionWdkBridge(parsedUser.uid || parsedUser.username).catch(() => false);
    }
    currentUser = parsedUser;
    enterApplication(false);
  } else {
    renderHeaderUserStatus();
    if (typeof updateFirstTimeSetupBannerVisibility === 'function') {
      updateFirstTimeSetupBannerVisibility();
    }
  }

  await initIndexedDB();
  await loadAllRecordsFromDB(false);
  if (typeof startClockAndSlaTicker === 'function') startClockAndSlaTicker();
  await initCloudSync();

  // Pastikan daftar akun lokal tanpa credential dari cache rusak segera diperbaiki dari DB 2
  // & akun legacy di-upgrade ke PBKDF2 lokal secara aman setelah boot sync.
  if (typeof upgradeUsersListLegacyPasswords === 'function') {
    await upgradeUsersListLegacyPasswords().catch(() => null);
  }
  if (!currentUser && typeof syncUsersDirectoryFromCloud === 'function') {
    const curUsers = getUsersList();
    const hasCreds = curUsers.some(u => u && (u.passwordHash || u.password));
    if (!hasCreds) {
      await syncUsersDirectoryFromCloud(Date.now(), { forceDirectFetch: true }).catch(() => null);
    }
  }
  if (typeof updateFirstTimeSetupBannerVisibility === 'function') {
    updateFirstTimeSetupBannerVisibility();
  }

  if (currentUser) {
    const latestUser = getUsersList().find(u => u && u.username && u.username.toLowerCase() === currentUser.username.toLowerCase());
    if (latestUser) {
      currentUser = { ...currentUser, ...stripSensitiveFieldsFromUser(latestUser) };
      persistSession(currentUser);
    }
    applyRolePermissionsUI(false);
    updateUIState(true);
  }
});

// 2. Normalisasi & Penyimpanan Tabel Role (v1.5.6 - Termasuk Template PO DB 12 & Feedback Inbound Multi-Ticket DB 11)
function normalizeRolesArray(roles) {
  return (roles || []).map(r => {
    const roleLower = String(r.roleName || '').toLowerCase();
    const isSuper = roleLower === 'superuser';
    const isKoord = roleLower.includes('koordinator') || roleLower.includes('coordinator');
    const isLeader = roleLower.includes('leader');
    const isSec = roleLower === 'security' || roleLower.includes('security');
    const isQc = roleLower === 'qc inbound' || roleLower.includes('qc');
    const isAdmin = roleLower.includes('admin');
    const isSeller = roleLower.includes('seller');
    const isBd = roleLower === 'bd partnership' || roleLower.includes('bd ') || roleLower.includes('partnership') || roleLower === 'bd';
    const defaultPdf = isAdmin || isKoord || isLeader || isSuper;
    const defaultBa = isAdmin || isKoord || isLeader || isSuper || isQc;
    const defaultMasterSku = isSuper || isKoord || isLeader || isAdmin || isQc || isSeller || isBd;
    const defaultScheduleInput = isSuper || isSeller || isBd;
    const defaultScheduleView = isSuper || isKoord || isLeader || isAdmin || isQc || isSeller || isBd;
    const defaultScheduleAction = isSuper || isSeller || isBd;
    const defaultViewCreatePo = isSuper || isKoord || isLeader || isAdmin || isQc || isSeller || isBd;
    const defaultInputCreatePo = isSuper || isKoord || isLeader || isAdmin || isSeller || isBd;
    const defaultEditDeleteCreatePo = isSuper || isKoord || isLeader || isAdmin || isSeller;
    const defaultViewFeedbackInbound = !isSec;
    const defaultCreateFuTicket = isSuper || isKoord || isLeader || isAdmin || isQc;
    const defaultReplyFeedbackChat = !isSec;
    const defaultCloseFuTicket = isSuper || isKoord || isLeader || isAdmin || isQc || isSeller || isBd;
    const defaultDeleteFuTicket = isSuper || isKoord || isLeader;
    const resolvedBa = typeof r.canManageBaInbound === 'boolean'
      ? r.canManageBaInbound
      : (typeof r.canManageBaTolakan === 'boolean' ? r.canManageBaTolakan : defaultBa);

    return {
      ...r,
      isSystem: isSuper,
      canInputInbound: typeof r.canInputInbound === 'boolean' ? r.canInputInbound : (isSec || isSuper),
      canViewPending: typeof r.canViewPending === 'boolean' ? r.canViewPending : (isSec || isQc || isLeader || isKoord || isSuper),
      canEditActiveVehicle: typeof r.canEditActiveVehicle === 'boolean' ? r.canEditActiveVehicle : (isSec || isKoord || isSuper),
      canEditActiveVehiclePhoto: typeof r.canEditActiveVehiclePhoto === 'boolean'
        ? r.canEditActiveVehiclePhoto
        : (typeof r.canEditFotoAntrian === 'boolean'
          ? r.canEditFotoAntrian
          : (typeof r.canRetakeGateInPhoto === 'boolean'
            ? r.canRetakeGateInPhoto
            : (isSec || isKoord || isSuper))),
      canViewUnloading: typeof r.canViewUnloading === 'boolean' ? r.canViewUnloading : (typeof r.canProcessUnloading === 'boolean' ? r.canProcessUnloading : (isQc || isLeader || isKoord || isSuper || isAdmin)),
      canInputQcPhotos: typeof r.canInputQcPhotos === 'boolean' ? r.canInputQcPhotos : (typeof r.canProcessUnloading === 'boolean' ? r.canProcessUnloading : (isQc || isLeader || isKoord || isSuper)),
      canProcessUnloading: typeof r.canProcessUnloading === 'boolean' ? r.canProcessUnloading : (isQc || isLeader || isKoord || isSuper),
      canInputQcBrandPalet: typeof r.canInputQcBrandPalet === 'boolean' ? r.canInputQcBrandPalet : (isQc || isLeader || isKoord || isSuper),
      canInputAdminPcsKoli: typeof r.canInputAdminPcsKoli === 'boolean' ? r.canInputAdminPcsKoli : (isAdmin || isLeader || isKoord || isSuper),
      canInputSjDo: typeof r.canInputSjDo === 'boolean' ? r.canInputSjDo : (isAdmin || isLeader || isKoord || isSuper),
      canUploadPdfSjDo: typeof r.canUploadPdfSjDo === 'boolean' ? r.canUploadPdfSjDo : (isAdmin || isLeader || isKoord || isSuper),
      canActionFuSeller: typeof r.canActionFuSeller === 'boolean' ? r.canActionFuSeller : (isAdmin || isQc || isLeader || isKoord || isSuper || isBd || isSeller),
      canViewFeedbackInbound: typeof r.canViewFeedbackInbound === 'boolean' ? r.canViewFeedbackInbound : defaultViewFeedbackInbound,
      canCreateFuTicket: typeof r.canCreateFuTicket === 'boolean' ? r.canCreateFuTicket : defaultCreateFuTicket,
      canReplyFeedbackChat: typeof r.canReplyFeedbackChat === 'boolean' ? r.canReplyFeedbackChat : defaultReplyFeedbackChat,
      canCloseFuTicket: typeof r.canCloseFuTicket === 'boolean' ? r.canCloseFuTicket : defaultCloseFuTicket,
      canDeleteFuTicket: typeof r.canDeleteFuTicket === 'boolean' ? r.canDeleteFuTicket : defaultDeleteFuTicket,
      canInputSlaReason: typeof r.canInputSlaReason === 'boolean' ? r.canInputSlaReason : (isAdmin || isLeader || isKoord || isSuper),
      canExportPdf: typeof r.canExportPdf === 'boolean' ? r.canExportPdf : defaultPdf,
      canVerifyBaInbound: typeof r.canVerifyBaInbound === 'boolean' ? r.canVerifyBaInbound : (isAdmin || isLeader || isKoord || isSuper),
      canReceiveGateInSpeakerAlert: typeof r.canReceiveGateInSpeakerAlert === 'boolean' ? r.canReceiveGateInSpeakerAlert : false,
      canManageBaInbound: resolvedBa,
      canManageBaTolakan: resolvedBa,
      canManageMasterSku: typeof r.canManageMasterSku === 'boolean' ? r.canManageMasterSku : defaultMasterSku,
      canInputScheduleInbound: typeof r.canInputScheduleInbound === 'boolean' ? r.canInputScheduleInbound : defaultScheduleInput,
      canViewScheduleInbound: typeof r.canViewScheduleInbound === 'boolean' ? r.canViewScheduleInbound : defaultScheduleView,
      canViewScheduleCalendar: typeof r.canViewScheduleCalendar === 'boolean' ? r.canViewScheduleCalendar : defaultScheduleView,
      canViewScheduleTable: typeof r.canViewScheduleTable === 'boolean' ? r.canViewScheduleTable : defaultScheduleView,
      canEditScheduleInbound: typeof r.canEditScheduleInbound === 'boolean' ? r.canEditScheduleInbound : defaultScheduleAction,
      canDeleteScheduleInbound: typeof r.canDeleteScheduleInbound === 'boolean' ? r.canDeleteScheduleInbound : defaultScheduleAction,
      canRescheduleInbound: typeof r.canRescheduleInbound === 'boolean' ? r.canRescheduleInbound : defaultScheduleAction,
      canExtendedEditScheduleInbound: typeof r.canExtendedEditScheduleInbound === 'boolean' ? r.canExtendedEditScheduleInbound : isSuper,
      canSuperuserEditDeleteSchedule: typeof r.canSuperuserEditDeleteSchedule === 'boolean' ? r.canSuperuserEditDeleteSchedule : isSuper,
      canViewCreatePo: typeof r.canViewCreatePo === 'boolean' ? r.canViewCreatePo : defaultViewCreatePo,
      canCreatePoManual: typeof r.canCreatePoManual === 'boolean' ? r.canCreatePoManual : defaultInputCreatePo,
      canBulkUploadPo: typeof r.canBulkUploadPo === 'boolean' ? r.canBulkUploadPo : defaultInputCreatePo,
      canEditDeletePo: typeof r.canEditDeletePo === 'boolean' ? r.canEditDeletePo : defaultEditDeleteCreatePo,
      canDownloadPdfPo: typeof r.canDownloadPdfPo === 'boolean' ? r.canDownloadPdfPo : defaultViewCreatePo,
      canViewMonitoring: typeof r.canViewMonitoring === 'boolean' ? r.canViewMonitoring : true,
      canViewMonitorMetrics: typeof r.canViewMonitorMetrics === 'boolean' ? r.canViewMonitorMetrics : true,
      canViewMonitorSlaAntrian: typeof r.canViewMonitorSlaAntrian === 'boolean' ? r.canViewMonitorSlaAntrian : true,
      canViewMonitorSlaBongkar: typeof r.canViewMonitorSlaBongkar === 'boolean' ? r.canViewMonitorSlaBongkar : (!isSec),
      canViewMonitorSlaArmada: typeof r.canViewMonitorSlaArmada === 'boolean' ? r.canViewMonitorSlaArmada : true,
      canViewMonitorSlaFuSeller: typeof r.canViewMonitorSlaFuSeller === 'boolean' ? r.canViewMonitorSlaFuSeller : (!isSec),
      canViewMonitorPieChart: typeof r.canViewMonitorPieChart === 'boolean' ? r.canViewMonitorPieChart : true,
      canViewMonitorBarChart: typeof r.canViewMonitorBarChart === 'boolean' ? r.canViewMonitorBarChart : true,
      canViewMonitorTicker: typeof r.canViewMonitorTicker === 'boolean' ? r.canViewMonitorTicker : true,
      canViewMonitorTable: typeof r.canViewMonitorTable === 'boolean' ? r.canViewMonitorTable : true,
      canExportCsv: typeof r.canExportCsv === 'boolean' ? r.canExportCsv : (isAdmin || isQc || isLeader || isKoord || isSuper),
      canDeleteInboundData: typeof r.canDeleteInboundData === 'boolean' ? r.canDeleteInboundData : isSuper,
      canManageUsers: typeof r.canManageUsers === 'boolean' ? r.canManageUsers : (isKoord || isSuper),
      canManageRoles: typeof r.canManageRoles === 'boolean' ? r.canManageRoles : (isKoord || isSuper),
      canManageCloudDb: typeof r.canManageCloudDb === 'boolean' ? r.canManageCloudDb : isSuper,
      canForceDb2Ways: typeof r.canForceDb2Ways === 'boolean' ? r.canForceDb2Ways : isSuper
    };
  });
}

function initRolesTable() {
  const existing = localStorage.getItem(ROLES_STORAGE_KEY);
  if (!existing) {
    safeSetItem(ROLES_STORAGE_KEY, JSON.stringify(INITIAL_ROLES));
  } else {
    try {
      const rawArr = JSON.parse(existing) || [];
      if (Array.isArray(INITIAL_ROLES)) {
        INITIAL_ROLES.forEach(seedRole => {
          const exists = rawArr.some(r => String(r && r.roleName || '').trim().toLowerCase() === String(seedRole.roleName || '').trim().toLowerCase());
          if (!exists) rawArr.push({ ...seedRole });
        });
      }
      const parsed = normalizeRolesArray(rawArr);
      safeSetItem(ROLES_STORAGE_KEY, JSON.stringify(parsed));
    } catch (e) {
      safeSetItem(ROLES_STORAGE_KEY, JSON.stringify(INITIAL_ROLES));
    }
  }
}

// Cache hasil parse+normalize role. Dikunci pada string mentah localStorage sehingga
// otomatis invalidasi bila ada penulis lain (saveRolesList maupun sinkronisasi cloud
// di db.js) yang mengubah isinya — tidak perlu koordinasi antar modul.
let _rolesCacheRaw = null;
let _rolesCacheList = null;

function getRolesList() {
  let raw = null;
  try {
    raw = localStorage.getItem(ROLES_STORAGE_KEY);
  } catch (e) {
    raw = null;
  }
  if (raw === _rolesCacheRaw && _rolesCacheList) return _rolesCacheList.slice();
  try {
    const list = normalizeRolesArray(JSON.parse(raw) || INITIAL_ROLES);
    _rolesCacheRaw = raw;
    _rolesCacheList = list;
    return list.slice();
  } catch (e) {
    return INITIAL_ROLES.slice();
  }
}

async function saveRolesList(roles) {
  const normalized = normalizeRolesArray(roles);
  _rolesCacheRaw = null;
  _rolesCacheList = null;
  safeSetItem(ROLES_STORAGE_KEY, JSON.stringify(normalized));
  await pushRolesToCloud(normalized);
  populateRoleSelectInAuthModal();
  if (currentUser) {
    applyRolePermissionsUI(false);
    if (activeTabName === 'monitorschedule' && typeof renderScheduleInboundSection === 'function') {
      renderScheduleInboundSection();
    }
  }
}

function getRolePermission(roleName) {
  const roles = getRolesList();
  const cleanName = String(roleName || '').trim().toLowerCase();
  const found = roles.find(r => String(r.roleName || '').trim().toLowerCase() === cleanName);
  if (found) return found;

  const isSuper = cleanName === 'superuser';
  const isKoord = cleanName.includes('koordinator') || cleanName.includes('coordinator');
  const isLeader = cleanName.includes('leader');
  const isAdmin = cleanName.includes('admin');
  const isQc = cleanName.includes('qc');
  const isSec = cleanName.includes('security');
  const isSeller = cleanName.includes('seller');
  const isBd = cleanName === 'bd partnership' || cleanName.includes('bd ') || cleanName.includes('partnership') || cleanName === 'bd';

  return {
    roleName: roleName,
    canInputInbound: isSec || isSuper,
    canViewPending: isSec || isQc || isLeader || isKoord || isSuper,
    canEditActiveVehicle: isSec || isKoord || isSuper,
    canEditActiveVehiclePhoto: isSec || isKoord || isSuper,
    canViewUnloading: isQc || isLeader || isKoord || isSuper || isAdmin,
    canInputQcPhotos: isQc || isLeader || isKoord || isSuper,
    canProcessUnloading: isQc || isLeader || isKoord || isSuper,
    canInputQcBrandPalet: isQc || isLeader || isKoord || isSuper,
    canInputAdminPcsKoli: isAdmin || isLeader || isKoord || isSuper,
    canInputSjDo: isAdmin || isLeader || isKoord || isSuper,
    canUploadPdfSjDo: isAdmin || isLeader || isKoord || isSuper,
    canActionFuSeller: isAdmin || isQc || isLeader || isKoord || isSuper || isBd || isSeller,
    canViewFeedbackInbound: !isSec,
    canCreateFuTicket: isSuper || isKoord || isLeader || isAdmin || isQc,
    canReplyFeedbackChat: !isSec,
    canCloseFuTicket: isSuper || isKoord || isLeader || isAdmin || isQc || isSeller || isBd,
    canDeleteFuTicket: isSuper || isKoord || isLeader,
    canInputSlaReason: isAdmin || isLeader || isKoord || isSuper,
    canExportPdf: isAdmin || isLeader || isKoord || isSuper,
    canManageBaInbound: isAdmin || isLeader || isKoord || isSuper || isQc,
    canManageBaTolakan: isAdmin || isLeader || isKoord || isSuper || isQc,
    canVerifyBaInbound: isAdmin || isLeader || isKoord || isSuper,
    canManageMasterSku: isSuper || isKoord || isLeader || isAdmin || isQc || isSeller || isBd,
    canInputScheduleInbound: isSuper || isSeller || isBd,
    canViewScheduleInbound: isSuper || isKoord || isLeader || isAdmin || isQc || isSeller || isBd,
    canViewScheduleCalendar: isSuper || isKoord || isLeader || isAdmin || isQc || isSeller || isBd,
    canViewScheduleTable: isSuper || isKoord || isLeader || isAdmin || isQc || isSeller || isBd,
    canEditScheduleInbound: isSuper || isSeller || isBd,
    canDeleteScheduleInbound: isSuper || isSeller || isBd,
    canRescheduleInbound: isSuper || isSeller || isBd,
    canExtendedEditScheduleInbound: isSuper,
    canSuperuserEditDeleteSchedule: isSuper,
    canViewCreatePo: isSuper || isKoord || isLeader || isAdmin || isQc || isSeller || isBd,
    canCreatePoManual: isSuper || isKoord || isLeader || isAdmin || isSeller || isBd,
    canBulkUploadPo: isSuper || isKoord || isLeader || isAdmin || isSeller || isBd,
    canEditDeletePo: isSuper || isKoord || isLeader || isAdmin || isSeller,
    canDownloadPdfPo: isSuper || isKoord || isLeader || isAdmin || isQc || isSeller || isBd,
    canReceiveGateInSpeakerAlert: false,
    canViewMonitoring: true,
    canViewMonitorMetrics: true,
    canViewMonitorSlaAntrian: true,
    canViewMonitorSlaBongkar: !isSec,
    canViewMonitorSlaArmada: true,
    canViewMonitorSlaFuSeller: !isSec,
    canViewMonitorPieChart: true,
    canViewMonitorBarChart: true,
    canViewMonitorTicker: true,
    canViewMonitorTable: true,
    canExportCsv: isAdmin || isQc || isLeader || isKoord || isSuper,
    canDeleteInboundData: isSuper,
    canManageUsers: isKoord || isSuper,
    canManageRoles: isKoord || isSuper,
    canManageCloudDb: isSuper,
    canForceDb2Ways: isSuper
  };
}

function populateRoleSelectInAuthModal() {
  const select = getEl('modalRole');
  if (!select) return;
  const roles = getRolesList();
  const isSuper = currentUser && currentUser.role === 'Superuser';
  const availableRoles = roles.filter(r => {
    const rLow = String(r.roleName || '').toLowerCase();
    if (!currentUser) {
      return rLow !== 'superuser' && !rLow.includes('koordinator') && !rLow.includes('coordinator');
    }
    return isSuper || rLow !== 'superuser';
  });
  select.innerHTML = availableRoles.map(r => `<option value="${r.roleName}">${r.roleName}</option>`).join('');
}

// 3. Penyimpanan Tabel Users & Benteng Pertahanan Akun (Data Safeguard Defense Layer)
const OXY_DELETED_USERS_STORAGE_KEY = 'oxy_deleted_users_v1';
const OXY_USERS_BACKUP_STORAGE_KEY = 'oxy_users_safeguard_backup';

function getExplicitlyDeletedUsernames() {
  try {
    const raw = localStorage.getItem(OXY_DELETED_USERS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) {
      return new Set(parsed.map(u => String(u || '').trim().toLowerCase()).filter(Boolean));
    }
  } catch (e) {}
  return new Set();
}

function recordExplicitlyDeletedUser(username) {
  if (!username) return;
  const clean = String(username).trim().toLowerCase();
  if (clean === 'superuser') return;
  const set = getExplicitlyDeletedUsernames();
  set.add(clean);
  try {
    localStorage.setItem(OXY_DELETED_USERS_STORAGE_KEY, JSON.stringify(Array.from(set)));
  } catch (e) {}
}

function unrecordExplicitlyDeletedUser(username) {
  if (!username) return;
  const clean = String(username).trim().toLowerCase();
  const set = getExplicitlyDeletedUsernames();
  if (set.has(clean)) {
    set.delete(clean);
    try {
      localStorage.setItem(OXY_DELETED_USERS_STORAGE_KEY, JSON.stringify(Array.from(set)));
    } catch (e) {}
  }
}

function getSuperuserDefaultAccount() {
  try {
    const override = JSON.parse(localStorage.getItem(SUPERUSER_OVERRIDE_STORAGE_KEY) || 'null');
    if (override && override.username) {
      return stripSensitiveFieldsFromUser({ ...override, role: 'Superuser' });
    }
  } catch (e) {}
  return null;
}

/**
 * BENTENG PERTAHANAN MULTI-LAYER DATA AKUN TANPA PASSWORD PLAINTEXT (mergeAndProtectUsers):
 * Menggabungkan akun dari Directory Cloud & Cache Lokal secara aman,
 * membuang password plaintext & tidak pernah menyuntikkan fallback password default.
 */
function mergeAndProtectUsers(incomingList, existingList) {
  const deletedSet = getExplicitlyDeletedUsernames();
  const userMap = new Map();

  function ingestUser(u) {
    if (!u || !u.username) return;
    const uname = String(u.username).trim();
    const unameLower = uname.toLowerCase();
    if (unameLower !== 'superuser' && deletedSet.has(unameLower)) {
      return;
    }
    const uid = String(u.uid || getDeterministicUidForUsername(uname));
    // Jika masih ada sisa field legacy plaintext sebelum migrasi, tahan sementara ONLY jika belum ada passwordHash
    const sanitized = {
      uid,
      username: uname,
      fullName: u.fullName || uname,
      role: u.role || 'Staff',
      department: u.department || '',
      active: u.active !== false,
      authVersion: Number(u.authVersion) || (u.passwordHash ? 2 : 1),
      updatedAtMs: Number(u.updatedAtMs) || 0
    };
    if (u.passwordHash && typeof u.passwordHash === 'object') {
      sanitized.passwordHash = u.passwordHash;
    } else if (u.password && !sanitized.passwordHash) {
      // Legacy transition flag in-memory only; dihapus setelah verifikasi PBKDF2
      sanitized._legacyPlaintextPendingUpgrade = true;
      sanitized.password = u.password;
    }
    if (u.privateSalt) sanitized.privateSalt = u.privateSalt;
    if (u.email) sanitized.email = u.email;
    if (u.phone) sanitized.phone = u.phone;
    if (u.birthDate) sanitized.birthDate = u.birthDate;
    if (u.gender) sanitized.gender = u.gender;

    if (!userMap.has(unameLower)) {
      userMap.set(unameLower, sanitized);
    } else {
      const prev = userMap.get(unameLower);
      const mergedHash = sanitized.passwordHash || prev.passwordHash;
      const mergedLegacyPwd = mergedHash ? undefined : (sanitized.password || prev.password);
      const merged = {
        ...prev,
        ...sanitized,
        uid: sanitized.uid || prev.uid,
        role: sanitized.role || prev.role,
        fullName: sanitized.fullName || prev.fullName || uname
      };
      if (mergedHash) {
        merged.passwordHash = mergedHash;
        delete merged.password;
        delete merged._legacyPlaintextPendingUpgrade;
      } else if (mergedLegacyPwd) {
        merged.password = mergedLegacyPwd;
        merged._legacyPlaintextPendingUpgrade = true;
      }
      if (sanitized.privateSalt || prev.privateSalt) {
        merged.privateSalt = sanitized.privateSalt || prev.privateSalt;
      }
      userMap.set(unameLower, merged);
    }
  }

  try {
    const backupRaw = localStorage.getItem(OXY_USERS_BACKUP_STORAGE_KEY);
    if (backupRaw) {
      const backupParsed = JSON.parse(backupRaw);
      if (Array.isArray(backupParsed)) backupParsed.forEach(ingestUser);
    }
  } catch (e) {}

  if (Array.isArray(existingList)) existingList.forEach(ingestUser);
  if (Array.isArray(incomingList)) incomingList.forEach(ingestUser);

  const result = Array.from(userMap.values());
  const defaultSuper = getSuperuserDefaultAccount();
  if (defaultSuper) {
    const superIdx = result.findIndex(u => String(u.username || '').toLowerCase() === String(defaultSuper.username || '').toLowerCase());
    if (superIdx === -1) {
      result.unshift(defaultSuper);
    } else {
      result[superIdx] = {
        ...defaultSuper,
        ...result[superIdx],
        role: 'Superuser',
        passwordHash: result[superIdx].passwordHash || defaultSuper.passwordHash,
        privateSalt: result[superIdx].privateSalt || defaultSuper.privateSalt
      };
      if (result[superIdx].passwordHash) delete result[superIdx].password;
    }
  }

  // Simpan ke secondary backup lokal (pertahankan legacy password sementara HANYA bila belum punya passwordHash agar tidak mengunci user lama sebelum auto-hash selesai)
  try {
    const safeForStorage = result.map(u => (u && u.passwordHash) ? stripSensitiveFieldsFromUser(u) : u);
    localStorage.setItem(OXY_USERS_BACKUP_STORAGE_KEY, JSON.stringify(safeForStorage));
  } catch (e) {}

  return result;
}

function ensureOnlySuperuserSeedAndCleanUsers(rawList) {
  let existing = [];
  try {
    const raw = localStorage.getItem(USERS_STORAGE_KEY);
    if (raw) existing = JSON.parse(raw);
  } catch (e) {}
  return mergeAndProtectUsers(rawList, existing);
}

function initUsersTable() {
  const raw = localStorage.getItem(USERS_STORAGE_KEY);
  let parsed = null;
  if (raw) {
    try {
      parsed = JSON.parse(raw);
    } catch (e) {
      parsed = null;
    }
  }
  const protectedUsers = mergeAndProtectUsers(parsed || [], []);
  // Hanya hapus field password jika passwordHash sudah terpasang; sisanya di-hash asinkron oleh upgradeUsersListLegacyPasswords()
  const nextUsers = protectedUsers.map(u => (u && u.passwordHash) ? stripSensitiveFieldsFromUser(u) : u);
  safeSetItem(USERS_STORAGE_KEY, JSON.stringify(nextUsers));
  _usersCacheRaw = null;
  _usersCacheList = null;
}

async function upgradeUsersListLegacyPasswords(sourceUsers = null) {
  const hasCrypto = (typeof OxyCrypto !== 'undefined' && OxyCrypto && OxyCrypto.hasSubtleCrypto());
  if (!hasCrypto) return false;
  const users = Array.isArray(sourceUsers) ? sourceUsers : getUsersList();
  let changed = false;
  const next = [];
  for (let i = 0; i < users.length; i++) {
    const u = users[i];
    if (!u || !u.username) continue;
    if (!u.passwordHash && u.password) {
      const hashObj = await OxyCrypto.hashPassword(String(u.password), OxyCrypto.generateSalt(16), OxyCrypto.DEFAULT_PBKDF2_ITERATIONS).catch(() => null);
      const privSalt = u.privateSalt || OxyCrypto.generateSalt(16);
      if (hashObj) {
        const clean = stripSensitiveFieldsFromUser({
          ...u,
          uid: u.uid || getDeterministicUidForUsername(u.username),
          passwordHash: hashObj,
          privateSalt: privSalt,
          authVersion: Math.max(Number(u.authVersion) || 1, 2)
        });
        delete clean._legacyPlaintextPendingUpgrade;
        next.push(clean);
        changed = true;
        continue;
      }
    }
    next.push(u.passwordHash ? stripSensitiveFieldsFromUser(u) : u);
  }
  if (changed) {
    _usersCacheRaw = null;
    _usersCacheList = null;
    safeSetItem(USERS_STORAGE_KEY, JSON.stringify(next));
    try {
      localStorage.setItem(OXY_USERS_BACKUP_STORAGE_KEY, JSON.stringify(next));
    } catch (_e) {}
  }
  return changed;
}

let _usersCacheRaw = null;
let _usersCacheList = null;

function getUsersList() {
  let raw = null;
  try {
    raw = localStorage.getItem(USERS_STORAGE_KEY);
  } catch (e) {
    raw = null;
  }
  if (raw === _usersCacheRaw && _usersCacheList) return _usersCacheList.slice();
  try {
    const parsed = JSON.parse(raw);
    const list = mergeAndProtectUsers(parsed || [], []);
    _usersCacheRaw = JSON.stringify(list);
    _usersCacheList = list;
    return list.slice();
  } catch (e) {
    const fallback = mergeAndProtectUsers([], []);
    _usersCacheRaw = JSON.stringify(fallback);
    _usersCacheList = fallback;
    return fallback.slice();
  }
}

async function saveUsersList(users, isAuthorizedDelete = false) {
  const currentList = getUsersList();
  const isActorSuperuser = currentUser && currentUser.role === 'Superuser';

  if (Array.isArray(users) && users.length < currentList.length && !isAuthorizedDelete) {
    if (!isActorSuperuser) {
      console.warn('[SECURITY GUARD] Pengurangan akun dibatalkan: Hanya Superuser yang berwenang menghapus akun!');
      alert('Operasi Dibatalkan: Hanya Superuser yang memiliki izin menghapus atau mengurangi akun staf!');
      return false;
    }
  }

  const cleaned = ensureOnlySuperuserSeedAndCleanUsers(users).map(u => {
    const out = stripSensitiveFieldsFromUser(u);
    if (out.passwordHash) {
      delete out.password;
      delete out._legacyPlaintextPendingUpgrade;
    }
    return out;
  });

  const superAcc = cleaned.find(u => String(u.role || '').toLowerCase() === 'superuser');
  if (superAcc) {
    localStorage.setItem(SUPERUSER_OVERRIDE_STORAGE_KEY, JSON.stringify(stripSensitiveFieldsFromUser(superAcc)));
  }
  _usersCacheRaw = null;
  _usersCacheList = null;
  safeSetItem(USERS_STORAGE_KEY, JSON.stringify(cleaned));
  try {
    localStorage.setItem(OXY_USERS_BACKUP_STORAGE_KEY, JSON.stringify(cleaned));
  } catch (e) {}

  await pushUsersToCloud(cleaned);
  return true;
}

// 4. Helper Cek Izin Aksi Operasional
function canCurrentUserActionGateInOut() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  return !!(perm && perm.canInputInbound);
}

function canCurrentUserEditActiveVehicle() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  return !!(perm && perm.canEditActiveVehicle);
}

function canCurrentUserEditActiveVehiclePhoto() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  if (!perm) return false;
  if (typeof perm.canEditActiveVehiclePhoto === 'boolean') return perm.canEditActiveVehiclePhoto;
  if (typeof perm.canEditFotoAntrian === 'boolean') return perm.canEditFotoAntrian;
  if (typeof perm.canRetakeGateInPhoto === 'boolean') return perm.canRetakeGateInPhoto;
  const roleLow = String(currentUser.role || '').trim().toLowerCase();
  return roleLow === 'superuser' || roleLow.includes('komandan') || roleLow.includes('security') || roleLow.includes('koordinator');
}

function canCurrentUserViewUnloading() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  if (!perm) return false;
  if (typeof perm.canViewUnloading === 'boolean') return perm.canViewUnloading;
  return !!(perm.canProcessUnloading || canUserAccessUnloadingMenu(perm));
}

function canCurrentUserProcessQcUnloading() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  if (!perm) return false;
  if (typeof perm.canInputQcPhotos === 'boolean') return perm.canInputQcPhotos;
  return !!perm.canProcessUnloading;
}

function canCurrentUserInputQcBrandPalet() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  return !!(perm && perm.canInputQcBrandPalet);
}

function canCurrentUserInputAdminPcsKoli() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  return !!(perm && perm.canInputAdminPcsKoli);
}

function canCurrentUserInputAdminSjDo() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  return !!(perm && perm.canInputSjDo);
}

function canCurrentUserUploadPdfSjDo() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  if (!perm) return false;
  if (typeof perm.canUploadPdfSjDo === 'boolean') return perm.canUploadPdfSjDo;
  const roleLow = String(currentUser.role || '').trim().toLowerCase();
  return roleLow === 'superuser' || roleLow.includes('koordinator') || roleLow.includes('coordinator') || roleLow.includes('admin');
}

function canCurrentUserInputSlaReason() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  return !!(perm && perm.canInputSlaReason);
}

function canCurrentUserTriggerFuSeller() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  return !!(perm && perm.canActionFuSeller);
}

function canCurrentUserCompleteFuSeller() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  return !!(perm && perm.canActionFuSeller);
}

function canUserAccessUnloadingMenu(perm) {
  if (!perm) return false;
  return !!(
    perm.canViewUnloading ||
    perm.canProcessUnloading ||
    perm.canInputQcPhotos ||
    perm.canInputQcBrandPalet ||
    perm.canInputAdminPcsKoli ||
    perm.canInputSjDo ||
    perm.canUploadPdfSjDo ||
    perm.canActionFuSeller ||
    perm.canInputSlaReason
  );
}

function canCurrentUserManageBaInbound() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  return !!(perm && (perm.canManageBaInbound || perm.canManageBaTolakan));
}

function canCurrentUserVerifyBaInbound() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  return !!(perm && perm.canVerifyBaInbound);
}

function canCurrentUserManageMasterSku() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  return !!(perm && perm.canManageMasterSku);
}

function canCurrentUserInputScheduleInbound() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  return !!(perm && perm.canInputScheduleInbound);
}

function canCurrentUserViewScheduleCalendar() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  if (!perm) return false;
  if (typeof perm.canViewScheduleCalendar === 'boolean') {
    return perm.canViewScheduleCalendar;
  }
  return perm.canViewScheduleInbound !== false;
}

function canCurrentUserViewScheduleTable() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  if (!perm) return false;
  if (typeof perm.canViewScheduleTable === 'boolean') {
    return perm.canViewScheduleTable;
  }
  return perm.canViewScheduleInbound !== false;
}

function canCurrentUserViewScheduleInbound() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  if (!perm) return false;
  if (typeof perm.canViewScheduleInbound === 'boolean') {
    return perm.canViewScheduleInbound;
  }
  return true;
}

function canCurrentUserEditScheduleInbound() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  return !!(perm && perm.canEditScheduleInbound);
}

function canCurrentUserDeleteScheduleInbound() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  return !!(perm && perm.canDeleteScheduleInbound);
}

function canCurrentUserRescheduleInbound() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  return !!(perm && perm.canRescheduleInbound);
}

function canCurrentUserExtendedEditScheduleInbound() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  return !!(perm && perm.canExtendedEditScheduleInbound);
}

function canCurrentUserSuperuserEditDeleteSchedule() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  return !!(perm && perm.canSuperuserEditDeleteSchedule);
}

function canCurrentUserViewCreatePo() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  if (!perm) return false;
  if (typeof perm.canViewCreatePo === 'boolean') return perm.canViewCreatePo;
  return perm.canViewScheduleInbound !== false;
}

function canCurrentUserCreatePoManual() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  if (!perm) return false;
  if (typeof perm.canCreatePoManual === 'boolean') return perm.canCreatePoManual;
  return !!perm.canInputScheduleInbound;
}

function canCurrentUserBulkUploadPo() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  if (!perm) return false;
  if (typeof perm.canBulkUploadPo === 'boolean') return perm.canBulkUploadPo;
  return !!perm.canInputScheduleInbound;
}

function canCurrentUserEditDeletePo() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  if (!perm) return false;
  if (typeof perm.canEditDeletePo === 'boolean') return perm.canEditDeletePo;
  return !!perm.canEditScheduleInbound;
}

function canCurrentUserDownloadPdfPo() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  if (!perm) return false;
  if (typeof perm.canDownloadPdfPo === 'boolean') return perm.canDownloadPdfPo;
  return perm.canViewCreatePo !== false;
}

function canCurrentUserViewFeedbackInbound() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  if (!perm) return false;
  if (typeof perm.canViewFeedbackInbound === 'boolean') return perm.canViewFeedbackInbound;
  return !!perm.canActionFuSeller;
}

function canCurrentUserCreateFuTicket() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  if (!perm) return false;
  if (typeof perm.canCreateFuTicket === 'boolean') return perm.canCreateFuTicket;
  return !!perm.canActionFuSeller;
}

function canCurrentUserReplyFeedbackChat() {
  if (!currentUser) return false;
  const roleLow = String(currentUser.role || '').trim().toLowerCase();
  if (
    roleLow === 'superuser' ||
    roleLow.includes('koordinator') ||
    roleLow.includes('coordinator') ||
    roleLow.includes('leader') ||
    roleLow.includes('qc') ||
    roleLow.includes('admin') ||
    roleLow.includes('seller') ||
    roleLow.includes('bd') ||
    roleLow.includes('partnership')
  ) {
    return true;
  }
  const perm = getRolePermission(currentUser.role);
  return Boolean(perm && (perm.canReplyFeedbackChat === true || perm.canActionFuSeller));
}

function canCurrentUserCloseFuTicket() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  if (!perm) return false;
  if (typeof perm.canCloseFuTicket === 'boolean') return perm.canCloseFuTicket;
  return !!perm.canActionFuSeller;
}

function canCurrentUserDeleteFuTicket() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  if (!perm) return false;
  if (typeof perm.canDeleteFuTicket === 'boolean') return perm.canDeleteFuTicket;
  const roleLow = String(currentUser.role || '').trim().toLowerCase();
  return roleLow === 'superuser' || roleLow.includes('koordinator') || roleLow.includes('leader');
}

function canCurrentUserExportCsv() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  return !!(perm && perm.canExportCsv);
}

function canCurrentUserExportPdf() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  return !!(perm && perm.canExportPdf);
}

function canCurrentUserDeleteInboundData() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  return !!(perm && perm.canDeleteInboundData);
}

function canCurrentUserManageUsers() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  return !!(perm && perm.canManageUsers);
}

function canCurrentUserManageRoles() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  return !!(perm && perm.canManageRoles);
}

function canCurrentUserManageCloudDb() {
  if (!currentUser) return false;
  const perm = getRolePermission(currentUser.role);
  return !!(perm && perm.canManageCloudDb);
}

// 5. Login, Sesi, Header Status, Sidebar Tree & Navigasi Tab
function renderHeaderUserStatus() {
  const statusEl = getEl('userStatusText');
  const sidebarAccEl = getEl('sidebarUserAccountName');
  const sidebarRoleEl = getEl('sidebarUserAccountRole');
  const sidebarInitialsEl = getEl('sidebarUserAvatarInitials');
  const mobileInitialsEl = getEl('mobileHeaderAvatarInitials');
  const mobileDropNameEl = getEl('mobileDropdownUserName');
  const mobileDropRoleEl = getEl('mobileDropdownUserRole');
  const sidebarWrap = getEl('sidebarUserAccountWrap');
  if (!currentUser) {
    // Belum login: tampilkan teks "Belum Login" saja (tanpa badge role & caret).
    if (statusEl) {
      statusEl.innerHTML = `<span id="headerRoleBadge" class="text-[10px] sm:text-[11px] text-slate-400 font-semibold">Belum Login</span>`;
    }
    const caret = getEl('headerRoleCaret');
    if (caret) caret.classList.add('hidden');
    const headerBtn = statusEl ? statusEl.closest('button') : null;
    if (headerBtn) headerBtn.disabled = true;
    if (sidebarWrap) sidebarWrap.disabled = true;
    if (sidebarAccEl) sidebarAccEl.textContent = '-';
    if (sidebarRoleEl) sidebarRoleEl.textContent = '-';
    if (sidebarInitialsEl) sidebarInitialsEl.textContent = 'SI';
    if (mobileInitialsEl) mobileInitialsEl.textContent = 'SI';
    if (mobileDropNameEl) mobileDropNameEl.textContent = '-';
    if (mobileDropRoleEl) mobileDropRoleEl.textContent = '-';
    if (typeof syncSidebarTopOffset === 'function') syncSidebarTopOffset();
    return;
  }
  // Sudah login: tampilkan badge role + caret dropdown akun.
  const headerBtn = statusEl ? statusEl.closest('button') : null;
  if (headerBtn) headerBtn.disabled = false;
  if (sidebarWrap) sidebarWrap.disabled = false;
  if (statusEl) {
    statusEl.innerHTML = `
      <span id="headerRoleBadge" class="bg-[#dce9ff] text-[#003194] border border-[#003194]/20 px-2 py-0.5 rounded-lg text-[9px] sm:text-xs font-extrabold uppercase tracking-wider">${currentUser.role}</span>
      <i id="headerRoleCaret" class="fa-solid fa-caret-down text-[10px] text-[#003194]"></i>
    `;
  }
  const words = String(currentUser.fullName || currentUser.username || 'SI').trim().split(/\s+/).filter(Boolean);
  const initials = words.length >= 2
    ? (words[0][0] + words[1][0]).toUpperCase()
    : String(words[0] || 'SI').slice(0, 2).toUpperCase();
  if (sidebarInitialsEl) sidebarInitialsEl.textContent = initials;
  if (mobileInitialsEl) mobileInitialsEl.textContent = initials;
  if (mobileDropNameEl) mobileDropNameEl.textContent = currentUser.fullName || '-';
  if (mobileDropRoleEl) mobileDropRoleEl.textContent = currentUser.role || 'Staf Operasional';
  // Nama Akun dan Jabatan di Sidebar (Rata Kiri, Bersih Tanpa Prefix)
  if (sidebarAccEl) {
    sidebarAccEl.textContent = currentUser.fullName || '-';
  }
  if (sidebarRoleEl) {
    sidebarRoleEl.textContent = currentUser.role || 'Staf Operasional';
  }
  if (typeof syncSidebarTopOffset === 'function') syncSidebarTopOffset();
}

function syncLoginInputs(source) {
  const deskUser = getEl('loginUsername');
  const mobUser = getEl('loginUsernameMobile');
  const deskPass = getEl('loginPassword');
  const mobPass = getEl('loginPasswordMobile');
  if (source === 'mobile') {
    if (deskUser && mobUser) deskUser.value = mobUser.value;
    if (deskPass && mobPass) deskPass.value = mobPass.value;
  } else {
    if (mobUser && deskUser) mobUser.value = deskUser.value;
    if (mobPass && deskPass) mobPass.value = deskPass.value;
  }
}

function toggleLoginPasswordVisibility(mode) {
  const isMobile = mode === 'mobile';
  const input = getEl(isMobile ? 'loginPasswordMobile' : 'loginPassword');
  const icon = getEl(isMobile ? 'eye-icon' : 'pwd-icon');
  if (!input) return;
  const isHidden = input.type === 'password';
  input.type = isHidden ? 'text' : 'password';
  if (icon) {
    icon.textContent = isHidden ? 'visibility_off' : 'visibility';
  }
}

function toggleLoginRtdbTooltip(event) {
  if (event) event.stopPropagation();
  const tooltip = getEl('rtdb-tooltip');
  if (!tooltip) return;
  const isHidden = tooltip.classList.contains('opacity-0');
  if (isHidden) {
    tooltip.classList.remove('opacity-0', 'pointer-events-none', 'translate-y-1');
    tooltip.classList.add('opacity-100', 'pointer-events-auto', 'translate-y-0');
  } else {
    tooltip.classList.add('opacity-0', 'pointer-events-none', 'translate-y-1');
    tooltip.classList.remove('opacity-100', 'pointer-events-auto', 'translate-y-0');
  }
}

function updateLoginPortalTelemetry() {
  if (typeof updateCloudBadge === 'function') {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      updateCloudBadge(false);
    }
  }
  const todayStr = typeof getTodayDateStr === 'function' ? getTodayDateStr() : '';
  const records = (typeof window !== 'undefined' && Array.isArray(window.allRecords))
    ? window.allRecords
    : (typeof allRecords !== 'undefined' && Array.isArray(allRecords) ? allRecords : []);
  const schedules = (typeof window !== 'undefined' && Array.isArray(window.scheduleInboundRecords))
    ? window.scheduleInboundRecords
    : (typeof scheduleInboundRecords !== 'undefined' && Array.isArray(scheduleInboundRecords) ? scheduleInboundRecords : []);

  const todayRecords = records.filter(r => {
    if (!r) return false;
    const recDate = String(r.tanggal || (r.waktuMasuk ? String(r.waktuMasuk).split(' ')[0] : '')).trim();
    return recDate === todayStr;
  });

  const todaySchedules = schedules.filter(s => s && String(s.tanggalKedatangan || '').trim() === todayStr && s.status !== 'Reschedule');
  const scheduledRecordIds = new Set();
  todaySchedules.forEach(s => {
    if (s.inbRecordId) scheduledRecordIds.add(String(s.inbRecordId).trim());
    if (typeof findMatchingInboundForSchedule === 'function') {
      const m = findMatchingInboundForSchedule(s, todayRecords);
      if (m && m.id) scheduledRecordIds.add(String(m.id).trim());
    }
  });

  const totalArmada = todayRecords.length;
  let scheduledCount = 0;
  let activeCount = 0;
  let completedCount = 0;

  todayRecords.forEach(r => {
    const idStr = String(r.id || '').trim();
    if (r.scheduleId || scheduledRecordIds.has(idStr)) {
      scheduledCount++;
    }
    const st = String(r.status || '').trim();
    if (st === 'Masuk') {
      activeCount++;
    } else if (st === 'Keluar' || st === 'Tolak') {
      completedCount++;
    }
  });

  const unscheduledCount = Math.max(0, totalArmada - scheduledCount);
  const fmt = (n) => String(Math.max(0, Number(n) || 0)).padStart(2, '0');

  const validToday = todayRecords.filter(r => r && String(r.status || '').trim() !== 'Tolak');
  let ontimeCount = 0;
  validToday.forEach(r => {
    let isLateAny = false;
    if (typeof calculateSlaAntrianStatus === 'function') {
      const sAnt = calculateSlaAntrianStatus(r);
      if (sAnt && (sAnt.isLate || sAnt.code === 'LATE' || sAnt.code === 'OVER')) isLateAny = true;
    }
    if (typeof calculateSlaBongkarStatus === 'function') {
      const sBng = calculateSlaBongkarStatus(r);
      if (sBng && (sBng.isLate || sBng.code === 'LATE' || sBng.code === 'OVER')) isLateAny = true;
    }
    if (typeof calculateSlaStatus === 'function') {
      const sTurn = calculateSlaStatus(r);
      if (sTurn && (sTurn.isLate || sTurn.code === 'LATE' || sTurn.code === 'OVER')) isLateAny = true;
    }
    if (!isLateAny) ontimeCount++;
  });
  const slaPct = validToday.length > 0 ? Math.round((ontimeCount / validToday.length) * 100) : 100;
  const splitText = `${scheduledCount} Terjadwal \u2022 ${unscheduledCount} Tidak Terjadwal`;

  const pairs = [
    ['loginDesktopTotalArmada', fmt(totalArmada)],
    ['loginMobileTotalArmada', fmt(totalArmada)],
    ['loginDesktopTerjadwal', `${scheduledCount} Terjadwal`],
    ['loginDesktopTidakTerjadwal', `${unscheduledCount} Tidak Terjadwal`],
    ['loginMobileJadwalSplit', splitText],
    ['loginDesktopArmadaAktif', fmt(activeCount)],
    ['loginMobileArmadaAktif', fmt(activeCount)],
    ['loginDesktopArmadaSelesai', fmt(completedCount)],
    ['loginMobileArmadaSelesai', fmt(completedCount)],
    ['homeDesktopTotalArmada', fmt(totalArmada)],
    ['homeMobileTotalArmada', fmt(totalArmada)],
    ['homeDesktopJadwalSplit', splitText],
    ['homeMobileJadwalSplit', splitText],
    ['homeDesktopArmadaAktif', fmt(activeCount)],
    ['homeMobileArmadaAktif', fmt(activeCount)],
    ['homeDesktopArmadaSelesai', fmt(completedCount)],
    ['homeMobileArmadaSelesai', fmt(completedCount)],
    ['homeMobileJadwalCount', `${todaySchedules.length} Armada`],
    ['homeMobileSlaStatus', `${slaPct}% Ontime`],
    ['navBadgeSchedulePo', `${todaySchedules.length} PO`]
  ];

  pairs.forEach(([id, val]) => {
    const el = getEl(id);
    if (el) el.textContent = val;
  });
}

if (typeof window !== 'undefined') {
  window.syncLoginInputs = syncLoginInputs;
  window.toggleLoginPasswordVisibility = toggleLoginPasswordVisibility;
  window.toggleLoginRtdbTooltip = toggleLoginRtdbTooltip;
  window.updateLoginPortalTelemetry = updateLoginPortalTelemetry;
}

async function provisionSingleUserSecurityCredentials(userObj, rawPassword, options = {}) {
  const cleanUser = { ...(userObj || {}) };
  const uname = String(cleanUser.username || '').trim();
  const unameLower = uname.toLowerCase();
  if (!uname || !rawPassword) throw new Error('Username dan password dibutuhkan.');
  const hasCrypto = (typeof OxyCrypto !== 'undefined' && OxyCrypto && OxyCrypto.hasSubtleCrypto());
  const db2Url = typeof getCloudDbUrl === 'function' ? getCloudDbUrl('db2') : '';
  const privateSalt = cleanUser.privateSalt || (hasCrypto ? OxyCrypto.generateSalt(16) : ('salt_' + Date.now()));
  const passwordHash = hasCrypto
    ? await OxyCrypto.hashPassword(rawPassword, OxyCrypto.generateSalt(16), OxyCrypto.DEFAULT_PBKDF2_ITERATIONS)
    : null;

  let fbUid = cleanUser.uid || getDeterministicUidForUsername(uname);

  // Opsional integrasi Firebase Auth jika Web API Key dikonfigurasi
  if (typeof getFirebaseAuthConfig === 'function' && typeof firebaseAuthIdentityRequest === 'function') {
    const cfg = getFirebaseAuthConfig();
    if (cfg && cfg.apiKey) {
      const authEmail = toSyntheticFirebaseAuthEmail(uname);
      try {
        const resAuth = await firebaseAuthIdentityRequest(
          options.createInFirebaseAuth ? 'accounts:signUp' : 'accounts:signInWithPassword',
          { email: authEmail, password: rawPassword, returnSecureToken: true }
        );
        if (resAuth && resAuth.localId) {
          fbUid = resAuth.localId;
          if (options.activateSessionToken && typeof setFirebaseAuthState === 'function') {
            setFirebaseAuthState({ ...resAuth, email: authEmail });
          }
        }
      } catch (fbErr) {
        // Jika accounts:signUp gagal EMAIL_EXISTS, coba signIn untuk ambil localId
        if (options.createInFirebaseAuth && String(fbErr.code || fbErr.message || '').includes('EMAIL_EXISTS')) {
          const signRes = await firebaseAuthIdentityRequest('accounts:signInWithPassword', {
            email: authEmail,
            password: rawPassword,
            returnSecureToken: true
          }).catch(() => null);
          if (signRes && signRes.localId) fbUid = signRes.localId;
        }
      }
    }
  }

  let pekKey = null;
  if (hasCrypto) {
    pekKey = await OxyCrypto.derivePersonalEncryptionKey(rawPassword, privateSalt, OxyCrypto.DEFAULT_PBKDF2_ITERATIONS);
    if (options.activateSessionToken) {
      OxyCrypto.setRamPek(pekKey, fbUid);
      if (!OxyCrypto.hasUnlockedWdk()) {
        await OxyCrypto.generateWorkspaceDataKey('v1');
      }
    }
  }

  const privateProfile = {
    uid: fbUid,
    username: uname,
    email: String(cleanUser.email || ''),
    phone: String(cleanUser.phone || ''),
    birthDate: String(cleanUser.birthDate || ''),
    gender: String(cleanUser.gender || ''),
    department: String(cleanUser.department || cleanUser.role || ''),
    passwordHash,
    privateSalt,
    updatedAtMs: Date.now()
  };

  if (db2Url && hasCrypto && pekKey) {
    const encUid = encodeURIComponent(fbUid);
    const encPrivate = await OxyCrypto.encryptPrivateProfile(privateProfile, pekKey);
    const writeTasks = [
      fetchNoCache(`${db2Url}/oxygen_bekasi/users_private/${encUid}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(encPrivate)
      }).catch(() => null),
      fetchNoCache(`${db2Url}/oxygen_bekasi/users_directory/${encUid}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: fbUid,
          username: uname,
          fullName: cleanUser.fullName || uname,
          role: cleanUser.role || 'Staff',
          department: cleanUser.department || '',
          active: cleanUser.active !== false,
          authVersion: 2,
          updatedAtMs: Date.now()
        })
      }).catch(() => null),
      fetchNoCache(`${db2Url}/oxygen_bekasi/user_roles_index/${encUid}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: cleanUser.role || 'Staff', active: cleanUser.active !== false, username: uname })
      }).catch(() => null)
    ];

    if (OxyCrypto.getRamWdkRawCopy()) {
      const wrappedWdk = await OxyCrypto.wrapWorkspaceKeyWithPek(OxyCrypto.getRamWdkRawCopy(), pekKey, OxyCrypto.getCurrentWdkKid());
      writeTasks.push(
        fetchNoCache(`${db2Url}/oxygen_bekasi/user_keyrings/${encUid}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...wrappedWdk, privateSalt, authVersion: 2 })
        }).catch(() => null)
      );
    }
    await Promise.all(writeTasks);
  }

  return {
    uid: fbUid,
    username: uname,
    fullName: cleanUser.fullName || uname,
    role: cleanUser.role || 'Staff',
    department: cleanUser.department || '',
    active: cleanUser.active !== false,
    authVersion: 2,
    passwordHash,
    privateSalt,
    updatedAtMs: Date.now(),
    // Simpan profil pribadi di objek runtime RAM jika ini user aktif yang sedang login
    ...(options.includePrivateInResult ? {
      email: privateProfile.email,
      phone: privateProfile.phone,
      birthDate: privateProfile.birthDate,
      gender: privateProfile.gender
    } : {})
  };
}

async function syncUsersDirectoryFromCloud(remoteUpdatedAt = 0, options = {}) {
  const db2Url = typeof getCloudDbUrl === 'function' ? getCloudDbUrl('db2') : '';
  if (!db2Url) return;
  try {
    const [dirFetch, legacyFetch] = await Promise.all([
      fetchFirebaseJson(`${db2Url}/oxygen_bekasi/users_directory.json`, {
        dbKey: 'db2',
        decrypt: false,
        force: Boolean(options && options.forceDirectFetch)
      }).catch(() => null),
      fetchFirebaseJson(`${db2Url}/oxygen_bekasi/users.json`, {
        dbKey: 'db2',
        force: Boolean(options && options.forceDirectFetch)
      }).catch(() => null)
    ]);

    const dirList = (dirFetch && dirFetch.ok && dirFetch.data && typeof dirFetch.data === 'object' && !dirFetch.data._oxyEnc)
      ? (Array.isArray(dirFetch.data) ? dirFetch.data.filter(Boolean) : Object.values(dirFetch.data).filter(Boolean))
      : [];
    const usersListRemote = (legacyFetch && legacyFetch.ok && Array.isArray(legacyFetch.data))
      ? legacyFetch.data.filter(Boolean)
      : [];

    const incomingList = [...dirList, ...usersListRemote];
    const currentLocal = getUsersList();
    if (incomingList.length > 0) {
      let mergedUsers = mergeAndProtectUsers(incomingList, currentLocal);
      _usersCacheRaw = null;
      _usersCacheList = null;
      safeSetItem(USERS_STORAGE_KEY, JSON.stringify(mergedUsers));

      // Segera ubah akun plaintext legacy dari DB 2 menjadi PBKDF2 hash lokal agar plaintext tidak pernah menetap di localStorage
      if (typeof upgradeUsersListLegacyPasswords === 'function') {
        await upgradeUsersListLegacyPasswords(mergedUsers).catch(() => false);
        mergedUsers = getUsersList();
      }

      if (currentUser) {
        const updatedSelf = mergedUsers.find(u => u.username.toLowerCase() === currentUser.username.toLowerCase());
        if (updatedSelf) {
          currentUser = { ...currentUser, ...stripSensitiveFieldsFromUser(updatedSelf) };
          persistSession(currentUser);
          if (typeof renderHeaderUserStatus === 'function') renderHeaderUserStatus();
        }
      }
      if (typeof renderUserManagementTable === 'function' && typeof activeTabName !== 'undefined' && activeTabName === 'kelolaakun') {
        renderUserManagementTable();
      }
    }
    if (typeof updateFirstTimeSetupBannerVisibility === 'function') {
      updateFirstTimeSetupBannerVisibility();
    }
  } catch (e) {
    console.warn('Gagal sinkron directory akun DB 2:', e);
  }
}

async function ensureActiveUserKeyringProvisioned() {
  if (!currentUser || !currentUser.uid || typeof OxyCrypto === 'undefined' || !OxyCrypto.getRamPek()) return false;
  const db2Url = typeof getCloudDbUrl === 'function' ? getCloudDbUrl('db2') : '';
  if (!db2Url || !OxyCrypto.getRamWdkRawCopy()) return false;
  const encUid = encodeURIComponent(currentUser.uid);
  const salt = currentUser.privateSalt || OxyCrypto.generateSalt(16);
  const wrapped = await OxyCrypto.wrapWorkspaceKeyWithPek(OxyCrypto.getRamWdkRawCopy(), OxyCrypto.getRamPek(), OxyCrypto.getCurrentWdkKid());
  await fetchNoCache(`${db2Url}/oxygen_bekasi/user_keyrings/${encUid}.json`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...wrapped, privateSalt: salt, authVersion: 2 })
  }).catch(() => null);
  return true;
}

async function migrateUsersDb2ToZeroPlaintext() {
  const users = getUsersList();
  let migrated = 0;
  const updated = [];
  for (const u of users) {
    if (!u || !u.username) continue;
    const copy = stripSensitiveFieldsFromUser(u);
    if (!copy.uid) copy.uid = getDeterministicUidForUsername(copy.username);
    if (!copy.privateSalt && typeof OxyCrypto !== 'undefined' && OxyCrypto.hasSubtleCrypto()) {
      copy.privateSalt = OxyCrypto.generateSalt(16);
    }
    copy.authVersion = 2;
    delete copy.password;
    delete copy._legacyPlaintextPendingUpgrade;
    updated.push(copy);
    migrated++;
  }
  await saveUsersList(updated, true);
  return migrated;
}

function updateFirstTimeSetupBannerVisibility() {
  const users = getUsersList();
  const cfg = typeof getFirebaseAuthConfig === 'function' ? getFirebaseAuthConfig() : { apiKey: '' };
  const hasUsableSuperuser = users.some(u =>
    u &&
    String(u.role || '').toLowerCase() === 'superuser' &&
    Boolean(u.passwordHash || u.password || (Number(u.authVersion) >= 2 && cfg && cfg.apiKey))
  );
  ['firstTimeSetupBanner', 'firstTimeSetupBannerMobile'].forEach(id => {
    const el = getEl(id);
    if (el) el.classList.toggle('hidden', hasUsableSuperuser);
  });
}

function openFirstTimeSetupModal() {
  const modal = getEl('firstTimeSetupModal');
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }
}

function closeFirstTimeSetupModal() {
  const modal = getEl('firstTimeSetupModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

async function handleFirstTimeSetupSubmit(e) {
  if (e) e.preventDefault();
  const uname = String(getEl('ftsUsername')?.value || '').trim();
  const fullName = String(getEl('ftsFullName')?.value || '').trim();
  const pass = String(getEl('ftsPassword')?.value || '').trim();
  const passConfirm = String(getEl('ftsPasswordConfirm')?.value || '').trim();
  const fbApiKey = String(getEl('ftsFirebaseApiKey')?.value || '').trim();

  if (!uname || !fullName || pass.length < 8) {
    alert('Username, Nama Lengkap, dan Password minimal 8 karakter wajib diisi!');
    return;
  }
  if (pass !== passConfirm) {
    alert('Konfirmasi password tidak cocok!');
    return;
  }
  const existing = getUsersList();
  if (existing.some(u => String(u.role || '').toLowerCase() === 'superuser')) {
    alert('Akun Superuser sudah ada di sistem. Silakan login melalui portal utama.');
    closeFirstTimeSetupModal();
    return;
  }

  if (fbApiKey && typeof saveFirebaseAuthConfig === 'function') {
    saveFirebaseAuthConfig({ apiKey: fbApiKey, projectId: 'imsoxycom' });
  }

  try {
    if (typeof OxyCrypto !== 'undefined' && OxyCrypto && !OxyCrypto.hasUnlockedWdk()) {
      await OxyCrypto.generateWorkspaceDataKey('v1');
    }
    const newSuper = await provisionSingleUserSecurityCredentials({
      username: uname,
      fullName,
      role: 'Superuser',
      department: 'Operations Management',
      active: true
    }, pass, { createInFirebaseAuth: true, activateSessionToken: true, includePrivateInResult: true });

    const users = [newSuper];
    localStorage.setItem(SUPERUSER_OVERRIDE_STORAGE_KEY, JSON.stringify(stripSensitiveFieldsFromUser(newSuper)));
    await saveUsersList(users, true);

    if (typeof OxyCrypto !== 'undefined' && OxyCrypto) {
      await OxyCrypto.persistSessionWdkBridge(newSuper.uid || newSuper.username).catch(() => false);
    }
    currentUser = newSuper;
    persistSession(currentUser);
    closeFirstTimeSetupModal();
    updateFirstTimeSetupBannerVisibility();
    enterApplication(true);
    await initCloudSync().catch(() => null);
  } catch (err) {
    alert('Gagal membuat Superuser: ' + (err.message || err));
  }
}

async function submitLogin(e) {
  e.preventDefault();
  const isMobileForm = e && e.target && e.target.id === 'formLoginMobile';
  const deskUserEl = getEl('loginUsername');
  const mobUserEl = getEl('loginUsernameMobile');
  const deskPassEl = getEl('loginPassword');
  const mobPassEl = getEl('loginPasswordMobile');

  const rawUser = isMobileForm
    ? ((mobUserEl && mobUserEl.value) || (deskUserEl && deskUserEl.value) || '')
    : ((deskUserEl && deskUserEl.value) || (mobUserEl && mobUserEl.value) || '');
  const rawPass = isMobileForm
    ? ((mobPassEl && mobPassEl.value) || (deskPassEl && deskPassEl.value) || '')
    : ((deskPassEl && deskPassEl.value) || (mobPassEl && mobPassEl.value) || '');

  const u = String(rawUser).trim().toLowerCase();
  const p = String(rawPass).trim();
  if (!u || !p) {
    showAuthAlert('Username dan Password wajib diisi.', false);
    return;
  }

  let fbAuthResult = null;
  let fbAuthErrCode = '';
  const cfg = typeof getFirebaseAuthConfig === 'function' ? getFirebaseAuthConfig() : { apiKey: '' };
  if (cfg && cfg.apiKey && typeof firebaseAuthIdentityRequest === 'function') {
    const authEmail = toSyntheticFirebaseAuthEmail(u);
    try {
      fbAuthResult = await firebaseAuthIdentityRequest('accounts:signInWithPassword', {
        email: authEmail,
        password: p,
        returnSecureToken: true
      });
      if (fbAuthResult && fbAuthResult.idToken && typeof setFirebaseAuthState === 'function') {
        setFirebaseAuthState({ ...fbAuthResult, email: authEmail });
      }
    } catch (fbErr) {
      // Catat kode error saja tanpa langsung menolak sebelum mengecek verifikasi lokal / DB 2 legacy
      // (Firebase Email Enumeration Protection mengembalikan INVALID_LOGIN_CREDENTIALS untuk akun DB 2 yang belum dimigrasi ke Firebase Auth).
      fbAuthErrCode = String((fbErr && (fbErr.code || fbErr.message)) || '');
    }
  }

  let users = getUsersList();
  let foundIdx = users.findIndex(x => String(x.username || '').toLowerCase() === u);
  let found = foundIdx >= 0 ? users[foundIdx] : null;

  // Jika user belum ada di cache lokal ATAU cache lokal rusak (tidak punya passwordHash maupun password legacy),
  // paksa tarik dari Cloud DB 2 terlebih dahulu!
  const missingLocalCreds = !found || (!found.passwordHash && !found.password && !(fbAuthResult && fbAuthResult.idToken));
  if (missingLocalCreds) {
    await checkMetaAndSyncSilent(false).catch(() => null);
    await syncUsersDirectoryFromCloud(Date.now(), { forceDirectFetch: true }).catch(() => null);
    users = getUsersList();
    foundIdx = users.findIndex(x => String(x.username || '').toLowerCase() === u);
    found = foundIdx >= 0 ? users[foundIdx] : null;
  }

  const hasCrypto = (typeof OxyCrypto !== 'undefined' && OxyCrypto && OxyCrypto.hasSubtleCrypto());
  const db2Url = typeof getCloudDbUrl === 'function' ? getCloudDbUrl('db2') : '';
  let passwordValid = false;
  let unlockedViaKeyring = false;
  let remoteKeyringCache = null;

  if (found) {
    if (fbAuthResult && fbAuthResult.idToken) {
      passwordValid = true;
    } else if (found.passwordHash && hasCrypto) {
      passwordValid = await OxyCrypto.verifyPassword(p, found.passwordHash).catch(() => false);
    } else if (found.password && found.password === p) {
      passwordValid = true;
      if (hasCrypto) {
        const upgraded = await provisionSingleUserSecurityCredentials(found, p, {
          createInFirebaseAuth: Boolean(cfg && cfg.apiKey),
          activateSessionToken: true,
          includePrivateInResult: true
        }).catch(() => null);
        if (upgraded) {
          users[foundIdx] = upgraded;
          found = upgraded;
          await saveUsersList(users, true).catch(() => null);
        }
      }
    }
  }

  // Bukti Kriptografi Keyring DB 2: bila perangkat baru belum punya passwordHash lokal & Firebase Auth belum aktif,
  // coba turunkan PEK dari password input & unwrap user_keyrings/{uid}. Bila berhasil AES-GCM tag-nya -> sah!
  if (!passwordValid && hasCrypto && db2Url) {
    const candidateUid = String((fbAuthResult && fbAuthResult.localId) || (found && found.uid) || getDeterministicUidForUsername(u));
    if (candidateUid) {
      try {
        const krRes = await fetchNoCache(`${db2Url}/oxygen_bekasi/user_keyrings/${encodeURIComponent(candidateUid)}.json`).catch(() => null);
        if (krRes && krRes.ok) {
          remoteKeyringCache = await krRes.json().catch(() => null);
          if (remoteKeyringCache && remoteKeyringCache.ct && remoteKeyringCache.iv && remoteKeyringCache.privateSalt) {
            const testPek = await OxyCrypto.derivePersonalEncryptionKey(p, remoteKeyringCache.privateSalt, OxyCrypto.DEFAULT_PBKDF2_ITERATIONS);
            const unwrapped = await OxyCrypto.unwrapWorkspaceKeyWithPek(remoteKeyringCache, testPek).catch(() => null);
            if (unwrapped && unwrapped.byteLength === 32) {
              OxyCrypto.setRamPek(testPek, candidateUid);
              passwordValid = true;
              unlockedViaKeyring = true;
              if (!found) {
                found = { uid: candidateUid, username: u, fullName: u, role: 'Staff', authVersion: 2, privateSalt: remoteKeyringCache.privateSalt };
              }
            }
          }
        }
      } catch (_krErr) {}
    }
  }

  if (!found && users.length === 0) {
    if (typeof updateFirstTimeSetupBannerVisibility === 'function') updateFirstTimeSetupBannerVisibility();
    showAuthAlert('Belum ada akun tersimpan atau akses DB 2 terkunci oleh Rules. Silakan gunakan Setup Awal Superuser atau aktifkan Firebase Auth.', false);
    return;
  }

  if (!found || !passwordValid) {
    if (typeof clearFirebaseAuthState === 'function') clearFirebaseAuthState();
    if (!hasCrypto && found && found.passwordHash && !(fbAuthResult && fbAuthResult.idToken)) {
      showAuthAlert('Browser memblokir WebCrypto pada HTTP non-localhost. Buka aplikasi via HTTPS (imsoxycom.web.app) atau http://localhost!', false);
      return;
    }
    if (!found && db2Url && !fbAuthResult && (fbAuthErrCode === 'INVALID_LOGIN_CREDENTIALS' || fbAuthErrCode === 'OPERATION_NOT_ALLOWED')) {
      showAuthAlert('Akun belum ditemukan atau DB 2 membutuhkan login Firebase Auth aktif. Hubungi Superuser untuk migrasi akun.', false);
      return;
    }
    showAuthAlert('Username atau Password salah! Silakan periksa kembali.', false);
    return;
  }

  // Pastikan jika user legacy baru berhasil login & Firebase Auth sudah aktif di console, otomatis daftarkan di background
  if (!fbAuthResult && cfg && cfg.apiKey && typeof firebaseAuthIdentityRequest === 'function' && hasCrypto && !unlockedViaKeyring) {
    const authEmail = toSyntheticFirebaseAuthEmail(found.username);
    const signUpRes = await firebaseAuthIdentityRequest('accounts:signUp', {
      email: authEmail,
      password: p,
      returnSecureToken: true
    }).catch(() => null);
    if (signUpRes && signUpRes.idToken && typeof setFirebaseAuthState === 'function') {
      fbAuthResult = signUpRes;
      setFirebaseAuthState({ ...signUpRes, email: authEmail });
    }
  }

  // Derive PEK di RAM, buka keyring user (WDK), & dekripsi users_private/$uid
  const uid = String((fbAuthResult && fbAuthResult.localId) || found.uid || getDeterministicUidForUsername(found.username));
  found = { ...found, uid };
  if (hasCrypto) {
    let saltToUse = found.privateSalt || (remoteKeyringCache && remoteKeyringCache.privateSalt) || '';
    let remoteKeyring = remoteKeyringCache;
    if (!remoteKeyring && db2Url) {
      try {
        const krRes = await fetchNoCache(`${db2Url}/oxygen_bekasi/user_keyrings/${encodeURIComponent(uid)}.json`).catch(() => null);
        if (krRes && krRes.ok) {
          remoteKeyring = await krRes.json().catch(() => null);
          if (remoteKeyring && remoteKeyring.privateSalt) saltToUse = remoteKeyring.privateSalt;
        }
      } catch (_e) {}
    }

    if (!saltToUse) {
      saltToUse = OxyCrypto.generateSalt(16);
      found.privateSalt = saltToUse;
    }

    try {
      const pek = unlockedViaKeyring && OxyCrypto.getRamPek()
        ? OxyCrypto.getRamPek()
        : await OxyCrypto.derivePersonalEncryptionKey(p, saltToUse, OxyCrypto.DEFAULT_PBKDF2_ITERATIONS);
      OxyCrypto.setRamPek(pek, uid);
      if (!unlockedViaKeyring && remoteKeyring && remoteKeyring.ct && remoteKeyring.iv) {
        await OxyCrypto.unwrapWorkspaceKeyWithPek(remoteKeyring, pek).catch(() => null);
      }
      if (!OxyCrypto.hasUnlockedWdk()) {
        await OxyCrypto.generateWorkspaceDataKey('v1');
        if (db2Url && OxyCrypto.getRamWdkRawCopy()) {
          const wrapped = await OxyCrypto.wrapWorkspaceKeyWithPek(OxyCrypto.getRamWdkRawCopy(), pek, 'v1');
          await fetchNoCache(`${db2Url}/oxygen_bekasi/user_keyrings/${encodeURIComponent(uid)}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...wrapped, privateSalt: saltToUse, authVersion: 2 })
          }).catch(() => null);
        }
      }

      if (db2Url) {
        const privRes = await fetchNoCache(`${db2Url}/oxygen_bekasi/users_private/${encodeURIComponent(uid)}.json`).catch(() => null);
        if (privRes && privRes.ok) {
          const privEnv = await privRes.json().catch(() => null);
          if (privEnv && OxyCrypto.isEncryptedEnvelope(privEnv)) {
            const plainPriv = await OxyCrypto.decryptPrivateProfile(privEnv, pek).catch(() => null);
            if (plainPriv && typeof plainPriv === 'object') {
              found = {
                ...found,
                email: plainPriv.email || found.email || '',
                phone: plainPriv.phone || found.phone || '',
                birthDate: plainPriv.birthDate || found.birthDate || '',
                gender: plainPriv.gender || found.gender || '',
                department: plainPriv.department || found.department || ''
              };
            }
          }
        }
      }
      await OxyCrypto.persistSessionWdkBridge(uid).catch(() => false);
    } catch (cryptoErr) {
      console.warn('Kunci enkripsi sesi login kendala ringan:', cryptoErr);
    }
  }

  if (typeof hideAuthAlerts === 'function') hideAuthAlerts();
  currentUser = { ...stripSensitiveFieldsFromUser(found), uid };
  persistSession(currentUser);
  enterApplication(true);
  await initCloudSync().catch(() => null);
}

// Preset filter status Daftar Bongkaran Armada Inbound sesuai Role (v1.5.1 Point 3c)
function getDefaultUnloadingFilterPresetValuesForRole(roleName) {
  const rLow = String(roleName || '').trim().toLowerCase();
  if (rLow.includes('qc')) {
    return ['MENUNGGU_BONGKAR', 'SEDANG_DIBONGKAR'];
  }
  if (rLow.includes('admin')) {
    return ['FINISH_UNLOADING_QC', 'PENDING_SJ'];
  }
  // Role lainnya: tampilkan semua proses yang sedang ingin dikerjakan (pending process)
  return ['MENUNGGU_BONGKAR', 'SEDANG_DIBONGKAR', 'FINISH_UNLOADING_QC', 'PENDING_SJ'];
}

function applyDefaultUnloadingFilterPresetByRole() {
  const roleName = currentUser ? currentUser.role : '';
  const presetSet = new Set(getDefaultUnloadingFilterPresetValuesForRole(roleName));
  const allUnlChecks = document.querySelectorAll('#unloadingProgressChecklist input[name="unloadingStatusCheck"]');
  if (allUnlChecks && allUnlChecks.length > 0) {
    allUnlChecks.forEach(chk => {
      chk.checked = presetSet.has(chk.value);
    });
    if (typeof updateUnloadingProgressChecklistUI === 'function') {
      updateUnloadingProgressChecklistUI();
    }
  }
}

function enterApplication(showWelcomeFirst = true) {
  // Tampilkan area aplikasi SEBELUM kerja berat apa pun. Kalau ada error di
  // bawah (mis. CDN gagal load atau data lokal rusak), user tetap melihat
  // aplikasi — bukan terjatuh kembali ke Portal Login.
  document.documentElement.setAttribute('data-oxy-authed', '1');
  getEl('loginSection').classList.add('hidden');
  getEl('appSection').classList.remove('hidden');
  const notificationBell = getEl('headerNotificationDropdownWrapper');
  if (notificationBell) notificationBell.classList.remove('hidden');

  try {
    const latestUser = getUsersList().find(u => u && u.username && u.username.toLowerCase() === currentUser.username.toLowerCase());
    if (latestUser) {
      currentUser = latestUser;
      persistSession(currentUser);
    }

    const secIn = getEl('inputSecurityName');
    if (secIn) secIn.value = String(currentUser.fullName || '').toUpperCase();

    applyDefaultUnloadingFilterPresetByRole();

    const searchIn = getEl('sidebarSearchInput');
    if (searchIn) searchIn.value = '';
    collapseAllSidebarTrees();
    chartsInitializedOnce = false;
    applyRolePermissionsUI(showWelcomeFirst);
    // Sesuai instruksi: default sidebar tertutup saat masuk aplikasi / refresh browser (hanya tampil jika diklik)
    if (typeof updateDesktopSidebarLayout === 'function') {
      updateDesktopSidebarLayout(false);
    }
    if (window.GateInSpeakerAlerts) window.GateInSpeakerAlerts.start();
    updateUIState(true);
  } catch (e) {
    console.error('Gagal menyiapkan tampilan aplikasi:', e);
    if (typeof showCustomToast === 'function') {
      showCustomToast('Sebagian tampilan gagal dimuat. Data tetap tersimpan di cloud.', false);
    }
  }
}

function getWelcomeCardActiveTabBadge(tabKey) {
  if (typeof openedDesktopTabs === 'undefined' || !Array.isArray(openedDesktopTabs) || !openedDesktopTabs.includes(tabKey)) {
    return '';
  }
  return `
    <span class="absolute -top-1 -right-1 flex h-3 w-3 pointer-events-none z-20" title="Menu aktif di Multi-Tab Workspace">
      <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
      <span class="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 ring-2 ring-white shadow-xs items-center justify-center">
        <span class="w-1 h-1 rounded-full bg-white"></span>
      </span>
    </span>
  `;
}
if (typeof window !== 'undefined') {
  window.getWelcomeCardActiveTabBadge = getWelcomeCardActiveTabBadge;
}

function renderWelcomeScreenContent() {
  if (!currentUser) return;
  if (typeof updateLoginPortalTelemetry === 'function') {
    updateLoginPortalTelemetry();
  }
  const nameEl = getEl('welcomeUserName');
  const roleEl = getEl('welcomeUserRole');
  const linksEl = getEl('welcomeQuickLinks');
  const mobLinksEl = getEl('welcomeQuickLinksMobile');
  const modCountEl = getEl('homeDesktopActiveModuleCount');
  if (nameEl) nameEl.textContent = currentUser.fullName;
  if (roleEl) roleEl.textContent = currentUser.role;

  const getBadge = (k) => {
    try {
      if (typeof getWelcomeCardActiveTabBadge === 'function') return getWelcomeCardActiveTabBadge(k);
      if (typeof window !== 'undefined' && typeof window.getWelcomeCardActiveTabBadge === 'function') return window.getWelcomeCardActiveTabBadge(k);
    } catch (e) {}
    return '';
  };

  const perm = getRolePermission(currentUser.role);
  const coreModules = [];
  const extraModules = [];

  // 1. Monitoring Inbound
  if (perm.canViewMonitoring) {
    coreModules.push({
      tab: 'monitor',
      icon: 'analytics',
      mobIcon: 'analytics',
      title: 'Monitoring Inbound',
      mobTitle: 'Monitoring Inbound',
      desc: 'Pantau SLA Antrian, Bongkar, Turnaround &amp; Waiting Feedback secara real-time dengan grafik interaktif.',
      mobDesc: 'Real-time SLA &amp; Antrian',
      tag: 'Live SLA',
      badgeBg: 'bg-[#e0f2fe] text-[#1d236e] border border-[#0077d8]/20',
      actionLabel: 'Buka Dashboard'
    });
  }

  // 2. Schedule Inbound
  if (canCurrentUserViewScheduleInbound()) {
    coreModules.push({
      tab: 'monitorschedule',
      icon: 'calendar_today',
      mobIcon: 'calendar_today',
      title: 'Schedule Inbound',
      mobTitle: 'Schedule Inbound',
      desc: 'Kalender Harian, Mingguan, Bulanan &amp; Tabel Reporting H+1 untuk perencanaan kapasitas dock.',
      mobDesc: 'Kalender &amp; Reporting H+1',
      tag: 'Jadwal &amp; PO',
      badgeBg: 'bg-[#e0f2fe] text-[#1d236e] border border-[#0077d8]/20',
      actionLabel: 'Kelola Jadwal &amp; PO'
    });
  }

  // 3. Input Antrian Inbound
  if (perm.canInputInbound) {
    coreModules.push({
      tab: 'input',
      icon: 'edit_note',
      mobIcon: 'edit_note',
      title: 'Input Antrian Inbound',
      mobTitle: 'Input Antrian',
      desc: 'Pencatatan Gate-In, Gate-Out &amp; Tolak Armada di pos pemeriksaan utama keamanan gudang.',
      mobDesc: 'Gate-In, Out &amp; Tolak',
      tag: 'Pos Security',
      badgeBg: 'bg-[#e0f2fe] text-[#1d236e] border border-[#0077d8]/20',
      actionLabel: 'Mulai Penerimaan'
    });
  }

  // 4. Antrian Aktif Inbound
  if (perm.canViewPending) {
    coreModules.push({
      tab: 'pending',
      icon: 'local_shipping',
      mobIcon: 'local_shipping',
      title: 'Antrian Aktif Inbound',
      mobTitle: 'Antrian Aktif',
      desc: 'Daftar kendaraan aktif di area parkir &amp; loading dock, verifikasi foto Gate-In &amp; izin keluar.',
      mobDesc: 'Kendaraan &amp; Verifikasi',
      tag: 'Dock Aktif',
      badgeBg: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
      actionLabel: 'Pantau Antrian'
    });
  }

  // 5. Proses Bongkar
  if (canUserAccessUnloadingMenu(perm)) {
    coreModules.push({
      tab: 'unloading',
      faIcon: 'fa-people-carry-box',
      icon: 'people_carry_box',
      mobIcon: 'inventory',
      title: 'Proses Bongkar',
      mobTitle: 'Proses Bongkar',
      desc: 'Dokumentasi fisik QC, pemeriksaan SJ/PO/DO, koordinasi FU Seller/BD &amp; pencetakan laporan PDF.',
      mobDesc: 'QC, SJ/PO &amp; Export PDF',
      tag: 'QC &amp; Admin',
      badgeBg: 'bg-[#e0f2fe] text-[#1d236e] border border-[#0077d8]/20',
      actionLabel: 'Pemeriksaan Mutu'
    });
  }

  // 6. Data BA Inbound
  if (canCurrentUserManageBaInbound()) {
    coreModules.push({
      tab: 'bainbound',
      icon: 'description',
      mobIcon: 'description',
      title: 'Data BA Inbound',
      mobTitle: 'Data BA Inbound',
      desc: 'Database Berita Acara (DB 6), validasi nomor ASN, pencatatan selisih/tolakan &amp; arsip PDF BA.',
      mobDesc: 'DB 6, ASN &amp; Selisih',
      tag: 'DB 6',
      badgeBg: 'bg-[#e0f2fe] text-[#1d236e] border border-[#0077d8]/20',
      actionLabel: 'Kelola BA Inbound'
    });
  }

  // 7. Feedback Inbound (Multi-Ticket & Group Chat DB 11)
  if (canCurrentUserViewFeedbackInbound()) {
    extraModules.push({
      tab: 'feedbackinbound',
      icon: 'forum',
      mobIcon: 'forum',
      title: 'Feedback Inbound',
      mobTitle: 'Feedback Inbound',
      desc: 'Pusat diskusi penanganan kendala inbound lintas tim secara realtime.',
      mobDesc: 'Diskusi &amp; Tiket Kendala',
      tag: 'Realtime Chat',
      badgeBg: 'bg-orange-50 text-orange-700 border border-orange-200',
      actionLabel: 'Buka Diskusi'
    });
  }

  // 8. Surat Jalan
  if (canCurrentUserViewCreatePo()) {
    extraModules.push({
      tab: 'createpo',
      icon: 'description',
      mobIcon: 'description',
      title: 'Surat Jalan',
      mobTitle: 'Surat Jalan',
      desc: 'Kelola, buat dokumen, dan cetak Surat Jalan (PO/ASN) inbound untuk pengemudi supplier.',
      mobDesc: 'Buat &amp; Cetak Surat Jalan',
      tag: 'Surat Jalan',
      badgeBg: 'bg-[#e0f2fe] text-[#1d236e] border border-[#0077d8]/20',
      actionLabel: 'Kelola Surat Jalan'
    });
  }

  // 9. Master SKU
  const canViewSku = typeof canCurrentUserViewMasterSku === 'function' ? canCurrentUserViewMasterSku() : Boolean(perm.canViewMasterSku || perm.canManageMasterSku);
  if (canViewSku) {
    extraModules.push({
      tab: 'mastersku',
      icon: 'inventory_2',
      mobIcon: 'inventory_2',
      title: 'Master SKU',
      mobTitle: 'Master SKU',
      desc: 'Katalog SKU aktif gudang (DB 8), dimensi, kalkulasi CBM (m\u00B3), serta klasifikasi FEFO/FIFO.',
      mobDesc: 'DB 8, Dimensi &amp; CBM',
      tag: 'DB 8',
      badgeBg: 'bg-[#e0f2fe] text-[#1d236e] border border-[#0077d8]/20',
      actionLabel: 'Buka Master SKU'
    });
  }

  // 8. Export CSV / Excel
  if (perm.canExportCsv) {
    extraModules.push({
      tab: 'exportcsv',
      icon: 'download',
      mobIcon: 'download',
      title: 'Export CSV / Excel',
      mobTitle: 'Export CSV / Excel',
      desc: 'Unduh rekapitulasi laporan kustom operasional inbound, SLA, dan Berita Acara ke format Excel/CSV.',
      mobDesc: 'Laporan Operasional &amp; BA',
      tag: 'Export',
      badgeBg: 'bg-[#e0f2fe] text-[#1d236e] border border-[#0077d8]/20',
      actionLabel: 'Unduh Laporan'
    });
  }

  const desktopModules = coreModules.length >= 6 ? coreModules : [...coreModules, ...extraModules].slice(0, 6);

  // Mobile Beranda hanya menampilkan 4 modul inti sesuai izin Role Management
  const mobileAllowedTabs = new Set(['monitor', 'input', 'pending', 'unloading']);
  const mobileModules = coreModules.filter(m => mobileAllowedTabs.has(m.tab));

  const mobFirstNameEl = getEl('homeMobileUserFirstName');
  if (mobFirstNameEl) {
    const rawName = String(currentUser.fullName || currentUser.username || 'Oxygen IMS').trim();
    mobFirstNameEl.textContent = rawName.split(/\s+/)[0] || rawName;
  }
  const mobRolePillEl = getEl('homeMobileRolePill');
  if (mobRolePillEl) mobRolePillEl.textContent = currentUser.role || '-';

  const mobSchedTile = getEl('homeMobileHeroScheduleTile');
  const mobMonTile = getEl('homeMobileHeroMonitorTile');
  const mobHeroGrid = getEl('homeMobileHeroQuickGrid');
  const allowMobSched = canCurrentUserViewScheduleInbound();
  const allowMobMon = !!perm.canViewMonitoring;
  if (mobSchedTile) mobSchedTile.classList.toggle('hidden', !allowMobSched);
  if (mobMonTile) mobMonTile.classList.toggle('hidden', !allowMobMon);
  if (mobHeroGrid) {
    const visibleHeroTiles = (allowMobSched ? 1 : 0) + (allowMobMon ? 1 : 0);
    mobHeroGrid.classList.toggle('hidden', visibleHeroTiles === 0);
    mobHeroGrid.classList.toggle('grid-cols-1', visibleHeroTiles === 1);
    mobHeroGrid.classList.toggle('grid-cols-2', visibleHeroTiles === 2);
  }

  const mobModBadge = getEl('homeMobileActiveModuleBadge');
  if (mobModBadge) mobModBadge.textContent = `${mobileModules.length} Aktif`;

  if (modCountEl) {
    modCountEl.textContent = `${desktopModules.length} Modul Aktif`;
  }

  if (linksEl) {
    linksEl.innerHTML = desktopModules.map(m => `
      <div onclick="switchTab('${m.tab}')" class="oxy-welcome-quick-card group bg-white rounded-xl p-5 border border-[#d0e2f5] hover:border-[#0077d8] transition-all duration-200 hover:shadow-md flex flex-col justify-between text-left cursor-pointer relative overflow-hidden">
        <div class="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#1d236e] to-[#0077d8]"></div>
        <div>
          <div class="flex items-start justify-between mb-3 pt-0.5">
            <div class="oxy-card-icon-box relative w-12 h-12 rounded-xl bg-[#f0f7ff] border border-[#bae6fd] text-[#0077d8] flex items-center justify-center transition-all duration-200">
              ${m.faIcon ? `<i class="fa-solid ${m.faIcon} text-[22px]"></i>` : `<span class="material-symbols-outlined text-[24px]">${m.icon}</span>`}
              ${getBadge(m.tab)}
            </div>
            <span class="px-2.5 py-0.5 rounded-full ${m.badgeBg || 'bg-[#e0f2fe] text-[#1d236e] border border-[#0077d8]/20'} text-[11px] font-bold shadow-2xs">${m.tag}</span>
          </div>
          <h3 class="text-[18px] leading-[26px] font-bold text-[#0b1c30] group-hover:text-[#1d236e] transition-colors" style="font-family: 'Plus Jakarta Sans', sans-serif;">${m.title}</h3>
          <p class="text-[14px] leading-[20px] text-[#434654] mt-1 leading-relaxed">${m.desc}</p>
        </div>
        <div class="mt-4 pt-3 border-t border-[#e0f2fe] flex items-center justify-between text-[#0077d8] group-hover:text-[#1d236e] text-[12px] leading-[16px] font-bold transition-colors">
          <span>${m.actionLabel}</span>
          <span class="oxy-card-arrow material-symbols-outlined text-[16px] transition-all duration-200">arrow_forward</span>
        </div>
      </div>
    `).join('');
  }

  if (mobLinksEl) {
    if (mobileModules.length === 0) {
      mobLinksEl.innerHTML = `
        <div class="col-span-2 bg-white border border-[#d0e2f5] rounded-2xl p-4 text-center text-xs text-[#64748b]">
          Tidak ada modul operasional yang diaktifkan untuk role <strong>${currentUser.role}</strong>.
        </div>
      `;
    } else {
      mobLinksEl.innerHTML = mobileModules.map(m => `
        <button type="button" onclick="switchTab('${m.tab}')" class="oxy-welcome-quick-card group bg-white p-3 rounded-2xl border border-[#d0e2f5] shadow-2xs text-left hover:border-[#0077d8] transition-all duration-150 active:scale-95 flex flex-col justify-between min-h-[112px] relative overflow-hidden cursor-pointer">
          <div class="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#1d236e] to-[#0077d8]"></div>
          <div class="flex items-center justify-between w-full pt-0.5">
            <div class="oxy-card-icon-box relative w-9 h-9 rounded-xl bg-[#f0f7ff] border border-[#bae6fd] text-[#0077d8] flex items-center justify-center transition-all duration-200">
              <span class="material-symbols-outlined text-[20px]">${m.mobIcon || m.icon}</span>
              ${getBadge(m.tab)}
            </div>
            <span class="oxy-card-arrow material-symbols-outlined text-[#0077d8] text-[18px] group-hover:text-[#1d236e] transition-all duration-200">chevron_right</span>
          </div>
          <div class="mt-2">
            <h3 class="text-[13.5px] leading-[18px] font-extrabold text-[#0b1c30] group-hover:text-[#1d236e]" style="font-family: 'Plus Jakarta Sans', sans-serif;">${m.mobTitle || m.title}</h3>
            <p class="text-[11px] leading-[15px] text-[#64748b] font-medium mt-0.5">${m.mobDesc}</p>
          </div>
        </button>
      `).join('');
    }
  }

  if (typeof renderMobileBottomNav === 'function') {
    renderMobileBottomNav();
  }
}

function renderMobileBottomNav() {
  const nav = getEl('mobileBottomNav');
  if (!nav) return;
  if (!currentUser) {
    nav.innerHTML = '';
    return;
  }
  const perm = getRolePermission(currentUser.role);
  const items = [
    { id: 'home', label: 'Beranda', icon: 'home', allowed: true },
    { id: 'monitor', label: 'Monitoring', icon: 'analytics', allowed: !!perm.canViewMonitoring },
    { id: 'input', label: 'Input Antrian', icon: 'edit_note', allowed: !!perm.canInputInbound },
    { id: 'pending', label: 'Antrian Aktif', icon: 'local_shipping', allowed: !!perm.canViewPending },
    { id: 'unloading', label: 'Proses Bongkar', icon: 'inventory', allowed: canUserAccessUnloadingMenu(perm) },
    { id: 'monitorschedule', label: 'Schedule', icon: 'calendar_today', allowed: canCurrentUserViewScheduleInbound() },
    { id: 'account', label: 'Profile', icon: 'person', allowed: true }
  ].filter(it => it.allowed);

  const isScrollable = items.length > 5;
  nav.classList.toggle('justify-around', !isScrollable);
  nav.classList.toggle('justify-start', isScrollable);

  const currentTab = activeTabName === 'dokumentasibongkar' ? 'unloading' : activeTabName;
  nav.innerHTML = items.map(it => {
    const isActive = currentTab === it.id;
    return `
      <button type="button" onclick="switchTab('${it.id}')" data-mob-bnav="${it.id}"
        class="${isScrollable ? 'shrink-0 min-w-[74px] px-2.5' : 'flex-1 max-w-[92px] px-2'} h-12 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10.5px] leading-tight font-bold transition cursor-pointer whitespace-nowrap active:scale-95 ${
          isActive
            ? 'bg-[#e0f2fe] text-[#1d236e] border border-[#0077d8]/25'
            : 'text-[#434654] hover:text-[#0077d8]'
        }">
        <span class="material-symbols-outlined text-[19px] ${isActive ? 'text-[#0077d8]' : ''}" style="${isActive ? "font-variation-settings: 'FILL' 1;" : ''}">${it.icon}</span>
        <span>${it.label}</span>
      </button>
    `;
  }).join('');

  const activeBtn = nav.querySelector(`[data-mob-bnav="${currentTab}"]`);
  if (activeBtn && isScrollable) {
    activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }
}
if (typeof window !== 'undefined') {
  window.renderMobileBottomNav = renderMobileBottomNav;
}

function toggleUserHeaderDropdown(event) {
  if (event) event.stopPropagation();
  if (!currentUser) return;
  const drop = getEl('headerLogoutDropdown');
  if (drop) drop.classList.toggle('hidden');
}

function handleGlobalBodyClick(event) {
  const wrapper = getEl('headerUserDropdownWrapper');
  const drop = getEl('headerLogoutDropdown');
  if (drop && !drop.classList.contains('hidden')) {
    if (!wrapper || !wrapper.contains(event.target)) {
      drop.classList.add('hidden');
    }
  }
  // Tutup dropdown notifikasi jika klik di luar area wrapper notifikasi
  const notifWrap = getEl('headerNotificationDropdownWrapper');
  const notifDrop = getEl('headerNotificationDropdown');
  if (notifDrop && !notifDrop.classList.contains('hidden')) {
    if (!notifWrap || !notifWrap.contains(event.target)) {
      notifDrop.classList.add('hidden');
    }
  }
  // Tutup dropdown filter status Proses Bongkar jika klik di luar area wrapper
  const unlDropWrap = getEl('unloadingFilterBarDropdownWrapper');
  const unlDropPanel = getEl('unloadingChecklistDropdownPanel');
  if (unlDropPanel && !unlDropPanel.classList.contains('hidden')) {
    if (unlDropWrap && !unlDropWrap.contains(event.target)) {
      if (typeof toggleUnloadingStatusDropdownBar === 'function') {
        toggleUnloadingStatusDropdownBar(true);
      } else {
        unlDropPanel.classList.add('hidden');
      }
    }
  }
  // Tutup RTDB tooltip pada Portal Login Desktop jika klik di luar tombol/tooltip
  const rtdbBtn = getEl('rtdb-btn');
  const rtdbTooltip = getEl('rtdb-tooltip');
  if (rtdbTooltip && !rtdbTooltip.classList.contains('opacity-0')) {
    if ((!rtdbBtn || !rtdbBtn.contains(event.target)) && !rtdbTooltip.contains(event.target)) {
      rtdbTooltip.classList.add('opacity-0', 'pointer-events-none', 'translate-y-1');
      rtdbTooltip.classList.remove('opacity-100', 'pointer-events-auto', 'translate-y-0');
    }
  }
}

function setSidebarTreeOpenState(treeId, isOpen) {
  const container = getEl(treeId);
  const chevron = getEl('chevron_' + treeId);
  if (!container) return;
  container.classList.toggle('hidden', !isOpen);
  if (chevron) {
    chevron.style.transform = isOpen ? 'rotate(0deg)' : 'rotate(180deg)';
  }
}

function collapseAllSidebarTrees() {
  ['treeDashboardMonitoring', 'treeOperasional', 'treeWarehouseSetup'].forEach(treeId => {
    setSidebarTreeOpenState(treeId, true);
  });
  ['treeAdministrator', 'treeUtilitas'].forEach(treeId => {
    setSidebarTreeOpenState(treeId, false);
  });
}

function toggleSidebarTree(treeId) {
  const container = getEl(treeId);
  if (!container) return;
  const willOpen = container.classList.contains('hidden');
  setSidebarTreeOpenState(treeId, willOpen);
}

function filterSidebarMenu(keyword) {
  const q = String(keyword || '').trim().toLowerCase();
  const buttons = document.querySelectorAll('#appSidebar button[data-menu-label]');
  buttons.forEach(btn => {
    if (btn.id === 'tabBtnInput' && typeof window !== 'undefined' && window.innerWidth >= 1024) {
      btn.style.display = 'none';
      return;
    }
    const label = (btn.getAttribute('data-menu-label') || '') + ' ' + (btn.textContent || '');
    const match = !q || label.toLowerCase().includes(q);
    btn.style.display = match ? '' : 'none';
  });
  const isMobileScreen = typeof window !== 'undefined' && window.innerWidth < 1024;
  ['treeDashboardMonitoring', 'treeOperasional', 'treeWarehouseSetup'].forEach(treeId => {
    setSidebarTreeOpenState(treeId, true);
  });
  const treeIds = ['treeAdministrator', 'treeUtilitas'];
  treeIds.forEach(treeId => {
    const container = getEl(treeId);
    if (!container) return;
    if (!q || isMobileScreen) {
      setSidebarTreeOpenState(treeId, false);
    } else {
      const hasVisibleMatch = Array.from(container.querySelectorAll('button[data-menu-label]'))
        .some(btn => !btn.classList.contains('hidden') && btn.style.display !== 'none');
      setSidebarTreeOpenState(treeId, hasVisibleMatch);
    }
  });
}

function applyRolePermissionsUI(showWelcomeFirst = false) {
  if (!currentUser) return;
  const notificationBell = getEl('headerNotificationDropdownWrapper');
  if (notificationBell) notificationBell.classList.remove('hidden');
  renderHeaderUserStatus();
  const secIn = getEl('inputSecurityName');
  if (secIn) secIn.value = String(currentUser.fullName || '').toUpperCase();

  const perm = getRolePermission(currentUser.role);
  const allowUnloadingTab = canUserAccessUnloadingMenu(perm);
  const allowBaInboundTab = canCurrentUserManageBaInbound();
  const allowFeedbackInboundTab = canCurrentUserViewFeedbackInbound();
  const allowCreatePoTab = canCurrentUserViewCreatePo();
  const allowMasterSkuTab = canCurrentUserManageMasterSku();
  const allowInputScheduleTab = canCurrentUserInputScheduleInbound();
  const allowMonitorScheduleTab = canCurrentUserViewScheduleInbound();
  const allowExportCsv = canCurrentUserExportCsv();
  const allowExportPdf = canCurrentUserExportPdf();
  const allowDeleteData = canCurrentUserDeleteInboundData();

  getEl('tabBtnInput').classList.toggle('hidden', !perm.canInputInbound);
  const btnOpenInbDesktop = getEl('btnOpenInboundInputDesktop');
  if (btnOpenInbDesktop) btnOpenInbDesktop.classList.toggle('hidden', !perm.canInputInbound);
  getEl('tabBtnPending').classList.toggle('hidden', !perm.canViewPending);
  getEl('tabBtnUnloading').classList.toggle('hidden', !allowUnloadingTab);
  const tabBtnBa = getEl('tabBtnBaInbound');
  if (tabBtnBa) tabBtnBa.classList.toggle('hidden', !allowBaInboundTab);
  const tabBtnFb = getEl('tabBtnFeedbackInbound');
  if (tabBtnFb) tabBtnFb.classList.toggle('hidden', !allowFeedbackInboundTab);
  const tabBtnCreatePo = getEl('tabBtnCreatePo');
  if (tabBtnCreatePo) tabBtnCreatePo.classList.toggle('hidden', !allowCreatePoTab);
  const btnNewBa = getEl('btnNewBaInbound');
  if (btnNewBa) btnNewBa.classList.toggle('hidden', !allowBaInboundTab);
  if (typeof updateFeedbackInboundBadgeUI === 'function') updateFeedbackInboundBadgeUI();
  if (typeof updateCreatePoBadgeUI === 'function') updateCreatePoBadgeUI();
  const tabBtnInSched = getEl('tabBtnInputSchedule');
  if (tabBtnInSched) tabBtnInSched.classList.toggle('hidden', !allowInputScheduleTab);
  const tabBtnMonSched = getEl('tabBtnMonitorSchedule');
  if (tabBtnMonSched) tabBtnMonSched.classList.toggle('hidden', !allowMonitorScheduleTab);
  const btnViewCal = getEl('btnViewScheduleCalendarFromInput');
  if (btnViewCal) btnViewCal.classList.toggle('hidden', !allowMonitorScheduleTab);
  const tabBtnSku = getEl('tabBtnMasterSku');
  if (tabBtnSku) tabBtnSku.classList.toggle('hidden', !allowMasterSkuTab);
  const whSetupGroup = getEl('sidebarWarehouseSetupGroup');
  if (whSetupGroup) whSetupGroup.classList.toggle('hidden', !allowMasterSkuTab);

  getEl('tabBtnMonitor').classList.toggle('hidden', !perm.canViewMonitoring);
  const dashMonGroup = getEl('sidebarDashboardMonitoringGroup');
  if (dashMonGroup) dashMonGroup.classList.toggle('hidden', !perm.canViewMonitoring);

  const allowCal = canCurrentUserViewScheduleCalendar();
  const allowTbl = canCurrentUserViewScheduleTable();
  const calSec = getEl('scheduleCalendarSection');
  const tblSec = getEl('scheduleTableSection');
  const noAccNotice = getEl('scheduleNoAccessNotice');
  if (calSec) calSec.classList.toggle('hidden', !allowCal);
  if (tblSec) tblSec.classList.toggle('hidden', !allowTbl);
  if (noAccNotice) noAccNotice.classList.toggle('hidden', allowCal || allowTbl);

  const btnCalNewSched = getEl('btnCalNewSchedule');
  if (btnCalNewSched) btnCalNewSched.classList.toggle('hidden', !allowInputScheduleTab);
  const btnCalNewSchedMobile = getEl('btnCalNewScheduleMobile');
  if (btnCalNewSchedMobile) btnCalNewSchedMobile.classList.toggle('hidden', !allowInputScheduleTab);

  getEl('btnExportCsv').classList.toggle('hidden', !allowExportCsv);

  const btnPdfMenu = getEl('btnExportPdfMenu');
  if (btnPdfMenu) btnPdfMenu.classList.toggle('hidden', !allowExportPdf);

  const btnDelMenu = getEl('btnDeleteInboundMenu');
  if (btnDelMenu) btnDelMenu.classList.toggle('hidden', !allowDeleteData);

  const canRoleMgmt = canCurrentUserManageRoles();
  const canUserMgmt = canCurrentUserManageUsers();
  const canCloudMgmt = canCurrentUserManageCloudDb();

  const superGroup = getEl('sidebarSuperuserGroup');
  if (superGroup) superGroup.classList.toggle('hidden', !currentUser);
  getEl('btnRoleManagement').classList.toggle('hidden', !canRoleMgmt);
  getEl('btnManageUsers').classList.toggle('hidden', !canUserMgmt);
  getEl('btnManageDb').classList.toggle('hidden', !canCloudMgmt);

  const allowForceDb2Ways = !!perm.canForceDb2Ways;
  const btnForceSync = getEl('btnForceSyncMenu');
  if (btnForceSync) btnForceSync.classList.toggle('hidden', !allowForceDb2Ways);
  const btnForceCloudModal = getEl('btnForceSyncCloudDbConfig');
  if (btnForceCloudModal) btnForceCloudModal.classList.toggle('hidden', !allowForceDb2Ways);

  applyLiveMonitoringComponentVisibility(perm);

  // v1.5.1: Speaker Gate-In hanya aktif bila izin role aktif; default nonaktif.
  if (window.GateInSpeakerAlerts) {
    if (perm.canReceiveGateInSpeakerAlert) window.GateInSpeakerAlerts.start();
    else window.GateInSpeakerAlerts.stop();
  }

  renderWelcomeScreenContent();

  if (showWelcomeFirst) {
    switchTab('home');
  } else {
    const savedTab = localStorage.getItem('oxy_active_tab_v150');
    let targetInitTab = activeTabName && activeTabName !== 'home' ? activeTabName : (savedTab || 'home');
    if (targetInitTab === 'input' && typeof window !== 'undefined' && window.innerWidth >= 1024) {
      targetInitTab = perm.canViewPending ? 'pending' : 'home';
    }
    switchTab(targetInitTab);
  }
}

function applyLiveMonitoringComponentVisibility(perm) {
  if (!perm) return;
  const metricsSec = getEl('monitorMetricsSection');
  const slaBreakSec = getEl('monitorSlaBreakdownSection');
  const cardSlaAntrian = getEl('cardSlaAntrianBox');
  const cardSlaBongkar = getEl('cardSlaBongkarBox');
  const cardSlaArmada = getEl('cardSlaArmadaBox');
  const cardSlaFuSeller = getEl('cardSlaFuSellerBox');
  const chartsWrap = getEl('monitorChartsWrapper');
  const pieCard = getEl('monitorPieChartCard');
  const barCard = getEl('monitorBarChartCard');
  const tickerSec = getEl('monitorLiveTickerSection');
  const tableSec = getEl('monitorTableSection');

  const showMetrics = perm.canViewMonitorMetrics !== false;
  const showSlaAntrian = perm.canViewMonitorSlaAntrian !== false;
  const showSlaBongkar = perm.canViewMonitorSlaBongkar !== false;
  const showSlaArmada = perm.canViewMonitorSlaArmada !== false;
  const showSlaFuSeller = perm.canViewMonitorSlaFuSeller !== false;
  const anySlaBreakdown = showSlaAntrian || showSlaBongkar || showSlaArmada || showSlaFuSeller;
  const showPie = perm.canViewMonitorPieChart !== false;
  const showBar = perm.canViewMonitorBarChart !== false;
  const showTicker = perm.canViewMonitorTicker !== false;
  const showTable = perm.canViewMonitorTable !== false;

  const setRbacVisibility = (el, isAllowed) => {
    if (!el) return;
    el.classList.toggle('hidden', !isAllowed);
    if (!isAllowed) {
      el.setAttribute('data-rbac-hidden', 'true');
    } else {
      el.removeAttribute('data-rbac-hidden');
    }
  };

  setRbacVisibility(metricsSec, showMetrics);
  setRbacVisibility(cardSlaAntrian, showSlaAntrian);
  setRbacVisibility(cardSlaBongkar, showSlaBongkar);
  setRbacVisibility(cardSlaArmada, showSlaArmada);
  setRbacVisibility(cardSlaFuSeller, showSlaFuSeller);
  setRbacVisibility(slaBreakSec, anySlaBreakdown);

  if (pieCard) {
    pieCard.className = showBar
      ? 'lg:col-span-5 bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex flex-col justify-between'
      : 'lg:col-span-12 bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex flex-col justify-between';
    setRbacVisibility(pieCard, showPie);
  }
  if (barCard) {
    barCard.className = showPie
      ? 'lg:col-span-7 bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex flex-col justify-between'
      : 'lg:col-span-12 bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex flex-col justify-between';
    setRbacVisibility(barCard, showBar);
  }
  setRbacVisibility(chartsWrap, showPie || showBar);
  setRbacVisibility(tickerSec, showTicker);
  setRbacVisibility(tableSec, showTable);

  const showSlaMulti = showSlaAntrian || showSlaBongkar || showSlaArmada;
  document.querySelectorAll('.col-sla-multi').forEach(el => el.classList.toggle('hidden', !showSlaMulti));
  document.querySelectorAll('.col-sla-antrian').forEach(el => el.classList.toggle('hidden', !showSlaAntrian));
  document.querySelectorAll('.col-sla-bongkar').forEach(el => el.classList.toggle('hidden', !showSlaBongkar));
  document.querySelectorAll('.col-sla-fuseller').forEach(el => el.classList.toggle('hidden', !showSlaFuSeller));
  document.querySelectorAll('.col-sla-armada').forEach(el => el.classList.toggle('hidden', !showSlaArmada));

  const mobBtnMetrics = getEl('mobTabBtn_metrics');
  const mobBtnPie = getEl('mobTabBtn_pie');
  const mobBtnBar = getEl('mobTabBtn_bar');
  const mobBtnTicker = getEl('mobTabBtn_ticker');
  const mobBtnTable = getEl('mobTabBtn_table');
  const mobTabBar = getEl('monitorMobileTabBar');

  const canViewSlaMetrics = showMetrics || anySlaBreakdown;
  const showMetricsFallbackTab = !showPie && canViewSlaMetrics;
  const hasAnyMobilePanel = showPie || showBar || showTicker || showTable || canViewSlaMetrics;

  if (mobBtnMetrics) mobBtnMetrics.classList.toggle('hidden', !showMetricsFallbackTab);
  if (mobBtnPie) mobBtnPie.classList.toggle('hidden', !showPie);
  if (mobBtnBar) mobBtnBar.classList.toggle('hidden', !showBar);
  if (mobBtnTicker) mobBtnTicker.classList.toggle('hidden', !showTicker);
  if (mobBtnTable) mobBtnTable.classList.toggle('hidden', !showTable);

  if (mobTabBar) mobTabBar.classList.toggle('hidden', !hasAnyMobilePanel);

  const allowedMap = {
    table: showTable,
    pie: showPie,
    bar: showBar,
    ticker: showTicker,
    metrics: showMetricsFallbackTab
  };
  if (!allowedMap[activeMobileMonitorTab] || (showPie && activeMobileMonitorTab === 'metrics')) {
    const firstAllowed = Object.keys(allowedMap).find(k => allowedMap[k]) || 'table';
    activeMobileMonitorTab = firstAllowed;
  }
  switchMobileMonitorTab(activeMobileMonitorTab);
}

function switchMobileMonitorTab(tabKey) {
  activeMobileMonitorTab = tabKey || 'table';
  const tabKeys = ['table', 'pie', 'bar', 'ticker', 'metrics'];
  tabKeys.forEach(k => {
    const btn = getEl('mobTabBtn_' + k);
    if (!btn) return;
    if (k === activeMobileMonitorTab) {
      btn.classList.add('oxy-mobile-kpi-tab-active');
      btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    } else {
      btn.classList.remove('oxy-mobile-kpi-tab-active');
    }
  });

  const metricsSec = getEl('monitorMetricsSection');
  const slaBreakSec = getEl('monitorSlaBreakdownSection');
  const chartsWrap = getEl('monitorChartsWrapper');
  const pieCard = getEl('monitorPieChartCard');
  const barCard = getEl('monitorBarChartCard');
  const tickerSec = getEl('monitorLiveTickerSection');
  const tableSec = getEl('monitorTableSection');

  const setMobilePanelState = (el, isVisibleOnMobile) => {
    if (!el) return;
    const isRbacHidden = el.getAttribute('data-rbac-hidden') === 'true' || el.classList.contains('hidden');
    const shouldShowOnMobile = Boolean(isVisibleOnMobile) && !isRbacHidden;
    el.classList.toggle('mobile-kpi-hidden', !shouldShowOnMobile);
    if (!shouldShowOnMobile) {
      el.setAttribute('data-mobile-tab-hidden', 'true');
    } else {
      el.removeAttribute('data-mobile-tab-hidden');
    }
    el.classList.remove('mobile-kpi-fade-in');
    if (shouldShowOnMobile) {
      void el.offsetWidth;
      el.classList.add('mobile-kpi-fade-in');
    }
  };

  // Pada mobile (< 640px): Kartu Metrik Ringkasan & 4 Kartu SLA hanya tampil di tab Performance SLA ('pie' / fallback 'metrics')
  const showSlaMetricsOnMobile = activeMobileMonitorTab === 'pie' || activeMobileMonitorTab === 'metrics';
  setMobilePanelState(metricsSec, showSlaMetricsOnMobile);
  setMobilePanelState(slaBreakSec, showSlaMetricsOnMobile);
  setMobilePanelState(chartsWrap, activeMobileMonitorTab === 'pie' || activeMobileMonitorTab === 'bar');
  setMobilePanelState(pieCard, activeMobileMonitorTab === 'pie');
  setMobilePanelState(barCard, activeMobileMonitorTab === 'bar');
  setMobilePanelState(tickerSec, activeMobileMonitorTab === 'ticker');
  setMobilePanelState(tableSec, activeMobileMonitorTab === 'table');

  if (activeMobileMonitorTab === 'pie' || activeMobileMonitorTab === 'bar') {
    setTimeout(() => {
      if (typeof getFilteredRecordsForTable === 'function' && typeof renderInteractiveCharts === 'function') {
        renderInteractiveCharts(getFilteredRecordsForTable());
      }
      if (slaCompositionChartInstance) slaCompositionChartInstance.resize();
      if (inboundAnalyticsChartInstance) inboundAnalyticsChartInstance.resize();
    }, 50);
  }
}

async function handleLogout() {
  if (typeof showCustomConfirm === 'function') {
    const confirmed = await showCustomConfirm({
      title: 'Konfirmasi Keluar Akun',
      message: 'Apakah Anda yakin ingin keluar dari aplikasi Inbound Management System?',
      confirmText: 'Oke',
      cancelText: 'Cancel',
      isDanger: true,
      icon: 'fa-solid fa-right-from-bracket',
      iconBoxClass: 'w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center text-lg shrink-0',
      okBtnClass: 'px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs shadow-sm transition flex items-center gap-1.5 cursor-pointer'
    });
    if (!confirmed) return;
  }
  const drop = getEl('headerLogoutDropdown');
  if (drop) drop.classList.add('hidden');
  closeSidebarExplicit();
  if (typeof OxyCrypto !== 'undefined' && OxyCrypto && typeof OxyCrypto.lockAllKeys === 'function') {
    OxyCrypto.lockAllKeys();
  }
  if (typeof clearFirebaseAuthState === 'function') {
    clearFirebaseAuthState();
  }
  currentUser = null;
  selectedPendingVehicleId = "";
  selectedUnloadingRecordId = "";
  isUnloadingFormOpen = false;
  openedDesktopTabs = [];
  localStorage.removeItem(SESSION_STORAGE_KEY);
  localStorage.removeItem('oxy_active_tab_v150');
  // Lepas flag CSS anti-kedip: kalau tidak, Portal Login tetap tersembunyi
  // oleh aturan !important di head dan user tidak bisa login lagi.
  document.documentElement.removeAttribute('data-oxy-authed');
  getEl('appSection').classList.add('hidden');
  getEl('loginSection').classList.remove('hidden');
  const notificationBell = getEl('headerNotificationDropdownWrapper');
  if (notificationBell) notificationBell.classList.add('hidden');
  if (typeof updateDesktopSidebarLayout === 'function') {
    updateDesktopSidebarLayout(false);
  }
  renderHeaderUserStatus();
  renderDesktopMultiTabBar();
  const formDesktop = getEl('formLogin');
  if (formDesktop) formDesktop.reset();
  const formMobile = getEl('formLoginMobile');
  if (formMobile) formMobile.reset();
  const deskPwd = getEl('loginPassword');
  if (deskPwd) deskPwd.type = 'password';
  const mobPwd = getEl('loginPasswordMobile');
  if (mobPwd) mobPwd.type = 'password';
  const pwdIcon = getEl('pwd-icon');
  if (pwdIcon) pwdIcon.textContent = 'visibility';
  const eyeIcon = getEl('eye-icon');
  if (eyeIcon) eyeIcon.textContent = 'visibility';
  if (typeof hideAuthAlerts === 'function') hideAuthAlerts();
  if (typeof updateLoginPortalTelemetry === 'function') updateLoginPortalTelemetry();
}

// Konfigurasi & State Multi-Tab Workspace Desktop (v1.5.6)
// Catatan: Menu 'Beranda' tidak dimasukkan ke bar tab workspace karena pengguna
// sudah dapat kembali ke Beranda kapan saja cukup dengan mengklik logo Oxygen Commerce di header.
// Seluruh icon diselaraskan 100% dengan icon resmi yang ada di sidebar.
const DESKTOP_TAB_META = {
  monitor: { label: 'Monitoring Inbound', matIcon: 'analytics', closable: true },
  input: { label: 'Input Antrian', matIcon: 'edit_note', closable: true },
  pending: { label: 'Antrian Aktif', matIcon: 'local_shipping', closable: true },
  unloading: { label: 'Proses Bongkar', icon: 'fa-people-carry-box', closable: true },
  feedbackinbound: { label: 'Feedback Inbound', matIcon: 'forum', closable: true },
  bainbound: { label: 'Data BA Inbound', matIcon: 'description', closable: true },
  inputschedule: { label: 'Input Jadwal Inbound', matIcon: 'calendar_today', closable: true },
  monitorschedule: { label: 'Schedule Inbound', matIcon: 'calendar_today', closable: true },
  createpo: { label: 'Surat Jalan', icon: 'fa-file-lines', closable: true },
  mastersku: { label: 'Master SKU', matIcon: 'inventory_2', closable: true },
  exportpdf: { label: 'Export PDF', matIcon: 'picture_as_pdf', closable: true },
  exportcsv: { label: 'Export CSV/Excel', matIcon: 'table_chart', closable: true },
  deletedata: { label: 'Kelola & Hapus Data', matIcon: 'delete', closable: true },
  account: { label: 'Profil Saya', matIcon: 'account_circle', closable: true },
  users: { label: 'Kelola Akun', matIcon: 'manage_accounts', closable: true },
  role: { label: 'Role Management', matIcon: 'admin_panel_settings', closable: true },
  clouddb: { label: 'Cloud & DB', matIcon: 'database', closable: true }
};

let openedDesktopTabs = [];

function registerDesktopTab(tab) {
  if (tab === 'dokumentasibongkar') {
    // Dokumentasi Bongkar tidak ditampilkan di baris multi tab workspace (hide),
    // posisinya tetap diwakili oleh tab Proses Bongkar ('unloading').
    if (!openedDesktopTabs.includes('unloading')) {
      openedDesktopTabs.push('unloading');
    }
    renderDesktopMultiTabBar();
    return;
  }
  if (!tab || tab === 'home' || !DESKTOP_TAB_META[tab]) {
    renderDesktopMultiTabBar();
    if (activeTabName === 'home') {
      renderWelcomeScreenContent();
    }
    return;
  }
  if (!openedDesktopTabs.includes(tab)) {
    openedDesktopTabs.push(tab);
  }
  renderDesktopMultiTabBar();
  if (activeTabName === 'home') {
    renderWelcomeScreenContent();
  }
}

function renderDesktopMultiTabBar() {
  const container = getEl('desktopMultiTabBar');
  const homePill = getEl('desktopHomeTabPill');
  if (homePill) {
    if (activeTabName === 'home') {
      homePill.className = 'flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#e0f2fe] text-[#1d236e] border border-[#0077d8]/30 font-bold text-xs cursor-pointer transition';
    } else {
      homePill.className = 'flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#f0f7ff] text-[#434654] hover:text-[#1d236e] hover:bg-[#e0f2fe]/60 border border-[#bae6fd]/70 font-semibold text-xs cursor-pointer transition';
    }
  }
  if (!container) return;

  // Pastikan 'home', 'input', dan 'dokumentasibongkar' tidak pernah masuk ke baris tab workspace
  openedDesktopTabs = (openedDesktopTabs || []).filter(t => t && t !== 'home' && t !== 'input' && t !== 'dokumentasibongkar' && DESKTOP_TAB_META[t]);

  if (openedDesktopTabs.length === 0) {
    container.innerHTML = '';
    container.classList.add('hidden');
    return;
  }
  container.classList.remove('hidden');

  const hasMultipleClosable = openedDesktopTabs.length > 1;

  const tabsHtml = openedDesktopTabs.map(t => {
    const meta = DESKTOP_TAB_META[t] || { label: t, icon: 'fa-folder', closable: true };
    const isActive = activeTabName === t || (activeTabName === 'dokumentasibongkar' && t === 'unloading');
    let iconHtml = '';
    if (meta.matIcon) {
      iconHtml = `<span class="material-symbols-outlined text-[16px] leading-none shrink-0 ${
        isActive ? 'text-[#0077d8]' : 'text-[#434654] group-hover:text-[#0077d8]'
      }">${meta.matIcon}</span>`;
    } else if (meta.iconImg) {
      iconHtml = `<img src="${meta.iconImg}" alt="${meta.label}" class="w-3.5 h-3.5 sm:w-4 sm:h-4 object-contain inline-block transition-transform duration-200 select-none ${isActive ? 'scale-105 drop-shadow-xs' : 'opacity-85'}" />`;
    } else {
      iconHtml = `<i class="fa-solid ${meta.icon} text-xs shrink-0 ${
        isActive ? 'text-[#0077d8]' : (meta.color || 'text-[#434654] group-hover:text-[#0077d8]')
      }"></i>`;
    }

    return `
      <div class="oxy-workspace-tab group inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs cursor-pointer shrink-0 select-none transition-all duration-200 ${
        isActive
          ? 'bg-[#e0f2fe] text-[#1d236e] font-bold border border-[#0077d8]/30'
          : 'bg-[#f0f7ff] hover:bg-[#e0f2fe]/60 text-[#434654] hover:text-[#1d236e] font-semibold border border-[#bae6fd]/70'
      }">
        <span onclick="switchTab('${t}')" class="flex items-center gap-1.5 min-w-0" title="${meta.label}">
          <span class="relative inline-flex items-center justify-center shrink-0">
            ${iconHtml}
          </span>
          <span class="truncate max-w-[110px] sm:max-w-[150px]">${meta.label}</span>
          ${isActive ? `<span class="w-1.5 h-1.5 rounded-full bg-[#0077d8] shadow-xs shrink-0 animate-pulse ml-0.5" title="Tab Aktif"></span>` : ''}
        </span>
        <button type="button" onclick="closeDesktopTab('${t}', event)"
          class="w-4 h-4 ml-0.5 rounded-full ${
            isActive
              ? 'hover:bg-rose-100 text-[#1d236e]/60 hover:text-rose-600'
              : 'text-slate-400 hover:text-rose-600 hover:bg-rose-100'
          } flex items-center justify-center transition cursor-pointer text-[10px]"
          title="Tutup tab ${meta.label}">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
    `;
  }).join('');

  const closeOthersBtn = hasMultipleClosable ? `
    <button type="button" onclick="closeOtherDesktopTabs()"
      class="px-2 py-1.5 rounded-lg text-[10px] font-bold text-[#434654] hover:text-rose-600 bg-[#f0f7ff] hover:bg-rose-50 border border-[#bae6fd]/70 transition flex items-center gap-1 shrink-0 ml-0.5 cursor-pointer"
      title="Tutup seluruh tab kerja lainnya">
      <i class="fa-solid fa-xmark text-[9px]"></i>
      <span class="hidden xl:inline">Tutup Lain</span>
    </button>
  ` : '';

  container.innerHTML = tabsHtml + closeOthersBtn;
}

function closeDesktopTab(tab, event) {
  if (event) event.stopPropagation();
  const idx = openedDesktopTabs.indexOf(tab);
  if (idx !== -1) {
    openedDesktopTabs.splice(idx, 1);
  }
  if (activeTabName === tab || (activeTabName === 'dokumentasibongkar' && tab === 'unloading')) {
    if (activeTabName === 'dokumentasibongkar' || tab === 'unloading') {
      isUnloadingFormOpen = false;
      selectedUnloadingRecordId = '';
    }
    // Jika tab aktif ditutup, buka tab sebelumnya atau kembali ke Beranda jika tidak ada tab lagi
    const nextTab = openedDesktopTabs.length > 0 ? (openedDesktopTabs[Math.max(0, idx - 1)] || openedDesktopTabs[0]) : 'home';
    switchTab(nextTab);
  } else {
    renderDesktopMultiTabBar();
    if (activeTabName === 'home') {
      renderWelcomeScreenContent();
    }
  }
}

function closeOtherDesktopTabs() {
  if (activeTabName === 'home') {
    openedDesktopTabs = [];
  } else if (activeTabName === 'dokumentasibongkar') {
    openedDesktopTabs = ['unloading'];
  } else {
    openedDesktopTabs = [activeTabName];
  }
  renderDesktopMultiTabBar();
  if (typeof renderWelcomeScreenContent === 'function') {
    renderWelcomeScreenContent();
  }
}

window.registerDesktopTab = registerDesktopTab;
window.renderDesktopMultiTabBar = renderDesktopMultiTabBar;
window.closeDesktopTab = closeDesktopTab;
window.closeOtherDesktopTabs = closeOtherDesktopTabs;

function switchTab(tab) {
  const perm = currentUser ? getRolePermission(currentUser.role) : {};
  const allowUnloadingTab = canUserAccessUnloadingMenu(perm);
  const allowBaInboundTab = canCurrentUserManageBaInbound();
  const allowFeedbackInboundTab = canCurrentUserViewFeedbackInbound();
  const allowCreatePoTab = canCurrentUserViewCreatePo();
  const allowMasterSkuTab = canCurrentUserManageMasterSku();
  const allowInputScheduleTab = canCurrentUserInputScheduleInbound();
  const allowMonitorScheduleTab = canCurrentUserViewScheduleInbound();
  const canRoleMgmt = canCurrentUserManageRoles();
  const canUserMgmt = canCurrentUserManageUsers();
  const canCloudMgmt = canCurrentUserManageCloudDb();
  const allowExportCsv = canCurrentUserExportCsv();
  const allowExportPdf = canCurrentUserExportPdf();
  const allowDeleteData = canCurrentUserDeleteInboundData();

  const isAllowed = (t) => {
    if (t === 'home') return true;
    if (t === 'input') return !!perm.canInputInbound;
    if (t === 'pending') return !!perm.canViewPending;
    if (t === 'unloading' || t === 'dokumentasibongkar') return allowUnloadingTab;
    if (t === 'feedbackinbound') return allowFeedbackInboundTab;
    if (t === 'bainbound') return allowBaInboundTab;
    if (t === 'inputschedule') return allowInputScheduleTab;
    if (t === 'monitorschedule') return allowMonitorScheduleTab;
    if (t === 'createpo') return allowCreatePoTab;
    if (t === 'mastersku') return allowMasterSkuTab;
    if (t === 'monitor') return !!perm.canViewMonitoring;
    if (t === 'account') return Boolean(currentUser);
    if (t === 'role') return canRoleMgmt;
    if (t === 'users') return canUserMgmt;
    if (t === 'clouddb') return canCloudMgmt;
    if (t === 'exportcsv') return allowExportCsv;
    if (t === 'exportpdf') return allowExportPdf;
    if (t === 'deletedata') return allowDeleteData;
    return false;
  };
  if (!isAllowed(tab)) tab = 'home';
  if (tab === 'inputschedule') {
    tab = 'monitorschedule';
    setTimeout(() => {
      if (typeof openScheduleInputModal === 'function') openScheduleInputModal();
    }, 120);
  }
  if (tab === 'input' && typeof window !== 'undefined' && window.innerWidth >= 1024) {
    tab = perm.canViewPending ? 'pending' : 'home';
    setTimeout(() => {
      if (typeof openInboundInputModal === 'function') openInboundInputModal();
    }, 80);
  }
  activeTabName = tab;
  try {
    localStorage.setItem('oxy_active_tab_v150', tab);
  } catch (e) {}

  // Pada tampilan smartphone (< 1024px), tutup sidebar saat menu dipilih
  if (typeof window !== 'undefined' && window.innerWidth < 1024) {
    if (typeof closeSidebarExplicit === 'function') {
      closeSidebarExplicit();
    }
  }

  // Daftarkan tab ke prototype Multi-Tab Workspace Desktop
  registerDesktopTab(tab);

  // Sinkronkan state panel filter beku (desktop sticky / smartphone auto-hide)
  if (typeof syncAllCompactFilters === 'function') {
    syncAllCompactFilters();
  }

  const vHome = getEl('viewWelcomeHome');
  const vInput = getEl('viewInputSecurity');
  const vPending = getEl('viewActivePending');
  const vUnloading = getEl('viewProsesBongkar');
  const vDokumentasiBongkar = getEl('viewDokumentasiBongkar');
  const vFeedbackInbound = getEl('viewFeedbackInbound');
  const vBaInbound = getEl('viewRekapBaInbound');
  const vInputSchedule = getEl('viewInputSchedule');
  const vMonitorSchedule = getEl('viewMonitorSchedule');
  const vCreatePo = getEl('viewCreatePo');
  const vMasterSku = getEl('viewMasterSku');
  const vMonitor = getEl('viewLiveMonitoring');
  const vAccount = getEl('viewAccountManagement');
  const vRole = getEl('viewRoleManagement');
  const vUsers = getEl('viewUserManagement');
  const vCloudDb = getEl('viewCloudDb');
  const vExportCsv = getEl('viewExportCsv');
  const vExportPdf = getEl('viewExportPdf');
  const vDeleteData = getEl('viewDeleteData');

  const bHome = getEl('tabBtnHome');
  const bInput = getEl('tabBtnInput');
  const bPending = getEl('tabBtnPending');
  const bUnloading = getEl('tabBtnUnloading');
  const bFeedbackInbound = getEl('tabBtnFeedbackInbound');
  const bBaInbound = getEl('tabBtnBaInbound');
  const bInputSchedule = getEl('tabBtnInputSchedule');
  const bMonitorSchedule = getEl('tabBtnMonitorSchedule');
  const bCreatePo = getEl('tabBtnCreatePo');
  const bMasterSku = getEl('tabBtnMasterSku');
  const bMonitor = getEl('tabBtnMonitor');
  const bAccount = getEl('btnAccountManagement');
  const bMobProfile = getEl('tabBtnMobileProfile');
  const bRole = getEl('btnRoleManagement');
  const bUsers = getEl('btnManageUsers');
  const bCloudDb = getEl('btnManageDb');
  const bExportCsv = getEl('btnExportCsv');
  const bExportPdf = getEl('btnExportPdfMenu');
  const bDeleteData = getEl('btnDeleteInboundMenu');

  [vHome, vInput, vPending, vUnloading, vDokumentasiBongkar, vFeedbackInbound, vBaInbound, vInputSchedule, vMonitorSchedule, vCreatePo, vMasterSku, vMonitor, vAccount, vRole, vUsers, vCloudDb, vExportCsv, vExportPdf, vDeleteData].forEach(view => {
    if (view) view.classList.add('hidden');
  });

  [bHome, bInput, bPending, bUnloading, bFeedbackInbound, bBaInbound, bInputSchedule, bMonitorSchedule, bCreatePo, bMasterSku, bMonitor, bAccount, bMobProfile, bRole, bUsers, bCloudDb, bExportCsv, bExportPdf, bDeleteData].forEach(btn => {
    if (btn) btn.classList.remove('oxy-sidebar-item-active');
  });

  if (['monitor'].includes(tab)) {
    if (typeof setSidebarTreeOpenState === 'function') {
      setSidebarTreeOpenState('treeDashboardMonitoring', true);
    }
  }
  if (['input', 'pending', 'unloading', 'dokumentasibongkar', 'feedbackinbound', 'bainbound', 'monitorschedule', 'createpo'].includes(tab)) {
    if (typeof setSidebarTreeOpenState === 'function') {
      setSidebarTreeOpenState('treeOperasional', true);
    }
  }
  if (['mastersku'].includes(tab)) {
    if (typeof setSidebarTreeOpenState === 'function') {
      setSidebarTreeOpenState('treeWarehouseSetup', true);
    }
  }
  if (['account', 'role', 'users', 'clouddb', 'deletedata'].includes(tab)) {
    if (typeof setSidebarTreeOpenState === 'function') {
      setSidebarTreeOpenState('treeAdministrator', true);
    }
  }
  if (['exportcsv', 'exportpdf'].includes(tab)) {
    if (typeof setSidebarTreeOpenState === 'function') {
      setSidebarTreeOpenState('treeUtilitas', true);
    }
  }

  if (tab === 'home') {
    if (vHome) vHome.classList.remove('hidden');
    if (bHome) bHome.classList.add('oxy-sidebar-item-active');
    renderWelcomeScreenContent();
  } else if (tab === 'input') {
    if (vInput) vInput.classList.remove('hidden');
    if (bInput) bInput.classList.add('oxy-sidebar-item-active');
    if (typeof populateSecurityScheduleDropdown === 'function') populateSecurityScheduleDropdown();
  } else if (tab === 'pending') {
    if (vPending) vPending.classList.remove('hidden');
    if (bPending) bPending.classList.add('oxy-sidebar-item-active');
    if (typeof renderSidePendingList === 'function') renderSidePendingList();
  } else if (tab === 'unloading') {
    isUnloadingFormOpen = false;
    selectedUnloadingRecordId = '';
    if (vUnloading) vUnloading.classList.remove('hidden');
    if (bUnloading) bUnloading.classList.add('oxy-sidebar-item-active');
    if (typeof renderUnloadingSection === 'function') renderUnloadingSection();
  } else if (tab === 'dokumentasibongkar') {
    if (vDokumentasiBongkar) vDokumentasiBongkar.classList.remove('hidden');
    if (bUnloading) bUnloading.classList.add('oxy-sidebar-item-active');
    const formWrap = getEl('unloadingFormContainer');
    if (formWrap) formWrap.classList.remove('hidden');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  } else if (tab === 'feedbackinbound') {
    if (vFeedbackInbound) vFeedbackInbound.classList.remove('hidden');
    if (bFeedbackInbound) bFeedbackInbound.classList.add('oxy-sidebar-item-active');
    if (typeof renderFeedbackInboundSection === 'function') renderFeedbackInboundSection();
    if (typeof loadFuSellerFromDB11 === 'function') {
      loadFuSellerFromDB11(false).catch(() => null);
    }
  } else if (tab === 'bainbound') {
    if (vBaInbound) vBaInbound.classList.remove('hidden');
    if (bBaInbound) bBaInbound.classList.add('oxy-sidebar-item-active');
    if (typeof renderBaInboundSection === 'function') renderBaInboundSection();
    if (typeof loadBaInboundFromDB6 === 'function') {
      loadBaInboundFromDB6(false).catch(() => null);
    }
  } else if (tab === 'inputschedule') {
    if (vInputSchedule) vInputSchedule.classList.remove('hidden');
    if (bInputSchedule) bInputSchedule.classList.add('oxy-sidebar-item-active');
    if (typeof initScheduleInboundView === 'function') initScheduleInboundView();
    if (typeof renderScheduleInboundSection === 'function') renderScheduleInboundSection();
    if (typeof loadScheduleInboundFromDB9 === 'function' && (!scheduleInboundRecords || scheduleInboundRecords.length === 0)) {
      loadScheduleInboundFromDB9(false).catch(() => null);
    }
  } else if (tab === 'monitorschedule') {
    if (vMonitorSchedule) vMonitorSchedule.classList.remove('hidden');
    if (bMonitorSchedule) bMonitorSchedule.classList.add('oxy-sidebar-item-active');
    const allowCal = canCurrentUserViewScheduleCalendar();
    const allowTbl = canCurrentUserViewScheduleTable();
    const calSec = getEl('scheduleCalendarSection');
    const tblSec = getEl('scheduleTableSection');
    const noAccNotice = getEl('scheduleNoAccessNotice');
    if (calSec) calSec.classList.toggle('hidden', !allowCal);
    if (tblSec) tblSec.classList.toggle('hidden', !allowTbl);
    if (noAccNotice) noAccNotice.classList.toggle('hidden', allowCal || allowTbl);
    if (typeof initScheduleInboundView === 'function') initScheduleInboundView();
    if (typeof renderScheduleInboundSection === 'function') renderScheduleInboundSection();
    if (typeof loadScheduleInboundFromDB9 === 'function' && (!scheduleInboundRecords || scheduleInboundRecords.length === 0)) {
      loadScheduleInboundFromDB9(false).catch(() => null);
    }
  } else if (tab === 'createpo') {
    if (vCreatePo) vCreatePo.classList.remove('hidden');
    if (bCreatePo) bCreatePo.classList.add('oxy-sidebar-item-active');
    if (typeof initCreatePoView === 'function') initCreatePoView();
    if (typeof renderCreatePoSection === 'function') renderCreatePoSection();
    if (typeof loadMasterSkuFromDB8 === 'function' && (!masterSkuRecords || masterSkuRecords.length === 0)) {
      loadMasterSkuFromDB8(false).catch(() => null);
    }
    if (typeof loadScheduleInboundFromDB9 === 'function' && (!scheduleInboundRecords || scheduleInboundRecords.length === 0)) {
      loadScheduleInboundFromDB9(false).catch(() => null);
    }
    if (typeof loadCreatePoFromDB12 === 'function') {
      loadCreatePoFromDB12(false).catch(() => null);
    }
  } else if (tab === 'mastersku') {
    if (vMasterSku) vMasterSku.classList.remove('hidden');
    if (bMasterSku) bMasterSku.classList.add('oxy-sidebar-item-active');
    if (typeof renderMasterSkuSection === 'function') renderMasterSkuSection();
    if (typeof loadMasterSkuFromDB8 === 'function' && (!masterSkuRecords || masterSkuRecords.length === 0)) {
      loadMasterSkuFromDB8(false).catch(() => null);
    }
  } else if (tab === 'monitor') {
    if (vMonitor) vMonitor.classList.remove('hidden');
    if (bMonitor) bMonitor.classList.add('oxy-sidebar-item-active');
    applyLiveMonitoringComponentVisibility(perm);
    if (typeof renderMonitoringDashboard === 'function') renderMonitoringDashboard(!chartsInitializedOnce);
    chartsInitializedOnce = true;
  } else if (tab === 'account') {
    if (vAccount) vAccount.classList.remove('hidden');
    if (bAccount) bAccount.classList.add('oxy-sidebar-item-active');
    if (bMobProfile) bMobProfile.classList.add('oxy-sidebar-item-active');
    populateMyProfileForm();
  } else if (tab === 'role') {
    if (vRole) vRole.classList.remove('hidden');
    if (bRole) bRole.classList.add('oxy-sidebar-item-active');
    renderRoleTreeView();
  } else if (tab === 'users') {
    if (vUsers) vUsers.classList.remove('hidden');
    if (bUsers) bUsers.classList.add('oxy-sidebar-item-active');
    renderUserManagementTable();
  } else if (tab === 'clouddb') {
    if (vCloudDb) vCloudDb.classList.remove('hidden');
    if (bCloudDb) bCloudDb.classList.add('oxy-sidebar-item-active');
    if (typeof populateCloudDbForm === 'function') {
      populateCloudDbForm();
    }
  } else if (tab === 'exportcsv') {
    if (vExportCsv) vExportCsv.classList.remove('hidden');
    if (bExportCsv) bExportCsv.classList.add('oxy-sidebar-item-active');
    if (typeof initExportCsvView === 'function') initExportCsvView();
  } else if (tab === 'exportpdf') {
    if (vExportPdf) vExportPdf.classList.remove('hidden');
    if (bExportPdf) bExportPdf.classList.add('oxy-sidebar-item-active');
    if (typeof initExportPdfView === 'function') initExportPdfView();
  } else if (tab === 'deletedata') {
    if (vDeleteData) vDeleteData.classList.remove('hidden');
    if (bDeleteData) bDeleteData.classList.add('oxy-sidebar-item-active');
    if (typeof initDeleteDataView === 'function') initDeleteDataView();
  }

  if (bInput) bInput.classList.toggle('hidden', !perm.canInputInbound);
  if (bPending) bPending.classList.toggle('hidden', !perm.canViewPending);
  if (bUnloading) bUnloading.classList.toggle('hidden', !allowUnloadingTab);
  if (bFeedbackInbound) bFeedbackInbound.classList.toggle('hidden', !allowFeedbackInboundTab);
  if (bBaInbound) bBaInbound.classList.toggle('hidden', !allowBaInboundTab);
  if (bInputSchedule) bInputSchedule.classList.toggle('hidden', !allowInputScheduleTab);
  if (bMonitorSchedule) bMonitorSchedule.classList.toggle('hidden', !allowMonitorScheduleTab);
  if (bCreatePo) bCreatePo.classList.toggle('hidden', !allowCreatePoTab);
  if (bMasterSku) bMasterSku.classList.toggle('hidden', !allowMasterSkuTab);
  if (bMonitor) bMonitor.classList.toggle('hidden', !perm.canViewMonitoring);
  if (bRole) bRole.classList.toggle('hidden', !canRoleMgmt);
  if (bUsers) bUsers.classList.toggle('hidden', !canUserMgmt);
  if (bCloudDb) bCloudDb.classList.toggle('hidden', !canCloudMgmt);
  if (bExportCsv) bExportCsv.classList.toggle('hidden', !allowExportCsv);
  if (bExportPdf) bExportPdf.classList.toggle('hidden', !allowExportPdf);
  if (bDeleteData) bDeleteData.classList.toggle('hidden', !allowDeleteData);

  if (typeof renderMobileBottomNav === 'function') {
    renderMobileBottomNav();
  }
}

// 6. Account Management (Profil Pribadi — Zero-Plaintext Password & Encrypted users_private)
function populateMyProfileForm() {
  if (!currentUser) return;
  const setVal = (id, val) => {
    const el = getEl(id);
    if (el) el.value = val || '';
  };
  setVal('myProfileUsername', currentUser.username);
  setVal('myProfileRole', currentUser.role);
  setVal('myProfileFullName', currentUser.fullName);
  // Password tidak pernah diisi nilai lama ke DOM: selalu kosong (opsional ganti password)
  const pwdEl = getEl('myProfilePassword');
  if (pwdEl) {
    pwdEl.value = '';
    pwdEl.removeAttribute('required');
    pwdEl.placeholder = 'Kosongkan jika tidak mengubah password';
  }
  setVal('myProfileEmail', currentUser.email);
  setVal('myProfilePhone', currentUser.phone);
  setVal('myProfileBirthDate', currentUser.birthDate);
  setVal('myProfileGender', currentUser.gender);
  setVal('myProfileDepartment', currentUser.department);

  const avatarEl = getEl('myProfileAvatarInitials');
  if (avatarEl) {
    const name = currentUser.fullName || currentUser.username || 'User';
    avatarEl.textContent = name.substring(0, 2).toUpperCase();
  }
  const heroNameEl = getEl('myProfileHeroFullName');
  if (heroNameEl) {
    heroNameEl.textContent = currentUser.fullName || currentUser.username;
  }
  const heroRoleEl = getEl('myProfileHeroRole');
  if (heroRoleEl) {
    heroRoleEl.textContent = currentUser.role || '-';
  }
  const heroUsernameEl = getEl('myProfileHeroUsername');
  if (heroUsernameEl) {
    heroUsernameEl.textContent = currentUser.username || 'user';
  }
  const heroDeptEl = getEl('myProfileHeroDept');
  if (heroDeptEl) {
    heroDeptEl.textContent = currentUser.department || 'Operasional Inbound';
  }
}

function toggleMyProfilePasswordVisibility() {
  const pInput = getEl('myProfilePassword');
  const icon = getEl('myProfilePasswordToggleIcon');
  if (!pInput) return;
  if (pInput.type === 'password') {
    pInput.type = 'text';
    if (icon) {
      icon.classList.remove('fa-eye');
      icon.classList.add('fa-eye-slash');
    }
  } else {
    pInput.type = 'password';
    if (icon) {
      icon.classList.remove('fa-eye-slash');
      icon.classList.add('fa-eye');
    }
  }
}

function openMyProfileModal() {
  switchTab('account');
}

function closeMyProfileModal() {
  switchTab('home');
}

async function handleMyProfileSubmit(e) {
  e.preventDefault();
  if (!currentUser) return;
  const newFullName = getEl('myProfileFullName').value.trim();
  const newPassword = getEl('myProfilePassword').value.trim();
  const newEmail = getEl('myProfileEmail').value.trim();
  const newPhone = getEl('myProfilePhone').value.trim();
  const newBirthDate = getEl('myProfileBirthDate').value;
  const newGender = getEl('myProfileGender').value;
  const newDepartment = getEl('myProfileDepartment').value.trim();

  if (!newFullName) {
    alert('Nama Lengkap tidak boleh kosong!');
    return;
  }
  if (newPassword && newPassword.length < 6) {
    alert('Password baru minimal 6 karakter!');
    return;
  }

  const users = getUsersList();
  const idx = users.findIndex(u => u.username.toLowerCase() === currentUser.username.toLowerCase());
  if (idx === -1) {
    alert('Akun tidak ditemukan!');
    return;
  }

  const uid = String(currentUser.uid || users[idx].uid || getDeterministicUidForUsername(currentUser.username));
  const hasCrypto = (typeof OxyCrypto !== 'undefined' && OxyCrypto && OxyCrypto.hasSubtleCrypto());
  const db2Url = typeof getCloudDbUrl === 'function' ? getCloudDbUrl('db2') : '';
  let updatedHash = users[idx].passwordHash || null;
  let salt = users[idx].privateSalt || (hasCrypto ? OxyCrypto.generateSalt(16) : '');

  if (newPassword) {
    if (hasCrypto) {
      updatedHash = await OxyCrypto.hashPassword(newPassword, OxyCrypto.generateSalt(16), OxyCrypto.DEFAULT_PBKDF2_ITERATIONS);
      const newPek = await OxyCrypto.derivePersonalEncryptionKey(newPassword, salt, OxyCrypto.DEFAULT_PBKDF2_ITERATIONS);
      OxyCrypto.setRamPek(newPek, uid);
      if (db2Url && OxyCrypto.getRamWdkRawCopy()) {
        const wrapped = await OxyCrypto.wrapWorkspaceKeyWithPek(OxyCrypto.getRamWdkRawCopy(), newPek, OxyCrypto.getCurrentWdkKid());
        await fetchNoCache(`${db2Url}/oxygen_bekasi/user_keyrings/${encodeURIComponent(uid)}.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...wrapped, privateSalt: salt, authVersion: 2 })
        }).catch(() => null);
      }
    }
    const fbState = typeof getFirebaseAuthState === 'function' ? getFirebaseAuthState() : null;
    if (fbState && fbState.idToken && typeof firebaseAuthIdentityRequest === 'function') {
      await firebaseAuthIdentityRequest('accounts:update', {
        idToken: fbState.idToken,
        password: newPassword,
        returnSecureToken: true
      }).then(res => {
        if (res && res.idToken && typeof setFirebaseAuthState === 'function') setFirebaseAuthState(res);
      }).catch(() => null);
    }
  }

  // Enkripsi profil pribadi di DB 2 users_private/$uid menggunakan PEK aktif (hanya pemilik akun bisa dekripsi)
  if (db2Url && hasCrypto && OxyCrypto.getRamPek()) {
    const encPriv = await OxyCrypto.encryptPrivateProfile({
      uid,
      username: currentUser.username,
      email: newEmail,
      phone: newPhone,
      birthDate: newBirthDate,
      gender: newGender,
      department: newDepartment,
      passwordHash: updatedHash,
      privateSalt: salt,
      updatedAtMs: Date.now()
    }, OxyCrypto.getRamPek());
    await fetchNoCache(`${db2Url}/oxygen_bekasi/users_private/${encodeURIComponent(uid)}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(encPriv)
    }).catch(() => null);
  }

  users[idx] = stripSensitiveFieldsFromUser({
    ...users[idx],
    uid,
    fullName: newFullName,
    department: newDepartment,
    passwordHash: updatedHash,
    privateSalt: salt,
    authVersion: 2,
    updatedAtMs: Date.now()
  });

  currentUser = {
    ...users[idx],
    email: newEmail,
    phone: newPhone,
    birthDate: newBirthDate,
    gender: newGender
  };
  persistSession(currentUser);
  await saveUsersList(users, true);
  renderHeaderUserStatus();
  const secIn = getEl('inputSecurityName');
  if (secIn) secIn.value = String(currentUser.fullName || '').toUpperCase();
  renderWelcomeScreenContent();
  populateMyProfileForm();
  if (typeof showInteractiveActionNotification === 'function') {
    showInteractiveActionNotification({
      type: 'success',
      title: 'Profil Akun Diperbarui',
      subtitle: 'Profil Terenkripsi E2EE Synced',
      message: 'Profil pribadi Anda berhasil disimpan dan disinkronkan secara terenkripsi ke Cloud Database.',
      metaItems: [
        { icon: 'fa-user-check', label: 'Nama', value: newFullName },
        { icon: 'fa-id-badge', label: 'Role', value: currentUser.role }
      ]
    });
  } else {
    alert('Profil Saya berhasil diperbarui & disinkronkan!');
  }
}

// 7. Buat Akun Baru & Lupa Sandi
function openAuthModal(mode) {
  populateRoleSelectInAuthModal();
  getEl('formAuthModal').reset();
  getEl('authModalMode').value = mode;
  const m = getEl('authModal');
  if (mode === 'register') {
    getEl('authModalTitle').textContent = currentUser ? 'Tambah Akun Pengguna Baru' : 'Buat Akun Baru';
    getEl('wrapModalFullName').classList.remove('hidden');
    getEl('wrapModalRole').classList.remove('hidden');
    getEl('labelModalPass').innerHTML = 'Password <span class="text-rose-600">*</span>';
  } else {
    getEl('authModalTitle').textContent = 'Reset / Lupa Sandi Akun';
    getEl('wrapModalFullName').classList.add('hidden');
    getEl('wrapModalRole').classList.add('hidden');
    getEl('labelModalPass').innerHTML = 'Password Baru <span class="text-rose-600">*</span>';
  }
  if (m) {
    m.style.zIndex = '80';
    m.classList.remove('hidden');
    m.classList.add('flex');
  }
  setTimeout(() => {
    const uIn = getEl('modalUsername');
    if (uIn) uIn.focus();
  }, 60);
}

function closeAuthModal() {
  const m = getEl('authModal');
  if (m) {
    m.classList.add('hidden');
    m.classList.remove('flex');
  }
}

async function handleAuthModalSubmit(e) {
  e.preventDefault();
  await checkMetaAndSyncSilent(false);
  const mode = getEl('authModalMode').value;
  const username = getEl('modalUsername').value.trim();
  const password = getEl('modalPassword').value.trim();
  const fullName = getEl('modalFullName').value.trim();
  const email = getEl('modalEmail') ? getEl('modalEmail').value.trim() : '';
  const phone = getEl('modalPhone') ? getEl('modalPhone').value.trim() : '';
  const birthDate = getEl('modalBirthDate') ? getEl('modalBirthDate').value : '';
  const gender = getEl('modalGender') ? getEl('modalGender').value : '';
  const role = getEl('modalRole').value;
  const users = getUsersList();
  const isActorSuperuser = currentUser && currentUser.role === 'Superuser';

  if (mode === 'register') {
    const rLow = String(role).toLowerCase();
    if (!currentUser && (rLow === 'superuser' || rLow.includes('koordinator') || rLow.includes('coordinator'))) {
      alert('Role tersebut tidak dapat dibuat langsung dari portal login publik!');
      return;
    }
    if (!isActorSuperuser && rLow === 'superuser') {
      alert('Tidak dapat membuat akun dengan Role Superuser!');
      return;
    }
    if (users.some(u => u.username.toLowerCase() === username.toLowerCase())) {
      alert('Username "' + username + '" sudah terdaftar! Gunakan username lain.');
      return;
    }
    if (!password || password.length < 6) {
      alert('Password minimal 6 karakter!');
      return;
    }
    unrecordExplicitlyDeletedUser(username);
    const provisioned = await provisionSingleUserSecurityCredentials({
      username,
      fullName: fullName || username,
      role,
      email,
      phone,
      birthDate,
      gender,
      department: role
    }, password, { createInFirebaseAuth: true, activateSessionToken: false });

    users.push(provisioned);
    await saveUsersList(users, true);
    closeAuthModal();
    showAuthAlert(`Akun "${username}" (${role}) berhasil dibuat secara terenkripsi! Silakan login.`, true);
    if (currentUser) {
      renderUserManagementTable();
      if (typeof showInteractiveActionNotification === 'function') {
        showInteractiveActionNotification({
          type: 'success',
          title: 'Akun Baru Berhasil Ditambahkan',
          subtitle: `@${username} • ${role}`,
          message: `Akun pengguna "${fullName || username}" berhasil di-hash (PBKDF2) & disinkronkan ke Cloud DB 2.`,
          metaItems: [
            { icon: 'fa-user-plus', label: 'Nama / Username', value: `${fullName || username} (@${username})` },
            { icon: 'fa-id-badge', label: 'Role Akses', value: role }
          ]
        });
      }
    }
  } else {
    const idx = users.findIndex(u => u.username.toLowerCase() === username.toLowerCase());
    if (idx === -1) {
      alert('Username "' + username + '" tidak ditemukan!');
      return;
    }
    if (String(users[idx].role).toLowerCase() === 'superuser' && !isActorSuperuser) {
      alert('Akses Ditolak: Sandi akun Superuser tidak dapat direset oleh akun non-Superuser!');
      return;
    }
    const updatedUser = await provisionSingleUserSecurityCredentials({
      ...users[idx],
      username
    }, password, { createInFirebaseAuth: false, activateSessionToken: false });
    users[idx] = { ...users[idx], ...updatedUser };
    await saveUsersList(users, true);
    closeAuthModal();
    showAuthAlert(`Password untuk akun "${username}" berhasil di-hash ulang & diperbarui! Silakan login.`, true);
  }
}

// 8. Kelola Akun (Single-Click Interactive View/Edit + Bulk Excel .xlsx)
function openUserManagementModal() {
  const perm = currentUser ? getRolePermission(currentUser.role) : {};
  const roleLow = currentUser ? String(currentUser.role).toLowerCase() : '';
  const canAccess = currentUser && (roleLow === 'superuser' || roleLow.includes('koordinator') || roleLow.includes('coordinator') || perm.canManageUsers);
  if (!canAccess) {
    alert('Akses Ditolak: Anda tidak memiliki izin akses ke menu Kelola Akun!');
    return;
  }
  switchTab('users');
}

function closeUserManagementModal() {
  switchTab('home');
}

function toggleUserEditDetailByDblClick(usernameKey) {
  expandedUserEditRows[usernameKey] = !expandedUserEditRows[usernameKey];
  renderUserManagementTable();
}

let userManagementSearchQuery = '';

function handleUserManagementSearch() {
  const input = getEl('userManagementSearchInput');
  userManagementSearchQuery = input ? input.value.trim().toLowerCase() : '';
  const clearBtn = getEl('userManagementClearSearchBtn');
  if (clearBtn) {
    clearBtn.classList.toggle('hidden', !userManagementSearchQuery);
  }
  renderUserManagementTable();
}

function clearUserManagementSearch() {
  const input = getEl('userManagementSearchInput');
  if (input) input.value = '';
  userManagementSearchQuery = '';
  const clearBtn = getEl('userManagementClearSearchBtn');
  if (clearBtn) clearBtn.classList.add('hidden');
  renderUserManagementTable();
}

function renderUserManagementTable() {
  const container = getEl('userManagementTableBody');
  if (!container) return;
  const allUsers = getUsersList();
  const roles = getRolesList();
  const isActorSuperuser = currentUser && String(currentUser.role).toLowerCase() === 'superuser';

  const q = userManagementSearchQuery;
  const users = q
    ? allUsers.filter(u => {
        const full = (u.fullName || '').toLowerCase();
        const uname = (u.username || '').toLowerCase();
        const role = (u.role || '').toLowerCase();
        const dept = (u.department || '').toLowerCase();
        const email = (u.email || '').toLowerCase();
        const phone = (u.phone || '').toLowerCase();
        return full.includes(q) || uname.includes(q) || role.includes(q) || dept.includes(q) || email.includes(q) || phone.includes(q);
      })
    : allUsers;

  const countBadge = getEl('userManagementCountBadge');
  if (countBadge) {
    countBadge.textContent = `${users.length} Akun`;
  }

  if (users.length === 0) {
    container.innerHTML = `
      <div class="p-8 text-center text-slate-500 bg-white">
        <i class="fa-solid fa-user-slash text-3xl text-slate-300 mb-2"></i>
        <p class="font-bold text-sm text-slate-700">Tidak ada akun yang sesuai dengan pencarian</p>
        <p class="text-xs text-slate-400 mt-1">Coba gunakan kata kunci nama, username, atau role lain.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = users.map((uRaw, idx) => {
    const isSelf = currentUser && uRaw.username.toLowerCase() === currentUser.username.toLowerCase();
    const isTargetSuperuser = String(uRaw.role || '').toLowerCase() === 'superuser';
    const isProtectedTarget = isTargetSuperuser && !isActorSuperuser;
    const isExpanded = !!expandedUserEditRows[uRaw.username];
    const allowedRolesForDropdown = roles.filter(r => isActorSuperuser || String(r.roleName).toLowerCase() !== 'superuser' || r.roleName === uRaw.role);
    const roleOptions = allowedRolesForDropdown.map(r =>
      `<option value="${r.roleName}" ${r.roleName === uRaw.role ? 'selected' : ''}>${r.roleName}</option>`
    ).join('');
    // Data users_directory dapat ditulis user sendiri, jadi field teks di-escape sebelum masuk innerHTML.
    const u = {
      ...uRaw,
      username: oxyEscapeJsAttr(uRaw.username),
      fullName: oxyEscapeHtml(uRaw.fullName),
      department: oxyEscapeHtml(uRaw.department),
      role: oxyEscapeHtml(uRaw.role)
    };

    return `
      <div class="bg-white hover:bg-slate-50/60 transition border-b border-slate-100 last:border-b-0">
        <div onclick="toggleUserEditDetailByDblClick('${u.username}')"
          class="p-3 sm:px-4 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer select-none"
          title="Klik untuk membuka atau menutup detail akun">
          <div class="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div class="w-9 h-9 sm:w-10 sm:h-10 rounded-xl ${isTargetSuperuser ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-indigo-50 border-indigo-100 text-[#1d236e]'} border flex items-center justify-center font-extrabold text-xs shrink-0 shadow-2xs">
              ${String(u.fullName || u.username).substring(0, 2).toUpperCase()}
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <span class="font-extrabold text-xs sm:text-sm text-slate-800 leading-tight">${u.fullName || u.username}</span>
                <span class="font-mono text-[10px] sm:text-[11px] font-bold text-indigo-700 bg-indigo-50/80 px-1.5 py-0.5 rounded border border-indigo-100">@${u.username}</span>
                <span class="px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold ${isTargetSuperuser ? 'bg-rose-100 text-rose-700 border border-rose-200' : 'bg-indigo-50 text-[#1d236e] border border-indigo-200'}">${u.role}</span>
                ${u.department ? `<span class="text-[9px] sm:text-[10px] text-slate-500 font-semibold bg-slate-100 px-1.5 py-0.5 rounded">${u.department}</span>` : ''}
              </div>
              <div class="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                <span class="text-indigo-600 font-semibold flex items-center gap-1"><i class="fa-solid ${isExpanded ? 'fa-chevron-up' : 'fa-chevron-down'} text-[9px]"></i>${isExpanded ? 'Tutup Form' : 'Klik untuk Edit'}</span>
                <span class="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[9px]"><i class="fa-solid fa-lock mr-1"></i>${isSelf ? 'Profil Aktif Anda' : 'PII Terenkripsi (Zero-Knowledge)'}</span>
              </div>
            </div>
          </div>
          <div class="flex items-center gap-1.5 sm:gap-2 self-end sm:self-center shrink-0 w-full sm:w-auto justify-end pt-1 sm:pt-0 border-t border-slate-100 sm:border-t-0" onclick="event.stopPropagation()">
            ${isProtectedTarget
              ? `<span class="text-[10px] text-rose-600 font-bold italic px-2 py-1 bg-rose-50 rounded-lg border border-rose-200"><i class="fa-solid fa-lock mr-1"></i>Protected Superuser</span>`
              : `
                <button type="button" onclick="toggleUserEditDetailByDblClick('${u.username}')"
                  class="${isExpanded ? 'bg-slate-200 text-slate-800' : 'bg-indigo-50 hover:bg-indigo-100 text-[#1d236e] border border-indigo-200'} text-[11px] font-bold px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl transition flex items-center gap-1">
                  <i class="fa-solid ${isExpanded ? 'fa-eye-slash' : 'fa-pen-to-square'} text-[10px]"></i>
                  <span>${isExpanded ? 'Tutup' : 'Edit'}</span>
                </button>
                <button type="button" onclick="saveUserAccountRow(${idx}, '${u.username}')"
                  class="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl transition flex items-center gap-1 shadow-2xs">
                  <i class="fa-solid fa-floppy-disk text-[10px]"></i> Simpan
                </button>
                ${(isSelf || String(u.username).toLowerCase() === 'superuser')
                  ? `<span class="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 font-bold px-2 py-1 rounded-lg">${isSelf ? 'Aktif' : 'Utama'}</span>`
                  : (isActorSuperuser
                      ? `<button type="button" onclick="deleteUserAccount('${u.username}')"
                          class="bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl transition flex items-center gap-1 shadow-2xs"
                          title="Hapus akun staf secara permanen (Khusus Superuser)">
                          <i class="fa-solid fa-trash-can text-[10px]"></i> Hapus
                        </button>`
                      : '')
                }
              `
            }
          </div>
        </div>
        <div id="userEditDetailPanel_${u.username}" class="${isExpanded && !isProtectedTarget ? '' : 'hidden'} p-3 sm:p-4 bg-slate-50/90 border-t border-slate-200/80 text-xs">
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            <div>
              <label class="font-bold text-slate-600 text-[10px] uppercase block mb-1">Username Login</label>
              <input type="text" id="editUserUsername_${idx}" value="${u.username || ''}" ${(!isActorSuperuser || String(u.username).toLowerCase() === 'superuser') ? 'disabled' : ''}
                class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono font-bold ${(!isActorSuperuser || String(u.username).toLowerCase() === 'superuser') ? 'bg-slate-100 text-slate-500' : 'bg-white text-slate-800'}">
            </div>
            <div>
              <label class="font-bold text-slate-600 text-[10px] uppercase block mb-1">Nama Lengkap</label>
              <input type="text" id="editUserFullName_${idx}" value="${u.fullName || ''}" ${isProtectedTarget ? 'disabled' : ''}
                class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 font-semibold">
            </div>
            <div>
              <label class="font-bold text-slate-600 text-[10px] uppercase block mb-1">Reset Password Baru (Opsional)</label>
              <input type="password" id="editUserPassword_${idx}" value="" placeholder="${isProtectedTarget ? 'Terkunci' : 'Kosongkan jika tetap'}" ${isProtectedTarget ? 'disabled' : ''}
                class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono bg-white text-slate-800">
            </div>
            <div>
              <label class="font-bold text-slate-600 text-[10px] uppercase block mb-1">Role Akses</label>
              <select id="editUserRole_${idx}" ${(isProtectedTarget || (!isActorSuperuser && isSelf)) ? 'disabled' : ''}
                class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold bg-white text-[#1d236e]">
                ${roleOptions}
              </select>
            </div>
            <div>
              <label class="font-bold text-slate-600 text-[10px] uppercase block mb-1">Divisi / Jabatan</label>
              <input type="text" id="editUserDept_${idx}" value="${u.department || u.role || ''}" placeholder="Divisi / Jabatan" ${isProtectedTarget ? 'disabled' : ''}
                class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800">
            </div>
            <div>
              <label class="font-bold text-slate-600 text-[10px] uppercase block mb-1">Alamat Email ${isSelf ? '' : '(Terkunci E2EE)'}</label>
              <input type="email" id="editUserEmail_${idx}" value="${isSelf ? (currentUser.email || '') : ''}" placeholder="${isSelf ? 'email@oxygen.com' : 'Hanya dapat dilihat pemilik akun'}" ${(isProtectedTarget || !isSelf) ? 'disabled' : ''}
                class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 ${!isSelf ? 'bg-slate-100 text-slate-400' : 'bg-white text-slate-800'}">
            </div>
            <div>
              <label class="font-bold text-slate-600 text-[10px] uppercase block mb-1">Nomor HP / WA ${isSelf ? '' : '(Terkunci E2EE)'}</label>
              <input type="text" id="editUserPhone_${idx}" value="${isSelf ? (currentUser.phone || '') : ''}" placeholder="${isSelf ? '0812...' : 'Hanya dapat dilihat pemilik akun'}" ${(isProtectedTarget || !isSelf) ? 'disabled' : ''}
                class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono ${!isSelf ? 'bg-slate-100 text-slate-400' : 'bg-white text-slate-800'}">
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="font-bold text-slate-600 text-[10px] uppercase block mb-1">Tgl Lahir</label>
                <input type="date" id="editUserBirth_${idx}" value="${isSelf ? (currentUser.birthDate || '') : ''}" ${(isProtectedTarget || !isSelf) ? 'disabled' : ''}
                  class="w-full px-2 py-1.5 rounded-lg border border-slate-300 ${!isSelf ? 'bg-slate-100 text-slate-400' : 'bg-white text-slate-800'}">
              </div>
              <div>
                <label class="font-bold text-slate-600 text-[10px] uppercase block mb-1">Gender</label>
                <select id="editUserGender_${idx}" ${(isProtectedTarget || !isSelf) ? 'disabled' : ''}
                  class="w-full px-2 py-1.5 rounded-lg border border-slate-300 ${!isSelf ? 'bg-slate-100 text-slate-400' : 'bg-white text-slate-800'}">
                  <option value="" ${(!isSelf || !currentUser.gender) ? 'selected' : ''}>-</option>
                  <option value="Laki-laki" ${isSelf && currentUser.gender === 'Laki-laki' ? 'selected' : ''}>Laki-laki</option>
                  <option value="Perempuan" ${isSelf && currentUser.gender === 'Perempuan' ? 'selected' : ''}>Perempuan</option>
                </select>
              </div>
            </div>
          </div>
          <div class="mt-3 pt-2.5 border-t border-slate-200 flex items-center justify-between gap-2">
            <span class="text-[11px] text-slate-500"><i class="fa-solid fa-circle-info text-indigo-500 mr-1"></i>Ubah data pada kolom di atas lalu klik tombol <b>Simpan Perubahan Akun</b>.</span>
            <button type="button" onclick="saveUserAccountRow(${idx}, '${u.username}')"
              class="bg-[#1d236e] hover:bg-indigo-900 text-white text-xs font-extrabold px-4 py-2 rounded-xl transition flex items-center gap-1.5 shadow-xs">
              <i class="fa-solid fa-floppy-disk"></i> Simpan Perubahan Akun
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

async function saveUserAccountRow(idx, targetUsername) {
  const perm = currentUser ? getRolePermission(currentUser.role) : {};
  const isActorSuperuser = currentUser && String(currentUser.role).toLowerCase() === 'superuser';
  const isActorCoord = currentUser && String(currentUser.role).toLowerCase().includes('koordinator');
  if (!currentUser || (!isActorSuperuser && !isActorCoord && !perm.canManageUsers)) {
    alert('Akses Ditolak!');
    return;
  }
  const users = getUsersList();
  const userIdx = users.findIndex(u => u.username.toLowerCase() === targetUsername.toLowerCase());
  if (userIdx === -1) return;
  const targetUser = users[userIdx];
  if (String(targetUser.role).toLowerCase() === 'superuser' && !isActorSuperuser) {
    alert('Akses Ditolak: Anda tidak dapat mengubah detail atau role akun Superuser!');
    return;
  }
  const unameInput = getEl(`editUserUsername_${idx}`);
  const newUsername = unameInput && !unameInput.disabled ? unameInput.value.trim() : targetUser.username;
  const newFullName = getEl(`editUserFullName_${idx}`).value.trim();
  const newPassword = getEl(`editUserPassword_${idx}`).value.trim();
  const newEmail = getEl(`editUserEmail_${idx}`).value.trim();
  const newPhone = getEl(`editUserPhone_${idx}`).value.trim();
  const newBirth = getEl(`editUserBirth_${idx}`).value;
  const newGender = getEl(`editUserGender_${idx}`).value;
  const newRole = getEl(`editUserRole_${idx}`).value;
  const deptInput = getEl(`editUserDept_${idx}`);
  const newDept = deptInput ? deptInput.value.trim() : (targetUser.department || newRole);

  if (!isActorSuperuser && String(newRole).toLowerCase() === 'superuser') {
    alert('Akses Ditolak: Hanya Superuser yang dapat memberikan role Superuser!');
    return;
  }
  if (!newUsername || !newFullName) {
    alert('Username dan Nama Lengkap tidak boleh kosong!');
    return;
  }
  if (newPassword && newPassword.length < 6) {
    alert('Password baru minimal 6 karakter!');
    return;
  }
  if (newUsername.toLowerCase() !== targetUsername.toLowerCase()) {
    if (users.some((u, i) => i !== userIdx && u.username.toLowerCase() === newUsername.toLowerCase())) {
      alert(`Username "${newUsername}" sudah digunakan oleh akun lain!`);
      return;
    }
  }

  const isEditingSelf = currentUser.username.toLowerCase() === targetUsername.toLowerCase();
  let updatedRecord = {
    ...users[userIdx],
    username: newUsername,
    fullName: newFullName,
    role: newRole,
    department: newDept,
    updatedAtMs: Date.now()
  };

  if (newPassword) {
    updatedRecord = await provisionSingleUserSecurityCredentials(
      isEditingSelf
        ? { ...updatedRecord, email: newEmail, phone: newPhone, birthDate: newBirth, gender: newGender }
        : updatedRecord,
      newPassword,
      { createInFirebaseAuth: false, activateSessionToken: isEditingSelf, includePrivateInResult: isEditingSelf }
    );
  } else if (isEditingSelf && typeof OxyCrypto !== 'undefined' && OxyCrypto && OxyCrypto.getRamPek()) {
    const uid = String(currentUser.uid || updatedRecord.uid || getDeterministicUidForUsername(newUsername));
    const db2Url = typeof getCloudDbUrl === 'function' ? getCloudDbUrl('db2') : '';
    if (db2Url) {
      const encPriv = await OxyCrypto.encryptPrivateProfile({
        uid,
        username: newUsername,
        email: newEmail,
        phone: newPhone,
        birthDate: newBirth,
        gender: newGender,
        department: newDept,
        passwordHash: updatedRecord.passwordHash || null,
        privateSalt: updatedRecord.privateSalt || '',
        updatedAtMs: Date.now()
      }, OxyCrypto.getRamPek());
      await fetchNoCache(`${db2Url}/oxygen_bekasi/users_private/${encodeURIComponent(uid)}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(encPriv)
      }).catch(() => null);
    }
    updatedRecord.email = newEmail;
    updatedRecord.phone = newPhone;
    updatedRecord.birthDate = newBirth;
    updatedRecord.gender = newGender;
  }

  users[userIdx] = stripSensitiveFieldsFromUser(updatedRecord);
  if (isEditingSelf) {
    currentUser = { ...users[userIdx], email: newEmail, phone: newPhone, birthDate: newBirth, gender: newGender };
    persistSession(currentUser);
    renderHeaderUserStatus();
    const secIn = getEl('inputSecurityName');
    if (secIn) secIn.value = String(currentUser.fullName || '').toUpperCase();
  }
  delete expandedUserEditRows[targetUsername];
  expandedUserEditRows[newUsername] = false;
  unrecordExplicitlyDeletedUser(newUsername);
  await saveUsersList(users, true);
  renderUserManagementTable();
  if (typeof showInteractiveActionNotification === 'function') {
    showInteractiveActionNotification({
      type: 'success',
      title: 'Data Akun Berhasil Disimpan',
      subtitle: 'User Management Cloud Synced',
      message: `Perubahan detail akun "${newFullName}" (@${newUsername}) telah disimpan dan disinkronkan ke Cloud DB 2.`,
      metaItems: [
        { icon: 'fa-user', label: 'Username', value: `@${newUsername}` },
        { icon: 'fa-user-shield', label: 'Role', value: newRole },
        { icon: 'fa-building-user', label: 'Divisi', value: newDept || '-' }
      ]
    });
  } else {
    alert(`Data akun "${newUsername}" berhasil disimpan & disinkronkan!`);
  }
}

async function deleteUserAccount(targetUsername) {
  // BENTENG KEAMANAN: HANYA akun dengan Role Superuser yang berhak menghapus akun pengguna
  const isActorSuperuser = currentUser && currentUser.role === 'Superuser';
  if (!isActorSuperuser) {
    if (typeof showCustomAlert === 'function') {
      showCustomAlert('Akses Ditolak: Hanya Superuser yang memiliki izin untuk menghapus akun staf/pengguna!');
    } else {
      alert('Akses Ditolak: Hanya Superuser yang memiliki izin untuk menghapus akun staf/pengguna!');
    }
    return;
  }

  const cleanTarget = String(targetUsername || '').trim();
  if (!cleanTarget) return;

  if (cleanTarget.toLowerCase() === 'superuser') {
    if (typeof showCustomAlert === 'function') {
      showCustomAlert('Akun Utama "superuser" tidak dapat dihapus karena merupakan akun sistem induk!');
    } else {
      alert('Akun Utama "superuser" tidak dapat dihapus karena merupakan akun sistem induk!');
    }
    return;
  }

  if (currentUser && currentUser.username.toLowerCase() === cleanTarget.toLowerCase()) {
    alert('Akses Ditolak: Anda tidak dapat menghapus akun Anda sendiri saat sedang login!');
    return;
  }

  let users = getUsersList();
  const targetUser = users.find(u => u.username.toLowerCase() === cleanTarget.toLowerCase());
  if (!targetUser) return;

  const confirmed = await showCustomConfirm({
    title: 'Hapus Akun Pengguna',
    message: `Yakin ingin menghapus akun "${targetUser.fullName || cleanTarget}" (@${cleanTarget}) secara permanen? Akun ini tidak akan dapat login lagi ke sistem.`,
    confirmText: 'Ya, Hapus Akun',
    cancelText: 'Batal',
    isDanger: true
  });
  if (!confirmed) return;

  // Catat penghapusan resmi oleh Superuser (Tombstone Ledger)
  recordExplicitlyDeletedUser(cleanTarget);

  users = users.filter(u => u.username.toLowerCase() !== cleanTarget.toLowerCase());
  await saveUsersList(users, true);
  renderUserManagementTable();

  if (typeof pushSystemNotification === 'function') {
    pushSystemNotification({
      type: 'DELETE_USER',
      title: 'Hapus Akun Pengguna',
      message: `Akun "@${cleanTarget}" (${targetUser.fullName || '-'}, Role: ${targetUser.role || '-'}) telah dihapus dari sistem oleh Superuser.`,
      icon: 'fa-user-xmark',
      badgeClass: 'bg-rose-100 text-rose-800'
    });
  }

  if (typeof showInteractiveActionNotification === 'function') {
    showInteractiveActionNotification({
      type: 'warning',
      title: 'Akun Berhasil Dihapus',
      subtitle: `@${cleanTarget} Dihapus oleh Superuser`,
      message: `Akun pengguna "${targetUser.fullName || cleanTarget}" (@${cleanTarget}) telah dihapus secara resmi oleh Superuser dan disinkronkan ke Cloud.`,
      metaItems: [
        { icon: 'fa-user-xmark', label: 'Username', value: `@${cleanTarget}` },
        { icon: 'fa-user-shield', label: 'Otorisasi', value: 'Superuser Only' }
      ]
    });
  }
}

function downloadUserTemplateExcel() {
  if (typeof XLSX === 'undefined') {
    alert('Pustaka Excel sedang dimuat, silakan coba sesaat lagi.');
    return;
  }
  const templateRows = [
    {
      Username: 'sec3',
      Password: 'GantiDenganSandiKuat#1',
      Nama_Lengkap: 'Hendra Wijaya',
      Role: 'Security',
      Email: 'hendra.sec@oxygencommerce.com',
      No_HP_WA: '081298765432',
      Tanggal_Lahir: '1995-04-18',
      Jenis_Kelamin: 'Laki-laki',
      Divisi_Jabatan: 'Security Gudang'
    },
    {
      Username: 'qc2',
      Password: 'GantiDenganSandiKuat#2',
      Nama_Lengkap: 'Siti Rahmawati',
      Role: 'QC Inbound',
      Email: 'siti.qc@oxygencommerce.com',
      No_HP_WA: '081387654321',
      Tanggal_Lahir: '1998-09-25',
      Jenis_Kelamin: 'Perempuan',
      Divisi_Jabatan: 'QC Inbound'
    },
    {
      Username: 'admin2',
      Password: 'GantiDenganSandiKuat#3',
      Nama_Lengkap: 'Rizky Pratama',
      Role: 'Admin Inbound',
      Email: 'rizky.admin@oxygencommerce.com',
      No_HP_WA: '081511223344',
      Tanggal_Lahir: '1997-12-03',
      Jenis_Kelamin: 'Laki-laki',
      Divisi_Jabatan: 'Admin Inbound'
    }
  ];
  const ws = XLSX.utils.json_to_sheet(templateRows);
  ws['!cols'] = [
    { wch: 15 }, { wch: 14 }, { wch: 28 }, { wch: 16 },
    { wch: 28 }, { wch: 16 }, { wch: 15 }, { wch: 15 }, { wch: 22 }
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template_Bulk_Akun');
  XLSX.writeFile(wb, 'Template_Bulk_Create_Akun_Oxygen.xlsx');
}

async function handleBulkUserExcelUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  if (typeof XLSX === 'undefined') {
    alert('Pustaka Excel belum siap.');
    return;
  }
  const isActorSuperuser = currentUser && currentUser.role === 'Superuser';
  const reader = new FileReader();
  reader.onload = async function (e) {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });
      if (!rows || rows.length === 0) {
        alert('File Excel kosong atau format tidak sesuai template!');
        event.target.value = '';
        return;
      }
      const users = getUsersList();
      let createdCount = 0;
      let skippedCount = 0;
      for (const row of rows) {
        const uname = String(row.Username || row.username || '').trim();
        const pass = String(row.Password || row.password || '').trim();
        const fname = String(row.Nama_Lengkap || row.nama_lengkap || row.FullName || uname).trim();
        const role = String(row.Role || row.role || 'Security').trim();
        const email = String(row.Email || row.email || '').trim();
        const phone = String(row.No_HP_WA || row.no_hp_wa || row.Phone || '').trim();
        const bdate = String(row.Tanggal_Lahir || row.tanggal_lahir || '').trim();
        const gender = String(row.Jenis_Kelamin || row.jenis_kelamin || '').trim();
        const dept = String(row.Divisi_Jabatan || row.divisi_jabatan || role).trim();

        if (!uname || !pass) {
          skippedCount++;
          continue;
        }
        if (!isActorSuperuser && role.toLowerCase() === 'superuser') {
          skippedCount++;
          continue;
        }
        if (users.some(u => u.username.toLowerCase() === uname.toLowerCase())) {
          skippedCount++;
          continue;
        }
        unrecordExplicitlyDeletedUser(uname);
        const provisioned = await provisionSingleUserSecurityCredentials({
          username: uname,
          fullName: fname,
          role,
          email,
          phone,
          birthDate: bdate,
          gender,
          department: dept
        }, pass, { createInFirebaseAuth: true, activateSessionToken: false });
        users.push(provisioned);
        createdCount++;
      }
      await saveUsersList(users, true);
      renderUserManagementTable();
      event.target.value = '';
      alert(`Proses Bulk Upload Excel Selesai!\n- Berhasil dibuat: ${createdCount} akun baru\n- Dilewati (duplikat/dibatasi): ${skippedCount} baris`);
    } catch (err) {
      alert('Gagal membaca file Excel: Pastikan menggunakan file .xlsx dari tombol Download Template.');
      event.target.value = '';
    }
  };
  reader.readAsArrayBuffer(file);
}

// 9. Role Management: Struktur Kategori Menu Sidebar & Matriks Hak Akses Modul
const ROLE_MENU_CATEGORIES = [
  {
    id: 'menu_input_antrian',
    menuName: 'Input Antrian Inbound',
    treeGroup: 'Inbound Operational',
    treeBadgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    icon: 'fa-shield-halved text-emerald-600',
    description: 'Pendaftaran kedatangan armada inbound, antrian pos security & gate check',
    items: [
      {
        key: 'canInputInbound',
        icon: 'fa-shield-halved text-emerald-600',
        label: 'Form Input Antrian Inbound (Gate-In, Gate-Out, atau Reject)',
        isPrimary: true,
        tag: 'Fungsi Utama'
      }
    ]
  },
  {
    id: 'menu_antrian_aktif',
    menuName: 'Antrian Aktif Inbound',
    treeGroup: 'Inbound Operational',
    treeBadgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    icon: 'fa-truck-fast text-sky-600',
    description: 'Monitoring armada yang sedang aktif berada di area gudang (pos antrian)',
    items: [
      {
        key: 'canViewPending',
        icon: 'fa-truck-fast text-sky-600',
        label: 'Tampilkan Modul Menu Antrian Aktif Inbound',
        isPrimary: true,
        tag: 'Fungsi Utama'
      },
      {
        key: 'canEditActiveVehicle',
        icon: 'fa-pen-to-square text-blue-700',
        label: 'Edit Data Antrian Inbound',
        isPrimary: false,
        tag: 'Edit Data Antrian'
      },
      {
        key: 'canEditActiveVehiclePhoto',
        icon: 'fa-camera-rotate text-indigo-600',
        label: 'Edit Foto Antrian Inbound',
        isPrimary: false,
        tag: 'Edit Foto Antrian'
      }
    ]
  },
  {
    id: 'menu_proses_bongkar',
    menuName: 'Proses Bongkar',
    treeGroup: 'Inbound Operational',
    treeBadgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: 'fa-people-carry-box text-amber-600',
    description: 'Dokumentasi foto bongkaran QC, verifikasi dokumen SJ/PO/DO, koli/pcs & follow-up kendala',
    items: [
      {
        key: 'canViewUnloading',
        icon: 'fa-eye text-amber-600',
        label: 'Tampilkan Modul Menu Proses Bongkar',
        isPrimary: true,
        tag: 'Fungsi Utama'
      },
      {
        key: 'canInputQcPhotos',
        icon: 'fa-camera text-amber-600',
        label: 'Upload 3 Foto Bongkaran, yaitu: Foto Start Unloading, Foto Finish Unloading, dan Foto Total Barang / Pallet',
        isPrimary: false,
        tag: 'Foto QC'
      },
      {
        key: 'canInputQcBrandPalet',
        icon: 'fa-tags text-amber-700',
        label: 'Input Nama Brand dan Total Pallet',
        isPrimary: false,
        tag: 'Input QC'
      },
      {
        key: 'canInputAdminPcsKoli',
        icon: 'fa-boxes-stacked text-sky-700',
        label: 'Input Total Pcs (Qty) dan Total Koli',
        isPrimary: false,
        tag: 'Input Admin'
      },
      {
        key: 'canInputSjDo',
        icon: 'fa-file-invoice text-sky-800',
        label: 'Upload Foto SJ / PO / DO',
        isPrimary: false,
        tag: 'Upload Dokumen'
      },
      {
        key: 'canUploadPdfSjDo',
        icon: 'fa-file-pdf text-rose-600',
        label: 'Upload File PDF SJ / PO / DO',
        isPrimary: false,
        tag: 'Upload PDF'
      },
      {
        key: 'canActionFuSeller',
        icon: 'fa-headset text-orange-600',
        label: 'Fitur Follow-Up Kendala Inbound (Waiting Feedback Seller/BD)',
        isPrimary: false,
        tag: 'FU Seller'
      },
      {
        key: 'canInputSlaReason',
        icon: 'fa-comment-dots text-rose-600',
        label: 'Input Alasan Late',
        isPrimary: false,
        tag: 'Alasan SLA'
      }
    ]
  },
  {
    id: 'menu_data_ba',
    menuName: 'Data BA Inbound',
    treeGroup: 'Inbound Operational',
    treeBadgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
    icon: 'fa-file-signature text-teal-600',
    description: 'Rekap Berita Acara (BA) pemeriksaan fisik, SKU kurang/lebih, dan export PDF formal',
    items: [
      {
        key: 'canManageBaInbound',
        icon: 'fa-file-signature text-teal-600',
        label: 'Tampilkan Menu Data BA Inbound & Buat BA Baru',
        isPrimary: true,
        tag: 'Fungsi Utama'
      },
      {
        key: 'canVerifyBaInbound',
        icon: 'fa-file-pen text-emerald-600',
        label: 'Akses Rincian Dokumen BA (Edit & Download PDF BA)',
        isPrimary: false,
        tag: 'Kelola Dokumen'
      }
    ]
  },
  {
    id: 'menu_feedback_inbound',
    menuName: 'Feedback Inbound (Multi-Ticket & Group Chat)',
    treeGroup: 'Inbound Operational',
    treeBadgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
    icon: 'fa-comments text-orange-600',
    description: 'Multi-Ticket kendala inbound & ruang diskusi Group Chat lintas divisi (QC, Leader, Koordinator, Admin, BD Partnership & Seller) di DB 11',
    items: [
      {
        key: 'canViewFeedbackInbound',
        icon: 'fa-comments text-orange-600',
        label: 'Tampilkan Menu Feedback Inbound & Daftar Ticket Kendala Armada',
        isPrimary: true,
        tag: 'Fungsi Utama'
      },
      {
        key: 'canCreateFuTicket',
        icon: 'fa-ticket text-amber-600',
        label: 'Buat Ticket Kendala Baru (Multi-Ticket per Armada & Upload Foto Bukti)',
        isPrimary: false,
        tag: 'Buat Ticket'
      },
      {
        key: 'canReplyFeedbackChat',
        icon: 'fa-paper-plane text-blue-600',
        label: 'Kirim Pesan & Lampirkan Foto di Ruang Diskusi Group Chat Ticket',
        isPrimary: false,
        tag: 'Group Chat'
      },
      {
        key: 'canCloseFuTicket',
        icon: 'fa-circle-check text-emerald-600',
        label: 'Tandai Ticket Selesai (Done Feedback / Close Ticket)',
        isPrimary: false,
        tag: 'Close Ticket'
      },
      {
        key: 'canDeleteFuTicket',
        icon: 'fa-trash-can text-rose-600',
        label: 'Hapus Ticket Kendala dari Riwayat Armada',
        isPrimary: false,
        tag: 'Hapus Ticket'
      }
    ]
  },
  {
    id: 'menu_monitoring_inbound',
    menuName: 'Monitoring Inbound',
    treeGroup: 'Dashboard Monitoring',
    treeBadgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
    icon: 'fa-chart-line text-blue-600',
    description: 'Dashboard visual realtime, metrik armada, indikator SLA, chart analitik & tabel',
    items: [
      {
        key: 'canViewMonitoring',
        icon: 'fa-chart-line text-blue-600',
        label: 'Tampilkan Menu Utama Dashboard Monitoring Inbound',
        isPrimary: true,
        tag: 'Fungsi Utama',
        lockSuper: true
      },
      {
        key: 'canViewMonitorMetrics',
        icon: 'fa-layer-group text-teal-600',
        label: 'Tampilkan Grup Metrik Armada (Total, Aktif, Selesai & Ditolak)',
        isPrimary: false,
        tag: 'Komponen Metrik'
      },
      {
        key: 'canViewMonitorSlaAntrian',
        icon: 'fa-clock text-rose-600',
        label: 'Tampilkan Indikator & Kolom SLA Antrian Gudang (Max 2 Jam)',
        isPrimary: false,
        tag: 'Komponen SLA'
      },
      {
        key: 'canViewMonitorSlaBongkar',
        icon: 'fa-dolly text-amber-600',
        label: 'Tampilkan Indikator & Kolom SLA Bongkar QC (Max 4 Jam)',
        isPrimary: false,
        tag: 'Komponen SLA'
      },
      {
        key: 'canViewMonitorSlaArmada',
        icon: 'fa-truck-clock text-indigo-600',
        label: 'Tampilkan Indikator & Kolom SLA Turnaround Armada (Max 16 Jam)',
        isPrimary: false,
        tag: 'Komponen SLA'
      },
      {
        key: 'canViewMonitorSlaFuSeller',
        icon: 'fa-comments text-orange-600',
        label: 'Tampilkan Indikator & Kolom Feedback Inbound (Waiting Feedback)',
        isPrimary: false,
        tag: 'Komponen SLA'
      },
      {
        key: 'canViewMonitorPieChart',
        icon: 'fa-chart-pie text-indigo-500',
        label: 'Tampilkan Visual Pie Chart Interaktif Performa SLA',
        isPrimary: false,
        tag: 'Komponen Chart'
      },
      {
        key: 'canViewMonitorBarChart',
        icon: 'fa-chart-column text-blue-500',
        label: 'Tampilkan Visual Bar Chart Trafik Armada Harian',
        isPrimary: false,
        tag: 'Komponen Chart'
      },
      {
        key: 'canViewMonitorTicker',
        icon: 'fa-stopwatch text-emerald-600',
        label: 'Tampilkan Live Stopwatch / Detik Armada Berjalan',
        isPrimary: false,
        tag: 'Komponen Timer'
      },
      {
        key: 'canViewMonitorTable',
        icon: 'fa-table text-slate-700',
        label: 'Tampilkan Tabel Live Monitoring Antrian Inbound',
        isPrimary: false,
        tag: 'Komponen Tabel'
      }
    ]
  },
  {
    id: 'menu_monitoring_schedule',
    menuName: 'Schedule Inbound',
    treeGroup: 'Schedule Inbound',
    treeBadgeClass: 'bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200',
    icon: 'fa-calendar-days text-fuchsia-600',
    description: 'Pendaftaran jadwal kedatangan supplier/brand baru, kalender monitoring (Harian, Mingguan, Bulanan), edit, hapus, reschedule & tabel reporting H+1',
    items: [
      {
        key: 'canViewScheduleInbound',
        icon: 'fa-calendar-days text-fuchsia-600',
        label: 'Tampilkan Modul Menu Schedule Inbound',
        isPrimary: true,
        tag: 'Fungsi Utama'
      },
      {
        key: 'canInputScheduleInbound',
        icon: 'fa-calendar-plus text-violet-600',
        label: 'Tampilkan Form Input Jadwal Inbound',
        isPrimary: false,
        tag: 'Input Jadwal'
      },
      {
        key: 'canViewScheduleCalendar',
        icon: 'fa-calendar text-fuchsia-600',
        label: 'Tampilkan Kalender Monitoring Schedule (Daily, Weekly, Monthly)',
        isPrimary: false,
        tag: 'Fungsi Kalender'
      },
      {
        key: 'canViewScheduleTable',
        icon: 'fa-table-list text-cyan-600',
        label: 'Tampilkan Tabel Jadwal Inbound',
        isPrimary: false,
        tag: 'Fungsi Tabel'
      },
      {
        key: 'canEditScheduleInbound',
        icon: 'fa-pen-to-square text-blue-600',
        label: 'Edit / Revisi Data Jadwal Inbound',
        isPrimary: false,
        tag: 'Fungsi Edit'
      },
      {
        key: 'canDeleteScheduleInbound',
        icon: 'fa-trash-can text-rose-500',
        label: 'Hapus Data Jadwal Inbound',
        isPrimary: false,
        tag: 'Fungsi Hapus'
      },
      {
        key: 'canRescheduleInbound',
        icon: 'fa-arrows-rotate text-purple-600',
        label: 'Reschedule Jadwal Inbound (Mirroring Jadwal Otomatis)',
        isPrimary: false,
        tag: 'Fungsi Reschedule'
      },
      {
        key: 'canExtendedEditScheduleInbound',
        icon: 'fa-file-pen text-indigo-600',
        label: 'Edit Jadwal Inbound Hari Berjalan / Lampau (Tanpa Ubah Tanggal & Hapus)',
        isPrimary: false,
        tag: 'Fungsi Edit Lanjutan'
      },
      {
        key: 'canSuperuserEditDeleteSchedule',
        icon: 'fa-user-shield text-purple-600',
        label: 'Edit dan Hapus Jadwal Inbound (Superuser)',
        isPrimary: false,
        tag: 'Fungsi Superuser',
        lockSuper: false,
        onlySuperuserCanToggle: true
      }
    ]
  },
  {
    id: 'menu_create_po',
    menuName: 'Surat Jalan (PO / ASN & Cetak PDF)',
    treeGroup: 'Schedule Inbound',
    treeBadgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    icon: 'fa-file-lines text-indigo-600',
    description: 'Pembuatan dokumen Surat Jalan (PO/ASN) berbasis item SKU melalui Bulk Upload Excel atau Input Manual serta cetak PDF untuk pengemudi supplier',
    items: [
      {
        key: 'canViewCreatePo',
        icon: 'fa-file-lines text-indigo-600',
        label: 'Tampilkan Menu Surat Jalan & Daftar Dokumen',
        isPrimary: true,
        tag: 'Fungsi Utama'
      },
      {
        key: 'canCreatePoManual',
        icon: 'fa-list-check text-blue-600',
        label: 'Buat Dokumen Surat Jalan via Input Manual 1 per 1 Item SKU',
        isPrimary: false,
        tag: 'Input Manual'
      },
      {
        key: 'canBulkUploadPo',
        icon: 'fa-file-excel text-emerald-600',
        label: 'Buat Dokumen Surat Jalan via Bulk Upload Template Excel / CSV',
        isPrimary: false,
        tag: 'Bulk Upload'
      },
      {
        key: 'canEditDeletePo',
        icon: 'fa-pen-to-square text-amber-600',
        label: 'Edit & Hapus Dokumen Surat Jalan',
        isPrimary: false,
        tag: 'Edit & Hapus'
      },
      {
        key: 'canDownloadPdfPo',
        icon: 'fa-file-pdf text-rose-600',
        label: 'Preview & Download Dokumen PDF Surat Jalan (PO/ASN)',
        isPrimary: false,
        tag: 'Cetak PDF'
      }
    ]
  },
  {
    id: 'menu_master_sku',
    menuName: 'Master SKU (Warehouse Setup)',
    treeGroup: 'Warehouse Setup',
    treeBadgeClass: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    icon: 'fa-boxes-stacked text-cyan-600',
    description: 'Katalog SKU aktif gudang (DB 8), dimensi cm, berat gr, kalkulasi CBM m³ & upload Excel',
    items: [
      {
        key: 'canManageMasterSku',
        icon: 'fa-boxes-stacked text-cyan-600',
        label: 'Tampilkan Menu Master SKU (Lihat, Input, Upload & CBM m³)',
        isPrimary: true,
        tag: 'Fungsi Utama'
      }
    ]
  },
  {
    id: 'menu_utilitas_data',
    menuName: 'Utilitas Data',
    treeGroup: 'Utilitas Data',
    treeBadgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    icon: 'fa-gears text-emerald-600',
    description: 'Ekspor data ke format CSV / Excel, laporan PDF formal, dan manajemen data arsip',
    items: [
      {
        key: 'canExportCsv',
        icon: 'fa-file-csv text-emerald-600',
        label: 'Tampilkan Menu Export Data CSV / Excel (Preset Kolom)',
        isPrimary: true,
        tag: 'Export Data'
      },
      {
        key: 'canExportPdf',
        icon: 'fa-file-pdf text-rose-600',
        label: 'Tampilkan Menu Export Dokumen PDF Report Lengkap',
        isPrimary: false,
        tag: 'Export PDF'
      },
      {
        key: 'canDeleteInboundData',
        icon: 'fa-trash-can text-rose-600',
        label: 'Tampilkan Menu Kelola & Hapus Data Inbound / BA (Superuser)',
        isPrimary: false,
        tag: 'Kelola & Hapus',
        lockSuper: true
      },
      {
        key: 'canForceDb2Ways',
        icon: 'fa-arrows-rotate text-indigo-600',
        label: 'Tombol Force Sync DB 2-ways (Penyelarasan Paksa 2 Arah)',
        isPrimary: false,
        tag: 'Sync Cloud',
        lockSuper: false
      }
    ]
  },
  {
    id: 'menu_administrator',
    menuName: 'Administrator',
    treeGroup: 'Administrator',
    treeBadgeClass: 'bg-purple-50 text-purple-800 border-purple-200',
    icon: 'fa-user-gear text-purple-600',
    description: 'Pengelolaan akun pengguna gudang, pengaturan matriks hak akses & konfigurasi database',
    items: [
      {
        key: 'canManageUsers',
        icon: 'fa-users-gear text-rose-600',
        label: 'Tampilkan Menu Kelola Akun Staf & Bulk Upload Excel',
        isPrimary: false,
        tag: 'Kelola Akun',
        lockSuper: true
      },
      {
        key: 'canManageRoles',
        icon: 'fa-user-check text-purple-600',
        label: 'Tampilkan Menu Role Management (Pengaturan Hak Akses)',
        isPrimary: false,
        tag: 'Role Management',
        lockSuper: true
      },
      {
        key: 'canManageCloudDb',
        icon: 'fa-cloud-bolt text-[#0077d8]',
        label: 'Tampilkan Menu Cloud & Database Setting Multi-Cluster',
        isPrimary: false,
        tag: 'Cloud & DB',
        lockSuper: true
      },
      {
        key: 'canReceiveGateInSpeakerAlert',
        icon: 'fa-volume-high text-fuchsia-600',
        label: 'Notifikasi Suara Armada Gate-In (Speaker TTS Alert)',
        isPrimary: false,
        tag: 'Notifikasi Suara'
      }
    ]
  }
];

function openRoleManagementModal() {
  if (!canCurrentUserManageRoles()) {
    alert('Akses Ditolak: Menu Role Management hanya dapat diakses oleh Superuser atau Koordinator!');
    return;
  }
  switchTab('role');
}

function closeRoleManagementModal() {
  switchTab('home');
}

function toggleRoleDetailByDblClick(roleNameKey) {
  const isCurrentlyOpen = !!expandedRoleDetailRows[roleNameKey];
  // Mode Akordeon: Menutup role sebelumnya saat mengklik role lainnya
  expandedRoleDetailRows = {};
  if (!isCurrentlyOpen) {
    expandedRoleDetailRows[roleNameKey] = true;
  }
  renderRoleTreeView();
}

function renderRoleTreeView() {
  const container = getEl('roleTreeContainer');
  if (!container) return;
  const roles = getRolesList();
  const isActorSuperuser = currentUser && currentUser.role === 'Superuser';

  // Hitung total seluruh permission scope
  const allScopeItems = [];
  ROLE_MENU_CATEGORIES.forEach(cat => {
    cat.items.forEach(item => {
      allScopeItems.push(item);
    });
  });

  container.innerHTML = roles.map((r, idx) => {
    const isSuperRole = String(r.roleName).toLowerCase() === 'superuser';
    const isLockedForCurrentActor = isSuperRole && !isActorSuperuser;
    const activeCount = allScopeItems.filter(item => !!r[item.key]).length;
    const allChecked = allScopeItems.length > 0 && allScopeItems.every(item => !!r[item.key]);
    const safeKey = String(r.roleName).replace(/\s+/g, '_');
    const isExpanded = !!expandedRoleDetailRows[safeKey];

    // Render per Kategori Menu Sidebar
    const categoriesHtml = ROLE_MENU_CATEGORIES.map(cat => {
      const catTotalCount = cat.items.length;
      const catActiveCount = cat.items.filter(item => !!r[item.key]).length;
      const catAllChecked = catTotalCount > 0 && cat.items.every(item => !!r[item.key]);

      const itemsHtml = cat.items.map(item => {
        const isChecked = !!r[item.key];
        const isDisabled = isLockedForCurrentActor || (isSuperRole && item.lockSuper) || (item.onlySuperuserCanToggle && !isActorSuperuser);
        return `
          <label class="flex items-start justify-between p-2.5 rounded-xl border ${isChecked ? 'bg-indigo-50/70 border-indigo-200 text-slate-800 font-semibold shadow-2xs' : 'bg-white border-slate-200 text-slate-600'} ${isDisabled ? 'opacity-65 cursor-not-allowed' : 'cursor-pointer hover:border-indigo-300 hover:bg-slate-50/60'} transition gap-2 select-none">
            <div class="flex items-start gap-2 min-w-0">
              <div class="w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5">
                <i class="fa-solid ${item.icon} text-xs"></i>
              </div>
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="text-[9px] font-extrabold uppercase px-1.5 py-0.2 rounded ${item.isPrimary ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 border border-slate-200'}">
                    ${item.tag || (item.isPrimary ? 'Fungsi Utama' : 'Sub-Fungsi')}
                  </span>
                  ${item.lockSuper ? '<span class="text-[8.5px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1 rounded">Lock Superuser</span>' : ''}
                  ${item.onlySuperuserCanToggle ? '<span class="text-[8.5px] font-bold text-purple-700 bg-purple-50 border border-purple-200 px-1 rounded">Hanya Diaktifkan Superuser</span>' : ''}
                </div>
                <div class="text-[11.5px] leading-snug mt-1 ${isChecked ? 'font-bold text-[#1d236e]' : 'font-medium text-slate-600'}">
                  ${item.label}
                </div>
              </div>
            </div>
            <input type="checkbox" ${isChecked ? 'checked' : ''} ${isDisabled ? 'disabled' : ''}
              onchange="toggleRolePermission(${idx}, '${item.key}', this.checked)"
              class="w-4 h-4 accent-[#1d236e] rounded cursor-pointer shrink-0 mt-0.5 ml-1">
          </label>
        `;
      }).join('');

      return `
        <div class="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
          <!-- Header Kategori Menu -->
          <div class="px-3 py-2.5 bg-gradient-to-r from-slate-50 via-slate-50 to-indigo-50/30 border-b border-slate-200/80 flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-xs shrink-0 shadow-2xs">
                <i class="fa-solid ${cat.icon}"></i>
              </div>
              <div class="min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="font-extrabold text-xs text-[#1d236e] leading-tight">${cat.menuName}</span>
                  <span class="text-[9.5px] font-bold px-2 py-0.5 rounded-full border ${cat.treeBadgeClass}">${cat.treeGroup}</span>
                </div>
                <div class="text-[10px] text-slate-500 truncate mt-0.5">${cat.description}</div>
              </div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-md ${catActiveCount > 0 ? 'bg-indigo-100 text-[#1d236e]' : 'bg-slate-100 text-slate-500'}">
                ${catActiveCount}/${catTotalCount} Aktif
              </span>
              ${!isLockedForCurrentActor ? `
                <label class="flex items-center gap-1.5 text-[10.5px] font-bold text-[#1d236e] cursor-pointer bg-white px-2 py-1 rounded-lg border border-slate-300 hover:border-indigo-400 shadow-2xs transition select-none">
                  <input type="checkbox" ${catAllChecked ? 'checked' : ''}
                    onchange="toggleCategoryRolePermissions(${idx}, '${cat.id}', this.checked)"
                    class="w-3.5 h-3.5 accent-[#1d236e] cursor-pointer">
                  <span>Pilih Semua Menu Ini</span>
                </label>
              ` : ''}
            </div>
          </div>
          <!-- Daftar Checklist Fungsi Menu -->
          <div class="p-2 sm:p-2.5 grid grid-cols-1 md:grid-cols-2 gap-2">
            ${itemsHtml}
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="bg-white hover:bg-slate-50/60 transition border-b border-slate-100 last:border-b-0">
        <div onclick="toggleRoleDetailByDblClick('${safeKey}')"
          class="p-3 sm:px-4 sm:py-3.5 flex items-center justify-between gap-2.5 cursor-pointer select-none"
          title="Klik untuk melihat dan mengedit detail fungsi Role ini">
          <div class="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-700 text-xs font-bold shrink-0 shadow-2xs">
              <i class="fa-solid fa-user-shield"></i>
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <span class="font-extrabold text-xs sm:text-sm text-[#1d236e] leading-tight">${r.roleName}</span>
                ${isSuperRole
                  ? `<span class="text-[9px] sm:text-[10px] bg-indigo-100 text-[#1d236e] px-2 py-0.5 rounded-full font-bold">Role Utama</span>`
                  : `<span class="text-[9px] sm:text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full font-bold whitespace-nowrap">${activeCount}/${allScopeItems.length} Aktif</span>`
                }
              </div>
              <div class="text-[10px] sm:text-[11px] text-indigo-600 font-semibold mt-0.5 flex items-center gap-1">
                <i class="fa-solid ${isExpanded ? 'fa-chevron-up' : 'fa-chevron-down'} text-[9px]"></i>
                <span class="truncate">${isExpanded ? 'Tutup Daftar Hak Akses' : 'Klik untuk Atur Akses per Kategori Menu'}</span>
              </div>
            </div>
          </div>
          <div class="flex items-center gap-1.5 sm:gap-2 shrink-0" onclick="event.stopPropagation()">
            <button type="button" onclick="toggleRoleDetailByDblClick('${safeKey}')"
              class="${isExpanded ? 'bg-slate-200 text-slate-800' : 'bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200'} text-[11px] font-bold px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl transition flex items-center gap-1">
              <i class="fa-solid ${isExpanded ? 'fa-eye-slash' : 'fa-sliders'} text-[10px]"></i>
              <span>${isExpanded ? 'Tutup' : 'Atur'}</span>
            </button>
            ${(!isSuperRole && isActorSuperuser)
              ? `<button type="button" onclick="deleteCustomRole('${r.roleName}')" class="bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl transition flex items-center gap-1">
                  <i class="fa-solid fa-trash-can text-[10px]"></i><span class="hidden sm:inline">Hapus</span>
                </button>`
              : ''
            }
          </div>
        </div>
        <div id="roleDetailPanel_${safeKey}" class="${isExpanded ? '' : 'hidden'} p-3 sm:px-4 sm:pb-4 sm:pt-3 bg-slate-50/90 border-t border-slate-200/80 space-y-3">
          <div class="flex items-center justify-between flex-wrap gap-2 pb-1 border-b border-slate-200/70">
            <div>
              <span class="text-[10px] sm:text-[11px] font-extrabold text-slate-700 uppercase tracking-wider block">
                Matriks Hak Akses per Kategori Menu (${r.roleName})
              </span>
              <span class="text-[10px] text-slate-500">
                Pemisahan fungsi berdasarkan referensi menu navigasi sidebar.
              </span>
            </div>
            ${!isLockedForCurrentActor
              ? `<label class="flex items-center gap-1.5 text-[11px] font-bold text-[#1d236e] cursor-pointer bg-white px-2.5 py-1 rounded-lg border border-slate-300 shadow-2xs hover:border-indigo-400 transition select-none">
                  <input type="checkbox" ${allChecked ? 'checked' : ''} onchange="toggleAllRolePermissions(${idx}, this.checked)"
                    class="w-3.5 h-3.5 accent-[#1d236e] cursor-pointer">
                  <span>Pilih Semua Kategori</span>
                </label>`
              : ''
            }
          </div>
          <div class="space-y-3">
            ${categoriesHtml}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

async function toggleRolePermission(roleIndex, permKey, isChecked) {
  if (!canCurrentUserManageRoles()) return;
  const roles = getRolesList();
  if (!roles[roleIndex]) return;
  const isSuperRole = String(roles[roleIndex].roleName).toLowerCase() === 'superuser';
  if (isSuperRole && currentUser.role !== 'Superuser') {
    alert('Hanya Superuser yang dapat mengubah pengaturan Role Superuser!');
    renderRoleTreeView();
    return;
  }
  if (permKey === 'canSuperuserEditDeleteSchedule' && currentUser.role !== 'Superuser') {
    alert('Akses Ditolak: Fitur "Edit dan Hapus Jadwal Inbound (Superuser)" hanya dapat diaktifkan atau dinonaktifkan oleh akun dengan Role Superuser!');
    renderRoleTreeView();
    return;
  }
  roles[roleIndex][permKey] = isChecked;
  await saveRolesList(roles);
  renderRoleTreeView();
}

async function toggleCategoryRolePermissions(roleIndex, categoryId, isChecked) {
  if (!canCurrentUserManageRoles()) return;
  const roles = getRolesList();
  const target = roles[roleIndex];
  if (!target) return;
  const isSuper = String(target.roleName).toLowerCase() === 'superuser';
  if (isSuper && currentUser.role !== 'Superuser') {
    alert('Hanya Superuser yang dapat mengubah pengaturan Role Superuser!');
    return;
  }

  const category = ROLE_MENU_CATEGORIES.find(c => c.id === categoryId);
  if (!category) return;

  category.items.forEach(item => {
    if (item.onlySuperuserCanToggle && currentUser.role !== 'Superuser') {
      return;
    }
    if (isSuper && item.lockSuper) {
      target[item.key] = true;
    } else {
      target[item.key] = isChecked;
    }
  });

  await saveRolesList(roles);
  renderRoleTreeView();
}

async function toggleAllRolePermissions(roleIndex, isChecked) {
  if (!canCurrentUserManageRoles()) return;
  const roles = getRolesList();
  const target = roles[roleIndex];
  if (!target) return;
  const isSuper = String(target.roleName).toLowerCase() === 'superuser';
  if (isSuper && currentUser.role !== 'Superuser') return;

  ROLE_MENU_CATEGORIES.forEach(cat => {
    cat.items.forEach(item => {
      if (item.onlySuperuserCanToggle && currentUser.role !== 'Superuser') {
        return;
      }
      if (isSuper && item.lockSuper) {
        target[item.key] = true;
      } else {
        target[item.key] = isChecked;
      }
    });
  });

  if (isSuper) {
    target.canViewMonitoring = true;
    target.canDeleteInboundData = true;
    target.canManageUsers = true;
    target.canManageRoles = true;
    target.canManageCloudDb = true;
  }

  await saveRolesList(roles);
  renderRoleTreeView();
}

async function handleAddNewRole(e) {
  e.preventDefault();
  if (!canCurrentUserManageRoles()) return;
  const nameInput = getEl('newRoleNameInput');
  const roleName = nameInput.value.trim();
  if (!roleName) return;
  const roles = getRolesList();
  if (roles.some(r => r.roleName.toLowerCase() === roleName.toLowerCase())) {
    alert('Nama Role tersebut sudah ada!');
    return;
  }
  roles.push({
    roleName: roleName,
    isSystem: false,
    canInputInbound: false,
    canViewPending: false,
    canEditActiveVehicle: false,
    canEditActiveVehiclePhoto: false,
    canViewUnloading: false,
    canInputQcPhotos: false,
    canProcessUnloading: false,
    canInputQcBrandPalet: false,
    canInputAdminPcsKoli: false,
    canInputSjDo: false,
    canUploadPdfSjDo: false,
    canActionFuSeller: false,
    canViewFeedbackInbound: true,
    canCreateFuTicket: false,
    canReplyFeedbackChat: true,
    canCloseFuTicket: false,
    canDeleteFuTicket: false,
    canInputSlaReason: false,
    canManageBaInbound: false,
    canVerifyBaInbound: false,
    canInputScheduleInbound: false,
    canViewScheduleInbound: false,
    canViewScheduleCalendar: false,
    canViewScheduleTable: false,
    canEditScheduleInbound: false,
    canDeleteScheduleInbound: false,
    canRescheduleInbound: false,
    canExtendedEditScheduleInbound: false,
    canViewCreatePo: false,
    canCreatePoManual: false,
    canBulkUploadPo: false,
    canEditDeletePo: false,
    canDownloadPdfPo: false,
    canManageMasterSku: false,
    canReceiveGateInSpeakerAlert: false,
    canExportPdf: false,
    canViewMonitoring: true,
    canViewMonitorMetrics: true,
    canViewMonitorSlaAntrian: true,
    canViewMonitorSlaBongkar: true,
    canViewMonitorSlaArmada: true,
    canViewMonitorSlaFuSeller: true,
    canViewMonitorPieChart: true,
    canViewMonitorBarChart: true,
    canViewMonitorTicker: true,
    canViewMonitorTable: true,
    canExportCsv: false,
    canDeleteInboundData: false,
    canManageUsers: false,
    canManageRoles: false,
    canManageCloudDb: false,
    canForceDb2Ways: false
  });
  await saveRolesList(roles);
  nameInput.value = '';
  renderRoleTreeView();
}

async function deleteCustomRole(roleName) {
  if (!currentUser || currentUser.role !== 'Superuser') return;
  if (String(roleName).toLowerCase() === 'superuser') {
    alert('Role Superuser adalah role utama sistem dan tidak dapat dihapus!');
    return;
  }
  const confirmed = await showCustomConfirm({
    title: 'Hapus Role Akses',
    message: `Yakin ingin menghapus Role "${roleName}"?`,
    confirmText: 'Ya, Hapus Role',
    cancelText: 'Batal',
    isDanger: true
  });
  if (!confirmed) return;
  let roles = getRolesList();
  roles = roles.filter(r => r.roleName.toLowerCase() !== roleName.toLowerCase());
  await saveRolesList(roles);
  renderRoleTreeView();
}

window.canCurrentUserEditScheduleInbound = canCurrentUserEditScheduleInbound;
window.canCurrentUserDeleteScheduleInbound = canCurrentUserDeleteScheduleInbound;
window.canCurrentUserRescheduleInbound = canCurrentUserRescheduleInbound;
window.canCurrentUserExtendedEditScheduleInbound = canCurrentUserExtendedEditScheduleInbound;
window.canCurrentUserSuperuserEditDeleteSchedule = canCurrentUserSuperuserEditDeleteSchedule;
window.canCurrentUserInputScheduleInbound = canCurrentUserInputScheduleInbound;
window.canCurrentUserViewScheduleInbound = canCurrentUserViewScheduleInbound;
window.canCurrentUserViewScheduleCalendar = canCurrentUserViewScheduleCalendar;
window.canCurrentUserViewScheduleTable = canCurrentUserViewScheduleTable;
window.canCurrentUserViewCreatePo = canCurrentUserViewCreatePo;
window.canCurrentUserCreatePoManual = canCurrentUserCreatePoManual;
window.canCurrentUserBulkUploadPo = canCurrentUserBulkUploadPo;
window.canCurrentUserEditDeletePo = canCurrentUserEditDeletePo;
window.canCurrentUserDownloadPdfPo = canCurrentUserDownloadPdfPo;
window.canCurrentUserViewFeedbackInbound = canCurrentUserViewFeedbackInbound;
window.canCurrentUserCreateFuTicket = canCurrentUserCreateFuTicket;
window.canCurrentUserReplyFeedbackChat = canCurrentUserReplyFeedbackChat;
window.canCurrentUserCloseFuTicket = canCurrentUserCloseFuTicket;
window.canCurrentUserDeleteFuTicket = canCurrentUserDeleteFuTicket;
window.canCurrentUserActionGateInOut = canCurrentUserActionGateInOut;
window.canCurrentUserEditActiveVehicle = canCurrentUserEditActiveVehicle;
window.canCurrentUserEditActiveVehiclePhoto = canCurrentUserEditActiveVehiclePhoto;
window.canCurrentUserViewUnloading = canCurrentUserViewUnloading;
window.canCurrentUserProcessQcUnloading = canCurrentUserProcessQcUnloading;
window.canCurrentUserInputQcBrandPalet = canCurrentUserInputQcBrandPalet;
window.canCurrentUserInputAdminPcsKoli = canCurrentUserInputAdminPcsKoli;
window.canCurrentUserInputAdminSjDo = canCurrentUserInputAdminSjDo;
window.canCurrentUserUploadPdfSjDo = canCurrentUserUploadPdfSjDo;
window.canCurrentUserInputSlaReason = canCurrentUserInputSlaReason;
window.canCurrentUserTriggerFuSeller = canCurrentUserTriggerFuSeller;
window.canCurrentUserCompleteFuSeller = canCurrentUserCompleteFuSeller;
window.canCurrentUserManageBaInbound = canCurrentUserManageBaInbound;
window.canCurrentUserVerifyBaInbound = canCurrentUserVerifyBaInbound;
window.canCurrentUserManageMasterSku = canCurrentUserManageMasterSku;
window.canCurrentUserExportCsv = canCurrentUserExportCsv;
window.canCurrentUserExportPdf = canCurrentUserExportPdf;
window.canCurrentUserDeleteInboundData = canCurrentUserDeleteInboundData;
window.canCurrentUserManageUsers = canCurrentUserManageUsers;
window.canCurrentUserManageRoles = canCurrentUserManageRoles;
window.canCurrentUserManageCloudDb = canCurrentUserManageCloudDb;
window.toggleCategoryRolePermissions = toggleCategoryRolePermissions;
window.toggleRolePermission = toggleRolePermission;
window.toggleAllRolePermissions = toggleAllRolePermissions;
window.toggleRoleDetailByDblClick = toggleRoleDetailByDblClick;
window.mergeAndProtectUsers = mergeAndProtectUsers;
window.getExplicitlyDeletedUsernames = getExplicitlyDeletedUsernames;
window.recordExplicitlyDeletedUser = recordExplicitlyDeletedUser;
window.unrecordExplicitlyDeletedUser = unrecordExplicitlyDeletedUser;
window.deleteUserAccount = deleteUserAccount;
window.saveUsersList = saveUsersList;
window.getUsersList = getUsersList;
window.provisionSingleUserSecurityCredentials = provisionSingleUserSecurityCredentials;
window.syncUsersDirectoryFromCloud = syncUsersDirectoryFromCloud;
window.ensureActiveUserKeyringProvisioned = ensureActiveUserKeyringProvisioned;
window.migrateUsersDb2ToZeroPlaintext = migrateUsersDb2ToZeroPlaintext;
window.openFirstTimeSetupModal = openFirstTimeSetupModal;
window.closeFirstTimeSetupModal = closeFirstTimeSetupModal;
window.handleFirstTimeSetupSubmit = handleFirstTimeSetupSubmit;
window.updateFirstTimeSetupBannerVisibility = updateFirstTimeSetupBannerVisibility;
window.upgradeUsersListLegacyPasswords = upgradeUsersListLegacyPasswords;
window.stripSensitiveFieldsFromUser = stripSensitiveFieldsFromUser;
