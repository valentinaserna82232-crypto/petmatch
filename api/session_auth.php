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
    if ($origin === '' || in_array($origin, petmatch_allowed_origins(), true)) {
        return true;
    }

    $forwardedProto = $_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '';
    $scheme = $forwardedProto !== ''
        ? trim(explode(',', $forwardedProto)[0])
        : ((!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http');
    $host = $_SERVER['HTTP_HOST'] ?? '';
    return $host !== '' && hash_equals($scheme . '://' . $host, $origin);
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

function petmatch_token_secret() {
    return petmatch_env('PETMATCH_TOKEN_SECRET', petmatch_env('ADMIN_TOKEN_SECRET', 'petmatch-development-secret-change-me'));
}

function petmatch_base64url_encode($value) {
    return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
}

function petmatch_base64url_decode($value) {
    $padding = strlen($value) % 4;
    if ($padding > 0) {
        $value .= str_repeat('=', 4 - $padding);
    }
    return base64_decode(strtr($value, '-_', '+/'), true);
}

function petmatch_start_session() {
    global $petmatchSessionCleared;
    $petmatchSessionCleared = false;
    $_SESSION = [];

    $token = $_COOKIE['petmatch_auth'] ?? '';
    if ($token !== '' && substr_count($token, '.') === 1) {
        [$encodedPayload, $encodedSignature] = explode('.', $token, 2);
        $expectedSignature = petmatch_base64url_encode(hash_hmac('sha256', $encodedPayload, petmatch_token_secret(), true));
        $payloadJson = petmatch_base64url_decode($encodedPayload);
        if ($payloadJson !== false && hash_equals($expectedSignature, $encodedSignature)) {
            $payload = json_decode($payloadJson, true);
            if (is_array($payload) && intval($payload['exp'] ?? 0) >= time()) {
                $_SESSION = [
                    'user_id' => intval($payload['user_id'] ?? 0),
                    'last_activity' => intval($payload['last_activity'] ?? time()),
                    'csrf_token' => (string)($payload['csrf_token'] ?? '')
                ];
            }
        }
    }

    static $registered = false;
    if (!$registered) {
        register_shutdown_function('petmatch_persist_session');
        $registered = true;
    }
}

function petmatch_reset_session() {
    global $petmatchSessionCleared;
    $_SESSION = [];
    $petmatchSessionCleared = true;
}

function petmatch_persist_session() {
    global $petmatchSessionCleared;
    $forwardedProto = $_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '';
    $secure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || trim(explode(',', $forwardedProto)[0]) === 'https';
    $options = [
        'expires' => time() + 43200,
        'path' => '/',
        'secure' => $secure,
        'httponly' => true,
        'samesite' => 'Lax'
    ];

    if (!empty($_SESSION['user_id']) && !empty($_SESSION['csrf_token']) && empty($petmatchSessionCleared)) {
        $payload = [
            'user_id' => intval($_SESSION['user_id']),
            'last_activity' => intval($_SESSION['last_activity'] ?? time()),
            'csrf_token' => (string)$_SESSION['csrf_token'],
            'exp' => time() + 43200
        ];
        $encodedPayload = petmatch_base64url_encode(json_encode($payload));
        $signature = petmatch_base64url_encode(hash_hmac('sha256', $encodedPayload, petmatch_token_secret(), true));
        setcookie('petmatch_auth', $encodedPayload . '.' . $signature, $options);
        return;
    }

    if (!empty($petmatchSessionCleared)) {
        $options['expires'] = time() - 42000;
        setcookie('petmatch_auth', '', $options);
    }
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
        petmatch_reset_session();
        return null;
    }

    $lastActivity = isset($_SESSION['last_activity']) ? intval($_SESSION['last_activity']) : 0;
    if ($lastActivity > 0 && time() - $lastActivity > 43200) {
        $_SESSION = [];
        petmatch_reset_session();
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
