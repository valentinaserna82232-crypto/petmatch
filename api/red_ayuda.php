<?php
header('Content-Type: application/json; charset=UTF-8');
require_once __DIR__ . '/session_auth.php';
require_once __DIR__ . '/conexion.php';

if ($conexion->connect_error) {
    http_response_code(500);
    echo json_encode(['exito' => false, 'mensaje' => 'No se pudo conectar con la base de datos.']);
    exit();
}

$createTable = "CREATE TABLE IF NOT EXISTS red_ayuda (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    nombre VARCHAR(160) NOT NULL,
    categoria VARCHAR(40) NOT NULL,
    descripcion TEXT NOT NULL,
    direccion VARCHAR(255) NOT NULL,
    barrio_vereda VARCHAR(160) DEFAULT NULL,
    municipio VARCHAR(120) NOT NULL,
    departamento VARCHAR(120) NOT NULL,
    telefono VARCHAR(40) DEFAULT NULL,
    whatsapp VARCHAR(20) DEFAULT NULL,
    correo VARCHAR(150) DEFAULT NULL,
    horarios VARCHAR(255) DEFAULT NULL,
    tipo_atencion VARCHAR(80) DEFAULT NULL,
    sitio_web VARCHAR(500) DEFAULT NULL,
    fuente_verificacion VARCHAR(1000) DEFAULT NULL,
    lat DECIMAL(10,7) DEFAULT NULL,
    lng DECIMAL(10,7) DEFAULT NULL,
    imagen VARCHAR(1000) DEFAULT NULL,
    servicios TEXT DEFAULT NULL,
    disponible TINYINT(1) NOT NULL DEFAULT 1,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    dedupe_key CHAR(64) NOT NULL,
    creado_por INT DEFAULT NULL,
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_red_ayuda_dedupe (dedupe_key),
    KEY idx_red_ayuda_categoria_activo (categoria, activo),
    KEY idx_red_ayuda_municipio (municipio),
    CONSTRAINT fk_red_ayuda_creado_por FOREIGN KEY (creado_por) REFERENCES usuarios (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";

if (!$conexion->query($createTable)) {
    http_response_code(500);
    error_log('PetMatch help network table setup failed: ' . $conexion->error);
    echo json_encode(['exito' => false, 'mensaje' => 'No se pudo preparar el almacenamiento de Red de Ayuda.']);
    exit();
}

$columnResult = $conexion->query('SHOW COLUMNS FROM red_ayuda');
if (!$columnResult) {
    http_response_code(500);
    error_log('PetMatch help network schema check failed: ' . $conexion->error);
    echo json_encode(['exito' => false, 'mensaje' => 'No se pudo verificar el almacenamiento de Red de Ayuda.']);
    exit();
}

$columns = [];
while ($column = $columnResult->fetch_assoc()) {
    $columns[$column['Field']] = $column;
}
$columnResult->free();

$missingColumns = [
    'whatsapp' => 'ALTER TABLE red_ayuda ADD COLUMN whatsapp VARCHAR(20) DEFAULT NULL',
    'tipo_atencion' => 'ALTER TABLE red_ayuda ADD COLUMN tipo_atencion VARCHAR(80) DEFAULT NULL',
    'sitio_web' => 'ALTER TABLE red_ayuda ADD COLUMN sitio_web VARCHAR(500) DEFAULT NULL',
    'fuente_verificacion' => 'ALTER TABLE red_ayuda ADD COLUMN fuente_verificacion VARCHAR(1000) DEFAULT NULL'
];
foreach ($missingColumns as $columnName => $alterSql) {
    if (!isset($columns[$columnName]) && !$conexion->query($alterSql)) {
        http_response_code(500);
        error_log('PetMatch help network migration failed: ' . $conexion->error);
        echo json_encode(['exito' => false, 'mensaje' => 'No se pudo actualizar el almacenamiento de Red de Ayuda.']);
        exit();
    }
}

$coordinateChanges = [];
if (isset($columns['lat']) && $columns['lat']['Null'] !== 'YES') {
    $coordinateChanges[] = 'MODIFY lat DECIMAL(10,7) DEFAULT NULL';
}
if (isset($columns['lng']) && $columns['lng']['Null'] !== 'YES') {
    $coordinateChanges[] = 'MODIFY lng DECIMAL(10,7) DEFAULT NULL';
}
if ($coordinateChanges && !$conexion->query('ALTER TABLE red_ayuda ' . implode(', ', $coordinateChanges))) {
    http_response_code(500);
    error_log('PetMatch help network coordinate migration failed: ' . $conexion->error);
    echo json_encode(['exito' => false, 'mensaje' => 'No se pudo actualizar el almacenamiento de Red de Ayuda.']);
    exit();
}

function red_ayuda_error($status, $message) {
    http_response_code($status);
    echo json_encode(['exito' => false, 'mensaje' => $message], JSON_UNESCAPED_UNICODE);
    exit();
}

function red_ayuda_row($row) {
    return [
        'id' => (int)$row['id'],
        'nombre' => $row['nombre'],
        'categoria' => $row['categoria'],
        'descripcion' => $row['descripcion'],
        'direccion' => $row['direccion'],
        'barrio_vereda' => $row['barrio_vereda'] ?? '',
        'municipio' => $row['municipio'],
        'departamento' => $row['departamento'],
        'telefono' => $row['telefono'] ?? '',
        'whatsapp' => $row['whatsapp'] ?? '',
        'correo' => $row['correo'] ?? '',
        'horarios' => $row['horarios'] ?? '',
        'tipo_atencion' => $row['tipo_atencion'] ?? '',
        'sitio_web' => $row['sitio_web'] ?? '',
        'fuente_verificacion' => $row['fuente_verificacion'] ?? '',
        'lat' => $row['lat'] === null ? null : (float)$row['lat'],
        'lng' => $row['lng'] === null ? null : (float)$row['lng'],
        'imagen' => $row['imagen'] ?? '',
        'servicios' => $row['servicios'] ?? '',
        'disponible' => (bool)$row['disponible'],
        'activo' => (bool)$row['activo']
    ];
}

function red_ayuda_flag($value, $default) {
    if ($value === null) {
        return $default;
    }
    if ($value === true || $value === 1 || $value === '1' || $value === 'true') {
        return 1;
    }
    if ($value === false || $value === 0 || $value === '0' || $value === 'false') {
        return 0;
    }
    return null;
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'GET') {
    $administrar = isset($_GET['admin']) && $_GET['admin'] === '1';
    if ($administrar) {
        petmatch_require_admin($conexion);
    }

    $sql = 'SELECT * FROM red_ayuda' . ($administrar ? '' : ' WHERE activo = 1') . ' ORDER BY nombre ASC';
    $result = $conexion->query($sql);
    if (!$result) {
        http_response_code(500);
        echo json_encode(['exito' => false, 'mensaje' => 'No se pudieron consultar los establecimientos.']);
        exit();
    }

    $lugares = [];
    while ($row = $result->fetch_assoc()) {
        $lugares[] = red_ayuda_row($row);
    }
    echo json_encode($lugares, JSON_UNESCAPED_UNICODE);
    exit();
}

if ($method !== 'POST') {
    red_ayuda_error(405, 'Método no permitido.');
}

$administrador = petmatch_require_admin($conexion);
petmatch_require_csrf();
$input = json_decode(file_get_contents('php://input'), true);
if (!is_array($input)) {
    red_ayuda_error(400, 'La solicitud no tiene un formato válido.');
}

$action = isset($input['action']) && is_string($input['action']) ? $input['action'] : '';
$id = isset($input['id']) ? filter_var($input['id'], FILTER_VALIDATE_INT) : false;

if ($action === 'eliminar') {
    if (!$id || $id < 1) {
        red_ayuda_error(400, 'El establecimiento indicado no es válido.');
    }
    $stmt = $conexion->prepare('DELETE FROM red_ayuda WHERE id = ?');
    if (!$stmt) {
        red_ayuda_error(500, 'No se pudo preparar la eliminación del establecimiento.');
    }
    $stmt->bind_param('i', $id);
    if (!$stmt->execute()) {
        $stmt->close();
        red_ayuda_error(500, 'No se pudo eliminar el establecimiento.');
    }
    $eliminado = $stmt->affected_rows > 0;
    $stmt->close();
    if (!$eliminado) {
        red_ayuda_error(404, 'El establecimiento ya no existe.');
    }
    echo json_encode(['exito' => true, 'mensaje' => 'Establecimiento eliminado.'], JSON_UNESCAPED_UNICODE);
    exit();
}

if ($action === 'visibilidad') {
    if (!$id || $id < 1) {
        red_ayuda_error(400, 'El establecimiento indicado no es válido.');
    }
    $activo = red_ayuda_flag($input['activo'] ?? null, null);
    if ($activo === null) {
        red_ayuda_error(400, 'El estado de visibilidad no es válido.');
    }
    $stmt = $conexion->prepare('UPDATE red_ayuda SET activo = ? WHERE id = ?');
    if (!$stmt) {
        red_ayuda_error(500, 'No se pudo preparar la actualización de visibilidad.');
    }
    $stmt->bind_param('ii', $activo, $id);
    if (!$stmt->execute()) {
        $stmt->close();
        red_ayuda_error(500, 'No se pudo actualizar la visibilidad del establecimiento.');
    }
    $stmt->close();
    echo json_encode(['exito' => true, 'mensaje' => 'Visibilidad actualizada.'], JSON_UNESCAPED_UNICODE);
    exit();
}

if (!in_array($action, ['crear', 'actualizar'], true)) {
    red_ayuda_error(400, 'La acción solicitada no es válida.');
}

$nombre = isset($input['nombre']) && is_string($input['nombre']) ? trim($input['nombre']) : '';
$categoria = isset($input['categoria']) && is_string($input['categoria']) ? trim($input['categoria']) : '';
$descripcion = isset($input['descripcion']) && is_string($input['descripcion']) ? trim($input['descripcion']) : '';
$direccion = isset($input['direccion']) && is_string($input['direccion']) ? trim($input['direccion']) : '';
$barrioVereda = isset($input['barrio_vereda']) && is_string($input['barrio_vereda']) ? trim($input['barrio_vereda']) : '';
$municipio = isset($input['municipio']) && is_string($input['municipio']) ? trim($input['municipio']) : '';
$departamento = isset($input['departamento']) && is_string($input['departamento']) ? trim($input['departamento']) : '';
$telefono = isset($input['telefono']) && is_string($input['telefono']) ? trim($input['telefono']) : '';
$whatsapp = isset($input['whatsapp']) && is_string($input['whatsapp']) ? trim($input['whatsapp']) : '';
$correo = isset($input['correo']) && is_string($input['correo']) ? trim($input['correo']) : '';
$horarios = isset($input['horarios']) && is_string($input['horarios']) ? trim($input['horarios']) : '';
$tipoAtencion = isset($input['tipo_atencion']) && is_string($input['tipo_atencion']) ? trim($input['tipo_atencion']) : '';
$sitioWeb = isset($input['sitio_web']) && is_string($input['sitio_web']) ? trim($input['sitio_web']) : '';
$fuenteVerificacion = isset($input['fuente_verificacion']) && is_string($input['fuente_verificacion']) ? trim($input['fuente_verificacion']) : '';
$imagen = isset($input['imagen']) && is_string($input['imagen']) ? trim($input['imagen']) : '';
$servicios = isset($input['servicios']) && is_string($input['servicios']) ? trim($input['servicios']) : '';
$latProvided = array_key_exists('lat', $input) && $input['lat'] !== null && $input['lat'] !== '';
$lngProvided = array_key_exists('lng', $input) && $input['lng'] !== null && $input['lng'] !== '';
$lat = $latProvided && is_numeric($input['lat']) ? (float)$input['lat'] : null;
$lng = $lngProvided && is_numeric($input['lng']) ? (float)$input['lng'] : null;
$categoriasPermitidas = ['fundacion', 'veterinaria', 'hogar_paso', 'refugio', 'policia_ambiental', 'gelma', 'centro_atencion', 'otros'];

if (
    $nombre === '' || strlen($nombre) > 160 ||
    !in_array($categoria, $categoriasPermitidas, true) ||
    $descripcion === '' || strlen($descripcion) > 12000 ||
    strlen($direccion) > 255 ||
    $municipio === '' || strlen($municipio) > 120 ||
    $departamento === '' || strlen($departamento) > 120
) {
    red_ayuda_error(400, 'Completa el nombre, categoría, descripción, municipio y departamento.');
}
if ($latProvided !== $lngProvided || ($latProvided && (!is_numeric($input['lat']) || !is_numeric($input['lng']))) ||
    ($lat !== null && ($lat < -90 || $lat > 90 || $lng < -180 || $lng > 180))) {
    red_ayuda_error(400, 'Ingresa ambas coordenadas y verifica que estén dentro de un rango válido.');
}
if ($correo !== '' && (!filter_var($correo, FILTER_VALIDATE_EMAIL) || strlen($correo) > 150)) {
    red_ayuda_error(400, 'El correo electrónico no tiene un formato válido.');
}
if (strlen($telefono) > 40 || strlen($whatsapp) > 20 || strlen($barrioVereda) > 160 ||
    strlen($horarios) > 255 || strlen($tipoAtencion) > 80 || strlen($sitioWeb) > 500 ||
    strlen($fuenteVerificacion) > 1000 || strlen($imagen) > 1000 || strlen($servicios) > 12000) {
    red_ayuda_error(400, 'Uno o más campos superan la longitud permitida.');
}
if ($whatsapp !== '' && !preg_match('/^\+?[0-9\s().-]{7,20}$/', $whatsapp)) {
    red_ayuda_error(400, 'El número de WhatsApp no tiene un formato válido.');
}
if ($sitioWeb !== '' && (!filter_var($sitioWeb, FILTER_VALIDATE_URL) || !preg_match('/^https?:\/\//i', $sitioWeb))) {
    red_ayuda_error(400, 'El sitio web o red social debe ser una URL HTTP o HTTPS válida.');
}
if ($fuenteVerificacion !== '' && (!filter_var($fuenteVerificacion, FILTER_VALIDATE_URL) || !preg_match('/^https?:\/\//i', $fuenteVerificacion))) {
    red_ayuda_error(400, 'La fuente de verificación debe ser una URL HTTP o HTTPS válida.');
}

$disponible = red_ayuda_flag($input['disponible'] ?? null, 1);
$activo = red_ayuda_flag($input['activo'] ?? null, 1);
if ($disponible === null || $activo === null) {
    red_ayuda_error(400, 'El estado del establecimiento no es válido.');
}
if ($imagen !== '' && !preg_match('/^(https?:\/\/|\/)/i', $imagen)) {
    red_ayuda_error(400, 'La imagen debe ser una URL válida o una ruta local del servidor.');
}

$normalizar = function ($value) {
    $value = trim(preg_replace('/\s+/', ' ', $value));
    return function_exists('mb_strtolower') ? mb_strtolower($value, 'UTF-8') : strtolower($value);
};
$dedupeKey = hash('sha256', implode('|', [
    $normalizar($nombre),
    $normalizar($direccion),
    $normalizar($municipio),
    $normalizar($departamento)
]));

$checkDuplicate = $conexion->prepare('SELECT id FROM red_ayuda WHERE dedupe_key = ? AND id <> ? LIMIT 1');
if (!$checkDuplicate) {
    red_ayuda_error(500, 'No se pudo verificar si el establecimiento ya está registrado.');
}
$checkId = ($action === 'actualizar' && $id) ? $id : 0;
$checkDuplicate->bind_param('si', $dedupeKey, $checkId);
if (!$checkDuplicate->execute()) {
    $checkDuplicate->close();
    red_ayuda_error(500, 'No se pudo verificar si el establecimiento ya está registrado.');
}
$duplicate = $checkDuplicate->get_result()->num_rows > 0;
$checkDuplicate->close();
if ($duplicate) {
    red_ayuda_error(409, 'Ya existe un establecimiento con ese nombre y ubicación.');
}

if ($action === 'crear') {
    $stmt = $conexion->prepare('INSERT INTO red_ayuda (nombre, categoria, descripcion, direccion, barrio_vereda, municipio, departamento, telefono, whatsapp, correo, horarios, tipo_atencion, sitio_web, fuente_verificacion, lat, lng, imagen, servicios, disponible, activo, dedupe_key, creado_por) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    if (!$stmt) {
        red_ayuda_error(500, 'No se pudo preparar el registro del establecimiento.');
    }
    $stmt->bind_param(
        'ssssssssssssssddssiisi',
        $nombre, $categoria, $descripcion, $direccion, $barrioVereda, $municipio, $departamento,
        $telefono, $whatsapp, $correo, $horarios, $tipoAtencion, $sitioWeb, $fuenteVerificacion,
        $lat, $lng, $imagen, $servicios, $disponible, $activo, $dedupeKey, $administrador['id']
    );
} else {
    if (!$id || $id < 1) {
        red_ayuda_error(400, 'El establecimiento indicado no es válido.');
    }
    $stmt = $conexion->prepare('UPDATE red_ayuda SET nombre = ?, categoria = ?, descripcion = ?, direccion = ?, barrio_vereda = ?, municipio = ?, departamento = ?, telefono = ?, whatsapp = ?, correo = ?, horarios = ?, tipo_atencion = ?, sitio_web = ?, fuente_verificacion = ?, lat = ?, lng = ?, imagen = ?, servicios = ?, disponible = ?, activo = ?, dedupe_key = ? WHERE id = ?');
    if (!$stmt) {
        red_ayuda_error(500, 'No se pudo preparar la actualización del establecimiento.');
    }
    $stmt->bind_param(
        'ssssssssssssssddssiisi',
        $nombre, $categoria, $descripcion, $direccion, $barrioVereda, $municipio, $departamento,
        $telefono, $whatsapp, $correo, $horarios, $tipoAtencion, $sitioWeb, $fuenteVerificacion,
        $lat, $lng, $imagen, $servicios, $disponible, $activo, $dedupeKey, $id
    );
}

if (!$stmt->execute()) {
    $errorCode = $stmt->errno;
    $error = $errorCode === 1062
        ? 'Ya existe un establecimiento con ese nombre y ubicación.'
        : 'No se pudo guardar el establecimiento.';
    $stmt->close();
    red_ayuda_error($errorCode === 1062 ? 409 : 500, $error);
}
$stmt->close();
echo json_encode(['exito' => true, 'mensaje' => 'Establecimiento guardado correctamente.'], JSON_UNESCAPED_UNICODE);
?>
