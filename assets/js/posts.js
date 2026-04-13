/**
 * assets/js/posts.js
 * ContentOS v3 — Post Management (CRUD, List, Calendar, Sync)
 */

'use strict';

/* ── LOAD STATS ─────────────────────────────────────────── */
async function loadStats() {
  const r = await api({ action: 'stats' });
  if (!r.ok) return;
  const s = r.stats;
  const cards = [
    { l:'Total',      v:s.total,                          ic:'fa-layer-group',  c:'#e2e8f0' },
    { l:'Terjadwal',  v:s.scheduled,                      ic:'fa-clock',        c:'#3b82f6' },
    { l:'Published',  v:s.published,                      ic:'fa-circle-check', c:'#22c55e' },
    { l:'Draft',      v:s.draft,                          ic:'fa-pencil',       c:'#94a3b8' },
    { l:'Views',      v:fmtNum(s.total_views),            ic:'fa-eye',          c:'var(--accent)' },
    { l:'Likes',      v:fmtNum(s.total_likes),            ic:'fa-heart',        c:'#f87171' },
  ];
  const row = document.getElementById('stat-row');
  if (row) row.innerHTML = cards.map(c => `
    <div class="col-xl-2 col-md-4 col-6">
      <div class="stat-card">
        <div class="stat-label">
          <i class="fa-solid ${c.ic}" style="color:${c.c}"></i>${c.l}
        </div>
        <div class="stat-val" style="color:${c.c}">${c.v}</div>
      </div>
    </div>`).join('');
}

/* ── LOAD PLATFORM CACHE ─────────────────────────────────── */
async function loadPlatformCache() {
  if (App.platformsCache.length) return;
  const r = await api({ action: 'list_platforms' });
  if (r.ok) App.platformsCache = r.data;
}

/* ── LOAD LIST ──────────────────────────────────────────── */
async function loadList() {
  await loadPlatformCache();
  const params = { action: 'list_posts' };
  if (App.filterPlat !== 'All') params.platform_id = App.filterPlat;
  if (App.filterStat !== 'All') params.status       = App.filterStat;
  if (App.searchQ)              params.search       = App.searchQ;
  const r = await api(params);
  if (!r.ok) return toast(r.msg, 'err');
  renderList(r.data);
}

