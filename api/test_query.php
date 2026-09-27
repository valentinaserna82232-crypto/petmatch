<?php
include("conexion.php");
if ($conexion->connect_error) die("error");
echo "Animales:\n";
$r = $conexion->query("SELECT id, nombre, estado FROM animales");
if ($r) while ($row = $r->fetch_assoc()) print_r($row);

echo "Mascotas:\n";
$r2 = $conexion->query("SELECT id, nombre FROM mascotas");
if ($r2) while ($row = $r2->fetch_assoc()) print_r($row);
?>
