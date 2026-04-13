/**
 * assets/js/settings.js
 * ContentOS v3 — Settings & Analytics Views
 */

'use strict';

let tmpAccent = document.documentElement.style.getPropertyValue('--accent') || '#7c3aed';

/* ══════════════════════════════════════════
   ANALYTICS
══════════════════════════════════════════ */

/**
 * Load dan render halaman analitik
 */
async function loadAnalytics() {
  const r = await api({ action: 'stats' });
  if (!r.ok) return toast(r.msg, 'err');
  const total = Number(r.stats.total) || 1;

  // Platform bars
  const platRows = (r.platforms || []).map(p => `
    <div class="mb-3">
      <div class="d-flex justify-content-between align-items-center mb-1">
        <span style="font-size:13px;color:var(--text-primary)">
          <i class="fa-brands ${p.icon}" style="color:${p.color}"></i> ${esc(p.name)}
        </span>
        <div class="d-flex gap-3">
          <span style="font-size:12px;color:var(--text-muted)">${p.cnt} konten</span>
          <span style="font-size:12px;color:var(--accent)"><i class="fa-solid fa-eye fa-xs"></i> ${fmtNum(p.views)}</span>
        </div>
      </div>
      <div class="bar-track"><div class="bar-fill" style="width:${(p.cnt/total)*100}%;background:${p.color}"></div></div>
    </div>`).join('') || '<div style="color:var(--text-muted);font-size:13px">Belum ada data</div>';

  // Status bars
  const statRows = STATUSES.map(s => {
    const cnt = Number(r.stats[s.toLowerCase()]) || 0;
    const sc  = SC[s];
    return `
    <div class="d-flex align-items-center justify-content-between mb-3">
      <div class="d-flex align-items-center gap-2">
        <span class="sdot" style="background:${sc.dot}"></span>
        <span style="font-size:13px;color:var(--text-secondary)">${s}</span>
      </div>
      <div class="d-flex align-items-center gap-2">
        <div class="bar-track" style="width:90px"><div class="bar-fill" style="width:${(cnt/total)*100}%;background:${sc.dot}"></div></div>
        <span style="font-size:13px;color:${sc.text};min-width:24px;text-align:right;font-weight:600">${cnt}</span>
      </div>
    </div>`;
  }).join('');

  // Daily chart
  const daily      = r.daily || [];
  const maxViews   = Math.max(...daily.map(d => Number(d.views)||0), 1);
  const maxPosts   = Math.max(...daily.map(d => Number(d.total_posts)||0), 1);
  const chartH     = 90;

  const viewBars = daily.map(d => {
    const h     = Math.max(2, Math.round((Number(d.views)/maxViews)*chartH));
    const label = (d.post_date||'').slice(5);
    return `<div class="chart-bar-wrap" title="${d.post_date}: ${fmtNum(d.views)} views">
      <div class="chart-bar" style="height:${h}px;background:var(--accent)"></div>
      <div class="chart-label">${label}</div>
    </div>`;
  }).join('');

  const postBars = daily.map(d => {
    const h     = Math.max(2, Math.round((Number(d.total_posts)/maxPosts)*chartH));
    const label = (d.post_date||'').slice(5);
    return `<div class="chart-bar-wrap" title="${d.post_date}: ${d.total_posts} posting">
      <div class="chart-bar" style="height:${h}px;background:#3b82f6"></div>
      <div class="chart-label">${label}</div>
    </div>`;
  }).join('');

  // Upcoming
  const upcoming = (r.upcoming||[]).map(p => `
    <div class="col-md-4 mb-2">
      <div style="background:var(--bg-row);border:1px solid var(--border);border-radius:8px;padding:12px;cursor:pointer"
        onclick="openView(${p.id})">
        <div class="d-flex align-items-center gap-2 mb-1">
          <i class="fa-brands ${p.platform_icon}" style="color:${p.platform_color}"></i>
          <span style="font-size:11px;color:var(--text-muted)">${esc(p.platform_name)}</span>
        </div>
        <div style="font-size:13px;font-weight:600;color:var(--text-primary);margin-bottom:3px">${esc(p.title)}</div>
        <div style="font-size:11px;color:var(--text-muted)">${p.post_date||''} · ${p.post_time?p.post_time.slice(0,5):''}</div>
      </div>
    </div>`).join('');

  const viewArea = document.getElementById('view-area');
  if (!viewArea) return;
  viewArea.innerHTML = `
  <div class="row g-3" id="analytics-grid">
    <!-- Views chart -->
    <div class="col-12">
      <div class="ana-card">
        <div class="d-flex justify-content-between align-items-center mb-3">
          <div style="font-size:13px;font-weight:600;color:var(--text-secondary)">
            <i class="fa-solid fa-chart-column"></i> Views per Hari (30 Hari Terakhir)
          </div>
          <span style="font-size:11px;color:var(--text-dim)">Max: ${fmtNum(maxViews)}</span>
        </div>
        ${daily.length
          ? `<div style="display:flex;align-items:flex-end;gap:3px;height:${chartH+20}px;overflow-x:auto">${viewBars}</div>`
          : '<div style="color:var(--text-muted);font-size:13px;text-align:center;padding:20px">Belum ada data harian</div>'}
      </div>
    </div>
    <!-- Post chart -->
    <div class="col-12">
      <div class="ana-card">
        <div style="font-size:13px;font-weight:600;color:var(--text-secondary);margin-bottom:12px">
          <i class="fa-solid fa-calendar-check"></i> Posting per Hari (30 Hari Terakhir)
        </div>
        ${daily.length
          ? `<div style="display:flex;align-items:flex-end;gap:3px;height:${chartH+20}px;overflow-x:auto">${postBars}</div>`
          : '<div style="color:var(--text-muted);font-size:13px;text-align:center;padding:20px">Belum ada data</div>'}
      </div>
    </div>
    <!-- Platform & Status -->
    <div class="col-md-6">
      <div class="ana-card">
        <div style="font-size:13px;font-weight:600;color:var(--text-secondary);margin-bottom:16px">
          <i class="fa-solid fa-grid-2"></i> Performa per Platform
        </div>${platRows}
      </div>
    </div>
    <div class="col-md-6">
      <div class="ana-card">
        <div style="font-size:13px;font-weight:600;color:var(--text-secondary);margin-bottom:16px">
          <i class="fa-solid fa-chart-pie"></i> Distribusi Status
        </div>${statRows}
      </div>
    </div>
    <!-- Upcoming -->
    <div class="col-12">
      <div class="ana-card">
        <div class="d-flex justify-content-between align-items-center mb-3">
          <div style="font-size:13px;font-weight:600;color:var(--text-secondary)">
            <i class="fa-solid fa-calendar-days"></i> Jadwal Berikutnya
          </div>
          <button onclick="exportExcel()" class="btn-export">
            <i class="fa-solid fa-file-excel"></i> Export Excel
          </button>
        </div>
        <div class="row">${upcoming || '<div class="col"><p style="color:var(--text-muted);font-size:13px">Tidak ada jadwal</p></div>'}</div>
      </div>
    </div>
  </div>`;
}

