<?php
require_once __DIR__ . '/env.php';

// Obtener valor de entorno o usar valor por defecto
function env($key, $default) {
    $val = getenv($key);
    return $val !== false ? $val : $default;
}

// Configuración SMTP y URL
define('SMTP_HOST', env('SMTP_HOST', 'smtp.gmail.com'));
define('SMTP_PORT', env('SMTP_PORT', 587));
define('SMTP_ENCRYPTION', env('SMTP_ENCRYPTION', 'tls'));
define('SMTP_USERNAME', env('SMTP_USERNAME', ''));
define('SMTP_PASSWORD', env('SMTP_PASSWORD', ''));
define('SMTP_FROM_EMAIL', env('SMTP_FROM_EMAIL', ''));
define('SMTP_FROM_NAME', env('SMTP_FROM_NAME', 'PetMatch'));
define('PETMATCH_RESET_URL', env('PETMATCH_RESET_URL', ''));
?>
