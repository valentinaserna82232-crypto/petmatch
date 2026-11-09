<?php

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With, X-Usuario-Id");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(200);
    exit();
}

$host = "mysql-385c1c7b-petmatch.g.aivencloud.com";
$port = 26590;
$user = "avnadmin";
$password = "AVNS_QgiLcsMBXd0HF5x-G2L";
$database = "defaultdb";

$ca = __DIR__ . "/ca.pem";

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
        "error" => "No se pudo conectar a Aiven",
        "detalle" => $connectError
    ]);

    exit();
}

$conexion->set_charset("utf8mb4");

?>