/* ── RENDER LIST ────────────────────────────────────────── */
function renderList(posts) {
  // Platform chips
  const platChips = `<button class="chip ${App.filterPlat==='All'?'ap':''}" onclick="setFP('All')">
      <i class="fa-solid fa-border-all"></i> Semua
    </button>`
    + App.platformsCache.map(p => `
    <button class="chip ${App.filterPlat==p.id?'ap':''}" onclick="setFP(${p.id})"
      style="${App.filterPlat==p.id?`background:${p.color};border-color:${p.color}`:''}">
      <i class="fa-brands ${p.icon}"></i> ${esc(p.name)}
    </button>`).join('');

  const statChips = ['All', ...STATUSES].map(s => `
    <button class="chip ${App.filterStat===s?'as':''}" onclick="setFS('${s}')">
      ${s === 'All' ? '<i class="fa-solid fa-list"></i> Semua' : s}
    </button>`).join('');

  // Post rows
  let rows = '';
  if (!posts.length) {
    rows = `<div class="empty-state">
      <i class="fa-solid fa-inbox"></i>
      <div>Tidak ada konten ditemukan</div>
    </div>`;
  } else {
    rows = posts.map(p => {
      const sc   = SC[p.status] || SC.Draft;
      const tags = (p.tags||'').split(',').filter(Boolean).slice(0,2)
        .map(t => `<span class="tag-chip">#${esc(t.trim())}</span>`).join(' ');
      const stats = [
        p.views   > 0 ? `<span style="color:var(--accent)"><i class="fa-solid fa-eye"></i> ${fmtNum(p.views)}</span>` : '',
        p.likes   > 0 ? `<span style="color:#f87171"><i class="fa-solid fa-heart"></i> ${fmtNum(p.likes)}</span>` : '',
      ].filter(Boolean).join(' ');
      const syncedIcon = p.last_synced
        ? `<span style="color:#334155" title="Sync: ${p.last_synced}"><i class="fa-solid fa-rotate fa-xs"></i></span>` : '';

      return `
      <div class="post-row" onclick="openView(${p.id})">
        <div class="plat-badge" style="color:${p.platform_color}">
          <i class="fa-brands ${p.platform_icon}"></i>
        </div>
        <div style="flex:1;min-width:0">
          <div class="post-title-txt">${esc(p.title)}</div>
          <div class="post-meta-txt">
            <span>${esc(p.platform_name)}</span>
            <span>·</span>
            <span>${p.post_date||''} ${p.post_time?p.post_time.slice(0,5):''}</span>
            <span style="color:#64748b">${esc(p.post_type||'')}</span>
          </div>
        </div>
        <div class="d-flex align-items-center gap-2 d-none d-md-flex">${stats} ${syncedIcon}</div>
        <div class="d-flex gap-1 d-none d-sm-flex">${tags}</div>
        <div class="status-badge" style="background:${sc.bg};color:${sc.text}">
          <span class="sdot" style="background:${sc.dot}"></span>${p.status}
        </div>
        ${IS_EDITOR ? `
        <div class="d-flex gap-1">
          <button class="act-btn act-btn-wa" onclick="event.stopPropagation();sendWA(${p.id})" title="WhatsApp">
            <i class="fa-brands fa-whatsapp"></i>
          </button>
          <button class="act-btn act-btn-edit" onclick="event.stopPropagation();openEdit(${p.id})" title="Edit">
            <i class="fa-solid fa-pencil"></i>
          </button>
          <button class="act-btn act-btn-del" onclick="event.stopPropagation();delPost(${p.id})" title="Hapus">
            <i class="fa-solid fa-trash"></i>
          </button>
        </div>` : ''}
      </div>`;
    }).join('');
  }

  const viewArea = document.getElementById('view-area');
  if (viewArea) viewArea.innerHTML = `
    <div id="filter-row" class="d-flex flex-wrap gap-2 mb-3" style="overflow-x:auto">
      ${platChips}
      <span class="align-self-center" style="color:var(--border);font-size:18px">|</span>
      ${statChips}
    </div>
    <div id="post-list">${rows}</div>`;
}

function setFP(p) { App.filterPlat = p; loadList(); }
function setFS(s) { App.filterStat = s; loadList(); }

function searchDebounce() {
  clearTimeout(App.searchTimer);
  App.searchTimer = setTimeout(() => {
    App.searchQ = document.getElementById('search-input')?.value || '';
    loadList();
  }, 350);
}

/* ── LOAD CALENDAR ──────────────────────────────────────── */
async function loadCalendar() {
  const month = `${App.calYear}-${String(App.calMonth+1).padStart(2,'0')}`;
  const r = await api({ action: 'calendar_posts', month });
  renderCalendar(r.ok ? r.data : []);
}

