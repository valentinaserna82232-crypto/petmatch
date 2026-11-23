<?php
require_once __DIR__ . '/env.php';

function petmatch_allowed_origins() {
    $localOrigins = [
        'http://localhost:4200',
        'http://127.0.0.1:4200',
        'http://localhost:8100',
        'http://127.0.0.1:8100'
    ];
    $configuredOrigins = petmatch_env('PETMATCH_ALLOWED_ORIGINS');
    if (trim($configuredOrigins) !== '') {
        $localOrigins = array_merge($localOrigins, array_map('trim', explode(',', $configuredOrigins)));
    }
    return $localOrigins;
}

function petmatch_origin_is_allowed($origin) {
    return $origin === '' || in_array($origin, petmatch_allowed_origins(), true);
}

function petmatch_send_cors_headers() {
    header('Cache-Control: no-store, private');
    header('Pragma: no-cache');
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin !== '' && petmatch_origin_is_allowed($origin)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Access-Control-Allow-Credentials: true');
        header('Vary: Origin');
    }

    header('Access-Control-Allow-Headers: Content-Type, X-Requested-With, X-CSRF-Token');
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
}

function petmatch_start_session() {
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off'),
        'httponly' => true,
        'samesite' => 'Lax'
    ]);
    session_start();
}

function petmatch_current_user(mysqli $conexion) {
    $userId = isset($_SESSION['user_id']) ? intval($_SESSION['user_id']) : 0;
    if ($userId <= 0) {
        return null;
    }

    $stmt = $conexion->prepare('SELECT id, nombre, apellido, correo, telefono, ciudad, rol FROM usuarios WHERE id = ? LIMIT 1');
    if (!$stmt) {
        return null;
    }
    $stmt->bind_param('i', $userId);
    if (!$stmt->execute()) {
        $stmt->close();
        return null;
    }
    $user = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$user) {
        $_SESSION = [];
        session_regenerate_id(true);
        return null;
    }

    $lastActivity = isset($_SESSION['last_activity']) ? intval($_SESSION['last_activity']) : 0;
    if ($lastActivity > 0 && time() - $lastActivity > 43200) {
        $_SESSION = [];
        session_regenerate_id(true);
        return null;
    }

    $_SESSION['last_activity'] = time();
    $user['id'] = intval($user['id']);
    return $user;
}

function petmatch_is_admin($user) {
    return $user && in_array($user['rol'], ['admin', 'administrador'], true);
}

function petmatch_create_csrf_token() {
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function petmatch_require_csrf() {
    $provided = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    $expected = $_SESSION['csrf_token'] ?? '';
    if ($expected === '' || $provided === '' || !hash_equals($expected, $provided)) {
        http_response_code(403);
        echo json_encode(['exito' => false, 'mensaje' => 'La sesión de seguridad expiró. Recarga e inténtalo de nuevo.']);
        exit();
    }
}

function petmatch_require_user(mysqli $conexion) {
    $user = petmatch_current_user($conexion);
    if (!$user) {
        http_response_code(401);
        echo json_encode(['exito' => false, 'mensaje' => 'Debes iniciar sesión para continuar.']);
        exit();
    }
    return $user;
}

function petmatch_require_admin(mysqli $conexion) {
    $user = petmatch_require_user($conexion);
    if (!petmatch_is_admin($user)) {
        http_response_code(403);
        echo json_encode(['exito' => false, 'mensaje' => 'Solo un administrador autorizado puede realizar esta operación.']);
        exit();
    }
    return $user;
}

define('PETMATCH_SESSION_AUTH_LOADED', true);
petmatch_send_cors_headers();
$requestMethod = $_SERVER['REQUEST_METHOD'] ?? '';
if ($requestMethod === 'OPTIONS') {
    http_response_code(204);
    exit();
}
if (in_array($requestMethod, ['POST', 'PUT', 'PATCH', 'DELETE'], true)
    && !petmatch_origin_is_allowed($_SERVER['HTTP_ORIGIN'] ?? '')) {
    http_response_code(403);
    header('Content-Type: application/json; charset=UTF-8');
    echo json_encode(['exito' => false, 'mensaje' => 'Origen de solicitud no permitido.']);
    exit();
}
petmatch_start_session();
