/**
 * assets/js/app.js
 * ContentOS v3 — Core JavaScript
 * Handles: API calls, view switching, toast, SweetAlert2 wrappers
 */

'use strict';

/* ── GLOBAL STATE ───────────────────────────────────────── */
const App = {
  currentView:    'list',
  filterPlat:     'All',
  filterStat:     'All',
  searchQ:        '',
  calYear:        new Date().getFullYear(),
  calMonth:       new Date().getMonth(),
  editId:         null,
  viewId:         null,
  searchTimer:    null,
  platformsCache: [],
};

/* ── CONSTANTS ──────────────────────────────────────────── */
const MONTHS   = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const WEEKDAYS = ['Min','Sen','Sel','Rab','Kam','Jum','Sab'];
const STATUSES = ['Draft','Scheduled','Published','Failed'];
const SC = {
  Draft:     { bg:'#1e293b', text:'#94a3b8', dot:'#475569' },
  Scheduled: { bg:'#1e3a5f', text:'#60a5fa', dot:'#3b82f6' },
  Published: { bg:'#14532d', text:'#4ade80', dot:'#22c55e' },
  Failed:    { bg:'#450a0a', text:'#f87171', dot:'#ef4444' },
};
const ACCENTS  = ['#7c3aed','#2563eb','#059669','#dc2626','#d97706','#db2777','#0891b2'];
const AVATARS  = ['👤','👑','✏️','📊','🎨','💼','🚀','🎯','📱','🌟','🦊','🐉'];

/* ── API HELPER ─────────────────────────────────────────── */
/**
 * Panggil api.php dengan method GET atau POST
 * @param {Object} params - parameter request
 * @param {string} method - 'GET' atau 'POST'
 * @returns {Promise<Object>} JSON response
 */
async function api(params, method = 'GET') {
  try {
    if (method === 'GET') {
      const res = await fetch('api.php?' + new URLSearchParams(params));
      return await res.json();
    }
    const fd = new FormData();
    Object.entries(params).forEach(([k, v]) => fd.append(k, v ?? ''));
    const res = await fetch('api.php', { method: 'POST', body: fd });
    return await res.json();
  } catch (err) {
    console.error('[API Error]', err);
    return { ok: false, msg: 'Koneksi gagal: ' + err.message };
  }
}

/* ── SWEETALERT2 WRAPPERS ───────────────────────────────── */
/**
 * Konfirmasi hapus dengan SweetAlert2
 * @param {string} title   - Judul konfirmasi
 * @param {string} text    - Pesan konfirmasi
 * @returns {Promise<boolean>}
 */
async function confirmDelete(title = 'Hapus Data?', text = 'Data yang dihapus tidak bisa dikembalikan.') {
  const result = await Swal.fire({
    title, text,
    icon: 'warning',
    showCancelButton:  true,
    confirmButtonText: '<i class="fa-solid fa-trash"></i> Ya, Hapus!',
    cancelButtonText:  '<i class="fa-solid fa-xmark"></i> Batal',
    confirmButtonColor: '#ef4444',
    cancelButtonColor:  '#475569',
    background:         '#0d0d18',
    color:              '#e2e8f0',
    customClass: {
      popup:         'swal-dark',
      confirmButton: 'btn-swal-danger',
      cancelButton:  'btn-swal-cancel',
    },
  });
  return result.isConfirmed;
}

/**
 * Konfirmasi aksi umum dengan SweetAlert2
 */
async function confirmAction(title, text, confirmText = 'Ya, Lanjutkan', icon = 'question') {
  const result = await Swal.fire({
    title, text, icon,
    showCancelButton:  true,
    confirmButtonText: confirmText,
    cancelButtonText:  'Batal',
    confirmButtonColor: '#7c3aed',
    cancelButtonColor:  '#475569',
    background: '#0d0d18',
    color:      '#e2e8f0',
  });
  return result.isConfirmed;
}

/**
 * Tampilkan alert sukses/error/info SweetAlert2
 */
function swalAlert(title, text, icon = 'success') {
  return Swal.fire({
    title, text, icon,
    confirmButtonText:  'OK',
    confirmButtonColor: '#7c3aed',
    background:         '#0d0d18',
    color:              '#e2e8f0',
    timer: icon === 'success' ? 2000 : undefined,
    timerProgressBar: icon === 'success',
  });
}

/**
 * Toast ringan (non-blocking)
 */
