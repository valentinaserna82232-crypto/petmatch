<?php
ob_start();
header("Content-Type: application/json; charset=UTF-8");
require_once __DIR__ . '/session_auth.php';
include("conexion.php");

if ($conexion->connect_error) {
    echo json_encode(["exito" => false, "error" => "Error de conexión a la base de datos", "db_offline" => true]);
    exit();
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$input = json_decode(file_get_contents("php://input"), true);
if (!$input) {
    $input = $_POST;
}

// Asegurar que exista la columna animal_id en la tabla adopciones si aún no está
$checkCol = $conexion->query("SHOW COLUMNS FROM adopciones LIKE 'animal_id'");
if ($checkCol && $checkCol->num_rows == 0) {
    @$conexion->query("ALTER TABLE adopciones ADD COLUMN animal_id INT(11) NULL AFTER usuario_id, ADD KEY (animal_id)");
}

// Asegurar que exista la tabla seguimientos_adopcion para persistencia en MySQL
$conexion->query("CREATE TABLE IF NOT EXISTS seguimientos_adopcion (
    id INT AUTO_INCREMENT PRIMARY KEY,
    adopcion_id INT NOT NULL,
    solicitud_id INT NULL,
    tipo INT NOT NULL,
    fecha_programada DATE NOT NULL,
    fecha_realizacion DATETIME NULL,
    estado VARCHAR(50) DEFAULT 'Pendiente',
    estado_animal VARCHAR(50) NULL,
    respuestas TEXT NULL,
    comentarios TEXT NULL,
    evidencia_imagen LONGTEXT NULL,
    tipo_ayuda VARCHAR(100) NULL,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX (adopcion_id),
    INDEX (solicitud_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

$deliveryColumn = $conexion->query("SHOW COLUMNS FROM adopciones LIKE 'fecha_entrega'");
if (!$deliveryColumn) {
    http_response_code(500);
    error_log('PetMatch adoption delivery column check failed: ' . $conexion->error);
    echo json_encode(["exito" => false, "mensaje" => "No se pudo verificar el registro de entregas."]);
    exit();
}
if ($deliveryColumn->num_rows === 0 && !$conexion->query("ALTER TABLE adopciones ADD COLUMN fecha_entrega DATE NULL")) {
    http_response_code(500);
    error_log('PetMatch adoption delivery column migration failed: ' . $conexion->error);
    echo json_encode(["exito" => false, "mensaje" => "No se pudo preparar el registro de entregas."]);
    exit();
}

switch ($method) {
    case 'GET':
        $id = isset($_GET['id']) ? intval($_GET['id']) : 0;
        $action = isset($_GET['action']) ? trim($_GET['action']) : '';

        if ($action === 'conteo') {
            $r1 = $conexion->query("SELECT COUNT(*) as c FROM adopciones WHERE estado IN ('adoptado', 'en_proceso', 'En proceso de adopción', 'Adoptado', 'Aprobada')");
            $c1 = $r1 ? intval($r1->fetch_assoc()['c']) : 0;
            $r2 = $conexion->query("SELECT COUNT(*) as c FROM solicitudes_adopcion");
            $c2 = $r2 ? intval($r2->fetch_assoc()['c']) : 0;
            $r3 = $conexion->query("SELECT COUNT(*) as c FROM animales WHERE estado = 'Adoptado'");
            $c3 = $r3 ? intval($r3->fetch_assoc()['c']) : 0;

            echo json_encode([
                "exito" => true,
                "total_adopciones" => max($c1, $c2, $c3),
                "solicitudes" => $c2,
                "animales_adoptados" => $c3
            ]);
            exit();
        }

        $currentUser = petmatch_require_user($conexion);
        $isAdmin = petmatch_is_admin($currentUser);

        $sql = "SELECT s.id as solicitud_id, s.adopcion_id, s.usuario_id as solicitante_id, s.mensaje, s.estado as estado_solicitud, s.fecha_solicitud,
                       a.id as adop_id, a.animal_id, a.nombre as mascota_nombre, a.especie as mascota_especie, a.raza as mascota_raza,
                       a.edad as mascota_edad, a.sexo as mascota_sexo, a.descripcion as mascota_descripcion, a.foto as mascota_foto,
                       a.estado as estado_adopcion, a.fecha_publicacion, a.fecha_entrega,
                       u.nombre as solicitante_nombre, u.apellido as solicitante_apellido, u.correo as solicitante_correo, u.telefono as solicitante_telefono, u.ciudad as solicitante_ciudad,
                       an.estado as estado_animal, an.foto as animal_foto_actual
                FROM solicitudes_adopcion s
                INNER JOIN adopciones a ON s.adopcion_id = a.id
                LEFT JOIN usuarios u ON s.usuario_id = u.id
                LEFT JOIN animales an ON a.animal_id = an.id
                WHERE 1=1";

        if (!$isAdmin) {
            $sql .= " AND s.usuario_id = " . intval($currentUser['id']);
        }
        if ($id > 0) {
            $sql .= " AND (s.id = {$id} OR a.id = {$id})";
        }

        $sql .= " ORDER BY s.id DESC";

        $result = $conexion->query($sql);
        $lista = [];

        if ($result) {
            while ($row = $result->fetch_assoc()) {
                $formulario = null;
                if (!empty($row['mensaje'])) {
                    $decoded = json_decode($row['mensaje'], true);
                    $formulario = $decoded ? $decoded : ["comentarios" => $row['mensaje']];
                }

                $estadoGeneral = 'Pendiente de revisión';
                $estSol = strtolower(trim($row['estado_solicitud'] ?? ''));
                if ($estSol === 'aprobada' || $estSol === 'aprobado') {
                    $estadoGeneral = 'Aprobada';
                } elseif ($estSol === 'rechazada' || $estSol === 'rechazado') {
                    $estadoGeneral = 'Rechazada';
                }

                $fotoFinal = !empty($row['animal_foto_actual']) ? $row['animal_foto_actual'] : (!empty($row['mascota_foto']) ? $row['mascota_foto'] : 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=800&q=80');

                $lista[] = [
                    "id" => intval($row['solicitud_id']),
                    "adopcion_id" => intval($row['adopcion_id']),
                    "mascota_id" => !empty($row['animal_id']) ? intval($row['animal_id']) : intval($row['adopcion_id']),
                    "usuario_id" => intval($row['solicitante_id']),
                    "fecha_solicitud" => substr($row['fecha_solicitud'], 0, 10),
                    "fecha_entrega" => $row['fecha_entrega'] ?? null,
                    "estado_general" => $estadoGeneral,
                    "formulario" => $formulario,
                    "mascota" => [
                        "id" => !empty($row['animal_id']) ? intval($row['animal_id']) : intval($row['adopcion_id']),
                        "nombre" => $row['mascota_nombre'],
                        "especie" => $row['mascota_especie'],
                        "raza" => $row['mascota_raza'],
                        "genero" => ($row['mascota_sexo'] === '0' || strtolower($row['mascota_sexo']) === 'hembra') ? 'Hembra' : 'Macho',
                        "edad" => $row['mascota_edad'] . ' años',
                        "descripcion" => $row['mascota_descripcion'],
                        "imagen" => $fotoFinal,
                        "estado" => $row['estado_animal'] ?? 'En proceso de adopción'
                    ],
                    "usuario" => [
                        "id" => intval($row['solicitante_id']),
                        "nombre" => trim(($row['solicitante_nombre'] ?? '') . ' ' . ($row['solicitante_apellido'] ?? '')),
                        "correo" => $row['solicitante_correo'] ?? '',
                        "telefono" => $row['solicitante_telefono'] ?? '',
                        "ciudad" => $row['solicitante_ciudad'] ?? ''
                    ],
                    "seguimientos" => []
                ];
            }
        }

        // Consultar seguimientos y generar los hitos faltantes solo después de confirmar la entrega.
        foreach ($lista as &$item) {
            $adopId = intval($item['adopcion_id']);
            if (empty($item['fecha_entrega'])) {
                $item['seguimientos'] = [];
                continue;
            }
            $resSeg = $conexion->query("SELECT * FROM seguimientos_adopcion WHERE adopcion_id = {$adopId} ORDER BY tipo ASC, id ASC");
            $seguimientosPorTipo = [];
            if ($resSeg && $resSeg->num_rows > 0) {
                while ($rSeg = $resSeg->fetch_assoc()) {
                    $rSeg['id'] = intval($rSeg['id']);
                    $rSeg['adopcion_id'] = intval($rSeg['adopcion_id']);
                    $rSeg['tipo'] = intval($rSeg['tipo']);
                    if (!empty($rSeg['respuestas'])) {
                        $decResp = json_decode($rSeg['respuestas'], true);
                        if ($decResp) $rSeg['respuestas'] = $decResp;
                    }
                    if (!empty($rSeg['fecha_realizacion'])) {
                        $rSeg['fecha_realizacion'] = substr($rSeg['fecha_realizacion'], 0, 10);
                    }
                    $existente = $seguimientosPorTipo[$rSeg['tipo']] ?? null;
                    if (!$existente || ($existente['estado'] !== 'Completado' && $rSeg['estado'] === 'Completado')) {
                        $seguimientosPorTipo[$rSeg['tipo']] = $rSeg;
                    }
                }
            }
            if ($item['estado_general'] === 'Aprobada' && !empty($item['fecha_entrega'])) {
                $fechaBase = substr($item['fecha_entrega'], 0, 10);
                $zonaHoraria = new DateTimeZone('America/Bogota');
                $fechaEntrega = DateTimeImmutable::createFromFormat('!Y-m-d', $fechaBase, $zonaHoraria);
                if (!$fechaEntrega) {
                    http_response_code(500);
                    error_log('PetMatch adoption delivery date is invalid for adoption ' . $adopId);
                    echo json_encode(["exito" => false, "mensaje" => "No se pudieron calcular las fechas de seguimiento."]);
                    exit();
                }
                foreach ([7, 30, 60, 90] as $dias) {
                    $fechaProg = $fechaEntrega->modify("+{$dias} days")->format('Y-m-d');
                    if (isset($seguimientosPorTipo[$dias])) {
                        if ($seguimientosPorTipo[$dias]['estado'] !== 'Completado' &&
                            substr($seguimientosPorTipo[$dias]['fecha_programada'], 0, 10) !== $fechaProg) {
                            $idSeguimiento = intval($seguimientosPorTipo[$dias]['id']);
                            $stmtFecha = $conexion->prepare("UPDATE seguimientos_adopcion SET fecha_programada = ? WHERE id = ? AND estado <> 'Completado'");
                            if (!$stmtFecha) {
                                http_response_code(500);
                                error_log('PetMatch follow-up date update could not be prepared: ' . $conexion->error);
                                echo json_encode(["exito" => false, "mensaje" => "No se pudieron corregir las fechas de seguimiento."]);
                                exit();
                            }
                            $stmtFecha->bind_param("si", $fechaProg, $idSeguimiento);
                            if (!$stmtFecha->execute()) {
                                $errorFecha = $stmtFecha->error;
                                $stmtFecha->close();
                                http_response_code(500);
                                error_log('PetMatch follow-up date update failed: ' . $errorFecha);
                                echo json_encode(["exito" => false, "mensaje" => "No se pudieron corregir las fechas de seguimiento."]);
                                exit();
                            }
                            $stmtFecha->close();
                            $seguimientosPorTipo[$dias]['fecha_programada'] = $fechaProg;
                        }
                        continue;
                    }
                    $solId = intval($item['id']);
                    $stmtInsSeg = $conexion->prepare("INSERT INTO seguimientos_adopcion (adopcion_id, solicitud_id, tipo, fecha_programada, estado) VALUES (?, ?, ?, ?, 'Pendiente')");
                    if (!$stmtInsSeg) {
                        http_response_code(500);
                        error_log('PetMatch follow-up insert could not be prepared: ' . $conexion->error);
                        echo json_encode(["exito" => false, "mensaje" => "No se pudieron crear las fechas de seguimiento."]);
                        exit();
                    }
                    $stmtInsSeg->bind_param("iiis", $adopId, $solId, $dias, $fechaProg);
                    if (!$stmtInsSeg->execute()) {
                        $errorSeguimiento = $stmtInsSeg->error;
                        $stmtInsSeg->close();
                        http_response_code(500);
                        error_log('PetMatch follow-up insert failed: ' . $errorSeguimiento);
                        echo json_encode(["exito" => false, "mensaje" => "No se pudieron crear las fechas de seguimiento."]);
                        exit();
                    }
                    $newId = $stmtInsSeg->insert_id;
                    $stmtInsSeg->close();
                    $seguimientosPorTipo[$dias] = [
                        "id" => $newId,
                        "adopcion_id" => $adopId,
                        "solicitud_id" => $solId,
                        "tipo" => $dias,
                        "fecha_programada" => $fechaProg,
                        "estado" => "Pendiente"
                    ];
                }
            }
            ksort($seguimientosPorTipo);
            $seguimientos = array_values($seguimientosPorTipo);
            $item['seguimientos'] = $seguimientos;
        }
        unset($item);

        echo json_encode($lista);
        break;

    case 'POST':
        $action = isset($_GET['action']) ? trim($_GET['action']) : (isset($input['action']) ? trim($input['action']) : '');

        // 0. GUARDAR REPORTE DE SEGUIMIENTO (HITO 7, 30, 60, 90 DÍAS)
        if ($action === 'guardar_seguimiento') {
            $currentUser = petmatch_require_user($conexion);
            petmatch_require_csrf();
            $seguimiento_id = isset($input['seguimiento_id']) ? intval($input['seguimiento_id']) : 0;
            $adopcion_id = isset($input['adopcion_id']) ? intval($input['adopcion_id']) : 0;
            $tipo = isset($input['tipo']) ? intval($input['tipo']) : 0;
            $estado_animal = isset($input['estado_animal']) ? trim($input['estado_animal']) : 'bien';
            $comentarios = isset($input['comentarios']) ? trim($input['comentarios']) : '';
            $evidencia_imagen = isset($input['evidencia_imagen']) ? trim($input['evidencia_imagen']) : '';
            $tipo_ayuda = isset($input['tipo_ayuda']) ? trim($input['tipo_ayuda']) : '';
            $respuestas = isset($input['respuestas']) ? (is_array($input['respuestas']) ? json_encode($input['respuestas'], JSON_UNESCAPED_UNICODE) : $input['respuestas']) : '';

            $targetAdopcionId = $adopcion_id;
            if ($seguimiento_id > 0) {
                $stmtOwner = $conexion->prepare('SELECT adopcion_id FROM seguimientos_adopcion WHERE id = ? LIMIT 1');
                $stmtOwner->bind_param('i', $seguimiento_id);
                $stmtOwner->execute();
                $ownerRow = $stmtOwner->get_result()->fetch_assoc();
                $stmtOwner->close();
                if (!$ownerRow) {
                    http_response_code(404);
                    echo json_encode(["exito" => false, "mensaje" => "Seguimiento no encontrado."]);
                    exit();
                }
                $targetAdopcionId = intval($ownerRow['adopcion_id']);
            }

            $stmtOwner = $conexion->prepare('SELECT usuario_id FROM adopciones WHERE id = ? LIMIT 1');
            $stmtOwner->bind_param('i', $targetAdopcionId);
            $stmtOwner->execute();
            $adoptionOwner = $stmtOwner->get_result()->fetch_assoc();
            $stmtOwner->close();
            if (!$adoptionOwner) {
                http_response_code(404);
                echo json_encode(["exito" => false, "mensaje" => "Adopción no encontrada."]);
                exit();
            }
            if (!petmatch_is_admin($currentUser) && intval($adoptionOwner['usuario_id']) !== $currentUser['id']) {
                http_response_code(403);
                echo json_encode(["exito" => false, "mensaje" => "No tienes permiso para registrar este seguimiento."]);
                exit();
            }

            // Subir imagen física si viene en base64
            if (!empty($evidencia_imagen) && preg_match('/^data:image\/(\w+);base64,/', $evidencia_imagen, $matches)) {
                $uploadDir = __DIR__ . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR;
                if (!is_dir($uploadDir)) @mkdir($uploadDir, 0777, true);
                $ext = strtolower($matches[1]);
                if ($ext === 'jpeg') $ext = 'jpg';
                $base64Data = substr($evidencia_imagen, strpos($evidencia_imagen, ',') + 1);
                $fileName = 'seg_' . uniqid() . '.' . $ext;
                if (@file_put_contents($uploadDir . $fileName, base64_decode($base64Data))) {
                    $protocol = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? "https://" : "http://";
                    $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
                    $evidencia_imagen = $protocol . $host . '/api/uploads/' . $fileName;
                }
            }

            if ($seguimiento_id > 0) {
                $stmtS = $conexion->prepare("UPDATE seguimientos_adopcion SET estado = 'Completado', fecha_realizacion = NOW(), estado_animal = ?, respuestas = ?, comentarios = ?, evidencia_imagen = ?, tipo_ayuda = ? WHERE id = ?");
                $stmtS->bind_param("sssssi", $estado_animal, $respuestas, $comentarios, $evidencia_imagen, $tipo_ayuda, $seguimiento_id);
                $stmtS->execute();
                $stmtS->close();
            } elseif ($adopcion_id > 0 && $tipo > 0) {
                $stmtS = $conexion->prepare("UPDATE seguimientos_adopcion SET estado = 'Completado', fecha_realizacion = NOW(), estado_animal = ?, respuestas = ?, comentarios = ?, evidencia_imagen = ?, tipo_ayuda = ? WHERE adopcion_id = ? AND tipo = ?");
                $stmtS->bind_param("sssssii", $estado_animal, $respuestas, $comentarios, $evidencia_imagen, $tipo_ayuda, $adopcion_id, $tipo);
                $stmtS->execute();
                $stmtS->close();
            }

            echo json_encode(["exito" => true, "mensaje" => "Reporte de seguimiento guardado exitosamente en MySQL"]);
            exit();
        }

        // 1. APROBAR SOLICITUD
        if ($action === 'aprobar') {
            petmatch_require_admin($conexion);
            petmatch_require_csrf();
            $solicitud_id = isset($input['solicitud_id']) ? intval($input['solicitud_id']) : (isset($input['id']) ? intval($input['id']) : 0);
            if ($solicitud_id <= 0) {
                echo json_encode(["exito" => false, "mensaje" => "ID de solicitud inválido"]);
                exit();
            }

            // Buscar solicitud y adopcion
            $stmt = $conexion->prepare("SELECT s.id, s.adopcion_id FROM solicitudes_adopcion s INNER JOIN adopciones a ON s.adopcion_id = a.id WHERE s.id = ?");
            $stmt->bind_param("i", $solicitud_id);
            $stmt->execute();
            $dataSol = $stmt->get_result()->fetch_assoc();
            $stmt->close();

            if (!$dataSol) {
                echo json_encode(["exito" => false, "mensaje" => "Solicitud no encontrada"]);
                exit();
            }

            $adopcion_id = intval($dataSol['adopcion_id']);
            // Actualizar solicitudes_adopcion
            $conexion->query("UPDATE solicitudes_adopcion SET estado = 'aprobada' WHERE id = {$solicitud_id}");

            // Actualizar adopciones
            $conexion->query("UPDATE adopciones SET estado = 'Aprobada' WHERE id = {$adopcion_id}");

            echo json_encode([
                "exito" => true,
                "mensaje" => "Solicitud aprobada. Registra la entrega cuando la mascota haya sido entregada.",
                "estado" => "Aprobada"
            ]);
            exit();
        }

        if ($action === 'registrar_entrega') {
            $currentUser = petmatch_require_admin($conexion);
            petmatch_require_csrf();
            $solicitud_id = isset($input['solicitud_id']) ? intval($input['solicitud_id']) : 0;
            if ($solicitud_id <= 0) {
                http_response_code(400);
                echo json_encode(["exito" => false, "mensaje" => "ID de solicitud inválido."]);
                exit();
            }

            if (!$conexion->begin_transaction()) {
                http_response_code(500);
                echo json_encode(["exito" => false, "mensaje" => "No se pudo iniciar el registro de la entrega."]);
                exit();
            }
            $stmt = $conexion->prepare("SELECT s.estado, a.id AS adopcion_id, a.animal_id, a.fecha_entrega
                                        FROM solicitudes_adopcion s
                                        INNER JOIN adopciones a ON s.adopcion_id = a.id
                                        WHERE s.id = ? LIMIT 1 FOR UPDATE");
            if (!$stmt) {
                $conexion->rollback();
                http_response_code(500);
                echo json_encode(["exito" => false, "mensaje" => "No se pudo consultar la solicitud."]);
                exit();
            }
            $stmt->bind_param("i", $solicitud_id);
            $stmt->execute();
            $dataSol = $stmt->get_result()->fetch_assoc();
            $stmt->close();
            if (!$dataSol) {
                $conexion->rollback();
                http_response_code(404);
                echo json_encode(["exito" => false, "mensaje" => "Solicitud no encontrada."]);
                exit();
            }
            if (strtolower(trim($dataSol['estado'] ?? '')) !== 'aprobada') {
                $conexion->rollback();
                http_response_code(409);
                echo json_encode(["exito" => false, "mensaje" => "Solo se puede registrar la entrega de una solicitud aprobada."]);
                exit();
            }
            if (!empty($dataSol['fecha_entrega'])) {
                $conexion->commit();
                echo json_encode([
                    "exito" => true,
                    "mensaje" => "La entrega ya estaba registrada.",
                    "fecha_entrega" => substr($dataSol['fecha_entrega'], 0, 10)
                ]);
                exit();
            }

            $adopcion_id = intval($dataSol['adopcion_id']);
            $animal_id = !empty($dataSol['animal_id']) ? intval($dataSol['animal_id']) : 0;
            $zonaHoraria = new DateTimeZone('America/Bogota');
            $fechaEntrega = (new DateTimeImmutable('today', $zonaHoraria))->format('Y-m-d');
            $stmtEntrega = $conexion->prepare("UPDATE adopciones SET fecha_entrega = ?, estado = 'Adoptado' WHERE id = ?");
            if (!$stmtEntrega) {
                $conexion->rollback();
                http_response_code(500);
                echo json_encode(["exito" => false, "mensaje" => "No se pudo preparar el registro de la entrega."]);
                exit();
            }
            $stmtEntrega->bind_param("si", $fechaEntrega, $adopcion_id);
            if (!$stmtEntrega->execute()) {
                $stmtEntrega->close();
                $conexion->rollback();
                http_response_code(500);
                echo json_encode(["exito" => false, "mensaje" => "No se pudo registrar la entrega."]);
                exit();
            }
            $stmtEntrega->close();

            if ($animal_id > 0) {
                $stmtAnimal = $conexion->prepare("SELECT estado FROM animales WHERE id = ? LIMIT 1");
                if (!$stmtAnimal) {
                    $conexion->rollback();
                    http_response_code(500);
                    echo json_encode(["exito" => false, "mensaje" => "No se pudo consultar el estado de la mascota."]);
                    exit();
                }
                $stmtAnimal->bind_param("i", $animal_id);
                $stmtAnimal->execute();
                $animalPrevio = $stmtAnimal->get_result()->fetch_assoc();
                $stmtAnimal->close();
                $estadoAnterior = $animalPrevio['estado'] ?? 'En proceso de adopción';

                $stmtAnimal = $conexion->prepare("UPDATE animales SET estado = 'Adoptado' WHERE id = ?");
                $stmtAnimal->bind_param("i", $animal_id);
                if (!$stmtAnimal->execute()) {
                    $stmtAnimal->close();
                    $conexion->rollback();
                    http_response_code(500);
                    echo json_encode(["exito" => false, "mensaje" => "No se pudo actualizar el estado de la mascota."]);
                    exit();
                }
                $stmtAnimal->close();

                $stmtHistorial = $conexion->prepare("INSERT INTO historial_estados_animal (animal_id, estado_anterior, estado_nuevo, usuario_id, motivo_observacion) VALUES (?, ?, 'Adoptado', ?, 'Entrega de adopción confirmada por un administrador')");
                if (!$stmtHistorial) {
                    $conexion->rollback();
                    http_response_code(500);
                    echo json_encode(["exito" => false, "mensaje" => "No se pudo registrar el historial de la mascota."]);
                    exit();
                }
                $stmtHistorial->bind_param("isi", $animal_id, $estadoAnterior, $currentUser['id']);
                if (!$stmtHistorial->execute()) {
                    $stmtHistorial->close();
                    $conexion->rollback();
                    http_response_code(500);
                    echo json_encode(["exito" => false, "mensaje" => "No se pudo registrar el historial de la mascota."]);
                    exit();
                }
                $stmtHistorial->close();
            }

            foreach ([7, 30, 60, 90] as $dias) {
                $fechaProg = (new DateTimeImmutable($fechaEntrega, $zonaHoraria))->modify("+{$dias} days")->format('Y-m-d');
                $stmtBuscar = $conexion->prepare("SELECT id FROM seguimientos_adopcion WHERE adopcion_id = ? AND tipo = ? ORDER BY id ASC LIMIT 1");
                $stmtBuscar->bind_param("ii", $adopcion_id, $dias);
                $stmtBuscar->execute();
                $seguimientoExistente = $stmtBuscar->get_result()->fetch_assoc();
                $stmtBuscar->close();

                if ($seguimientoExistente) {
                    $seguimiento_id = intval($seguimientoExistente['id']);
                    $stmtFecha = $conexion->prepare("UPDATE seguimientos_adopcion SET solicitud_id = ?, fecha_programada = ? WHERE id = ? AND estado <> 'Completado'");
                    $stmtFecha->bind_param("isi", $solicitud_id, $fechaProg, $seguimiento_id);
                    if (!$stmtFecha->execute()) {
                        $stmtFecha->close();
                        $conexion->rollback();
                        http_response_code(500);
                        echo json_encode(["exito" => false, "mensaje" => "No se pudieron actualizar las fechas de seguimiento."]);
                        exit();
                    }
                    $stmtFecha->close();
                } else {
                    $stmtSeg = $conexion->prepare("INSERT INTO seguimientos_adopcion (adopcion_id, solicitud_id, tipo, fecha_programada, estado) VALUES (?, ?, ?, ?, 'Pendiente')");
                    $stmtSeg->bind_param("iiis", $adopcion_id, $solicitud_id, $dias, $fechaProg);
                    if (!$stmtSeg->execute()) {
                        $stmtSeg->close();
                        $conexion->rollback();
                        http_response_code(500);
                        echo json_encode(["exito" => false, "mensaje" => "No se pudieron crear los seguimientos."]);
                        exit();
                    }
                    $stmtSeg->close();
                }
            }
            $conexion->commit();
            echo json_encode([
                "exito" => true,
                "mensaje" => "Entrega registrada. Los seguimientos se programaron a 7, 30, 60 y 90 días.",
                "fecha_entrega" => $fechaEntrega
            ]);
            exit();
        }

        // 2. RECHAZAR SOLICITUD
        if ($action === 'rechazar') {
            petmatch_require_admin($conexion);
            petmatch_require_csrf();
            $solicitud_id = isset($input['solicitud_id']) ? intval($input['solicitud_id']) : (isset($input['id']) ? intval($input['id']) : 0);
            $motivo = isset($input['motivo']) ? trim($input['motivo']) : 'Solicitud no cumple con los criterios requeridos';

            if ($solicitud_id <= 0) {
                echo json_encode(["exito" => false, "mensaje" => "ID de solicitud inválido"]);
                exit();
            }

            $stmt = $conexion->prepare("SELECT s.id, s.adopcion_id, a.animal_id, a.usuario_id as solicitante_id FROM solicitudes_adopcion s INNER JOIN adopciones a ON s.adopcion_id = a.id WHERE s.id = ?");
            $stmt->bind_param("i", $solicitud_id);
            $stmt->execute();
            $dataSol = $stmt->get_result()->fetch_assoc();
            $stmt->close();

            if (!$dataSol) {
                echo json_encode(["exito" => false, "mensaje" => "Solicitud no encontrada"]);
                exit();
            }

            $adopcion_id = intval($dataSol['adopcion_id']);
            $animal_id = !empty($dataSol['animal_id']) ? intval($dataSol['animal_id']) : null;
            $solicitante_id = intval($dataSol['solicitante_id']);

            $conexion->query("UPDATE solicitudes_adopcion SET estado = 'rechazada' WHERE id = {$solicitud_id}");
            $conexion->query("UPDATE adopciones SET estado = 'rechazada' WHERE id = {$adopcion_id}");

            if ($animal_id) {
                // Revertir a Disponible para adopción
                $conexion->query("UPDATE animales SET estado = 'Disponible para adopción' WHERE id = {$animal_id}");

                $stmtH = $conexion->prepare("INSERT INTO historial_estados_animal (animal_id, estado_anterior, estado_nuevo, usuario_id, motivo_observacion) VALUES (?, 'En proceso de adopción', 'Disponible para adopción', ?, ?)");
                if ($stmtH) {
                    $motivoCompleto = "Solicitud rechazada: " . $motivo;
                    $stmtH->bind_param("iis", $animal_id, $solicitante_id, $motivoCompleto);
                    $stmtH->execute();
                    $stmtH->close();
                }
            }

            echo json_encode([
                "exito" => true,
                "mensaje" => "Solicitud rechazada. Animal restablecido a Disponible para adopción.",
                "estado" => "Disponible para adopción"
            ]);
            exit();
        }

        // 3. REGISTRAR NUEVA ADOPCIÓN / SOLICITUD DE ADOPCIÓN
        $currentUser = petmatch_require_user($conexion);
        petmatch_require_csrf();
        $mascota_id = isset($input['mascota_id']) ? intval($input['mascota_id']) : (isset($input['animal_id']) ? intval($input['animal_id']) : 0);
        $usuario_id = intval($currentUser['id']);
        $formulario = isset($input['formulario']) ? $input['formulario'] : [];
        if (!is_array($formulario)) {
            http_response_code(400);
            echo json_encode(["exito" => false, "mensaje" => "El formulario de adopción no es válido."]);
            exit();
        }

        $documento = isset($formulario['documento']) && is_string($formulario['documento']) ? $formulario['documento'] : '';
        if (!preg_match('/^[1-9]\d{7}(\d{2})?$/D', $documento)) {
            http_response_code(400);
            $mensajeDocumento = strpos($documento, '0') === 0
                ? "El documento no puede comenzar con cero."
                : "El documento debe tener exactamente 8 o 10 dígitos, sin espacios ni puntos.";
            echo json_encode(["exito" => false, "mensaje" => $mensajeDocumento]);
            exit();
        }

        $telefono = isset($formulario['telefono']) && is_string($formulario['telefono']) ? trim($formulario['telefono']) : '';
        $telefonoNormalizado = preg_replace('/[\s().-]/', '', $telefono);
        if (!preg_match('/^(?:\+?57)?3\d{9}$/', $telefonoNormalizado)) {
            http_response_code(400);
            echo json_encode(["exito" => false, "mensaje" => "Ingresa un celular colombiano válido de 10 dígitos, opcionalmente con +57."]);
            exit();
        }

        $fechaNacimientoInput = isset($formulario['fecha_nacimiento']) && is_string($formulario['fecha_nacimiento'])
            ? trim($formulario['fecha_nacimiento'])
            : '';
        if ($fechaNacimientoInput === '') {
            http_response_code(400);
            echo json_encode(["exito" => false, "mensaje" => "La fecha de nacimiento es obligatoria."]);
            exit();
        }

        $fechaNacimiento = DateTimeImmutable::createFromFormat('!Y-m-d', $fechaNacimientoInput);
        $erroresFecha = DateTimeImmutable::getLastErrors();
        if (
            !$fechaNacimiento ||
            ($erroresFecha !== false && ($erroresFecha['warning_count'] > 0 || $erroresFecha['error_count'] > 0)) ||
            $fechaNacimiento->format('Y-m-d') !== $fechaNacimientoInput
        ) {
            http_response_code(400);
            echo json_encode(["exito" => false, "mensaje" => "Ingresa una fecha de nacimiento válida."]);
            exit();
        }

        $hoy = new DateTimeImmutable('today');
        if ($fechaNacimiento > $hoy) {
            http_response_code(400);
            echo json_encode(["exito" => false, "mensaje" => "La fecha de nacimiento no puede ser futura."]);
            exit();
        }
        if ($fechaNacimiento->diff($hoy)->y < 18) {
            http_response_code(400);
            echo json_encode(["exito" => false, "mensaje" => "Lo sentimos, solo las personas mayores de 18 años pueden solicitar una adopción."]);
            exit();
        }

        $mensaje = json_encode($formulario, JSON_UNESCAPED_UNICODE);

        if ($mascota_id <= 0) {
            echo json_encode(["exito" => false, "mensaje" => "Mascota no especificada"]);
            exit();
        }

        // Obtener datos del animal desde tabla animales
        $stmtAnimal = $conexion->prepare("SELECT * FROM animales WHERE id = ?");
        $stmtAnimal->bind_param("i", $mascota_id);
        $stmtAnimal->execute();
        $animal = $stmtAnimal->get_result()->fetch_assoc();
        $stmtAnimal->close();

        if (!$animal) {
            // Intentar buscar en mascotas
            $stmtMascota = $conexion->prepare("SELECT * FROM mascotas WHERE id = ?");
            if ($stmtMascota) {
                $stmtMascota->bind_param("i", $mascota_id);
                $stmtMascota->execute();
                $animal = $stmtMascota->get_result()->fetch_assoc();
                $stmtMascota->close();
            }
        }

        if (!$animal) {
            echo json_encode(["exito" => false, "mensaje" => "El animal a adoptar no existe en el sistema"]);
            exit();
        }

        $nombre = $animal['nombre'] ?? 'Mascota';
        $especie = $animal['especie'] ?? 'Perro';
        $raza = $animal['raza'] ?? '';
        $edad = isset($animal['edad']) ? intval(preg_replace('/[^0-9]/', '', (string)$animal['edad'])) : 1;
        if ($edad === 0) $edad = 1;
        $sexo = $animal['sexo'] ?? ($animal['genero'] ?? 'Macho');
        $descripcion = $animal['descripcion'] ?? '';
        $foto = !empty($animal['foto']) ? $animal['foto'] : ($animal['imagen'] ?? '');

        // 1. Insertar en tabla adopciones
        $stmtAdop = $conexion->prepare("INSERT INTO adopciones (usuario_id, animal_id, nombre, especie, raza, edad, sexo, descripcion, foto, estado, fecha_publicacion) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'En proceso de adopción', NOW())");
        if (!$stmtAdop) {
            echo json_encode(["exito" => false, "mensaje" => "Error al preparar inserción en adopciones: " . $conexion->error]);
            exit();
        }
        $stmtAdop->bind_param("iisssisss", $usuario_id, $mascota_id, $nombre, $especie, $raza, $edad, $sexo, $descripcion, $foto);
        if (!$stmtAdop->execute()) {
            echo json_encode(["exito" => false, "mensaje" => "Error al guardar en adopciones: " . $stmtAdop->error]);
            exit();
        }
        $adopcion_id = $stmtAdop->insert_id;
        $stmtAdop->close();

        // 2. Insertar en solicitudes_adopcion
        $stmtSol = $conexion->prepare("INSERT INTO solicitudes_adopcion (usuario_id, adopcion_id, mensaje, estado, fecha_solicitud) VALUES (?, ?, ?, 'pendiente', NOW())");
        if (!$stmtSol) {
            echo json_encode(["exito" => false, "mensaje" => "Error al preparar inserción en solicitudes_adopcion: " . $conexion->error]);
            exit();
        }
        $stmtSol->bind_param("iis", $usuario_id, $adopcion_id, $mensaje);
        if (!$stmtSol->execute()) {
            echo json_encode(["exito" => false, "mensaje" => "Error al guardar solicitud de adopción: " . $stmtSol->error]);
            exit();
        }
        $solicitud_id = $stmtSol->insert_id;
        $stmtSol->close();

        // 3. Actualizar estado del animal en tabla animales a 'En proceso de adopción'
        $conexion->query("UPDATE animales SET estado = 'En proceso de adopción' WHERE id = {$mascota_id}");

        // 4. Registrar en historial_estados_animal
        $stmtH = $conexion->prepare("INSERT INTO historial_estados_animal (animal_id, estado_anterior, estado_nuevo, usuario_id, motivo_observacion) VALUES (?, 'Disponible para adopción', 'En proceso de adopción', ?, 'Solicitud formal de adopción radicada por el usuario en PetMatch')");
        if ($stmtH) {
            $stmtH->bind_param("ii", $mascota_id, $usuario_id);
            $stmtH->execute();
            $stmtH->close();
        }

        echo json_encode([
            "exito" => true,
            "mensaje" => "¡Solicitud de adopción guardada exitosamente en la base de datos!",
            "solicitud_id" => $solicitud_id,
            "adopcion_id" => $adopcion_id,
            "mascota_id" => $mascota_id,
            "nuevo_estado" => "En proceso de adopción"
        ]);
        break;

    default:
        http_response_code(405);
        echo json_encode(["exito" => false, "mensaje" => "Método no permitido"]);
        break;
}

$conexion->close();
?>
