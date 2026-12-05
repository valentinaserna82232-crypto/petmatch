<?php
header("Content-Type: application/json; charset=UTF-8");
require_once __DIR__ . '/session_auth.php';
include("conexion.php");

if ($conexion->connect_error) {
    echo json_encode(["error" => "Error de conexión a la base de datos", "db_offline" => true]);
    exit();
}

$stats = [
    'usuarios' => 0,
    'usuarios_admin' => 0,
    'usuarios_generales' => 0,
    'solicitudes_admin' => 0,
    'mascotas_registradas' => 0,
    'mascotas_disponibles' => 0,
    'mascotas_en_proceso' => 0,
    'mascotas_adoptadas' => 0,
    'total_reportes' => 0,
    'reportes_perdidos' => 0,
    'reportes_encontrados' => 0,
    'reportes_abandono' => 0,
    'reportes_maltrato' => 0,
    'avistamientos' => 0,
    'adopciones' => 0,
    'adopciones_aceptadas' => 0,
    'solicitudes_pendientes' => 0
];

// 1. Conteo de usuarios
$res = $conexion->query("SELECT COUNT(*) as c FROM usuarios");
if ($res) { $stats['usuarios'] = intval($res->fetch_assoc()['c']); }

$res = $conexion->query("SELECT COUNT(*) as c FROM usuarios WHERE rol IN ('admin', 'administrador')");
if ($res) { $stats['usuarios_admin'] = intval($res->fetch_assoc()['c']); }

$stats['usuarios_generales'] = max(0, $stats['usuarios'] - $stats['usuarios_admin']);

$res = $conexion->query("SELECT COUNT(*) as c FROM usuarios WHERE solicita_admin = 1");
if ($res) { $stats['solicitudes_admin'] = intval($res->fetch_assoc()['c']); }

// 2. Animales / Mascotas
$res = $conexion->query("SELECT COUNT(*) as c FROM animales");
if ($res) { $stats['mascotas_registradas'] = intval($res->fetch_assoc()['c']); }

$res = $conexion->query("SELECT COUNT(*) as c FROM animales WHERE estado = 'Disponible para adopción'");
if ($res) { $stats['mascotas_disponibles'] = intval($res->fetch_assoc()['c']); }

$res = $conexion->query("SELECT COUNT(*) as c FROM animales WHERE estado = 'En proceso de adopción'");
if ($res) { $stats['mascotas_en_proceso'] = intval($res->fetch_assoc()['c']); }

$res = $conexion->query("SELECT COUNT(*) as c FROM animales WHERE estado = 'Adoptado'");
if ($res) { $stats['mascotas_adoptadas'] = intval($res->fetch_assoc()['c']); }

// 3. Reportes por tipo y Total deduplicado (MySQL directo, sin duplicar avistamientos enlazados a animales)
// Se contabilizan reportes activos de la comunidad para todos los usuarios y administradores

// IDs de animales ya representados en avistamientos
$animalIdsEnAvist = "SELECT COALESCE(animal_id, 0) FROM avistamientos WHERE animal_id IS NOT NULL";

// Perdidos
$resPerdidos = $conexion->query("SELECT COUNT(*) as c FROM (
    SELECT id FROM avistamientos WHERE LOWER(tipo_reporte) = 'perdido'
    UNION
    SELECT a.id FROM animales a 
    WHERE a.tipo_caso = 'perdido' 
      AND (a.estado NOT IN ('Adoptado', 'Reunido con propietario', 'Disponible para adopción', 'En proceso de adopción') OR a.estado IS NULL)
      AND a.id NOT IN ($animalIdsEnAvist)
) as t");
$stats['reportes_perdidos'] = $resPerdidos ? intval($resPerdidos->fetch_assoc()['c']) : 0;

// Encontrados
$resEncontrados = $conexion->query("SELECT COUNT(*) as c FROM (
    SELECT id FROM avistamientos WHERE LOWER(tipo_reporte) IN ('encontrado', 'avistamiento')
    UNION
    SELECT a.id FROM animales a 
    WHERE a.tipo_caso = 'encontrado' 
      AND (a.estado NOT IN ('Adoptado', 'Reunido con propietario', 'Disponible para adopción', 'En proceso de adopción') OR a.estado IS NULL)
      AND a.id NOT IN ($animalIdsEnAvist)
) as t");
$stats['reportes_encontrados'] = $resEncontrados ? intval($resEncontrados->fetch_assoc()['c']) : 0;

