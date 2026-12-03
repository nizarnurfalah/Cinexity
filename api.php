<?php
/**
 * Cinexity v3.5 - Centralized Backend API (PHP & MySQL)
 * Connects frontend pre-production workspace to MySQL for multi-browser / multi-account synchronization.
 */

header('Content-Type: application/json; charset=UTF-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

$requestMethod = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($requestMethod === 'OPTIONS') {
    exit(0);
}

// ============================================================================
// Database Connection & Auto-Setup
// ============================================================================
$dbHost = '127.0.0.1';
$dbPort = '3306';
$dbUser = 'root';
$dbPass = '';
$dbName = 'cinexity_db';

try {
    // 1. Ensure Database Exists
    $pdoInit = new PDO("mysql:host={$dbHost};port={$dbPort}", $dbUser, $dbPass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION
    ]);
    $pdoInit->exec("CREATE DATABASE IF NOT EXISTS `{$dbName}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");

    // 2. Connect to Cinexity Database
    $pdo = new PDO("mysql:host={$dbHost};port={$dbPort};dbname={$dbName};charset=utf8mb4", $dbUser, $dbPass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
    ]);

    // 3. Ensure Tables Exist
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS `projects` (
            `id` VARCHAR(64) PRIMARY KEY,
            `title` VARCHAR(255) NOT NULL,
            `category` VARCHAR(64) DEFAULT 'film',
            `genre` VARCHAR(64) DEFAULT 'Drama',
            `format` VARCHAR(64) DEFAULT 'Short Film (16:9)',
            `status` VARCHAR(64) DEFAULT 'draft',
            `pinned` TINYINT(1) DEFAULT 0,
            `cover_json` LONGTEXT,
            `created_at` BIGINT,
            `updated_at` BIGINT,
            INDEX idx_updated (`updated_at`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

        CREATE TABLE IF NOT EXISTS `project_scenes` (
            `project_id` VARCHAR(64) PRIMARY KEY,
            `scenes_json` LONGTEXT NOT NULL,
            `updated_at` BIGINT,
            CONSTRAINT fk_proj_scenes FOREIGN KEY (`project_id`) REFERENCES `projects` (`id`) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

        CREATE TABLE IF NOT EXISTS `project_logs` (
            `project_id` VARCHAR(64) PRIMARY KEY,
            `logs_json` LONGTEXT NOT NULL,
            `updated_at` BIGINT,
            CONSTRAINT fk_proj_logs FOREIGN KEY (`project_id`) REFERENCES `projects` (`id`) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

        CREATE TABLE IF NOT EXISTS `trash` (
            `id` VARCHAR(64) PRIMARY KEY,
            `project_json` LONGTEXT NOT NULL,
            `deleted_at` BIGINT,
            INDEX idx_deleted (`deleted_at`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

        CREATE TABLE IF NOT EXISTS `settings` (
            `setting_key` VARCHAR(64) PRIMARY KEY,
            `setting_val` LONGTEXT NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    ");

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => 'Database connection failed: ' . $e->getMessage()
    ]);
    exit;
}

// ============================================================================
// Helper Functions
// ============================================================================
function getJsonInput() {
    $raw = file_get_contents('php://input');
    return $raw ? json_decode($raw, true) : [];
}

$action = $_GET['action'] ?? 'bootstrap';

// ============================================================================
// API Handlers
// ============================================================================

// 1. Health check
if ($action === 'health') {
    echo json_encode(['status' => 'ok', 'db' => 'mysql', 'connected' => true, 'timestamp' => round(microtime(true) * 1000)]);
    exit;
}

// 2. Bootstrap: Returns all projects, trash, settings in a single fast call
if ($action === 'bootstrap') {
    try {
        $stmt = $pdo->query("SELECT * FROM `projects` ORDER BY `pinned` DESC, `updated_at` DESC");
        $rawProjects = $stmt->fetchAll();

        // If database is empty, automatically seed the 4 projects
        if (empty($rawProjects)) {
            seedServerDefaults($pdo);
            $stmt = $pdo->query("SELECT * FROM `projects` ORDER BY `pinned` DESC, `updated_at` DESC");
            $rawProjects = $stmt->fetchAll();
        }

        $projects = [];
        foreach ($rawProjects as $p) {
            $cover = !empty($p['cover_json']) ? json_decode($p['cover_json'], true) : null;
            $projects[] = [
                'id' => $p['id'],
                'title' => $p['title'],
                'category' => $p['category'],
                'genre' => $p['genre'],
                'format' => $p['format'],
                'status' => $p['status'],
                'pinned' => (bool)$p['pinned'],
                'cover' => $cover,
                'createdAt' => (int)$p['created_at'],
                'updatedAt' => (int)$p['updated_at']
            ];
        }

        // Fetch trash
        $stmtTrash = $pdo->query("SELECT * FROM `trash` ORDER BY `deleted_at` DESC");
        $rawTrash = $stmtTrash->fetchAll();
        $trash = [];
        foreach ($rawTrash as $t) {
            $trash[] = json_decode($t['project_json'], true);
        }

        // Fetch settings
        $stmtSet = $pdo->query("SELECT * FROM `settings`");
        $settings = [];
        foreach ($stmtSet->fetchAll() as $s) {
            $settings[$s['setting_key']] = json_decode($s['setting_val'], true);
        }

        echo json_encode([
            'status' => 'ok',
            'data' => [
                'projects' => $projects,
                'trash' => $trash,
                'settings' => $settings['app_settings'] ?? ['lang' => 'id'],
                'count' => count($projects)
            ]
        ]);
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    }
    exit;
}

// 3. Get Scenes for a specific project
if ($action === 'get_scenes') {
    $projId = $_GET['project_id'] ?? '';
    if (!$projId) {
        echo json_encode(['status' => 'ok', 'data' => []]);
        exit;
    }
    $stmt = $pdo->prepare("SELECT `scenes_json` FROM `project_scenes` WHERE `project_id` = ?");
    $stmt->execute([$projId]);
    $row = $stmt->fetch();
    $scenes = $row && !empty($row['scenes_json']) ? json_decode($row['scenes_json'], true) : [];
    echo json_encode(['status' => 'ok', 'data' => $scenes]);
    exit;
}

// 4. Save Scenes for a specific project
if ($action === 'save_scenes' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = getJsonInput();
    $projId = $input['project_id'] ?? '';
    $scenes = $input['scenes'] ?? [];
    if (!$projId) {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'Missing project_id']);
        exit;
    }
    $now = round(microtime(true) * 1000);
    $scenesJson = json_encode($scenes, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

    $stmt = $pdo->prepare("
        INSERT INTO `project_scenes` (`project_id`, `scenes_json`, `updated_at`)
        VALUES (?, ?, ?)
        ON DUPLICATE KEY UPDATE `scenes_json` = VALUES(`scenes_json`), `updated_at` = VALUES(`updated_at`)
    ");
    $stmt->execute([$projId, $scenesJson, $now]);

    // Also update project's updated_at
    $stmtUp = $pdo->prepare("UPDATE `projects` SET `updated_at` = ? WHERE `id` = ?");
    $stmtUp->execute([$now, $projId]);

    echo json_encode(['status' => 'ok', 'updated_at' => $now]);
    exit;
}

// 5. Save Project (Create / Update Metadata)
if ($action === 'save_project' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $p = getJsonInput();
    if (empty($p['id']) || empty($p['title'])) {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'Invalid project data']);
        exit;
    }
    $now = round(microtime(true) * 1000);
    $coverJson = !empty($p['cover']) ? json_encode($p['cover'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null;

    $stmt = $pdo->prepare("
        INSERT INTO `projects` (`id`, `title`, `category`, `genre`, `format`, `status`, `pinned`, `cover_json`, `created_at`, `updated_at`)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            `title` = VALUES(`title`),
            `category` = VALUES(`category`),
            `genre` = VALUES(`genre`),
            `format` = VALUES(`format`),
            `status` = VALUES(`status`),
            `pinned` = VALUES(`pinned`),
            `cover_json` = VALUES(`cover_json`),
            `updated_at` = VALUES(`updated_at`)
    ");
    $stmt->execute([
        $p['id'],
        $p['title'],
        $p['category'] ?? 'film',
        $p['genre'] ?? 'Drama',
        $p['format'] ?? 'Short Film (16:9)',
        $p['status'] ?? 'draft',
        !empty($p['pinned']) ? 1 : 0,
        $coverJson,
        $p['createdAt'] ?? $now,
        $p['updatedAt'] ?? $now
    ]);

    // If initial scenes were provided with project creation
    if (!empty($p['scenes'])) {
        $scenesJson = json_encode($p['scenes'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $stmtSc = $pdo->prepare("
            INSERT INTO `project_scenes` (`project_id`, `scenes_json`, `updated_at`)
            VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE `scenes_json` = VALUES(`scenes_json`), `updated_at` = VALUES(`updated_at`)
        ");
        $stmtSc->execute([$p['id'], $scenesJson, $now]);
    }

    echo json_encode(['status' => 'ok', 'id' => $p['id']]);
    exit;
}

// 6. Delete Project (Move to Trash)
if ($action === 'delete_project' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = getJsonInput();
    $projId = $input['project_id'] ?? '';
    if (!$projId) {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'Missing project_id']);
        exit;
    }

    // Retrieve project + scenes first
    $stmt = $pdo->prepare("SELECT * FROM `projects` WHERE `id` = ?");
    $stmt->execute([$projId]);
    $proj = $stmt->fetch();

    if ($proj) {
        $now = round(microtime(true) * 1000);
        $trashObj = [
            'id' => $proj['id'],
            'title' => $proj['title'],
            'category' => $proj['category'],
            'genre' => $proj['genre'],
            'format' => $proj['format'],
            'status' => $proj['status'],
            'pinned' => (bool)$proj['pinned'],
            'cover' => !empty($proj['cover_json']) ? json_decode($proj['cover_json'], true) : null,
            'createdAt' => (int)$proj['created_at'],
            'updatedAt' => (int)$proj['updated_at'],
            'deletedAt' => $now
        ];

        // Insert into trash
        $stmtTr = $pdo->prepare("
            INSERT INTO `trash` (`id`, `project_json`, `deleted_at`)
            VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE `project_json` = VALUES(`project_json`), `deleted_at` = VALUES(`deleted_at`)
        ");
        $stmtTr->execute([$projId, json_encode($trashObj, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $now]);

        // Delete from projects table (will cascade delete project_scenes)
        $stmtDel = $pdo->prepare("DELETE FROM `projects` WHERE `id` = ?");
        $stmtDel->execute([$projId]);
    }

    echo json_encode(['status' => 'ok']);
    exit;
}

// 7. Restore Project from Trash
if ($action === 'restore_project' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = getJsonInput();
    $projId = $input['project_id'] ?? '';
    if (!$projId) {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'Missing project_id']);
        exit;
    }

    $stmtTr = $pdo->prepare("SELECT `project_json` FROM `trash` WHERE `id` = ?");
    $stmtTr->execute([$projId]);
    $row = $stmtTr->fetch();

    if ($row) {
        $p = json_decode($row['project_json'], true);
        $now = round(microtime(true) * 1000);
        $coverJson = !empty($p['cover']) ? json_encode($p['cover'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null;

        $stmt = $pdo->prepare("
            INSERT INTO `projects` (`id`, `title`, `category`, `genre`, `format`, `status`, `pinned`, `cover_json`, `created_at`, `updated_at`)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ");
        $stmt->execute([
            $p['id'],
            $p['title'],
            $p['category'] ?? 'film',
            $p['genre'] ?? 'Drama',
            $p['format'] ?? 'Short Film (16:9)',
            $p['status'] ?? 'draft',
            !empty($p['pinned']) ? 1 : 0,
            $coverJson,
            $p['createdAt'] ?? $now,
            $now
        ]);

        // Delete from trash
        $stmtDel = $pdo->prepare("DELETE FROM `trash` WHERE `id` = ?");
        $stmtDel->execute([$projId]);
    }

    echo json_encode(['status' => 'ok']);
    exit;
}

// 8. Permanent Delete from Trash
if ($action === 'permanent_delete' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = getJsonInput();
    $projId = $input['project_id'] ?? '';
    if (!$projId) {
        http_response_code(400);
        echo json_encode(['status' => 'error', 'message' => 'Missing project_id']);
        exit;
    }
    $stmt = $pdo->prepare("DELETE FROM `trash` WHERE `id` = ?");
    $stmt->execute([$projId]);
    $stmt2 = $pdo->prepare("DELETE FROM `project_scenes` WHERE `project_id` = ?");
    $stmt2->execute([$projId]);
    $stmt3 = $pdo->prepare("DELETE FROM `project_logs` WHERE `project_id` = ?");
    $stmt3->execute([$projId]);

    echo json_encode(['status' => 'ok']);
    exit;
}

// 9. Sync All: Merges local projects & scenes into MySQL (great for initial migration)
if ($action === 'sync_all' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = getJsonInput();
    $projects = $input['projects'] ?? [];
    $scenesMap = $input['scenes'] ?? [];

    $inserted = 0;
    foreach ($projects as $p) {
        if (empty($p['id']) || empty($p['title'])) continue;
        $now = round(microtime(true) * 1000);
        $coverJson = !empty($p['cover']) ? json_encode($p['cover'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null;

        $stmt = $pdo->prepare("
            INSERT INTO `projects` (`id`, `title`, `category`, `genre`, `format`, `status`, `pinned`, `cover_json`, `created_at`, `updated_at`)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                `title` = VALUES(`title`),
                `category` = VALUES(`category`),
                `genre` = VALUES(`genre`),
                `format` = VALUES(`format`),
                `status` = VALUES(`status`),
                `pinned` = VALUES(`pinned`),
                `cover_json` = VALUES(`cover_json`),
                `updated_at` = VALUES(`updated_at`)
        ");
        $stmt->execute([
            $p['id'],
            $p['title'],
            $p['category'] ?? 'film',
            $p['genre'] ?? 'Drama',
            $p['format'] ?? 'Short Film (16:9)',
            $p['status'] ?? 'draft',
            !empty($p['pinned']) ? 1 : 0,
            $coverJson,
            $p['createdAt'] ?? $now,
            $p['updatedAt'] ?? $now
        ]);
        $inserted++;

        // Save scenes if provided in scenesMap
        if (isset($scenesMap[$p['id']])) {
            $scJson = json_encode($scenesMap[$p['id']], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            $stmtSc = $pdo->prepare("
                INSERT INTO `project_scenes` (`project_id`, `scenes_json`, `updated_at`)
                VALUES (?, ?, ?)
                ON DUPLICATE KEY UPDATE `scenes_json` = VALUES(`scenes_json`), `updated_at` = VALUES(`updated_at`)
            ");
            $stmtSc->execute([$p['id'], $scJson, $now]);
        }
    }

    echo json_encode(['status' => 'ok', 'synced' => $inserted]);
    exit;
}

// 10. Save Settings
if ($action === 'save_settings' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $settings = getJsonInput();
    $stmt = $pdo->prepare("
        INSERT INTO `settings` (`setting_key`, `setting_val`)
        VALUES ('app_settings', ?)
        ON DUPLICATE KEY UPDATE `setting_val` = VALUES(`setting_val`)
    ");
    $stmt->execute([json_encode($settings, JSON_UNESCAPED_UNICODE)]);
    echo json_encode(['status' => 'ok']);
    exit;
}

// Fallback
if ($action !== 'bootstrap') {
    echo json_encode(['status' => 'error', 'message' => 'Unknown action: ' . htmlspecialchars($action)]);
    exit;
}

// ============================================================================
// Server-Side Auto-Seed Defaults
// ============================================================================
function seedServerDefaults($pdo) {
    $now = round(microtime(true) * 1000);

    // 1. project film pendek (Chrome Account A)
    $p0Id = 'proj-user-film-pendek';
    $p0Cover = json_encode([
        'title' => 'PROJECT FILM PENDEK',
        'author' => 'PENULIS NASKAH',
        'basedOn' => '',
        'draft' => 'Draft 1.0 (First Draft)',
        'date' => date('d F Y'),
        'contact' => "Rumah Produksi Cinexity\ncontact@cinexity.com\nHak Cipta Dilindungi",
        'logline' => 'Konsep naskah cerita pendek baru.',
        'image' => null
    ], JSON_UNESCAPED_UNICODE);
    $p0Scenes = json_encode([
        [
            'id' => 'sc-001', 'projectId' => $p0Id, 'title' => 'Scene 1', 'sortOrder' => 0,
            'pages' => [[
                ['id' => 'b-001', 'type' => 'SCENE_HEADING', 'content' => 'INT. RUANG KERJA - SIANG', 'linkedShotId' => null],
                ['id' => 'b-002', 'type' => 'ACTION', 'content' => 'Cahaya matahari masuk melalui sela jendela kayu.', 'linkedShotId' => null]
            ]],
            'shots' => []
        ]
    ], JSON_UNESCAPED_UNICODE);

    // 2. film pendek nihh
    $p2Id = 'proj-film-pendek-nihh';
    $p2Cover = json_encode([
        'title' => 'FILM PENDEK NIHH', 'author' => 'NIZAR NURFALAH', 'basedOn' => '',
        'draft' => 'Draft 1.0 (First Draft)', 'date' => date('d F Y'),
        'contact' => "Rumah Produksi Cinexity\ncontact@cinexity.com\nHak Cipta Dilindungi",
        'logline' => 'Sebuah eksplorasi visual tentang pertemuan tak terduga di sudut kota Bandung.', 'image' => null
    ], JSON_UNESCAPED_UNICODE);
    $p2Scenes = json_encode([
        [
            'id' => 'sc-201', 'projectId' => $p2Id, 'title' => 'EXT. SUDUT JALAN KOTA - SORE', 'sortOrder' => 0,
            'pages' => [[
                ['id' => 'b-201', 'type' => 'SCENE_HEADING', 'content' => 'EXT. SUDUT JALAN KOTA - SORE', 'linkedShotId' => null],
                ['id' => 'b-202', 'type' => 'ACTION', 'content' => 'Langit sore keemasan memayungi trotoar yang mulai ramai orang pulang kerja.', 'linkedShotId' => null],
                ['id' => 'b-203', 'type' => 'CHARACTER', 'content' => 'DIMAS', 'linkedShotId' => null],
                ['id' => 'b-204', 'type' => 'DIALOGUE', 'content' => 'Kadang kita cuma butuh berhenti sebentar buat ngeliat apa yang udah kita lewati.', 'linkedShotId' => null]
            ]],
            'shots' => [
                [
                    'id' => 'sh-201', 'number' => 'Shot 1A', 'type' => 'Medium Shot (MS)',
                    'camera' => 'Sony FX3', 'lens' => '35mm f/1.4', 'location' => 'Trotoar Kota',
                    'image' => 'assets/images/shot1_closeup.jpg', 'description' => 'Dimas bersandar di tiang lampu, memandangi hiruk pikuk kota.',
                    'specs' => ['resolution' => '4K DCI', 'fps' => '24fps', 'shutter' => '180°', 'iso' => '800', 'wb' => '5600K'],
                    'peripherals' => []
                ]
            ]
        ],
        [
            'id' => 'sc-202', 'projectId' => $p2Id, 'title' => 'INT. KEDAI KOPI TUA - MALAM', 'sortOrder' => 1,
            'pages' => [[
                ['id' => 'b-205', 'type' => 'SCENE_HEADING', 'content' => 'INT. KEDAI KOPI TUA - MALAM', 'linkedShotId' => null],
                ['id' => 'b-206', 'type' => 'ACTION', 'content' => 'Aroma kopi robusta pekat memenuhi ruangan berdinding kayu tua.', 'linkedShotId' => null]
            ]],
            'shots' => []
        ]
    ], JSON_UNESCAPED_UNICODE);

    // 3. Film Pendek
    $p1Id = 'proj-film-pendek';
    $p1Cover = json_encode([
        'title' => 'FILM PENDEK', 'author' => 'PENULIS NASKAH', 'basedOn' => '',
        'draft' => 'Draft 1.0 (First Draft)', 'date' => date('d F Y'),
        'contact' => "Rumah Produksi Cinexity\ncontact@cinexity.com\nHak Cipta Dilindungi",
        'logline' => 'Seorang jurnalis muda mempertaruhkan segalanya untuk mengungkap rahasia yang terkubur di masa lalu.', 'image' => null
    ], JSON_UNESCAPED_UNICODE);
    $p1Scenes = json_encode([
        [
            'id' => 'sc-101', 'projectId' => $p1Id, 'title' => 'INT. RUANG TAMU APARTEMEN - MALAM', 'sortOrder' => 0,
            'pages' => [[
                ['id' => 'b-101', 'type' => 'SCENE_HEADING', 'content' => 'INT. RUANG TAMU APARTEMEN - MALAM', 'linkedShotId' => null],
                ['id' => 'b-102', 'type' => 'ACTION', 'content' => 'Ruangan gelap hanya diterangi cahaya monitor laptop. Piring kotor bertumpuk di meja. JAM DINDING menunjukkan pukul 02:15.', 'linkedShotId' => null],
                ['id' => 'b-103', 'type' => 'ACTION', 'content' => 'RIAN (25), rambut berantakan dan mata merah, duduk membungkuk di depan laptop. Jari-jarinya berhenti mengetik.', 'linkedShotId' => null],
                ['id' => 'b-104', 'type' => 'CHARACTER', 'content' => 'RIAN', 'linkedShotId' => null],
                ['id' => 'b-105', 'type' => 'PARENTHETICAL', 'content' => '(menggumam)', 'linkedShotId' => null],
                ['id' => 'b-106', 'type' => 'DIALOGUE', 'content' => 'Tiga bulan. Tiga bulan dan aku bahkan belum menemukan satu lead pun.', 'linkedShotId' => null],
                ['id' => 'b-107', 'type' => 'ACTION', 'content' => 'Ponsel bergetar. Layar menampilkan: "NADIA - Missed Call (7)". Rian menatapnya sejenak, lalu membalikkannya.', 'linkedShotId' => null]
            ]],
            'shots' => [
                [
                    'id' => 'sh-101', 'number' => 'Shot 1A', 'type' => 'Wide Shot (WS)',
                    'camera' => 'Sony FX3', 'lens' => '24mm f/1.4', 'location' => 'Apartemen Set',
                    'image' => 'assets/images/shot4_silhouette.jpg', 'description' => 'Establishing - ruangan gelap, cahaya monitor satu-satunya.',
                    'specs' => ['resolution' => '4K DCI', 'fps' => '24fps', 'shutter' => '180°', 'iso' => '800', 'wb' => '4300K'],
                    'peripherals' => []
                ],
                [
                    'id' => 'sh-102', 'number' => 'Shot 1B', 'type' => 'Close Up (CU)',
                    'camera' => 'Sony FX3', 'lens' => '50mm f/1.4', 'location' => 'Apartemen Set',
                    'image' => 'assets/images/shot1_closeup.jpg', 'description' => 'CU wajah Rian, pantulan monitor di matanya.',
                    'specs' => ['resolution' => '4K DCI', 'fps' => '24fps', 'shutter' => '180°', 'iso' => '800', 'wb' => '4300K'],
                    'peripherals' => []
                ]
            ]
        ],
        [
            'id' => 'sc-102', 'projectId' => $p1Id, 'title' => 'EXT. TAMAN KOTA - PAGI', 'sortOrder' => 1,
            'pages' => [[
                ['id' => 'b-108', 'type' => 'SCENE_HEADING', 'content' => 'EXT. TAMAN KOTA - PAGI', 'linkedShotId' => null],
                ['id' => 'b-109', 'type' => 'ACTION', 'content' => 'Matahari pagi menyinari taman yang sepi. Embun menetes dari daun pepohonan rindang.', 'linkedShotId' => null],
                ['id' => 'b-110', 'type' => 'ACTION', 'content' => 'Rian duduk di bangku taman, memegang dua cangkir kopi. Dia gelisah memeriksa jam tangannya.', 'linkedShotId' => null],
                ['id' => 'b-111', 'type' => 'ACTION', 'content' => 'NADIA (24), mengenakan jaket denim dengan tas selempang, berjalan mendekat. Langkahnya ragu.', 'linkedShotId' => null],
                ['id' => 'b-112', 'type' => 'CHARACTER', 'content' => 'NADIA', 'linkedShotId' => null],
                ['id' => 'b-113', 'type' => 'DIALOGUE', 'content' => 'Aku hampir tidak datang.', 'linkedShotId' => null],
                ['id' => 'b-114', 'type' => 'CHARACTER', 'content' => 'RIAN', 'linkedShotId' => null],
                ['id' => 'b-115', 'type' => 'PARENTHETICAL', 'content' => '(berdiri, gugup)', 'linkedShotId' => null],
                ['id' => 'b-116', 'type' => 'DIALOGUE', 'content' => 'Tapi kamu datang. Itu yang paling penting buatku, Nad.', 'linkedShotId' => null]
            ]],
            'shots' => [
                [
                    'id' => 'sh-103', 'number' => 'Shot 2A', 'type' => 'Establishing Shot',
                    'camera' => 'Sony FX3', 'lens' => '16mm f/1.4', 'location' => 'Taman Kota',
                    'image' => 'assets/images/shot2_sketch.jpg', 'description' => 'Wide establishing taman pagi, atmosfer tenang dengan cahaya lembut.',
                    'specs' => ['resolution' => '4K DCI', 'fps' => '24fps', 'shutter' => '180°', 'iso' => '800', 'wb' => '4300K'],
                    'peripherals' => []
                ]
            ]
        ]
    ], JSON_UNESCAPED_UNICODE);

    // 4. nizar
    $p3Id = 'proj-nizar-project';
    $p3Cover = json_encode([
        'title' => 'NIZAR', 'author' => 'NIZAR NURFALAH', 'basedOn' => '',
        'draft' => "Director's Cut v1.0", 'date' => date('d F Y'),
        'contact' => "Rumah Produksi Cinexity\nnizar@cinexity.com\nHak Cipta Dilindungi",
        'logline' => 'Perjalanan kreatif sutradara muda menyatukan visi artistik dalam sinema kontemporer.', 'image' => null
    ], JSON_UNESCAPED_UNICODE);
    $p3Scenes = json_encode([
        [
            'id' => 'sc-301', 'projectId' => $p3Id, 'title' => 'INT. STUDIO EDITING - MALAM', 'sortOrder' => 0,
            'pages' => [[
                ['id' => 'b-301', 'type' => 'SCENE_HEADING', 'content' => 'INT. STUDIO EDITING - MALAM', 'linkedShotId' => null],
                ['id' => 'b-302', 'type' => 'ACTION', 'content' => 'Timeline video berputar di layar preview. Gelombang audio bergerak harmonis.', 'linkedShotId' => null],
                ['id' => 'b-303', 'type' => 'CHARACTER', 'content' => 'NIZAR', 'linkedShotId' => null],
                ['id' => 'b-304', 'type' => 'DIALOGUE', 'content' => 'Potongan adegan ini harus tepat jatuh di ketukan bass kedua.', 'linkedShotId' => null]
            ]],
            'shots' => [
                [
                    'id' => 'sh-301', 'number' => 'Shot 1A', 'type' => 'Close Up (CU)',
                    'camera' => 'Sony FX3', 'lens' => '50mm f/1.4', 'location' => 'Studio Editing',
                    'image' => 'assets/images/shot4_silhouette.jpg', 'description' => 'Tangan menggerakkan mouse dan shortcut keyboard mekanikal.',
                    'specs' => ['resolution' => '4K DCI', 'fps' => '24fps', 'shutter' => '180°', 'iso' => '800', 'wb' => '4300K'],
                    'peripherals' => []
                ]
            ]
        ]
    ], JSON_UNESCAPED_UNICODE);

    $stmt = $pdo->prepare("INSERT INTO `projects` (`id`, `title`, `category`, `genre`, `format`, `status`, `pinned`, `cover_json`, `created_at`, `updated_at`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE `title`=VALUES(`title`)");
    $stmtSc = $pdo->prepare("INSERT INTO `project_scenes` (`project_id`, `scenes_json`, `updated_at`) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE `scenes_json`=VALUES(`scenes_json`)");

    $items = [
        [$p0Id, 'project film pendek', 'film', 'Drama', 'Short Film (16:9)', 'draft', 0, $p0Cover, $now - 3600000, $now, $p0Scenes],
        [$p2Id, 'film pendek nihh', 'film', 'Drama', 'Short Film (16:9)', 'draft', 0, $p2Cover, $now - 7200000, $now - 3600000, $p2Scenes],
        [$p1Id, 'Film Pendek', 'film', 'Drama', 'Short Film (16:9)', 'draft', 1, $p1Cover, $now - 14400000, $now - 7200000, $p1Scenes],
        [$p3Id, 'nizar', 'film', 'Drama', 'Short Film (16:9)', 'draft', 0, $p3Cover, $now - 21600000, $now - 10800000, $p3Scenes]
    ];

    foreach ($items as $it) {
        $stmt->execute([$it[0], $it[1], $it[2], $it[3], $it[4], $it[5], $it[6], $it[7], $it[8], $it[9]]);
        $stmtSc->execute([$it[0], $it[10], $it[9]]);
    }
}
