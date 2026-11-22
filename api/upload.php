<?php
require_once __DIR__ . '/session_auth.php';
header("Content-Type: application/json; charset=UTF-8");

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    echo json_encode(["exito" => false, "mensaje" => "Método no permitido."]);
    exit();
}

if (!petmatch_origin_is_allowed($_SERVER['HTTP_ORIGIN'] ?? '')) {
    http_response_code(403);
    echo json_encode(["exito" => false, "mensaje" => "Origen de solicitud no permitido."]);
    exit();
}

$maxBytes = 8 * 1024 * 1024;
$uploadDir = __DIR__ . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR;

if (!is_dir($uploadDir)) {
    mkdir($uploadDir, 0755, true);
}

function petmatch_validate_image_bytes($bytes, $maxBytes) {
    if (!is_string($bytes) || $bytes === '' || strlen($bytes) > $maxBytes) {
        return null;
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->buffer($bytes);
    $image = @getimagesizefromstring($bytes);
    $allowed = [
        'image/jpeg' => ['extension' => 'jpg', 'type' => IMAGETYPE_JPEG],
        'image/png' => ['extension' => 'png', 'type' => IMAGETYPE_PNG],
        'image/gif' => ['extension' => 'gif', 'type' => IMAGETYPE_GIF],
        'image/webp' => ['extension' => 'webp', 'type' => IMAGETYPE_WEBP]
    ];

    if (!isset($allowed[$mime]) || !$image || $image[2] !== $allowed[$mime]['type'] || ($image['mime'] ?? '') !== $mime
        || $image[0] > 12000 || $image[1] > 12000 || ($image[0] * $image[1]) > 40000000) {
        return null;
    }

    return ['bytes' => $bytes, 'extension' => $allowed[$mime]['extension']];
}

$bytes = null;
$mensaje = 'No se recibió una imagen válida.';

if (isset($_FILES['imagen'])) {
    if ($_FILES['imagen']['error'] !== UPLOAD_ERR_OK) {
        http_response_code($_FILES['imagen']['error'] === UPLOAD_ERR_INI_SIZE || $_FILES['imagen']['error'] === UPLOAD_ERR_FORM_SIZE ? 413 : 400);
        echo json_encode(["exito" => false, "mensaje" => "No se pudo recibir la imagen."]);
        exit();
    }
    if ($_FILES['imagen']['size'] > $maxBytes) {
        http_response_code(413);
        echo json_encode(["exito" => false, "mensaje" => "La imagen supera el límite de 8 MB."]);
        exit();
    }
    $bytes = file_get_contents($_FILES['imagen']['tmp_name']);
    $mensaje = 'La imagen debe ser JPEG, PNG, GIF o WEBP válida.';
} else {
    $input = json_decode(file_get_contents('php://input'), true);
    $dataUri = isset($input['imagen_base64']) ? (string)$input['imagen_base64'] : '';
    if (preg_match('/^data:image\/[a-zA-Z0-9.+-]+;base64,([A-Za-z0-9+\/=]+)$/', $dataUri, $matches)) {
        if (strlen($matches[1]) > (int)ceil($maxBytes * 4 / 3) + 4) {
            http_response_code(413);
            echo json_encode(["exito" => false, "mensaje" => "La imagen supera el límite de 8 MB."]);
            exit();
        }
        $bytes = base64_decode($matches[1], true);
        $mensaje = 'La imagen debe ser JPEG, PNG, GIF o WEBP válida y no superar 8 MB.';
    }
}

$validated = petmatch_validate_image_bytes($bytes, $maxBytes);
if (!$validated) {
    http_response_code(is_string($bytes) && strlen($bytes) > $maxBytes ? 413 : 415);
    echo json_encode(["exito" => false, "mensaje" => $mensaje]);
    exit();
}

$newFileName = bin2hex(random_bytes(16)) . '.' . $validated['extension'];
$destPath = $uploadDir . $newFileName;
if (file_put_contents($destPath, $validated['bytes'], LOCK_EX) === false) {
    http_response_code(500);
    echo json_encode(["exito" => false, "mensaje" => "Error al guardar la imagen en el servidor."]);
    exit();
}

echo json_encode([
    "exito" => true,
    "url" => '/petmatch/api/uploads/' . $newFileName,
    "mensaje" => "Imagen subida exitosamente"
]);
?>
