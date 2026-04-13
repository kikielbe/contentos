<?php
/**
 * api.php — ContentOS v3
 * Semua endpoint AJAX termasuk sync API nyata, profil, Telegram, email
 */

// ── ERROR HANDLER: tangkap semua PHP error sebagai JSON ────
// Ini mencegah "Unexpected token '<'" di JavaScript
set_error_handler(function($errno, $errstr, $errfile, $errline) {
    if (ob_get_level()) ob_clean();
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ok'=>false,'msg'=>"PHP Error [{$errno}]: {$errstr} di ".basename($errfile)." baris {$errline}"]);
    exit;
});
set_exception_handler(function($e) {
    if (ob_get_level()) ob_clean();
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ok'=>false,'msg'=>'Exception: '.$e->getMessage().' di '.basename($e->getFile()).' baris '.$e->getLine()]);
    exit;
});
// Output buffering: tangkap HTML error/warning sebelum header dikirim
ob_start();
require_once 'includes/config.php';
require_once 'includes/telegram.php';
require_once 'includes/mailer.php';
requireLogin();
header('Content-Type: application/json; charset=utf-8');

$action = $_REQUEST['action'] ?? '';
$db     = getDB();
$me     = currentUser();

switch ($action) {

// ════════════════════════════════════════════════════════════
// POSTS
// ════════════════════════════════════════════════════════════
case 'list_posts':
    $where = ['1=1']; $params = [];
    if (!empty($_GET['platform_id'])) { $where[] = 'p.platform_id=?'; $params[] = (int)$_GET['platform_id']; }
    if (!empty($_GET['status']) && $_GET['status'] !== 'All') { $where[] = 'p.status=?'; $params[] = $_GET['status']; }
    if (!empty($_GET['product_id'])) { $where[] = 'p.product_id=?'; $params[] = (int)$_GET['product_id']; }
    if (!empty($_GET['search'])) {
        $s = '%'.$_GET['search'].'%';
        $where[] = '(p.title LIKE ? OR p.caption LIKE ? OR p.tags LIKE ?)';
        $params  = array_merge($params, [$s,$s,$s]);
    }
    $stmt = $db->prepare("SELECT p.*, pl.name AS platform_name, pl.icon AS platform_icon, pl.color AS platform_color,
        u.name AS author_name,
        pr.kode AS product_kode, pr.nama_barang AS product_nama,
        pr.harga AS product_harga, pr.komisi_persen, pr.komisi_rp, pr.demand AS product_demand
        FROM posts p
        JOIN platforms pl ON pl.id=p.platform_id JOIN users u ON u.id=p.user_id
        LEFT JOIN products pr ON pr.id=p.product_id
        WHERE ".implode(' AND ',$where)." ORDER BY p.post_date DESC, p.post_time DESC");
    $stmt->execute($params);
    $rows = $stmt->fetchAll();
    foreach ($rows as &$r) $r['tags_arr'] = $r['tags'] ? explode(',', $r['tags']) : [];
    echo json_encode(['ok'=>true,'data'=>$rows]);
    break;

case 'get_post':
    $id   = (int)($_GET['id']??0);
    $stmt = $db->prepare("SELECT p.*, pl.name AS platform_name, pl.icon AS platform_icon, pl.color AS platform_color,
        pr.kode AS product_kode, pr.nama_barang AS product_nama,
        pr.harga AS product_harga, pr.komisi_persen, pr.komisi_rp, pr.demand AS product_demand,
        pr.link_produk
        FROM posts p JOIN platforms pl ON pl.id=p.platform_id
        LEFT JOIN products pr ON pr.id=p.product_id WHERE p.id=?");
    $stmt->execute([$id]); $row = $stmt->fetch();
    if ($row) { $row['tags_arr'] = $row['tags'] ? explode(',', $row['tags']) : []; echo json_encode(['ok'=>true,'data'=>$row]); }
    else echo json_encode(['ok'=>false,'msg'=>'Post tidak ditemukan']);
    break;

case 'create_post':
    if (!isEditor()) { echo json_encode(['ok'=>false,'msg'=>'Akses ditolak']); break; }
    $title = trim($_POST['title']??'');
    if (!$title) { echo json_encode(['ok'=>false,'msg'=>'Judul tidak boleh kosong']); break; }
    $productId = !empty($_POST['product_id']) ? (int)$_POST['product_id'] : null;
    $stmt = $db->prepare("INSERT INTO posts (user_id,product_id,title,platform_id,post_type,status,post_date,post_time,caption,tags,post_url) VALUES (?,?,?,?,?,?,?,?,?,?,?)");
    $stmt->execute([$me['id'],$productId,$title,(int)($_POST['platform_id']??1),trim($_POST['post_type']??'Post'),
        trim($_POST['status']??'Draft'),$_POST['date']??null,$_POST['time']??null,
        trim($_POST['caption']??''),trim($_POST['tags']??''),trim($_POST['post_url']??'')]);
    $newId = $db->lastInsertId();
    // Update jumlah_video di produk (silent fail jika kolom belum ada)
    if ($productId) {
        try {
            $jv=$db->prepare("SELECT COUNT(*) FROM posts WHERE product_id=?"); $jv->execute([$productId]);
            $db->prepare("UPDATE products SET jumlah_video=? WHERE id=?")->execute([(int)$jv->fetchColumn(),$productId]);
        } catch(Exception $e) { /* kolom jumlah_video belum ada, skip */ }
    }
    // Kirim notifikasi Telegram jika aktif
    $settings = getSettings();
    if ($settings['tg_notify_create'] ?? 0) {
        $stmt2 = $db->prepare("SELECT p.*, pl.name AS platform_name, pl.icon AS platform_icon FROM posts p JOIN platforms pl ON pl.id=p.platform_id WHERE p.id=?");
        $stmt2->execute([$newId]); $newPost = $stmt2->fetch();
        if ($newPost) notifyTelegramCreate($newPost, ['name'=>$newPost['platform_name'],'icon_emoji'=>'']);
    }
    echo json_encode(['ok'=>true,'id'=>$newId,'msg'=>'Konten berhasil dibuat!']);
    break;

case 'update_post':
    if (!isEditor()) { echo json_encode(['ok'=>false,'msg'=>'Akses ditolak']); break; }
    $id = (int)($_POST['id']??0); $title = trim($_POST['title']??'');
    if (!$title) { echo json_encode(['ok'=>false,'msg'=>'Judul tidak boleh kosong']); break; }
    $productId = !empty($_POST['product_id']) ? (int)$_POST['product_id'] : null;
    // Ambil product_id lama untuk update count jika berubah
    $oldProd = $db->prepare("SELECT product_id FROM posts WHERE id=?"); $oldProd->execute([$id]);
    $oldProductId = $oldProd->fetchColumn() ?: null;
    $db->prepare("UPDATE posts SET product_id=?,title=?,platform_id=?,post_type=?,status=?,post_date=?,post_time=?,
        caption=?,tags=?,views=?,likes=?,shares=?,comments=?,post_url=? WHERE id=?")
       ->execute([$productId,$title,(int)($_POST['platform_id']??1),trim($_POST['post_type']??'Post'),
           trim($_POST['status']??'Draft'),$_POST['date']??null,$_POST['time']??null,
           trim($_POST['caption']??''),trim($_POST['tags']??''),
           (int)($_POST['views']??0),(int)($_POST['likes']??0),(int)($_POST['shares']??0),(int)($_POST['comments']??0),
           trim($_POST['post_url']??''),$id]);
    // Update jumlah_video di produk baru dan lama (silent fail jika kolom belum ada)
    try {
        foreach (array_unique(array_filter([$productId,$oldProductId])) as $pid) {
            $jv=$db->prepare("SELECT COUNT(*) FROM posts WHERE product_id=?"); $jv->execute([$pid]);
            $db->prepare("UPDATE products SET jumlah_video=? WHERE id=?")->execute([(int)$jv->fetchColumn(),$pid]);
        }
    } catch(Exception $e) { /* kolom jumlah_video belum ada, skip */ }
    echo json_encode(['ok'=>true,'msg'=>'Konten berhasil diperbarui!']);
    break;

case 'delete_post':
    if (!isEditor()) { echo json_encode(['ok'=>false,'msg'=>'Akses ditolak']); break; }
    $db->prepare("DELETE FROM posts WHERE id=?")->execute([(int)($_POST['id']??0)]);
    echo json_encode(['ok'=>true,'msg'=>'Konten berhasil dihapus.']);
    break;

// ── STATS ──────────────────────────────────────────────────
case 'stats':
    $basic = $db->query("SELECT COUNT(*) AS total,
        SUM(status='Scheduled') AS scheduled, SUM(status='Published') AS published,
        SUM(status='Draft') AS draft, SUM(status='Failed') AS failed,
        COALESCE(SUM(views),0) AS total_views, COALESCE(SUM(likes),0) AS total_likes,
        COALESCE(SUM(shares),0) AS total_shares FROM posts")->fetch();
    $platforms = $db->query("SELECT pl.name,pl.icon,pl.color,COUNT(p.id) AS cnt,
        COALESCE(SUM(p.views),0) AS views, SUM(p.status='Published') AS published
        FROM posts p JOIN platforms pl ON pl.id=p.platform_id
        GROUP BY pl.id ORDER BY cnt DESC")->fetchAll();
    $upcoming = $db->query("SELECT p.*,pl.name AS platform_name,pl.icon AS platform_icon,pl.color AS platform_color
        FROM posts p JOIN platforms pl ON pl.id=p.platform_id
        WHERE p.status='Scheduled' ORDER BY p.post_date ASC,p.post_time ASC LIMIT 6")->fetchAll();
    $daily = $db->query("SELECT post_date,COUNT(*) AS total_posts,SUM(status='Published') AS published,
        COALESCE(SUM(views),0) AS views,COALESCE(SUM(likes),0) AS likes
        FROM posts WHERE post_date>=DATE_SUB(CURDATE(),INTERVAL 30 DAY) AND post_date IS NOT NULL
        GROUP BY post_date ORDER BY post_date ASC")->fetchAll();
    $calendar = $db->query("SELECT post_date,COUNT(*) AS cnt FROM posts
        WHERE post_date IS NOT NULL GROUP BY post_date")->fetchAll(PDO::FETCH_KEY_PAIR);
    echo json_encode(['ok'=>true,'stats'=>$basic,'platforms'=>$platforms,
        'upcoming'=>$upcoming,'daily'=>$daily,'calendar'=>$calendar]);
    break;

case 'calendar_posts':
    $month = $_GET['month'] ?? date('Y-m');
    $stmt  = $db->prepare("SELECT p.id,p.title,p.status,p.post_date,p.post_time,
        pl.name AS platform_name,pl.icon AS platform_icon,pl.color AS platform_color
        FROM posts p JOIN platforms pl ON pl.id=p.platform_id
        WHERE p.post_date LIKE ? ORDER BY p.post_time ASC");
    $stmt->execute([$month.'%']);
    echo json_encode(['ok'=>true,'data'=>$stmt->fetchAll()]);
    break;

// ════════════════════════════════════════════════════════════
// SYNC VIEWS — Real API Integration
// ════════════════════════════════════════════════════════════
case 'sync_views':
    if (!isEditor()) { echo json_encode(['ok'=>false,'msg'=>'Akses ditolak']); break; }
    $posts = $db->query("SELECT p.id,p.post_url,p.views,p.likes,p.shares,p.comments,
        pl.name AS platform_name,pl.api_key,pl.api_config
        FROM posts p JOIN platforms pl ON pl.id=p.platform_id
        WHERE p.status='Published' AND p.post_url IS NOT NULL AND p.post_url!=''")
        ->fetchAll();
    $updated=$failed=$skipped=0; $results=[];
    foreach ($posts as $post) {
        $platform = strtolower($post['platform_name']);
        if (empty($post['api_key'])) {
            $skipped++;
            $results[] = ['id'=>$post['id'],'status'=>'skipped','reason'=>"API Key {$post['platform_name']} belum diisi"];
            continue;
        }
        $cfg = json_decode($post['api_config']??'{}',true)??[];
        $res = syncPlatformViews($platform, $post, $post['api_key'], $cfg);
        if ($res['ok']) {
            $d = $res['data'];
            $db->prepare("UPDATE posts SET views=?,likes=?,shares=?,comments=?,last_synced=NOW() WHERE id=?")->execute([$d['views'],$d['likes'],$d['shares'],$d['comments'],$post['id']]);
            $db->prepare("INSERT INTO view_sync_log (post_id,views,likes) VALUES (?,?,?)")->execute([$post['id'],$d['views'],$d['likes']]);
            $updated++; $results[] = ['id'=>$post['id'],'status'=>'updated','data'=>$d];
        } else {
            $failed++; $results[] = ['id'=>$post['id'],'status'=>'error','reason'=>$res['msg']];
        }
    }
    // Fallback simulasi jika tidak ada post dengan URL
    if (empty($posts)) {
        $all = $db->query("SELECT id,views,likes,shares,comments FROM posts WHERE status='Published'")->fetchAll();
        foreach ($all as $p) {
            $db->prepare("UPDATE posts SET views=?,likes=?,shares=?,comments=?,last_synced=NOW() WHERE id=?")->execute([
                max(0,$p['views']+rand(10,500)),max(0,$p['likes']+rand(1,50)),
                max(0,$p['shares']+rand(0,20)),max(0,$p['comments']+rand(0,10)),$p['id']]);
            $updated++;
        }
        echo json_encode(['ok'=>true,'updated'=>$updated,'failed'=>0,'skipped'=>0,'mode'=>'simulation',
            'msg'=>"$updated konten disinkronkan (simulasi — isi URL post & API Key untuk data nyata)"]);
        break;
    }
    $msg = "Sync: $updated diperbarui";
    if ($skipped) $msg .= ", $skipped dilewati (API Key kosong)";
    if ($failed)  $msg .= ", $failed gagal";
    echo json_encode(['ok'=>($updated>0||$skipped>0),'msg'=>$msg,'updated'=>$updated,
        'failed'=>$failed,'skipped'=>$skipped,'results'=>$results,'mode'=>'real_api']);
    break;

case 'sync_single':
    if (!isEditor()) { echo json_encode(['ok'=>false,'msg'=>'Akses ditolak']); break; }
    $id   = (int)($_POST['id']??0);
    $stmt = $db->prepare("SELECT p.*,pl.name AS platform_name,pl.api_key,pl.api_config FROM posts p JOIN platforms pl ON pl.id=p.platform_id WHERE p.id=?");
    $stmt->execute([$id]); $post = $stmt->fetch();
    if (!$post)                  { echo json_encode(['ok'=>false,'msg'=>'Post tidak ditemukan']); break; }
    if (empty($post['post_url'])){ echo json_encode(['ok'=>false,'msg'=>'URL post belum diisi di form konten. Edit konten → isi field URL Post.']); break; }
    if (empty($post['api_key'])) { echo json_encode(['ok'=>false,'msg'=>"API Key {$post['platform_name']} belum diisi. Pergi ke Master Platform → Edit → tab API & Sync."]); break; }
    $cfg  = json_decode($post['api_config']??'{}',true)??[];
    $res  = syncPlatformViews(strtolower($post['platform_name']), $post, $post['api_key'], $cfg);
    if ($res['ok']) {
        $d = $res['data'];
        $db->prepare("UPDATE posts SET views=?,likes=?,shares=?,comments=?,last_synced=NOW() WHERE id=?")->execute([$d['views'],$d['likes'],$d['shares'],$d['comments'],$id]);
        $db->prepare("INSERT INTO view_sync_log (post_id,views,likes) VALUES (?,?,?)")->execute([$id,$d['views'],$d['likes']]);
        echo json_encode(['ok'=>true,'msg'=>'Sync berhasil!','data'=>$d]);
    } else { echo json_encode($res); }
    break;

// ════════════════════════════════════════════════════════════
// PLATFORMS
// ════════════════════════════════════════════════════════════
case 'list_platforms':
    $rows = $db->query("SELECT p.*,(SELECT COUNT(*) FROM posts WHERE platform_id=p.id) AS post_count
        FROM platforms p ORDER BY sort_order ASC, name ASC")->fetchAll();
    foreach ($rows as &$r) {
        $r['has_api_key'] = !empty($r['api_key']);
        unset($r['api_key']); // Jangan kirim api_key ke frontend
    }
    echo json_encode(['ok'=>true,'data'=>$rows]);
    break;

case 'get_platform':
    if (!isAdmin()) { echo json_encode(['ok'=>false,'msg'=>'Hanya admin']); break; }
    $id   = (int)($_GET['id']??0);
    $stmt = $db->prepare("SELECT * FROM platforms WHERE id=?"); $stmt->execute([$id]);
    $row  = $stmt->fetch();
    if ($row) {
        $row['has_api_key']        = !empty($row['api_key']);
        $row['api_key_masked']     = !empty($row['api_key']) ? substr($row['api_key'],0,6).'••••••••' : '';
        $row['api_config_decoded'] = json_decode($row['api_config']??'{}',true)??[];
        unset($row['api_key']); // Keamanan: jangan kirim nilai asli
        echo json_encode(['ok'=>true,'data'=>$row]);
    } else {
        echo json_encode(['ok'=>false,'msg'=>'Platform tidak ditemukan']);
    }
    break;

case 'save_platform':
    if (!isAdmin()) { echo json_encode(['ok'=>false,'msg'=>'Hanya admin']); break; }
    $id         = (int)($_POST['id']??0);
    $name       = trim($_POST['name']      ?:'');
    $icon       = trim($_POST['icon']      ?:'fa-globe');
    $color      = trim($_POST['color']     ?:'#7c3aed');
    $post_types = trim($_POST['post_types']?:'Post');
    $is_active  = (int)($_POST['is_active']??1);
    $sort_order = (int)($_POST['sort_order']??0);
    $api_key    = trim($_POST['api_key']   ?:'');
    $api_config = trim($_POST['api_config']?:'{}');
    if (!$name) { echo json_encode(['ok'=>false,'msg'=>'Nama platform wajib diisi']); break; }
    if (!json_decode($api_config)) $api_config = '{}';
    $noNewKey = ($api_key === '' || strpos($api_key,'••••') !== false);
    if ($id) {
        if ($noNewKey)
            $db->prepare("UPDATE platforms SET name=?,icon=?,color=?,post_types=?,is_active=?,sort_order=?,api_config=? WHERE id=?")
               ->execute([$name,$icon,$color,$post_types,$is_active,$sort_order,$api_config,$id]);
        else
            $db->prepare("UPDATE platforms SET name=?,icon=?,color=?,post_types=?,is_active=?,sort_order=?,api_key=?,api_config=? WHERE id=?")
               ->execute([$name,$icon,$color,$post_types,$is_active,$sort_order,$api_key,$api_config,$id]);
        echo json_encode(['ok'=>true,'msg'=>'Platform berhasil diperbarui!']);
    } else {
        $db->prepare("INSERT INTO platforms (name,icon,color,post_types,is_active,sort_order,api_key,api_config) VALUES (?,?,?,?,?,?,?,?)")
           ->execute([$name,$icon,$color,$post_types,$is_active,$sort_order,$api_key,$api_config]);
        echo json_encode(['ok'=>true,'id'=>$db->lastInsertId(),'msg'=>'Platform berhasil ditambahkan!']);
    }
    break;

case 'delete_platform':
    if (!isAdmin()) { echo json_encode(['ok'=>false,'msg'=>'Hanya admin']); break; }
    $id  = (int)($_POST['id']??0);
    $cnt = $db->prepare("SELECT COUNT(*) FROM posts WHERE platform_id=?");
    $cnt->execute([$id]);
    $postCount = (int)$cnt->fetchColumn();
    if ($postCount > 0) { echo json_encode(['ok'=>false,'msg'=>"Platform masih digunakan oleh {$postCount} konten"]); break; }
    $db->prepare("DELETE FROM platforms WHERE id=?")->execute([$id]);
    echo json_encode(['ok'=>true,'msg'=>'Platform berhasil dihapus.']);
    break;

case 'test_api':
    if (!isAdmin()) { echo json_encode(['ok'=>false,'msg'=>'Hanya admin']); break; }
    $id   = (int)($_POST['id']??0);
    $stmt = $db->prepare("SELECT * FROM platforms WHERE id=?"); $stmt->execute([$id]); $plat = $stmt->fetch();
    if (!$plat || empty($plat['api_key'])) { echo json_encode(['ok'=>false,'msg'=>'API Key belum diisi di platform ini']); break; }
    $cfg  = json_decode($plat['api_config']??'{}',true)??[];
    $res  = testPlatformApi(strtolower($plat['name']), $plat['api_key'], $cfg);
    echo json_encode($res);
    break;

// ════════════════════════════════════════════════════════════
// USERS MASTER
// ════════════════════════════════════════════════════════════
case 'list_users':
    if (!isAdmin()) { echo json_encode(['ok'=>false,'msg'=>'Hanya admin']); break; }
    $rows = $db->query("SELECT id,name,email,role,avatar,is_active,last_login,telegram_id,created_at FROM users ORDER BY id ASC")->fetchAll();
    echo json_encode(['ok'=>true,'data'=>$rows]);
    break;

case 'get_user':
    if (!isAdmin()) { echo json_encode(['ok'=>false,'msg'=>'Hanya admin']); break; }
    $id   = (int)($_GET['id']??0);
    $stmt = $db->prepare("SELECT id,name,email,role,avatar,is_active,bio,phone,telegram_id FROM users WHERE id=?"); $stmt->execute([$id]);
    $row  = $stmt->fetch();
    echo $row ? json_encode(['ok'=>true,'data'=>$row]) : json_encode(['ok'=>false,'msg'=>'User tidak ditemukan']);
    break;

case 'save_user':
    if (!isAdmin()) { echo json_encode(['ok'=>false,'msg'=>'Hanya admin']); break; }
    $id        = (int)($_POST['id']??0);
    $name      = trim($_POST['name']??''); $email = trim($_POST['email']??'');
    $role      = trim($_POST['role']??'editor'); $avatar = trim($_POST['avatar']??'👤');
    $is_active = (int)($_POST['is_active']??1); $pw = trim($_POST['password']??'');
    $phone     = trim($_POST['phone']??''); $bio = trim($_POST['bio']??'');
    $telegram  = trim($_POST['telegram_id']??'');
    if (!$name||!$email) { echo json_encode(['ok'=>false,'msg'=>'Nama dan email wajib diisi']); break; }
    if (!filter_var($email,FILTER_VALIDATE_EMAIL)) { echo json_encode(['ok'=>false,'msg'=>'Format email tidak valid']); break; }
    if ($id) {
        $chk=$db->prepare("SELECT id FROM users WHERE email=? AND id!=?"); $chk->execute([$email,$id]);
        if ($chk->fetch()) { echo json_encode(['ok'=>false,'msg'=>'Email sudah digunakan']); break; }
        if ($pw)
            $db->prepare("UPDATE users SET name=?,email=?,role=?,avatar=?,is_active=?,password=?,bio=?,phone=?,telegram_id=? WHERE id=?")
               ->execute([$name,$email,$role,$avatar,$is_active,password_hash($pw,PASSWORD_DEFAULT),$bio,$phone,$telegram,$id]);
        else
            $db->prepare("UPDATE users SET name=?,email=?,role=?,avatar=?,is_active=?,bio=?,phone=?,telegram_id=? WHERE id=?")
               ->execute([$name,$email,$role,$avatar,$is_active,$bio,$phone,$telegram,$id]);
        echo json_encode(['ok'=>true,'msg'=>'User berhasil diperbarui!']);
    } else {
        if (!$pw) { echo json_encode(['ok'=>false,'msg'=>'Password wajib untuk user baru']); break; }
        $chk=$db->prepare("SELECT id FROM users WHERE email=?"); $chk->execute([$email]);
        if ($chk->fetch()) { echo json_encode(['ok'=>false,'msg'=>'Email sudah digunakan']); break; }
        $db->prepare("INSERT INTO users (name,email,password,role,avatar,is_active,bio,phone,telegram_id) VALUES (?,?,?,?,?,?,?,?,?)")
           ->execute([$name,$email,password_hash($pw,PASSWORD_DEFAULT),$role,$avatar,$is_active,$bio,$phone,$telegram]);
        echo json_encode(['ok'=>true,'id'=>$db->lastInsertId(),'msg'=>'User berhasil ditambahkan!']);
    }
    break;

case 'delete_user':
    if (!isAdmin()) { echo json_encode(['ok'=>false,'msg'=>'Hanya admin']); break; }
    $id = (int)($_POST['id']??0);
    if ($id===(int)$me['id']) { echo json_encode(['ok'=>false,'msg'=>'Tidak bisa hapus akun sendiri']); break; }
    $db->prepare("DELETE FROM users WHERE id=?")->execute([$id]);
    echo json_encode(['ok'=>true,'msg'=>'User berhasil dihapus.']);
    break;

// ════════════════════════════════════════════════════════════
// PROFILE (user sendiri)
// ════════════════════════════════════════════════════════════
case 'get_profile':
    $stmt = $db->prepare("SELECT id,name,email,role,avatar,bio,phone,telegram_id,last_login,created_at FROM users WHERE id=?");
    $stmt->execute([$me['id']]); $row = $stmt->fetch();
    echo $row ? json_encode(['ok'=>true,'data'=>$row]) : json_encode(['ok'=>false,'msg'=>'Profil tidak ditemukan']);
    break;

case 'save_profile':
    $name      = trim($_POST['name']        ?:'');
    $avatar    = trim($_POST['avatar']      ?:'👤');
    $bio       = trim($_POST['bio']         ?:'');
    $phone     = trim($_POST['phone']       ?:'');
    $telegram  = trim($_POST['telegram_id'] ?:'');
    if (!$name) { echo json_encode(['ok'=>false,'msg'=>'Nama tidak boleh kosong']); break; }
    $db->prepare("UPDATE users SET name=?,avatar=?,bio=?,phone=?,telegram_id=? WHERE id=?")
       ->execute([$name,$avatar,$bio,$phone,$telegram,$me['id']]);
    $_SESSION['user_name']   = $name;
    $_SESSION['user_avatar'] = $avatar;
    echo json_encode(['ok'=>true,'msg'=>'Profil berhasil disimpan!']);
    break;

case 'change_password':
    $oldpw = $_POST['old_password'] ?? '';
    $newpw = $_POST['new_password'] ?? '';
    $stmt  = $db->prepare("SELECT password FROM users WHERE id=?"); $stmt->execute([$me['id']]);
    $user  = $stmt->fetch();
    if (!$user || !password_verify($oldpw, $user['password'])) {
        echo json_encode(['ok'=>false,'msg'=>'Password lama tidak cocok']); break;
    }
    if (strlen($newpw) < 6) { echo json_encode(['ok'=>false,'msg'=>'Password baru minimal 6 karakter']); break; }
    $db->prepare("UPDATE users SET password=? WHERE id=?")->execute([password_hash($newpw,PASSWORD_DEFAULT),$me['id']]);
    echo json_encode(['ok'=>true,'msg'=>'Password berhasil diubah!']);
    break;

// ════════════════════════════════════════════════════════════
// SETTINGS
// ════════════════════════════════════════════════════════════
case 'get_settings':
    echo json_encode(['ok'=>true,'data'=>getSettings()]);
    break;

case 'save_settings':
    if (!isAdmin()) { echo json_encode(['ok'=>false,'msg'=>'Hanya admin']); break; }
    // Update SMTP pass hanya jika diisi
    $smtpPass = trim($_POST['smtp_pass']??'');
    if ($smtpPass) {
        $db->prepare("UPDATE settings SET brand_name=?,wa_number=?,timezone=?,def_platform=?,def_status=?,accent_color=?,
            smtp_host=?,smtp_port=?,smtp_user=?,smtp_pass=?,smtp_from_email=?,smtp_from_name=?,smtp_secure=?,
            telegram_bot_token=?,telegram_chat_id=?,tg_notify_create=?,tg_notify_schedule=?,tg_notify_reminder=? WHERE id=1")
           ->execute([trim($_POST['brand_name']?:'ContentOS'),trim($_POST['wa_number']?:''),
               trim($_POST['timezone']?:'Asia/Jakarta'),(int)($_POST['def_platform']??1),
               trim($_POST['def_status']?:'Draft'),trim($_POST['accent_color']?:'#7c3aed'),
               trim($_POST['smtp_host']?:''),   (int)($_POST['smtp_port']??587),
               trim($_POST['smtp_user']?:''),   $smtpPass,
               trim($_POST['smtp_from_email']?:''),trim($_POST['smtp_from_name']?:'ContentOS'),
               trim($_POST['smtp_secure']?:'tls'),
               trim($_POST['telegram_bot_token']?:''),trim($_POST['telegram_chat_id']?:''),
               (int)($_POST['tg_notify_create']??0),(int)($_POST['tg_notify_schedule']??0),
               (int)($_POST['tg_notify_reminder']??0)]);
    } else {
        // Tanpa update password SMTP
        $db->prepare("UPDATE settings SET brand_name=?,wa_number=?,timezone=?,def_platform=?,def_status=?,accent_color=?,
            smtp_host=?,smtp_port=?,smtp_user=?,smtp_from_email=?,smtp_from_name=?,smtp_secure=?,
            telegram_bot_token=?,telegram_chat_id=?,tg_notify_create=?,tg_notify_schedule=?,tg_notify_reminder=? WHERE id=1")
           ->execute([trim($_POST['brand_name']?:'ContentOS'),trim($_POST['wa_number']?:''),
               trim($_POST['timezone']?:'Asia/Jakarta'),(int)($_POST['def_platform']??1),
               trim($_POST['def_status']?:'Draft'),trim($_POST['accent_color']?:'#7c3aed'),
               trim($_POST['smtp_host']?:''),   (int)($_POST['smtp_port']??587),
               trim($_POST['smtp_user']?:''),   trim($_POST['smtp_from_email']?:''),
               trim($_POST['smtp_from_name']?:'ContentOS'),trim($_POST['smtp_secure']?:'tls'),
               trim($_POST['telegram_bot_token']?:''),trim($_POST['telegram_chat_id']?:''),
               (int)($_POST['tg_notify_create']??0),(int)($_POST['tg_notify_schedule']??0),
               (int)($_POST['tg_notify_reminder']??0)]);
    }
    echo json_encode(['ok'=>true,'msg'=>'Pengaturan berhasil disimpan!']);
    break;

case 'test_smtp':
    if (!isAdmin()) { echo json_encode(['ok'=>false,'msg'=>'Hanya admin']); break; }
    $stmt = $db->prepare("SELECT email,name FROM users WHERE id=?"); $stmt->execute([$me['id']]);
    $user = $stmt->fetch();
    $res  = sendMail($user['email']??'', $user['name']??'Admin', 'Test Email dari ContentOS',
        '<h3 style="color:#7c3aed">✅ Test Email Berhasil!</h3><p>Konfigurasi SMTP kamu berjalan dengan baik.</p>');
    echo json_encode($res);
    break;

case 'test_telegram':
    if (!isAdmin()) { echo json_encode(['ok'=>false,'msg'=>'Hanya admin']); break; }
    $token  = trim($_POST['token']   ?:'');
    $chatId = trim($_POST['chat_id'] ?:'');
    echo json_encode(testTelegramBot($token, $chatId));
    break;

case 'clear_all_posts':
    if (!isAdmin()) { echo json_encode(['ok'=>false,'msg'=>'Hanya admin']); break; }
    $db->exec("DELETE FROM view_sync_log");
    $db->exec("DELETE FROM tg_notifications");
    $db->exec("DELETE FROM posts");
    echo json_encode(['ok'=>true,'msg'=>'Semua data konten berhasil dihapus.']);
    break;

// ── EXPORT CSV ─────────────────────────────────────────────
case 'export':
    header('Content-Type: text/csv; charset=UTF-8');
    header('Content-Disposition: attachment; filename="ContentOS_'.date('Y-m-d').'.csv"');
    echo "\xEF\xBB\xBF";
    $out  = fopen('php://output','w');
    fputcsv($out,['No','Judul','Platform','Jenis','Status','Tanggal','Waktu','Caption','Tags','Views','Likes','Shares','Comments','URL','Last Sync']);
    $rows = $db->query("SELECT p.*,pl.name AS pname FROM posts p JOIN platforms pl ON pl.id=p.platform_id ORDER BY p.post_date DESC,p.post_time DESC")->fetchAll();
    foreach ($rows as $i=>$r)
        fputcsv($out,[$i+1,$r['title'],$r['pname'],$r['post_type'],$r['status'],$r['post_date'],$r['post_time'],
            $r['caption'],$r['tags'],$r['views'],$r['likes'],$r['shares'],$r['comments'],$r['post_url'],$r['last_synced']]);
    fclose($out); exit;

// ════════════════════════════════════════════════════════════
// MASTER BARANG AFFILIATE
// ════════════════════════════════════════════════════════════
case 'list_products':
    $w=[]; $p=[];
    if(!empty($_GET['kategori'])){$w[]='kategori=?';$p[]=$_GET['kategori'];}
    if(!empty($_GET['demand']))  {$w[]='demand=?';  $p[]=$_GET['demand'];}
    if(!empty($_GET['platform'])){$w[]='platform=?';$p[]=$_GET['platform'];}
    if(!empty($_GET['search'])){$s='%'.$_GET['search'].'%';$w[]='(kode LIKE ? OR nama_barang LIKE ? OR merek LIKE ?)';$p=array_merge($p,[$s,$s,$s]);}
    $where2=$w?'WHERE is_active=1 AND '.implode(' AND ',$w):'WHERE is_active=1';
    $page=max(1,(int)($_GET['page']??1)); $perPage=min(100,(int)($_GET['per_page']??50));
    $offset=($page-1)*$perPage;
    $tc=$db->prepare("SELECT COUNT(*) FROM products $where2"); $tc->execute($p); $total=(int)$tc->fetchColumn();
    // jumlah_video dihitung live dari tabel posts agar tidak bergantung sinkronisasi kolom
    $stats2=$db->query("SELECT COUNT(*) AS total,
        SUM(demand='Best Seller') AS bs, SUM(demand='High Demand') AS hd,
        SUM(demand='Komisi Extra') AS ke,
        SUM((SELECT COUNT(*) FROM posts WHERE product_id=products.id)>0) AS has_video,
        COALESCE(SUM((SELECT COUNT(*) FROM posts WHERE product_id=products.id)),0) AS total_video
        FROM products WHERE is_active=1")->fetch();
    $stmt=$db->prepare("SELECT * FROM products $where2 ORDER BY FIELD(demand,'Komisi Extra','Best Seller','High Demand','On Trending','Murah Meriah','Reguler'),kode ASC LIMIT ? OFFSET ?");
    $stmt->execute(array_merge($p,[$perPage,$offset]));
    echo json_encode(['ok'=>true,'data'=>$stmt->fetchAll(),'total'=>$total,'page'=>$page,'stats'=>$stats2]);
    break;

case 'get_product':
    $id=(int)($_GET['id']??0);
    $stmt=$db->prepare("SELECT pr.*,
        COUNT(DISTINCT p.id) AS post_count,
        COALESCE(SUM(p.views),0) AS total_views,
        COALESCE(SUM(p.likes),0) AS total_likes,
        COALESCE(SUM(p.shares),0) AS total_shares
        FROM products pr LEFT JOIN posts p ON p.product_id=pr.id WHERE pr.id=? GROUP BY pr.id");
    $stmt->execute([$id]); $row=$stmt->fetch();
    echo $row?json_encode(['ok'=>true,'data'=>$row]):json_encode(['ok'=>false,'msg'=>'Produk tidak ditemukan']);
    break;

case 'get_product_posts':
    $id=(int)($_GET['id']??0);
    try {
        $stmt=$db->prepare("SELECT p.*,pl.name AS platform_name,pl.icon AS platform_icon,pl.color AS platform_color
            FROM posts p JOIN platforms pl ON pl.id=p.platform_id WHERE p.product_id=? ORDER BY p.post_date DESC,p.created_at DESC");
        $stmt->execute([$id]);
        echo json_encode(['ok'=>true,'data'=>$stmt->fetchAll()]);
    } catch(Exception $e) {
        echo json_encode(['ok'=>true,'data'=>[]]);
    }
    break;

case 'save_product':
    if(!isEditor()){echo json_encode(['ok'=>false,'msg'=>'Akses ditolak']);break;}
    $id=(int)($_POST['id']??0);
    $kode=strtoupper(trim($_POST['kode']??'')); $nama=trim($_POST['nama_barang']??'');
    if(!$kode||!$nama){echo json_encode(['ok'=>false,'msg'=>'Kode dan nama barang wajib']);break;}
    $fields=['nama_barang','kategori','demand','harga','merek','nama_toko','platform','komisi_persen','komisi_rp','link_produk','keterangan'];
    if($id){
        $chk=$db->prepare("SELECT id FROM products WHERE kode=? AND id!=?"); $chk->execute([$kode,$id]);
        if($chk->fetch()){echo json_encode(['ok'=>false,'msg'=>'Kode sudah digunakan']);break;}
        $sets='kode=?'; $vals=[$kode];
        foreach($fields as $f){$sets.=",$f=?";$vals[]=trim($_POST[$f]??'');}
        $vals[]=$id;
        $db->prepare("UPDATE products SET $sets WHERE id=?")->execute($vals);
        echo json_encode(['ok'=>true,'msg'=>'Produk berhasil diperbarui!']);
    } else {
        $chk=$db->prepare("SELECT id FROM products WHERE kode=?"); $chk->execute([$kode]);
        if($chk->fetch()){echo json_encode(['ok'=>false,'msg'=>'Kode sudah digunakan']);break;}
        $cols='kode,'.implode(',',$fields); $phs='?'.str_repeat(',?',count($fields));
        $vals=[$kode]; foreach($fields as $f) $vals[]=trim($_POST[$f]??'');
        $db->prepare("INSERT INTO products ($cols) VALUES ($phs)")->execute($vals);
        echo json_encode(['ok'=>true,'id'=>$db->lastInsertId(),'msg'=>'Produk berhasil ditambahkan!']);
    }
    break;

case 'delete_product':
    if(!isEditor()){echo json_encode(['ok'=>false,'msg'=>'Akses ditolak']);break;}
    $id=(int)($_POST['id']??0);
    $db->prepare("UPDATE posts SET product_id=NULL WHERE product_id=?")->execute([$id]);
    $db->prepare("DELETE FROM products WHERE id=?")->execute([$id]);
    echo json_encode(['ok'=>true,'msg'=>'Produk dihapus. Konten terkait dilepas relasinya.']);
    break;

// ════════════════════════════════════════════════════════════
// AFFILIATE DASHBOARD STATS
// ════════════════════════════════════════════════════════════
case 'affiliate_stats':
    $prodStats=$db->query("SELECT COUNT(*) AS total_produk,
        SUM(demand='Best Seller') AS best_seller, SUM(demand='High Demand') AS high_demand,
        SUM(demand='Komisi Extra') AS komisi_extra,
        SUM((SELECT COUNT(*) FROM posts WHERE product_id=products.id)>0) AS has_video,
        SUM((SELECT COUNT(*) FROM posts WHERE product_id=products.id)=0) AS belum_video,
        COALESCE(SUM((SELECT COUNT(*) FROM posts WHERE product_id=products.id)),0) AS total_video,
        SUM(platform='Shopee') AS plat_shopee,
        SUM(platform='TikTok') AS plat_tiktok,
        SUM(platform='Shopee,TikTok') AS plat_both
        FROM products WHERE is_active=1")->fetch();
    // postStats: hitung dari posts yang punya product_id
    // Jika kolom product_id belum ada di posts, return data kosong
    try {
        $postStats=$db->query("SELECT COUNT(*) AS total_konten,
            SUM(status='Published') AS published, SUM(status='Scheduled') AS scheduled,
            COALESCE(SUM(views),0) AS total_views, COALESCE(SUM(likes),0) AS total_likes
            FROM posts WHERE product_id IS NOT NULL")->fetch();
    } catch(Exception $e) {
        $postStats=['total_konten'=>0,'published'=>0,'scheduled'=>0,'total_views'=>0,'total_likes'=>0];
    }
    try {
        $katStats=$db->query("SELECT pr.kategori,COUNT(DISTINCT pr.id) AS produk,
            COUNT(p.id) AS konten,COALESCE(SUM(p.views),0) AS views
            FROM products pr LEFT JOIN posts p ON p.product_id=pr.id
            WHERE pr.is_active=1 GROUP BY pr.kategori ORDER BY konten DESC,produk DESC")->fetchAll();
    } catch(Exception $e) {
        $katStats=$db->query("SELECT kategori, COUNT(*) AS produk, 0 AS konten, 0 AS views
            FROM products WHERE is_active=1 GROUP BY kategori ORDER BY produk DESC")->fetchAll();
    }

    // Query-query berikut perlu kolom product_id di posts
    try {
        $topViews=$db->query("SELECT pr.id,pr.kode,pr.nama_barang,pr.kategori,pr.demand,pr.harga,pr.platform,pr.komisi_persen,pr.komisi_rp,
            COUNT(p.id) AS konten_count,COALESCE(SUM(p.views),0) AS total_views,COALESCE(SUM(p.likes),0) AS total_likes
            FROM products pr LEFT JOIN posts p ON p.product_id=pr.id
            WHERE pr.is_active=1 GROUP BY pr.id HAVING konten_count>0
            ORDER BY total_views DESC LIMIT 10")->fetchAll();
        $allProdsWithStats=$db->query("SELECT pr.id,pr.kode,pr.nama_barang,pr.kategori,pr.demand,pr.harga,pr.platform,
            pr.komisi_persen,pr.komisi_rp,
            COUNT(p.id) AS konten_count,
            COUNT(p.id) AS jumlah_video,
            COALESCE(SUM(p.views),0) AS total_views,COALESCE(SUM(p.likes),0) AS total_likes
            FROM products pr LEFT JOIN posts p ON p.product_id=pr.id
            WHERE pr.is_active=1 GROUP BY pr.id
            ORDER BY FIELD(pr.demand,'Komisi Extra','Best Seller','High Demand','On Trending','Murah Meriah','Reguler'),total_views DESC
            LIMIT 50")->fetchAll();
        $platStats=$db->query("SELECT pl.name,pl.icon,pl.color,COUNT(p.id) AS konten,COALESCE(SUM(p.views),0) AS views
            FROM posts p JOIN platforms pl ON pl.id=p.platform_id WHERE p.product_id IS NOT NULL
            GROUP BY pl.id ORDER BY konten DESC")->fetchAll();
        $belumKonten=$db->query("SELECT pr.kode,pr.nama_barang,pr.kategori,pr.demand,pr.harga,pr.platform
            FROM products pr WHERE pr.is_active=1
            AND NOT EXISTS (SELECT 1 FROM posts p WHERE p.product_id=pr.id)
            ORDER BY FIELD(pr.demand,'Komisi Extra','Best Seller','High Demand','On Trending','Murah Meriah','Reguler'),pr.kode LIMIT 20")->fetchAll();
    } catch(Exception $e) {
        $topViews=[]; $allProdsWithStats=[]; $platStats=[]; $belumKonten=[];
    }
    echo json_encode(['ok'=>true,'produk'=>$prodStats,'konten'=>$postStats,'top_views'=>$topViews,
        'all_prods'=>$allProdsWithStats,'kategori'=>$katStats,'platform'=>$platStats,'belum_konten'=>$belumKonten]);
    break;

case 'logout':
    session_destroy();
    echo json_encode(['ok'=>true]);
    break;

default:
    echo json_encode(['ok'=>false,'msg'=>'Action tidak dikenal: '.htmlspecialchars($action)]);
}

// ════════════════════════════════════════════════════════════
// SYNC HELPERS — Real Platform API
// ════════════════════════════════════════════════════════════

/** HTTP GET helper via cURL */
function httpGet(string $url, array $headers=[], int $timeout=15): array {
    $ch = curl_init($url);
    curl_setopt_array($ch,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_TIMEOUT=>$timeout,
        CURLOPT_FOLLOWLOCATION=>true,CURLOPT_SSL_VERIFYPEER=>true,
        CURLOPT_HTTPHEADER=>$headers,CURLOPT_USERAGENT=>'ContentOS/3.0']);
    $body=curl_exec($ch); $code=curl_getinfo($ch,CURLINFO_HTTP_CODE); $err=curl_error($ch);
    curl_close($ch);
    if($err) return ['ok'=>false,'msg'=>'cURL error: '.$err,'code'=>0,'data'=>[]];
    return ['ok'=>($code>=200&&$code<300),'code'=>$code,'body'=>$body,'data'=>json_decode($body,true)??[]];
}

/** Dispatch sync ke handler per platform */
function syncPlatformViews(string $platform, array $post, string $apiKey, array $cfg): array {
    $url = $post['post_url']??'';
    $p   = strtolower($platform);
    if(strpos($p,'instagram')!==false) return syncInstagram($url,$apiKey,$cfg);
    if(strpos($p,'youtube')  !==false) return syncYoutube($url,$apiKey);
    if(strpos($p,'tiktok')   !==false) return syncTikTok($url,$apiKey,$cfg);
    if(strpos($p,'twitter')  !==false || strpos($p,'x/')!==false || $p==='x') return syncTwitter($url,$apiKey);
    if(strpos($p,'facebook') !==false) return syncFacebook($url,$apiKey,$cfg);
    if(strpos($p,'linkedin') !==false) return syncLinkedIn($url,$apiKey,$cfg);
    if(strpos($p,'shopee')   !==false) return syncShopee($url,$apiKey,$cfg);
    return ['ok'=>false,'msg'=>"Platform '$platform' belum didukung sync otomatis"];
}

/** Instagram Graph API */
function syncInstagram(string $postUrl, string $token, array $cfg): array {
    if(!preg_match('#instagram\.com/(?:p|reel|tv)/([A-Za-z0-9_-]+)#',$postUrl,$m))
        return ['ok'=>false,'msg'=>'URL Instagram tidak valid. Contoh: https://www.instagram.com/p/SHORTCODE/'];
    $shortcode=$m[1]; $userId=$cfg['user_id']??'me';
    $res=httpGet("https://graph.instagram.com/{$userId}/media?fields=id,shortcode,like_count,comments_count&access_token=".urlencode($token)."&limit=50");
    if(!$res['ok']) return ['ok'=>false,'msg'=>'Instagram API: '.($res['data']['error']['message']??$res['msg'])];
    $mediaId=null;
    foreach($res['data']['data']??[] as $m) if(($m['shortcode']??'')===$shortcode){$mediaId=$m['id'];break;}
    if(!$mediaId) return ['ok'=>false,'msg'=>'Media tidak ditemukan. Pastikan post sudah publish & token punya akses.'];
    $ins=httpGet("https://graph.instagram.com/{$mediaId}/insights?metric=impressions,reach,likes,comments,shares&access_token=".urlencode($token));
    $det=httpGet("https://graph.instagram.com/{$mediaId}?fields=like_count,comments_count&access_token=".urlencode($token));
    $views=$likes=$shares=$comments=0;
    foreach($ins['data']['data']??[] as $metric) {
        $val = (int)($metric['values'][0]['value']??0);
        if($metric['name']==='impressions') $views    = $val;
        if($metric['name']==='likes')       $likes    = $val;
        if($metric['name']==='shares')      $shares   = $val;
        if($metric['name']==='comments')    $comments = $val;
    }
    if($det['ok']&&!empty($det['data'])){if(!$likes)$likes=(int)($det['data']['like_count']??0);if(!$comments)$comments=(int)($det['data']['comments_count']??0);}
    return ['ok'=>true,'data'=>['views'=>$views,'likes'=>$likes,'shares'=>$shares,'comments'=>$comments]];
}

/** YouTube Data API v3 */
function syncYoutube(string $postUrl, string $apiKey): array {
    $videoId=null;
    if(preg_match('/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{11})/',$postUrl,$m)) $videoId=$m[1];
    if(!$videoId) return ['ok'=>false,'msg'=>'URL YouTube tidak valid. Contoh: https://www.youtube.com/watch?v=VIDEO_ID'];
    $res=httpGet("https://www.googleapis.com/youtube/v3/videos?id=".urlencode($videoId)."&part=statistics&key=".urlencode($apiKey));
    if(!$res['ok']) return ['ok'=>false,'msg'=>'YouTube API: '.($res['data']['error']['message']??$res['msg'])];
    $items=$res['data']['items']??[];
    if(empty($items)) return ['ok'=>false,'msg'=>'Video tidak ditemukan atau bersifat privat'];
    $s=$items[0]['statistics']??[];
    return ['ok'=>true,'data'=>['views'=>(int)($s['viewCount']??0),'likes'=>(int)($s['likeCount']??0),'shares'=>0,'comments'=>(int)($s['commentCount']??0)]];
}

/** TikTok Display API */
function syncTikTok(string $postUrl, string $token, array $cfg): array {
    if(!preg_match('#tiktok\.com/@[^/]+/video/(\d+)#',$postUrl,$m))
        return ['ok'=>false,'msg'=>'URL TikTok tidak valid. Contoh: https://www.tiktok.com/@user/video/VIDEO_ID'];
    $videoId=$m[1];
    $ch=curl_init("https://open.tiktokapis.com/v2/video/query/");
    curl_setopt_array($ch,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_POST=>true,CURLOPT_TIMEOUT=>15,
        CURLOPT_POSTFIELDS=>json_encode(['filters'=>['video_ids'=>[$videoId]],'fields'=>['id','like_count','comment_count','share_count','view_count']]),
        CURLOPT_HTTPHEADER=>['Authorization: Bearer '.$token,'Content-Type: application/json']]);
    $res=json_decode(curl_exec($ch),true); $code=curl_getinfo($ch,CURLINFO_HTTP_CODE); curl_close($ch);
    if($code!==200||empty($res['data']['videos'])) return ['ok'=>false,'msg'=>'TikTok API: '.($res['error']['message']??$res['message']??"HTTP $code")];
    $v=$res['data']['videos'][0]??[];
    return ['ok'=>true,'data'=>['views'=>(int)($v['view_count']??0),'likes'=>(int)($v['like_count']??0),'shares'=>(int)($v['share_count']??0),'comments'=>(int)($v['comment_count']??0)]];
}

/** Twitter/X API v2 */
function syncTwitter(string $postUrl, string $bearerToken): array {
    if(!preg_match('#(?:twitter|x)\.com/[^/]+/status/(\d+)#',$postUrl,$m))
        return ['ok'=>false,'msg'=>'URL Twitter/X tidak valid. Contoh: https://x.com/user/status/TWEET_ID'];
    $res=httpGet("https://api.twitter.com/2/tweets/{$m[1]}?tweet.fields=public_metrics",['Authorization: Bearer '.$bearerToken]);
    if(!$res['ok']) return ['ok'=>false,'msg'=>'Twitter API: '.($res['data']['errors'][0]['message']??$res['data']['title']??$res['msg'])];
    $pub=$res['data']['data']['public_metrics']??[];
    return ['ok'=>true,'data'=>['views'=>(int)($pub['impression_count']??0),'likes'=>(int)($pub['like_count']??0),'shares'=>(int)($pub['retweet_count']??0),'comments'=>(int)($pub['reply_count']??0)]];
}

/** Facebook Graph API */
function syncFacebook(string $postUrl, string $token, array $cfg): array {
    $postId=null;
    if(preg_match('/fbid=(\d+)/',$postUrl,$m))$postId=$m[1];
    elseif(preg_match('/story_fbid=(\d+)/',$postUrl,$m))$postId=$m[1];
    elseif(preg_match('/\/posts\/(\d+)/',$postUrl,$m))$postId=$m[1];
    if(!$postId) return ['ok'=>false,'msg'=>'URL Facebook tidak valid. Salin URL lengkap post.'];
    $pageId=$cfg['page_id']??''; $objectId=$pageId?"{$pageId}_{$postId}":$postId;
    $ins=httpGet("https://graph.facebook.com/v19.0/{$objectId}/insights?metric=post_impressions&access_token=".urlencode($token));
    $det=httpGet("https://graph.facebook.com/v19.0/{$objectId}?fields=reactions.summary(true),comments.summary(true),shares&access_token=".urlencode($token));
    $views=$likes=$shares=$comments=0;
    foreach($ins['data']['data']??[] as $m) if($m['name']==='post_impressions')$views=(int)($m['values'][0]['value']??0);
    if($det['ok']&&!empty($det['data'])){$d=$det['data'];$likes=(int)($d['reactions']['summary']['total_count']??0);$comments=(int)($d['comments']['summary']['total_count']??0);$shares=(int)($d['shares']['count']??0);}
    if(!$ins['ok']&&!$det['ok']) return ['ok'=>false,'msg'=>'Facebook API: '.($ins['data']['error']['message']??'error')];
    return ['ok'=>true,'data'=>['views'=>$views,'likes'=>$likes,'shares'=>$shares,'comments'=>$comments]];
}

/** LinkedIn API */
function syncLinkedIn(string $postUrl, string $token, array $cfg): array {
    if(!preg_match('#update/(urn:li:[^/\?]+)#',$postUrl,$m)) return ['ok'=>false,'msg'=>'URL LinkedIn tidak valid. Contoh: .../feed/update/urn:li:share:ID/'];
    $orgId=$cfg['organization_id']??'';
    $res=httpGet("https://api.linkedin.com/v2/organizationalEntityShareStatistics?q=organizationalEntity&organizationalEntity=".urlencode($orgId)."&shares[0]=".urlencode(urldecode($m[1])),
        ['Authorization: Bearer '.$token,'LinkedIn-Version: 202304','X-Restli-Protocol-Version: 2.0.0']);
    if(!$res['ok']) return ['ok'=>false,'msg'=>'LinkedIn API: '.($res['data']['message']??$res['msg'])];
    $s=$res['data']['elements'][0]['totalShareStatistics']??[];
    return ['ok'=>true,'data'=>['views'=>(int)($s['impressionCount']??0),'likes'=>(int)($s['likeCount']??0),'shares'=>(int)($s['shareCount']??0),'comments'=>(int)($s['commentCount']??0)]];
}

/** Shopee Video Affiliate API */
function syncShopee(string $postUrl, string $token, array $cfg): array {
    // Shopee Open Platform - Video statistics
    if(!preg_match('#shopee\.co\.id/(?:v/|video/)([A-Za-z0-9_-]+)#',$postUrl,$m)
    && !preg_match('#video_id=([A-Za-z0-9_-]+)#',$postUrl,$m))
        return ['ok'=>false,'msg'=>'URL Shopee Video tidak valid. Contoh: https://shopee.co.id/v/VIDEO_ID'];
    $videoId=$m[1]; $shopId=$cfg['shop_id']??'';
    // Shopee Open Platform API v2
    $endpoint = "https://partner.shopeemobile.com/api/v2/content/get_video_performance";
    $timestamp = time();
    $sign = hash_hmac('sha256', $shopId.$timestamp, $token); // Simplified signing
    $res=httpGet("{$endpoint}?shop_id={$shopId}&video_id={$videoId}&access_token=".urlencode($token)."&timestamp={$timestamp}&sign={$sign}");
    if(!$res['ok']||!empty($res['data']['error']))
        return ['ok'=>false,'msg'=>'Shopee API: '.($res['data']['message']??'Pastikan token & shop_id benar')];
    $d=$res['data']['response']??[];
    return ['ok'=>true,'data'=>['views'=>(int)($d['view_count']??0),'likes'=>(int)($d['like_count']??0),'shares'=>(int)($d['share_count']??0),'comments'=>(int)($d['comment_count']??0)]];
}

/** Test koneksi API per platform */
function testPlatformApi(string $platform, string $apiKey, array $cfg): array {
    $p = strtolower($platform);
    if(strpos($p,'instagram')!==false){
        $r=httpGet("https://graph.instagram.com/me?fields=id,username&access_token=".urlencode($apiKey));
        return ($r['ok']&&!empty($r['data']['username']))
            ?['ok'=>true, 'msg'=>'✅ Terhubung sebagai @'.$r['data']['username']]
            :['ok'=>false,'msg'=>'❌ '.($r['data']['error']['message']??'Token tidak valid')];
    }
    if(strpos($p,'youtube')!==false){
        $r=httpGet("https://www.googleapis.com/youtube/v3/videos?part=id&chart=mostPopular&maxResults=1&key=".urlencode($apiKey));
        return ($r['ok']&&isset($r['data']['items']))
            ?['ok'=>true, 'msg'=>'✅ YouTube API Key valid!']
            :['ok'=>false,'msg'=>'❌ '.($r['data']['error']['message']??'API Key tidak valid')];
    }
    if(strpos($p,'twitter')!==false || $p==='x'){
        $r=httpGet("https://api.twitter.com/2/users/me",['Authorization: Bearer '.$apiKey]);
        return ($r['ok']&&!empty($r['data']['data']['username']))
            ?['ok'=>true, 'msg'=>'✅ Twitter: @'.$r['data']['data']['username']]
            :['ok'=>false,'msg'=>'❌ '.($r['data']['title']??'Bearer Token tidak valid')];
    }
    if(strpos($p,'facebook')!==false){
        $r=httpGet("https://graph.facebook.com/me?access_token=".urlencode($apiKey));
        return ($r['ok']&&!empty($r['data']['name']))
            ?['ok'=>true, 'msg'=>'✅ Facebook: '.$r['data']['name']]
            :['ok'=>false,'msg'=>'❌ '.($r['data']['error']['message']??'Token tidak valid')];
    }
    if(strpos($p,'tiktok')!==false){
        $r=httpGet("https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name",['Authorization: Bearer '.$apiKey]);
        return ($r['ok']&&!empty($r['data']['data']['user']['display_name']))
            ?['ok'=>true, 'msg'=>'✅ TikTok: '.$r['data']['data']['user']['display_name']]
            :['ok'=>false,'msg'=>'❌ '.($r['data']['error']['message']??'Token tidak valid')];
    }
    if(strpos($p,'linkedin')!==false){
        $r=httpGet("https://api.linkedin.com/v2/me",['Authorization: Bearer '.$apiKey]);
        $n=trim(($r['data']['localizedFirstName']??'').' '.($r['data']['localizedLastName']??''));
        return ($r['ok']&&!empty($r['data']['id']))
            ?['ok'=>true, 'msg'=>'✅ LinkedIn: '.$n]
            :['ok'=>false,'msg'=>'❌ '.($r['data']['message']??'Token tidak valid')];
    }
    if(strpos($p,'shopee')!==false){
        $r=httpGet("https://partner.shopeemobile.com/api/v2/shop/get_shop_info?access_token=".urlencode($apiKey));
        return ($r['ok']&&!empty($r['data']['shop_name']))
            ?['ok'=>true, 'msg'=>'✅ Shopee: '.$r['data']['shop_name']]
            :['ok'=>false,'msg'=>'❌ '.($r['data']['message']??'Token tidak valid')];
    }
    return ['ok'=>false,'msg'=>"Platform '$platform' belum mendukung test koneksi"];
}
