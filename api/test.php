<?php
include('conexion.php');
echo json_encode(["status" => "ok", "db" => "connected"]);
?>
