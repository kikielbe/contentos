/**
 * assets/js/platforms.js
 * ContentOS v3 — Platform Master Management
 * Includes API key config, test connection, guide
 */

'use strict';

/* ── LOAD PLATFORMS ─────────────────────────────────────── */
async function loadPlatforms() {
  const r = await api({ action: 'list_platforms' });
  if (!r.ok) return toast(r.msg, 'err');
  App.platformsCache = r.data;

  const withKey = r.data.filter(p => p.has_api_key).length;

  const rows = r.data.map(p => {
    const apiStatus = p.has_api_key
      ? `<span class="status-badge" style="background:#14532d33;border:1px solid #14532d;color:#4ade80;cursor:pointer"
           onclick="testApiById(${p.id})" title="Klik untuk test koneksi">
           <span class="sdot" style="background:#22c55e"></span>
           <i class="fa-solid fa-key fa-xs"></i> Terpasang
         </span>`
      : `<span class="status-badge" style="background:#450a0a33;border:1px solid #450a0a;color:#f87171">
           <span class="sdot" style="background:#ef4444"></span> Belum diisi
         </span>`;
    return `
    <tr>
      <td style="text-align:center;font-size:22px">
        <i class="fa-brands ${p.icon}" style="color:${p.color}"></i>
      </td>
      <td>
        <strong style="color:var(--text-primary)">${esc(p.name)}</strong>
        <div style="font-size:11px;color:var(--text-muted)">${esc(p.post_types||'')}</div>
      </td>
      <td>
        <span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${p.color};vertical-align:middle;margin-right:5px"></span>
        <code style="font-size:11px">${p.color}</code>
      </td>
      <td>${apiStatus}</td>
      <td>
        <span class="status-badge" style="${p.is_active?'background:#14532d;color:#4ade80':'background:#1e293b;color:#94a3b8'}">
          ${p.is_active ? '<i class="fa-solid fa-circle-check fa-xs"></i> Aktif' : '<i class="fa-solid fa-circle-xmark fa-xs"></i> Nonaktif'}
        </span>
      </td>
      <td style="text-align:center;color:var(--text-muted)">${p.post_count}</td>
      <td>
        <button class="act-btn act-btn-edit" onclick="editPlatform(${p.id})" title="Edit">
          <i class="fa-solid fa-pencil"></i> Edit
        </button>
        <button class="act-btn act-btn-del" onclick="delPlatform(${p.id})" title="Hapus">
          <i class="fa-solid fa-trash"></i>
        </button>
      </td>
    </tr>`;
  }).join('');

  const viewArea = document.getElementById('view-area');
  if (!viewArea) return;
  viewArea.innerHTML = `
    <div class="d-flex justify-content-between align-items-start mb-3 flex-wrap gap-2">
      <div>
        <div style="font-size:13px;font-weight:600;color:var(--text-secondary);margin-bottom:4px">
          Kelola Platform Media Sosial
        </div>
        <div style="font-size:12px;color:var(--text-muted)">
          <i class="fa-solid fa-key"></i> ${withKey}/${r.data.length} platform sudah punya API Key
          &nbsp;·&nbsp;
          <span style="color:#60a5fa;cursor:pointer" onclick="showApiGuide()">
            <i class="fa-solid fa-circle-question"></i> Cara mendapat API Key
          </span>
        </div>
      </div>
      <button onclick="editPlatform(0)" class="btn btn-create">
        <i class="fa-solid fa-plus"></i> Tambah Platform
      </button>
    </div>

    <div class="table-wrap mb-3">
      <table class="table-dark-custom">
        <thead>
          <tr>
            <th style="width:50px;text-align:center">Icon</th>
            <th>Nama & Jenis</th>
            <th style="width:120px">Warna</th>
            <th style="width:170px">API Key Sync</th>
            <th style="width:100px">Status</th>
            <th style="width:70px;text-align:center">Konten</th>
            <th style="width:130px">Aksi</th>
          </tr>
        </thead>
        <tbody>${rows || '<tr><td colspan="7" style="text-align:center;padding:30px;color:var(--text-muted)">Belum ada platform</td></tr>'}</tbody>
      </table>
    </div>

    <!-- How sync works -->
    <div style="background:var(--bg-card);border:1px solid #1e3a5f;border-radius:var(--radius-md);padding:16px">
      <div style="font-size:13px;font-weight:600;color:#60a5fa;margin-bottom:10px">
        <i class="fa-solid fa-rotate"></i> Cara Kerja Sync Views Otomatis
      </div>
      <div class="row g-2">
        ${[
          ['<i class="fa-solid fa-link" style="color:#a78bfa"></i> Isi URL Post','Di form konten → field "URL Post" → tempel URL asli post yang sudah dipublish'],
          ['<i class="fa-solid fa-key" style="color:#60a5fa"></i> Pasang API Key','Di tabel ini → klik Edit → tab API & Sync → isi API Key / Access Token'],
          ['<i class="fa-solid fa-rotate" style="color:#4ade80"></i> Klik Sync Views','Di Daftar Konten → topbar → tombol Sync Views — data terupdate otomatis'],
        ].map(([t,d]) => `
          <div class="col-md-4">
            <div style="background:var(--bg-row);border-radius:8px;padding:12px;height:100%">
              <div style="font-size:13px;font-weight:600;margin-bottom:4px">${t}</div>
              <div style="font-size:12px;color:var(--text-muted)">${d}</div>
            </div>
          </div>`).join('')}
      </div>
    </div>`;
}

