<?php
// Función sencilla para cargar .env si existe (sin dependencias externas)
$envPath = __DIR__ . '/.env';
if (file_exists($envPath)) {
    $lines = file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    foreach ($lines as $line) {
        $line = trim($line);
        if (empty($line) || strpos($line, '#') === 0) continue;
        if (strpos($line, '=') === false) continue;
        list($name, $value) = explode('=', $line, 2);
        putenv(trim($name) . '=' . trim($value));
    }
}

// Obtener valor de entorno o usar valor por defecto
function env($key, $default) {
    $val = getenv($key);
    return $val !== false ? $val : $default;
}

// Configuración SMTP y URL
define('SMTP_HOST', env('SMTP_HOST', 'smtp.gmail.com'));
define('SMTP_PORT', env('SMTP_PORT', 587));
define('SMTP_ENCRYPTION', env('SMTP_ENCRYPTION', 'tls'));
define('SMTP_USERNAME', env('SMTP_USERNAME', 'valentinasernarua7@gmail.com'));
define('SMTP_PASSWORD', env('SMTP_PASSWORD', 'wqjzqgkqvzzxjvbf'));
define('SMTP_FROM_EMAIL', env('SMTP_FROM_EMAIL', 'valentinasernarua7@gmail.com'));
define('SMTP_FROM_NAME', env('SMTP_FROM_NAME', 'PetMatch'));
define('PETMATCH_RESET_URL', env('PETMATCH_RESET_URL', 'http://localhost:4200/reset-password'));
?>
