/**
 * assets/js/users.js
 * ContentOS v3 — User Master & Profile Management
 */

'use strict';

/* ── LOAD USERS ─────────────────────────────────────────── */
async function loadUsers() {
  const r = await api({ action: 'list_users' });
  if (!r.ok) return toast(r.msg, 'err');

  const rows = r.data.map(u => `
    <tr>
      <td style="font-size:24px;text-align:center">${u.avatar}</td>
      <td>
        <strong style="color:var(--text-primary)">${esc(u.name)}</strong>
        <div style="font-size:11px;color:var(--text-muted)">${esc(u.email)}</div>
        ${u.telegram_id ? `<div style="font-size:10px;color:#60a5fa"><i class="fa-brands fa-telegram fa-xs"></i> TG: ${esc(u.telegram_id)}</div>` : ''}
      </td>
      <td><span class="role-badge role-${u.role}">${u.role}</span></td>
      <td>
        <span class="status-badge" style="${u.is_active?'background:#14532d;color:#4ade80':'background:#1e293b;color:#94a3b8'}">
          ${u.is_active ? '<i class="fa-solid fa-circle-check fa-xs"></i> Aktif' : '<i class="fa-solid fa-circle-xmark fa-xs"></i> Nonaktif'}
        </span>
      </td>
      <td style="font-size:12px;color:var(--text-muted)">${u.last_login || '-'}</td>
      <td>
        <button class="act-btn act-btn-edit" onclick="editUser(${u.id})">
          <i class="fa-solid fa-pencil"></i> Edit
        </button>
        ${u.id != ME.id ? `
        <button class="act-btn act-btn-del" onclick="delUser(${u.id})">
          <i class="fa-solid fa-trash"></i>
        </button>` : `<span style="font-size:11px;color:var(--text-dim);padding:5px">Kamu</span>`}
      </td>
    </tr>`).join('');

  const viewArea = document.getElementById('view-area');
  if (!viewArea) return;
  viewArea.innerHTML = `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h6 style="color:var(--text-secondary);margin:0">Kelola Akun Pengguna</h6>
      <button onclick="editUser(0)" class="btn btn-create">
        <i class="fa-solid fa-plus"></i> Tambah User
      </button>
    </div>
    <div class="table-wrap mb-3">
      <table class="table-dark-custom">
        <thead>
          <tr>
            <th style="width:50px;text-align:center">Avatar</th>
            <th>Nama / Email</th>
            <th style="width:90px">Role</th>
            <th style="width:100px">Status</th>
            <th>Login Terakhir</th>
            <th style="width:130px">Aksi</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <div class="info-box" style="font-size:12px">
      <i class="fa-solid fa-circle-info"></i>
      <strong>Role:</strong>
      <span class="role-badge role-admin ms-1">admin</span> Akses penuh —
      <span class="role-badge role-editor ms-1">editor</span> Buat & edit konten —
      <span class="role-badge role-viewer ms-1">viewer</span> Hanya lihat
    </div>`;
}