/* ══════════════════════════════════════════
   SETTINGS
══════════════════════════════════════════ */

/**
 * Render halaman pengaturan
 */
async function renderSettings() {
  const [rp, rs] = await Promise.all([
    api({ action: 'list_platforms' }),
    api({ action: 'get_settings' }),
  ]);
  const plats = rp.ok ? rp.data : [];
  const s     = rs.ok ? rs.data : {};

  const platOpts = plats.map(p => `<option value="${p.id}" ${s.def_platform==p.id?'selected':''}>${p.name}</option>`).join('');
  const statOpts = ['Draft','Scheduled'].map(x => `<option ${s.def_status===x?'selected':''}>${x}</option>`).join('');
  const tzOpts   = ['Asia/Jakarta','Asia/Makassar','Asia/Jayapura','Asia/Singapore']
    .map(t => `<option ${s.timezone===t?'selected':''}>${t}</option>`).join('');
  const swatches = ACCENTS.map(c => `
    <div class="swatch ${s.accent_color===c?'selected':''}" style="background:${c}"
      onclick="pickAccent('${c}',this)"></div>`).join('');

  const canEdit = IS_ADMIN;
  const dis = canEdit ? '' : 'disabled';

  const viewArea = document.getElementById('view-area');
  if (!viewArea) return;
  viewArea.innerHTML = `
  <div style="max-width:580px">

    <!-- BRAND -->
    <div class="settings-section">
      <div class="settings-sec-title">
        <i class="fa-solid fa-building" style="color:var(--accent)"></i> Profil Brand
      </div>
      <div class="mb-3"><label class="fl-dark">Nama Brand / Aplikasi</label>
        <input class="fc-dark form-control" id="s-brand" value="${esc(s.brand_name||'')}" ${dis}></div>
      <div class="mb-3"><label class="fl-dark">Nomor WhatsApp <small style="color:var(--text-dim)">(tanpa +, misal: 628xxx)</small></label>
        <input class="fc-dark form-control" id="s-wa" value="${esc(s.wa_number||'')}" ${dis}></div>
      <div><label class="fl-dark">Zona Waktu</label>
        <select class="fc-dark form-select" id="s-tz" ${dis}>${tzOpts}</select></div>
    </div>

    <!-- DEFAULT -->
    <div class="settings-section">
      <div class="settings-sec-title">
        <i class="fa-solid fa-sliders" style="color:var(--accent)"></i> Default Konten Baru
      </div>
      <div class="row g-3">
        <div class="col-6"><label class="fl-dark">Platform Default</label>
          <select class="fc-dark form-select" id="s-plat" ${dis}>${platOpts}</select></div>
        <div class="col-6"><label class="fl-dark">Status Default</label>
          <select class="fc-dark form-select" id="s-stat" ${dis}>${statOpts}</select></div>
      </div>
    </div>

    <!-- SMTP EMAIL -->
    <div class="settings-section">
      <div class="settings-sec-title">
        <i class="fa-solid fa-envelope" style="color:var(--accent)"></i> Konfigurasi Email (SMTP)
        <small style="color:var(--text-dim);font-weight:400">untuk reset password</small>
      </div>
      <div class="info-box mb-3" style="font-size:12px">
        <i class="fa-solid fa-circle-info"></i>
        Install PHPMailer via <code>composer require phpmailer/phpmailer</code> untuk SMTP production.
        Tanpa PHPMailer, fallback ke fungsi <code>mail()</code> PHP bawaan.
      </div>
      <div class="row g-3">
        <div class="col-8"><label class="fl-dark">SMTP Host</label>
          <input class="fc-dark form-control" id="s-smtp-host" value="${esc(s.smtp_host||'')}" placeholder="smtp.gmail.com" ${dis}></div>
        <div class="col-4"><label class="fl-dark">Port</label>
          <input type="number" class="fc-dark form-control" id="s-smtp-port" value="${s.smtp_port||587}" ${dis}></div>
        <div class="col-6"><label class="fl-dark">Username / Email</label>
          <input class="fc-dark form-control" id="s-smtp-user" value="${esc(s.smtp_user||'')}" ${dis}></div>
        <div class="col-6"><label class="fl-dark">Password SMTP</label>
          <input type="password" class="fc-dark form-control" id="s-smtp-pass" placeholder="••••••••" ${dis}></div>
        <div class="col-6"><label class="fl-dark">From Email</label>
          <input class="fc-dark form-control" id="s-smtp-from" value="${esc(s.smtp_from_email||'')}" ${dis}></div>
        <div class="col-6"><label class="fl-dark">From Name</label>
          <input class="fc-dark form-control" id="s-smtp-fname" value="${esc(s.smtp_from_name||s.brand_name||'ContentOS')}" ${dis}></div>
        <div class="col-4"><label class="fl-dark">Enkripsi</label>
          <select class="fc-dark form-select" id="s-smtp-sec" ${dis}>
            <option ${(s.smtp_secure||'tls')==='tls'?'selected':''}>tls</option>
            <option ${s.smtp_secure==='ssl'?'selected':''}>ssl</option>
          </select></div>
      </div>
      ${canEdit ? `
      <button class="btn btn-dark btn-sm mt-3" onclick="testSmtp()">
        <i class="fa-solid fa-paper-plane"></i> Test Kirim Email
      </button>` : ''}
    </div>

    <!-- TELEGRAM -->
    <div class="settings-section">
      <div class="settings-sec-title">
        <i class="fa-brands fa-telegram" style="color:#0088cc"></i> Notifikasi Telegram
      </div>
      <div class="info-box info-blue mb-3" style="font-size:12px">
        <i class="fa-brands fa-telegram"></i>
        <strong>Cara Setup:</strong> Buka @BotFather → /newbot → dapat token.
        Invite bot ke grup → kirim pesan → ambil Chat ID dari:
        <code>api.telegram.org/bot{TOKEN}/getUpdates</code>
      </div>
      <div class="mb-3"><label class="fl-dark">Bot Token</label>
        <input class="fc-dark form-control" id="s-tg-token" value="${esc(s.telegram_bot_token||'')}"
          placeholder="1234567890:ABCDEFxxx..." ${dis}></div>
      <div class="mb-3"><label class="fl-dark">Chat ID (Grup/Channel Default)</label>
        <input class="fc-dark form-control" id="s-tg-chat" value="${esc(s.telegram_chat_id||'')}"
          placeholder="-1001234567890" ${dis}></div>
      <div class="mb-3">
        <label class="fl-dark">Aktifkan Notifikasi</label>
        <div class="d-flex flex-wrap gap-3">
          <label style="display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer;color:var(--text-secondary)">
            <input type="checkbox" id="s-tg-create"   ${s.tg_notify_create  ?'checked':''} ${dis}> Saat konten dibuat
          </label>
          <label style="display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer;color:var(--text-secondary)">
            <input type="checkbox" id="s-tg-schedule" ${s.tg_notify_schedule?'checked':''} ${dis}> Saat konten dijadwalkan
          </label>
          <label style="display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer;color:var(--text-secondary)">
            <input type="checkbox" id="s-tg-remind"   ${s.tg_notify_reminder?'checked':''} ${dis}> Reminder H-1 sebelum posting
          </label>
        </div>
      </div>
      ${canEdit ? `
      <button class="btn btn-dark btn-sm" onclick="testTelegram()">
        <i class="fa-brands fa-telegram"></i> Test Kirim Telegram
      </button>` : ''}
    </div>

    <!-- THEME -->
    <div class="settings-section">
      <div class="settings-sec-title">
        <i class="fa-solid fa-palette" style="color:var(--accent)"></i> Tema Warna
      </div>
      <label class="fl-dark mb-2">Pilih Warna Aksen</label>
      <div class="d-flex gap-2 flex-wrap" id="swatch-row">${swatches}</div>
    </div>

    ${canEdit ? `
    <!-- DANGER -->
    <div class="settings-section">
      <div class="settings-sec-title">
        <i class="fa-solid fa-triangle-exclamation" style="color:#ef4444"></i> Zona Berbahaya
      </div>
      <p style="font-size:12px;color:var(--text-muted)">Hapus semua data konten secara permanen. Export terlebih dahulu.</p>
      <button class="btn btn-sm" style="background:#450a0a;border:1px solid #7f1d1d;color:#f87171;font-size:12px"
        onclick="clearAllPosts()">
        <i class="fa-solid fa-trash-can"></i> Hapus Semua Data Konten
      </button>
    </div>
    <button class="btn btn-accent w-100 py-3 fw-bold" style="border-radius:10px;font-size:14px" onclick="saveSettings()">
      <i class="fa-solid fa-floppy-disk"></i> Simpan Semua Pengaturan
    </button>` : `
    <div class="info-box" style="text-align:center">
      <i class="fa-solid fa-lock"></i> Hanya Admin yang dapat mengubah pengaturan
    </div>`}
  </div>`;
}

