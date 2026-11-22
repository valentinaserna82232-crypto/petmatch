<?php
require_once __DIR__ . '/session_auth.php';
header("Content-Type: application/json; charset=UTF-8");

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(200);
    exit();
}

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

switch ($method) {
    case 'GET':
        $currentUser = petmatch_require_user($conexion);
        $usuario_id = $currentUser['id'];

        // Consultar notificaciones del usuario
        $stmt = $conexion->prepare("SELECT n.*, a.nombre as nombre_mascota, a.foto as foto_mascota, a.especie as especie_mascota 
                                   FROM notificaciones n 
                                   LEFT JOIN animales a ON n.animal_id = a.id 
                                   WHERE n.usuario_id = ? 
                                   ORDER BY n.id DESC 
                                   LIMIT 50");
        $stmt->bind_param("i", $usuario_id);
        $stmt->execute();
        $res = $stmt->get_result();

        $notificaciones = [];
        $no_leidas = 0;

        while ($row = $res->fetch_assoc()) {
            $row['id'] = intval($row['id']);
            $row['usuario_id'] = intval($row['usuario_id']);
            $row['animal_id'] = !empty($row['animal_id']) ? intval($row['animal_id']) : null;
            $row['leida'] = (bool)$row['leida'];
            if (!$row['leida']) {
                $no_leidas++;
            }
            if (!empty($row['datos_extra'])) {
                $row['datos_extra'] = json_decode($row['datos_extra'], true);
            }
            $notificaciones[] = $row;
        }
        $stmt->close();

        echo json_encode([
            "exito" => true,
            "notificaciones" => $notificaciones,
            "no_leidas" => $no_leidas
        ]);
        break;

    case 'POST':
        $action = isset($_GET['action']) ? trim($_GET['action']) : (isset($input['action']) ? trim($input['action']) : '');
        $currentUser = petmatch_require_user($conexion);
        petmatch_require_csrf();
        $usuario_id = $currentUser['id'];

        if ($action === 'marcar_leida') {
            $notificacion_id = isset($input['id']) ? intval($input['id']) : (isset($_GET['id']) ? intval($_GET['id']) : 0);

            if ($notificacion_id > 0) {
                $stmt = $conexion->prepare("UPDATE notificaciones SET leida = 1 WHERE id = ? AND usuario_id = ?");
                $stmt->bind_param("ii", $notificacion_id, $usuario_id);
                $stmt->execute();
                $owned = $stmt->affected_rows > 0;
                $stmt->close();
            } elseif ($usuario_id > 0) {
                // Marcar todas como leídas para este usuario
                $stmt = $conexion->prepare("UPDATE notificaciones SET leida = 1 WHERE usuario_id = ?");
                $stmt->bind_param("i", $usuario_id);
                $stmt->execute();
                $stmt->close();
            }

            if (isset($owned) && !$owned) {
                http_response_code(404);
                echo json_encode(["exito" => false, "mensaje" => "Notificación no encontrada."]);
            } else {
                echo json_encode(["exito" => true, "mensaje" => "Notificación marcada como leída"]);
            }
            exit();
        }

        if ($action === 'eliminar') {
            $notificacion_id = isset($input['id']) ? intval($input['id']) : (isset($_GET['id']) ? intval($_GET['id']) : 0);
            if ($notificacion_id > 0) {
                $stmt = $conexion->prepare("DELETE FROM notificaciones WHERE id = ? AND usuario_id = ?");
                $stmt->bind_param("ii", $notificacion_id, $usuario_id);
                $stmt->execute();
                $owned = $stmt->affected_rows > 0;
                $stmt->close();
                if (!$owned) {
                    http_response_code(404);
                    echo json_encode(["exito" => false, "mensaje" => "Notificación no encontrada."]);
                } else {
                    echo json_encode(["exito" => true, "mensaje" => "Notificación eliminada"]);
                }
            } else {
                echo json_encode(["exito" => false, "mensaje" => "ID de notificación no válido"]);
            }
            exit();
        }

        petmatch_require_admin($conexion);
        // Creación manual reservada a administradores; operaciones automáticas se insertan internamente.
        $destinatario_id = isset($input['destinatario_id']) ? intval($input['destinatario_id']) : 0;
        $animal_id = isset($input['animal_id']) ? intval($input['animal_id']) : null;
        $tipo = isset($input['tipo']) ? trim($input['tipo']) : 'ubicacion_actualizada';
        $titulo = isset($input['titulo']) ? trim($input['titulo']) : 'Novedades de tu mascota';
        $mensaje = isset($input['mensaje']) ? trim($input['mensaje']) : 'Se ha actualizado la información de tu mascota.';
        $ubicacion_nueva = isset($input['ubicacion_nueva']) ? trim($input['ubicacion_nueva']) : null;
        $datos_extra = isset($input['datos_extra']) ? (is_array($input['datos_extra']) ? json_encode($input['datos_extra']) : $input['datos_extra']) : null;

        if ($destinatario_id <= 0) {
            echo json_encode(["exito" => false, "mensaje" => "Usuario destinatario inválido"]);
            exit();
        }

        // Evitar notificaciones duplicadas (misma mascota, misma ubicación en los últimos 15 minutos)
        if ($animal_id && $ubicacion_nueva) {
            $checkDup = $conexion->prepare("SELECT id FROM notificaciones WHERE usuario_id = ? AND animal_id = ? AND ubicacion_nueva = ? AND fecha_hora >= DATE_SUB(NOW(), INTERVAL 15 MINUTE) LIMIT 1");
            if ($checkDup) {
                $checkDup->bind_param("iis", $destinatario_id, $animal_id, $ubicacion_nueva);
                $checkDup->execute();
                $dupRes = $checkDup->get_result();
                if ($dupRes && $dupRes->num_rows > 0) {
                    $checkDup->close();
                    echo json_encode(["exito" => true, "mensaje" => "Notificación ya registrada recientemente (evitado duplicado)"]);
                    exit();
                }
                $checkDup->close();
            }
        }

        $stmt = $conexion->prepare("INSERT INTO notificaciones (usuario_id, animal_id, tipo, titulo, mensaje, ubicacion_nueva, datos_extra) VALUES (?, ?, ?, ?, ?, ?, ?)");
        $stmt->bind_param("iisssss", $destinatario_id, $animal_id, $tipo, $titulo, $mensaje, $ubicacion_nueva, $datos_extra);
        
        if ($stmt->execute()) {
            echo json_encode(["exito" => true, "id" => $stmt->insert_id, "mensaje" => "Notificación creada con éxito"]);
        } else {
            echo json_encode(["exito" => false, "mensaje" => "Error al guardar notificación: " . $stmt->error]);
        }
        $stmt->close();
        break;
}

$conexion->close();
?>
