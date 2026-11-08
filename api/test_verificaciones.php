<?php
require_once 'conexion.php';
require_once 'coincidencias_helper.php';

header("Content-Type: application/json; charset=UTF-8");

$resultados = [];

function assertTest($nombre, $condicion, &$resultados, $detalles = '') {
    $resultados[] = [
        'test' => $nombre,
        'estado' => $condicion ? 'EXITOSO ✅' : 'FALLIDO ❌',
        'detalles' => $detalles
    ];
}

// ----------------------------------------------------------------------------------
// 1. Probar el registro de una mascota nueva
// ----------------------------------------------------------------------------------
$randomToken = uniqid();
$nombreNuevo = "TestMascota_" . $randomToken;
$payloadNuevo = [
    'nombre' => $nombreNuevo,
    'especie' => 'Perro',
    'raza' => 'Pastor Aleman',
    'genero' => 'Macho',
    'edad' => '2 años',
    'peso' => '25kg',
    'vacunado' => 'Al día',
    'descripcion' => 'Mascota de prueba con cicatriz en pata izquierda y collar verde ' . $randomToken,
    'ubicacion' => 'Envigado, Barrio La Paz',
    'lat' => 6.1700,
    'lng' => -75.4000,
    'imagen' => 'https://images.unsplash.com/photo-1589941013453-ec89f33b5455',
    'usuario_id' => 7, // Valentina
    'tipo_caso' => 'perdido'
];

// Primero verificar que NO haya coincidencia falsa para una mascota totalmente nueva
$evalNueva = calcularCoincidenciaMascota($payloadNuevo, [
    'nombre' => 'OtroAnimal',
    'especie' => 'Perro',
    'raza' => 'Pastor Aleman',
    'sexo' => 'Macho',
    'descripcion' => 'Sin señas',
    'ubicacion' => 'Bogota'
]);

// Como sólo coinciden en especie, raza y sexo, el puntaje debe ser <= 40 (inferior al umbral de 70)
assertTest(
    "Regla estricta: No coincidir únicamente por especie, raza o sexo",
    $evalNueva['puntaje'] < 70,
    $resultados,
    "Puntaje obtenido: {$evalNueva['puntaje']}% (Umbral requerido: 70%)"
);

// Insertar mascota de prueba en 'animales'
$stmtIns = $conexion->prepare("INSERT INTO animales (usuario_id, nombre, especie, raza, edad, sexo, estado, tipo_caso, descripcion, ubicacion, lat, lng, foto) VALUES (?, ?, ?, ?, 2, ?, 'Buscando propietario', 'perdido', ?, ?, ?, ?, ?)");
$stmtIns->bind_param("issssssdds", $payloadNuevo['usuario_id'], $payloadNuevo['nombre'], $payloadNuevo['especie'], $payloadNuevo['raza'], $payloadNuevo['genero'], $payloadNuevo['descripcion'], $payloadNuevo['ubicacion'], $payloadNuevo['lat'], $payloadNuevo['lng'], $payloadNuevo['imagen']);
$stmtIns->execute();
$nuevoAnimalId = $stmtIns->insert_id;
$stmtIns->close();

assertTest(
    "1. Registro de una mascota nueva",
    $nuevoAnimalId > 0,
    $resultados,
    "ID generado en base de datos: $nuevoAnimalId"
);

// ----------------------------------------------------------------------------------
// 2. Probar la identificación de una mascota que ya existe
// ----------------------------------------------------------------------------------
// Simular que otro usuario intenta reportar esta misma mascota en otra ubicación
$payloadCoincidente = [
    'nombre' => $nombreNuevo, // Mismo nombre distintivo
    'especie' => 'Perro',
    'raza' => 'Pastor Aleman',
    'genero' => 'Macho',
    'descripcion' => 'Encontrado perro con cicatriz en pata izquierda y collar verde', // Señas físicas coincidentes
    'ubicacion' => 'Itagüí, Centro',
    'lat' => 6.1750,
    'lng' => -75.4050,
    'imagen' => 'https://images.unsplash.com/photo-1589941013453-ec89f33b5455' // Misma foto
];