// Presunto Abandono
$resAbandono = $conexion->query("SELECT COUNT(*) as c FROM (
    SELECT id FROM avistamientos WHERE LOWER(tipo_reporte) IN ('presunto_abandono', 'abandono')
    UNION
    SELECT a.id FROM animales a 
    WHERE a.tipo_caso = 'presunto_abandono' 
      AND (a.estado NOT IN ('Adoptado', 'Reunido con propietario', 'Disponible para adopción', 'En proceso de adopción') OR a.estado IS NULL)
      AND a.id NOT IN ($animalIdsEnAvist)
) as t");
$stats['reportes_abandono'] = $resAbandono ? intval($resAbandono->fetch_assoc()['c']) : 0;

// Maltrato
$resMaltrato = $conexion->query("SELECT COUNT(*) as c FROM (
    SELECT id FROM avistamientos WHERE (LOWER(tipo_reporte) IN ('maltrato', 'presunto_maltrato') OR nombre_animal LIKE '%MALTRATO%' OR nombre_animal LIKE '%DENUNCIA%')
    UNION
    SELECT a.id FROM animales a 
    WHERE a.tipo_caso IN ('maltrato', 'presunto_maltrato') 
      AND (a.estado NOT IN ('Adoptado', 'Reunido con propietario', 'Disponible para adopción', 'En proceso de adopción') OR a.estado IS NULL)
      AND a.id NOT IN ($animalIdsEnAvist)
) as t");
$stats['reportes_maltrato'] = $resMaltrato ? intval($resMaltrato->fetch_assoc()['c']) : 0;

// 4. Avistamientos totales registrados en la tabla
$res = $conexion->query("SELECT COUNT(*) as c FROM avistamientos");
if ($res) { $stats['avistamientos'] = intval($res->fetch_assoc()['c']); }

// Total de reportes reales únicos en base de datos (conteo directo y deduplicado en MySQL)
$resTotal = $conexion->query("SELECT COUNT(*) as total FROM (
    SELECT id, 'avistamiento' as origen FROM avistamientos
    UNION
    SELECT a.id, 'animal' as origen FROM animales a 
    WHERE a.tipo_caso IN ('perdido', 'encontrado', 'presunto_abandono', 'maltrato', 'presunto_maltrato')
      AND (a.estado NOT IN ('Adoptado', 'Reunido con propietario', 'Disponible para adopción', 'En proceso de adopción') OR a.estado IS NULL)
      AND a.id NOT IN ($animalIdsEnAvist)
) as t");
if ($resTotal) {
    $stats['total_reportes'] = intval($resTotal->fetch_assoc()['total']);
} else {
    $stats['total_reportes'] = $stats['reportes_perdidos'] + $stats['reportes_encontrados'] + $stats['reportes_abandono'] + $stats['reportes_maltrato'];
}

// 5. Adopciones registradas en el sistema (independiente de las disponibles)
$resAdop = $conexion->query("SELECT COUNT(*) as c FROM adopciones");
$cAdop = $resAdop ? intval($resAdop->fetch_assoc()['c']) : 0;

$resSol = $conexion->query("SELECT COUNT(*) as c FROM solicitudes_adopcion");
$cSol = $resSol ? intval($resSol->fetch_assoc()['c']) : 0;

$resAdoptados = $conexion->query("SELECT COUNT(*) as c FROM animales WHERE estado = 'Adoptado'");
$cAdoptados = $resAdoptados ? intval($resAdoptados->fetch_assoc()['c']) : 0;

$stats['adopciones'] = max($cAdop, $cSol, $cAdoptados);

$resAdopAceptadas = $conexion->query("SELECT COUNT(*) as c FROM solicitudes_adopcion WHERE LOWER(estado) IN ('aprobada', 'aprobado')");
if ($resAdopAceptadas) { $stats['adopciones_aceptadas'] = intval($resAdopAceptadas->fetch_assoc()['c']); }

$resSolPend = $conexion->query("SELECT COUNT(*) as c FROM solicitudes_adopcion WHERE estado = 'pendiente'");
if ($resSolPend) { $stats['solicitudes_pendientes'] = intval($resSolPend->fetch_assoc()['c']); }

echo json_encode($stats);
$conexion->close();
?>
