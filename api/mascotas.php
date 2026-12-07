<?php
header("Content-Type: application/json; charset=UTF-8");
require_once __DIR__ . '/session_auth.php';
include("conexion.php");
require_once __DIR__ . '/coordinate_schema.php';
require_once __DIR__ . '/fecha_hora.php';

if ($conexion->connect_error) {
    echo json_encode(["error" => "Error de conexión a la base de datos", "db_offline" => true]);
    exit();
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$input = json_decode(file_get_contents("php://input"), true);
if (!$input) {
    $input = $_POST;
}

// Detectar si existe la tabla 'animales' (tabla principal del esquema oficial de PetMatch)
$checkAnimales = $conexion->query("SHOW TABLES LIKE 'animales'");
$hasAnimales = ($checkAnimales && $checkAnimales->num_rows > 0);

$checkMascotas = $conexion->query("SHOW TABLES LIKE 'mascotas'");
$hasMascotas = ($checkMascotas && $checkMascotas->num_rows > 0);

$checkAvistamientos = $conexion->query("SHOW TABLES LIKE 'avistamientos'");
$hasAvistamientos = ($checkAvistamientos && $checkAvistamientos->num_rows > 0);

$tablaMascotas = $hasAnimales ? 'animales' : 'mascotas';

function petmatch_normalizar_url_imagen($value) {
    $url = trim((string)$value);
    if ($url === '') {
        return $url;
    }

    $path = parse_url($url, PHP_URL_PATH);
    if (!is_string($path)) {
        $path = $url;
    }

    if (preg_match('#/(?:petmatch/)?api/uploads/(.+)$#i', $path, $matches)) {
        return '/api/uploads/' . $matches[1];
    }

    return $url;
}

function normalizarFilaMascota($row, $conexion = null) {
    // Normalizar ID
    $row['id'] = intval($row['id']);

    // Normalizar Género (sexo) sin inventar valores
    $sexoRaw = isset($row['sexo']) ? trim((string)$row['sexo']) : (isset($row['genero']) ? trim((string)$row['genero']) : '');
    if ($sexoRaw !== '') {
        $sexoVal = strtolower($sexoRaw);
        if ($sexoVal === '0' || $sexoVal === 'hembra' || $sexoVal === 'femenino' || $sexoVal === 'female') {
            $row['genero'] = 'Hembra';
        } elseif ($sexoVal === '1' || $sexoVal === 'macho' || $sexoVal === 'masculino' || $sexoVal === 'male') {
            $row['genero'] = 'Macho';
        } else {
            $row['genero'] = ucfirst($sexoVal);
        }
    } else {
        $row['genero'] = null; // No registrado en DB
    }

    // Normalizar Imagen / Foto, incluyendo registros antiguos guardados con localhost.
    $row['foto'] = petmatch_normalizar_url_imagen($row['foto'] ?? '');
    $row['imagen'] = !empty($row['foto'])
        ? $row['foto']
        : petmatch_normalizar_url_imagen($row['imagen'] ?? 'assets/shapes.svg');

    // Normalizar Ubicación
    if (empty($row['ubicacion'])) {
        $row['ubicacion'] = 'No especificada';
    }

    // Normalizar Edad sin inventar valores
    if (isset($row['edad']) && is_numeric($row['edad']) && intval($row['edad']) > 0) {
        $row['edad'] = $row['edad'] . ($row['edad'] == 1 ? ' año' : ' años');
    } elseif (!empty($row['edad']) && !is_numeric($row['edad'])) {
        $row['edad'] = trim($row['edad']);
    } else {
        $row['edad'] = null; // No registrado en DB
    }

    // Normalizar Peso sin inventar valores
    $row['peso'] = !empty($row['peso']) ? trim($row['peso']) : null;

    // Normalizar Vacunado sin inventar valores
    $row['vacunado'] = !empty($row['vacunado']) ? trim($row['vacunado']) : null;

    if (isset($row['fecha_reporte'])) {
        $row['fecha_reporte'] = petmatch_hora_colombia($row['fecha_reporte']);
    }
    if (isset($row['fecha_registro'])) {
        $row['fecha_registro'] = petmatch_hora_colombia($row['fecha_registro']);
    }

    // Normalizar usuario_id
    $row['usuario_id'] = (isset($row['usuario_id']) && $row['usuario_id'] !== null && $row['usuario_id'] !== '') ? intval($row['usuario_id']) : null;

    // Normalizar Responsable
    if (empty($row['responsable_nombre'])) {
        $row['responsable_nombre'] = ($row['usuario_id'] === null) ? 'Usuario eliminado' : 'Fundación PetMatch';
    }

    $row['es_destacado'] = isset($row['es_destacado']) ? (bool)$row['es_destacado'] : false;

    // Normalizar Estado Oficial
    $estadoActual = trim($row['estado'] ?? '');

if (empty($estadoActual) || strtolower($estadoActual) === 'disponible') {
    $estadoActual = 'Disponible para adopción';
}
    $row['estado'] = $estadoActual;

    // Normalizar Tipo de Caso
    $row['tipo_caso'] = !empty($row['tipo_caso']) ? $row['tipo_caso'] : 'adopcion_directa';

    // Contador de días activo para reportes (perdidos, encontrados, etc.)
    $fechaBase = !empty($row['fecha_reporte']) ? $row['fecha_reporte'] : (!empty($row['fecha_registro']) ? $row['fecha_registro'] : date('Y-m-d H:i:s'));
    $tsBase = strtotime($fechaBase);
    $diasTranscurridos = max(0, (int)floor((time() - $tsBase) / 86400));
    $row['dias_busqueda'] = $diasTranscurridos;
    // Eliminada la cuenta regresiva (dias_restantes) y la transición automática de 30 días,
    // porque un animal perdido/encontrado debe permanecer en ese estado a menos que se cambie explícitamente.

    return $row;
}

require_once __DIR__ . '/coincidencias_helper.php';

switch ($method) {
    case 'GET':
        $action = isset($_GET['action']) ? trim($_GET['action']) : '';
        if ($action === 'estadisticas') {
            require __DIR__ . '/estadisticas.php';
            exit();
        }

        $id = isset($_GET['id']) ? intval($_GET['id']) : 0;
        $especie = isset($_GET['especie']) ? trim($_GET['especie']) : '';
        $busqueda = isset($_GET['q']) ? trim($_GET['q']) : '';
        $filtroEstado = isset($_GET['estado']) ? trim($_GET['estado']) : '';

        if ($id > 0) {
            if ($hasAnimales) {
                $stmt = $conexion->prepare("SELECT a.*, u.nombre as responsable_nombre, u.telefono as responsable_contacto FROM animales a LEFT JOIN usuarios u ON a.usuario_id = u.id WHERE a.id = ?");
            } else {
                $stmt = $conexion->prepare("SELECT * FROM mascotas WHERE id = ?");
            }
            $stmt->bind_param("i", $id);
            $stmt->execute();
            $res = $stmt->get_result()->fetch_assoc();
            if ($res) {
                $res = normalizarFilaMascota($res, $conexion);

                // Cargar historial de estados
                $historial = [];
                $stmtH = $conexion->prepare("SELECT h.*, u.nombre as nombre_usuario FROM historial_estados_animal h LEFT JOIN usuarios u ON h.usuario_id = u.id WHERE h.animal_id = ? ORDER BY h.id ASC");
                if ($stmtH) {
                    $stmtH->bind_param("i", $id);
                    $stmtH->execute();
                    $resH = $stmtH->get_result();
                    while ($rowH = $resH->fetch_assoc()) {
                        $rowH['fecha_hora'] = petmatch_hora_colombia($rowH['fecha_hora'] ?? null);
                        if (empty($rowH['nombre_usuario'])) {
                            $rowH['nombre_usuario'] = !empty($rowH['usuario_id']) ? 'Usuario eliminado' : 'Sistema';
                        }
                        $historial[] = $rowH;
                    }
                    $stmtH->close();
                }
                $res['historial'] = $historial;

                // Cargar historial de ubicaciones anteriores
                $historialUbicaciones = [];
                $stmtU = $conexion->prepare("SELECT h.*, u.nombre as nombre_usuario FROM historial_ubicaciones_animal h LEFT JOIN usuarios u ON h.usuario_id = u.id WHERE h.animal_id = ? ORDER BY h.id DESC");
                if ($stmtU) {
                    $stmtU->bind_param("i", $id);
                    $stmtU->execute();
                    $resU = $stmtU->get_result();
                    while ($rowU = $resU->fetch_assoc()) {
                        $rowU['fecha_hora'] = petmatch_hora_colombia($rowU['fecha_hora'] ?? null);
                        $rowU['id'] = intval($rowU['id']);
                        $rowU['animal_id'] = intval($rowU['animal_id']);
                        $rowU['usuario_id'] = !empty($rowU['usuario_id']) ? intval($rowU['usuario_id']) : null;
                        // Protección de privacidad comunitaria
                        $rowU['reportado_por'] = !empty($rowU['nombre_usuario']) ? 'Miembro de la comunidad' : 'Comunidad PetMatch';
                        $historialUbicaciones[] = $rowU;
                    }
                    $stmtU->close();
                }
                $res['historial_ubicaciones'] = $historialUbicaciones;
            }
            echo json_encode($res ? $res : ["mensaje" => "Mascota no encontrada"]);
            $stmt->close();
        } else {
            if ($hasAnimales) {
                $sql = "SELECT a.*, u.nombre as responsable_nombre, u.telefono as responsable_contacto FROM animales a LEFT JOIN usuarios u ON a.usuario_id = u.id WHERE 1=1";
                $prefix = "a.";
            } else {
                $sql = "SELECT * FROM mascotas WHERE 1=1";
                $prefix = "";
            }

            $params = [];
            $types = "";

            // Filtro por Estado
            if (!empty($filtroEstado) && strcasecmp($filtroEstado, 'todos') !== 0 && strcasecmp($filtroEstado, 'all') !== 0) {
                // Filtro específico solicitado
                $sql .= " AND {$prefix}estado = ?";
                $params[] = $filtroEstado;
                $types .= "s";
            } elseif (empty($filtroEstado)) {
                // Por defecto: mostrar TODOS los animales activos
                // Solo se excluyen los ya finalizados (adoptados o reunidos con propietario)
                $sql .= " AND ({$prefix}estado NOT IN ('Adoptado', 'Reunido con propietario') OR {$prefix}estado IS NULL)";
            }

            if (!empty($especie) && $especie !== 'All' && $especie !== 'Todos') {
                if (strcasecmp($especie, 'Otros') === 0) {
                    $sql .= " AND LOWER(TRIM({$prefix}especie)) NOT IN ('perro', 'gato', 'ave', 'pez')";
                } else {
                    $sql .= " AND {$prefix}especie LIKE ?";
                    $likeSpec = "%" . $especie . "%";
                    $params[] = $likeSpec;
                    $types .= "s";
                }
            }

            if (!empty($busqueda)) {
                $sql .= " AND ({$prefix}nombre LIKE ? OR {$prefix}descripcion LIKE ? OR {$prefix}raza LIKE ?)";
                $like = "%" . $busqueda . "%";
                $params[] = $like;
                $params[] = $like;
                $params[] = $like;
                $types .= "sss";
            }

            $sql .= " ORDER BY {$prefix}id DESC";

            $stmt = $conexion->prepare($sql);
            if (!empty($types)) {
                $stmt->bind_param($types, ...$params);
            }
            $stmt->execute();
            $result = $stmt->get_result();

            $mascotas = [];
            while ($row = $result->fetch_assoc()) {
                $mascotas[] = normalizarFilaMascota($row, $conexion);
            }
            echo json_encode($mascotas);
            $stmt->close();
        }
        break;

    case 'POST':
        // Acción administrativa: cambiar estado de animal con registro en historial
        $action = isset($_GET['action']) ? trim($_GET['action']) : (isset($input['action']) ? trim($input['action']) : '');
        if ($action === 'cambiar_estado') {
            $animal_id = isset($input['animal_id']) ? intval($input['animal_id']) : 0;
            $estado_nuevo = isset($input['estado_nuevo']) ? trim($input['estado_nuevo']) : '';
            $usuario_id = isset($input['usuario_id']) ? intval($input['usuario_id']) : null;
            $motivo = isset($input['motivo_observacion']) ? trim($input['motivo_observacion']) : '';

            if ($animal_id <= 0 || empty($estado_nuevo)) {
                echo json_encode(["exito" => false, "mensaje" => "Datos incompletos para cambio de estado"]);
                exit();
            }

            // Obtener animal y validar existencia
            $stmtPrev = $conexion->prepare("SELECT estado, nombre, usuario_id FROM animales WHERE id = ?");
            $stmtPrev->bind_param("i", $animal_id);
            $stmtPrev->execute();
            $prevRes = $stmtPrev->get_result()->fetch_assoc();
            $stmtPrev->close();

            if (!$prevRes) {
                http_response_code(404);
                echo json_encode(["exito" => false, "mensaje" => "Animal / Reporte no encontrado"]);
                exit();
            }

            // Validar permisos: Administrador o propietario del reporte
            $isAdmin = false;
            if ($usuario_id && $usuario_id > 0) {
                $uCheck = $conexion->query("SELECT rol FROM usuarios WHERE id = {$usuario_id}");
                if ($uCheck && $rU = $uCheck->fetch_assoc()) {
                    $isAdmin = ($rU['rol'] === 'administrador' || $rU['rol'] === 'admin');
                }
            }
            $isOwner = ($usuario_id && $usuario_id > 0 && $prevRes['usuario_id'] !== null && intval($prevRes['usuario_id']) === intval($usuario_id));

            if (!$isAdmin && !$isOwner) {
                http_response_code(403);
                echo json_encode(["exito" => false, "mensaje" => "No tienes permisos para cambiar el estado de este reporte."]);
                exit();
            }

            $estado_anterior = $prevRes ? $prevRes['estado'] : 'Desconocido';

            // Actualizar estado en animales
            $motivoNoDisp = ($estado_nuevo === 'No disponible') ? $motivo : null;
            $stmtUpd = $conexion->prepare("UPDATE animales SET estado = ?, motivo_no_disponible = ? WHERE id = ?");
            $stmtUpd->bind_param("ssi", $estado_nuevo, $motivoNoDisp, $animal_id);
            $stmtUpd->execute();
            $stmtUpd->close();

            // Insertar en historial_estados_animal
            $stmtHist = $conexion->prepare("INSERT INTO historial_estados_animal (animal_id, estado_anterior, estado_nuevo, usuario_id, motivo_observacion) VALUES (?, ?, ?, ?, ?)");
            $stmtHist->bind_param("issis", $animal_id, $estado_anterior, $estado_nuevo, $usuario_id, $motivo);
            $stmtHist->execute();
            $stmtHist->close();

            echo json_encode([
                "exito" => true,
                "mensaje" => "Estado actualizado exitosamente a: " . $estado_nuevo,
                "estado_anterior" => $estado_anterior,
                "estado_nuevo" => $estado_nuevo
            ]);
            exit();
        }

        // Acción: Verificar coincidencia con mascotas ya registradas
        if ($action === 'verificar_coincidencia') {
            $nuevo = [
                'nombre' => trim((string)($input['nombre'] ?? ($input['nombre_animal'] ?? ''))),
                'especie' => trim((string)($input['especie'] ?? '')),
                'raza' => trim((string)($input['raza'] ?? '')),
                'genero' => trim((string)($input['genero'] ?? ($input['sexo'] ?? ''))),
                'descripcion' => trim((string)($input['descripcion'] ?? '')),
                'ubicacion' => trim((string)($input['ubicacion'] ?? '')),
                'imagen' => trim((string)($input['imagen'] ?? ($input['foto'] ?? ($input['imagen_evidencia'] ?? '')))),
                'color' => trim((string)($input['color'] ?? ''))
            ];

            // Una mascota registrada puede seguir coincidiendo aunque su caso ya esté finalizado.
            $sqlCand = "SELECT a.id, a.usuario_id, a.nombre, a.especie, a.raza, a.sexo, a.estado, a.tipo_caso, a.descripcion, a.ubicacion, a.foto, a.lat, a.lng, a.fecha_reporte, a.fecha_registro, u.nombre as responsable_nombre 
                        FROM animales a 
                        LEFT JOIN usuarios u ON a.usuario_id = u.id 
                        ORDER BY a.id DESC";
            $resCand = $conexion->query($sqlCand);
            if (!$resCand) {
                http_response_code(500);
                echo json_encode(["exito" => false, "mensaje" => "No fue posible consultar las mascotas registradas."]);
                exit();
            }

            $mejorCoincidencia = null;
            $maxScore = 0;
            $motivosMejor = [];

            while ($cand = $resCand->fetch_assoc()) {
                $cand['id'] = intval($cand['id']);
                $cand['usuario_id'] = !empty($cand['usuario_id']) ? intval($cand['usuario_id']) : null;
                $eval = calcularCoincidenciaMascota($nuevo, $cand);
                if ($eval['puntaje'] >= 70 && $eval['puntaje'] > $maxScore) {
                    $maxScore = $eval['puntaje'];
                    $motivosMejor = $eval['motivos'];
                    $cand['imagen'] = !empty($cand['foto']) ? $cand['foto'] : 'assets/shapes.svg';
                    $cand['responsable_nombre'] = !empty($cand['responsable_nombre']) ? 'Usuario de la comunidad' : 'Comunidad PetMatch';
                    $mejorCoincidencia = $cand;
                }
            }

            if ($mejorCoincidencia && $maxScore >= 70) {
                echo json_encode([
                    "exito" => true,
                    "coincidencia" => true,
                    "confianza" => $maxScore,
                    "mascota_existente" => $mejorCoincidencia,
                    "motivos" => $motivosMejor,
                    "mensaje" => "Posible mascota ya registrada encontrada (" . $maxScore . "% de coincidencia)."
                ]);
            } else {
                echo json_encode([
                    "exito" => true,
                    "coincidencia" => false,
                    "confianza" => $maxScore,
                    "mensaje" => "No se encontraron coincidencias confiables."
                ]);
            }
            exit();
        }

        // Acción: Confirmar que es la misma mascota y actualizar ubicación sin crear duplicado
        if ($action === 'actualizar_ubicacion_existente') {
            $animal_id = isset($input['animal_id']) ? intval($input['animal_id']) : 0;
            $nueva_ubicacion = isset($input['nueva_ubicacion']) ? trim((string)$input['nueva_ubicacion']) : (isset($input['ubicacion']) ? trim((string)$input['ubicacion']) : '');
            $lat = isset($input['lat']) ? floatval($input['lat']) : null;
            $lng = isset($input['lng']) ? floatval($input['lng']) : null;
            $usuario_id = isset($input['usuario_id']) ? intval($input['usuario_id']) : null;
            $observacion = isset($input['observacion']) ? trim((string)$input['observacion']) : 'Actualización de ubicación por reporte comunitario';
            $nueva_foto = isset($input['imagen']) ? trim((string)$input['imagen']) : (isset($input['foto']) ? trim((string)$input['foto']) : '');
            $fechaHoy = isset($input['fecha_avistamiento']) && is_string($input['fecha_avistamiento'])
                ? trim($input['fecha_avistamiento'])
                : date('Y-m-d');
            $fechaOcurrencia = DateTimeImmutable::createFromFormat('!Y-m-d', $fechaHoy);
            $erroresFecha = DateTimeImmutable::getLastErrors();
            if (
                !$fechaOcurrencia ||
                ($erroresFecha !== false && ($erroresFecha['warning_count'] > 0 || $erroresFecha['error_count'] > 0)) ||
                $fechaOcurrencia->format('Y-m-d') !== $fechaHoy ||
                $fechaOcurrencia > new DateTimeImmutable('today')
            ) {
                http_response_code(400);
                echo json_encode(["exito" => false, "mensaje" => "Ingresa una fecha del hecho válida, que no sea futura."]);
                exit();
            }

            // Auto-crear tablas requeridas si no existen (evita error fatal si no se ejecutó migracion_mejoras.php)
            $conexion->query("CREATE TABLE IF NOT EXISTS `historial_ubicaciones_animal` (
              `id` INT(11) NOT NULL AUTO_INCREMENT,
              `animal_id` INT(11) NOT NULL,
              `usuario_id` INT(11) DEFAULT NULL,
              `ubicacion_anterior` VARCHAR(255) DEFAULT NULL,
              `ubicacion_nueva` VARCHAR(255) NOT NULL,
              `lat_anterior` DECIMAL(10,8) DEFAULT NULL,
              `lng_anterior` DECIMAL(11,8) DEFAULT NULL,
              `lat_nueva` DECIMAL(10,8) DEFAULT NULL,
              `lng_nueva` DECIMAL(11,8) DEFAULT NULL,
              `observacion` TEXT DEFAULT NULL,
              `fecha_hora` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
              PRIMARY KEY (`id`),
              KEY `animal_id` (`animal_id`),
              KEY `usuario_id` (`usuario_id`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");

            $conexion->query("CREATE TABLE IF NOT EXISTS `notificaciones` (
              `id` INT(11) NOT NULL AUTO_INCREMENT,
              `usuario_id` INT(11) NOT NULL,
              `animal_id` INT(11) DEFAULT NULL,
              `tipo` VARCHAR(50) NOT NULL DEFAULT 'ubicacion_actualizada',
              `titulo` VARCHAR(150) NOT NULL,
              `mensaje` TEXT NOT NULL,
              `ubicacion_nueva` VARCHAR(255) DEFAULT NULL,
              `fecha_hora` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
              `leida` TINYINT(1) NOT NULL DEFAULT 0,
              `datos_extra` TEXT DEFAULT NULL,
              PRIMARY KEY (`id`),
              KEY `usuario_id` (`usuario_id`),
              KEY `animal_id` (`animal_id`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");

            // Asegurar que las columnas lat/lng existan en avistamientos
            foreach ([
                'lat' => 'DECIMAL(10,8) NULL',
                'lng' => 'DECIMAL(11,8) NULL'
            ] as $columna => $tipo) {
                $columnaExiste = $conexion->query("SHOW COLUMNS FROM avistamientos LIKE '{$columna}'");
                if (!$columnaExiste || $columnaExiste->num_rows === 0) {
                    $conexion->query("ALTER TABLE avistamientos ADD COLUMN `{$columna}` {$tipo}");
                }
            }

            if ($animal_id <= 0 || empty($nueva_ubicacion)) {
                http_response_code(400);
                echo json_encode(["exito" => false, "mensaje" => "Se requiere el ID de la mascota y la nueva ubicación."]);
                exit();
            }

            foreach ([
                'lat' => 'DECIMAL(10,8) NULL',
                'lng' => 'DECIMAL(11,8) NULL'
            ] as $columna => $tipo) {
                $columnaExiste = $conexion->query("SHOW COLUMNS FROM animales LIKE '{$columna}'");
                if (!$columnaExiste || $columnaExiste->num_rows === 0) {
                    if (!$conexion->query("ALTER TABLE animales ADD COLUMN `{$columna}` {$tipo}")) {
                        http_response_code(500);
                        echo json_encode(["exito" => false, "mensaje" => "No fue posible preparar los campos de ubicación de la mascota."]);
                        exit();
                    }
                }
            }

            // Obtener animal existente
            $stmtA = $conexion->prepare("SELECT id, nombre, especie, usuario_id, ubicacion, lat, lng, estado, tipo_caso, descripcion, foto FROM animales WHERE id = ?");
            $stmtA->bind_param("i", $animal_id);
            $stmtA->execute();
            $animal = $stmtA->get_result()->fetch_assoc();
            $stmtA->close();

            if (!$animal) {
                http_response_code(404);
                echo json_encode(["exito" => false, "mensaje" => "La mascota indicada no existe en el sistema."]);
                exit();
            }

            $ubicacion_anterior = $animal['ubicacion'];
            $lat_anterior = $animal['lat'];
            $lng_anterior = $animal['lng'];
            $latRecibida = isset($input['lat']) && $input['lat'] !== '' ? floatval($input['lat']) : null;
            $lngRecibida = isset($input['lng']) && $input['lng'] !== '' ? floatval($input['lng']) : null;
            $latRecibidaValida = isset($input['lat']) && $input['lat'] !== '';
            $lngRecibidaValida = isset($input['lng']) && $input['lng'] !== '';
            $cambioLat = $latRecibidaValida && ($lat_anterior === null || round((float)$lat_anterior, 8) !== round($latRecibida, 8));
            $cambioLng = $lngRecibidaValida && ($lng_anterior === null || round((float)$lng_anterior, 8) !== round($lngRecibida, 8));

            $ubicacionCambio = $ubicacion_anterior !== $nueva_ubicacion || $cambioLat || $cambioLng;
            $lat = $latRecibidaValida ? $latRecibida : ($lat_anterior !== null ? (float)$lat_anterior : null);
            $lng = $lngRecibidaValida ? $lngRecibida : ($lng_anterior !== null ? (float)$lng_anterior : null);

            if ($usuario_id !== null && $usuario_id > 0) {
                $stmtUsuario = $conexion->prepare("SELECT id FROM usuarios WHERE id = ?");
                $stmtUsuario->bind_param("i", $usuario_id);
                $stmtUsuario->execute();
                if (!$stmtUsuario->get_result()->fetch_assoc()) {
                    $usuario_id = null;
                }
                $stmtUsuario->close();
            } else {
                $usuario_id = null;
            }

            $tipoReporte = isset($input['tipo_reporte']) ? trim((string)$input['tipo_reporte']) : 'avistamiento';
            $esAnonimo = isset($input['es_anonimo']) && $input['es_anonimo'] ? 1 : 0;
            $nombreReporte = '[UBICACIÓN ACTUALIZADA] ' . ($animal['nombre'] ?: 'Mascota');
            $fotoEvidencia = !empty($nueva_foto) ? $nueva_foto : $animal['foto'];
            $estadoAvistamiento = 'Encontrado';
            if ($tipoReporte === 'perdido') {
                $estadoAvistamiento = 'Perdido';
            } elseif ($tipoReporte === 'presunto_abandono' || $tipoReporte === 'abandono' || $tipoReporte === 'maltrato' || $tipoReporte === 'presunto_maltrato') {
                $estadoAvistamiento = 'En evaluación';
            }

            $conexion->begin_transaction();
            if ($ubicacionCambio) {
                $stmtHistU = $conexion->prepare("INSERT INTO historial_ubicaciones_animal
                    (animal_id, usuario_id, ubicacion_anterior, ubicacion_nueva, lat_anterior, lng_anterior, lat_nueva, lng_nueva, observacion)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
                if (!$stmtHistU) {
                    $conexion->rollback();
                    http_response_code(500);
                    echo json_encode(["exito" => false, "mensaje" => "No fue posible guardar el historial de ubicación."]);
                    exit();
                }
                $stmtHistU->bind_param("iissdddds", $animal_id, $usuario_id, $ubicacion_anterior, $nueva_ubicacion, $lat_anterior, $lng_anterior, $lat, $lng, $observacion);
                if (!$stmtHistU->execute()) {
                    $stmtHistU->close();
                    $conexion->rollback();
                    http_response_code(500);
                    echo json_encode(["exito" => false, "mensaje" => "No fue posible guardar el historial de ubicación."]);
                    exit();
                }
                $stmtHistU->close();

                if ($latRecibidaValida && $lngRecibidaValida) {
                    $stmtUpd = $conexion->prepare("UPDATE animales SET ubicacion = ?, lat = ?, lng = ? WHERE id = ?");
                    if ($stmtUpd) $stmtUpd->bind_param("sddi", $nueva_ubicacion, $lat, $lng, $animal_id);
                } elseif ($latRecibidaValida) {
                    $stmtUpd = $conexion->prepare("UPDATE animales SET ubicacion = ?, lat = ? WHERE id = ?");
                    if ($stmtUpd) $stmtUpd->bind_param("sdi", $nueva_ubicacion, $lat, $animal_id);
                } elseif ($lngRecibidaValida) {
                    $stmtUpd = $conexion->prepare("UPDATE animales SET ubicacion = ?, lng = ? WHERE id = ?");
                    if ($stmtUpd) $stmtUpd->bind_param("sdi", $nueva_ubicacion, $lng, $animal_id);
                } else {
                    $stmtUpd = $conexion->prepare("UPDATE animales SET ubicacion = ? WHERE id = ?");
                    if ($stmtUpd) $stmtUpd->bind_param("si", $nueva_ubicacion, $animal_id);
                }
                if (!$stmtUpd || !$stmtUpd->execute()) {
                    if ($stmtUpd) $stmtUpd->close();
                    $conexion->rollback();
                    http_response_code(500);
                    echo json_encode(["exito" => false, "mensaje" => "No fue posible guardar la nueva ubicación de la mascota."]);
                    exit();
                }
                $stmtUpd->close();
            }

            $stmtAvist = $conexion->prepare("INSERT INTO avistamientos 
                (usuario_id, nombre_animal, especie, descripcion, ubicacion, foto, es_anonimo, tipo_reporte, fecha_avistamiento, estado, animal_id, lat, lng) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            if (!$stmtAvist) {
                $conexion->rollback();
                http_response_code(500);
                echo json_encode(["exito" => false, "mensaje" => "No fue posible preparar el nuevo reporte."]);
                exit();
            }
            $stmtAvist->bind_param("isssssisssidd", $usuario_id, $nombreReporte, $animal['especie'], $observacion, $nueva_ubicacion, $fotoEvidencia, $esAnonimo, $tipoReporte, $fechaHoy, $estadoAvistamiento, $animal_id, $lat, $lng);
            if (!$stmtAvist->execute()) {
                $stmtAvist->close();
                $conexion->rollback();
                http_response_code(500);
                echo json_encode(["exito" => false, "mensaje" => "No fue posible registrar el nuevo reporte."]);
                exit();
            }
            $reporteId = $stmtAvist->insert_id;
            $stmtAvist->close();
            $conexion->commit();

            // 4. REQUIREMENT 2: Enviar notificación dentro de PetMatch al usuario que registró originalmente la mascota
            $original_usuario_id = !empty($animal['usuario_id']) ? intval($animal['usuario_id']) : null;
            $notificacion_enviada = false;

            if ($ubicacionCambio && $original_usuario_id && $original_usuario_id !== $usuario_id) {
                // Evitar notificaciones duplicadas por una misma actualización (en últimos 15 min)
                $chkNotif = $conexion->prepare("SELECT id FROM notificaciones WHERE usuario_id = ? AND animal_id = ? AND ubicacion_nueva = ? AND fecha_hora >= DATE_SUB(NOW(), INTERVAL 15 MINUTE) LIMIT 1");
                if ($chkNotif) {
                    $chkNotif->bind_param("iis", $original_usuario_id, $animal_id, $nueva_ubicacion);
                    $chkNotif->execute();
                    $resNotif = $chkNotif->get_result();

                    if (!$resNotif || $resNotif->num_rows == 0) {
                        $titulo = "¡Actualización de ubicación de " . ($animal['nombre'] ?: 'tu mascota') . "!";
                        $mensaje = "¡Tenemos novedades sobre una mascota que registraste! Otra persona ha actualizado su ubicación en PetMatch. Consulta el nuevo reporte para conocer dónde fue vista.";
                        $fecha_hora_texto = date("Y-m-d H:i:s");

                        // Datos extra estructurados sin revelar datos personales del usuario actualizador (privacidad protegida)
                        $datosExtra = json_encode([
                            "animal_id" => $animal_id,
                            "nombre_mascota" => $animal['nombre'],
                            "ubicacion_anterior" => $ubicacion_anterior,
                            "ubicacion_nueva" => $nueva_ubicacion,
                            "fecha_hora" => $fecha_hora_texto,
                            "lat" => $lat,
                            "lng" => $lng,
                            "observacion" => $observacion,
                            "reportado_por" => "Miembro de la comunidad PetMatch"
                        ]);

                        $stmtNotif = $conexion->prepare("INSERT INTO notificaciones (usuario_id, animal_id, tipo, titulo, mensaje, ubicacion_nueva, datos_extra) VALUES (?, ?, 'ubicacion_actualizada', ?, ?, ?, ?)");
                        if ($stmtNotif) {
                            $stmtNotif->bind_param("iissss", $original_usuario_id, $animal_id, $titulo, $mensaje, $nueva_ubicacion, $datosExtra);
                            $stmtNotif->execute();
                            $stmtNotif->close();
                            $notificacion_enviada = true;
                        }
                    }
                    $chkNotif->close();
                }
            }

            echo json_encode([
                "exito" => true,
                "mensaje" => $ubicacionCambio
                    ? "Se guardó el reporte y se actualizó la ubicación de " . ($animal['nombre'] ?: 'la mascota') . "."
                    : "Se guardó el reporte sin cambios en la ubicación de " . ($animal['nombre'] ?: 'la mascota') . ".",
                "animal_id" => $animal_id,
                "reporte_id" => $reporteId,
                "ubicacion_actualizada" => $ubicacionCambio,
                "ubicacion_anterior" => $ubicacion_anterior,
                "ubicacion_nueva" => $nueva_ubicacion,
                "notificacion_enviada" => $notificacion_enviada
            ]);
            exit();
        }

        $usuarioActual = petmatch_require_user($conexion);
        petmatch_require_csrf();
        $coordinateSchemaError = petmatch_ensure_coordinate_columns($conexion);
        if ($coordinateSchemaError !== null) {
            http_response_code(500);
            echo json_encode(["exito" => false, "mensaje" => $coordinateSchemaError]);
            exit();
        }

        $nombre = isset($input['nombre']) ? trim($input['nombre']) : '';
        $especie = isset($input['especie']) ? trim($input['especie']) : 'Perro';
        $raza = isset($input['raza']) ? trim($input['raza']) : '';
        $genero = isset($input['genero']) ? trim($input['genero']) : (isset($input['sexo']) ? trim($input['sexo']) : 'Macho');
        $edad = isset($input['edad']) ? trim($input['edad']) : '1 año';
        $peso = isset($input['peso']) ? trim($input['peso']) : '4kg';
        $vacunado = isset($input['vacunado']) ? trim($input['vacunado']) : 'Al día';
        $descripcion = isset($input['descripcion']) ? trim($input['descripcion']) : '';
        $ubicacion = isset($input['ubicacion']) ? trim($input['ubicacion']) : 'A 2km de distancia';
        $lat = isset($input['lat']) ? floatval($input['lat']) : null;
        $lng = isset($input['lng']) ? floatval($input['lng']) : null;
        $imagen = isset($input['imagen']) ? trim($input['imagen']) : (isset($input['foto']) ? trim($input['foto']) : '');
        $responsable_nombre = isset($input['responsable_nombre']) ? trim($input['responsable_nombre']) : 'PetMatch Care';
        
        if (empty($nombre)) {
            echo json_encode(["exito" => false, "mensaje" => "El nombre de la mascota es obligatorio"]);
            exit();
        }

        // Si la imagen viene en base64, guardarla como archivo físico en uploads/
        if (!empty($imagen) && preg_match('/^data:image\/(\w+);base64,/', $imagen, $matches)) {
            $uploadDir = __DIR__ . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR;
            if (!is_dir($uploadDir)) {
                @mkdir($uploadDir, 0777, true);
            }
            $ext = strtolower($matches[1]);
            if ($ext === 'jpeg') $ext = 'jpg';
            $base64Data = substr($imagen, strpos($imagen, ',') + 1);
            $fileName = 'pet_' . uniqid() . '.' . $ext;
            if (@file_put_contents($uploadDir . $fileName, base64_decode($base64Data))) {
                $protocol = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? "https://" : "http://";
                $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
                $imagen = $protocol . $host . '/api/uploads/' . $fileName;
            }
        }

        $usuario_id = intval($usuarioActual['id']);

        $edadInt = intval(preg_replace('/[^0-9]/', '', $edad));
        if ($edadInt == 0) $edadInt = 1;

        $insertId = 0;

        $estadoInicial = !empty($input['estado']) ? trim($input['estado']) : 'Disponible para adopción';
        $tipoCaso = !empty($input['tipo_caso']) ? trim($input['tipo_caso']) : 'adopcion_directa';
        if ($tipoCaso === 'maltrato' || $tipoCaso === 'presunto_maltrato') {
            $tipoCaso = 'maltrato';
            $estadoInicial = 'En evaluación';
        }
        $fechaLimiteRevision = ($tipoCaso === 'encontrado' || $estadoInicial === 'Buscando propietario') ? date('Y-m-d H:i:s', strtotime('+30 days')) : null;

        if ($hasAnimales) {
            $stmt = $conexion->prepare("INSERT INTO animales (usuario_id, nombre, especie, raza, edad, sexo, estado, tipo_caso, fecha_reporte, fecha_limite_revision, descripcion, ubicacion, foto, lat, lng) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, ?, ?, ?, ?, ?)");
            $stmt->bind_param("isssisssssssdd", $usuario_id, $nombre, $especie, $raza, $edadInt, $genero, $estadoInicial, $tipoCaso, $fechaLimiteRevision, $descripcion, $ubicacion, $imagen, $lat, $lng);
            if ($stmt->execute()) {
                $insertId = $stmt->insert_id;
                
                // Registrar estado inicial en historial
                $stmtHInit = $conexion->prepare("INSERT INTO historial_estados_animal (animal_id, estado_anterior, estado_nuevo, usuario_id, motivo_observacion) VALUES (?, NULL, ?, ?, 'Registro inicial del animal en PetMatch')");
                if ($stmtHInit) {
                    $stmtHInit->bind_param("isis", $insertId, $estadoInicial, $usuario_id);
                    $stmtHInit->execute();
                    $stmtHInit->close();
                }

                // Si es un caso de maltrato, registrar también en tabla denuncias
                if ($tipoCaso === 'maltrato') {
                    $checkDenuncias = $conexion->query("SHOW TABLES LIKE 'denuncias'");
                    if ($checkDenuncias && $checkDenuncias->num_rows > 0) {
                        $stmtD = $conexion->prepare("INSERT INTO denuncias (usuario_id, tipo, descripcion, ubicacion, foto, es_anonima, estado) VALUES (?, 'Presunto Maltrato Animal', ?, ?, ?, 0, 'pendiente')");
                        if ($stmtD) {
                            $stmtD->bind_param("isss", $usuario_id, $descripcion, $ubicacion, $imagen);
                            $stmtD->execute();
                            $stmtD->close();
                        }
                    }
                }
            } else {
                echo json_encode(["exito" => false, "mensaje" => "Error MySQL (animales): " . $stmt->error]);
                $stmt->close();
                exit();
            }
            $stmt->close();

            // No existe una relación que permita sincronizar IDs de ambas tablas con seguridad.
            if ($hasMascotas && !$hasAnimales && $insertId > 0) {
                $stmtM = $conexion->prepare("INSERT INTO mascotas (id, nombre, especie, raza, genero, edad, peso, vacunado, descripcion, ubicacion, imagen, responsable_nombre) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE nombre=VALUES(nombre), especie=VALUES(especie), raza=VALUES(raza), genero=VALUES(genero), edad=VALUES(edad), descripcion=VALUES(descripcion), ubicacion=VALUES(ubicacion), imagen=VALUES(imagen)");
                $stmtM->bind_param("isssssssssss", $insertId, $nombre, $especie, $raza, $genero, $edad, $peso, $vacunado, $descripcion, $ubicacion, $imagen, $responsable_nombre);
                $stmtM->execute();
                $stmtM->close();
            }
        } else {
            $stmt = $conexion->prepare("INSERT INTO mascotas (nombre, especie, raza, genero, edad, peso, vacunado, descripcion, ubicacion, imagen, responsable_nombre) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            $stmt->bind_param("sssssssssss", $nombre, $especie, $raza, $genero, $edad, $peso, $vacunado, $descripcion, $ubicacion, $imagen, $responsable_nombre);
            if ($stmt->execute()) {
                $insertId = $stmt->insert_id;
            } else {
                echo json_encode(["exito" => false, "mensaje" => "Error MySQL: " . $stmt->error]);
                $stmt->close();
                exit();
            }
            $stmt->close();
        }

        echo json_encode([
            "exito" => true,
            "id" => $insertId,
            "mensaje" => "Mascota guardada en TablePlus / MySQL"
        ]);
        break;

    case 'PUT':
        $id = isset($input['id']) ? intval($input['id']) : (isset($_GET['id']) ? intval($_GET['id']) : 0);
        $usuario_solicitante_id = 0;
        if (isset($input['usuario_solicitante_id'])) {
            $usuario_solicitante_id = intval($input['usuario_solicitante_id']);
        } elseif (isset($_GET['usuario_solicitante_id'])) {
            $usuario_solicitante_id = intval($_GET['usuario_solicitante_id']);
        } elseif (isset($input['usuario_id'])) {
            $usuario_solicitante_id = intval($input['usuario_id']);
        } elseif (isset($_GET['usuario_id'])) {
            $usuario_solicitante_id = intval($_GET['usuario_id']);
        } elseif (isset($input['user_id'])) {
            $usuario_solicitante_id = intval($input['user_id']);
        } elseif (isset($_GET['user_id'])) {
            $usuario_solicitante_id = intval($_GET['user_id']);
        } elseif (isset($_SERVER['HTTP_X_USUARIO_ID'])) {
            $usuario_solicitante_id = intval($_SERVER['HTTP_X_USUARIO_ID']);
        }

        if ($id <= 0) {
            echo json_encode(["exito" => false, "mensaje" => "ID inválido"]);
            exit();
        }

        // Obtener registro existente y verificar existencia
        $animalExistente = null;
        if ($hasAnimales) {
            $stmtCheck = $conexion->prepare("SELECT id, usuario_id, estado, tipo_caso, lat, lng FROM animales WHERE id = ?");
            $stmtCheck->bind_param("i", $id);
            $stmtCheck->execute();
            $animalExistente = $stmtCheck->get_result()->fetch_assoc();
            $stmtCheck->close();
        }

        if ($hasAnimales && !$animalExistente) {
            http_response_code(404);
            echo json_encode(["exito" => false, "mensaje" => "Registro no encontrado"]);
            exit();
        }

        // VALIDACIÓN DE SEGURIDAD EN EL SERVIDOR:
        // El usuario solicitante debe ser el propietario del reporte o un administrador
        $isAdmin = false;
        if ($usuario_solicitante_id > 0) {
            $stmtU = $conexion->prepare("SELECT rol FROM usuarios WHERE id = ?");
            if ($stmtU) {
                $stmtU->bind_param("i", $usuario_solicitante_id);
                $stmtU->execute();
                $rU = $stmtU->get_result()->fetch_assoc();
                $stmtU->close();
                if ($rU) {
                    $rolU = strtolower(trim($rU['rol']));
                    $isAdmin = ($rolU === 'administrador' || $rolU === 'admin');
                }
            }
        }
        $isOwner = false;
        if ($animalExistente && $animalExistente['usuario_id'] !== null && $usuario_solicitante_id > 0) {
            $isOwner = (intval($animalExistente['usuario_id']) === $usuario_solicitante_id);
        }

        if (!$isAdmin && !$isOwner) {
            http_response_code(403);
            echo json_encode(["exito" => false, "mensaje" => "No tienes permisos para modificar este reporte. Solo el usuario propietario o un administrador pueden editarlo."]);
            exit();
        }

        $nombre = isset($input['nombre']) ? trim($input['nombre']) : '';
        $especie = isset($input['especie']) ? trim($input['especie']) : 'Perro';
        $raza = isset($input['raza']) ? trim($input['raza']) : '';
        $genero = isset($input['genero']) ? trim($input['genero']) : (isset($input['sexo']) ? trim($input['sexo']) : 'Macho');
        $edad = isset($input['edad']) ? trim($input['edad']) : '1 año';
        $descripcion = isset($input['descripcion']) ? trim($input['descripcion']) : '';
        $ubicacion = isset($input['ubicacion']) ? trim($input['ubicacion']) : '';
        $imagen = isset($input['imagen']) ? trim($input['imagen']) : (isset($input['foto']) ? trim($input['foto']) : '');
        $estadoNuevo = !empty($input['estado']) ? trim($input['estado']) : ($animalExistente['estado'] ?? 'Disponible para adopción');
        $tipoCasoNuevo = !empty($input['tipo_caso']) ? trim($input['tipo_caso']) : ($animalExistente['tipo_caso'] ?? 'adopcion_directa');
        if ($tipoCasoNuevo === 'presunto_maltrato') {
            $tipoCasoNuevo = 'maltrato';
        }

        $latRecibida = isset($input['lat']) && $input['lat'] !== '' ? $input['lat'] : null;
        $lngRecibida = isset($input['lng']) && $input['lng'] !== '' ? $input['lng'] : null;
        $actualizarCoordenadas = $latRecibida !== null && $lngRecibida !== null;
        if ($actualizarCoordenadas) {
            if (
                !is_numeric($latRecibida) || !is_numeric($lngRecibida) ||
                !is_finite((float)$latRecibida) || !is_finite((float)$lngRecibida) ||
                (float)$latRecibida < -90 || (float)$latRecibida > 90 ||
                (float)$lngRecibida < -180 || (float)$lngRecibida > 180
            ) {
                http_response_code(400);
                echo json_encode(["exito" => false, "mensaje" => "Las coordenadas de ubicación no son válidas."]);
                exit();
            }
            $latRecibida = (float)$latRecibida;
            $lngRecibida = (float)$lngRecibida;
        }

        $latParaReporte = null;
        $lngParaReporte = null;
        if ($actualizarCoordenadas) {
            $latParaReporte = $latRecibida;
            $lngParaReporte = $lngRecibida;
        } elseif (
            is_numeric($animalExistente['lat'] ?? null) &&
            is_numeric($animalExistente['lng'] ?? null) &&
            (float)$animalExistente['lat'] >= -90 && (float)$animalExistente['lat'] <= 90 &&
            (float)$animalExistente['lng'] >= -180 && (float)$animalExistente['lng'] <= 180
        ) {
            $latParaReporte = (float)$animalExistente['lat'];
            $lngParaReporte = (float)$animalExistente['lng'];
        }

        // Si la imagen viene en base64, guardarla como archivo físico
        if (!empty($imagen) && preg_match('/^data:image\/(\w+);base64,/', $imagen, $matches)) {
            $uploadDir = __DIR__ . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR;
            if (!is_dir($uploadDir)) {
                @mkdir($uploadDir, 0777, true);
            }
            $ext = strtolower($matches[1]);
            if ($ext === 'jpeg') $ext = 'jpg';
            $base64Data = substr($imagen, strpos($imagen, ',') + 1);
            $fileName = 'pet_' . uniqid() . '.' . $ext;
            if (@file_put_contents($uploadDir . $fileName, base64_decode($base64Data))) {
                $protocol = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? "https://" : "http://";
                $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
                $imagen = $protocol . $host . '/api/uploads/' . $fileName;
            }
        }

        $edadInt = intval(preg_replace('/[^0-9]/', '', $edad));
        if ($edadInt == 0) $edadInt = 1;

        if ($hasAnimales) {
            $motivoNoDisp = ($estadoNuevo === 'No disponible') ? (isset($input['motivo_observacion']) ? trim($input['motivo_observacion']) : null) : null;
            $transaccionIniciada = false;
            try {
                $conexion->begin_transaction();
                $transaccionIniciada = true;

                $stmt = $conexion->prepare("UPDATE animales SET nombre=?, especie=?, raza=?, edad=?, sexo=?, descripcion=?, ubicacion=?, foto=?, estado=?, tipo_caso=?, motivo_no_disponible=? WHERE id=?");
                if (!$stmt) {
                    throw new mysqli_sql_exception($conexion->error);
                }
                $stmt->bind_param("ssssissssssi", $nombre, $especie, $raza, $edadInt, $genero, $descripcion, $ubicacion, $imagen, $estadoNuevo, $tipoCasoNuevo, $motivoNoDisp, $id);
                if (!$stmt->execute()) {
                    throw new mysqli_sql_exception($stmt->error);
                }
                $stmt->close();

                if ($actualizarCoordenadas) {
                    $stmtCoordenadas = $conexion->prepare("UPDATE animales SET lat = ?, lng = ? WHERE id = ?");
                    if (!$stmtCoordenadas) {
                        throw new mysqli_sql_exception($conexion->error);
                    }
                    $stmtCoordenadas->bind_param("ddi", $latRecibida, $lngRecibida, $id);
                    if (!$stmtCoordenadas->execute()) {
                        throw new mysqli_sql_exception($stmtCoordenadas->error);
                    }
                    $stmtCoordenadas->close();
                }

                if ($hasAvistamientos) {
                    if ($latParaReporte !== null && $lngParaReporte !== null) {
                        $stmtAvistamientos = $conexion->prepare("UPDATE avistamientos SET ubicacion = ?, lat = ?, lng = ? WHERE animal_id = ? ORDER BY id DESC LIMIT 1");
                        if (!$stmtAvistamientos) {
                            throw new mysqli_sql_exception($conexion->error);
                        }
                        $stmtAvistamientos->bind_param("sddi", $ubicacion, $latParaReporte, $lngParaReporte, $id);
                    } else {
                        $stmtAvistamientos = $conexion->prepare("UPDATE avistamientos SET ubicacion = ? WHERE animal_id = ? ORDER BY id DESC LIMIT 1");
                        if (!$stmtAvistamientos) {
                            throw new mysqli_sql_exception($conexion->error);
                        }
                        $stmtAvistamientos->bind_param("si", $ubicacion, $id);
                    }
                    if (!$stmtAvistamientos->execute()) {
                        throw new mysqli_sql_exception($stmtAvistamientos->error);
                    }
                    $stmtAvistamientos->close();
                }

                $conexion->commit();
                $transaccionIniciada = false;
            } catch (mysqli_sql_exception $e) {
                if ($transaccionIniciada) {
                    $conexion->rollback();
                }
                error_log('PetMatch animal location update failed: ' . $e->getMessage());
                http_response_code(500);
                echo json_encode(["exito" => false, "mensaje" => "No se pudieron guardar de forma sincronizada los datos de ubicación."]);
                exit();
            }

            // Si el estado cambió, registrar en historial_estados_animal
            if ($animalExistente && $estadoNuevo !== $animalExistente['estado']) {
                $motivoHist = isset($input['motivo_observacion']) ? trim($input['motivo_observacion']) : 'Actualización de estado en modificación de reporte';
                $stmtH = $conexion->prepare("INSERT INTO historial_estados_animal (animal_id, estado_anterior, estado_nuevo, usuario_id, motivo_observacion) VALUES (?, ?, ?, ?, ?)");
                $stmtH->bind_param("issis", $id, $animalExistente['estado'], $estadoNuevo, $usuario_solicitante_id, $motivoHist);
                $stmtH->execute();
                $stmtH->close();
            }
        }

        if ($hasMascotas && !$hasAnimales) {
            $stmt = $conexion->prepare("UPDATE mascotas SET nombre=?, especie=?, raza=?, genero=?, edad=?, descripcion=?, ubicacion=?, imagen=? WHERE id=?");
            $stmt->bind_param("ssssssssi", $nombre, $especie, $raza, $genero, $edad, $descripcion, $ubicacion, $imagen, $id);
            $stmt->execute();
            $stmt->close();
        }

        echo json_encode(["exito" => true, "mensaje" => "Reporte / Mascota modificado con éxito"]);
        break;

    case 'DELETE':
        $id = isset($input['id']) ? intval($input['id']) : (isset($_GET['id']) ? intval($_GET['id']) : 0);
        petmatch_require_admin($conexion);
        petmatch_require_csrf();

        if ($id <= 0) {
            http_response_code(400);
            echo json_encode(["exito" => false, "mensaje" => "ID no especificado"]);
            exit();
        }

        try {
            $conexion->begin_transaction();

            if ($hasAnimales) {
                $stmtH = $conexion->prepare("DELETE FROM historial_estados_animal WHERE animal_id = ?");
                if (!$stmtH) {
                    throw new RuntimeException('No se pudo preparar la limpieza del historial.');
                }
                $stmtH->bind_param("i", $id);
                $stmtH->execute();
                $stmtH->close();

                $stmtAvistamientos = $conexion->prepare("UPDATE avistamientos SET animal_id = NULL WHERE animal_id = ?");
                if (!$stmtAvistamientos) {
                    throw new RuntimeException('No se pudieron desvincular los reportes.');
                }
                $stmtAvistamientos->bind_param("i", $id);
                $stmtAvistamientos->execute();
                $stmtAvistamientos->close();

                $stmt = $conexion->prepare("DELETE FROM animales WHERE id = ?");
            } elseif ($hasMascotas) {
                $stmt = $conexion->prepare("DELETE FROM mascotas WHERE id = ?");
            } else {
                throw new RuntimeException('No se encontró la tabla de mascotas.');
            }

            if (!$stmt) {
                throw new RuntimeException('No se pudo preparar la eliminación.');
            }
            $stmt->bind_param("i", $id);
            $stmt->execute();
            $eliminadas = $stmt->affected_rows;
            $stmt->close();

            if ($eliminadas === 0) {
                $conexion->rollback();
                http_response_code(404);
                echo json_encode(["exito" => false, "mensaje" => "No se encontró la mascota para eliminar."]);
                exit();
            }

            $conexion->commit();
            echo json_encode(["exito" => true, "mensaje" => "Mascota eliminada correctamente."]);
        } catch (Throwable $e) {
            $conexion->rollback();
            error_log('PetMatch animal deletion failed: ' . $e->getMessage());
            http_response_code(500);
            echo json_encode(["exito" => false, "mensaje" => "No se pudo eliminar la mascota por un error de base de datos."]);
        }
        break;
}

$conexion->close();
?>
