<?php

header("Content-Type: application/json");
require_once __DIR__ . '/session_auth.php';

include("conexion.php");
petmatch_require_admin($conexion);

$sql = "SELECT id, nombre, apellido, correo, telefono, ciudad, rol, fecha_registro, solicita_admin FROM usuarios ORDER BY id DESC";

$resultado = $conexion->query($sql);

$usuarios = [];

if ($resultado) {
    while ($fila = $resultado->fetch_assoc()) {
        $fila['rol'] = ($fila['rol'] === 'administrador' || $fila['rol'] === 'admin') ? 'admin' : 'usuario';
        $usuarios[] = $fila;
    }
}

echo json_encode($usuarios);

$conexion->close();

?>