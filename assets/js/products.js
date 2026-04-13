/**
 * assets/js/products.js
 * ContentOS v3 — Master Barang Affiliate & Dashboard Affiliate
 * Mengikuti pola kode yang sama dengan posts.js, platforms.js
 */

'use strict';

/* ── KONSTANTA PRODUK ───────────────────────────────────── */
const KATEGORIS = ['Alat Bengkel','Alat Kelistrikan','Alat Ngonten','Buku',
    'Elektronik','Fashion','Food & Drink','Kecantikan & MCK',
    'Peralatan RT','Spare Part','Suplemen'];
const DEMANDS   = ['Best Seller','High Demand','Komisi Extra','Murah Meriah','On Trending','Reguler'];
const PLAT_OPTS = ['Shopee','TikTok','Shopee,TikTok'];

/* Badge warna per demand */
const DEMAND_COLORS = {
    'Best Seller':  {bg:'#14532d',text:'#4ade80'},
    'High Demand':  {bg:'#1e3a5f',text:'#60a5fa'},
    'Komisi Extra': {bg:'#3b0764',text:'#c084fc'},
    'On Trending':  {bg:'#713f12',text:'#fbbf24'},
    'Murah Meriah': {bg:'#164e63',text:'#67e8f9'},
    'Reguler':      {bg:'#1e293b',text:'#94a3b8'},
};

/* State filter produk */
const PF = {
    kat: 'All', demand: 'All', plat: 'All',
    search: '', page: 1, timer: null,
};

function demandBadge(d) {
    const c = DEMAND_COLORS[d] || DEMAND_COLORS['Reguler'];
    return `<span class="status-badge" style="background:${c.bg};color:${c.text}">${esc(d||'Reguler')}</span>`;
}

function fmtRp(n) {
    if (!n || n == 0) return '-';
    const v = Number(n);
    if (v >= 1000000) return 'Rp ' + fmtNum(Math.round(v/1000)) + 'rb';
    return 'Rp ' + fmtNum(v);
}

function platIcon(p) {
    if (p === 'Shopee,TikTok') return '<i class="fa-brands fa-shopify" style="color:#ee4d2d"></i> <i class="fa-brands fa-tiktok" style="color:#69c9d0"></i>';
    if (p === 'TikTok')        return '<i class="fa-brands fa-tiktok" style="color:#69c9d0"></i> TikTok';
    return '<i class="fa-brands fa-shopify" style="color:#ee4d2d"></i> Shopee';
}

// ════════════════════════════════════════════════════════════
// MASTER BARANG
// ════════════════════════════════════════════════════════════

/**
 * Load dan render tabel master barang affiliate
 */
async function loadProducts() {
    const params = { action: 'list_products', page: PF.page, per_page: 50 };
    if (PF.kat    !== 'All') params.kategori = PF.kat;
    if (PF.demand !== 'All') params.demand   = PF.demand;
    if (PF.plat   !== 'All') params.platform = PF.plat;
    if (PF.search)           params.search   = PF.search;

    const r = await api(params);
    if (!r.ok) return toast(r.msg, 'err');
    renderProducts(r.data, r.total, r.stats, r.page);
}

/**
 * Render tabel produk dengan filter chips, stats, dan pagination
 */
