<?php
function petmatch_hora_colombia(?string $valor): ?string {
    if ($valor === null || trim($valor) === '') {
        return $valor;
    }

    $valor = trim($valor);
    if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $valor)) {
        return $valor;
    }

    $fechaUtc = DateTimeImmutable::createFromFormat(
        'Y-m-d H:i:s',
        str_replace('T', ' ', substr($valor, 0, 19)),
        new DateTimeZone('UTC')
    );
    if (!$fechaUtc) {
        return $valor;
    }

    return $fechaUtc
        ->setTimezone(new DateTimeZone('America/Bogota'))
        ->format('Y-m-d H:i:s');
}
