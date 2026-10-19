<?php
require_once 'conexion.php';

try {
    $columns = [];
    $result = $conexion->query("SHOW COLUMNS FROM animales");
    if ($result) {
        while ($row = $result->fetch_assoc()) {
            $columns[] = $row['Field'];
        }
    }

    if (!in_array('lat', $columns)) {
        $conexion->query("ALTER TABLE animales ADD COLUMN lat DECIMAL(10,8) NULL");
        echo "Column 'lat' added successfully.\n";
    } else {
        echo "Column 'lat' already exists.\n";
    }

    if (!in_array('lng', $columns)) {
        $conexion->query("ALTER TABLE animales ADD COLUMN lng DECIMAL(11,8) NULL");
        echo "Column 'lng' added successfully.\n";
    } else {
        echo "Column 'lng' already exists.\n";
    }
} catch (Exception $e) {
    echo "Error: " . $e->getMessage() . "\n";
}

