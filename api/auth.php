<?php
header("Content-Type: application/json; charset=UTF-8");
require_once __DIR__ . '/session_auth.php';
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
$ADMIN_PIN = (string)env('ADMIN_PIN', '');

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
    $tieneEspecial = strpbrk($contrasena, '!@#$%^&*(),.?":{}|<>_-[]\\/') !== false;
    return strlen($contrasena) >= 8
        && preg_match('/[A-Z]/', $contrasena)
        && preg_match('/[a-z]/', $contrasena)
        && preg_match('/[0-9]/', $contrasena)
        && $tieneEspecial;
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

                if ($solicitaAccesoAdmin && $rolNormalizado !== 'admin') {
                    echo json_encode([
                        "exito" => false,
                        "mensaje" => "Esta cuenta no tiene permisos de administrador."
                    ]);
                    $stmt->close();
                    break;
                }

                if ($rolNormalizado === 'admin' && (!$solicitaAccesoAdmin || $ADMIN_PIN === '' || !hash_equals($ADMIN_PIN, $pinIngresado))) {
                    echo json_encode([
                        "exito" => false,
                        "requiere_pin" => true,
                        "mensaje" => $ADMIN_PIN === ''
                            ? "El acceso administrador no está configurado. Define ADMIN_PIN en api/.env."
                            : "Credenciales de administrador incorrectas."
                    ]);
                    $stmt->close();
                    break;
                }

                session_regenerate_id(true);
                $_SESSION['user_id'] = intval($row['id']);
                $_SESSION['last_activity'] = time();
                $csrfToken = petmatch_create_csrf_token();

                echo json_encode([
                    "exito" => true,
                    "csrf_token" => $csrfToken,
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
                echo json_encode(["exito" => false, "mensaje" => "Correo o contraseña incorrectos"]);
            }
        } else {
            echo json_encode(["exito" => false, "mensaje" => "Correo o contraseña incorrectos"]);
        }
        $stmt->close();
        break;

    case 'register':
        $nombre = isset($data['nombre']) ? trim($data['nombre']) : '';
        $apellido = isset($data['apellido']) ? trim($data['apellido']) : '';
        $documento = isset($data['documento']) && is_string($data['documento']) ? $data['documento'] : '';
        $fechaNacimientoInput = isset($data['fecha_nacimiento']) && is_string($data['fecha_nacimiento'])
            ? trim($data['fecha_nacimiento'])
            : '';
        $correo = isset($data['correo']) ? trim($data['correo']) : '';
        $telefono = isset($data['telefono']) ? trim($data['telefono']) : '';
        $ciudad = isset($data['ciudad']) ? trim($data['ciudad']) : '';
        $contrasena = isset($data['contrasena']) ? trim($data['contrasena']) : '';
        $rolInput = isset($data['rol']) ? trim($data['rol']) : 'usuario';
        $rolDB = 'usuario';

        // Validación de campos obligatorios
        if (empty($nombre) || empty($apellido)) {
            echo json_encode(["exito" => false, "mensaje" => "Nombre y apellido son obligatorios"]);
            exit();
        }
        if (!correoValido($correo)) {
            echo json_encode(["exito" => false, "mensaje" => "El correo electrónico no tiene un formato válido"]);
            exit();
        }
        if (!contrasenaValida($contrasena)) {
            echo json_encode(["exito" => false, "mensaje" => "La contraseña no cumple con los requisitos mínimos (8 caracteres, mayúscula, minúscula, número y carácter especial)"]);
            exit();
        }
        $telefonoNormalizado = preg_replace('/[\s().-]/', '', $telefono);
        if (!preg_match('/^(?:\+?57)?3\d{9}$/', $telefonoNormalizado)) {
            echo json_encode(["exito" => false, "mensaje" => "Ingresa un celular colombiano válido de 10 dígitos, opcionalmente con +57"]);
            exit();
        }
        if (empty($ciudad)) {
            echo json_encode(["exito" => false, "mensaje" => "La ciudad es obligatoria"]);
            exit();
        }
        if ($fechaNacimientoInput === '') {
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
            echo json_encode(["exito" => false, "mensaje" => "Ingresa una fecha de nacimiento válida."]);
            exit();
        }

        $hoy = new DateTimeImmutable('today');
        if ($fechaNacimiento > $hoy) {
            echo json_encode(["exito" => false, "mensaje" => "La fecha de nacimiento no puede ser futura."]);
            exit();
        }
        if ($fechaNacimiento->diff($hoy)->y < 18) {
            echo json_encode(["exito" => false, "mensaje" => "Lo sentimos, PetMatch es una plataforma exclusiva para mayores de 18 años"]);
            exit();
        }

        // El documento se conserva como texto para preservar ceros iniciales.
        if (!preg_match('/^[1-9]\d{7}(\d{2})?$/D', $documento)) {
            $mensajeDocumento = strpos($documento, '0') === 0
                ? "El documento de identidad no puede comenzar con cero"
                : "El documento de identidad debe tener exactamente 8 o 10 dígitos numéricos";
            echo json_encode(["exito" => false, "mensaje" => $mensajeDocumento]);
            exit();
        }

        $solicita_admin = in_array($rolInput, ['admin', 'administrador'], true) ? 1 : 0;

        // Asegurar que la columna documento existe
        $checkDocCol = $conexion->query("SHOW COLUMNS FROM usuarios LIKE 'documento'");
        if ($checkDocCol && $checkDocCol->num_rows == 0) {
            $conexion->query("ALTER TABLE usuarios ADD COLUMN documento VARCHAR(10) DEFAULT NULL");
        }
        $checkBirthCol = $conexion->query("SHOW COLUMNS FROM usuarios LIKE 'fecha_nacimiento'");
        if (!$checkBirthCol) {
            http_response_code(500);
            echo json_encode(["exito" => false, "mensaje" => "No se pudo verificar el campo de fecha de nacimiento en la base de datos."]);
            exit();
        }
        if ($checkBirthCol->num_rows == 0 && !$conexion->query("ALTER TABLE usuarios ADD COLUMN fecha_nacimiento DATE DEFAULT NULL")) {
            http_response_code(500);
            echo json_encode(["exito" => false, "mensaje" => "No se pudo preparar el almacenamiento de la fecha de nacimiento."]);
            exit();
        }

        // Verificar correo duplicado
        $checkStmt = $conexion->prepare("SELECT id FROM usuarios WHERE correo = ?");
        $checkStmt->bind_param("s", $correo);
        $checkStmt->execute();
        if ($checkStmt->get_result()->num_rows > 0) {
            echo json_encode(["exito" => false, "mensaje" => "El correo ya se encuentra registrado"]);
            $checkStmt->close();
            exit();
        }
        $checkStmt->close();

        // Verificar documento duplicado
        $checkDocStmt = $conexion->prepare("SELECT id FROM usuarios WHERE documento = ?");
        $checkDocStmt->bind_param("s", $documento);
        $checkDocStmt->execute();
        if ($checkDocStmt->get_result()->num_rows > 0) {
            echo json_encode(["exito" => false, "mensaje" => "Ya existe una cuenta registrada con este documento de identidad"]);
            $checkDocStmt->close();
            exit();
        }
        $checkDocStmt->close();

        $hashContrasena = password_hash($contrasena, PASSWORD_DEFAULT);
        $fechaNacimientoSql = $fechaNacimiento->format('Y-m-d');
        $stmt = $conexion->prepare("INSERT INTO usuarios (nombre, apellido, documento, fecha_nacimiento, correo, telefono, ciudad, contrasena, rol, solicita_admin) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
        $stmt->bind_param("sssssssssi", $nombre, $apellido, $documento, $fechaNacimientoSql, $correo, $telefono, $ciudad, $hashContrasena, $rolDB, $solicita_admin);

        if ($stmt->execute()) {
            $id = $stmt->insert_id;
            session_regenerate_id(true);
            $_SESSION['user_id'] = intval($id);
            $_SESSION['last_activity'] = time();
            $csrfToken = petmatch_create_csrf_token();
            echo json_encode([
                "exito" => true,
                "csrf_token" => $csrfToken,
                "usuario" => [
                    "id" => $id,
                    "nombre" => $nombre,
                    "apellido" => $apellido,
                    "correo" => $correo,
                    "telefono" => $telefono,
                    "ciudad" => $ciudad,
                    "rol" => 'usuario',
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

        $resetUrlParts = parse_url(PETMATCH_RESET_URL);
        $resetHost = strtolower($resetUrlParts['host'] ?? '');
        $isLoopbackReset = in_array($resetHost, ['localhost', '127.0.0.1', '::1'], true);
        if (empty($resetUrlParts['scheme']) || empty($resetUrlParts['host']) || ($resetUrlParts['scheme'] !== 'https' && !$isLoopbackReset)) {
            http_response_code(500);
            error_log('PetMatch password reset URL is not configured for HTTPS or local development.');
            echo json_encode(["exito" => false, "mensaje" => "La recuperación de contraseña no está configurada de forma segura."]);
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

    case 'verify_session':
        $currentUser = petmatch_current_user($conexion);
        echo json_encode([
            "valido" => (bool)$currentUser,
            "csrf_token" => $currentUser ? petmatch_create_csrf_token() : null,
            "usuario" => $currentUser ? [
                "id" => $currentUser['id'],
                "nombre" => $currentUser['nombre'],
                "apellido" => $currentUser['apellido'],
                "correo" => $currentUser['correo'],
                "telefono" => $currentUser['telefono'],
                "ciudad" => $currentUser['ciudad'],
                "rol" => petmatch_is_admin($currentUser) ? 'admin' : 'usuario'
            ] : null
        ]);
        break;

    case 'verify_admin':
        $currentUser = petmatch_current_user($conexion);
        echo json_encode(["valido" => petmatch_is_admin($currentUser)]);
        break;

    case 'logout':
        petmatch_require_user($conexion);
        petmatch_require_csrf();
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $cookie = session_get_cookie_params();
            setcookie(session_name(), '', [
                'expires' => time() - 42000,
                'path' => $cookie['path'],
                'domain' => $cookie['domain'],
                'secure' => $cookie['secure'],
                'httponly' => $cookie['httponly'],
                'samesite' => $cookie['samesite'] ?? 'Lax'
            ]);
        }
        session_destroy();
        echo json_encode(["exito" => true]);
        break;

    case 'estadisticas':
        require __DIR__ . '/estadisticas.php';
        exit();

    case 'list_users':
        petmatch_require_admin($conexion);
        petmatch_require_csrf();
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
        petmatch_require_admin($conexion);
        petmatch_require_csrf();
        $user_id = isset($data['user_id']) ? intval($data['user_id']) : 0;
        if ($user_id <= 0) {
            http_response_code(400);
            echo json_encode(["exito" => false, "mensaje" => "ID de usuario inválido"]);
            break;
        }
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
        $currentAdmin = petmatch_require_admin($conexion);
        petmatch_require_csrf();
        $user_id = isset($data['user_id']) ? intval($data['user_id']) : (isset($_GET['user_id']) ? intval($_GET['user_id']) : 0);

        if ($user_id <= 0 || $user_id === $currentAdmin['id']) {
            echo json_encode(["exito" => false, "mensaje" => "ID de usuario inválido"]);
            exit();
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
        $currentUser = petmatch_require_user($conexion);
        petmatch_require_csrf();
        $user_id = isset($data['user_id']) ? intval($data['user_id']) : 0;
        $nombre = isset($data['nombre']) ? trim($data['nombre']) : '';
        $apellido = isset($data['apellido']) ? trim($data['apellido']) : '';
        $correo = isset($data['correo']) ? trim($data['correo']) : '';
        $telefono = isset($data['telefono']) ? trim($data['telefono']) : '';
        $ciudad = isset($data['ciudad']) ? trim($data['ciudad']) : '';
        if ($user_id <= 0 || (!petmatch_is_admin($currentUser) && $user_id !== $currentUser['id'])) {
            http_response_code(403);
            echo json_encode(["exito" => false, "mensaje" => "No tienes permiso para modificar esta cuenta."]);
            exit();
        }
        if ($nombre === '' || !correoValido($correo)) {
            http_response_code(400);
            echo json_encode(["exito" => false, "mensaje" => "Nombre y correo válido son obligatorios."]);
            exit();
        }
        
        $stmt = $conexion->prepare("UPDATE usuarios SET nombre=?, apellido=?, correo=?, telefono=?, ciudad=? WHERE id=?");
        $stmt->bind_param("sssssi", $nombre, $apellido, $correo, $telefono, $ciudad, $user_id);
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
