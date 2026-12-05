<?php
header("Content-Type: application/json; charset=UTF-8");
require_once __DIR__ . '/session_auth.php';
include("conexion.php");
require_once __DIR__ . '/coordinate_schema.php';
require_once __DIR__ . '/fecha_hora.php';

if ($conexion->connect_error) {
    http_response_code(500);
    echo json_encode(["exito" => false, "mensaje" => "No se pudo conectar a la base de datos.", "db_offline" => true]);
    exit();
}

$schemaError = petmatch_ensure_coordinate_columns($conexion);
if ($schemaError !== null) {
    http_response_code(500);
    echo json_encode(["exito" => false, "mensaje" => $schemaError]);
    exit();
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$input = json_decode(file_get_contents("php://input"), true);
if (!$input) {
    $input = $_POST;
}

switch ($method) {
    case 'GET':
        // 1. Obtener registros directos de la tabla avistamientos
        $sql = "SELECT a.*, an.fecha_reporte as animal_fecha_reporte,
                       CONCAT_WS(' ', NULLIF(TRIM(u.nombre), ''), NULLIF(TRIM(u.apellido), '')) as nombre_usuario
                FROM avistamientos a
                LEFT JOIN usuarios u ON a.usuario_id = u.id
                LEFT JOIN animales an ON a.animal_id = an.id
                ORDER BY a.id DESC";
        $result = $conexion->query($sql);
        $reportes = [];
        $animalIdsEnAvistamientos = [];

        if ($result) {
            while ($row = $result->fetch_assoc()) {
                if (!empty($row['animal_id'])) {
                    $animalIdsEnAvistamientos[] = intval($row['animal_id']);
                }
                if (!isset($row['imagen_evidencia']) && isset($row['foto'])) {
                    $row['imagen_evidencia'] = $row['foto'];
                }
                $row['es_anonimo'] = isset($row['es_anonimo']) ? (bool)$row['es_anonimo'] : true;
                if ($row['es_anonimo']) {
                    $row['nombre_usuario'] = 'Anónimo (Reporte Protegido)';
                } else if (empty($row['nombre_usuario'])) {
                    $row['nombre_usuario'] = 'Usuario eliminado';
                }
                $row['usuario_id'] = ($row['usuario_id'] !== null && $row['usuario_id'] !== '') ? intval($row['usuario_id']) : null;
                $fechaReporte = $row['fecha_reporte'] ?? null;
                if (empty($fechaReporte)) {
                    $fechaReporte = $row['animal_fecha_reporte'] ?? null;
                }
                unset($row['animal_fecha_reporte']);
                $row['fecha_reporte'] = petmatch_hora_colombia($fechaReporte);
                $row['origen'] = 'avistamiento';
                $reportes[] = $row;
            }
        }

        // 2. Obtener reportes de la tabla animales que no estén ya enlazados a avistamientos
        $sqlAnimales = "SELECT a.id, a.usuario_id, a.nombre as nombre_animal, a.especie, a.descripcion, a.ubicacion, a.lat, a.lng,
                               a.foto as imagen_evidencia, a.foto, a.estado, a.tipo_caso as tipo_reporte, a.fecha_reporte as fecha_avistamiento,
                               CONCAT_WS(' ', NULLIF(TRIM(u.nombre), ''), NULLIF(TRIM(u.apellido), '')) as nombre_usuario
                        FROM animales a 
                        LEFT JOIN usuarios u ON a.usuario_id = u.id 
                        WHERE a.tipo_caso IN ('perdido', 'encontrado', 'presunto_abandono', 'maltrato', 'presunto_maltrato')
                          AND a.estado NOT IN ('Adoptado', 'Reunido con propietario', 'Disponible para adopción', 'En proceso de adopción')";

        $resAni = $conexion->query($sqlAnimales);
        if ($resAni) {
            while ($rowAni = $resAni->fetch_assoc()) {
                $aid = intval($rowAni['id']);
                if (in_array($aid, $animalIdsEnAvistamientos)) {
                    continue; // Ya está incluido en avistamientos
                }
                $rowAni['animal_id'] = $aid;
                $rowAni['fecha_reporte'] = petmatch_hora_colombia($rowAni['fecha_avistamiento'] ?? null);
                $rowAni['fecha_avistamiento'] = $rowAni['fecha_reporte'];
                $rowAni['es_anonimo'] = false;
                $rowAni['origen'] = 'animal';
                if ($rowAni['tipo_reporte'] === 'encontrado' && $rowAni['estado'] === 'Buscando propietario') {
                    $rowAni['estado'] = 'Encontrado';
                }
                if (empty($rowAni['nombre_usuario'])) {
                    $rowAni['nombre_usuario'] = 'Comunidad PetMatch';
                }
                $reportes[] = $rowAni;
            }
        }

        echo json_encode($reportes);
        break;

    case 'POST':
        $nombre_animal = isset($input['nombre_animal']) ? trim($input['nombre_animal']) : 'Avistamiento';
        $especie = isset($input['especie']) ? trim($input['especie']) : 'Desconocida';
        $descripcion = isset($input['descripcion']) ? trim($input['descripcion']) : '';
        $ubicacion = isset($input['ubicacion']) ? trim($input['ubicacion']) : '';
        $lat = isset($input['lat']) ? floatval($input['lat']) : null;
        $lng = isset($input['lng']) ? floatval($input['lng']) : null;
        $imagen_evidencia = isset($input['imagen_evidencia']) ? trim($input['imagen_evidencia']) : (isset($input['foto']) ? trim($input['foto']) : '');
        $es_anonimo = isset($input['es_anonimo']) && $input['es_anonimo'] ? 1 : 0;
        $usuarioActual = petmatch_current_user($conexion);
        if (!$es_anonimo && !$usuarioActual) {
            http_response_code(401);
            echo json_encode(["exito" => false, "mensaje" => "Inicia sesión para asociar este reporte a tu cuenta."]);
            exit();
        }
        if (!$es_anonimo) {
            petmatch_require_csrf();
        }
        $usuario_id = (!$es_anonimo && $usuarioActual) ? intval($usuarioActual['id']) : null;
        $tipo_reporte = isset($input['tipo_reporte']) ? trim($input['tipo_reporte']) : 'avistamiento';
        $fecha_avistamiento = isset($input['fecha_avistamiento']) && is_string($input['fecha_avistamiento'])
            ? trim($input['fecha_avistamiento'])
            : date('Y-m-d');
        $fechaOcurrencia = DateTimeImmutable::createFromFormat('!Y-m-d', $fecha_avistamiento);
        $erroresFecha = DateTimeImmutable::getLastErrors();
        if (
            !$fechaOcurrencia ||
            ($erroresFecha !== false && ($erroresFecha['warning_count'] > 0 || $erroresFecha['error_count'] > 0)) ||
            $fechaOcurrencia->format('Y-m-d') !== $fecha_avistamiento ||
            $fechaOcurrencia > new DateTimeImmutable('today')
        ) {
            http_response_code(400);
            echo json_encode(["exito" => false, "mensaje" => "Ingresa una fecha del hecho válida, que no sea futura."]);
            exit();
        }

        if (empty($nombre_animal) || empty($descripcion) || empty($ubicacion)) {
            echo json_encode(["exito" => false, "mensaje" => "Todos los campos del reporte son obligatorios"]);
            exit();
        }

        // Si la imagen viene en base64, guardarla en disco
        if (!empty($imagen_evidencia) && preg_match('/^data:image\/(\w+);base64,/', $imagen_evidencia, $matches)) {
            $uploadDir = __DIR__ . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR;
            if (!is_dir($uploadDir)) {
                @mkdir($uploadDir, 0777, true);
            }
            $ext = strtolower($matches[1]);
            if ($ext === 'jpeg') $ext = 'jpg';
            $base64Data = substr($imagen_evidencia, strpos($imagen_evidencia, ',') + 1);
            $fileName = 'report_' . uniqid() . '.' . $ext;
            if (@file_put_contents($uploadDir . $fileName, base64_decode($base64Data))) {
                $protocol = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? "https://" : "http://";
                $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
                $imagen_evidencia = $protocol . $host . '/api/uploads/' . $fileName;
            }
        }

        // Determinar estado oficial según tipo de reporte
        $estadoReporte = 'Encontrado';
        $tipoCasoAnimal = 'encontrado';
        $estadoInicialAnimal = 'Buscando propietario';
        $motivoHistorial = 'Animal registrado como encontrado. Inicia período de búsqueda de 30 días para localizar a su propietario.';

        if ($tipo_reporte === 'perdido') {
            $estadoReporte = 'Perdido';
            $tipoCasoAnimal = 'perdido';
            $estadoInicialAnimal = 'Perdido';
            $motivoHistorial = 'Propietario registró reporte de animal perdido.';
        } elseif ($tipo_reporte === 'presunto_abandono' || $tipo_reporte === 'abandono') {
            $estadoReporte = 'En evaluación';
            $tipoCasoAnimal = 'presunto_abandono';
            $estadoInicialAnimal = 'En evaluación';
            $motivoHistorial = 'Caso reportado como presunto abandono. En evaluación administrativa directa.';
        } elseif ($tipo_reporte === 'maltrato' || $tipo_reporte === 'presunto_maltrato') {
            $estadoReporte = 'En evaluación';
            $tipoCasoAnimal = 'maltrato';
            $estadoInicialAnimal = 'En evaluación';
            $motivoHistorial = 'Reporte de presunto maltrato animal enviado para evaluación.';
        }

        // Keep the main-page animal record and its report row in sync.
        if (!$conexion->begin_transaction()) {
            http_response_code(500);
            echo json_encode(["exito" => false, "mensaje" => "No fue posible iniciar el guardado del reporte."]);
            exit();
        }

        // Crear animal correspondiente en tabla animales
        $createdAnimalId = null;
        $fechaLimite = ($tipoCasoAnimal === 'encontrado') ? date('Y-m-d H:i:s', strtotime('+30 days')) : null;
        
        // Obtener usuario válido para la tabla animales (requiere NOT NULL en BD)
        $usuarioAnimalId = (!$es_anonimo && $usuarioActual && $usuarioActual['id'] > 0)
            ? intval($usuarioActual['id'])
            : null;
        if (!$usuarioAnimalId) {
            $uFallback = $conexion->query("SELECT id FROM usuarios WHERE rol = 'administrador' ORDER BY id ASC LIMIT 1");
            if ($uFallback && $rowU = $uFallback->fetch_assoc()) {
                $usuarioAnimalId = intval($rowU['id']);
            } else {
                $uAny = $conexion->query("SELECT id FROM usuarios ORDER BY id ASC LIMIT 1");
                $usuarioAnimalId = ($uAny && $rowAny = $uAny->fetch_assoc()) ? intval($rowAny['id']) : null;
            }
        }

        if (!$usuarioAnimalId) {
            $conexion->rollback();
            http_response_code(500);
            echo json_encode(["exito" => false, "mensaje" => "No hay una cuenta disponible para asociar el reporte."]);
            exit();
        }

        $stmtAnimal = $conexion->prepare("INSERT INTO animales (usuario_id, nombre, especie, estado, tipo_caso, fecha_reporte, fecha_limite_revision, descripcion, ubicacion, foto, lat, lng) VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP(), ?, ?, ?, ?, ?, ?)");
        if (!$stmtAnimal) {
            $conexion->rollback();
            http_response_code(500);
            echo json_encode(["exito" => false, "mensaje" => "No fue posible preparar el registro de la mascota."]);
            exit();
        }
        $stmtAnimal->bind_param("issssssssdd", $usuarioAnimalId, $nombre_animal, $especie, $estadoInicialAnimal, $tipoCasoAnimal, $fechaLimite, $descripcion, $ubicacion, $imagen_evidencia, $lat, $lng);
        try {
            $animalGuardado = $stmtAnimal->execute();
            $error = $stmtAnimal->error;
        } catch (mysqli_sql_exception $e) {
            $animalGuardado = false;
            $error = $e->getMessage();
        }
        if (!$animalGuardado) {
            $stmtAnimal->close();
            $conexion->rollback();
            error_log('PetMatch report animal insert failed: ' . $error);
            http_response_code(500);
            echo json_encode(["exito" => false, "mensaje" => "No fue posible guardar la mascota asociada al reporte. Revisa los datos e inténtalo nuevamente."]);
            exit();
        }
        $createdAnimalId = $stmtAnimal->insert_id;
        $stmtAnimal->close();

        // Registrar estado inicial
        $stmtH = $conexion->prepare("INSERT INTO historial_estados_animal (animal_id, estado_anterior, estado_nuevo, usuario_id, motivo_observacion) VALUES (?, ?, ?, ?, ?)");
        if (!$stmtH) {
            $conexion->rollback();
            http_response_code(500);
            echo json_encode(["exito" => false, "mensaje" => "No fue posible preparar el historial del reporte."]);
            exit();
        }
        $estAnt = ($tipoCasoAnimal === 'encontrado') ? 'Encontrado' : null;
        $stmtH->bind_param("issis", $createdAnimalId, $estAnt, $estadoInicialAnimal, $usuarioAnimalId, $motivoHistorial);
        try {
            $historialGuardado = $stmtH->execute();
            $error = $stmtH->error;
        } catch (mysqli_sql_exception $e) {
            $historialGuardado = false;
            $error = $e->getMessage();
        }
        if (!$historialGuardado) {
            $stmtH->close();
            $conexion->rollback();
            error_log('PetMatch report history insert failed: ' . $error);
            http_response_code(500);
            echo json_encode(["exito" => false, "mensaje" => "No fue posible guardar el historial del reporte. Inténtalo nuevamente."]);
            exit();
        }
        $stmtH->close();

        // Insertar en avistamientos (manejar usuario_id null de forma segura)
        if ($usuario_id !== null && $usuario_id > 0) {
            $stmt = $conexion->prepare("INSERT INTO avistamientos (usuario_id, nombre_animal, especie, descripcion, ubicacion, foto, es_anonimo, tipo_reporte, fecha_avistamiento, fecha_reporte, estado, animal_id, lat, lng) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), ?, ?, ?, ?)");
            if ($stmt) {
                $stmt->bind_param("isssssisssidd", $usuario_id, $nombre_animal, $especie, $descripcion, $ubicacion, $imagen_evidencia, $es_anonimo, $tipo_reporte, $fecha_avistamiento, $estadoReporte, $createdAnimalId, $lat, $lng);
            }
        } else {
            $stmt = $conexion->prepare("INSERT INTO avistamientos (usuario_id, nombre_animal, especie, descripcion, ubicacion, foto, es_anonimo, tipo_reporte, fecha_avistamiento, fecha_reporte, estado, animal_id, lat, lng) VALUES (NULL, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), ?, ?, ?, ?)");
            if ($stmt) {
                $stmt->bind_param("sssssisssidd", $nombre_animal, $especie, $descripcion, $ubicacion, $imagen_evidencia, $es_anonimo, $tipo_reporte, $fecha_avistamiento, $estadoReporte, $createdAnimalId, $lat, $lng);
            }
        }

        try {
            $reporteGuardado = $stmt && $stmt->execute();
            $error = $stmt ? $stmt->error : $conexion->error;
        } catch (mysqli_sql_exception $e) {
            $reporteGuardado = false;
            $error = $e->getMessage();
        }

        if ($reporteGuardado) {
            $last_id = $stmt->insert_id;

            // Si es denuncia de maltrato, registrar también en la tabla 'denuncias'
            if ($tipo_reporte === 'maltrato' || $tipo_reporte === 'presunto_maltrato' || strpos($nombre_animal, 'MALTRATO') !== false || strpos($nombre_animal, 'DENUNCIA') !== false) {
                if ($usuario_id !== null && $usuario_id > 0) {
                    $stmtDenuncia = $conexion->prepare("INSERT INTO denuncias (usuario_id, tipo, descripcion, ubicacion, foto, es_anonima, estado) VALUES (?, 'Presunto Maltrato Animal', ?, ?, ?, ?, 'pendiente')");
                    if ($stmtDenuncia) {
                        $stmtDenuncia->bind_param("isssi", $usuario_id, $descripcion, $ubicacion, $imagen_evidencia, $es_anonimo);
                        $stmtDenuncia->execute();
                        $stmtDenuncia->close();
                    }
                } else {
                    $stmtDenuncia = $conexion->prepare("INSERT INTO denuncias (usuario_id, tipo, descripcion, ubicacion, foto, es_anonima, estado) VALUES (NULL, 'Presunto Maltrato Animal', ?, ?, ?, ?, 'pendiente')");
                    if ($stmtDenuncia) {
                        $stmtDenuncia->bind_param("sssi", $descripcion, $ubicacion, $imagen_evidencia, $es_anonimo);
                        $stmtDenuncia->execute();
                        $stmtDenuncia->close();
                    }
                }
            }

            if (!$conexion->commit()) {
                $stmt->close();
                $conexion->rollback();
                http_response_code(500);
                echo json_encode(["exito" => false, "mensaje" => "No fue posible confirmar el guardado del reporte en la base de datos."]);
                exit();
            }

            echo json_encode([
                "exito" => true,
                "id" => $last_id,
                "animal_id" => $createdAnimalId,
                "estado" => $estadoReporte,
                "mensaje" => "Reporte guardado con éxito"
            ]);
        } else {
            $conexion->rollback();
            error_log('PetMatch report insert failed: ' . $error);
            http_response_code(500);
            echo json_encode(["exito" => false, "mensaje" => "No fue posible guardar el reporte en la base de datos. Revisa los datos e inténtalo nuevamente."]);
        }
        if ($stmt) $stmt->close();
        break;

    case 'PUT':
        $id = isset($input['id']) ? intval($input['id']) : (isset($_GET['id']) ? intval($_GET['id']) : 0);
        $usuario_solicitante_id = isset($input['usuario_solicitante_id']) ? intval($input['usuario_solicitante_id']) : (isset($_GET['usuario_solicitante_id']) ? intval($_GET['usuario_solicitante_id']) : 0);

        if ($id <= 0) {
            echo json_encode(["exito" => false, "mensaje" => "ID no válido"]);
            exit();
        }

        // Obtener avistamiento existente
        $stmtChk = $conexion->prepare("SELECT id, usuario_id, animal_id, estado FROM avistamientos WHERE id = ?");
        $stmtChk->bind_param("i", $id);
        $stmtChk->execute();
        $avistamientoExistente = $stmtChk->get_result()->fetch_assoc();
        $stmtChk->close();

        if (!$avistamientoExistente) {
            http_response_code(404);
            echo json_encode(["exito" => false, "mensaje" => "Reporte no encontrado"]);
            exit();
        }

        // VALIDACIÓN DE SEGURIDAD EN EL SERVIDOR:
        // Solo el propietario del reporte o un administrador pueden editarlo
        $isAdmin = false;
        if ($usuario_solicitante_id > 0) {
            $uChk = $conexion->query("SELECT rol FROM usuarios WHERE id = {$usuario_solicitante_id}");
            if ($uChk && $rU = $uChk->fetch_assoc()) {
                $isAdmin = ($rU['rol'] === 'administrador' || $rU['rol'] === 'admin');
            }
        }
        $isOwner = false;
        if ($avistamientoExistente['usuario_id'] !== null && $usuario_solicitante_id > 0) {
            $isOwner = (intval($avistamientoExistente['usuario_id']) === $usuario_solicitante_id);
        }

        if (!$isAdmin && !$isOwner) {
            http_response_code(403);
            echo json_encode(["exito" => false, "mensaje" => "No tienes permisos para modificar este reporte. Solo el usuario propietario o un administrador pueden editarlo."]);
            exit();
        }

        $nombre_animal = isset($input['nombre_animal']) ? trim($input['nombre_animal']) : '';
        $especie = isset($input['especie']) ? trim($input['especie']) : 'Desconocida';
        $descripcion = isset($input['descripcion']) ? trim($input['descripcion']) : '';
        $ubicacion = isset($input['ubicacion']) ? trim($input['ubicacion']) : '';
        $imagen_evidencia = isset($input['imagen_evidencia']) ? trim($input['imagen_evidencia']) : (isset($input['foto']) ? trim($input['foto']) : '');
        $estado = isset($input['estado']) ? trim($input['estado']) : ($avistamientoExistente['estado'] ?? 'Encontrado');

        // Si la imagen viene en base64, guardarla en disco
        if (!empty($imagen_evidencia) && preg_match('/^data:image\/(\w+);base64,/', $imagen_evidencia, $matches)) {
            $uploadDir = __DIR__ . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR;
            if (!is_dir($uploadDir)) {
                @mkdir($uploadDir, 0777, true);
            }
            $ext = strtolower($matches[1]);
            if ($ext === 'jpeg') $ext = 'jpg';
            $base64Data = substr($imagen_evidencia, strpos($imagen_evidencia, ',') + 1);
            $fileName = 'report_' . uniqid() . '.' . $ext;
            if (@file_put_contents($uploadDir . $fileName, base64_decode($base64Data))) {
                $protocol = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? "https://" : "http://";
                $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
                $imagen_evidencia = $protocol . $host . '/api/uploads/' . $fileName;
            }
        }

        $stmtUpd = $conexion->prepare("UPDATE avistamientos SET nombre_animal=?, especie=?, descripcion=?, ubicacion=?, foto=?, estado=? WHERE id=?");
        $stmtUpd->bind_param("ssssssi", $nombre_animal, $especie, $descripcion, $ubicacion, $imagen_evidencia, $estado, $id);

        if ($stmtUpd->execute()) {
            // Sincronizar animal vinculado si existe
            if (!empty($avistamientoExistente['animal_id'])) {
                $aid = intval($avistamientoExistente['animal_id']);
                $stmtA = $conexion->prepare("UPDATE animales SET nombre=?, especie=?, descripcion=?, ubicacion=?, foto=? WHERE id=?");
                if ($stmtA) {
                    $stmtA->bind_param("sssssi", $nombre_animal, $especie, $descripcion, $ubicacion, $imagen_evidencia, $aid);
                    $stmtA->execute();
                    $stmtA->close();
                }
            }
            echo json_encode(["exito" => true, "mensaje" => "Reporte actualizado con éxito"]);
        } else {
            echo json_encode(["exito" => false, "mensaje" => "Error al actualizar: " . $stmtUpd->error]);
        }
        $stmtUpd->close();
        break;

    case 'DELETE':
        $id = isset($input['id']) ? intval($input['id']) : (isset($_GET['id']) ? intval($_GET['id']) : 0);
        $usuario_solicitante_id = isset($input['usuario_solicitante_id']) ? intval($input['usuario_solicitante_id']) : (isset($_GET['usuario_solicitante_id']) ? intval($_GET['usuario_solicitante_id']) : 0);

        if ($id <= 0) {
            echo json_encode(["exito" => false, "mensaje" => "ID no válido"]);
            exit();
        }

        // VALIDACIÓN DE SEGURIDAD EN EL SERVIDOR:
        $isAdmin = false;
        if ($usuario_solicitante_id > 0) {
            $uChk = $conexion->query("SELECT rol FROM usuarios WHERE id = {$usuario_solicitante_id}");
            if ($uChk && $rU = $uChk->fetch_assoc()) {
                $isAdmin = ($rU['rol'] === 'administrador' || $rU['rol'] === 'admin');
            }
        }
        if (!$isAdmin) {
            http_response_code(403);
            echo json_encode(["exito" => false, "mensaje" => "Solo los administradores pueden eliminar reportes."]);
            exit();
        }

        $deleted = false;
        $stmt = $conexion->prepare("DELETE FROM avistamientos WHERE id = ?");
        $stmt->bind_param("i", $id);
        if ($stmt->execute() && $stmt->affected_rows > 0) {
            $deleted = true;
        }
        $stmt->close();

        if (!$deleted) {
            // Podría ser un reporte proveniente de la tabla animales
            $stmtA = $conexion->prepare("DELETE FROM animales WHERE id = ?");
            if ($stmtA) {
                $stmtA->bind_param("i", $id);
                if ($stmtA->execute() && $stmtA->affected_rows > 0) {
                    $deleted = true;
                }
                $stmtA->close();
            }
        }

        echo json_encode(["exito" => true, "mensaje" => "Reporte eliminado de la base de datos"]);
        break;
}

$conexion->close();
?>
