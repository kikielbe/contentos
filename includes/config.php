<?php
/**
 * includes/config.php
 * Konfigurasi database, session, fungsi helper global, auth
 */

// ── KONFIGURASI DATABASE ───────────────────────────────────
define('DB_HOST', 'localhost');
define('DB_USER', 'root');
define('DB_PASS', '');
define('DB_NAME', 'contentos');
define('APP_URL',  'http://localhost/contentos');

session_start();

/**
 * Singleton PDO connection
 */
function getDB(): PDO {
    static $pdo = null;
    if ($pdo !== null) return $pdo;
    try {
        $dsn = "mysql:host=".DB_HOST.";dbname=".DB_NAME.";charset=utf8mb4";
        $pdo = new PDO($dsn, DB_USER, DB_PASS, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
    } catch (PDOException $e) {
        http_response_code(500);
        die(json_encode(['ok'=>false,'msg'=>'Database error: '.$e->getMessage()]));
    }
    return $pdo;
}

/**
 * Ambil settings aplikasi (cached dalam session singkat)
 */
function getSettings(): array {
    $db  = getDB();
    $row = $db->query("SELECT s.*, p.name AS def_platform_name
        FROM settings s LEFT JOIN platforms p ON p.id=s.def_platform LIMIT 1")->fetch();
    return $row ?: ['brand_name'=>'ContentOS','accent_color'=>'#7c3aed',
        'wa_number'=>'','timezone'=>'Asia/Jakarta','telegram_bot_token'=>'','telegram_chat_id'=>''];
}

// ── AUTH ───────────────────────────────────────────────────

/** Redirect ke login jika belum login */
function requireLogin(): void {
    if (empty($_SESSION['user_id'])) {
        // Jika dipanggil dari api.php (AJAX), kirim JSON bukan redirect HTML
        if (!empty($_SERVER['HTTP_X_REQUESTED_WITH']) ||
            (isset($_SERVER['HTTP_ACCEPT']) && strpos($_SERVER['HTTP_ACCEPT'],'application/json')!==false) ||
            basename($_SERVER['SCRIPT_FILENAME']??'') === 'api.php') {
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(['ok'=>false,'msg'=>'Sesi berakhir. Silakan login ulang.','redirect'=>APP_URL.'/login.php']);
            exit;
        }
        header('Location: '.APP_URL.'/login.php'); exit;
    }
}

/** Cek apakah user adalah admin */
function isAdmin(): bool {
    return ($_SESSION['user_role'] ?? '') === 'admin';
}

/** Cek apakah user adalah editor atau admin */
function isEditor(): bool {
    return in_array($_SESSION['user_role'] ?? '', ['admin','editor']);
}

/** Ambil data user yang sedang login */
function currentUser(): array {
    return [
        'id'     => (int)($_SESSION['user_id']     ?? 0),
        'name'   => $_SESSION['user_name']   ?? '',
        'role'   => $_SESSION['user_role']   ?? '',
        'avatar' => $_SESSION['user_avatar'] ?? '👤',
    ];
}

// ── HELPERS ────────────────────────────────────────────────

/** Escape HTML untuk output aman */
function e(?string $s): string {
    return htmlspecialchars($s ?? '', ENT_QUOTES, 'UTF-8');
}

/** Format angka ribuan (ID locale) */
function fmtNum($n): string {
    return number_format((int)$n, 0, ',', '.');
}

/** Validasi warna hex */
function isValidHex(string $c): bool {
    return (bool)preg_match('/^#[0-9A-Fa-f]{6}$/', $c);
}

// ── STATUS COLORS ──────────────────────────────────────────
$STATUS_COLORS = [
    'Draft'     => ['bg'=>'#1e293b','text'=>'#94a3b8','dot'=>'#475569'],
    'Scheduled' => ['bg'=>'#1e3a5f','text'=>'#60a5fa','dot'=>'#3b82f6'],
    'Published' => ['bg'=>'#14532d','text'=>'#4ade80','dot'=>'#22c55e'],
    'Failed'    => ['bg'=>'#450a0a','text'=>'#f87171','dot'=>'#ef4444'],
];
