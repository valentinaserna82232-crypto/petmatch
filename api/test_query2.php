<?php
include("conexion.php");
echo "Adopciones:\n";
$r = $conexion->query("SELECT * FROM adopciones");
if ($r) while ($row = $r->fetch_assoc()) print_r($row);
?>
