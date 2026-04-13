<?php
/**
 * login.php
 * Halaman login, lupa password, dan reset password via email (PHPMailer)
 */
require_once 'includes/config.php';
require_once 'includes/mailer.php';

// Redirect jika sudah login
if (!empty($_SESSION['user_id'])) {
    header('Location: index.php'); exit;
}

$db      = getDB();
$mode    = 'login';   // login | forgot | reset
$msg     = '';
$msgType = 'error';
$resetUser = null;

// ── Cek reset token dari URL ───────────────────────────────
$resetToken = trim($_GET['reset'] ?? '');
if ($resetToken) {
    $stmt = $db->prepare("SELECT * FROM users WHERE reset_token=? AND reset_expires > NOW() AND is_active=1");
    $stmt->execute([$resetToken]);
    $resetUser = $stmt->fetch();
    $mode = $resetUser ? 'reset' : 'login';
    if (!$resetUser) {
        $msg = 'Link reset password tidak valid atau sudah kadaluarsa. Minta link baru.';
    }
}

// Mode forgot dari URL
if (isset($_GET['mode']) && $_GET['mode'] === 'forgot' && $mode === 'login') {
    $mode = 'forgot';
}

// ── Handle POST ────────────────────────────────────────────
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $action = $_POST['action'] ?? '';

    // LOGIN
    if ($action === 'login') {
        $email = trim($_POST['email'] ?? '');
        $pass  = $_POST['password'] ?? '';
        $stmt  = $db->prepare("SELECT * FROM users WHERE email=? AND is_active=1");
        $stmt->execute([$email]);
        $user  = $stmt->fetch();

        if ($user && password_verify($pass, $user['password'])) {
            $_SESSION['user_id']     = $user['id'];
            $_SESSION['user_name']   = $user['name'];
            $_SESSION['user_role']   = $user['role'];
            $_SESSION['user_avatar'] = $user['avatar'];
            $db->prepare("UPDATE users SET last_login=NOW() WHERE id=?")->execute([$user['id']]);
            header('Location: index.php'); exit;
        }
        $msg = 'Email atau password salah. Silakan coba lagi.';
    }

    // FORGOT PASSWORD
    if ($action === 'forgot') {
        $email = trim($_POST['email'] ?? '');
        $mode  = 'forgot';

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $msg = 'Format email tidak valid.';
        } else {
            $stmt = $db->prepare("SELECT * FROM users WHERE email=? AND is_active=1");
            $stmt->execute([$email]);
            $user = $stmt->fetch();

            if ($user) {
                $token   = bin2hex(random_bytes(32));
                $expires = date('Y-m-d H:i:s', strtotime('+1 hour'));
                $db->prepare("UPDATE users SET reset_token=?, reset_expires=? WHERE id=?")
                   ->execute([$token, $expires, $user['id']]);

                $result = sendResetEmail($user['email'], $user['name'], $token);

                if ($result['ok']) {
                    $msg     = '✅ Link reset password berhasil dikirim! Cek inbox email kamu (atau folder spam).';
                    $msgType = 'success';
                } else {
                    // Token sudah dibuat, tapi email gagal — tampilkan link manual
                    $settings = getSettings();
                    $link     = APP_URL . '/login.php?reset=' . $token;
                    $msg      = '⚠️ Email gagal dikirim. Konfigurasi SMTP belum lengkap. '
                              . 'Untuk admin: <a href="' . e($link) . '" class="text-info">klik link reset ini</a>';
                    $msgType = 'warning';
                }
            } else {
                // Selalu tampilkan sukses (keamanan — jangan bocorkan apakah email ada atau tidak)
                $msg     = '✅ Jika email terdaftar, link reset password telah dikirim ke inbox kamu.';
                $msgType = 'success';
            }
        }
    }

    // RESET PASSWORD
    if ($action === 'reset_pw') {
        $token    = $_POST['token']            ?? '';
        $newPass  = $_POST['new_password']     ?? '';
        $confirm  = $_POST['confirm_password'] ?? '';
        $mode     = 'reset';

        $stmt = $db->prepare("SELECT * FROM users WHERE reset_token=? AND reset_expires > NOW()");
        $stmt->execute([$token]);
        $resetUser = $stmt->fetch();

        if (!$resetUser) {
            $msg = 'Token tidak valid atau kadaluarsa. Silakan minta link reset baru.';
            $mode = 'login';
        } elseif (strlen($newPass) < 6) {
            $msg = 'Password baru minimal 6 karakter.';
        } elseif ($newPass !== $confirm) {
            $msg = 'Konfirmasi password tidak cocok.';
        } else {
            $hashed = password_hash($newPass, PASSWORD_DEFAULT);
            $db->prepare("UPDATE users SET password=?, reset_token=NULL, reset_expires=NULL, updated_at=NOW() WHERE id=?")
               ->execute([$hashed, $resetUser['id']]);
            $msg     = '✅ Password berhasil diubah! Silakan login dengan password baru.';
            $msgType = 'success';
            $mode    = 'login';
            $resetUser = null;
        }
    }
}