function renderCalendar(posts) {
  const fd  = new Date(App.calYear, App.calMonth, 1).getDay();
  const td  = new Date(App.calYear, App.calMonth+1, 0).getDate();
  const now = new Date();

  const byDate = {};
  posts.forEach(p => {
    if (!byDate[p.post_date]) byDate[p.post_date] = [];
    byDate[p.post_date].push(p);
  });

  let cells = WEEKDAYS.map(d => `<div class="cal-head">${d}</div>`).join('');
  for (let i = 0; i < fd; i++) cells += `<div class="cal-empty"></div>`;

  for (let d = 1; d <= td; d++) {
    const ds  = `${App.calYear}-${String(App.calMonth+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const dp  = byDate[ds] || [];
    const isTd = now.getDate()===d && now.getMonth()===App.calMonth && now.getFullYear()===App.calYear;
    const chips = dp.map(p => `
      <div class="cal-chip" style="background:${SC[p.status]?.bg};color:${SC[p.status]?.text}"
        onclick="openView(${p.id});event.stopPropagation()">
        <i class="fa-brands ${p.platform_icon} fa-xs" style="color:${p.platform_color}"></i>
        ${esc(p.title)}
      </div>`).join('');
    cells += `<div class="cal-cell" style="${isTd?'border-top:2px solid var(--accent)':''}">
      <div class="cal-day ${isTd?'today':''}">${d}</div>${chips}
    </div>`;
  }

  const viewArea = document.getElementById('view-area');
  if (viewArea) viewArea.innerHTML = `
    <div class="d-flex align-items-center gap-3 mb-3">
      <button class="btn btn-dark btn-sm" onclick="calNav(-1)" style="width:32px;height:32px;padding:0">
        <i class="fa-solid fa-chevron-left"></i>
      </button>
      <div style="font-family:'Syne',sans-serif;font-size:17px;font-weight:700;color:#fff;min-width:200px;text-align:center">
        ${MONTHS[App.calMonth]} ${App.calYear}
      </div>
      <button class="btn btn-dark btn-sm" onclick="calNav(1)" style="width:32px;height:32px;padding:0">
        <i class="fa-solid fa-chevron-right"></i>
      </button>
    </div>
    <div class="cal-grid">${cells}</div>`;
}

function calNav(d) {
  App.calMonth += d;
  if (App.calMonth > 11) { App.calMonth = 0;  App.calYear++; }
  if (App.calMonth <  0) { App.calMonth = 11; App.calYear--; }
  loadCalendar();
}

/* ── SYNC VIEWS ─────────────────────────────────────────── */
async function syncViews() {
  const btn = document.getElementById('sync-btn');
  if (btn) { btn.innerHTML = '<i class="fa-solid fa-rotate spin"></i> Syncing...'; btn.disabled = true; }

  const r = await api({ action: 'sync_views' }, 'POST');

  if (btn) { btn.innerHTML = '<i class="fa-solid fa-rotate"></i> Sync Views'; btn.disabled = false; }

  if (r.ok) {
    // Tampilkan detail hasil sync
    let detail = r.msg;
    if (r.mode === 'real_api' && r.results?.length) {
      const errors = r.results.filter(x => x.status === 'error');
      if (errors.length) {
        const errList = errors.map(e => `• ${e.reason}`).join('\n');
        await Swal.fire({
          title:  'Sync Selesai dengan Peringatan',
          html:   `<div style="text-align:left;font-size:13px;color:#e2e8f0">
            <p>${r.msg}</p>
            ${errors.length ? `<br><b style="color:#f87171">Error (${errors.length}):</b>
            <pre style="background:#0a0a0f;color:#f87171;padding:10px;border-radius:6px;font-size:11px;white-space:pre-wrap">${errList}</pre>` : ''}
          </div>`,
          icon:   errors.length === r.results.length ? 'error' : 'warning',
          confirmButtonColor: '#7c3aed',
          background: '#0d0d18',
          color:      '#e2e8f0',
        });
        loadStats(); loadList(); return;
      }
    }
    toast(r.msg); loadStats(); loadList();
  } else {
    await Swal.fire({
      title: 'Sync Gagal',
      text:   r.msg,
      icon:  'error',
      confirmButtonColor: '#7c3aed',
      background: '#0d0d18',
      color:      '#e2e8f0',
    });
  }
}

async function syncSingle(id) {
  const btn = document.getElementById('sync-single-btn');
  if (btn) { btn.innerHTML = '<i class="fa-solid fa-rotate spin"></i>'; btn.disabled = true; }

  const r = await api({ action: 'sync_single', id }, 'POST');

  if (btn) { btn.innerHTML = '<i class="fa-solid fa-rotate"></i> Sync'; btn.disabled = false; }

  if (r.ok) {
    toast(`Sync berhasil! Views: ${fmtNum(r.data.views)} | Likes: ${fmtNum(r.data.likes)}`);
    openView(id); loadStats();
  } else {
    await Swal.fire({
      title: 'Sync Gagal',
      html:  `<div style="text-align:left;font-size:13px;color:#94a3b8">${r.msg}</div>`,
      icon:  'error',
      confirmButtonColor: '#7c3aed',
      background: '#0d0d18',
      color:      '#e2e8f0',
    });
  }
}

/* ── DELETE POST ────────────────────────────────────────── */
async function delPost(id) {
  const ok = await confirmDelete('Hapus Konten?', 'Konten ini akan dihapus permanen dan tidak bisa dikembalikan.');
  if (!ok) return;
  const r = await api({ action: 'delete_post', id }, 'POST');
  if (r.ok) {
    toast(r.msg, 'ok');
    // Tutup modal view jika terbuka
    bootstrap.Modal.getInstance(document.getElementById('viewModal'))?.hide();
    loadStats(); loadList();
  } else {
    toast(r.msg, 'err');
  }
}

/* ── OPEN VIEW MODAL ────────────────────────────────────── */
async function openView(id) {
  const r = await api({ action: 'get_post', id });
  if (!r.ok) return toast(r.msg, 'err');
  const p = r.data; App.viewId = id;
  const sc   = SC[p.status] || SC.Draft;
  const tags = (p.tags||'').split(',').filter(Boolean).map(t => `<span class="tag-chip">#${esc(t.trim())}</span>`).join(' ');

  document.getElementById('viewModalTitle').textContent = p.title;
  document.getElementById('viewModalBody').innerHTML = `
    <div class="d-flex gap-2 mb-3 flex-wrap">
      ${statusBadge(p.status)}
      <span style="padding:3px 10px;border-radius:6px;font-size:12px;background:var(--bg-row);border:1px solid var(--border);color:${p.platform_color}">
        <i class="fa-brands ${p.platform_icon}"></i> ${esc(p.platform_name)}
      </span>
      ${p.post_type ? `<span style="padding:3px 10px;border-radius:6px;font-size:12px;background:var(--bg-row);border:1px solid var(--border);color:var(--text-muted)">${esc(p.post_type)}</span>` : ''}
    </div>
    <div style="font-size:13px;color:var(--text-muted);margin-bottom:12px">
      <i class="fa-regular fa-calendar"></i> ${p.post_date||'-'}
      &nbsp;·&nbsp;
      <i class="fa-regular fa-clock"></i> ${p.post_time?p.post_time.slice(0,5):'-'}
    </div>
    <div style="background:var(--bg-row);border:1px solid var(--border);border-radius:8px;padding:14px;font-size:13px;color:var(--text-secondary);line-height:1.6;margin-bottom:12px;white-space:pre-wrap">${esc(p.caption||'-')}</div>
    <div class="mb-3">${tags||'<span style="font-size:12px;color:var(--text-muted)">Tidak ada tag</span>'}</div>
    ${(p.views>0||p.likes>0) ? `
    <div class="d-flex gap-3 p-3 mb-2" style="background:var(--bg-row);border-radius:8px;font-size:13px;flex-wrap:wrap">
      ${p.views>0?`<span style="color:var(--accent)"><i class="fa-solid fa-eye"></i> ${fmtNum(p.views)}</span>`:''}
      ${p.likes>0?`<span style="color:#f87171"><i class="fa-solid fa-heart"></i> ${fmtNum(p.likes)}</span>`:''}
      ${p.shares>0?`<span style="color:#60a5fa"><i class="fa-solid fa-share-nodes"></i> ${fmtNum(p.shares)}</span>`:''}
      ${p.comments>0?`<span style="color:#4ade80"><i class="fa-solid fa-comment"></i> ${fmtNum(p.comments)}</span>`:''}
    </div>` : ''}
    ${p.post_url ? `<div style="font-size:12px;color:var(--text-muted);word-break:break-all;margin-top:8px">
      <i class="fa-solid fa-link"></i>
      <a href="${esc(p.post_url)}" target="_blank" style="color:#60a5fa">${esc(p.post_url)}</a>
    </div>` : ''}
    ${p.last_synced ? `<div style="font-size:11px;color:var(--text-dim);margin-top:8px">
      <i class="fa-solid fa-rotate"></i> Terakhir sync: ${p.last_synced}
    </div>` : ''}`;

  document.getElementById('viewModalFooter').innerHTML = IS_EDITOR ? `
    <button class="btn btn-accent" onclick="openEdit(${p.id})"><i class="fa-solid fa-pencil"></i> Edit</button>
    <button class="btn btn-dark" id="sync-single-btn" onclick="syncSingle(${p.id})">
      <i class="fa-solid fa-rotate"></i> Sync
    </button>
    <button class="btn" style="background:#14532d33;border:1px solid #14532d;color:#4ade80" onclick="sendWA(${p.id})">
      <i class="fa-brands fa-whatsapp"></i> WA
    </button>
    <button class="btn" style="background:#450a0a;border:1px solid #7f1d1d;color:#f87171" onclick="delPost(${p.id})">
      <i class="fa-solid fa-trash"></i>
    </button>` : '';

  bootstrap.Modal.getOrCreateInstance(document.getElementById('viewModal')).show();
  // Inject info produk jika ada (dipanggil dari override di index.php)
  if (p.product_kode) {
    const prodBox = `
    <div style="background:#1a0a3d;border:1px solid #3b0764;border-radius:8px;padding:10px 14px;margin-bottom:12px;font-size:12px">
      <i class="fa-solid fa-box-open" style="color:#a78bfa"></i>
      <strong style="color:#a78bfa">${esc(p.product_kode)}</strong> — ${esc(p.product_nama||'')}
      ${p.product_harga>0?`<span style="color:#4ade80;margin-left:8px">${fmtRp(p.product_harga)}</span>`:''}
      ${p.komisi_persen>0?`<span style="color:#a78bfa;margin-left:6px">Komisi ${p.komisi_persen}%</span>`:''}
    </div>`;
    const body = document.getElementById('viewModalBody');
    if (body) body.insertAdjacentHTML('afterbegin', prodBox);
  }
}

/* ── OPEN CREATE / EDIT ─────────────────────────────────── */
async function openCreate() {
  await loadPlatformCache();
  App.editId = null;
  const s = await api({ action: 'get_settings' });
  const defPlat = s.ok ? s.data.def_platform : 1;
  const defStat = s.ok ? s.data.def_status   : 'Draft';
  document.getElementById('postModalTitle').textContent = 'Buat Konten Baru';
  document.getElementById('postModalBody').innerHTML    = await buildFormWithProduct({ platform_id: defPlat, status: defStat });
  bootstrap.Modal.getOrCreateInstance(document.getElementById('viewModal')).hide();
  bootstrap.Modal.getOrCreateInstance(document.getElementById('postModal')).show();
}

async function openEdit(id) {
  await loadPlatformCache();
  const r = await api({ action: 'get_post', id });
  if (!r.ok) return toast(r.msg, 'err');
  App.editId = id;
  document.getElementById('postModalTitle').textContent = 'Edit Konten';
  document.getElementById('postModalBody').innerHTML    = await buildFormWithProduct(r.data);
  bootstrap.Modal.getInstance(document.getElementById('viewModal'))?.hide();
  bootstrap.Modal.getOrCreateInstance(document.getElementById('postModal')).show();
}

/** Bangun HTML form post */
function buildFormHTML(d = {}) {
  const platOpts = App.platformsCache.map(p =>
    `<option value="${p.id}" ${d.platform_id==p.id?'selected':''}>${p.name}</option>`).join('');
  const statOpts = STATUSES.map(s =>
    `<option ${d.status===s?'selected':''}>${s}</option>`).join('');
  const selPlat  = App.platformsCache.find(p => p.id==d.platform_id) || App.platformsCache[0] || {};
  const typeOpts = (selPlat.post_types||'Post').split(',').map(t =>
    `<option ${d.post_type===t.trim()?'selected':''}>${t.trim()}</option>`).join('');

  return `
  <div class="row g-3">
    <div class="col-12">
      <label class="fl-dark">Judul Konten *</label>
      <input class="fc-dark form-control" id="f-title" value="${esc(d.title||'')}">
    </div>
    <div class="col-12">
      <label class="fl-dark">Caption / Teks</label>
      <textarea class="fc-dark form-control" id="f-caption" rows="3" style="resize:vertical">${esc(d.caption||'')}</textarea>
    </div>
    <div class="col-md-4">
      <label class="fl-dark">Platform</label>
      <select class="fc-dark form-select" id="f-platform" onchange="updatePostTypes(this)">${platOpts}</select>
    </div>
    <div class="col-md-4">
      <label class="fl-dark">Jenis Posting</label>
      <select class="fc-dark form-select" id="f-type">${typeOpts}</select>
    </div>
    <div class="col-md-4">
      <label class="fl-dark">Status</label>
      <select class="fc-dark form-select" id="f-status">${statOpts}</select>
    </div>
    <div class="col-md-6">
      <label class="fl-dark">Tanggal</label>
      <input type="date" class="fc-dark form-control" id="f-date" value="${esc(d.post_date||'')}">
    </div>
    <div class="col-md-6">
      <label class="fl-dark">Waktu</label>
      <input type="time" class="fc-dark form-control" id="f-time" value="${esc(d.post_time?d.post_time.slice(0,5):'09:00')}">
    </div>
    <div class="col-12">
      <label class="fl-dark">Tags <small style="color:var(--text-dim)">(pisah koma)</small></label>
      <input class="fc-dark form-control" id="f-tags" value="${esc(d.tags||'')}" placeholder="promo, launch, review">
    </div>
    <div class="col-12">
      <label class="fl-dark">URL Post <small style="color:var(--text-dim)">(untuk auto-sync views)</small></label>
      <input class="fc-dark form-control" id="f-url" placeholder="https://instagram.com/p/..." value="${esc(d.post_url||'')}">
    </div>
    ${d.id ? `
    <div class="col-md-3"><label class="fl-dark"><i class="fa-solid fa-eye fa-xs"></i> Views</label>
      <input type="number" class="fc-dark form-control" id="f-views" value="${d.views||0}" min="0"></div>
    <div class="col-md-3"><label class="fl-dark"><i class="fa-solid fa-heart fa-xs"></i> Likes</label>
      <input type="number" class="fc-dark form-control" id="f-likes" value="${d.likes||0}" min="0"></div>
    <div class="col-md-3"><label class="fl-dark"><i class="fa-solid fa-share-nodes fa-xs"></i> Shares</label>
      <input type="number" class="fc-dark form-control" id="f-shares" value="${d.shares||0}" min="0"></div>
    <div class="col-md-3"><label class="fl-dark"><i class="fa-solid fa-comment fa-xs"></i> Comments</label>
      <input type="number" class="fc-dark form-control" id="f-comments" value="${d.comments||0}" min="0"></div>
    ` : ''}
  </div>
  <div class="d-flex gap-2 mt-3">
    <button class="btn btn-accent flex-fill py-2" onclick="savePost()">
      <i class="fa-solid fa-floppy-disk"></i> ${App.editId ? 'Simpan Perubahan' : 'Buat & Simpan'}
    </button>
    <button class="btn btn-dark" data-bs-dismiss="modal">Batal</button>
  </div>`;
}

function updatePostTypes(sel) {
  const plat = App.platformsCache.find(p => p.id == sel.value);
  if (!plat) return;
  const el = document.getElementById('f-type');
  if (el) el.innerHTML = (plat.post_types||'Post').split(',').map(t => `<option>${t.trim()}</option>`).join('');
}

/* ── SAVE POST ──────────────────────────────────────────── */
// Dipanggil via savePostPatched() di index.php yang sudah support product_id
async function savePost() {
  // Delegate ke versi patched yang ada di index.php jika tersedia
  if (typeof savePostPatched === 'function') return savePostPatched();
  // Fallback
  const title = document.getElementById('f-title')?.value.trim();
  if (!title) {
    await Swal.fire({ title:'Validasi', text:'Judul konten tidak boleh kosong!', icon:'warning',
      confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
    return;
  }
  const params = {
    action:      App.editId ? 'update_post' : 'create_post',
    title,
    product_id:  document.getElementById('f-product')?.value || '',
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
    loadStats(); loadList();
  } else {
    await Swal.fire({ title:'Gagal Simpan', text:r.msg, icon:'error',
      confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
  }
}

/* ── WHATSAPP ────────────────────────────────────────────── */
async function sendWA(id) {
  const rp = await api({ action: 'get_post', id });
  if (!rp.ok) return;
  const p   = rp.data;
  const rs  = await api({ action: 'get_settings' });
  const num = rs.ok ? rs.data.wa_number : '';
  const msg = `📅 *Jadwal Konten - ${p.title}*\n\n`
    + `📱 Platform: ${p.platform_name} (${p.post_type||''})\n`
    + `🕐 Waktu: ${p.post_date} pukul ${p.post_time?p.post_time.slice(0,5):'-'}\n`
    + `📊 Status: ${p.status}\n\n`
    + `📝 Caption:\n${p.caption||''}\n\n`
    + `#️⃣ Tags: ${(p.tags||'').split(',').map(t=>'#'+t.trim()).join(' ')}\n\n`
    + `_Dikirim dari ContentOS_`;
  window.open((num ? `https://wa.me/${num}` : `https://wa.me/`) + '?text=' + encodeURIComponent(msg), '_blank');
}

/* ── EXPORT ──────────────────────────────────────────────── */
function exportExcel() {
  window.location.href = 'api.php?action=export';
  toast('File CSV sedang didownload...');
}
