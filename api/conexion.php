<?php
// Permitir solicitudes desde cualquier origen (CORS)
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");

if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

$base_datos = "petmatch";
$hosts = [
    ['host' => '127.0.0.1', 'port' => 3306],
    ['host' => 'localhost', 'port' => 3306]
];
$passwords = ["", "root"];

$conexion = null;
foreach ($hosts as $h) {
    foreach ($passwords as $pwd) {
        try {
            $conn = @new mysqli($h['host'], "root", $pwd, $base_datos, $h['port']);
            if (!$conn->connect_error) {
                $conexion = $conn;
                break 2;
            }
        } catch (Throwable $e) {
            // continuar probando siguiente host/contraseña
        }
    }
}

if (!$conexion || $conexion->connect_error) {
    error_log("Error de conexión MySQL: " . ($conexion ? $conexion->connect_error : 'Host inaccesible'));
    http_response_code(500);
    header("Content-Type: application/json; charset=UTF-8");
    echo json_encode(["exito" => false, "error" => "No se pudo conectar a la base de datos MySQL en XAMPP", "db_offline" => true]);
    exit();
}

$conexion->set_charset("utf8mb4");
?>