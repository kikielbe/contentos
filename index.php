<?php
/**
 * index.php
 * ContentOS v3 — Halaman utama aplikasi (shell layout)
 * Semua view di-render oleh JavaScript (SPA-like)
 */
require_once 'includes/config.php';
requireLogin();
$settings = getSettings();
$me       = currentUser();
date_default_timezone_set($settings['timezone'] ?? 'Asia/Jakarta');
$accent = e($settings['accent_color'] ?? '#7c3aed');
$brand  = e($settings['brand_name']   ?? 'ContentOS');
?>
<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title><?= $brand ?> – Jadwal Konten</title>

<!-- Bootstrap 5 -->
<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
<!-- Font Awesome 6 (Brands + Solid + Regular) -->
<link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css" rel="stylesheet">
<!-- Google Fonts -->
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700&family=Syne:wght@700;800&display=swap" rel="stylesheet">
<!-- SweetAlert2 -->
<link href="https://cdn.jsdelivr.net/npm/sweetalert2@11/dist/sweetalert2.min.css" rel="stylesheet">
<!-- App CSS -->
<link href="assets/css/main.css" rel="stylesheet">

<style>
/* Override accent dari PHP */
:root {
  --accent:        <?= $accent ?>;
  --accent-dim:    <?= $accent ?>22;
  --accent-border: <?= $accent ?>55;
}
/* SweetAlert dark override */
.swal2-popup { background: #0d0d18 !important; color: #e2e8f0 !important; border: 1px solid #1e1e2e; }
.swal2-title { color: #e2e8f0 !important; }
.swal2-html-container { color: #94a3b8 !important; }
.swal2-input, .swal2-textarea {
  background: #13131f !important; border: 1px solid #1e1e2e !important;
  color: #e2e8f0 !important; border-radius: 8px !important;
}
.swal2-validation-message { background: #450a0a !important; color: #f87171 !important; }
.swal2-timer-progress-bar { background: <?= $accent ?> !important; }
</style>
</head>
<body>

<!-- ═══════════ SIDEBAR OVERLAY (Mobile) ═══════════ -->
<div id="sidebar-overlay"></div>

<!-- ═══════════ SIDEBAR ═══════════ -->
<div id="sidebar">
  <!-- Brand -->
  <div style="padding:0 20px 18px">
    <a class="brand-logo" href="#">
      <?= explode(' ', $brand)[0] ?><span>OS</span>
    </a>
    <div class="brand-sub">Jadwal & Kelola Konten</div>
  </div>

  <!-- Menu Utama -->
  <div class="nav-section">Menu Utama</div>
  <a class="nav-link-c active" onclick="switchView('list')" data-view="list">
    <i class="fa-solid fa-list-ul"></i> Daftar Konten
  </a>
  <a class="nav-link-c" onclick="switchView('calendar')" data-view="calendar">
    <i class="fa-regular fa-calendar"></i> Kalender
  </a>
  <a class="nav-link-c" onclick="switchView('analytics')" data-view="analytics">
    <i class="fa-solid fa-chart-bar"></i> Analitik
  </a>

  <!-- Affiliate -->
  <div class="nav-section">Affiliate</div>
  <a class="nav-link-c" onclick="switchView('aff_dashboard')" data-view="aff_dashboard">
    <i class="fa-solid fa-gauge-high"></i> Dashboard Affiliate
  </a>
  <a class="nav-link-c" onclick="switchView('products')" data-view="products">
    <i class="fa-solid fa-box-open"></i> Master Barang
  </a>

  <!-- Master Data (Admin only) -->
  <?php if (isAdmin()): ?>
  <div class="nav-section">Master Data</div>
  <a class="nav-link-c" onclick="switchView('platforms')" data-view="platforms">
    <i class="fa-solid fa-share-nodes"></i> Master Platform
  </a>
  <a class="nav-link-c" onclick="switchView('users')" data-view="users">
    <i class="fa-solid fa-users"></i> Master User
  </a>
  <?php endif; ?>

  <!-- Sistem -->
  <div class="nav-section">Akun</div>
  <a class="nav-link-c" onclick="switchView('profile')" data-view="profile">
    <i class="fa-solid fa-user-circle"></i> Profil Saya
  </a>
  <?php if (isAdmin()): ?>
  <a class="nav-link-c" onclick="switchView('settings')" data-view="settings">
    <i class="fa-solid fa-gear"></i> Pengaturan
  </a>
  <?php endif; ?>

  <!-- User Chip & Logout -->
  <div class="sidebar-footer">
    <div class="user-chip" onclick="switchView('profile')">
      <span style="font-size:22px;flex-shrink:0"><?= e($me['avatar']) ?></span>
      <div style="flex:1;min-width:0">
        <div class="user-chip-name" id="sidebar-user-name"><?= e($me['name']) ?></div>
        <div class="user-chip-role"><?= ucfirst(e($me['role'])) ?></div>
      </div>
      <span class="role-badge role-<?= e($me['role']) ?>"><?= e($me['role']) ?></span>
    </div>
    <button onclick="doLogout()" class="btn btn-dark w-100 mt-2" style="font-size:12px">
      <i class="fa-solid fa-right-from-bracket"></i> Logout
    </button>
  </div>
</div>

<!-- ═══════════ MAIN CONTENT ═══════════ -->
<div id="main">

  <!-- TOPBAR -->
  <div id="topbar">
    <div class="d-flex align-items-center gap-3">
      <!-- Hamburger (mobile) -->
      <button id="menu-toggle" onclick="toggleSidebar()">
        <i class="fa-solid fa-bars"></i>
      </button>
      <div>
        <div class="topbar-title" id="topbar-title">Jadwal Konten</div>
        <div class="topbar-date" id="topbar-date"></div>
      </div>
    </div>

    <div class="topbar-actions">
      <!-- Sync Views -->
      <div id="sync-area">
        <button id="sync-btn" onclick="syncViews()" class="btn btn-dark btn-sm" style="color:#60a5fa;border-color:#1e3a5f;font-size:12px">
          <i class="fa-solid fa-rotate"></i> <span class="d-none d-md-inline">Sync Views</span>
        </button>
      </div>
      <!-- Search -->
      <div id="search-area">
        <div class="search-wrap">
          <i class="fa-solid fa-magnifying-glass s-icon"></i>
          <input class="s-input" id="search-input" placeholder="Cari konten..." oninput="searchDebounce()">
        </div>
      </div>
      <!-- Export -->
      <button onclick="exportExcel()" class="btn-export d-none d-md-block">
        <i class="fa-solid fa-file-excel"></i> Export
      </button>
      <!-- Create -->
      <?php if (isEditor()): ?>
      <button onclick="openCreate()" class="btn-create">
        <i class="fa-solid fa-plus"></i>
        <span class="d-none d-sm-inline">Buat Konten</span>
      </button>
      <?php endif; ?>
    </div>
  </div>

  <!-- PAGE CONTENT -->
  <div id="page-content">
    <!-- Stat cards -->
    <div id="stat-row" class="row g-3 mb-4" style="display:grid;grid-template-columns:repeat(6,1fr);gap:12px"></div>
    <!-- Dynamic view area -->
    <div id="view-area"></div>
  </div>
</div>

<!-- ═══════════ MODAL: POST FORM ═══════════ -->
<div class="modal fade" id="postModal" tabindex="-1">
  <div class="modal-dialog modal-dialog-centered modal-lg">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title" id="postModalTitle">Buat Konten</h5>
        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
      </div>
      <div class="modal-body" id="postModalBody"></div>
    </div>
  </div>
</div>

<!-- ═══════════ MODAL: VIEW DETAIL ═══════════ -->
<div class="modal fade" id="viewModal" tabindex="-1">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title" id="viewModalTitle"></h5>
        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
      </div>
      <div class="modal-body"  id="viewModalBody"></div>
      <div class="modal-footer" id="viewModalFooter"></div>
    </div>
  </div>
</div>

<!-- ═══════════ MODAL: GENERIC (platform, user, dll) ═══════════ -->
<div class="modal fade" id="genericModal" tabindex="-1">
  <div class="modal-dialog modal-dialog-centered">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title" id="genericModalTitle"></h5>
        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
      </div>
      <div class="modal-body" id="genericModalBody"></div>
    </div>
  </div>
</div>

<!-- ═══════════ MODAL: PRODUCT DETAIL ═══════════ -->
<div class="modal fade" id="productDetailModal" tabindex="-1">
  <div class="modal-dialog modal-dialog-centered modal-xl">
    <div class="modal-content">
      <div class="modal-header">
        <h5 class="modal-title" id="productDetailTitle"></h5>
        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
      </div>
      <div class="modal-body" id="productDetailBody" style="max-height:80vh;overflow-y:auto"></div>
    </div>
  </div>
</div>

<!-- ═══════════ TOAST CONTAINER ═══════════ -->
<div class="toast-c" id="toast-c"></div>

<!-- ═══════════ PHP DATA → JS ═══════════ -->
<script>
/** Data dari PHP untuk JavaScript */
const ME        = <?= json_encode($me) ?>;
const IS_ADMIN  = <?= json_encode(isAdmin()) ?>;
const IS_EDITOR = <?= json_encode(isEditor()) ?>;
const PHP_BRAND = <?= json_encode($brand) ?>;
</script>

<!-- Libraries -->
<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/sweetalert2@11/dist/sweetalert2.all.min.js"></script>

<!-- App JS — urutan penting! -->
<script src="assets/js/app.js"></script>
<script src="assets/js/posts.js"></script>
<script src="assets/js/platforms.js"></script>
<script src="assets/js/users.js"></script>
<script src="assets/js/settings.js"></script>
<script src="assets/js/products.js"></script>

<script>
/**
 * Override switchView untuk tambah view affiliate
 */
const _baseSwitchView = switchView;
function switchView(v) {
  App.currentView = v;

  document.querySelectorAll('.nav-link-c').forEach(b => b.classList.toggle('active', b.dataset.view === v));

  const titles = {
    list:'Jadwal Konten', calendar:'Kalender Posting', analytics:'Analitik',
    platforms:'Master Platform', users:'Master User', settings:'Pengaturan', profile:'Profil Saya',
    products:'Master Barang Affiliate', aff_dashboard:'Dashboard Affiliate',
  };
  const titleEl = document.getElementById('topbar-title');
  if (titleEl) titleEl.textContent = titles[v] || v;

  const searchArea = document.getElementById('search-area');
  const syncArea   = document.getElementById('sync-area');
  // Tampilkan search di list dan products; sync hanya di list
  if (searchArea) searchArea.style.display = ['list','products'].includes(v) ? 'block' : 'none';
  if (syncArea)   syncArea.style.display   = v === 'list' ? 'block' : 'none';

  // Ganti placeholder & handler search sesuai view
  const si = document.getElementById('search-input');
  if (si) {
    if (v === 'products') {
      si.placeholder = 'Cari produk/merek...';
      si.oninput = searchProductDebounce;
    } else {
      si.placeholder = 'Cari konten...';
      si.oninput = searchDebounce;
    }
    si.value = '';
  }

  // Reset PF.search saat keluar dari products
  if (v !== 'products') PF.search = '';

  const statRow = document.getElementById('stat-row');
  if (statRow) statRow.style.display = ['list','calendar','analytics'].includes(v) ? '' : 'none';

  if (window.innerWidth <= 768) {
    const sb = document.getElementById('sidebar');
    const ov = document.getElementById('sidebar-overlay');
    if (sb) sb.classList.remove('open');
    if (ov) ov.classList.remove('show');
  }

  if (v === 'list')          { loadStats(); loadList(); }
  else if (v === 'calendar') { loadStats(); loadCalendar(); }
  else if (v === 'analytics'){ loadStats(); loadAnalytics(); }
  else if (v === 'platforms'){ loadPlatforms(); }
  else if (v === 'users')    { loadUsers(); }
  else if (v === 'settings') { renderSettings(); }
  else if (v === 'profile')  { renderProfile(); }
  else if (v === 'products') { PF.kat='All';PF.demand='All';PF.plat='All';PF.page=1; loadProducts(); }
  else if (v === 'aff_dashboard') { loadAffDashboard(); }
}

/**
 * Patch openCreate untuk support product_id di form
 * (override fungsi dari posts.js agar form konten tampilkan dropdown produk)
 */
// openCreate dan openEdit sudah di-patch langsung di posts.js

/**
 * Bangun form post yang sudah punya dropdown produk affiliate
 */
async function buildFormWithProduct(d = {}) {
  // Ambil list produk untuk dropdown (max 200)
  const rp = await api({ action: 'list_products', per_page: 200 });
  const prodOpts = `<option value="">— Tanpa Produk (Konten Umum) —</option>`
    + (rp.ok ? rp.data.map(p =>
        `<option value="${p.id}" ${d.product_id == p.id ? 'selected' : ''}>
          [${esc(p.kode)}] ${esc(p.nama_barang.substring(0,55))}
        </option>`).join('') : '');

  const platOpts = App.platformsCache.map(p =>
    `<option value="${p.id}" ${d.platform_id == p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
  const selPlat  = App.platformsCache.find(p => p.id == d.platform_id) || App.platformsCache[0] || {};
  const typeOpts = (selPlat.post_types || 'Post').split(',').map(t =>
    `<option ${d.post_type === t.trim() ? 'selected' : ''}>${t.trim()}</option>`).join('');
  const statOpts = ['Draft','Scheduled','Published','Failed'].map(s =>
    `<option ${d.status === s ? 'selected' : ''}>${s}</option>`).join('');

  // Tampilkan info produk jika sudah terpilih
  let prodInfoHtml = '';
  if (d.product_id && d.product_kode) {
    prodInfoHtml = `
    <div id="prod-info-box" style="background:#1a0a3d;border:1px solid #3b0764;border-radius:8px;padding:10px 14px;margin-top:6px;font-size:12px">
      <i class="fa-solid fa-box-open" style="color:#a78bfa"></i>
      <strong style="color:#a78bfa">${esc(d.product_kode)}</strong> — ${esc(d.product_nama||'')}
      ${d.product_harga>0?`<span style="color:#4ade80;margin-left:8px">${fmtRp(d.product_harga)}</span>`:''}
      ${d.komisi_persen>0?`<span style="color:#a78bfa;margin-left:6px">Komisi ${d.komisi_persen}%</span>`:''}
    </div>`;
  }

  return `
  <div class="row g-3">
    <div class="col-12">
      <label class="fl-dark"><i class="fa-solid fa-box-open" style="color:#a78bfa"></i> Produk Affiliate (opsional)</label>
      <select class="fc-dark form-control" id="f-product" onchange="onProductChange(this)">${prodOpts}</select>
      <div id="prod-info-box-wrap">${prodInfoHtml}</div>
    </div>
    <div class="col-12"><label class="fl-dark">Judul Konten *</label>
      <input class="fc-dark form-control" id="f-title" value="${esc(d.title||'')}"></div>
    <div class="col-12"><label class="fl-dark">Caption</label>
      <textarea class="fc-dark form-control" id="f-caption" rows="3">${esc(d.caption||'')}</textarea></div>
    <div class="col-md-4"><label class="fl-dark">Platform</label>
      <select class="fc-dark form-select" id="f-platform" onchange="updatePostTypes(this)">${platOpts}</select></div>
    <div class="col-md-4"><label class="fl-dark">Jenis</label>
      <select class="fc-dark form-select" id="f-type">${typeOpts}</select></div>
    <div class="col-md-4"><label class="fl-dark">Status</label>
      <select class="fc-dark form-select" id="f-status">${statOpts}</select></div>
    <div class="col-md-6"><label class="fl-dark">Tanggal</label>
      <input type="date" class="fc-dark form-control" id="f-date" value="${esc(d.post_date||'')}"></div>
    <div class="col-md-6"><label class="fl-dark">Waktu</label>
      <input type="time" class="fc-dark form-control" id="f-time" value="${esc(d.post_time?d.post_time.slice(0,5):'09:00')}"></div>
    <div class="col-12"><label class="fl-dark">Tags (pisah koma)</label>
      <input class="fc-dark form-control" id="f-tags" value="${esc(d.tags||'')}" placeholder="review,affiliate,shopee"></div>
    <div class="col-12"><label class="fl-dark">URL Post (untuk sync views)</label>
      <input class="fc-dark form-control" id="f-url" value="${esc(d.post_url||'')}" placeholder="https://..."></div>
    ${d.id ? `
    <div class="col-md-3"><label class="fl-dark"><i class="fa-solid fa-eye"></i> Views</label>
      <input type="number" class="fc-dark form-control" id="f-views" value="${d.views||0}" min="0"></div>
    <div class="col-md-3"><label class="fl-dark"><i class="fa-solid fa-heart"></i> Likes</label>
      <input type="number" class="fc-dark form-control" id="f-likes" value="${d.likes||0}" min="0"></div>
    <div class="col-md-3"><label class="fl-dark"><i class="fa-solid fa-share-nodes"></i> Shares</label>
      <input type="number" class="fc-dark form-control" id="f-shares" value="${d.shares||0}" min="0"></div>
    <div class="col-md-3"><label class="fl-dark"><i class="fa-solid fa-comment"></i> Comments</label>
      <input type="number" class="fc-dark form-control" id="f-comments" value="${d.comments||0}" min="0"></div>` : ''}
  </div>
  <div class="d-flex gap-2 mt-3">
    <button class="btn btn-accent flex-fill py-2 fw-semibold" onclick="savePostPatched()">
      <i class="fa-solid fa-floppy-disk"></i> ${App.editId ? 'Simpan Perubahan' : 'Buat & Simpan'}
    </button>
    <button class="btn btn-dark" data-bs-dismiss="modal">Batal</button>
  </div>`;
}

/** Tampilkan info produk saat dropdown berubah */
async function onProductChange(sel) {
  const wrap = document.getElementById('prod-info-box-wrap');
  if (!wrap) return;
  const pid = sel.value;
  if (!pid) { wrap.innerHTML = ''; return; }
  const r = await api({ action: 'get_product', id: pid });
  if (!r.ok) return;
  const p = r.data;
  wrap.innerHTML = `
  <div id="prod-info-box" style="background:#1a0a3d;border:1px solid #3b0764;border-radius:8px;padding:10px 14px;margin-top:6px;font-size:12px">
    <i class="fa-solid fa-box-open" style="color:#a78bfa"></i>
    <strong style="color:#a78bfa">${esc(p.kode)}</strong> — ${esc(p.nama_barang)}
    ${p.harga>0?`<span style="color:#4ade80;margin-left:8px">${fmtRp(p.harga)}</span>`:''}
    ${p.komisi_persen>0?`<span style="color:#a78bfa;margin-left:6px">Komisi ${p.komisi_persen}%</span>`:''}
  </div>`;
  // Auto-isi judul jika masih kosong
  const titleEl = document.getElementById('f-title');
  if (titleEl && !titleEl.value.trim()) {
    titleEl.value = 'Review ' + p.nama_barang.substring(0, 55);
  }
}

/** Save post (versi patch yang membawa product_id) */
async function savePostPatched() {
  const title = document.getElementById('f-title')?.value.trim();
  if (!title) {
    await Swal.fire({ title:'Validasi', text:'Judul tidak boleh kosong!', icon:'warning',
      confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
    return;
  }
  const params = {
    action:      App.editId ? 'update_post' : 'create_post',
    title,
    product_id:  document.getElementById('f-product')?.value    || '',
    platform_id: document.getElementById('f-platform')?.value,
    post_type:   document.getElementById('f-type')?.value,
    status:      document.getElementById('f-status')?.value,
    date:        document.getElementById('f-date')?.value,
    time:        document.getElementById('f-time')?.value,
    caption:     document.getElementById('f-caption')?.value,
    tags:        document.getElementById('f-tags')?.value,
    post_url:    document.getElementById('f-url')?.value,
  };
  if (App.editId) {
    params.id       = App.editId;
    params.views    = document.getElementById('f-views')?.value    || 0;
    params.likes    = document.getElementById('f-likes')?.value    || 0;
    params.shares   = document.getElementById('f-shares')?.value   || 0;
    params.comments = document.getElementById('f-comments')?.value || 0;
  }
  const r = await api(params, 'POST');
  if (r.ok) {
    bootstrap.Modal.getInstance(document.getElementById('postModal'))?.hide();
    toast(r.msg);
    loadStats();
    if (App.currentView === 'list')     loadList();
    if (App.currentView === 'products') loadProducts();
    if (App.currentView === 'aff_dashboard') loadAffDashboard();
  } else {
    await Swal.fire({ title:'Gagal Simpan', text:r.msg, icon:'error',
      confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
  }
}

/** Patch view modal untuk tampilkan info produk */
// Sudah di-handle langsung di posts.js openView()

/**
 * Logout dengan konfirmasi SweetAlert
 */
async function doLogout() {
  const ok = await confirmAction(
    'Yakin ingin Logout?',
    'Kamu akan keluar dari sesi aktif.',
    '<i class="fa-solid fa-right-from-bracket"></i> Ya, Logout',
    'question'
  );
  if (ok) window.location.href = 'logout.php';
}
</script>
</body>
</html>