/* ── EDIT USER MODAL ────────────────────────────────────── */
async function editUser(id) {
  let data = { name:'',email:'',role:'editor',avatar:'👤',is_active:1,bio:'',phone:'',telegram_id:'' };
  if (id) {
    const r = await api({ action: 'get_user', id });
    if (!r.ok) return toast(r.msg, 'err');
    data = r.data;
  }

  const roleOpts = ['admin','editor','viewer'].map(r =>
    `<option value="${r}" ${data.role===r?'selected':''}>${r}</option>`).join('');
  const avatarBtns = AVATARS.map(a =>
    `<div class="avatar-opt ${data.avatar===a?'selected':''}" onclick="pickAvatar('${a}',this)">${a}</div>`).join('');

  document.getElementById('genericModalTitle').textContent = id ? 'Edit User' : 'Tambah User';
  document.getElementById('genericModalBody').innerHTML = `
    <div class="mb-3">
      <label class="fl-dark">Pilih Avatar</label>
      <div class="avatar-picker" id="avatar-wrap">${avatarBtns}</div>
      <input type="hidden" id="u-avatar" value="${esc(data.avatar)}">
    </div>
    <div class="row g-3 mb-3">
      <div class="col-12">
        <label class="fl-dark">Nama Lengkap *</label>
        <input class="fc-dark form-control" id="u-name" value="${esc(data.name)}">
      </div>
      <div class="col-12">
        <label class="fl-dark">Email *</label>
        <input type="email" class="fc-dark form-control" id="u-email" value="${esc(data.email)}">
      </div>
      <div class="col-12">
        <label class="fl-dark">Password ${id ? '<small style="color:var(--text-dim)">(kosongkan untuk tidak mengubah)</small>' : '*'}</label>
        <input type="password" class="fc-dark form-control" id="u-password"
          placeholder="${id ? 'Kosongkan jika tidak diubah' : 'Min. 6 karakter'}">
      </div>
      <div class="col-6">
        <label class="fl-dark">Role</label>
        <select class="fc-dark form-select" id="u-role">${roleOpts}</select>
      </div>
      <div class="col-6">
        <label class="fl-dark">Status</label>
        <select class="fc-dark form-select" id="u-active">
          <option value="1" ${data.is_active?'selected':''}>Aktif</option>
          <option value="0" ${!data.is_active?'selected':''}>Nonaktif</option>
        </select>
      </div>
      <div class="col-6">
        <label class="fl-dark">Nomor HP</label>
        <input class="fc-dark form-control" id="u-phone" value="${esc(data.phone||'')}" placeholder="08xx">
      </div>
      <div class="col-6">
        <label class="fl-dark"><i class="fa-brands fa-telegram"></i> Telegram ID</label>
        <input class="fc-dark form-control" id="u-telegram" value="${esc(data.telegram_id||'')}" placeholder="1234567890">
      </div>
      <div class="col-12">
        <label class="fl-dark">Bio</label>
        <textarea class="fc-dark form-control" id="u-bio" rows="2">${esc(data.bio||'')}</textarea>
      </div>
    </div>
    <div class="d-flex gap-2">
      <button class="btn btn-accent flex-fill" onclick="saveUser(${id})">
        <i class="fa-solid fa-floppy-disk"></i> Simpan User
      </button>
      <button class="btn btn-dark" data-bs-dismiss="modal">Batal</button>
    </div>`;

  bootstrap.Modal.getOrCreateInstance(document.getElementById('genericModal')).show();
}

/** Pilih avatar di modal user */
function pickAvatar(a, el) {
  document.getElementById('u-avatar').value = a;
  document.querySelectorAll('#avatar-wrap .avatar-opt').forEach(b => b.classList.remove('selected'));
  el.classList.add('selected');
}

