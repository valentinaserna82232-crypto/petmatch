<?php
require_once 'conexion.php';

try {
    $conexion->query("ALTER TABLE animales ADD COLUMN lat DECIMAL(10,8) NULL");
    $conexion->query("ALTER TABLE animales ADD COLUMN lng DECIMAL(11,8) NULL");
    echo "Columns added to animales successfully.\n";
} catch (Exception $e) {
    echo "Error: " . $e->getMessage() . "\n";
}