/* ── EDIT PLATFORM MODAL ────────────────────────────────── */
async function editPlatform(id) {
  let data = { name:'',icon:'fa-globe',color:'#7c3aed',post_types:'Post',is_active:1,sort_order:0,
    has_api_key:false,api_key_masked:'',api_config_decoded:{} };

  if (id) {
    const r = await api({ action: 'get_platform', id });
    if (!r.ok) return toast(r.msg, 'err');
    data = r.data;
  }

  const platLower = (data.name||'').toLowerCase();
  const cfgGuides = {
    instagram: '{"user_id":"17841400000000000"}',
    tiktok:    '{"open_id":"USER_OPEN_ID"}',
    facebook:  '{"page_id":"PAGE_ID_KAMU"}',
    linkedin:  '{"organization_id":"urn:li:organization:12345"}',
  };
  const cfgExample = Object.entries(cfgGuides).find(([k]) => platLower.includes(k))?.[1] || '{}';
  const cfgVal = data.api_config_decoded && Object.keys(data.api_config_decoded).length
    ? JSON.stringify(data.api_config_decoded, null, 2) : cfgExample;

  document.getElementById('genericModalTitle').textContent = id ? `Edit — ${data.name}` : 'Tambah Platform';
  document.getElementById('genericModalBody').innerHTML = `
    <!-- TABS -->
    <div class="tabs-dark">
      <button class="tab-btn active" id="pltab-btn-info" onclick="switchPlTab('info')">
        <i class="fa-solid fa-info-circle"></i> Info Platform
      </button>
      <button class="tab-btn" id="pltab-btn-api" onclick="switchPlTab('api')">
        <i class="fa-solid fa-key"></i> API & Sync
        <span style="font-size:10px;padding:1px 7px;border-radius:10px;margin-left:4px;
          background:${data.has_api_key?'#14532d':'#450a0a'};color:${data.has_api_key?'#4ade80':'#f87171'}">
          ${data.has_api_key ? '✓ Terpasang' : 'Belum'}
        </span>
      </button>
    </div>

    <!-- TAB INFO -->
    <div id="pltab-info">
      <div class="row g-3 mb-3">
        <div class="col-8">
          <label class="fl-dark">Nama Platform *</label>
          <input class="fc-dark form-control" id="pl-name" value="${esc(data.name)}">
        </div>
        <div class="col-4">
          <label class="fl-dark">Icon FA Class</label>
          <div style="position:relative">
            <input class="fc-dark form-control" id="pl-icon" value="${esc(data.icon)}"
              placeholder="fa-instagram" oninput="previewIcon(this.value)">
          </div>
          <div style="margin-top:6px;text-align:center">
            <i id="icon-preview" class="fa-brands ${esc(data.icon)}" style="font-size:28px;color:${esc(data.color)}"></i>
          </div>
        </div>
      </div>
      <div class="row g-3 mb-3">
        <div class="col-7">
          <label class="fl-dark">Warna</label>
          <div class="d-flex gap-2 align-items-center">
            <input type="color" id="pl-color" value="${esc(data.color)}"
              style="width:40px;height:36px;border-radius:6px;border:1px solid var(--border);cursor:pointer;padding:2px"
              oninput="document.getElementById('pl-color-txt').value=this.value;previewIcon()">
            <input class="fc-dark form-control" id="pl-color-txt" value="${esc(data.color)}" style="flex:1"
              oninput="document.getElementById('pl-color').value=this.value;previewIcon()">
          </div>
        </div>
        <div class="col-5">
          <label class="fl-dark">Urutan Tampil</label>
          <input type="number" class="fc-dark form-control" id="pl-order" value="${data.sort_order}" min="0">
        </div>
      </div>
      <div class="mb-3">
        <label class="fl-dark">Jenis Posting <small style="color:var(--text-dim)">(pisah koma)</small></label>
        <input class="fc-dark form-control" id="pl-types" value="${esc(data.post_types)}" placeholder="Foto,Video,Reels,Story">
      </div>
      <div class="mb-3">
        <label class="fl-dark">Status</label>
        <select class="fc-dark form-select" id="pl-active">
          <option value="1" ${data.is_active?'selected':''}>Aktif — tampil di dropdown</option>
          <option value="0" ${!data.is_active?'selected':''}>Nonaktif — disembunyikan</option>
        </select>
      </div>
      <div class="info-box" style="font-size:11px;margin-bottom:4px">
        <i class="fa-solid fa-circle-info"></i>
        Gunakan Font Awesome Brand class, contoh: <code>fa-instagram</code>, <code>fa-tiktok</code>, <code>fa-youtube</code>.
        Lihat daftar lengkap di <a href="https://fontawesome.com/icons?f=brands" target="_blank">fontawesome.com/icons</a>
      </div>
    </div>

    <!-- TAB API -->
    <div id="pltab-api" style="display:none">
      <div class="info-box mb-3">
        <i class="fa-solid fa-shield-halved"></i>
        <strong>API Key / Access Token</strong> disimpan terenkripsi dan tidak ditampilkan ulang setelah disimpan.
        <span style="color:#60a5fa;cursor:pointer" onclick="showApiGuide()">Cara mendapat API Key →</span>
      </div>
      <div class="mb-3">
        <label class="fl-dark">
          API Key / Access Token / Bearer Token
          ${data.has_api_key ? '<span style="color:#4ade80;font-size:11px">(sudah terpasang — kosongkan untuk tidak mengubah)</span>' : ''}
        </label>
        <div style="position:relative">
          <input class="fc-dark form-control" type="password" id="pl-apikey"
            placeholder="${data.has_api_key ? data.api_key_masked+' — isi baru untuk ganti' : 'Tempel API Key di sini...'}"
            style="padding-right:44px">
          <button type="button" onclick="toggleApiVis()" title="Tampilkan/Sembunyikan"
            style="position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;color:var(--text-muted);cursor:pointer">
            <i class="fa-regular fa-eye" id="apikey-eye"></i>
          </button>
        </div>
        ${data.has_api_key ? `
        <div class="d-flex align-items-center gap-2 mt-2">
          <span style="font-size:11px;color:#4ade80"><i class="fa-solid fa-circle-check"></i> API Key terpasang</span>
          <button class="btn btn-dark btn-sm" style="font-size:11px" onclick="testApiById(${id})" id="test-api-btn">
            <i class="fa-solid fa-wifi"></i> Test Koneksi
          </button>
        </div>` : ''}
      </div>
      <div class="mb-3">
        <label class="fl-dark">
          API Config (JSON) <small style="color:var(--text-dim)">— parameter tambahan sesuai platform</small>
        </label>
        <textarea class="fc-dark form-control" id="pl-apiconfig" rows="4"
          style="font-family:monospace;font-size:12px;resize:vertical"
          placeholder='${esc(cfgExample)}'>${esc(cfgVal)}</textarea>
        <div style="font-size:11px;color:var(--text-muted);margin-top:4px">
          Contoh <strong style="color:var(--text-secondary)">${esc(data.name||'platform ini')}</strong>:
          <code>${esc(cfgExample)}</code>
        </div>
      </div>
      <div style="background:#0a1628;border:1px solid var(--border);border-radius:8px;padding:12px;font-size:11px;color:var(--text-muted)">
        <strong style="color:var(--text-secondary)">Format URL Post:</strong>
        <div style="margin-top:6px;display:flex;flex-direction:column;gap:4px">
          <div><code>Instagram:</code> https://www.instagram.com/p/SHORTCODE/</div>
          <div><code>YouTube:</code> https://www.youtube.com/watch?v=VIDEO_ID</div>
          <div><code>TikTok:</code> https://www.tiktok.com/@user/video/ID</div>
          <div><code>Twitter/X:</code> https://x.com/user/status/TWEET_ID</div>
          <div><code>Facebook:</code> https://www.facebook.com/photo/?fbid=POST_ID</div>
          <div><code>LinkedIn:</code> https://www.linkedin.com/feed/update/urn:li:share:ID/</div>
          <div><code>Shopee Video:</code> https://shopee.co.id/v/VIDEO_ID</div>
        </div>
      </div>
      <div id="api-test-result" class="mt-3" style="display:none"></div>
    </div>

    <div class="d-flex gap-2 mt-3">
      <button class="btn btn-accent flex-fill py-2" onclick="savePlatform(${id})">
        <i class="fa-solid fa-floppy-disk"></i> Simpan Platform
      </button>
      <button class="btn btn-dark" data-bs-dismiss="modal">Batal</button>
    </div>`;

  bootstrap.Modal.getOrCreateInstance(document.getElementById('genericModal')).show();
}

