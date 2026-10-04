<?php
header("Content-Type: application/json; charset=UTF-8");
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

// 3. Reportes por tipo (solo reportes activos, excluyendo animales ya adoptados, en adopción o reunidos con propietario)
$res = $conexion->query("SELECT COUNT(*) as c FROM animales WHERE tipo_caso = 'perdido' AND (estado NOT IN ('Adoptado', 'Reunido con propietario') OR estado IS NULL)");
if ($res) { $stats['reportes_perdidos'] = intval($res->fetch_assoc()['c']); }

$res = $conexion->query("SELECT COUNT(*) as c FROM animales WHERE tipo_caso = 'encontrado' AND (estado NOT IN ('Adoptado', 'Reunido con propietario', 'Disponible para adopción', 'En proceso de adopción') OR estado IS NULL)");
if ($res) { $stats['reportes_encontrados'] = intval($res->fetch_assoc()['c']); }

$res = $conexion->query("SELECT COUNT(*) as c FROM animales WHERE tipo_caso = 'presunto_abandono' AND (estado NOT IN ('Adoptado', 'Reunido con propietario', 'Disponible para adopción', 'En proceso de adopción') OR estado IS NULL)");
if ($res) { $stats['reportes_abandono'] = intval($res->fetch_assoc()['c']); }

$resMaltrato = $conexion->query("SELECT COUNT(*) as c FROM animales WHERE tipo_caso IN ('maltrato', 'presunto_maltrato') AND (estado NOT IN ('Adoptado', 'Reunido con propietario') OR estado IS NULL)");
$cMaltrato = $resMaltrato ? intval($resMaltrato->fetch_assoc()['c']) : 0;
$resDen = $conexion->query("SELECT COUNT(*) as c FROM denuncias WHERE estado = 'pendiente'");
$cDen = $resDen ? intval($resDen->fetch_assoc()['c']) : 0;
$stats['reportes_maltrato'] = max($cMaltrato, $cDen);

// 4. Avistamientos
$res = $conexion->query("SELECT COUNT(*) as c FROM avistamientos");
if ($res) { $stats['avistamientos'] = intval($res->fetch_assoc()['c']); }

// Total de reportes activos en el sistema (avistamientos + reportes directos en animales sin duplicar)
$resTotalRep = $conexion->query("
    SELECT (
        (SELECT COUNT(*) FROM avistamientos) + 
        (SELECT COUNT(*) FROM animales 
         WHERE tipo_caso IN ('perdido', 'encontrado', 'presunto_abandono', 'maltrato', 'presunto_maltrato') 
           AND (estado NOT IN ('Adoptado', 'Reunido con propietario', 'Disponible para adopción', 'En proceso de adopción') OR estado IS NULL)
           AND id NOT IN (SELECT COALESCE(animal_id, 0) FROM avistamientos WHERE animal_id IS NOT NULL)
        )
    ) as c
");
$stats['total_reportes'] = $resTotalRep ? intval($resTotalRep->fetch_assoc()['c']) : $stats['avistamientos'];

// 5. Adopciones registradas en el sistema (independiente de las disponibles)
$resAdop = $conexion->query("SELECT COUNT(*) as c FROM adopciones");
$cAdop = $resAdop ? intval($resAdop->fetch_assoc()['c']) : 0;

$resSol = $conexion->query("SELECT COUNT(*) as c FROM solicitudes_adopcion");
$cSol = $resSol ? intval($resSol->fetch_assoc()['c']) : 0;

$resAdoptados = $conexion->query("SELECT COUNT(*) as c FROM animales WHERE estado = 'Adoptado'");
$cAdoptados = $resAdoptados ? intval($resAdoptados->fetch_assoc()['c']) : 0;

$stats['adopciones'] = max($cAdop, $cSol, $cAdoptados);

$resSolPend = $conexion->query("SELECT COUNT(*) as c FROM solicitudes_adopcion WHERE estado = 'pendiente'");
if ($resSolPend) { $stats['solicitudes_pendientes'] = intval($resSolPend->fetch_assoc()['c']); }

echo json_encode($stats);
$conexion->close();
?>
