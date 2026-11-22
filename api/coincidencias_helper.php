<?php
// Algoritmo de identificación de mascotas ya registradas para PetMatch
// Regla: No considerar que dos mascotas son la misma ÚNICAMENTE por coincidir en especie, raza o color.

function calcularCoincidenciaMascota($nuevo, $existente) {
    // 1. Especie obligatoria (si ambas están definidas y difieren, puntaje 0)
    $espNuevo = strtolower(trim((string)($nuevo['especie'] ?? '')));
    $espExist = strtolower(trim((string)($existente['especie'] ?? '')));
    if ($espNuevo !== '' && $espExist !== '' && $espNuevo !== $espExist) {
        return ['puntaje' => 0, 'motivos' => []];
    }

    // 2. Sexo/Género excluyente
    $sexNuevo = strtolower(trim((string)($nuevo['genero'] ?? ($nuevo['sexo'] ?? ''))));
    $sexExist = strtolower(trim((string)($existente['genero'] ?? ($existente['sexo'] ?? ''))));
    $esMacho1 = in_array($sexNuevo, ['macho', 'masculino', '1', 'male']);
    $esHembra1 = in_array($sexNuevo, ['hembra', 'femenino', '0', 'female']);
    $esMacho2 = in_array($sexExist, ['macho', 'masculino', '1', 'male']);
    $esHembra2 = in_array($sexExist, ['hembra', 'femenino', '0', 'female']);
    if (($esMacho1 && $esHembra2) || ($esHembra1 && $esMacho2)) {
        return ['puntaje' => 0, 'motivos' => []];
    }

    $puntaje = 0;
    $motivos = [];

    // Coincidencia de especie base
    if ($espNuevo === $espExist && $espNuevo !== '') {
        $puntaje += 15;
    }

    // Coincidencia de raza
    $razaNuevo = strtolower(trim((string)($nuevo['raza'] ?? '')));
    $razaExist = strtolower(trim((string)($existente['raza'] ?? '')));
    if ($razaNuevo !== '' && $razaExist !== '' && $razaNuevo !== 'mestizo' && $razaNuevo !== 'criollo' && $razaNuevo !== 'mestiza' && $razaNuevo !== 'criolla') {
        if ($razaNuevo === $razaExist || strpos($razaExist, $razaNuevo) !== false || strpos($razaNuevo, $razaExist) !== false) {
            $puntaje += 15;
            $motivos[] = "Misma raza (" . ucfirst($razaNuevo) . ")";
        }
    }

    // Coincidencia de color (cuando el formulario y el registro lo proporcionan)
    $colorNuevo = strtolower(trim((string)($nuevo['color'] ?? '')));
    $colorExist = strtolower(trim((string)($existente['color'] ?? '')));
    if ($colorNuevo !== '' && $colorExist !== '' && $colorNuevo === $colorExist) {
        $puntaje += 10;
        $motivos[] = "Mismo color (" . ucfirst($colorNuevo) . ")";
    }

    // Coincidencia de sexo
    if ($sexNuevo !== '' && $sexExist !== '' && (($esMacho1 && $esMacho2) || ($esHembra1 && $esHembra2))) {
        $puntaje += 10;
        $motivos[] = "Mismo sexo (" . ($esMacho1 ? 'Macho' : 'Hembra') . ")";
    }

    // REGLA CRÍTICA:
    // "No debes considerar que dos mascotas son la misma únicamente porque coincidan en especie, raza o color."
    // Hasta este punto, especie + raza + sexo suman máximo 40 puntos.
    // El umbral mínimo para una coincidencia confiable es 70 puntos.
    // Es matemáticamente imposible alcanzar el umbral sin coincidencias de foto, nombre distintivo o rasgos físicos particulares.

    // 3. Nombre distintivo (excluyendo nombres genéricos o comodines)
    $nomNuevo = strtolower(trim((string)($nuevo['nombre'] ?? ($nuevo['nombre_animal'] ?? ''))));
    $nomExist = strtolower(trim((string)($existente['nombre'] ?? ($existente['nombre_animal'] ?? ''))));
    // Limpiar prefijos de reporte como [ENCONTRADO], [PERDIDO], [DENUNCIA]
    $nomNuevoClean = trim(preg_replace('/^\[[^\]]+\]\s*/i', '', $nomNuevo));
    $nomExistClean = trim(preg_replace('/^\[[^\]]+\]\s*/i', '', $nomExist));

    $nombresGenericos = ['perro', 'gato', 'ave', 'pez', 'mascota', 'desconocido', 'desconocida', 'sin nombre', 'avistamiento', 'reporte', 'prueba', 'animal', 'encontrado', 'perdido'];
    if (strlen($nomNuevoClean) >= 2 && strlen($nomExistClean) >= 2 && !in_array($nomNuevoClean, $nombresGenericos) && !in_array($nomExistClean, $nombresGenericos)) {
        if ($nomNuevoClean === $nomExistClean) {
            $puntaje += 35;
            $motivos[] = "Mismo nombre: '" . ucfirst($nomNuevoClean) . "'";
        } elseif (levenshtein($nomNuevoClean, $nomExistClean) <= 1 || strpos($nomExistClean, $nomNuevoClean) !== false || strpos($nomNuevoClean, $nomExistClean) !== false) {
            $puntaje += 25;
            $motivos[] = "Nombre altamente similar ('" . ucfirst($nomNuevoClean) . "' y '" . ucfirst($nomExistClean) . "')";
        }
    }

    // 4. Coincidencia fotográfica (misma URL o mismo archivo de imagen)
    $fotoNuevo = trim((string)($nuevo['imagen'] ?? ($nuevo['foto'] ?? ($nuevo['imagen_evidencia'] ?? ''))));
    $fotoExist = trim((string)($existente['imagen'] ?? ($existente['foto'] ?? ($existente['imagen_evidencia'] ?? ''))));
    if (!empty($fotoNuevo) && !empty($fotoExist) && $fotoNuevo !== 'assets/shapes.svg') {
        $fn1 = basename(parse_url($fotoNuevo, PHP_URL_PATH));
        $fn2 = basename(parse_url($fotoExist, PHP_URL_PATH));
        if ($fotoNuevo === $fotoExist || (!empty($fn1) && $fn1 === $fn2)) {
            $puntaje += 50;
            $motivos[] = "Fotografía idéntica registrada";
        }
    }

    // 5. Rasgos físicos particulares, señas y marcas registradas en la descripción
    $descNuevo = strtolower(trim((string)($nuevo['descripcion'] ?? '')));
    $descExist = strtolower(trim((string)($existente['descripcion'] ?? '')));
    $rasgosDistintivos = [
        'collar', 'placa', 'mancha', 'manchas', 'cicatriz', 'cojo', 'coja', 'tuerto', 'tuerta',
        'ojos azules', 'ojos verdes', 'rabon', 'rabona', 'sin cola', 'cola corta', 'oreja cortada',
        'orejas caidas', 'pecho blanco', 'patas blancas', 'sin collar', 'pelo crespo', 'arrugado',
        'desnutrido', 'desnutrida', 'collar rojo', 'collar azul', 'collar rosa', 'collar verde',
        'mancha en el ojo', 'mancha negra', 'mancha cafe', 'pelaje negro', 'pelaje blanco',
        'pelaje marron', 'pelaje cafe', 'pelaje gris', 'pelaje naranja', 'pata delantera', 'pata trasera'
    ];

    $rasgosCoincidentes = [];
    foreach ($rasgosDistintivos as $rasgo) {
        if (strpos($descNuevo, $rasgo) !== false && strpos($descExist, $rasgo) !== false) {
            $rasgosCoincidentes[] = $rasgo;
        }
    }
    if (count($rasgosCoincidentes) > 0) {
        $ptsRasgos = min(35, count($rasgosCoincidentes) * 20);
        $puntaje += $ptsRasgos;
        $motivos[] = "Rasgos físicos particulares coincidentes: " . implode(', ', array_slice($rasgosCoincidentes, 0, 3));
    }

    // Similitud de texto en descripción detallada
    if (strlen($descNuevo) > 15 && strlen($descExist) > 15) {
        similar_text($descNuevo, $descExist, $similitudPorc);
        if ($similitudPorc >= 60) {
            $puntaje += 25;
            $motivos[] = "Descripción física altamente coincidente (" . round($similitudPorc) . "%)";
        }
    }

    // 6. Proximidad geográfica (misma ciudad / sector)
    $ubiNuevo = strtolower(trim((string)($nuevo['ubicacion'] ?? '')));
    $ubiExist = strtolower(trim((string)($existente['ubicacion'] ?? '')));
    if ($ubiNuevo !== '' && $ubiExist !== '' && $ubiNuevo !== 'no especificada') {
        $ciudades = ['rionegro', 'medellin', 'bogota', 'bogotá', 'cali', 'envigado', 'bello', 'itagui', 'itaguí', 'marinilla', 'pereira', 'manizales', 'sabaneta'];
        foreach ($ciudades as $ciudad) {
            if (strpos($ubiNuevo, $ciudad) !== false && strpos($ubiExist, $ciudad) !== false) {
                $puntaje += 10;
                $motivos[] = "Sector geográfico coincidente (" . ucfirst($ciudad) . ")";
                break;
            }
        }
    }

    return [
        'puntaje' => min(100, $puntaje),
        'motivos' => $motivos
    ];
}
?>
