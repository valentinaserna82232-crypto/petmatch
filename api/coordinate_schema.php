<?php
function petmatch_ensure_coordinate_columns(mysqli $conexion): ?string {
    $coordinateColumns = [
        'lat' => 'DECIMAL(10,8) NULL',
        'lng' => 'DECIMAL(11,8) NULL'
    ];

    try {
        foreach (['animales', 'avistamientos'] as $table) {
            foreach ($coordinateColumns as $column => $definition) {
                $result = $conexion->query("SHOW COLUMNS FROM `{$table}` LIKE '{$column}'");
                if ($result->num_rows === 0) {
                    $conexion->query("ALTER TABLE `{$table}` ADD COLUMN `{$column}` {$definition}");
                }
            }
        }

        foreach (['animales', 'avistamientos'] as $table) {
            $result = $conexion->query("SHOW COLUMNS FROM `{$table}` LIKE 'ubicacion'");
            $column = $result->fetch_assoc();
            if ($column && preg_match('/^varchar\\((\\d+)\\)/i', $column['Type'], $match) && intval($match[1]) < 500) {
                $nullability = $column['Null'] === 'YES' ? 'NULL' : 'NOT NULL';
                $conexion->query("ALTER TABLE `{$table}` MODIFY COLUMN `ubicacion` VARCHAR(500) {$nullability}");
            }
        }

        $result = $conexion->query("SHOW COLUMNS FROM `avistamientos` LIKE 'fecha_reporte'");
        if ($result->num_rows === 0) {
            $conexion->query("ALTER TABLE `avistamientos` ADD COLUMN `fecha_reporte` DATETIME NULL DEFAULT NULL");
        }
    } catch (mysqli_sql_exception $e) {
        error_log('PetMatch report schema update failed: ' . $e->getMessage());
        return 'No se pudo preparar la base de datos para guardar el reporte. Revisa el registro del servidor.';
    }

    return null;
}
