<?php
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

switch ($method) {
    case 'GET':
        $id = isset($_GET['id']) ? intval($_GET['id']) : 0;
        $action = isset($_GET['action']) ? trim($_GET['action']) : '';

        if ($action === 'conteo') {
            $r1 = $conexion->query("SELECT COUNT(*) as c FROM adopciones WHERE estado IN ('adoptado', 'en_proceso', 'En proceso de adopción', 'Adoptado')");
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
                       a.estado as estado_adopcion, a.fecha_publicacion,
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

        // Consultar o autogenerar seguimientos desde MySQL para cada adopción
        foreach ($lista as &$item) {
            $adopId = intval($item['adopcion_id']);
            $resSeg = $conexion->query("SELECT * FROM seguimientos_adopcion WHERE adopcion_id = {$adopId} ORDER BY tipo ASC");
            $seguimientos = [];
            if ($resSeg && $resSeg->num_rows > 0) {
                while ($rSeg = $resSeg->fetch_assoc()) {
                    $rSeg['id'] = intval($rSeg['id']);
                    $rSeg['adopcion_id'] = intval($rSeg['adopcion_id']);
                    $rSeg['tipo'] = intval($rSeg['tipo']);
                    if (!empty($rSeg['respuestas'])) {
                        $decResp = json_decode($rSeg['respuestas'], true);
                        if ($decResp) $rSeg['respuestas'] = $decResp;
                    }
                    $seguimientos[] = $rSeg;
                }
            } elseif ($item['estado_general'] === 'Aprobada') {
                // Generar los 4 hitos (7, 30, 60, 90 días) si no existen
                $fechaBase = !empty($item['fecha_solicitud']) ? $item['fecha_solicitud'] : date('Y-m-d');
                foreach ([7, 30, 60, 90] as $dias) {
                    $fechaProg = date('Y-m-d', strtotime($fechaBase . " +{$dias} days"));
                    $solId = intval($item['id']);
                    $stmtInsSeg = $conexion->prepare("INSERT INTO seguimientos_adopcion (adopcion_id, solicitud_id, tipo, fecha_programada, estado) VALUES (?, ?, ?, ?, 'Pendiente')");
                    if ($stmtInsSeg) {
                        $stmtInsSeg->bind_param("iiis", $adopId, $solId, $dias, $fechaProg);
                        $stmtInsSeg->execute();
                        $newId = $stmtInsSeg->insert_id;
                        $stmtInsSeg->close();
                        $seguimientos[] = [
                            "id" => $newId,
                            "adopcion_id" => $adopId,
                            "solicitud_id" => $solId,
                            "tipo" => $dias,
                            "fecha_programada" => $fechaProg,
                            "estado" => "Pendiente"
                        ];
                    }
                }
            }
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
                    $evidencia_imagen = $protocol . $host . '/petmatch/api/uploads/' . $fileName;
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

            // Actualizar solicitudes_adopcion
            $conexion->query("UPDATE solicitudes_adopcion SET estado = 'aprobada' WHERE id = {$solicitud_id}");

            // Actualizar adopciones
            $conexion->query("UPDATE adopciones SET estado = 'Adoptado' WHERE id = {$adopcion_id}");

            // Generar los 4 hitos de seguimiento en MySQL
            foreach ([7, 30, 60, 90] as $dias) {
                $fechaProg = date('Y-m-d', strtotime("+{$dias} days"));
                $stmtSeg = $conexion->prepare("INSERT INTO seguimientos_adopcion (adopcion_id, solicitud_id, tipo, fecha_programada, estado) VALUES (?, ?, ?, ?, 'Pendiente')");
                if ($stmtSeg) {
                    $stmtSeg->bind_param("iiis", $adopcion_id, $solicitud_id, $dias, $fechaProg);
                    $stmtSeg->execute();
                    $stmtSeg->close();
                }
            }

            // Actualizar animales a 'Adoptado'
            if ($animal_id) {
                $conexion->query("UPDATE animales SET estado = 'Adoptado' WHERE id = {$animal_id}");

                // Registrar en historial_estados_animal
                $stmtH = $conexion->prepare("INSERT INTO historial_estados_animal (animal_id, estado_anterior, estado_nuevo, usuario_id, motivo_observacion) VALUES (?, 'En proceso de adopción', 'Adoptado', ?, 'Solicitud de adopción formalmente aprobada por el administrador')");
                if ($stmtH) {
                    $stmtH->bind_param("ii", $animal_id, $solicitante_id);
                    $stmtH->execute();
                    $stmtH->close();
                }
            }

            echo json_encode([
                "exito" => true,
                "mensaje" => "Solicitud de adopción aprobada exitosamente. Mascota marcada como Adoptada.",
                "estado" => "Adoptado"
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
