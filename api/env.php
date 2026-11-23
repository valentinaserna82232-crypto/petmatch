<?php

$petmatchEnvPath = __DIR__ . '/.env';
$petmatchEnv = [];
if (is_file($petmatchEnvPath)) {
    foreach (file($petmatchEnvPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
        $line = trim($line);
        if ($line === '' || $line[0] === '#' || strpos($line, '=') === false) {
            continue;
        }
        [$name, $value] = explode('=', $line, 2);
        $name = trim($name);
        $value = trim($value);
        $existingValue = getenv($name);
        if ($name === '') {
            continue;
        }
        if ($existingValue !== false && $existingValue !== '') {
            $petmatchEnv[$name] = $existingValue;
            continue;
        }
        if (strlen($value) >= 2 && (($value[0] === '"' && substr($value, -1) === '"') || ($value[0] === "'" && substr($value, -1) === "'"))) {
            $value = substr($value, 1, -1);
        }
        $petmatchEnv[$name] = $value;
        putenv($name . '=' . $value);
    }
}

function petmatch_env($key, $default = '') {
    global $petmatchEnv;
    if (isset($petmatchEnv[$key])) {
        return $petmatchEnv[$key];
    }

    $value = getenv($key);
    return $value === false ? $default : $value;
}
