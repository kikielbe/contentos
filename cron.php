<?php
/**
 * cron.php — ContentOS v3
 * Jalankan via cron job setiap hari jam 08:00 untuk notifikasi reminder H-1
 *
 * Cara setup cron (Linux):
 *   crontab -e
 *   0 8 * * * php /path/to/contentos3/cron.php >> /var/log/contentos_cron.log 2>&1
 *
 * Atau via URL (dengan Basic Auth):
 *   https://yourdomain.com/contentos3/cron.php?key=SECRET_KEY
 */

// Security: jalankan hanya via CLI atau dengan key yang benar
$isCliRun  = (php_sapi_name() === 'cli');
$cronKey   = 'contentos_cron_2024'; // Ganti dengan key unik
$requestKey = $_GET['key'] ?? '';

if (!$isCliRun && $requestKey !== $cronKey) {
    http_response_code(403);
    die(json_encode(['ok'=>false,'msg'=>'Unauthorized']));
}

require_once __DIR__ . '/includes/config.php';
require_once __DIR__ . '/includes/telegram.php';

// Set timezone dari settings
$settings = getSettings();
date_default_timezone_set($settings['timezone'] ?? 'Asia/Jakarta');

echo "[".date('Y-m-d H:i:s')."] ContentOS Cron started\n";

// Kirim reminder H-1
$result = sendReminderNotifications();
echo "[".date('Y-m-d H:i:s')."] Reminder: {$result['msg']}\n";

echo "[".date('Y-m-d H:i:s')."] Cron completed\n";