function toast(msg, type = 'ok') {
  const el  = document.createElement('div');
  const isOk = type === 'ok';
  el.className = 'toast-item';
  el.style.cssText = `background:${isOk?'#14532d':'#450a0a'};border:1px solid ${isOk?'#166534':'#7f1d1d'};color:${isOk?'#4ade80':'#f87171'}`;
  el.innerHTML = `<i class="fa-solid ${isOk?'fa-circle-check':'fa-circle-xmark'}"></i> ${msg}`;
  const container = document.getElementById('toast-c');
  if (container) {
    container.appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }
}

/* ── ESCAPE HTML ────────────────────────────────────────── */
function esc(s) {
  return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/* ── FORMAT NUMBER ──────────────────────────────────────── */
function fmtNum(n) {
  return Number(n ?? 0).toLocaleString('id');
}

/* ── ACCENT COLOR ───────────────────────────────────────── */
function applyAccent(c) {
  document.documentElement.style.setProperty('--accent', c);
  document.documentElement.style.setProperty('--accent-dim', c + '22');
  document.documentElement.style.setProperty('--accent-border', c + '55');
}

/* ── SIDEBAR TOGGLE (Mobile) ────────────────────────────── */
function toggleSidebar() {
  const sidebar  = document.getElementById('sidebar');
  const overlay  = document.getElementById('sidebar-overlay');
  const isOpen   = sidebar.classList.contains('open');
  sidebar.classList.toggle('open', !isOpen);
  overlay.classList.toggle('show', !isOpen);
}

/* ── SWITCH VIEW ────────────────────────────────────────── */
/**
 * Ganti tampilan utama (list, calendar, analytics, platforms, users, settings, profile)
 */
function switchView(v) {
  App.currentView = v;

  // Update nav active state
  document.querySelectorAll('.nav-link-c').forEach(b => b.classList.toggle('active', b.dataset.view === v));

  // Update topbar title
  const titles = {
    list:      'Jadwal Konten',
    calendar:  'Kalender Posting',
    analytics: 'Analitik',
    platforms: 'Master Platform',
    users:     'Master User',
    settings:  'Pengaturan',
    profile:   'Profil Saya',
  };
  const titleEl = document.getElementById('topbar-title');
  if (titleEl) titleEl.textContent = titles[v] || '';

  // Show/hide search & sync
  const searchArea = document.getElementById('search-area');
  const syncArea   = document.getElementById('sync-area');
  if (searchArea) searchArea.style.display = v === 'list' ? 'block' : 'none';
  if (syncArea)   syncArea.style.display   = v === 'list' ? 'block' : 'none';

  // Clear stat row for non-list views
  const statRow = document.getElementById('stat-row');
  if (statRow) statRow.style.display = ['list','calendar','analytics'].includes(v) ? '' : 'none';

  // Close sidebar on mobile
  if (window.innerWidth <= 768) toggleSidebar();

  // Load view
  if (v === 'list')      { loadStats(); loadList(); }
  if (v === 'calendar')  { loadStats(); loadCalendar(); }
  if (v === 'analytics') { loadStats(); loadAnalytics(); }
  if (v === 'platforms') { loadPlatforms(); }
  if (v === 'users')     { loadUsers(); }
  if (v === 'settings')  { renderSettings(); }
  if (v === 'profile')   { renderProfile(); }
}

/* ── STATUS BADGE HTML ──────────────────────────────────── */
function statusBadge(status) {
  const sc = SC[status] || SC.Draft;
  return `<span class="status-badge" style="background:${sc.bg};color:${sc.text}">
    <span class="sdot" style="background:${sc.dot}"></span>${status}
  </span>`;
}

/* ── PLATFORM BADGE HTML ────────────────────────────────── */
function platformBadge(icon, color, name) {
  return `<span style="color:${color}"><i class="fa-brands ${icon}"></i> ${esc(name)}</span>`;
}

/* ── INIT ON DOM READY ──────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  // Set tanggal di topbar
  const dateEl = document.getElementById('topbar-date');
  if (dateEl) dateEl.textContent = new Date().toLocaleDateString('id-ID', {
    weekday:'long', year:'numeric', month:'long', day:'numeric'
  });

  // Sidebar overlay click
  const overlay = document.getElementById('sidebar-overlay');
  if (overlay) overlay.addEventListener('click', toggleSidebar);

  // Init
  loadStats();
  loadList();
});
