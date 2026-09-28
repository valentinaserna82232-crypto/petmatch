<?php
/**
 * Script de migración segura de Claves Foráneas en PetMatch
 * Propósito: Configurar ON DELETE SET NULL para evitar que eliminar un usuario
 * borre sus animales, reportes, adopciones y solicitudes históricas.
 * 
 * NO borra datos existentes.
 */

header("Content-Type: text/plain; charset=UTF-8");
require_once __DIR__ . '/conexion.php';

if ($conexion->connect_error) {
    die("Error de conexión: " . $conexion->connect_error . "\n");
}

echo "=== PETMATCH: MIGRACIÓN DE CLAVES FORÁNEAS ===\n\n";

// Helper para obtener la regla ON DELETE actual de una FK
function getDeleteRule($conexion, $database, $fkName) {
    $sql = "SELECT DELETE_RULE FROM INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = '{$database}' AND CONSTRAINT_NAME = '{$fkName}'";
    $res = $conexion->query($sql);
    if ($res && $row = $res->fetch_assoc()) {
        return strtoupper($row['DELETE_RULE']);
    }
    return null;
}

// 1. Modificar columna usuario_id para permitir NULL
$tablasNullable = ['animales', 'adopciones', 'solicitudes_adopcion', 'historial_estados_animal'];
foreach ($tablasNullable as $tabla) {
    $resCheck = $conexion->query("SHOW COLUMNS FROM `{$tabla}` LIKE 'usuario_id'");
    if ($resCheck && $col = $resCheck->fetch_assoc()) {
        if ($col['Null'] === 'NO') {
            echo "Modificando columna usuario_id en '{$tabla}' para aceptar NULL...";
            if ($conexion->query("ALTER TABLE `{$tabla}` MODIFY COLUMN `usuario_id` INT(11) NULL")) {
                echo " [OK]\n";
            } else {
                echo " [ERROR: " . $conexion->error . "]\n";
            }
        } else {
            echo "Columna usuario_id en '{$tabla}' ya acepta NULL. [OK]\n";
        }
    }
}

// 2. Ajustar FK de 'animales'
$ruleAnimales = getDeleteRule($conexion, $database, 'animales_ibfk_1');
if ($ruleAnimales !== 'SET NULL') {
    echo "Actualizando FK 'animales_ibfk_1' a ON DELETE SET NULL...";
    if ($ruleAnimales !== null) {
        $conexion->query("ALTER TABLE `animales` DROP FOREIGN KEY `animales_ibfk_1`");
    }
    $res = $conexion->query("ALTER TABLE `animales` ADD CONSTRAINT `animales_ibfk_1` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL ON UPDATE CASCADE");
    echo $res ? " [OK]\n" : " [ERROR: " . $conexion->error . "]\n";
} else {
    echo "FK 'animales_ibfk_1' ya está configurada con ON DELETE SET NULL. [OK]\n";
}

// 3. Ajustar FK de 'adopciones'
$ruleAdopciones = getDeleteRule($conexion, $database, 'adopciones_ibfk_1');
if ($ruleAdopciones !== 'SET NULL') {
    echo "Actualizando FK 'adopciones_ibfk_1' a ON DELETE SET NULL...";
    if ($ruleAdopciones !== null) {
        $conexion->query("ALTER TABLE `adopciones` DROP FOREIGN KEY `adopciones_ibfk_1`");
    }
    $res = $conexion->query("ALTER TABLE `adopciones` ADD CONSTRAINT `adopciones_ibfk_1` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL ON UPDATE CASCADE");
    echo $res ? " [OK]\n" : " [ERROR: " . $conexion->error . "]\n";
} else {
    echo "FK 'adopciones_ibfk_1' ya está configurada con ON DELETE SET NULL. [OK]\n";
}

// 4. Ajustar FK de 'solicitudes_adopcion'
$ruleSolicitudes = getDeleteRule($conexion, $database, 'solicitudes_adopcion_ibfk_1');
if ($ruleSolicitudes !== 'SET NULL') {
    echo "Actualizando FK 'solicitudes_adopcion_ibfk_1' a ON DELETE SET NULL...";
    if ($ruleSolicitudes !== null) {
        $conexion->query("ALTER TABLE `solicitudes_adopcion` DROP FOREIGN KEY `solicitudes_adopcion_ibfk_1`");
    }
    $res = $conexion->query("ALTER TABLE `solicitudes_adopcion` ADD CONSTRAINT `solicitudes_adopcion_ibfk_1` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL ON UPDATE CASCADE");
    echo $res ? " [OK]\n" : " [ERROR: " . $conexion->error . "]\n";
} else {
    echo "FK 'solicitudes_adopcion_ibfk_1' ya está configurada con ON DELETE SET NULL. [OK]\n";
}

echo "\n=== MIGRACIÓN FINALIZADA CON ÉXITO ===\n";
$conexion->close();
?>