/* ── SAVE USER ──────────────────────────────────────────── */
async function saveUser(id) {
  const name = document.getElementById('u-name')?.value.trim();
  const email = document.getElementById('u-email')?.value.trim();
  if (!name || !email) {
    await Swal.fire({ title:'Validasi', text:'Nama dan email wajib diisi!', icon:'warning',
      confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
    return;
  }
  const r = await api({
    action:      'save_user',
    id,
    name,
    email,
    password:    document.getElementById('u-password')?.value    || '',
    role:        document.getElementById('u-role')?.value        || 'editor',
    avatar:      document.getElementById('u-avatar')?.value      || '👤',
    is_active:   document.getElementById('u-active')?.value      || 1,
    phone:       document.getElementById('u-phone')?.value       || '',
    telegram_id: document.getElementById('u-telegram')?.value    || '',
    bio:         document.getElementById('u-bio')?.value         || '',
  }, 'POST');

  if (r.ok) {
    bootstrap.Modal.getInstance(document.getElementById('genericModal'))?.hide();
    toast(r.msg);
    loadUsers();
  } else {
    await Swal.fire({ title:'Gagal', text:r.msg, icon:'error',
      confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
  }
}

/* ── DELETE USER ────────────────────────────────────────── */
async function delUser(id) {
  const ok = await confirmDelete('Hapus User?', 'Akun dan semua konten yang dibuat user ini akan dihapus permanen.');
  if (!ok) return;
  const r = await api({ action: 'delete_user', id }, 'POST');
  if (r.ok) { toast(r.msg); loadUsers(); }
  else {
    await Swal.fire({ title:'Gagal', text:r.msg, icon:'error',
      confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
  }
}

/* ── PROFILE PAGE ───────────────────────────────────────── */
async function renderProfile() {
  const r = await api({ action: 'get_profile' });
  if (!r.ok) return toast(r.msg, 'err');
  const u = r.data;

  const avatarBtns = AVATARS.map(a =>
    `<div class="avatar-opt ${u.avatar===a?'selected':''}" onclick="pickProfileAvatar('${a}',this)">${a}</div>`).join('');

  const viewArea = document.getElementById('view-area');
  if (!viewArea) return;
  viewArea.innerHTML = `
  <div class="row g-4">
    <!-- Profil Card -->
    <div class="col-lg-4">
      <div class="settings-section" style="text-align:center">
        <div class="avatar-big mx-auto mb-3" id="profile-avatar-display" style="margin:0 auto 16px">
          ${u.avatar}
        </div>
        <div style="font-size:16px;font-weight:700;color:var(--text-primary)">${esc(u.name)}</div>
        <div style="font-size:13px;color:var(--text-muted)">${esc(u.email)}</div>
        <div class="mt-2"><span class="role-badge role-${u.role}">${u.role}</span></div>
        ${u.bio ? `<div style="font-size:12px;color:var(--text-secondary);margin-top:10px;line-height:1.5">${esc(u.bio)}</div>` : ''}
        <div style="font-size:11px;color:var(--text-dim);margin-top:10px">
          Bergabung: ${u.created_at?.split(' ')[0] || '-'}
        </div>
        <div style="font-size:11px;color:var(--text-dim)">
          Login terakhir: ${u.last_login || '-'}
        </div>
      </div>
    </div>

    <!-- Edit Form -->
    <div class="col-lg-8">
      <div class="settings-section">
        <div class="settings-sec-title">
          <i class="fa-solid fa-user-pen" style="color:var(--accent)"></i> Edit Profil
        </div>

        <!-- Avatar picker -->
        <div class="mb-3">
          <label class="fl-dark">Avatar</label>
          <div class="avatar-picker" id="profile-avatar-wrap">${avatarBtns}</div>
          <input type="hidden" id="profile-avatar" value="${esc(u.avatar)}">
        </div>

        <div class="row g-3 mb-3">
          <div class="col-md-6">
            <label class="fl-dark">Nama Lengkap *</label>
            <input class="fc-dark form-control" id="profile-name" value="${esc(u.name)}">
          </div>
          <div class="col-md-6">
            <label class="fl-dark">Nomor HP</label>
            <input class="fc-dark form-control" id="profile-phone" value="${esc(u.phone||'')}" placeholder="08xx">
          </div>
          <div class="col-12">
            <label class="fl-dark">Bio / Deskripsi</label>
            <textarea class="fc-dark form-control" id="profile-bio" rows="2">${esc(u.bio||'')}</textarea>
          </div>
          <div class="col-12">
            <label class="fl-dark">
              <i class="fa-brands fa-telegram"></i> Telegram User ID
              <small style="color:var(--text-dim)">(untuk notifikasi personal)</small>
            </label>
            <input class="fc-dark form-control" id="profile-telegram" value="${esc(u.telegram_id||'')}" placeholder="Contoh: 1234567890">
            <div style="font-size:11px;color:var(--text-muted);margin-top:4px">
              Cara dapat ID: buka @userinfobot di Telegram dan kirim /start
            </div>
          </div>
        </div>

        <button class="btn btn-accent w-100 py-2 mb-3" onclick="saveProfile()">
          <i class="fa-solid fa-floppy-disk"></i> Simpan Profil
        </button>
      </div>

      <!-- Ganti Password -->
      <div class="settings-section">
        <div class="settings-sec-title">
          <i class="fa-solid fa-lock" style="color:var(--accent)"></i> Ganti Password
        </div>
        <div class="row g-3">
          <div class="col-12">
            <label class="fl-dark">Password Lama *</label>
            <input type="password" class="fc-dark form-control" id="profile-oldpw" placeholder="••••••••">
          </div>
          <div class="col-md-6">
            <label class="fl-dark">Password Baru *</label>
            <input type="password" class="fc-dark form-control" id="profile-newpw" placeholder="Min. 6 karakter">
          </div>
          <div class="col-md-6">
            <label class="fl-dark">Konfirmasi Password *</label>
            <input type="password" class="fc-dark form-control" id="profile-confirmpw" placeholder="Ulangi password baru">
          </div>
        </div>
        <button class="btn btn-dark w-100 py-2 mt-3" onclick="changePassword()">
          <i class="fa-solid fa-key"></i> Ganti Password
        </button>
      </div>
    </div>
  </div>`;
}

function pickProfileAvatar(a, el) {
  document.getElementById('profile-avatar').value = a;
  document.getElementById('profile-avatar-display').textContent = a;
  document.querySelectorAll('#profile-avatar-wrap .avatar-opt').forEach(b => b.classList.remove('selected'));
  el.classList.add('selected');
}

/** Simpan perubahan profil */
async function saveProfile() {
  const r = await api({
    action:      'save_profile',
    name:        document.getElementById('profile-name')?.value.trim()    || '',
    phone:       document.getElementById('profile-phone')?.value.trim()   || '',
    bio:         document.getElementById('profile-bio')?.value.trim()     || '',
    telegram_id: document.getElementById('profile-telegram')?.value.trim()|| '',
    avatar:      document.getElementById('profile-avatar')?.value         || '👤',
  }, 'POST');

  if (r.ok) {
    toast(r.msg);
    // Update nama di sidebar
    const nameEl = document.getElementById('sidebar-user-name');
    if (nameEl) nameEl.textContent = document.getElementById('profile-name').value;
    renderProfile();
  } else {
    await Swal.fire({ title:'Gagal', text:r.msg, icon:'error',
      confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
  }
}

/** Ganti password profil sendiri */
async function changePassword() {
  const oldpw    = document.getElementById('profile-oldpw')?.value;
  const newpw    = document.getElementById('profile-newpw')?.value;
  const confirmpw = document.getElementById('profile-confirmpw')?.value;

  if (!oldpw || !newpw || !confirmpw) {
    return await Swal.fire({ title:'Validasi', text:'Semua field password wajib diisi!', icon:'warning',
      confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
  }
  if (newpw !== confirmpw) {
    return await Swal.fire({ title:'Tidak Cocok', text:'Konfirmasi password baru tidak cocok!', icon:'warning',
      confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
  }
  if (newpw.length < 6) {
    return await Swal.fire({ title:'Terlalu Pendek', text:'Password minimal 6 karakter!', icon:'warning',
      confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
  }

  const r = await api({ action:'change_password', old_password:oldpw, new_password:newpw }, 'POST');
  if (r.ok) {
    await swalAlert('Password Diubah!', 'Password berhasil diperbarui.', 'success');
    document.getElementById('profile-oldpw').value     = '';
    document.getElementById('profile-newpw').value     = '';
    document.getElementById('profile-confirmpw').value = '';
  } else {
    await Swal.fire({ title:'Gagal', text:r.msg, icon:'error',
      confirmButtonColor:'#7c3aed', background:'#0d0d18', color:'#e2e8f0' });
  }
}
