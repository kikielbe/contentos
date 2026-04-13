<?php
/**
 * includes/telegram.php
 * Helper untuk kirim notifikasi via Telegram Bot API.
 *
 * Cara setup Telegram Bot:
 *   1. Buka Telegram → cari @BotFather → /newbot
 *   2. Ikuti instruksi → dapat BOT_TOKEN
 *   3. Invite bot ke grup/channel kamu
 *   4. Kirim pesan ke grup → ambil CHAT_ID dari:
 *      https://api.telegram.org/bot{TOKEN}/getUpdates
 *   5. Isi BOT_TOKEN & CHAT_ID di Pengaturan → Telegram
 */

/**
 * Kirim pesan ke Telegram via Bot API
 *
 * @param string $message   Teks pesan (mendukung Markdown)
 * @param string|null $chatId  Override chat_id (default dari settings)
 * @return array ['ok'=>bool, 'msg'=>string]
 */
function sendTelegram(string $message, ?string $chatId = null): array {
    $settings = getSettings();
    $token    = $settings['telegram_bot_token'] ?? '';
    $targetId = $chatId ?: ($settings['telegram_chat_id'] ?? '');

    // Validasi konfigurasi
    if (empty($token)) return ['ok'=>false,'msg'=>'Telegram Bot Token belum dikonfigurasi di Pengaturan'];
    if (empty($targetId)) return ['ok'=>false,'msg'=>'Telegram Chat ID belum dikonfigurasi di Pengaturan'];

    $url  = "https://api.telegram.org/bot{$token}/sendMessage";
    $data = [
        'chat_id'                  => $targetId,
        'text'                     => $message,
        'parse_mode'               => 'HTML',
        'disable_web_page_preview' => true,
    ];

    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => http_build_query($data),
        CURLOPT_TIMEOUT        => 10,
        CURLOPT_SSL_VERIFYPEER => true,
    ]);
    $response = curl_exec($ch);
    $curlErr  = curl_error($ch);
    curl_close($ch);

    if ($curlErr) return ['ok'=>false,'msg'=>'cURL error: '.$curlErr];

    $result = json_decode($response, true);
    if ($result['ok'] ?? false) {
        return ['ok'=>true,'msg'=>'Notifikasi Telegram berhasil dikirim'];
    }
    $errDesc = $result['description'] ?? 'Unknown error';
    return ['ok'=>false,'msg'=>'Telegram API error: '.$errDesc];
}

/**
 * Test koneksi Telegram Bot
 */
function testTelegramBot(string $token, string $chatId): array {
    if (empty($token) || empty($chatId)) {
        return ['ok'=>false,'msg'=>'Bot Token dan Chat ID wajib diisi'];
    }
    // Verifikasi token dulu
    $ch = curl_init("https://api.telegram.org/bot{$token}/getMe");
    curl_setopt_array($ch,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_TIMEOUT=>10,CURLOPT_SSL_VERIFYPEER=>true]);
    $res = json_decode(curl_exec($ch),true); curl_close($ch);
    if (!($res['ok']??false)) return ['ok'=>false,'msg'=>'Token tidak valid: '.($res['description']??'error')];
    $botName = $res['result']['username'] ?? 'Unknown';

    // Kirim test message
    $testMsg = "🤖 <b>Test Koneksi ContentOS</b>\n\n✅ Bot @{$botName} berhasil terhubung!\nWaktu: ".date('d/m/Y H:i:s');
    return sendTelegramDirect($token, $chatId, $testMsg);
}

/**
 * Kirim Telegram tanpa bergantung settings (untuk test)
 */
function sendTelegramDirect(string $token, string $chatId, string $message): array {
    $ch = curl_init("https://api.telegram.org/bot{$token}/sendMessage");
    curl_setopt_array($ch,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_POST=>true,CURLOPT_TIMEOUT=>10,
        CURLOPT_POSTFIELDS=>http_build_query(['chat_id'=>$chatId,'text'=>$message,'parse_mode'=>'HTML'])]);
    $res = json_decode(curl_exec($ch),true); curl_close($ch);
    if ($res['ok']??false) return ['ok'=>true,'msg'=>'✅ Pesan test berhasil terkirim ke Telegram!'];
    return ['ok'=>false,'msg'=>'❌ Telegram error: '.($res['description']??'error')];
}

/**
 * Kirim notifikasi saat konten baru dibuat
 */
function notifyTelegramCreate(array $post, array $platform): void {
    $settings = getSettings();
    if (!($settings['tg_notify_create']??0) || empty($settings['telegram_bot_token'])) return;

    $statusEmoji = ['Draft'=>'📝','Scheduled'=>'📅','Published'=>'✅','Failed'=>'❌'];
    $emoji = $statusEmoji[$post['status']] ?? '📄';

    $msg = "🆕 <b>Konten Baru Dibuat</b>\n\n"
         . "{$emoji} <b>{$post['title']}</b>\n"
         . "📱 Platform: {$platform['icon_emoji']} {$platform['name']}\n"
         . "📊 Status: {$post['status']}\n"
         . ($post['post_date'] ? "📅 Jadwal: {$post['post_date']} {$post['post_time']}\n" : "")
         . "\n<i>Dibuat via ContentOS</i>";

    $result = sendTelegram($msg);
    logTelegramNotif($post['id']??null, 'create', $msg, $result['ok']);
}

/**
 * Kirim notifikasi reminder H-1 sebelum jadwal posting
 * Dipanggil dari cron job
 */
function sendReminderNotifications(): array {
    $settings = getSettings();
    if (!($settings['tg_notify_reminder']??0) || empty($settings['telegram_bot_token'])) {
        return ['ok'=>false,'msg'=>'Telegram tidak dikonfigurasi atau reminder nonaktif'];
    }

    $db   = getDB();
    $tomorrow = date('Y-m-d', strtotime('+1 day'));

    // Ambil post yang jadwalnya besok dan belum dinotifikasi
    $stmt = $db->prepare("SELECT p.*, pl.name AS platform_name
        FROM posts p JOIN platforms pl ON pl.id=p.platform_id
        WHERE p.post_date=? AND p.status='Scheduled' AND p.tg_notified=0");
    $stmt->execute([$tomorrow]);
    $posts = $stmt->fetchAll();

    $sent = 0;
    foreach ($posts as $post) {
        $msg = "⏰ <b>Reminder Posting Besok!</b>\n\n"
             . "📌 <b>{$post['title']}</b>\n"
             . "📱 Platform: {$post['platform_name']}\n"
             . "🕐 Waktu: {$post['post_date']} pukul ".substr($post['post_time'],0,5)."\n"
             . "\n✏️ Pastikan konten sudah siap untuk dipublish!";

        $result = sendTelegram($msg);
        if ($result['ok']) {
            $db->prepare("UPDATE posts SET tg_notified=1 WHERE id=?")->execute([$post['id']]);
            logTelegramNotif($post['id'], 'reminder', $msg, true);
            $sent++;
        }
    }
    return ['ok'=>true,'msg'=>"$sent reminder berhasil dikirim",'count'=>$sent];
}

/**
 * Catat notifikasi Telegram ke database
 */
function logTelegramNotif(?int $postId, string $type, string $msg, bool $success): void {
    try {
        $db = getDB();
        $db->prepare("INSERT INTO tg_notifications (post_id,type,message,status) VALUES (?,?,?,?)")
           ->execute([$postId, $type, $msg, $success?'sent':'failed']);
    } catch (Exception $e) { /* Silent fail */ }
}
