<?php
header("Content-Type: application/json; charset=UTF-8");
include("conexion.php");
require_once __DIR__ . '/smtp_mailer.php';
require_once __DIR__ . '/mail_config.php';

if ($conexion->connect_error) {
    echo json_encode(["error" => "Error de conexión a la base de datos", "db_offline" => true]);
    exit();
}

// Asegurar que la columna solicita_admin existe
$checkCol = $conexion->query("SHOW COLUMNS FROM usuarios LIKE 'solicita_admin'");
if ($checkCol && $checkCol->num_rows == 0) {
    $conexion->query("ALTER TABLE usuarios ADD COLUMN solicita_admin TINYINT(1) DEFAULT 0");
}

$data = json_decode(file_get_contents("php://input"), true);
if (!$data) {
    $data = $_POST;
}

$action = isset($_GET['action']) ? $_GET['action'] : (isset($data['action']) ? $data['action'] : 'login');
$PIN_ADMIN = (string)env('ADMIN_PIN', '1234');
$ADMIN_TOKEN_SECRET = (string)env('ADMIN_TOKEN_SECRET', hash('sha256', __FILE__ . $PIN_ADMIN));
$ADMIN_TOKEN_TTL = 12 * 3600; // 12 horas

// Genera un token firmado (HMAC) que prueba que el administrador validó su PIN en el backend
function generarTokenAdmin($userId, $secret, $ttl) {
    $payload = intval($userId) . '.' . (time() + $ttl);
    return $payload . '.' . hash_hmac('sha256', $payload, $secret);
}

// Verifica firma y expiración del token de administrador
function tokenAdminValido($token, $userId, $secret) {
    $partes = explode('.', (string)$token);
    if (count($partes) !== 3) return false;
    list($id, $exp, $firma) = $partes;
    if (intval($id) !== intval($userId) || intval($exp) < time()) return false;
    return hash_equals(hash_hmac('sha256', $id . '.' . $exp, $secret), $firma);
}

