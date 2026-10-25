<?php
include("conexion.php");
echo "--- ANIMALES ---\n";
$r = $conexion->query("SELECT id, nombre, especie, raza, edad, sexo, estado, tipo_caso, foto FROM animales");
while ($row = $r->fetch_assoc()) {
    echo "ID: {$row['id']} | Nombre: {$row['nombre']} | Especie: {$row['especie']} | Estado: {$row['estado']} | TipoCaso: {$row['tipo_caso']} | Sexo: {$row['sexo']} | Edad: {$row['edad']}\n";
}

echo "\n--- AVISTAMIENTOS ---\n";
$r = $conexion->query("SELECT id, nombre_animal, especie, tipo_reporte, estado, animal_id FROM avistamientos");
while ($row = $r->fetch_assoc()) {
    echo "ID: {$row['id']} | Nombre: {$row['nombre_animal']} | Tipo: {$row['tipo_reporte']} | Estado: {$row['estado']} | AnimalId: {$row['animal_id']}\n";
}

echo "\n--- ADOPCIONES ---\n";
$r = $conexion->query("SELECT * FROM adopciones");
while ($row = $r->fetch_assoc()) {
    print_r($row);
}

echo "\n--- SOLICITUDES ADOPCION ---\n";
$r = $conexion->query("SELECT * FROM solicitudes_adopcion");
while ($row = $r->fetch_assoc()) {
    print_r($row);
}
?>