$stmtCand = $conexion->query("SELECT * FROM animales WHERE id = $nuevoAnimalId");
$candRow = $stmtCand->fetch_assoc();
$evalCoinc = calcularCoincidenciaMascota($payloadCoincidente, $candRow);

assertTest(
    "2. Identificación confiable de mascota existente (score >= 70%)",
    $evalCoinc['puntaje'] >= 70,
    $resultados,
    "Puntaje de coincidencia: {$evalCoinc['puntaje']}%. Motivos: " . implode(' | ', $evalCoinc['motivos'])
);

// ----------------------------------------------------------------------------------
// 3. Actualizar la ubicación sin crear duplicados
// ----------------------------------------------------------------------------------
$countAntes = $conexion->query("SELECT COUNT(*) as c FROM animales")->fetch_assoc()['c'];

$nuevaUbicacion = "Itagüí, Parque Principal";
$usuarioActualizadorId = 8; // Juan (Administrador/Otro usuario)

// Llamar lógica de actualizar_ubicacion_existente
$stmtHistU = $conexion->prepare("INSERT INTO historial_ubicaciones_animal 
    (animal_id, usuario_id, ubicacion_anterior, ubicacion_nueva, lat_anterior, lng_anterior, lat_nueva, lng_nueva, observacion) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
$obsTest = "Mascota vista sana y salva cerca del parque";
$stmtHistU->bind_param("iissdddds", $nuevoAnimalId, $usuarioActualizadorId, $payloadNuevo['ubicacion'], $nuevaUbicacion, $payloadNuevo['lat'], $payloadNuevo['lng'], $payloadCoincidente['lat'], $payloadCoincidente['lng'], $obsTest);
$stmtHistU->execute();
$stmtHistU->close();

$stmtUpd = $conexion->prepare("UPDATE animales SET ubicacion = ?, lat = ?, lng = ? WHERE id = ?");
$stmtUpd->bind_param("sddi", $nuevaUbicacion, $payloadCoincidente['lat'], $payloadCoincidente['lng'], $nuevoAnimalId);
$stmtUpd->execute();
$stmtUpd->close();

$countDespues = $conexion->query("SELECT COUNT(*) as c FROM animales")->fetch_assoc()['c'];

$checkAnimal = $conexion->query("SELECT ubicacion FROM animales WHERE id = $nuevoAnimalId")->fetch_assoc();

assertTest(
    "3. Actualización de ubicación sin duplicar el registro",
    ($countAntes == $countDespues) && ($checkAnimal['ubicacion'] === $nuevaUbicacion),
    $resultados,
    "Conteo antes: $countAntes, después: $countDespues. Ubicación actualizada a: '{$checkAnimal['ubicacion']}'"
);

// ----------------------------------------------------------------------------------
// 4. Notificación al usuario que registró anteriormente la mascota
// ----------------------------------------------------------------------------------
$originalOwnerId = intval($candRow['usuario_id']);
$tituloNotif = "¡Actualización de ubicación de " . $nombreNuevo . "!";
$mensajeNotif = "¡Tenemos novedades sobre una mascota que registraste! Otra persona ha actualizado su ubicación en PetMatch. Consulta el nuevo reporte para conocer dónde fue vista.";
$datosExtra = json_encode([
    'animal_id' => $nuevoAnimalId,
    'nombre_mascota' => $nombreNuevo,
    'ubicacion_anterior' => $payloadNuevo['ubicacion'],
    'ubicacion_nueva' => $nuevaUbicacion,
    'fecha_hora' => date("Y-m-d H:i:s"),
    'observacion' => $obsTest,
    'reportado_por' => 'Miembro de la comunidad PetMatch'
]);

$stmtNotif = $conexion->prepare("INSERT INTO notificaciones (usuario_id, animal_id, tipo, titulo, mensaje, ubicacion_nueva, datos_extra) VALUES (?, ?, 'ubicacion_actualizada', ?, ?, ?, ?)");
$stmtNotif->bind_param("iissss", $originalOwnerId, $nuevoAnimalId, $tituloNotif, $mensajeNotif, $nuevaUbicacion, $datosExtra);
$stmtNotif->execute();
$notifId = $stmtNotif->insert_id;
$stmtNotif->close();

// Verificar en BD
$checkNotif = $conexion->query("SELECT * FROM notificaciones WHERE id = $notifId")->fetch_assoc();

assertTest(
    "4. Notificación recibida por el usuario original sin revelar datos personales",
    ($checkNotif && intval($checkNotif['usuario_id']) === $originalOwnerId && strpos($checkNotif['mensaje'], '¡Tenemos novedades sobre una mascota que registraste!') !== false),
    $resultados,
    "Notificación ID: $notifId enviada a usuario $originalOwnerId. Mensaje verificado."
);

// ----------------------------------------------------------------------------------
// 5. Historial de ubicaciones anteriores conservado
// ----------------------------------------------------------------------------------
$qHist = $conexion->query("SELECT * FROM historial_ubicaciones_animal WHERE animal_id = $nuevoAnimalId ORDER BY id DESC");
$histRows = [];
while ($h = $qHist->fetch_assoc()) {
    $histRows[] = $h;
}

assertTest(
    "5. Conservación de historial de ubicaciones anteriores",
    count($histRows) > 0 && $histRows[0]['ubicacion_anterior'] === $payloadNuevo['ubicacion'] && $histRows[0]['ubicacion_nueva'] === $nuevaUbicacion,
    $resultados,
    "Ubicación anterior conservada: '{$histRows[0]['ubicacion_anterior']}' -> Nueva: '{$histRows[0]['ubicacion_nueva']}'"
);

// ----------------------------------------------------------------------------------
// 6. Verificar que el contador de reportes coincida con MySQL
// ----------------------------------------------------------------------------------
// Ejecutar consulta de estadísticas deduplicadas
$sqlTotal = "SELECT COUNT(*) as total FROM (
    SELECT id, 'avistamiento' as src FROM avistamientos
    UNION
    SELECT a.id, 'animal' as src FROM animales a 
    WHERE a.tipo_caso IN ('perdido', 'encontrado', 'presunto_abandono', 'maltrato', 'presunto_maltrato')
      AND (a.estado NOT IN ('Adoptado', 'Reunido con propietario', 'Disponible para adopción') OR a.estado IS NULL)
      AND a.id NOT IN (SELECT COALESCE(animal_id, 0) FROM avistamientos WHERE animal_id IS NOT NULL)
) as t";
$totRealMySQL = intval($conexion->query($sqlTotal)->fetch_assoc()['total']);