$settings = getSettings();
$brand    = e($settings['brand_name'] ?? 'ContentOS');
$accent   = e($settings['accent_color'] ?? '#7c3aed');
?>
<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Login — <?= $brand ?></title>
<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
<link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css" rel="stylesheet">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Syne:wght@700;800&display=swap" rel="stylesheet">
<style>
:root { --accent: <?= $accent ?>; }
*, *::before, *::after { box-sizing: border-box; }
body { background: #0a0a0f; color: #e2e8f0; font-family: 'DM Sans', sans-serif; min-height: 100vh;
  display: flex; align-items: center; justify-content: center; padding: 20px; }
.login-card { background: #0d0d18; border: 1px solid #1e1e2e; border-radius: 16px; padding: 36px;
  width: 100%; max-width: 420px; box-shadow: 0 24px 80px rgba(0,0,0,.6); }
.brand-name { font-family: 'Syne', sans-serif; font-size: 26px; font-weight: 800; color: #fff;
  text-align: center; margin-bottom: 4px; }
.brand-name span { color: var(--accent); }
.brand-sub { text-align: center; font-size: 12px; color: #475569; margin-bottom: 28px; }
.fc { background: #13131f !important; border: 1px solid #1e1e2e !important; color: #e2e8f0 !important;
  border-radius: 8px !important; padding: 10px 14px !important; font-family: inherit !important; }
.fc:focus { border-color: var(--accent) !important; box-shadow: 0 0 0 2px rgba(124,58,237,.2) !important; outline: none !important; }
.fc::placeholder { color: #475569 !important; }
.input-group-dark { position: relative; }
.input-icon { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: #475569; pointer-events: none; z-index: 5; }
.input-group-dark .fc { padding-left: 36px !important; }
.pw-toggle { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); color: #475569; cursor: pointer; z-index: 5; background: none; border: none; }
.fl { font-size: 12px; color: #64748b; margin-bottom: 5px; display: block; }
.btn-main { background: var(--accent); border: none; color: #fff; font-weight: 600; border-radius: 8px;
  padding: 11px; font-size: 14px; font-family: inherit; cursor: pointer; width: 100%; transition: all .15s; }
.btn-main:hover { opacity: .85; transform: translateY(-1px); }
.link-soft { color: #64748b; font-size: 13px; cursor: pointer; background: none; border: none;
  padding: 0; font-family: inherit; text-decoration: none; }
.link-soft:hover { color: var(--accent); }
.alert-dark { border-radius: 8px; padding: 10px 14px; font-size: 13px; margin-bottom: 16px; }
.alert-err  { background: #450a0a; border: 1px solid #7f1d1d; color: #f87171; }
.alert-ok   { background: #14532d; border: 1px solid #166534; color: #4ade80; }
.alert-warn { background: #451a03; border: 1px solid #854d0e; color: #fbbf24; }
.divider    { border-color: #1e1e2e; margin: 18px 0; }
.demo-box   { background: #13131f; border: 1px solid #1e1e2e; border-radius: 8px; padding: 10px 14px; font-size: 11px; color: #475569; }
.step-indicator { display: flex; align-items: center; justify-content: center; gap: 8px; margin-bottom: 24px; }
.step { width: 8px; height: 8px; border-radius: 50%; background: #1e1e2e; transition: all .3s; }
.step.active { background: var(--accent); width: 20px; border-radius: 4px; }
</style>
</head>
<body>
<div class="login-card">
  <div class="brand-name"><?= explode(' ', $brand)[0] ?><span>OS</span></div>
  <div class="brand-sub">Jadwal & Kelola Konten Media Sosial</div>

  <!-- Step indicator -->
  <div class="step-indicator">
    <div class="step <?= $mode==='login'?'active':'' ?>"></div>
    <div class="step <?= $mode==='forgot'?'active':'' ?>"></div>
    <div class="step <?= $mode==='reset'?'active':'' ?>"></div>
  </div>

  <?php if ($msg): ?>
    <div class="alert-dark <?= $msgType==='success'?'alert-ok':($msgType==='warning'?'alert-warn':'alert-err') ?>">
      <?= $msg // Sudah di-escape di atas, kecuali warning yang memang ada HTML ?>
    </div>
  <?php endif; ?>

  <!-- ── LOGIN ─────────────────────── -->
  <?php if ($mode === 'login'): ?>
  <form method="POST" autocomplete="on">
    <input type="hidden" name="action" value="login">
    <div class="mb-3">
      <label class="fl">Email</label>
      <div class="input-group-dark">
        <i class="fa-solid fa-envelope input-icon"></i>
        <input type="email" name="email" class="fc w-100 form-control" placeholder="admin@contentos.com" required autocomplete="email">
      </div>
    </div>
    <div class="mb-4">
      <div class="d-flex justify-content-between align-items-center mb-1">
        <label class="fl" style="margin:0">Password</label>
        <a href="login.php?mode=forgot" class="link-soft" style="font-size:12px">Lupa password?</a>
      </div>
      <div class="input-group-dark" style="position:relative">
        <i class="fa-solid fa-lock input-icon"></i>
        <input type="password" name="password" id="pw-field" class="fc w-100 form-control"
          placeholder="••••••••" required autocomplete="current-password" style="padding-right:42px">
        <button type="button" class="pw-toggle" onclick="togglePw('pw-field','pw-eye')">
          <i class="fa-regular fa-eye" id="pw-eye"></i>
        </button>
      </div>
    </div>
    <button type="submit" class="btn-main mb-3">
      <i class="fa-solid fa-right-to-bracket"></i> Login
    </button>
  </form>
  <hr class="divider">
  <div class="demo-box">
    <strong style="color:#94a3b8">Demo Login:</strong><br>
    Admin: admin@contentos.com / <code style="color:#a78bfa">password</code><br>
    Editor: editor@contentos.com / <code style="color:#60a5fa">password</code>
  </div>
  <?php endif; ?>

  <!-- ── FORGOT PASSWORD ─────────────── -->
  <?php if ($mode === 'forgot'): ?>
  <div style="text-align:center;margin-bottom:20px">
    <i class="fa-solid fa-lock-open" style="font-size:40px;color:var(--accent)"></i>
    <h5 style="color:#e2e8f0;margin:10px 0 4px">Lupa Password?</h5>
    <p style="font-size:13px;color:#64748b">Masukkan email untuk menerima link reset</p>
  </div>
  <form method="POST">
    <input type="hidden" name="action" value="forgot">
    <div class="mb-4">
      <label class="fl">Email Akun</label>
      <div class="input-group-dark">
        <i class="fa-solid fa-envelope input-icon"></i>
        <input type="email" name="email" class="fc w-100 form-control" placeholder="email@kamu.com" required autocomplete="email">
      </div>
    </div>
    <button type="submit" class="btn-main mb-3">
      <i class="fa-solid fa-paper-plane"></i> Kirim Link Reset
    </button>
  </form>
  <div style="text-align:center">
    <a href="login.php" class="link-soft"><i class="fa-solid fa-arrow-left"></i> Kembali ke Login</a>
  </div>
  <?php endif; ?>

  <!-- ── RESET PASSWORD ─────────────── -->
  <?php if ($mode === 'reset' && $resetUser): ?>
  <div style="text-align:center;margin-bottom:20px">
    <i class="fa-solid fa-key" style="font-size:40px;color:var(--accent)"></i>
    <h5 style="color:#e2e8f0;margin:10px 0 4px">Buat Password Baru</h5>
    <p style="font-size:13px;color:#64748b">
      Untuk akun <strong style="color:#e2e8f0"><?= e($resetUser['name']) ?></strong>
    </p>
  </div>
  <form method="POST">
    <input type="hidden" name="action" value="reset_pw">
    <input type="hidden" name="token" value="<?= e($resetToken) ?>">
    <div class="mb-3">
      <label class="fl">Password Baru *</label>
      <div class="input-group-dark" style="position:relative">
        <i class="fa-solid fa-lock input-icon"></i>
        <input type="password" name="new_password" id="np-field" class="fc w-100 form-control"
          placeholder="Min. 6 karakter" required style="padding-right:42px">
        <button type="button" class="pw-toggle" onclick="togglePw('np-field','np-eye')">
          <i class="fa-regular fa-eye" id="np-eye"></i>
        </button>
      </div>
    </div>
    <div class="mb-4">
      <label class="fl">Konfirmasi Password *</label>
      <div class="input-group-dark">
        <i class="fa-solid fa-lock-open input-icon"></i>
        <input type="password" name="confirm_password" class="fc w-100 form-control" placeholder="Ulangi password baru" required>
      </div>
    </div>
    <button type="submit" class="btn-main">
      <i class="fa-solid fa-circle-check"></i> Simpan Password Baru
    </button>
  </form>
  <?php endif; ?>
</div>

<script>
function togglePw(fieldId, eyeId) {
  const f = document.getElementById(fieldId);
  const e = document.getElementById(eyeId);
  if (!f) return;
  if (f.type === 'password') { f.type='text';     if(e) e.className='fa-regular fa-eye-slash'; }
  else                       { f.type='password'; if(e) e.className='fa-regular fa-eye'; }
}
</script>
</body>
</html>
