<?php
/**
 * Script de migración para el sistema de estados de PetMatch
 * Ejecutar UNA SOLA VEZ desde el navegador: http://localhost/petmatch/api/migrar_estados.php
 * Este script NO borra datos existentes.
 */
include('conexion.php');

if ($conexion->connect_error) {
    echo "<p style='color:red'>❌ Error de conexión: " . $conexion->connect_error . "</p>";
    exit();
}

echo "<h2>🚀 PetMatch – Migración del Sistema de Estados</h2>";
echo "<pre style='font-family:monospace; font-size:14px;'>";

// ─────────────────────────────────────────
// 1. AGREGAR COLUMNAS A LA TABLA 'animales'
// ─────────────────────────────────────────
$columnas_animales = [
    'tipo_caso'              => "VARCHAR(50) DEFAULT 'adopcion_directa'",
    'fecha_reporte'          => "TIMESTAMP NULL DEFAULT NULL",
    'fecha_limite_revision'  => "TIMESTAMP NULL DEFAULT NULL",
    'motivo_no_disponible'   => "TEXT DEFAULT NULL",
    'es_destacado'           => "TINYINT(1) DEFAULT 0",
];

foreach ($columnas_animales as $col => $def) {
    $check = $conexion->query("SHOW COLUMNS FROM animales LIKE '$col'");
    if ($check && $check->num_rows == 0) {
        if ($conexion->query("ALTER TABLE animales ADD COLUMN $col $def")) {
            echo "✅ Columna '$col' agregada a 'animales'.\n";
        } else {
            echo "❌ Error agregando '$col': " . $conexion->error . "\n";
        }
    } else {
        echo "ℹ️  Columna '$col' ya existe en 'animales'.\n";
    }
}

// Actualizar fecha_reporte basándose en fecha_registro donde sea NULL
$conexion->query("UPDATE animales SET fecha_reporte = fecha_registro WHERE fecha_reporte IS NULL");
echo "✅ 'fecha_reporte' sincronizada con 'fecha_registro' donde estaba vacía.\n";

// Actualizar estado vacío a 'Disponible para adopción'
$conexion->query("UPDATE animales SET estado = 'Disponible para adopción' WHERE estado = '' OR estado IS NULL OR estado = 'disponible'");
echo "✅ Estados vacíos normalizados a 'Disponible para adopción'.\n";

// ─────────────────────────────────────────
// 2. CREAR TABLA 'historial_estados_animal'
// ─────────────────────────────────────────
$checkH = $conexion->query("SHOW TABLES LIKE 'historial_estados_animal'");
if ($checkH && $checkH->num_rows == 0) {
    $sqlH = "CREATE TABLE historial_estados_animal (
        id INT(11) NOT NULL AUTO_INCREMENT,
        animal_id INT(11) NOT NULL,
        estado_anterior VARCHAR(60) DEFAULT NULL,
        estado_nuevo VARCHAR(60) NOT NULL,
        usuario_id INT(11) DEFAULT NULL,
        nombre_usuario VARCHAR(100) DEFAULT NULL,
        motivo_observacion TEXT DEFAULT NULL,
        fecha_hora TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP(),
        PRIMARY KEY (id),
        KEY animal_id (animal_id),
        KEY usuario_id (usuario_id),
        CONSTRAINT hea_animal_fk FOREIGN KEY (animal_id) REFERENCES animales (id) ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT hea_usuario_fk FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE SET NULL ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci";

    if ($conexion->query($sqlH)) {
        echo "✅ Tabla 'historial_estados_animal' creada exitosamente.\n";
    } else {
        echo "❌ Error creando 'historial_estados_animal': " . $conexion->error . "\n";
    }
} else {
    echo "ℹ️  Tabla 'historial_estados_animal' ya existe.\n";
}

// ─────────────────────────────────────────
// 3. REGISTRAR ESTADO INICIAL EN HISTORIAL
//    (solo para animales que no tengan historial)
// ─────────────────────────────────────────
$animalesSinHistorial = $conexion->query(
    "SELECT a.id, a.estado, a.usuario_id FROM animales a
     LEFT JOIN historial_estados_animal h ON h.animal_id = a.id
     WHERE h.id IS NULL"
);

if ($animalesSinHistorial) {
    $insertados = 0;
    while ($row = $animalesSinHistorial->fetch_assoc()) {
        $aid = intval($row['id']);
        $est = $conexion->real_escape_string($row['estado'] ?: 'Disponible para adopción');
        $uid = $row['usuario_id'] ? intval($row['usuario_id']) : 'NULL';
        $conexion->query(
            "INSERT INTO historial_estados_animal (animal_id, estado_anterior, estado_nuevo, usuario_id, motivo_observacion)
             VALUES ($aid, NULL, '$est', $uid, 'Registro inicial automático (migración del sistema de estados)')"
        );
        $insertados++;
    }
    echo "✅ $insertados registros iniciales de historial generados para animales existentes.\n";
}

// ─────────────────────────────────────────
// 4. AGREGAR COLUMNA solicita_admin A usuarios SI NO EXISTE
// ─────────────────────────────────────────
$checkSA = $conexion->query("SHOW COLUMNS FROM usuarios LIKE 'solicita_admin'");
if ($checkSA && $checkSA->num_rows == 0) {
    $conexion->query("ALTER TABLE usuarios ADD COLUMN solicita_admin TINYINT(1) DEFAULT 0");
    echo "✅ Columna 'solicita_admin' agregada a 'usuarios'.\n";
} else {
    echo "ℹ️  Columna 'solicita_admin' ya existe en 'usuarios'.\n";
}

// ─────────────────────────────────────────
// 5. VERIFICACIÓN FINAL
// ─────────────────────────────────────────
echo "\n--- VERIFICACIÓN FINAL ---\n";
$resAnimales = $conexion->query("SELECT COUNT(*) as total FROM animales");
$totalAnimales = $resAnimales ? $resAnimales->fetch_assoc()['total'] : '?';

$resHistorial = $conexion->query("SELECT COUNT(*) as total FROM historial_estados_animal");
$totalHistorial = $resHistorial ? $resHistorial->fetch_assoc()['total'] : '?';

echo "📊 Animales registrados: $totalAnimales\n";
echo "📋 Entradas en historial: $totalHistorial\n";
echo "\n✅ Migración completada. No se eliminó ningún dato existente.\n";
echo "</pre>";
echo "<p style='color:green; font-size:16px; font-weight:bold;'>🎉 PetMatch está listo para usar el sistema de estados profesional.</p>";
echo "<p>Puedes <a href='javascript:history.back()'>regresar</a> o acceder a la <a href='http://localhost:4200'>aplicación Angular</a>.</p>";

$conexion->close();
?>
