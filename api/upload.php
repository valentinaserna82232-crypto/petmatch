<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Content-Type: application/json; charset=UTF-8");

if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

$uploadDir = __DIR__ . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR;

if (!is_dir($uploadDir)) {
    mkdir($uploadDir, 0777, true);
}

// 1. Manejar subida vía multipart/form-data con $_FILES['imagen']
if (isset($_FILES['imagen']) && $_FILES['imagen']['error'] === UPLOAD_ERR_OK) {
    $fileTmpPath = $_FILES['imagen']['tmp_name'];
    $fileName = $_FILES['imagen']['name'];
    $fileExtension = strtolower(pathinfo($fileName, PATHINFO_EXTENSION));

    $allowedExtensions = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
    if (!in_array($fileExtension, $allowedExtensions)) {
        $fileExtension = 'jpg';
    }

    $newFileName = 'pet_' . uniqid() . '.' . $fileExtension;
    $destPath = $uploadDir . $newFileName;

    if (move_uploaded_file($fileTmpPath, $destPath)) {
        $protocol = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? "https://" : "http://";
        $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
        $fileUrl = $protocol . $host . '/petmatch/api/uploads/' . $newFileName;

        echo json_encode([
            "exito" => true,
            "url" => $fileUrl,
            "mensaje" => "Imagen subida exitosamente desde el dispositivo"
        ]);
        exit();
    } else {
        echo json_encode(["exito" => false, "mensaje" => "Error al guardar el archivo en el servidor"]);
        exit();
    }
}

// 2. Manejar subida vía JSON con base64
$input = json_decode(file_get_contents("php://input"), true);
if (isset($input['imagen_base64']) && !empty($input['imagen_base64'])) {
    $base64Data = $input['imagen_base64'];

    if (preg_match('/^data:image\/(\w+);base64,/', $base64Data, $type)) {
        $base64Data = substr($base64Data, strpos($base64Data, ',') + 1);
        $ext = strtolower($type[1]);
        if ($ext === 'jpeg') $ext = 'jpg';
    } else {
        $ext = 'jpg';
    }

    $decodedData = base64_decode($base64Data);
    if ($decodedData !== false) {
        $newFileName = 'pet_' . uniqid() . '.' . $ext;
        $destPath = $uploadDir . $newFileName;

        if (file_put_contents($destPath, $decodedData)) {
            $protocol = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? "https://" : "http://";
            $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
            $fileUrl = $protocol . $host . '/petmatch/api/uploads/' . $newFileName;

            echo json_encode([
                "exito" => true,
                "url" => $fileUrl,
                "mensaje" => "Imagen subida exitosamente"
            ]);
            exit();
        }
    }
}

echo json_encode([
    "exito" => false,
    "mensaje" => "No se recibió ningún archivo de imagen válido"
]);
?>
