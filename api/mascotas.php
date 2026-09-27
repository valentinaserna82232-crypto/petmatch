<?php
header("Content-Type: application/json; charset=UTF-8");
include("conexion.php");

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

$tablaMascotas = $hasAnimales ? 'animales' : 'mascotas';

function normalizarFilaMascota($row) {
    // Normalizar ID
    $row['id'] = intval($row['id']);

    // Normalizar Género (sexo)
    $sexoVal = strtolower(trim($row['sexo'] ?? ($row['genero'] ?? '')));
    if ($sexoVal === '0' || $sexoVal === 'hembra' || $sexoVal === 'femenino' || $sexoVal === 'female') {
        $row['genero'] = 'Hembra';
    } elseif ($sexoVal === '1' || $sexoVal === 'macho' || $sexoVal === 'masculino' || $sexoVal === 'male') {
        $row['genero'] = 'Macho';
    } else {
        $row['genero'] = !empty($row['sexo']) ? ucfirst($row['sexo']) : (!empty($row['genero']) ? ucfirst($row['genero']) : 'Hembra');
    }

    // Normalizar Imagen / Foto
    $row['imagen'] = !empty($row['foto']) ? $row['foto'] : (!empty($row['imagen']) ? $row['imagen'] : 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=800&q=80');

    // Normalizar Ubicación
    if (empty($row['ubicacion'])) {
        $row['ubicacion'] = 'A 2km de distancia';
    }

    // Normalizar Edad
    if (isset($row['edad']) && is_numeric($row['edad'])) {
        $row['edad'] = $row['edad'] . ($row['edad'] == 1 ? ' año' : ' años');
    } elseif (empty($row['edad'])) {
        $row['edad'] = '1 año';
    }

    // Normalizar Peso
    if (empty($row['peso'])) {
        $row['peso'] = '4kg';
    }

    // Normalizar Vacunado
    if (empty($row['vacunado'])) {
        $row['vacunado'] = 'Al día';
    }

    // Normalizar Responsable
    if (empty($row['responsable_nombre'])) {
        $row['responsable_nombre'] = 'Fundación PetMatch';
    }

    $row['es_destacado'] = isset($row['es_destacado']) ? (bool)$row['es_destacado'] : false;

    return $row;
}

switch ($method) {
    case 'GET':
        $id = isset($_GET['id']) ? intval($_GET['id']) : 0;
        $especie = isset($_GET['especie']) ? trim($_GET['especie']) : '';
        $busqueda = isset($_GET['q']) ? trim($_GET['q']) : '';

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
                $res = normalizarFilaMascota($res);
            }
            echo json_encode($res ? $res : ["mensaje" => "Mascota no encontrada"]);
            $stmt->close();
        } else {
            if ($hasAnimales) {
                $sql = "SELECT a.*, u.nombre as responsable_nombre, u.telefono as responsable_contacto FROM animales a LEFT JOIN usuarios u ON a.usuario_id = u.id WHERE a.estado = 'disponible'";
                $prefix = "a.";
            } else {
                $sql = "SELECT * FROM mascotas WHERE 1=1";
                $prefix = "";
            }

            $params = [];
            $types = "";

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
                $mascotas[] = normalizarFilaMascota($row);
            }
            echo json_encode($mascotas);
            $stmt->close();
        }
        break;

    case 'POST':
        $nombre = isset($input['nombre']) ? trim($input['nombre']) : '';
        $especie = isset($input['especie']) ? trim($input['especie']) : 'Perro';
        $raza = isset($input['raza']) ? trim($input['raza']) : '';
        $genero = isset($input['genero']) ? trim($input['genero']) : (isset($input['sexo']) ? trim($input['sexo']) : 'Macho');
        $edad = isset($input['edad']) ? trim($input['edad']) : '1 año';
        $peso = isset($input['peso']) ? trim($input['peso']) : '4kg';
        $vacunado = isset($input['vacunado']) ? trim($input['vacunado']) : 'Al día';
        $descripcion = isset($input['descripcion']) ? trim($input['descripcion']) : '';
        $ubicacion = isset($input['ubicacion']) ? trim($input['ubicacion']) : 'A 2km de distancia';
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
                $imagen = $protocol . $host . '/petmatch/api/uploads/' . $fileName;
            }
        }

        // Validar que el usuario_id exista para evitar fallo de Foreign Key en la tabla animales
        $usuario_id = isset($input['usuario_id']) ? intval($input['usuario_id']) : 0;
        $validUser = false;
        if ($usuario_id > 0) {
            $uCheck = $conexion->query("SELECT id FROM usuarios WHERE id = {$usuario_id}");
            if ($uCheck && $uCheck->num_rows > 0) {
                $validUser = true;
            }
        }
        if (!$validUser) {
            $uFallback = $conexion->query("SELECT id FROM usuarios ORDER BY id ASC LIMIT 1");
            if ($uFallback && $rowU = $uFallback->fetch_assoc()) {
                $usuario_id = intval($rowU['id']);
            } else {
                $conexion->query("INSERT INTO usuarios (nombre, correo, rol) VALUES ('PetMatch Admin', 'admin@petmatch.com', 'administrador')");
                $usuario_id = $conexion->insert_id;
            }
        }

        $edadInt = intval(preg_replace('/[^0-9]/', '', $edad));
        if ($edadInt == 0) $edadInt = 1;

        $insertId = 0;

        if ($hasAnimales) {
            $stmt = $conexion->prepare("INSERT INTO animales (usuario_id, nombre, especie, raza, edad, sexo, estado, descripcion, ubicacion, foto) VALUES (?, ?, ?, ?, ?, ?, 'disponible', ?, ?, ?)");
            $stmt->bind_param("isssissss", $usuario_id, $nombre, $especie, $raza, $edadInt, $genero, $descripcion, $ubicacion, $imagen);
            if ($stmt->execute()) {
                $insertId = $stmt->insert_id;
            } else {
                echo json_encode(["exito" => false, "mensaje" => "Error MySQL (animales): " . $stmt->error]);
                $stmt->close();
                exit();
            }
            $stmt->close();

            // Sincronizar también en la tabla mascotas si existe
            if ($hasMascotas && $insertId > 0) {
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
        if ($id <= 0) {
            echo json_encode(["exito" => false, "mensaje" => "ID inválido"]);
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
                $imagen = $protocol . $host . '/petmatch/api/uploads/' . $fileName;
            }
        }

        $edadInt = intval(preg_replace('/[^0-9]/', '', $edad));
        if ($edadInt == 0) $edadInt = 1;

        if ($hasAnimales) {
            $stmt = $conexion->prepare("UPDATE animales SET nombre=?, especie=?, raza=?, edad=?, sexo=?, descripcion=?, ubicacion=?, foto=? WHERE id=?");
            $stmt->bind_param("ssssisssi", $nombre, $especie, $raza, $edadInt, $genero, $descripcion, $ubicacion, $imagen, $id);
            $stmt->execute();
            $stmt->close();
        }

        if ($hasMascotas) {
            $stmt = $conexion->prepare("UPDATE mascotas SET nombre=?, especie=?, raza=?, genero=?, edad=?, descripcion=?, ubicacion=?, imagen=? WHERE id=?");
            $stmt->bind_param("ssssssssi", $nombre, $especie, $raza, $genero, $edad, $descripcion, $ubicacion, $imagen, $id);
            $stmt->execute();
            $stmt->close();
        }

        echo json_encode(["exito" => true, "mensaje" => "Mascota modificada en TablePlus / MySQL"]);
        break;

    case 'DELETE':
        $id = isset($input['id']) ? intval($input['id']) : (isset($_GET['id']) ? intval($_GET['id']) : 0);

        if ($id <= 0) {
            echo json_encode(["exito" => false, "mensaje" => "ID no especificado"]);
            exit();
        }

        if ($hasAnimales) {
            $stmt = $conexion->prepare("DELETE FROM animales WHERE id = ?");
            $stmt->bind_param("i", $id);
            $stmt->execute();
            $stmt->close();
        }

        if ($hasMascotas) {
            $stmt = $conexion->prepare("DELETE FROM mascotas WHERE id = ?");
            $stmt->bind_param("i", $id);
            $stmt->execute();
            $stmt->close();
        }

        echo json_encode(["exito" => true, "mensaje" => "Registro eliminado de TablePlus / MySQL"]);
        break;
}

$conexion->close();
?>
