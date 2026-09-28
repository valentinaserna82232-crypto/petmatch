-- =====================================================================
-- PetMatch - Migración de Claves Foráneas para Preservación de Registros
-- =====================================================================
-- Propósito:
-- Evitar que la eliminación de un usuario elimine en cascada (ON DELETE CASCADE)
-- sus registros históricos (animales, reportes, avistamientos, adopciones, solicitudes).
--
-- Estrategia:
-- 1. Modificar columnas 'usuario_id' para aceptar NULL en tablas que eran NOT NULL.
-- 2. Eliminar las restricciones de clave foránea existentes con ON DELETE CASCADE.
-- 3. Crear las nuevas restricciones de clave foránea con ON DELETE SET NULL.
-- 4. Las tablas 'avistamientos' y 'denuncias' ya tienen ON DELETE SET NULL.
-- =====================================================================

-- 1. TABLA 'animales'
-- Permite que animales y reportes (perdidos, encontrados, abandonos) permanezcan en la BD
ALTER TABLE `animales` MODIFY COLUMN `usuario_id` INT(11) NULL;
ALTER TABLE `animales` DROP FOREIGN KEY `animales_ibfk_1`;
ALTER TABLE `animales` ADD CONSTRAINT `animales_ibfk_1` 
  FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) 
  ON DELETE SET NULL ON UPDATE CASCADE;

-- 2. TABLA 'adopciones'
-- Permite que las publicaciones de adopción históricas se conserven
ALTER TABLE `adopciones` MODIFY COLUMN `usuario_id` INT(11) NULL;
ALTER TABLE `adopciones` DROP FOREIGN KEY `adopciones_ibfk_1`;
ALTER TABLE `adopciones` ADD CONSTRAINT `adopciones_ibfk_1` 
  FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) 
  ON DELETE SET NULL ON UPDATE CASCADE;

-- 3. TABLA 'solicitudes_adopcion'
-- Permite que las solicitudes de adopción históricas se conserven para los administradores
ALTER TABLE `solicitudes_adopcion` MODIFY COLUMN `usuario_id` INT(11) NULL;
ALTER TABLE `solicitudes_adopcion` DROP FOREIGN KEY `solicitudes_adopcion_ibfk_1`;
ALTER TABLE `solicitudes_adopcion` ADD CONSTRAINT `solicitudes_adopcion_ibfk_1` 
  FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) 
  ON DELETE SET NULL ON UPDATE CASCADE;

-- 4. TABLA 'historial_estados_animal'
-- Asegurar que usuario_id sea NULL si el usuario se elimina (sin FK restrictiva o con SET NULL)
ALTER TABLE `historial_estados_animal` MODIFY COLUMN `usuario_id` INT(11) NULL;
