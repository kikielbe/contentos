<?php
/**
 * includes/mailer.php
 * Wrapper PHPMailer untuk kirim email reset password dan notifikasi.
 *
 * Cara install PHPMailer:
 *   composer require phpmailer/phpmailer
 * ATAU download manual: https://github.com/PHPMailer/PHPMailer/releases
 * Taruh folder PHPMailer di: vendor/phpmailer/phpmailer/src/
 */

/**
 * Kirim email menggunakan PHPMailer via SMTP.
 * Fallback ke mail() jika PHPMailer tidak tersedia.
 *
 * @param string $to      Alamat email tujuan
 * @param string $name    Nama penerima
 * @param string $subject Subjek email
 * @param string $html    Isi email (HTML)
 * @return array ['ok'=>bool, 'msg'=>string]
 */
function sendMail(string $to, string $name, string $subject, string $html): array {
    $settings = getSettings();

    // Cek apakah PHPMailer tersedia
    $phpmailerPath = __DIR__ . '/../vendor/phpmailer/phpmailer/src/PHPMailer.php';
    if (!file_exists($phpmailerPath)) {
        // Fallback ke mail() bawaan PHP
        return sendMailNative($to, $name, $subject, $html, $settings);
    }

    require_once $phpmailerPath;
    require_once __DIR__ . '/../vendor/phpmailer/phpmailer/src/SMTP.php';
    require_once __DIR__ . '/../vendor/phpmailer/phpmailer/src/Exception.php';

    try {
        $mail = new PHPMailer\PHPMailer\PHPMailer(true);

        // Konfigurasi SMTP dari tabel settings
        $mail->isSMTP();
        $mail->Host        = $settings['smtp_host']       ?: 'smtp.gmail.com';
        $mail->SMTPAuth    = true;
        $mail->Username    = $settings['smtp_user']       ?: '';
        $mail->Password    = $settings['smtp_pass']       ?: '';
        $mail->SMTPSecure  = $settings['smtp_secure']     ?: 'tls';
        $mail->Port        = (int)($settings['smtp_port'] ?: 587);
        $mail->CharSet     = 'UTF-8';

        // Pengirim & Penerima
        $fromEmail = $settings['smtp_from_email'] ?: ($settings['smtp_user'] ?: 'noreply@contentos.app');
        $fromName  = $settings['smtp_from_name']  ?: ($settings['brand_name'] ?: 'ContentOS');
        $mail->setFrom($fromEmail, $fromName);
        $mail->addAddress($to, $name);
        $mail->addReplyTo($fromEmail, $fromName);

        // Konten email
        $mail->isHTML(true);
        $mail->Subject = $subject;
        $mail->Body    = $html;
        $mail->AltBody = strip_tags(str_replace(['<br>','<br/>','</p>','</div>'], "\n", $html));

        $mail->send();
        return ['ok' => true, 'msg' => 'Email berhasil dikirim ke ' . $to];

    } catch (\Exception $e) {
        // Log error (jangan tampilkan detail ke user)
        error_log('[ContentOS Mailer Error] ' . $e->getMessage());
        return ['ok' => false, 'msg' => 'Gagal kirim email: '.$e->getMessage()];
    }
}

/**
 * Fallback kirim email dengan fungsi mail() bawaan PHP
 */
function sendMailNative(string $to, string $name, string $subject, string $html, array $settings): array {
    $fromName  = $settings['smtp_from_name']  ?? $settings['brand_name'] ?? 'ContentOS';
    $fromEmail = $settings['smtp_from_email'] ?? 'noreply@contentos.app';
    $headers   = implode("\r\n", [
        "MIME-Version: 1.0",
        "Content-Type: text/html; charset=UTF-8",
        "From: {$fromName} <{$fromEmail}>",
        "Reply-To: {$fromEmail}",
        "X-Mailer: PHP/" . phpversion(),
    ]);
    $sent = mail($to, $subject, $html, $headers);
    if ($sent) return ['ok' => true, 'msg' => 'Email dikirim (via mail())'];
    return ['ok' => false, 'msg' => 'Gagal kirim email. Pastikan konfigurasi SMTP sudah benar di Pengaturan.'];
}

/**
 * Kirim email reset password dengan template HTML
 *
 * @param string $to    Email tujuan
 * @param string $name  Nama user
 * @param string $token Reset token
 */
function sendResetEmail(string $to, string $name, string $token): array {
    $settings  = getSettings();
    $brand     = $settings['brand_name'] ?? 'ContentOS';
    $accent    = $settings['accent_color'] ?? '#7c3aed';
    $link      = APP_URL . '/login.php?reset=' . urlencode($token);
    $subject   = "Reset Password - {$brand}";

    $html = <<<HTML
<!DOCTYPE html>
<html lang="id">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0a0a0f;font-family:'Segoe UI',Arial,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a0f;padding:40px 20px">
    <tr><td align="center">
      <table width="520" cellpadding="0" cellspacing="0" style="background:#0d0d18;border:1px solid #1e1e2e;border-radius:16px;overflow:hidden">
        <!-- Header -->
        <tr><td style="background:{$accent};padding:28px 32px;text-align:center">
          <h1 style="margin:0;color:#fff;font-size:24px;font-weight:800;letter-spacing:-0.5px">{$brand}</h1>
          <p style="margin:6px 0 0;color:rgba(255,255,255,0.8);font-size:13px">Jadwal & Kelola Konten</p>
        </td></tr>
        <!-- Body -->
        <tr><td style="padding:32px">
          <h2 style="margin:0 0 16px;color:#e2e8f0;font-size:20px">Reset Password</h2>
          <p style="margin:0 0 12px;color:#94a3b8;font-size:14px;line-height:1.6">
            Halo <strong style="color:#e2e8f0">{$name}</strong>,
          </p>
          <p style="margin:0 0 24px;color:#94a3b8;font-size:14px;line-height:1.6">
            Kami menerima permintaan reset password untuk akun kamu.
            Klik tombol di bawah untuk membuat password baru:
          </p>
          <div style="text-align:center;margin:28px 0">
            <a href="{$link}" style="display:inline-block;background:{$accent};color:#fff;text-decoration:none;
              padding:14px 32px;border-radius:10px;font-size:15px;font-weight:600;letter-spacing:0.3px">
              🔑 Reset Password Sekarang
            </a>
          </div>
          <div style="background:#13131f;border:1px solid #1e1e2e;border-radius:8px;padding:14px;margin:20px 0">
            <p style="margin:0 0 6px;color:#64748b;font-size:12px">Atau salin link ini ke browser:</p>
            <p style="margin:0;color:#60a5fa;font-size:12px;word-break:break-all">{$link}</p>
          </div>
          <p style="margin:20px 0 0;color:#475569;font-size:12px;line-height:1.6">
            ⏰ Link ini berlaku selama <strong style="color:#94a3b8">1 jam</strong>.<br>
            🔒 Jika kamu tidak meminta reset password, abaikan email ini — akunmu aman.<br>
            💡 Jika ada masalah, hubungi administrator sistem.
          </p>
        </td></tr>
        <!-- Footer -->
        <tr><td style="background:#13131f;padding:16px 32px;text-align:center;border-top:1px solid #1e1e2e">
          <p style="margin:0;color:#475569;font-size:11px">
            Email ini dikirim otomatis oleh <strong style="color:#64748b">{$brand}</strong>. Jangan balas email ini.
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>
HTML;

    return sendMail($to, $name, $subject, $html);
}
