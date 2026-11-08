<?php
require_once 'conexion.php';

header("Content-Type: application/json; charset=UTF-8");

$respuestas = [];

// 1. Crear tabla historial_ubicaciones_animal si no existe
$sqlUbicaciones = "CREATE TABLE IF NOT EXISTS `historial_ubicaciones_animal` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `animal_id` INT(11) NOT NULL,
  `usuario_id` INT(11) DEFAULT NULL,
  `ubicacion_anterior` VARCHAR(255) DEFAULT NULL,
  `ubicacion_nueva` VARCHAR(255) NOT NULL,
  `lat_anterior` DECIMAL(10,8) DEFAULT NULL,
  `lng_anterior` DECIMAL(11,8) DEFAULT NULL,
  `lat_nueva` DECIMAL(10,8) DEFAULT NULL,
  `lng_nueva` DECIMAL(11,8) DEFAULT NULL,
  `observacion` TEXT DEFAULT NULL,
  `fecha_hora` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `animal_id` (`animal_id`),
  KEY `usuario_id` (`usuario_id`),
  CONSTRAINT `fk_hist_ubic_animal` FOREIGN KEY (`animal_id`) REFERENCES `animales` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_hist_ubic_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci";

if ($conexion->query($sqlUbicaciones)) {
    $respuestas['historial_ubicaciones_animal'] = "Tabla verificada / creada exitosamente";
} else {
    $respuestas['historial_ubicaciones_animal_error'] = $conexion->error;
}

// 2. Crear tabla notificaciones si no existe
$sqlNotificaciones = "CREATE TABLE IF NOT EXISTS `notificaciones` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `usuario_id` INT(11) NOT NULL,
  `animal_id` INT(11) DEFAULT NULL,
  `tipo` VARCHAR(50) NOT NULL DEFAULT 'ubicacion_actualizada',
  `titulo` VARCHAR(150) NOT NULL,
  `mensaje` TEXT NOT NULL,
  `ubicacion_nueva` VARCHAR(255) DEFAULT NULL,
  `fecha_hora` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `leida` TINYINT(1) NOT NULL DEFAULT 0,
  `datos_extra` TEXT DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `usuario_id` (`usuario_id`),
  KEY `animal_id` (`animal_id`),
  CONSTRAINT `fk_notif_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_notif_animal` FOREIGN KEY (`animal_id`) REFERENCES `animales` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci";

if ($conexion->query($sqlNotificaciones)) {
    $respuestas['notificaciones'] = "Tabla notificaciones verificada / creada exitosamente";
} else {
    $respuestas['notificaciones_error'] = $conexion->error;
}

echo json_encode(["exito" => true, "resultado" => $respuestas], JSON_PRETTY_PRINT);
?>