function renderProducts(items, total, stats, page) {
    const perPage = 50;
    const totalPages = Math.ceil(total / perPage);

    /* ── Stats bar ── */
    const statsHtml = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:16px">
      ${[
        {l:'Total Produk', v:stats.total,       ic:'fa-box-open',           c:'var(--text-primary)'},
        {l:'Best Seller',  v:stats.bs,           ic:'fa-fire',               c:'#4ade80'},
        {l:'High Demand',  v:stats.hd,           ic:'fa-arrow-trend-up',     c:'#60a5fa'},
        {l:'Komisi Extra', v:stats.ke,           ic:'fa-tags',               c:'#c084fc'},
        {l:'Sudah Video',  v:stats.has_video,    ic:'fa-video',              c:'#fbbf24'},
        {l:'Total Video',  v:stats.total_video,  ic:'fa-play-circle',        c:'var(--accent)'},
      ].map(s => `
        <div class="stat-card" style="padding:10px 14px">
          <div class="stat-label"><i class="fa-solid ${s.ic}" style="color:${s.c}"></i>${s.l}</div>
          <div style="font-size:20px;font-weight:700;color:${s.c}">${s.v}</div>
        </div>`).join('')}
    </div>`;

    /* ── Filter chips ── */
    const katChips = ['All', ...KATEGORIS].map(k => `
        <button class="chip ${PF.kat === k ? 'ap' : ''}" onclick="setPKat('${k}')" style="${PF.kat===k?'':''}">
          ${k === 'All' ? '<i class="fa-solid fa-border-all"></i> Semua' : k}
        </button>`).join('');

    const demChips = ['All', ...DEMANDS].map(d => `
        <button class="chip ${PF.demand === d ? 'as' : ''}" onclick="setPDem('${d}')">
          ${d === 'All' ? 'Semua Demand' : d}
        </button>`).join('');

    const platChips = ['All', ...PLAT_OPTS].map(p => `
        <button class="chip ${PF.plat === p ? 'as' : ''}" onclick="setPPlat('${p}')">
          ${p === 'All' ? 'Semua Platform' : p}
        </button>`).join('');

    /* ── Table rows ── */
    const rows = items.map(p => {
        const harga = p.harga > 0 ? fmtRp(p.harga) : '-';
        const komisi = p.komisi_persen > 0 ? `${p.komisi_persen}%` : (p.komisi_rp > 0 ? fmtRp(p.komisi_rp) : '-');
        const vidBadge = p.jumlah_video > 0
            ? `<span style="color:#a78bfa;font-size:11px"><i class="fa-solid fa-video"></i> ${p.jumlah_video}</span>`
            : `<span style="color:#334155;font-size:11px">-</span>`;
        return `
        <tr>
          <td style="font-family:monospace;font-size:11px;color:#64748b">${esc(p.kode)}</td>
          <td>
            <div style="font-size:13px;font-weight:500;color:var(--text-primary);max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"
              title="${esc(p.nama_barang)}">${esc(p.nama_barang)}</div>
            <div style="font-size:11px;color:var(--text-muted)">${esc(p.merek||'')}${p.nama_toko?' · '+esc(p.nama_toko):''}</div>
          </td>
          <td style="font-size:12px;color:var(--text-secondary)">${esc(p.kategori||'-')}</td>
          <td>${demandBadge(p.demand)}</td>
          <td style="font-size:12px;color:var(--text-primary);white-space:nowrap">${harga}</td>
          <td style="font-size:12px;color:#4ade80;text-align:center;font-weight:600">${komisi}</td>
          <td style="font-size:12px">${platIcon(p.platform)}</td>
          <td style="text-align:center">${vidBadge}</td>
          <td>
            <button class="act-btn" style="color:#a78bfa;border-color:#3b0764;background:#3b076422;font-size:11px"
              onclick="openProductDetail(${p.id})">
              <i class="fa-solid fa-eye"></i> Detail
            </button>
            ${IS_EDITOR ? `
            <button class="act-btn act-btn-edit" onclick="editProduct(${p.id})" title="Edit">
              <i class="fa-solid fa-pencil"></i>
            </button>
            <button class="act-btn" style="color:#4ade80;border-color:#14532d;background:#14532d22;font-size:11px"
              onclick="createPostFromProduct(${p.id})">
              <i class="fa-solid fa-plus"></i> Konten
            </button>` : ''}
          </td>
        </tr>`;
    }).join('');

    /* ── Pagination ── */
    const pag = totalPages > 1 ? `
    <div class="d-flex align-items-center justify-content-between mt-3 flex-wrap gap-2">
      <span style="font-size:12px;color:var(--text-muted)">${(page-1)*perPage+1}–${Math.min(page*perPage,total)} dari ${total} produk</span>
      <div class="d-flex gap-1 flex-wrap">
        ${Array.from({length: Math.min(totalPages,8)}, (_,i)=>i+1).map(n =>
            `<button onclick="setPPage(${n})" style="padding:4px 10px;border-radius:6px;font-size:12px;cursor:pointer;border:1px solid ${n===page?'var(--accent)':'var(--border)'};background:${n===page?'var(--accent)':'var(--bg-row)'};color:${n===page?'#fff':'var(--text-muted)'};">${n}</button>`
        ).join('')}
      </div>
    </div>` : `<div style="font-size:12px;color:var(--text-muted);margin-top:8px">${total} produk</div>`;

    const viewArea = document.getElementById('view-area');
    if (!viewArea) return;
    viewArea.innerHTML = `
    ${statsHtml}

    <!-- Filter Kategori -->
    <div style="overflow-x:auto;padding-bottom:4px;margin-bottom:8px">
      <div class="d-flex gap-2" style="flex-wrap:nowrap;min-width:max-content">${katChips}</div>
    </div>
    <!-- Filter Demand & Platform -->
    <div class="d-flex flex-wrap gap-2 mb-3">${demChips}
      <span style="width:1px;background:var(--border);display:inline-block;margin:0 4px"></span>
      ${platChips}
    </div>

    <!-- Toolbar -->
    <div class="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
      <span style="font-size:12px;color:var(--text-muted)"><i class="fa-solid fa-box-open"></i> ${total} produk ditemukan</span>
      ${IS_EDITOR ? `
      <button onclick="editProduct(0)" class="btn-create" style="font-size:12px;padding:6px 14px">
        <i class="fa-solid fa-plus"></i> Tambah Produk
      </button>` : ''}
    </div>

    <!-- Tabel dark -->
    <div class="table-wrap" style="overflow-x:auto">
      <table class="table-dark-custom" style="min-width:700px">
        <thead>
          <tr>
            <th style="width:75px">Kode</th>
            <th>Nama Barang & Toko</th>
            <th style="width:110px">Kategori</th>
            <th style="width:110px">Demand</th>
            <th style="width:90px">Harga</th>
            <th style="width:80px;text-align:center">Komisi</th>
            <th style="width:100px">Platform</th>
            <th style="width:70px;text-align:center">Video</th>
            <th style="width:170px">Aksi</th>
          </tr>
        </thead>
        <tbody>${rows || '<tr><td colspan="9" style="text-align:center;padding:30px;color:var(--text-muted)">Tidak ada produk ditemukan</td></tr>'}</tbody>
      </table>
    </div>
    ${pag}`;
}

/* Filter setters */
function setPKat(v)  { PF.kat=v;    PF.page=1; loadProducts(); }
function setPDem(v)  { PF.demand=v; PF.page=1; loadProducts(); }
function setPPlat(v) { PF.plat=v;   PF.page=1; loadProducts(); }
function setPPage(v) { PF.page=v;   loadProducts(); }

function searchProductDebounce() {
    clearTimeout(PF.timer);
    PF.timer = setTimeout(() => {
        PF.search = document.getElementById('search-input')?.value || '';
        PF.page   = 1;
        loadProducts();
    }, 350);
}

// ════════════════════════════════════════════════════════════
// DETAIL PRODUK — modal besar dengan semua konten terkait
// ════════════════════════════════════════════════════════════

/**
 * Buka modal detail produk beserta semua post konten terkait
 */
async function openProductDetail(id) {
    const [rp, rk] = await Promise.all([
        api({ action: 'get_product', id }),
        api({ action: 'get_product_posts', id }),
    ]);
    if (!rp.ok) return toast(rp.msg, 'err');
    const p     = rp.data;
    const posts = rk.ok ? rk.data : [];

    // Total stats dari posts
    const totalViews  = posts.reduce((s,x)=>s+Number(x.views||0),0);
    const totalLikes  = posts.reduce((s,x)=>s+Number(x.likes||0),0);
    const published   = posts.filter(x=>x.status==='Published').length;

    // Post rows
    const postRows = posts.map(po => {
        const sc = SC[po.status] || SC.Draft;
        return `
        <div class="post-row" onclick="bootstrap.Modal.getInstance(document.getElementById('productDetailModal'))?.hide();openView(${po.id})" style="margin-bottom:6px;cursor:pointer">
          <div class="plat-badge" style="color:${po.platform_color}"><i class="fa-brands ${po.platform_icon}"></i></div>
          <div style="flex:1;min-width:0">
            <div style="font-size:13px;font-weight:600;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(po.title)}</div>
            <div style="font-size:11px;color:var(--text-muted)">
              ${esc(po.platform_name)} · ${po.post_date||''} ${po.post_time?po.post_time.slice(0,5):''}
            </div>
          </div>
          <div class="d-flex gap-2 align-items-center" style="font-size:11px">
            ${po.views>0?`<span style="color:var(--accent)"><i class="fa-solid fa-eye"></i> ${fmtNum(po.views)}</span>`:''}
            ${po.likes>0?`<span style="color:#f87171"><i class="fa-solid fa-heart"></i> ${fmtNum(po.likes)}</span>`:''}
          </div>
          <div class="status-badge" style="background:${sc.bg};color:${sc.text}">
            <span class="sdot" style="background:${sc.dot}"></span>${po.status}
          </div>
        </div>`;
    }).join('');

    // Modal content
    document.getElementById('productDetailTitle').innerHTML =
        `<span style="font-size:12px;color:#64748b;font-family:monospace">${esc(p.kode)}</span> &nbsp;${esc(p.nama_barang)}`;
    document.getElementById('productDetailBody').innerHTML = `
    <div class="row g-3 mb-4">
      <!-- Info produk -->
      <div class="col-md-8">
        <div class="d-flex flex-wrap gap-2 mb-3">
          ${demandBadge(p.demand)}
          <span style="font-size:12px;color:var(--text-secondary);background:var(--bg-row);border:1px solid var(--border);border-radius:6px;padding:3px 8px">${esc(p.kategori||'')}</span>
          <span style="font-size:12px;background:var(--bg-row);border:1px solid var(--border);border-radius:6px;padding:3px 8px">${platIcon(p.platform)}</span>
        </div>
        <div class="row g-2" style="font-size:13px">
          <div class="col-6"><span style="color:var(--text-muted)">Merek:</span> <strong style="color:var(--text-primary)">${esc(p.merek||'-')}</strong></div>
          <div class="col-6"><span style="color:var(--text-muted)">Toko:</span> <span style="color:var(--text-secondary)">${esc(p.nama_toko||'-')}</span></div>
          <div class="col-6"><span style="color:var(--text-muted)">Harga:</span> <strong style="color:#4ade80">${fmtRp(p.harga)}</strong></div>
          <div class="col-6"><span style="color:var(--text-muted)">Komisi:</span>
            <strong style="color:#a78bfa">${p.komisi_persen>0?p.komisi_persen+'%':fmtRp(p.komisi_rp)}</strong>
          </div>
        </div>
        ${p.link_produk?`<div class="mt-2"><a href="${esc(p.link_produk)}" target="_blank" style="color:#60a5fa;font-size:12px"><i class="fa-solid fa-link"></i> Link Produk</a></div>`:''}
        ${p.keterangan?`<div style="font-size:12px;color:var(--text-muted);margin-top:8px;background:var(--bg-row);border-radius:6px;padding:8px">${esc(p.keterangan)}</div>`:''}
      </div>
      <!-- Performa box -->
      <div class="col-md-4">
        <div style="background:var(--bg-row);border:1px solid var(--border);border-radius:10px;padding:16px">
          <div style="font-size:12px;color:var(--text-muted);margin-bottom:12px"><i class="fa-solid fa-chart-line"></i> Performa Affiliate</div>
          ${[
            ['<i class="fa-solid fa-video"></i> Total Video',    '#a78bfa', posts.length],
            ['<i class="fa-solid fa-check-circle"></i> Published','#4ade80', published],
            ['<i class="fa-solid fa-eye"></i> Total Views',      'var(--accent)', fmtNum(totalViews)],
            ['<i class="fa-solid fa-heart"></i> Total Likes',     '#f87171', fmtNum(totalLikes)],
          ].map(([l,c,v])=>`
            <div class="d-flex justify-content-between align-items-center mb-2">
              <span style="font-size:12px;color:var(--text-muted)">${l}</span>
              <strong style="color:${c}">${v}</strong>
            </div>`).join('')}
        </div>
      </div>
    </div>

    <!-- Konten terkait -->
    <div class="d-flex justify-content-between align-items-center mb-3">
      <div style="font-size:13px;font-weight:600;color:var(--text-secondary)">
        <i class="fa-solid fa-film"></i> Konten Terkait (${posts.length})
      </div>
      ${IS_EDITOR ? `
      <button class="btn-create" style="font-size:12px;padding:6px 14px"
        onclick="createPostFromProduct(${p.id})">
        <i class="fa-solid fa-plus"></i> Buat Konten Baru
      </button>` : ''}
    </div>
    ${posts.length ? postRows : `
    <div style="text-align:center;padding:30px;color:var(--text-muted)">
      <i class="fa-solid fa-video" style="font-size:36px;display:block;margin-bottom:10px;color:var(--text-dim)"></i>
      Belum ada konten untuk produk ini
    </div>`}`;

    bootstrap.Modal.getOrCreateInstance(document.getElementById('productDetailModal')).show();
}

// ════════════════════════════════════════════════════════════
// BUAT KONTEN DARI PRODUK — shortcut ke form post
// ════════════════════════════════════════════════════════════
async function createPostFromProduct(productId) {
    // Tutup modal produk jika terbuka
    bootstrap.Modal.getInstance(document.getElementById('productDetailModal'))?.hide();

    await loadPlatformCache();
    const rp = await api({ action: 'get_product', id: productId });
    if (!rp.ok) return;
    const prod = rp.data;

    App.editId = null;
    const s = await api({ action: 'get_settings' });
    const defStatus   = s.ok ? s.data.def_status   : 'Draft';
    const defPlatform = s.ok ? s.data.def_platform  : 1;

    document.getElementById('postModalTitle').textContent = `Buat Konten — ${prod.kode}`;

    // Build form dengan product pre-selected
    const prodOptHtml = App.platformsCache.map(p =>
        `<option value="${p.id}" ${p.id==defPlatform?'selected':''}>${esc(p.name)}</option>`).join('');
    const selPlat = App.platformsCache.find(p=>p.id==defPlatform) || App.platformsCache[0] || {};
    const typeOpts = (selPlat.post_types||'Post').split(',').map(t=>`<option>${t.trim()}</option>`).join('');
    const statOpts = ['Draft','Scheduled','Published','Failed'].map(s=>`<option ${s===defStatus?'selected':''}>${s}</option>`).join('');

    document.getElementById('postModalBody').innerHTML = `
    <!-- Info produk terpilih -->
    <div style="background:var(--bg-row);border:1px solid var(--border);border-radius:8px;padding:12px;margin-bottom:16px">
      <div style="font-size:12px;color:var(--text-muted);margin-bottom:4px"><i class="fa-solid fa-box-open" style="color:#a78bfa"></i> Produk Affiliate Terpilih:</div>
      <div style="font-size:13px;font-weight:600;color:var(--text-primary)">[${esc(prod.kode)}] ${esc(prod.nama_barang)}</div>
      <div class="d-flex gap-2 mt-1">
        ${demandBadge(prod.demand)}
        <span style="font-size:12px;color:#4ade80">${fmtRp(prod.harga)}</span>
        <span style="font-size:12px;color:#a78bfa">${prod.komisi_persen>0?prod.komisi_persen+'% komisi':fmtRp(prod.komisi_rp)}</span>
      </div>
    </div>

    <div class="row g-3">
      <input type="hidden" id="f-product-id" value="${productId}">
      <div class="col-12"><label class="fl-dark">Judul Konten *</label>
        <input class="fc-dark form-control" id="f-title" value="Review ${esc(prod.nama_barang.substring(0,50))}"></div>
      <div class="col-12"><label class="fl-dark">Caption</label>
        <textarea class="fc-dark form-control" id="f-caption" rows="3"></textarea></div>
      <div class="col-md-4"><label class="fl-dark">Platform</label>
        <select class="fc-dark form-select" id="f-platform" onchange="updatePostTypes(this)">${prodOptHtml}</select></div>
      <div class="col-md-4"><label class="fl-dark">Jenis</label>
        <select class="fc-dark form-select" id="f-type">${typeOpts}</select></div>
      <div class="col-md-4"><label class="fl-dark">Status</label>
        <select class="fc-dark form-select" id="f-status">${statOpts}</select></div>
      <div class="col-md-6"><label class="fl-dark">Tanggal</label>
        <input type="date" class="fc-dark form-control" id="f-date"></div>
      <div class="col-md-6"><label class="fl-dark">Waktu</label>
        <input type="time" class="fc-dark form-control" id="f-time" value="09:00"></div>
      <div class="col-12"><label class="fl-dark">Tags</label>
        <input class="fc-dark form-control" id="f-tags" value="${esc((prod.kategori||'').toLowerCase()+',review,affiliate')}"></div>
      <div class="col-12"><label class="fl-dark">URL Post (untuk sync views)</label>
        <input class="fc-dark form-control" id="f-url" placeholder="https://..."></div>
    </div>
    <div class="d-flex gap-2 mt-3">
      <button class="btn btn-accent flex-fill py-2 fw-semibold" onclick="savePostWithProduct()">
        <i class="fa-solid fa-floppy-disk"></i> Buat & Simpan Konten
      </button>
      <button class="btn btn-dark" data-bs-dismiss="modal">Batal</button>
    </div>`;

    bootstrap.Modal.getOrCreateInstance(document.getElementById('postModal')).show();
}

/** Simpan konten yang dibuat dari halaman produk */
async function savePostWithProduct() {
    const title = document.getElementById('f-title')?.value.trim();
    if (!title) {
        await Swal.fire({ title:'Validasi', text:'Judul tidak boleh kosong!', icon:'warning',
            confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
        return;
    }
    const productId = document.getElementById('f-product-id')?.value || '';
    const r = await api({
        action:      'create_post',
        title,
        product_id:  productId,
        platform_id: document.getElementById('f-platform')?.value,
        post_type:   document.getElementById('f-type')?.value,
        status:      document.getElementById('f-status')?.value,
        date:        document.getElementById('f-date')?.value,
        time:        document.getElementById('f-time')?.value,
        caption:     document.getElementById('f-caption')?.value,
        tags:        document.getElementById('f-tags')?.value,
        post_url:    document.getElementById('f-url')?.value,
    }, 'POST');

    if (r.ok) {
        bootstrap.Modal.getInstance(document.getElementById('postModal'))?.hide();
        toast(r.msg);
        // Refresh view jika di halaman list
        if (App.currentView === 'list')     { loadStats(); loadList(); }
        if (App.currentView === 'products') { loadProducts(); }
    } else {
        await Swal.fire({ title:'Gagal', text:r.msg, icon:'error',
            confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
    }
}

// ════════════════════════════════════════════════════════════
// EDIT / SAVE / DELETE PRODUK
// ════════════════════════════════════════════════════════════

async function editProduct(id) {
    let d = { kode:'', nama_barang:'', kategori:'Alat Bengkel', demand:'Reguler',
        harga:0, merek:'', nama_toko:'', platform:'Shopee', komisi_persen:0,
        komisi_rp:0, link_produk:'', keterangan:'' };
    if (id) {
        const r = await api({ action: 'get_product', id });
        if (!r.ok) return toast(r.msg, 'err');
        d = r.data;
    }
    const katOpts  = KATEGORIS.map(k => `<option ${d.kategori===k?'selected':''}>${k}</option>`).join('');
    const demOpts  = DEMANDS.map(v => `<option ${d.demand===v?'selected':''}>${v}</option>`).join('');
    const platOpts = PLAT_OPTS.map(v => `<option ${d.platform===v?'selected':''}>${v}</option>`).join('');

    document.getElementById('genericModalTitle').textContent = id ? `Edit — ${d.kode}` : 'Tambah Produk Baru';
    document.getElementById('genericModalBody').innerHTML = `
    <div class="row g-3">
      <div class="col-4"><label class="fl-dark">Kode *</label>
        <input class="fc-dark form-control" id="pr-kode" value="${esc(d.kode)}" placeholder="PRODXXX"></div>
      <div class="col-8"><label class="fl-dark">Nama Barang *</label>
        <input class="fc-dark form-control" id="pr-nama" value="${esc(d.nama_barang)}"></div>
      <div class="col-6"><label class="fl-dark">Kategori</label>
        <select class="fc-dark form-select" id="pr-kat">${katOpts}</select></div>
      <div class="col-6"><label class="fl-dark">Demand</label>
        <select class="fc-dark form-select" id="pr-demand">${demOpts}</select></div>
      <div class="col-6"><label class="fl-dark">Harga (Rp)</label>
        <input type="number" class="fc-dark form-control" id="pr-harga" value="${d.harga||0}" min="0"></div>
      <div class="col-6"><label class="fl-dark">Platform</label>
        <select class="fc-dark form-select" id="pr-plat">${platOpts}</select></div>
      <div class="col-6"><label class="fl-dark">Merek</label>
        <input class="fc-dark form-control" id="pr-merek" value="${esc(d.merek||'')}"></div>
      <div class="col-6"><label class="fl-dark">Nama Toko</label>
        <input class="fc-dark form-control" id="pr-toko" value="${esc(d.nama_toko||'')}"></div>
      <div class="col-4"><label class="fl-dark">Komisi (%)</label>
        <input type="number" class="fc-dark form-control" id="pr-kpct" value="${d.komisi_persen||0}" min="0" step="0.1"></div>
      <div class="col-4"><label class="fl-dark">Komisi (Rp)</label>
        <input type="number" class="fc-dark form-control" id="pr-krp" value="${d.komisi_rp||0}" min="0"></div>
      <div class="col-4"><label class="fl-dark">Link Produk</label>
        <input class="fc-dark form-control" id="pr-link" value="${esc(d.link_produk||'')}" placeholder="https://..."></div>
      <div class="col-12"><label class="fl-dark">Keterangan</label>
        <textarea class="fc-dark form-control" id="pr-ket" rows="2">${esc(d.keterangan||'')}</textarea></div>
    </div>
    <div class="d-flex gap-2 mt-3">
      <button class="btn btn-accent flex-fill py-2 fw-semibold" onclick="saveProduct(${id})">
        <i class="fa-solid fa-floppy-disk"></i> Simpan Produk
      </button>
      <button class="btn btn-dark" data-bs-dismiss="modal">Batal</button>
    </div>`;

    // Perlebar modal sedikit
    document.querySelector('#genericModal .modal-dialog').style.maxWidth = '640px';
    bootstrap.Modal.getOrCreateInstance(document.getElementById('genericModal')).show();
}

async function saveProduct(id) {
    const kode = document.getElementById('pr-kode')?.value.trim().toUpperCase();
    const nama = document.getElementById('pr-nama')?.value.trim();
    if (!kode || !nama) {
        await Swal.fire({ title:'Validasi', text:'Kode dan nama barang wajib diisi!', icon:'warning',
            confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
        return;
    }
    const r = await api({
        action:        'save_product', id,
        kode,          nama_barang:  nama,
        kategori:      document.getElementById('pr-kat')?.value    || '',
        demand:        document.getElementById('pr-demand')?.value || 'Reguler',
        harga:         document.getElementById('pr-harga')?.value  || 0,
        platform:      document.getElementById('pr-plat')?.value   || 'Shopee',
        merek:         document.getElementById('pr-merek')?.value  || '',
        nama_toko:     document.getElementById('pr-toko')?.value   || '',
        komisi_persen: document.getElementById('pr-kpct')?.value   || 0,
        komisi_rp:     document.getElementById('pr-krp')?.value    || 0,
        link_produk:   document.getElementById('pr-link')?.value   || '',
        keterangan:    document.getElementById('pr-ket')?.value    || '',
    }, 'POST');

    if (r.ok) {
        bootstrap.Modal.getInstance(document.getElementById('genericModal'))?.hide();
        toast(r.msg);
        loadProducts();
    } else {
        await Swal.fire({ title:'Gagal', text:r.msg, icon:'error',
            confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
    }
}

async function delProduct(id) {
    const ok = await confirmDelete('Hapus Produk?',
        'Produk akan dihapus. Konten yang terhubung tidak ikut terhapus, hanya relasinya dilepas.');
    if (!ok) return;
    const r = await api({ action: 'delete_product', id }, 'POST');
    if (r.ok) { toast(r.msg); loadProducts(); }
    else await Swal.fire({ title:'Gagal', text:r.msg, icon:'error',
        confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
}

// ════════════════════════════════════════════════════════════
// AFFILIATE DASHBOARD
// ════════════════════════════════════════════════════════════

/**
 * Load dan render dashboard performa affiliate
 */
async function loadAffDashboard() {
    const r = await api({ action: 'affiliate_stats' });
    if (!r.ok) return toast(r.msg, 'err');
    const pr = r.produk, ko = r.konten;

    /* ── KPI Cards ── */
    const kpiHtml = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px;margin-bottom:20px">
      ${[
        {l:'Total Produk',  v:pr.total_produk,        ic:'fa-box-open',       c:'var(--text-primary)'},
        {l:'Best Seller',   v:pr.best_seller,          ic:'fa-fire',           c:'#4ade80'},
        {l:'High Demand',   v:pr.high_demand,          ic:'fa-arrow-trend-up', c:'#60a5fa'},
        {l:'Komisi Extra',  v:pr.komisi_extra,         ic:'fa-tags',           c:'#c084fc'},
        {l:'Konten Dibuat', v:ko.total_konten,         ic:'fa-video',          c:'#fbbf24'},
        {l:'Published',     v:ko.published,            ic:'fa-circle-check',   c:'#22c55e'},
        {l:'Total Views',   v:fmtNum(ko.total_views),  ic:'fa-eye',            c:'var(--accent)'},
        {l:'Total Likes',   v:fmtNum(ko.total_likes),  ic:'fa-heart',          c:'#f87171'},
      ].map(s => `
        <div class="stat-card">
          <div class="stat-label"><i class="fa-solid ${s.ic}" style="color:${s.c}"></i>${s.l}</div>
          <div style="font-size:20px;font-weight:700;color:${s.c}">${s.v}</div>
        </div>`).join('')}
    </div>`;

    /* ── Top 10 Produk by Views ── */
    const topRows = r.top_views.map((p, i) => `
    <tr>
      <td style="text-align:center;color:var(--text-muted)">${i+1}</td>
      <td style="font-family:monospace;font-size:11px;color:#64748b">${esc(p.kode)}</td>
      <td>
        <div style="font-size:12px;font-weight:500;color:var(--text-primary);max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"
          title="${esc(p.nama_barang)}">${esc(p.nama_barang)}</div>
        <div style="font-size:10px;color:var(--text-muted)">${esc(p.kategori)}</div>
      </td>
      <td>${demandBadge(p.demand)}</td>
      <td style="text-align:center;color:#a78bfa;font-weight:600">${p.konten_count}</td>
      <td style="color:var(--accent);font-weight:600">${fmtNum(p.total_views)}</td>
      <td style="color:#f87171">${fmtNum(p.total_likes)}</td>
      <td style="color:#4ade80;font-size:12px">${p.komisi_persen>0?p.komisi_persen+'%':fmtRp(p.komisi_rp)}</td>
    </tr>`).join('');

    /* ── Semua produk tabel (kompak) ── */
    const allRows = r.all_prods.map(p => {
        const vidBadge = p.konten_count > 0
            ? `<span style="color:#a78bfa;font-size:11px"><i class="fa-solid fa-video"></i> ${p.konten_count}</span>`
            : `<span style="color:#334155;font-size:10px">-</span>`;
        return `
        <tr onclick="openProductDetail(${p.id})" style="cursor:pointer">
          <td style="font-family:monospace;font-size:11px;color:#64748b">${esc(p.kode)}</td>
          <td><div style="font-size:12px;color:var(--text-primary);max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.nama_barang)}</div></td>
          <td>${demandBadge(p.demand)}</td>
          <td style="text-align:center">${vidBadge}</td>
          <td style="color:var(--accent);font-size:12px">${fmtNum(p.total_views)}</td>
          <td style="color:#4ade80;font-size:12px">${p.komisi_persen>0?p.komisi_persen+'%':fmtRp(p.komisi_rp)}</td>
        </tr>`;
    }).join('');

    /* ── Kategori bars ── */
    const maxKat = Math.max(...r.kategori.map(k => Number(k.produk)), 1);
    const katBars = r.kategori.map(k => `
    <div class="mb-2">
      <div class="d-flex justify-content-between mb-1">
        <span style="font-size:12px;color:var(--text-secondary)">${esc(k.kategori)}</span>
        <div style="font-size:11px;color:var(--text-muted)">
          ${k.produk} produk
          ${k.konten>0?`<span style="color:var(--accent);margin-left:6px">· ${fmtNum(k.views)} views</span>`:''}
        </div>
      </div>
      <div class="bar-track"><div class="bar-fill" style="width:${(k.produk/maxKat)*100}%;background:var(--accent)"></div></div>
    </div>`).join('');

    /* ── Platform bars ── */
    const maxPlat = Math.max(...r.platform.map(p=>Number(p.konten)), 1);
    const platBars = r.platform.map(p => `
    <div class="d-flex align-items-center gap-2 mb-2">
      <i class="fa-brands ${p.icon}" style="color:${p.color};width:20px;text-align:center"></i>
      <div style="flex:1">
        <div class="bar-track"><div class="bar-fill" style="width:${(p.konten/maxPlat)*100}%;background:${p.color}"></div></div>
      </div>
      <span style="font-size:11px;color:var(--text-muted);min-width:110px">${p.konten} konten · ${fmtNum(p.views)} views</span>
    </div>`).join('') || '<div style="color:var(--text-muted);font-size:12px">Belum ada konten affiliate</div>';

    /* ── Belum ada konten (prioritas Best Seller) ── */
    const belumRows = r.belum_konten.map(p => `
    <div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--border)">
      <div style="flex:1;min-width:0">
        <div style="font-size:12px;font-weight:500;color:var(--text-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.nama_barang)}</div>
        <div style="font-size:11px;color:var(--text-muted)">${esc(p.kode)} · ${platIcon(p.platform)}</div>
      </div>
      ${demandBadge(p.demand)}
      ${IS_EDITOR ? `<button class="btn-create" style="font-size:11px;padding:4px 10px;white-space:nowrap"
        onclick="createPostFromProduct(0)">
        <i class="fa-solid fa-plus"></i>
      </button>` : ''}
    </div>`).join('');

    const viewArea = document.getElementById('view-area');
    if (!viewArea) return;
    viewArea.innerHTML = `
    ${kpiHtml}

    <div class="row g-3">
      <!-- Top 10 Views -->
      <div class="col-lg-7">
        <div class="ana-card">
          <div style="font-size:13px;font-weight:600;color:var(--text-secondary);margin-bottom:14px">
            <i class="fa-solid fa-trophy" style="color:#fbbf24"></i> Top 10 Produk — Views Terbanyak
          </div>
          ${r.top_views.length ? `
          <div style="overflow-x:auto">
            <table class="table-dark-custom" style="min-width:550px">
              <thead><tr>
                <th style="width:30px">#</th><th style="width:65px">Kode</th><th>Produk</th>
                <th>Demand</th><th style="text-align:center">Video</th>
                <th>Views</th><th>Likes</th><th>Komisi</th>
              </tr></thead>
              <tbody>${topRows}</tbody>
            </table>
          </div>` : `<div style="text-align:center;padding:20px;color:var(--text-muted);font-size:13px">
            Belum ada produk dengan konten. <a href="#" onclick="switchView('products')" style="color:#60a5fa">Buat konten pertama →</a>
          </div>`}
        </div>
      </div>

      <!-- Right column -->
      <div class="col-lg-5">
        <!-- Kategori bars -->
        <div class="ana-card mb-3">
          <div style="font-size:13px;font-weight:600;color:var(--text-secondary);margin-bottom:14px">
            <i class="fa-solid fa-layer-group"></i> Distribusi Kategori
          </div>
          ${katBars}
        </div>
        <!-- Platform bars -->
        <div class="ana-card">
          <div style="font-size:13px;font-weight:600;color:var(--text-secondary);margin-bottom:14px">
            <i class="fa-solid fa-share-nodes"></i> Views per Platform
          </div>
          ${platBars}
        </div>
      </div>

      <!-- Semua produk tabel kompak -->
      <div class="col-lg-6">
        <div class="ana-card">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <div style="font-size:13px;font-weight:600;color:var(--text-secondary)">
              <i class="fa-solid fa-box-open"></i> Semua Produk (klik untuk detail)
            </div>
            <button class="btn-create" style="font-size:11px;padding:5px 12px" onclick="switchView('products')">
              <i class="fa-solid fa-arrow-right"></i> Lihat Semua
            </button>
          </div>
          <div style="overflow-x:auto;max-height:340px;overflow-y:auto">
            <table class="table-dark-custom" style="min-width:400px">
              <thead><tr>
                <th style="width:70px">Kode</th><th>Nama</th><th>Demand</th>
                <th style="text-align:center">Video</th><th>Views</th><th>Komisi</th>
              </tr></thead>
              <tbody>${allRows || '<tr><td colspan="6" style="text-align:center;padding:20px;color:var(--text-muted)">Belum ada data</td></tr>'}</tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Belum ada konten -->
      <div class="col-lg-6">
        <div class="ana-card">
          <div class="d-flex justify-content-between align-items-center mb-3">
            <div style="font-size:13px;font-weight:600;color:var(--text-secondary)">
              <i class="fa-solid fa-circle-exclamation" style="color:#fbbf24"></i>
              Produk Belum Ada Konten (${pr.belum_video})
            </div>
            <button class="btn-create" style="font-size:11px;padding:5px 12px"
              onclick="switchView('products');PF.demand='Best Seller';loadProducts()">
              <i class="fa-solid fa-filter"></i> Best Seller
            </button>
          </div>
          <div style="max-height:340px;overflow-y:auto">
            ${belumRows || '<div style="text-align:center;padding:20px;color:var(--text-muted);font-size:13px">Semua produk sudah ada kontennya! 🎉</div>'}
          </div>
        </div>
      </div>
    </div>`;
}
