<?php
header('Access-Control-Allow-Origin: *');
header('Content-Type: application/json; charset=utf-8');

require_once 'conexion.php';

try {
    // Agregar columnas a mascotas si no existen
    $conexion->query("ALTER TABLE mascotas ADD COLUMN lat DECIMAL(10,8) NULL");
    $conexion->query("ALTER TABLE mascotas ADD COLUMN lng DECIMAL(11,8) NULL");
    
    // Agregar columnas a avistamientos si no existen
    $conexion->query("ALTER TABLE avistamientos ADD COLUMN lat DECIMAL(10,8) NULL");
    $conexion->query("ALTER TABLE avistamientos ADD COLUMN lng DECIMAL(11,8) NULL");
    
    // Rionegro points
    $points = [
        ['name' => 'Llanogrande', 'lat' => 6.1300, 'lng' => -75.4100],
        ['name' => 'El Tablazo', 'lat' => 6.1350, 'lng' => -75.4300],
        ['name' => 'La Convencion', 'lat' => 6.1400, 'lng' => -75.3900],
        ['name' => 'El Porvenir', 'lat' => 6.1550, 'lng' => -75.3800],
        ['name' => 'Sajonia', 'lat' => 6.1600, 'lng' => -75.4200],
        ['name' => 'San Antonio', 'lat' => 6.1450, 'lng' => -75.3700],
        ['name' => 'Rionegro', 'lat' => 6.1551, 'lng' => -75.3737],
    ];

    // Update Mascotas
    $res = $conexion->query("SELECT id, ubicacion, descripcion FROM mascotas WHERE lat IS NULL OR lng IS NULL");
    if ($res) {
        $updateMascota = $conexion->prepare("UPDATE mascotas SET lat = ?, lng = ? WHERE id = ?");
        while($m = $res->fetch_assoc()) {
            $text = strtolower($m['ubicacion'] . ' ' . $m['descripcion']);
            $assigned = false;
            foreach($points as $p) {
                if (strpos($text, strtolower($p['name'])) !== false) {
                    $lat = $p['lat'] + (mt_rand(-50,50)/10000);
                    $lng = $p['lng'] + (mt_rand(-50,50)/10000);
                    $updateMascota->bind_param("ddi", $lat, $lng, $m['id']);
                    $updateMascota->execute();
                    $assigned = true;
                    break;
                }
            }
            if (!$assigned) {
                // Default center Rionegro with slight jitter
                $lat = 6.1551 + (mt_rand(-200, 200) / 10000);
                $lng = -75.3737 + (mt_rand(-200, 200) / 10000);
                $updateMascota->bind_param("ddi", $lat, $lng, $m['id']);
                $updateMascota->execute();
            }
        }
    }
    
    // Update Avistamientos
    $resAv = $conexion->query("SELECT id, ubicacion, descripcion FROM avistamientos WHERE lat IS NULL OR lng IS NULL");
    if ($resAv) {
        $updateAv = $conexion->prepare("UPDATE avistamientos SET lat = ?, lng = ? WHERE id = ?");
        while($a = $resAv->fetch_assoc()) {
            $text = strtolower($a['ubicacion'] . ' ' . $a['descripcion']);
            $assigned = false;
            foreach($points as $p) {
                if (strpos($text, strtolower($p['name'])) !== false) {
                    $lat = $p['lat'] + (mt_rand(-50,50)/10000);
                    $lng = $p['lng'] + (mt_rand(-50,50)/10000);
                    $updateAv->bind_param("ddi", $lat, $lng, $a['id']);
                    $updateAv->execute();
                    $assigned = true;
                    break;
                }
            }
            if (!$assigned) {
                $lat = 6.1551 + (mt_rand(-200, 200) / 10000);
                $lng = -75.3737 + (mt_rand(-200, 200) / 10000);
                $updateAv->bind_param("ddi", $lat, $lng, $a['id']);
                $updateAv->execute();
            }
        }
    }

    echo json_encode(["exito" => true, "mensaje" => "Coordenadas asignadas exitosamente a registros existentes en Rionegro."]);

} catch (Exception $e) {
    echo json_encode(["exito" => false, "mensaje" => $e->getMessage()]);
}