$conexion->query("CREATE TABLE IF NOT EXISTS recuperacion_tokens (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL,
    token_hash CHAR(64) NOT NULL UNIQUE,
    expira_en DATETIME NOT NULL,
    usado TINYINT(1) NOT NULL DEFAULT 0,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX (usuario_id),
    INDEX (expira_en)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");

function correoValido($correo) {
    return filter_var($correo, FILTER_VALIDATE_EMAIL) !== false;
}

function contrasenaValida($contrasena) {
    return strlen($contrasena) >= 4;
}

switch ($action) {
    case 'login':
        $correo = isset($data['correo']) ? trim($data['correo']) : '';
        $contrasena = isset($data['contrasena']) ? trim($data['contrasena']) : '';
        $rolSolicitado = isset($data['rol']) ? trim($data['rol']) : 'usuario';
        $pinIngresado = isset($data['pin_admin']) ? trim($data['pin_admin']) : '';

        if (empty($correo) || empty($contrasena)) {
            echo json_encode(["exito" => false, "mensaje" => "Ingresa tu correo y contraseña"]);
            exit();
        }

        $solicitaAccesoAdmin = ($rolSolicitado === 'admin' || $rolSolicitado === 'administrador');

        $stmt = $conexion->prepare("SELECT id, nombre, apellido, correo, telefono, ciudad, rol, contrasena FROM usuarios WHERE correo = ? OR nombre = ? OR CONCAT(nombre, ' ', apellido) = ?");
        $stmt->bind_param("sss", $correo, $correo, $correo);
        $stmt->execute();
        $result = $stmt->get_result();

        if ($row = $result->fetch_assoc()) {
            $hashValido = password_verify($contrasena, $row['contrasena']);
            $legacyValido = hash_equals((string)$row['contrasena'], $contrasena) || hash_equals((string)$row['contrasena'], md5($contrasena));
            if ($hashValido || $legacyValido) {
                if ($legacyValido || password_needs_rehash($row['contrasena'], PASSWORD_DEFAULT)) {
                    $nuevoHash = password_hash($contrasena, PASSWORD_DEFAULT);
                    $rehashStmt = $conexion->prepare("UPDATE usuarios SET contrasena = ? WHERE id = ?");
                    $rehashStmt->bind_param("si", $nuevoHash, $row['id']);
                    $rehashStmt->execute();
                    $rehashStmt->close();
                }
                $rolNormalizado = ($row['rol'] === 'administrador' || $row['rol'] === 'admin') ? 'admin' : 'usuario';

                $tokenAdmin = null;
                if ($rolNormalizado === 'admin') {
                    // Una cuenta administradora NUNCA obtiene sesión de usuario normal.
                    if (!$solicitaAccesoAdmin || $pinIngresado === '') {
                        echo json_encode([
                            "exito" => false,
                            "requiere_pin" => true,
                            "mensaje" => "Esta cuenta es de administrador. Ingresa tu PIN de seguridad para continuar."
                        ]);
                        $stmt->close();
                        break;
                    }
                    if (!hash_equals($PIN_ADMIN, $pinIngresado)) {
                        echo json_encode(["exito" => false, "requiere_pin" => true, "mensaje" => "PIN de seguridad Administrador incorrecto"]);
                        $stmt->close();
                        break;
                    }
                    $tokenAdmin = generarTokenAdmin($row['id'], $ADMIN_TOKEN_SECRET, $ADMIN_TOKEN_TTL);
                } elseif ($solicitaAccesoAdmin && $pinIngresado !== '' && !hash_equals($PIN_ADMIN, $pinIngresado)) {
                    // Comportamiento previo para cuentas normales que eligen la pestaña Administrador
                    echo json_encode(["exito" => false, "mensaje" => "PIN de seguridad Administrador incorrecto"]);
                    $stmt->close();
                    break;
                }

                echo json_encode([
                    "admin_token" => $tokenAdmin,
                    "exito" => true,
                    "usuario" => [
                        "id" => $row['id'],
                        "nombre" => $row['nombre'],
                        "apellido" => $row['apellido'],
                        "correo" => $row['correo'],
                        "telefono" => $row['telefono'],
                        "ciudad" => $row['ciudad'],
                        "rol" => $rolNormalizado
                    ],
                    "mensaje" => "Inicio de sesión exitoso"
                ]);
            } else {
                echo json_encode(["exito" => false, "mensaje" => "Contraseña incorrecta"]);
            }
        } else {
            echo json_encode(["exito" => false, "mensaje" => "Usuario no registrado en la base de datos"]);
        }
        $stmt->close();
        break;

    case 'register':
        $nombre = isset($data['nombre']) ? trim($data['nombre']) : '';
        $apellido = isset($data['apellido']) ? trim($data['apellido']) : '';
        $correo = isset($data['correo']) ? trim($data['correo']) : '';
        $telefono = isset($data['telefono']) ? trim($data['telefono']) : '';
        $ciudad = isset($data['ciudad']) ? trim($data['ciudad']) : '';
        $contrasena = isset($data['contrasena']) ? trim($data['contrasena']) : '';
        $rolInput = isset($data['rol']) ? trim($data['rol']) : 'usuario';
        $rolDB = ($rolInput === 'admin' || $rolInput === 'administrador') ? 'administrador' : 'usuario';
        $pinIngresado = isset($data['pin_admin']) ? trim($data['pin_admin']) : '';

        if (empty($nombre) || !correoValido($correo) || !contrasenaValida($contrasena)) {
            echo json_encode(["exito" => false, "mensaje" => "Nombre, correo y contraseña válida son obligatorios"]);
            exit();
        }

        if ($rolDB === 'administrador' && $pinIngresado !== $PIN_ADMIN) {
            $rolDB = 'usuario';
            $solicita_admin = 1;
        } else {
            $solicita_admin = 0;
        }

        $checkStmt = $conexion->prepare("SELECT id FROM usuarios WHERE correo = ?");
        $checkStmt->bind_param("s", $correo);
        $checkStmt->execute();
        if ($checkStmt->get_result()->num_rows > 0) {
            echo json_encode(["exito" => false, "mensaje" => "El correo ya se encuentra registrado"]);
            $checkStmt->close();
            exit();
        }
        $checkStmt->close();

        $hashContrasena = password_hash($contrasena, PASSWORD_DEFAULT);
        $stmt = $conexion->prepare("INSERT INTO usuarios (nombre, apellido, correo, telefono, ciudad, contrasena, rol, solicita_admin) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
        $stmt->bind_param("sssssssi", $nombre, $apellido, $correo, $telefono, $ciudad, $hashContrasena, $rolDB, $solicita_admin);

        if ($stmt->execute()) {
            $id = $stmt->insert_id;
            echo json_encode([
                "admin_token" => ($rolDB === 'administrador') ? generarTokenAdmin($id, $ADMIN_TOKEN_SECRET, $ADMIN_TOKEN_TTL) : null,
                "exito" => true,
                "usuario" => [
                    "id" => $id,
                    "nombre" => $nombre,
                    "apellido" => $apellido,
                    "correo" => $correo,
                    "telefono" => $telefono,
                    "ciudad" => $ciudad,
                    "rol" => ($rolDB === 'administrador') ? 'admin' : 'usuario',
                    "solicita_admin" => $solicita_admin
                ],
                "mensaje" => ($solicita_admin === 1) ? "Registro exitoso. Se ha solicitado permiso de administrador." : "Registro guardado exitosamente"
            ]);
        } else {
            echo json_encode(["exito" => false, "mensaje" => "Error MySQL: " . $stmt->error]);
        }
        $stmt->close();
        break;

    case 'recover':
        $correo = isset($data['correo']) ? trim($data['correo']) : '';
        if (!correoValido($correo)) {
            echo json_encode(["exito" => false, "mensaje" => "Escribe un correo válido"]);
            break;
        }

        $stmt = $conexion->prepare("SELECT id, nombre, correo FROM usuarios WHERE correo = ? LIMIT 1");
        $stmt->bind_param("s", $correo);
        $stmt->execute();
        $usuario = $stmt->get_result()->fetch_assoc();
        $stmt->close();

        $mensajeGenerico = "Si el correo está registrado, recibirás instrucciones para recuperar tu contraseña.";
        if (!$usuario) {
            echo json_encode(["exito" => true, "mensaje" => $mensajeGenerico]);
            break;
        }

        $token = bin2hex(random_bytes(32));
        $tokenHash = hash('sha256', $token);
        $expira = date('Y-m-d H:i:s', time() + 3600);
        $conexion->query("DELETE FROM recuperacion_tokens WHERE usuario_id = " . intval($usuario['id']) . " OR expira_en < NOW()");
        $tokenStmt = $conexion->prepare("INSERT INTO recuperacion_tokens (usuario_id, token_hash, expira_en) VALUES (?, ?, ?)");
        $tokenStmt->bind_param("iss", $usuario['id'], $tokenHash, $expira);
        $tokenStmt->execute();
        $tokenStmt->close();

        $enlace = PETMATCH_RESET_URL . '?token=' . urlencode($token);
        $nombre = htmlspecialchars($usuario['nombre'], ENT_QUOTES, 'UTF-8');
        $html = '<div style="font-family:Arial,sans-serif;color:#344054;max-width:560px">'
            . '<h2 style="color:#007C91">PetMatch</h2>'
            . '<p>Hola ' . $nombre . ', recibimos una solicitud para restablecer tu contraseña.</p>'
            . '<p><a href="' . htmlspecialchars($enlace, ENT_QUOTES, 'UTF-8') . '" style="background:#00A9C7;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none">Restablecer contraseña</a></p>'
            . '<p>Este enlace vence en una hora. Si no solicitaste el cambio, puedes ignorar este correo.</p>'
            . '</div>';
        try {
            enviarCorreoSmtp($usuario['correo'], 'Restablecer contraseña de PetMatch', $html);
            echo json_encode(["exito" => true, "mensaje" => $mensajeGenerico]);
        } catch (Throwable $e) {
            error_log('Error enviando recuperación PetMatch: ' . $e->getMessage());
            echo json_encode(["exito" => false, "mensaje" => "No se pudo enviar el correo. Revisa la configuración SMTP."]);
        }
        break;

    case 'reset_password':
        $token = isset($data['token']) ? trim($data['token']) : '';
        $nuevaContrasena = isset($data['contrasena']) ? trim($data['contrasena']) : '';
        
        if (empty($token) || !contrasenaValida($nuevaContrasena)) {
            echo json_encode(["exito" => false, "mensaje" => "La contraseña no cumple con los requisitos mínimos."]);
            break;
        }

        $tokenHash = hash('sha256', $token);
        
        // Verificar token
        $stmt = $conexion->prepare("SELECT id, usuario_id, expira_en, usado FROM recuperacion_tokens WHERE token_hash = ? LIMIT 1");
        $stmt->bind_param("s", $tokenHash);
        $stmt->execute();
        $res = $stmt->get_result();
        $tokenRecord = $res->fetch_assoc();
        $stmt->close();

        if (!$tokenRecord || $tokenRecord['usado'] == 1 || strtotime($tokenRecord['expira_en']) < time()) {
            echo json_encode(["exito" => false, "mensaje" => "El enlace de recuperación es inválido o ha expirado."]);
            break;
        }

        // Actualizar contraseña
        $hashContrasena = password_hash($nuevaContrasena, PASSWORD_DEFAULT);
        $updStmt = $conexion->prepare("UPDATE usuarios SET contrasena = ? WHERE id = ?");
        $updStmt->bind_param("si", $hashContrasena, $tokenRecord['usuario_id']);
        
        if ($updStmt->execute()) {
            // Invalidar token
            $invStmt = $conexion->prepare("UPDATE recuperacion_tokens SET usado = 1 WHERE id = ?");
            $invStmt->bind_param("i", $tokenRecord['id']);
            $invStmt->execute();
            $invStmt->close();
            
            echo json_encode(["exito" => true, "mensaje" => "Contraseña actualizada correctamente."]);
        } else {
            echo json_encode(["exito" => false, "mensaje" => "No se pudo actualizar la contraseña."]);
        }
        $updStmt->close();
        break;

    case 'verify_admin':
        // Verifica que la sesión administrativa fue obtenida validando el PIN en el backend
        $user_id = isset($data['user_id']) ? intval($data['user_id']) : 0;
        $token = isset($data['admin_token']) ? (string)$data['admin_token'] : '';
        $valido = false;
        if ($user_id > 0 && tokenAdminValido($token, $user_id, $ADMIN_TOKEN_SECRET)) {
            $stmtV = $conexion->prepare("SELECT rol FROM usuarios WHERE id = ?");
            $stmtV->bind_param("i", $user_id);
            $stmtV->execute();
            $rowV = $stmtV->get_result()->fetch_assoc();
            $stmtV->close();
            $valido = $rowV && ($rowV['rol'] === 'administrador' || $rowV['rol'] === 'admin');
        }
        echo json_encode(["valido" => $valido]);
        break;

    case 'estadisticas':
        require __DIR__ . '/estadisticas.php';
        exit();

    case 'list_users':
        $sql = "SELECT id, nombre, apellido, correo, telefono, ciudad, rol, fecha_registro, solicita_admin FROM usuarios ORDER BY id DESC";
        $result = $conexion->query($sql);
        $usuarios = [];
        if ($result) {
            while ($row = $result->fetch_assoc()) {
                $row['rol'] = ($row['rol'] === 'administrador') ? 'admin' : 'usuario';
                $usuarios[] = $row;
            }
        }
        echo json_encode($usuarios);
        break;

    case 'promote_admin':
        $user_id = isset($data['user_id']) ? intval($data['user_id']) : 0;
        $stmt = $conexion->prepare("UPDATE usuarios SET rol = 'administrador', solicita_admin = 0 WHERE id = ?");
        $stmt->bind_param("i", $user_id);
        if ($stmt->execute()) {
            echo json_encode(["exito" => true, "mensaje" => "Usuario ascendido a Administrador en TablePlus"]);
        } else {
            echo json_encode(["exito" => false, "mensaje" => "Error al actualizar rol"]);
        }
        $stmt->close();
        break;

    case 'delete_user':
        $user_id = isset($data['user_id']) ? intval($data['user_id']) : (isset($_GET['user_id']) ? intval($_GET['user_id']) : 0);
        $admin_id = isset($data['admin_id']) ? intval($data['admin_id']) : (isset($data['usuario_solicitante_id']) ? intval($data['usuario_solicitante_id']) : 0);

        if ($user_id <= 0) {
            echo json_encode(["exito" => false, "mensaje" => "ID de usuario inválido"]);
            exit();
        }

        // Validación de permisos de administrador si se indica solicitante
        if ($admin_id > 0) {
            $stmtAdm = $conexion->prepare("SELECT rol FROM usuarios WHERE id = ?");
            $stmtAdm->bind_param("i", $admin_id);
            $stmtAdm->execute();
            $admRes = $stmtAdm->get_result()->fetch_assoc();
            $stmtAdm->close();
            $isAdmin = ($admRes && ($admRes['rol'] === 'administrador' || $admRes['rol'] === 'admin'));
            if (!$isAdmin) {
                http_response_code(403);
                echo json_encode(["exito" => false, "mensaje" => "Solo los administradores pueden eliminar cuentas de usuario"]);
                exit();
            }
        }

        // PRESERVAR REGISTROS HISTÓRICOS ANTES DE ELIMINAR EL USUARIO:
        // 1. Desvincular de animales (reportes de perdidos, encontrados, abandonos, etc.)
        @$conexion->query("UPDATE animales SET usuario_id = NULL WHERE usuario_id = {$user_id}");
        // 2. Desvincular de publicaciones de adopción
        @$conexion->query("UPDATE adopciones SET usuario_id = NULL WHERE usuario_id = {$user_id}");
        // 3. Desvincular de solicitudes de adopción
        @$conexion->query("UPDATE solicitudes_adopcion SET usuario_id = NULL WHERE usuario_id = {$user_id}");
        // 4. Desvincular de avistamientos
        @$conexion->query("UPDATE avistamientos SET usuario_id = NULL WHERE usuario_id = {$user_id}");
        // 5. Desvincular de denuncias
        @$conexion->query("UPDATE denuncias SET usuario_id = NULL WHERE usuario_id = {$user_id}");
        // 6. Desvincular de historial de estados de animales
        @$conexion->query("UPDATE historial_estados_animal SET usuario_id = NULL WHERE usuario_id = {$user_id}");
        // 7. Eliminar tokens de recuperación del usuario
        @$conexion->query("DELETE FROM recuperacion_tokens WHERE usuario_id = {$user_id}");

        // Finalmente, eliminar la cuenta del usuario
        $stmt = $conexion->prepare("DELETE FROM usuarios WHERE id = ?");
        $stmt->bind_param("i", $user_id);
        if ($stmt->execute()) {
            echo json_encode(["exito" => true, "mensaje" => "Usuario eliminado exitosamente. Todos sus reportes y registros históricos han sido conservados."]);
        } else {
            echo json_encode(["exito" => false, "mensaje" => "Error al eliminar usuario: " . $conexion->error]);
        }
        $stmt->close();
        break;

    case 'update_user':
        $user_id = isset($data['user_id']) ? intval($data['user_id']) : 0;
        $nombre = isset($data['nombre']) ? trim($data['nombre']) : '';
        $apellido = isset($data['apellido']) ? trim($data['apellido']) : '';
        $correo = isset($data['correo']) ? trim($data['correo']) : '';
        $telefono = isset($data['telefono']) ? trim($data['telefono']) : '';
        $ciudad = isset($data['ciudad']) ? trim($data['ciudad']) : '';
        $rol = isset($data['rol']) ? trim($data['rol']) : 'usuario';
        $rolDB = ($rol === 'admin' || $rol === 'administrador') ? 'administrador' : 'usuario';
        
        $stmt = $conexion->prepare("UPDATE usuarios SET nombre=?, apellido=?, correo=?, telefono=?, ciudad=?, rol=? WHERE id=?");
        $stmt->bind_param("ssssssi", $nombre, $apellido, $correo, $telefono, $ciudad, $rolDB, $user_id);
        if ($stmt->execute()) {
            echo json_encode(["exito" => true, "mensaje" => "Usuario modificado"]);
        } else {
            echo json_encode(["exito" => false, "mensaje" => "Error al modificar usuario"]);
        }
        $stmt->close();
        break;
}

$conexion->close();
?>