function pickAccent(c, el) {
  tmpAccent = c;
  applyAccent(c);
  document.querySelectorAll('#swatch-row .swatch').forEach(s => s.classList.remove('selected'));
  el.classList.add('selected');
}

/** Simpan settings ke database */
async function saveSettings() {
  const r = await api({
    action:            'save_settings',
    brand_name:        document.getElementById('s-brand')?.value        || '',
    wa_number:         document.getElementById('s-wa')?.value           || '',
    timezone:          document.getElementById('s-tz')?.value           || 'Asia/Jakarta',
    def_platform:      document.getElementById('s-plat')?.value         || 1,
    def_status:        document.getElementById('s-stat')?.value         || 'Draft',
    accent_color:      tmpAccent,
    smtp_host:         document.getElementById('s-smtp-host')?.value    || '',
    smtp_port:         document.getElementById('s-smtp-port')?.value    || 587,
    smtp_user:         document.getElementById('s-smtp-user')?.value    || '',
    smtp_pass:         document.getElementById('s-smtp-pass')?.value    || '',
    smtp_from_email:   document.getElementById('s-smtp-from')?.value    || '',
    smtp_from_name:    document.getElementById('s-smtp-fname')?.value   || '',
    smtp_secure:       document.getElementById('s-smtp-sec')?.value     || 'tls',
    telegram_bot_token:document.getElementById('s-tg-token')?.value     || '',
    telegram_chat_id:  document.getElementById('s-tg-chat')?.value      || '',
    tg_notify_create:  document.getElementById('s-tg-create')?.checked  ? 1 : 0,
    tg_notify_schedule:document.getElementById('s-tg-schedule')?.checked? 1 : 0,
    tg_notify_reminder:document.getElementById('s-tg-remind')?.checked  ? 1 : 0,
  }, 'POST');

  if (r.ok) {
    await swalAlert('Tersimpan!', 'Pengaturan berhasil disimpan.', 'success');
  } else {
    await Swal.fire({ title:'Gagal', text:r.msg, icon:'error',
      confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
  }
}

/** Test kirim email via SMTP */
async function testSmtp() {
  const r = await api({ action: 'test_smtp' }, 'POST');
  if (r.ok) await swalAlert('Email Terkirim!', r.msg, 'success');
  else await Swal.fire({ title:'Test Email Gagal', text:r.msg, icon:'error',
    confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
}

/** Test kirim notifikasi Telegram */
async function testTelegram() {
  const token  = document.getElementById('s-tg-token')?.value.trim();
  const chatId = document.getElementById('s-tg-chat')?.value.trim();
  if (!token || !chatId) {
    return await Swal.fire({ title:'Perlu Token & Chat ID', text:'Isi Bot Token dan Chat ID terlebih dahulu.', icon:'warning',
      confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
  }
  const r = await api({ action:'test_telegram', token, chat_id:chatId }, 'POST');
  if (r.ok) await swalAlert('Telegram Terkirim!', r.msg, 'success');
  else await Swal.fire({ title:'Test Telegram Gagal', html:`<div style="font-size:13px;color:#94a3b8">${r.msg}</div>`, icon:'error',
    confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
}

/** Hapus semua data konten */
async function clearAllPosts() {
  const result = await Swal.fire({
    title: 'Hapus Semua Konten?',
    html:  '<div style="font-size:13px;color:#94a3b8">Semua data konten akan dihapus permanen. Proses ini tidak bisa dibatalkan.<br><br>Pastikan sudah export data terlebih dahulu!</div>',
    icon:  'warning',
    showCancelButton:  true,
    confirmButtonText: '<i class="fa-solid fa-trash-can"></i> Ya, Hapus Semua!',
    cancelButtonText:  'Batal',
    confirmButtonColor: '#ef4444',
    cancelButtonColor:  '#475569',
    background: '#0d0d18', color: '#e2e8f0',
    input:       'text',
    inputPlaceholder: 'Ketik "HAPUS" untuk konfirmasi',
    preConfirm: (val) => {
      if (val !== 'HAPUS') {
        Swal.showValidationMessage('Ketik HAPUS untuk konfirmasi');
        return false;
      }
    }
  });
  if (!result.isConfirmed) return;
  const r = await api({ action: 'clear_all_posts' }, 'POST');
  if (r.ok) { toast(r.msg, 'ok'); loadStats(); }
  else toast(r.msg, 'err');
}
