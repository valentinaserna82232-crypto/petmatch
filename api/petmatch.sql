-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Servidor: 127.0.0.1
-- Tiempo de generación: 27-09-2026 a las 22:45:18
-- Versión del servidor: 10.4.32-MariaDB
-- Versión de PHP: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Base de datos: `petmatch`
--

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `adopciones`
--

DROP TABLE IF EXISTS `adopciones`;
CREATE TABLE IF NOT EXISTS `adopciones` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11) DEFAULT NULL,
  `nombre` varchar(100) NOT NULL,
  `especie` varchar(50) NOT NULL,
  `raza` varchar(80) DEFAULT NULL,
  `edad` int(11) DEFAULT NULL,
  `sexo` varchar(20) DEFAULT NULL,
  `descripcion` text DEFAULT NULL,
  `foto` varchar(255) DEFAULT NULL,
  `estado` varchar(50) NOT NULL DEFAULT 'disponible',
  `fecha_publicacion` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `usuario_id` (`usuario_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `animales`
--

DROP TABLE IF EXISTS `animales`;
CREATE TABLE IF NOT EXISTS `animales` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11) DEFAULT NULL,
  `nombre` varchar(100) NOT NULL,
  `especie` varchar(50) NOT NULL,
  `raza` varchar(80) DEFAULT NULL,
  `edad` int(11) DEFAULT NULL,
  `sexo` varchar(20) DEFAULT NULL,
  `estado` varchar(50) NOT NULL,
  `descripcion` text DEFAULT NULL,
  `ubicacion` varchar(500) DEFAULT NULL,
  `lat` decimal(10,8) DEFAULT NULL,
  `lng` decimal(11,8) DEFAULT NULL,
  `foto` mediumtext DEFAULT NULL,
  `fecha_registro` timestamp NOT NULL DEFAULT current_timestamp(),
  `tipo_caso` varchar(50) NOT NULL DEFAULT 'adopcion_directa',
  `fecha_reporte` datetime DEFAULT current_timestamp(),
  `fecha_limite_revision` datetime DEFAULT NULL,
  `motivo_no_disponible` text DEFAULT NULL,
  `es_destacado` tinyint(1) DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `usuario_id` (`usuario_id`)
) ENGINE=InnoDB AUTO_INCREMENT=36 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `animales`
--

INSERT IGNORE INTO `animales` (`id`, `usuario_id`, `nombre`, `especie`, `raza`, `edad`, `sexo`, `estado`, `descripcion`, `ubicacion`, `foto`, `fecha_registro`, `tipo_caso`, `fecha_reporte`, `fecha_limite_revision`, `motivo_no_disponible`, `es_destacado`) VALUES
(31, 7, 'Max', 'Perro', '', 1, 'Macho', 'Disponible para adopción', '', 'A 2km de distancia', 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=800&q=80', '2026-09-27 04:32:22', 'adopcion_directa', '2026-09-26 23:32:22', NULL, NULL, 0),
(32, 7, 'Luna', 'Gato', 'Mestiza', 1, 'Hembra', 'Buscando propietario', 'Es sociable y se encontro sin collar', 'A 2km de distancia', 'http://192.168.0.100/petmatch/api/uploads/pet_6ab89c83e8037.jpg', '2026-09-27 04:33:07', 'encontrado', '2026-09-26 23:33:07', '2026-10-27 06:33:07', NULL, 0),
(33, 7, 'Princesa', 'Perro', 'Mestiza', 1, 'Hembra', 'Buscando propietario', 'Es independiente y muy juiciosa, tiene collar', 'A 2km de distancia', 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSDD6WFDZL8aSpALXVyymXRdd10tRbmMaTwQ4uoJFmRBQ&s', '2026-09-27 04:34:31', 'perdido', '2026-09-26 23:34:31', '2026-10-27 06:34:31', NULL, 0),
(34, 7, 'Guapo', 'Perro', 'Criollo', 1, '0', 'Buscando propietario', '', 'A 2km de distancia', 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQVDeXw59O4IZdjw2f-uk0GJXfaACzdzxXAaRCmKSVGow&s', '2026-09-27 04:35:51', 'perdido', '2026-09-26 23:35:51', '2026-10-27 06:35:51', NULL, 0),
(35, 7, 'Buddy', 'Perro', '', 1, 'Macho', 'En evaluación', '', 'A 2km de distancia', 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT0IPfyvJvvPDuI81_tkwAWS3Lc5nCkfW6llvJ1AIwCLg&s=10', '2026-09-27 04:37:49', 'presunto_abandono', '2026-09-26 23:37:49', NULL, NULL, 0);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `avistamientos`
--

DROP TABLE IF EXISTS `avistamientos`;
CREATE TABLE IF NOT EXISTS `avistamientos` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11) DEFAULT NULL,
  `nombre_animal` varchar(100) DEFAULT NULL,
  `especie` varchar(50) NOT NULL,
  `descripcion` text DEFAULT NULL,
  `ubicacion` varchar(500) NOT NULL,
  `fecha_avistamiento` date NOT NULL,
  `fecha_reporte` datetime DEFAULT NULL,
  `foto` mediumtext DEFAULT NULL,
  `es_anonimo` tinyint(1) DEFAULT 1,
  `tipo_reporte` varchar(50) DEFAULT 'avistamiento',
  `estado` varchar(50) DEFAULT 'Encontrado',
  `animal_id` int(11) DEFAULT NULL,
  `lat` decimal(10,8) DEFAULT NULL,
  `lng` decimal(11,8) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `usuario_id` (`usuario_id`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `avistamientos`
--

INSERT IGNORE INTO `avistamientos` (`id`, `usuario_id`, `nombre_animal`, `especie`, `descripcion`, `ubicacion`, `fecha_avistamiento`, `foto`, `es_anonimo`, `tipo_reporte`, `estado`, `animal_id`) VALUES
(2, NULL, '[DENUNCIA MALTRATO] Perro desnutrido en un balcon solo', 'Perro', 'Lo dejan solo todo el dia no come duerme ahi sin nada que lo tape, duerme sobre su orin y sus heces y cuando llegan no le prestan atencion se ve deshidratado', 'calle 15 crra 46 marinilla antioquia', '2026-09-19', 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRmBck0mCrogoTJDENiPuJQuh-ec4S6bWq9jyDvxcGm-g&s=10', 0, 'avistamiento', 'Encontrado', NULL),
(3, NULL, '[AVISTAMIENTO] Gato atraado en un arbol con collar y asustado', 'Gato', 'Esta llorando y no se deja coger', 'Parque rionegro antioquia', '2026-09-19', 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSmH_MCxLyHBVwoSPLCM6Wms5B4HXXXumvhfFiDGz_KAuJlNtoXhwMUAhQ&s=10', 0, 'avistamiento', 'Encontrado', NULL),
(4, NULL, '[AVISTAMIENTO] Perro atrapado en alcantarilla', 'Perro', 'El perro se encuentra asustado, no se puede sacar facilmente', 'Parque principal de rionegro', '2026-09-19', 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTAMMRM4F9NjRfZvY1CP9pgo3D1dtJwMK8vciLJR64lNg&s=10', 0, 'avistamiento', 'Encontrado', NULL);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `denuncias`
--

DROP TABLE IF EXISTS `denuncias`;
CREATE TABLE IF NOT EXISTS `denuncias` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11) DEFAULT NULL,
  `tipo` varchar(50) NOT NULL,
  `descripcion` text NOT NULL,
  `ubicacion` varchar(150) NOT NULL,
  `foto` varchar(255) DEFAULT NULL,
  `es_anonima` tinyint(1) NOT NULL DEFAULT 1,
  `estado` varchar(50) NOT NULL DEFAULT 'pendiente',
  `fecha_denuncia` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `usuario_id` (`usuario_id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `denuncias`
--

INSERT IGNORE INTO `denuncias` (`id`, `usuario_id`, `tipo`, `descripcion`, `ubicacion`, `foto`, `es_anonima`, `estado`, `fecha_denuncia`) VALUES
(1, NULL, 'Maltrato Animal', 'Lo dejan solo todo el dia no come duerme ahi sin nada que lo tape, duerme sobre su orin y sus heces y cuando llegan no le prestan atencion se ve deshidratado', 'calle 15 crra 46 marinilla antioquia', 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRmBck0mCrogoTJDENiPuJQuh-ec4S6bWq9jyDvxcGm-g&s=10', 0, 'pendiente', '2026-09-19 19:43:31');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `historial_estados_animal`
--

DROP TABLE IF EXISTS `historial_estados_animal`;
CREATE TABLE IF NOT EXISTS `historial_estados_animal` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `animal_id` int(11) NOT NULL,
  `estado_anterior` varchar(50) DEFAULT NULL,
  `estado_nuevo` varchar(50) NOT NULL,
  `usuario_id` int(11) DEFAULT NULL,
  `motivo_observacion` text DEFAULT NULL,
  `fecha_hora` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `animal_id` (`animal_id`),
  KEY `usuario_id` (`usuario_id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `lugares_ayuda`
--

DROP TABLE IF EXISTS `lugares_ayuda`;
CREATE TABLE IF NOT EXISTS `lugares_ayuda` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(150) NOT NULL,
  `tipo` varchar(80) NOT NULL,
  `direccion` varchar(200) DEFAULT NULL,
  `telefono` varchar(30) DEFAULT NULL,
  `descripcion` text DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `mascotas`
--

DROP TABLE IF EXISTS `mascotas`;
CREATE TABLE IF NOT EXISTS `mascotas` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(100) NOT NULL,
  `especie` varchar(50) NOT NULL DEFAULT 'Perro',
  `raza` varchar(100) DEFAULT '',
  `genero` varchar(20) DEFAULT 'Macho',
  `edad` varchar(50) DEFAULT '1 año',
  `peso` varchar(30) DEFAULT '4kg',
  `vacunado` varchar(50) DEFAULT 'Al día',
  `descripcion` text DEFAULT NULL,
  `ubicacion` varchar(150) DEFAULT '2km de distancia',
  `imagen` mediumtext DEFAULT NULL,
  `es_destacado` tinyint(1) DEFAULT 0,
  `responsable_nombre` varchar(150) DEFAULT 'PetMatch Care',
  `responsable_contacto` varchar(100) DEFAULT '',
  `fecha_registro` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=28 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `mascotas`
--

INSERT IGNORE INTO `mascotas` (`id`, `nombre`, `especie`, `raza`, `genero`, `edad`, `peso`, `vacunado`, `descripcion`, `ubicacion`, `imagen`, `es_destacado`, `responsable_nombre`, `responsable_contacto`, `fecha_registro`) VALUES
(5, 'Princesa', 'Perro', 'Mestiza', 'Hembra', '7 aos', '4kg', 'Al da', 'Es sociable, muy cariñosa y lista para adopcion', 'A 10km de distancia', 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRJvS1lqQDLuDuzcytzbLioIYv-5MqFV0Qyv_jkre_59jFSn0Ch4QWslJwM&s=10', 0, 'Valentina', '', '2026-09-19 19:07:36'),
(7, 'Luna', 'Perro', 'Mestiza', 'Hembra', '1 año', '4Kg', 'Al día', '', 'A 2km de distancia', 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=800&q=80', 0, 'Fundación PetMatch', '', '2026-09-19 19:09:27'),
(11, 'Max', 'Perro', 'Mestizo', 'Macho', '1 año', '4Kg', 'Al día', '', 'A 2km de distancia', 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=800&q=80', 0, 'Fundación PetMatch', '', '2026-09-19 19:30:54'),
(12, 'Princesa', 'Gato', 'Mestizo', 'Hembra', '2 años', '4Kg', 'Al día', 'Solitaria', 'A 2km de distancia', 'https://static.wikia.nocookie.net/gatopedia/images/7/7f/Nagec_cat.jpg/revision/latest?cb=20120319003933&path-prefix=es', 0, 'Fundación PetMatch', '', '2026-09-19 19:33:34'),
(13, 'Piru', 'Conejo', '', 'Hembra', '1 año', '4Kg', 'Al día', '', 'A 2km de distancia', 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRp3DfbVD21AN3boCIR-iPP5EZiQ-Z5aqL21T-EQiSptjYjlsnQaAAjI4I&s=10', 0, 'Fundación PetMatch', '', '2026-09-19 19:34:54'),
(14, 'Eva', 'Ave', '', 'Macho', '1 año', '500g', '', '', 'A 20km de distancia', 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSg2H5zmmXgkx56_qBO7SKelivds2FEhx4uKokzVSB7bjUaHSnUhlIK-5g&s=10', 0, 'Fundación PetMatch', '', '2026-09-19 19:37:04'),
(16, 'Milu', 'Perro', 'Criolla', 'Hembra', '2 años', '4Kg', 'Al día', '', 'Rionegro, Ant', 'https://purina.com.co/sites/default/files/2024-04/perro-criollo-sentado.jpg%E2%80%AF.jpg', 0, 'Fundación PetMatch', '', '2026-09-19 19:40:07'),
(18, 'Nemo', 'Pez', 'Pez payaso', 'Macho', '8 meses', '100 g', 'No aplica', 'Nemo necesita un acuario acondicionado.', 'Manizales', 'https://images.unsplash.com/photo-1524704654690-b56c05c78a00?auto=format&fit=crop&w=800&q=80', 0, 'PetMatch Care', '', '2026-09-20 14:32:07'),
(19, 'Luna', 'Perro', 'Labrador', 'Hembra', '2', '18 kg', 'Completa', 'Luna es carinosa y juguetona.', 'Rionegro', 'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=800&q=80', 0, 'PetMatch Care', '', '2026-09-20 14:32:18'),
(20, 'Max', 'Perro', 'Criollo', 'Macho', '4', '22 kg', 'Al dia', 'Max es tranquilo, noble y se adapta a hogares con ninos.', 'Medellin', 'https://images.unsplash.com/photo-1558788353-f76d92427f16?auto=format&fit=crop&w=800&q=80', 0, 'PetMatch Care', '', '2026-09-20 14:32:38'),
(21, 'Mia', 'Gato', 'Gato domestico', 'Hembra', '1', '4 kg', 'Completa', 'Mia es carinosa e ideal para apartamento.', 'Bogota', 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=800&q=80', 0, 'PetMatch Care', '', '2026-09-20 14:32:38'),
(22, 'Simba', 'Gato', 'Naranja mestizo', 'Macho', '3', '5 kg', 'Al dia', 'Simba es curioso y sociable.', 'Cali', 'https://images.unsplash.com/photo-1533738363-b7f9aef128ce?auto=format&fit=crop&w=800&q=80', 0, 'PetMatch Care', '', '2026-09-20 14:32:38'),
(23, 'Coco', 'Ave', 'Periquito', 'Macho', '1', '80 g', 'Revision veterinaria', 'Coco es alegre y activo.', 'Envigado', 'https://images.unsplash.com/photo-1552728089-57bdde30beb3?auto=format&fit=crop&w=800&q=80', 0, 'PetMatch Care', '', '2026-09-20 14:32:38'),
(24, 'Tambor', 'Conejo', 'Mini lop', 'Macho', '2', '2 kg', 'Revision veterinaria', 'Tambor es docil y silencioso.', 'Pereira', 'https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?auto=format&fit=crop&w=800&q=80', 0, 'PetMatch Care', '', '2026-09-20 14:32:38'),
(25, 'Toby', 'Hamster', 'Dorado', 'Macho', '1', '120 g', 'No aplica', 'Toby necesita una jaula amplia y segura.', 'Bello', 'https://images.unsplash.com/photo-1425082661705-1834bfd09dca?auto=format&fit=crop&w=800&q=80', 0, 'PetMatch Care', '', '2026-09-20 14:32:47');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `recuperacion_tokens`
--

DROP TABLE IF EXISTS `recuperacion_tokens`;
CREATE TABLE IF NOT EXISTS `recuperacion_tokens` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11) NOT NULL,
  `token_hash` char(64) NOT NULL,
  `expira_en` datetime NOT NULL,
  `usado` tinyint(1) NOT NULL DEFAULT 0,
  `creado_en` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `token_hash` (`token_hash`),
  KEY `usuario_id` (`usuario_id`),
  KEY `expira_en` (`expira_en`)
) ENGINE=InnoDB AUTO_INCREMENT=88 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `recuperacion_tokens`
--

INSERT IGNORE INTO `recuperacion_tokens` (`id`, `usuario_id`, `token_hash`, `expira_en`, `usado`, `creado_en`) VALUES
(87, 7, 'f5fce153d7981fbd18d1d1db6ac344badbc0f244fbc9bb02502c4bb66dab8112', '2026-09-27 02:44:20', 1, '2026-09-26 23:44:20');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `solicitudes_adopcion`
--

DROP TABLE IF EXISTS `solicitudes_adopcion`;
CREATE TABLE IF NOT EXISTS `solicitudes_adopcion` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `usuario_id` int(11) DEFAULT NULL,
  `adopcion_id` int(11) NOT NULL,
  `mensaje` text DEFAULT NULL,
  `estado` varchar(50) NOT NULL DEFAULT 'pendiente',
  `fecha_solicitud` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `usuario_id` (`usuario_id`),
  KEY `adopcion_id` (`adopcion_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `usuarios`
--

DROP TABLE IF EXISTS `usuarios`;
CREATE TABLE IF NOT EXISTS `usuarios` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nombre` varchar(100) NOT NULL,
  `correo` varchar(150) NOT NULL,
  `contrasena` varchar(255) NOT NULL,
  `rol` enum('usuario','administrador') NOT NULL DEFAULT 'usuario',
  `fecha_registro` timestamp NOT NULL DEFAULT current_timestamp(),
  `apellido` varchar(100) DEFAULT '',
  `telefono` varchar(50) DEFAULT '',
  `ciudad` varchar(100) DEFAULT '',
  `fecha_nacimiento` date DEFAULT NULL,
  `solicita_admin` tinyint(1) DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `correo` (`correo`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `usuarios`
--

INSERT IGNORE INTO `usuarios` (`id`, `nombre`, `correo`, `contrasena`, `rol`, `fecha_registro`, `apellido`, `telefono`, `ciudad`, `solicita_admin`) VALUES
(7, 'Valentina', 'valentinasernarua7@gmail.com', '$2y$10$k9Om4xWExTjjF8jbODhkiuYqBeuVUivSTOtPFfDrHKbTvP1ntx7Qi', 'usuario', '2026-09-20 14:28:54', 'Serna Rua', '3225251965', 'Medellin', 0),
(8, 'Juan', 'castanojuan961@gmail.com', '$2y$10$5.jZ1H86tHUPNvYMSEhTtO/Y1Ca9Ai5jeCYpyvzUaNC90OYcFjP1q', 'administrador', '2026-09-20 15:13:35', 'Castaño', '3018224691', 'Medellin', 0);

--
-- Restricciones para tablas volcadas
--

--
-- Filtros para la tabla `adopciones`
--
ALTER TABLE `adopciones`
  ADD CONSTRAINT `adopciones_ibfk_1` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;

--
-- Filtros para la tabla `animales`
--
ALTER TABLE `animales`
  ADD CONSTRAINT `animales_ibfk_1` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;

--
-- Filtros para la tabla `avistamientos`
--
ALTER TABLE `avistamientos`
  ADD CONSTRAINT `avistamientos_ibfk_1` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;

--
-- Filtros para la tabla `denuncias`
--
ALTER TABLE `denuncias`
  ADD CONSTRAINT `denuncias_ibfk_1` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;

--
-- Filtros para la tabla `solicitudes_adopcion`
--
ALTER TABLE `solicitudes_adopcion`
  ADD CONSTRAINT `solicitudes_adopcion_ibfk_1` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `solicitudes_adopcion_ibfk_2` FOREIGN KEY (`adopcion_id`) REFERENCES `adopciones` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;

CREATE TABLE IF NOT EXISTS `red_ayuda` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `nombre` varchar(160) NOT NULL,
  `categoria` varchar(40) NOT NULL,
  `descripcion` text NOT NULL,
  `direccion` varchar(255) NOT NULL,
  `barrio_vereda` varchar(160) DEFAULT NULL,
  `municipio` varchar(120) NOT NULL,
  `departamento` varchar(120) NOT NULL,
  `telefono` varchar(40) DEFAULT NULL,
  `whatsapp` varchar(20) DEFAULT NULL,
  `correo` varchar(150) DEFAULT NULL,
  `horarios` varchar(255) DEFAULT NULL,
  `tipo_atencion` varchar(80) DEFAULT NULL,
  `sitio_web` varchar(500) DEFAULT NULL,
  `fuente_verificacion` varchar(1000) DEFAULT NULL,
  `lat` decimal(10,7) DEFAULT NULL,
  `lng` decimal(10,7) DEFAULT NULL,
  `imagen` varchar(1000) DEFAULT NULL,
  `servicios` text DEFAULT NULL,
  `disponible` tinyint(1) NOT NULL DEFAULT 1,
  `activo` tinyint(1) NOT NULL DEFAULT 1,
  `dedupe_key` char(64) NOT NULL,
  `creado_por` int(11) DEFAULT NULL,
  `creado_en` timestamp NOT NULL DEFAULT current_timestamp(),
  `actualizado_en` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_red_ayuda_dedupe` (`dedupe_key`),
  KEY `idx_red_ayuda_categoria_activo` (`categoria`,`activo`),
  KEY `idx_red_ayuda_municipio` (`municipio`),
  CONSTRAINT `fk_red_ayuda_creado_por` FOREIGN KEY (`creado_por`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