function switchPlTab(tab) {
  ['info','api'].forEach(t => {
    const panel = document.getElementById(`pltab-${t}`);
    const btn   = document.getElementById(`pltab-btn-${t}`);
    if (panel) panel.style.display = t === tab ? 'block' : 'none';
    if (btn)   btn.classList.toggle('active', t === tab);
  });
}

function previewIcon(iconClass) {
  const el    = document.getElementById('icon-preview');
  const ic    = iconClass || document.getElementById('pl-icon')?.value || 'fa-globe';
  const color = document.getElementById('pl-color-txt')?.value || '#7c3aed';
  if (el) { el.className = `fa-brands ${ic}`; el.style.color = color; }
}

function toggleApiVis() {
  const f = document.getElementById('pl-apikey');
  const e = document.getElementById('apikey-eye');
  if (!f) return;
  if (f.type === 'password') { f.type='text';     if (e) e.className='fa-regular fa-eye-slash'; }
  else                       { f.type='password'; if (e) e.className='fa-regular fa-eye'; }
}

/* ── TEST API CONNECTION ────────────────────────────────── */
async function testApiById(id) {
  const btn = document.getElementById('test-api-btn');
  if (btn) { btn.innerHTML='<i class="fa-solid fa-rotate spin"></i> Testing...'; btn.disabled=true; }

  const r = await api({ action: 'test_api', id }, 'POST');

  if (btn) { btn.innerHTML='<i class="fa-solid fa-wifi"></i> Test Koneksi'; btn.disabled=false; }

  const box = document.getElementById('api-test-result');
  if (box) {
    box.style.display  = 'block';
    box.className      = `info-box ${r.ok ? 'info-green' : 'info-red'}`;
    box.innerHTML      = `<i class="fa-solid ${r.ok?'fa-circle-check':'fa-circle-xmark'}"></i> ${r.msg}`;
  }

  if (!r.ok) {
    await Swal.fire({
      title: 'Test Koneksi Gagal',
      html:  `<div style="text-align:left;font-size:13px;color:#94a3b8">${r.msg}</div>`,
      icon:  'error',
      confirmButtonColor: '#7c3aed',
      background: '#0d0d18',
      color: '#e2e8f0',
    });
  }
}

