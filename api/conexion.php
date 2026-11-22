<?php
require_once __DIR__ . '/env.php';

if (!defined('PETMATCH_SESSION_AUTH_LOADED')) {
    header("Access-Control-Allow-Origin: *");
    header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With, X-Usuario-Id");
    header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
}

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(200);
    exit();
}

$host = petmatch_env('DB_HOST');
$port = intval(petmatch_env('DB_PORT', '0'));
$user = petmatch_env('DB_USER');
$password = petmatch_env('DB_PASSWORD');
$database = petmatch_env('DB_NAME');
$ca = petmatch_env('DB_CA_FILE', __DIR__ . DIRECTORY_SEPARATOR . 'ca.pem');

if ($host === '' || $port <= 0 || $user === '' || $password === '' || $database === '') {
    http_response_code(500);
    header("Content-Type: application/json; charset=UTF-8");
    echo json_encode(["exito" => false, "error" => "Falta configurar la conexión de base de datos en el entorno del servidor."]);
    exit();
}

$conexion = null;
$connectError = '';
$connected = false;

for ($attempt = 0; $attempt < 3; $attempt++) {
    $conexion = mysqli_init();

    mysqli_ssl_set(
        $conexion,
        NULL,
        NULL,
        $ca,
        NULL,
        NULL
    );

    try {
        $connected = $conexion->real_connect(
            $host,
            $user,
            $password,
            $database,
            $port,
            NULL,
            MYSQLI_CLIENT_SSL
        );
        $connectError = $connected ? '' : ($conexion->connect_error ?: 'Error de conexión desconocido');
    } catch (mysqli_sql_exception $e) {
        $connectError = $e->getMessage();
    }

    if ($connected) {
        break;
    }

    if ($attempt < 2) {
        usleep(250000);
    }
}

if (!$connected) {
    http_response_code(500);
    header("Content-Type: application/json; charset=UTF-8");

    echo json_encode([
        "exito" => false,
        "error" => "No se pudo conectar a la base de datos."
    ]);
    error_log('PetMatch DB connection failed: ' . $connectError);

    exit();
}

$conexion->set_charset("utf8mb4");

?>