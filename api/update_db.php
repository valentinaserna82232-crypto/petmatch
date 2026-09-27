<?php
include('conexion.php');

if ($conexion->connect_error) {
    echo "Error de conexión: " . $conexion->connect_error;
    exit();
}

// Agregar columna solicita_admin si no existe (sin borrar datos)
$checkColumn = $conexion->query("SHOW COLUMNS FROM usuarios LIKE 'solicita_admin'");
if ($checkColumn->num_rows == 0) {
    $conexion->query("ALTER TABLE usuarios ADD COLUMN solicita_admin TINYINT(1) DEFAULT 0");
    echo "Columna 'solicita_admin' agregada a usuarios.<br>";
} else {
    echo "Columna 'solicita_admin' ya existe.<br>";
}

// Crear tabla mascotas si no existe (sin alterar las tablas existentes)
$checkMascotas = $conexion->query("SHOW TABLES LIKE 'mascotas'");
if ($checkMascotas->num_rows == 0) {
    $sql = "CREATE TABLE mascotas (
        id INT(11) NOT NULL AUTO_INCREMENT,
        nombre VARCHAR(100) NOT NULL,
        especie VARCHAR(50) NOT NULL DEFAULT 'Perro',
        raza VARCHAR(100) DEFAULT '',
        genero VARCHAR(20) DEFAULT 'Macho',
        edad VARCHAR(50) DEFAULT '1 año',
        peso VARCHAR(30) DEFAULT '4kg',
        vacunado VARCHAR(50) DEFAULT 'Al día',
        descripcion TEXT DEFAULT NULL,
        ubicacion VARCHAR(150) DEFAULT '2km de distancia',
        imagen VARCHAR(500) DEFAULT '',
        es_destacado TINYINT(1) DEFAULT 0,
        responsable_nombre VARCHAR(150) DEFAULT 'PetMatch Care',
        responsable_contacto VARCHAR(100) DEFAULT '',
        fecha_registro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP(),
        PRIMARY KEY (id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci";
    
    if ($conexion->query($sql)) {
        echo "Tabla 'mascotas' creada exitosamente.<br>";
    } else {
        echo "Error al crear tabla mascotas: " . $conexion->error . "<br>";
    }
} else {
    echo "Tabla 'mascotas' ya existe.<br>";
}

echo "<br>✅ Actualización completada sin borrar datos.";
$conexion->close();
?>