/* ── SAVE PLATFORM ──────────────────────────────────────── */
async function savePlatform(id) {
  const name = document.getElementById('pl-name')?.value.trim();
  if (!name) {
    await Swal.fire({ title:'Validasi', text:'Nama platform wajib diisi!', icon:'warning',
      confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
    return;
  }
  const apiKeyInput = document.getElementById('pl-apikey')?.value.trim() || '';
  const r = await api({
    action:     'save_platform',
    id,
    name,
    icon:       document.getElementById('pl-icon')?.value       || 'fa-globe',
    color:      document.getElementById('pl-color-txt')?.value  || '#7c3aed',
    post_types: document.getElementById('pl-types')?.value      || 'Post',
    sort_order: document.getElementById('pl-order')?.value      || 0,
    is_active:  document.getElementById('pl-active')?.value     || 1,
    api_key:    apiKeyInput,
    api_config: document.getElementById('pl-apiconfig')?.value  || '{}',
  }, 'POST');

  if (r.ok) {
    bootstrap.Modal.getInstance(document.getElementById('genericModal'))?.hide();
    toast(r.msg);
    App.platformsCache = []; // Reset cache
    loadPlatforms();
  } else {
    await Swal.fire({ title:'Gagal Simpan', text:r.msg, icon:'error',
      confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
  }
}

/* ── DELETE PLATFORM ────────────────────────────────────── */
async function delPlatform(id) {
  const ok = await confirmDelete('Hapus Platform?', 'Platform akan dihapus permanen. Platform yang masih dipakai konten tidak bisa dihapus.');
  if (!ok) return;
  const r = await api({ action: 'delete_platform', id }, 'POST');
  if (r.ok) { toast(r.msg); App.platformsCache = []; loadPlatforms(); }
  else {
    await Swal.fire({ title:'Tidak Bisa Dihapus', text:r.msg, icon:'error',
      confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
  }
}

/* ── API GUIDE MODAL ────────────────────────────────────── */
function showApiGuide() {
  const guides = [
    { p:'Instagram',   icon:'fa-instagram',  color:'#e1306c',
      steps:['Buka developers.facebook.com → buat App','Tambah produk "Instagram Graph API"','Graph API Explorer → pilih permission instagram_basic, instagram_manage_insights','Generate Long-lived Token (60 hari)','api_config: {"user_id":"17841400000000000"}'],
      url:'https://www.instagram.com/p/SHORTCODE/' },
    { p:'YouTube',     icon:'fa-youtube',    color:'#ff0000',
      steps:['console.cloud.google.com → buat Project','Enable "YouTube Data API v3"','Credentials → Create API Key','Tidak perlu api_config untuk data publik'],
      url:'https://www.youtube.com/watch?v=VIDEO_ID' },
    { p:'Twitter/X',   icon:'fa-x-twitter',  color:'#1da1f2',
      steps:['developer.twitter.com → buat Project & App','Apply Elevated Access','Keys and Tokens → copy Bearer Token'],
      url:'https://x.com/username/status/TWEET_ID' },
    { p:'TikTok',      icon:'fa-tiktok',     color:'#69c9d0',
      steps:['developers.tiktok.com → buat App','Request "Video Query" access','OAuth 2.0 → access_token','api_config: {"open_id":"USER_OPEN_ID"}'],
      url:'https://www.tiktok.com/@user/video/VIDEO_ID' },
    { p:'Facebook',    icon:'fa-facebook',   color:'#1877f2',
      steps:['developers.facebook.com → buat App','Graph API Explorer → Page Access Token','Permission: pages_read_engagement, read_insights','api_config: {"page_id":"PAGE_ID"}'],
      url:'https://www.facebook.com/photo/?fbid=POST_ID' },
    { p:'LinkedIn',    icon:'fa-linkedin',   color:'#0a66c2',
      steps:['linkedin.com/developers → buat App','Request Marketing Developer Platform','OAuth 2.0 scope: r_organization_social','api_config: {"organization_id":"urn:li:organization:ID"}'],
      url:'https://www.linkedin.com/feed/update/urn:li:share:ID/' },
    { p:'Shopee Video',icon:'fa-shopify',    color:'#ee4d2d',
      steps:['Daftar Shopee Affiliate Program','open.shopee.com → buat App & dapatkan token','Gunakan Shopee Open Platform API','api_config: {"shop_id":"SHOP_ID"}'],
      url:'https://shopee.co.id/v/VIDEO_ID' },
  ];

  document.getElementById('genericModalTitle').textContent = '📖 Panduan API Key Per Platform';
  document.getElementById('genericModalBody').innerHTML = `
    <div style="max-height:500px;overflow-y:auto;padding-right:4px">
      ${guides.map(g => `
      <div style="margin-bottom:12px;border:1px solid var(--border);border-radius:8px;overflow:hidden">
        <div style="background:var(--bg-row);padding:10px 14px;display:flex;align-items:center;gap:8px">
          <i class="fa-brands ${g.icon}" style="font-size:18px;color:${g.color}"></i>
          <strong style="color:${g.color}">${g.p}</strong>
        </div>
        <div style="padding:10px 14px">
          <ol style="font-size:12px;color:var(--text-secondary);padding-left:18px;margin-bottom:8px">
            ${g.steps.map(s=>`<li style="margin-bottom:3px">${s}</li>`).join('')}
          </ol>
          <div style="font-size:11px;color:var(--text-muted);background:#0a0a0f;padding:6px 10px;border-radius:6px">
            <i class="fa-solid fa-link"></i> URL: <code>${g.url}</code>
          </div>
        </div>
      </div>`).join('')}
    </div>
    <button class="btn btn-dark w-100 mt-2" data-bs-dismiss="modal">
      <i class="fa-solid fa-xmark"></i> Tutup
    </button>`;
  bootstrap.Modal.getOrCreateInstance(document.getElementById('genericModal')).show();
}