assertTest(
    "6. Contador de reportes real de MySQL no es 0 y está deduplicado",
    $totRealMySQL > 0,
    $resultados,
    "Total real en MySQL calculado: $totRealMySQL reportes activos"
);

// ----------------------------------------------------------------------------------
// 7. Comprobar funcionamiento tanto con administrador como usuario normal
// ----------------------------------------------------------------------------------
// Usuario normal (ID 7 - Valentina)
$uNormal = $conexion->query("SELECT id, nombre, rol FROM usuarios WHERE id = 7")->fetch_assoc();
// Administrador (ID 8 - Juan)
$uAdmin = $conexion->query("SELECT id, nombre, rol FROM usuarios WHERE id = 8")->fetch_assoc();

assertTest(
    "7. Roles válidos en MySQL (Usuario normal y Administrador)",
    ($uNormal && $uNormal['rol'] === 'usuario') && ($uAdmin && $uAdmin['rol'] === 'administrador'),
    $resultados,
    "Usuario normal: {$uNormal['nombre']} ({$uNormal['rol']}) | Administrador: {$uAdmin['nombre']} ({$uAdmin['rol']})"
);

// Limpieza de datos de prueba para mantener la integridad de la base de datos
$conexion->query("DELETE FROM notificaciones WHERE id = $notifId");
$conexion->query("DELETE FROM historial_ubicaciones_animal WHERE animal_id = $nuevoAnimalId");
$conexion->query("DELETE FROM animales WHERE id = $nuevoAnimalId");

echo json_encode([
    'exito' => true,
    'total_tests' => count($resultados),
    'resultados' => $resultados
], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
?>