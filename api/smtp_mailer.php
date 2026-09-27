<?php
function smtpRead($socket, $expectedCode) {
    $response = '';
    while (($line = fgets($socket, 515)) !== false) {
        $response .= $line;
        if (isset($line[3]) && $line[3] === ' ') {
            break;
        }
    }
    $code = (int)substr($response, 0, 3);
    if ($code !== $expectedCode) {
        throw new RuntimeException('Respuesta SMTP inesperada: ' . $response);
    }
}

function smtpCommand($socket, $command, $expectedCode) {
    fwrite($socket, $command . "\r\n");
    smtpRead($socket, $expectedCode);
}

function enviarCorreoSmtp($destinatario, $asunto, $html) {
    require_once __DIR__ . '/mail_config.php';

    if (SMTP_USERNAME === 'TU_CORREO@gmail.com' || SMTP_PASSWORD === 'CONTRASENA_DE_APLICACION') {
        throw new RuntimeException('Falta configurar las credenciales SMTP en api/mail_config.php');
    }

    $transport = SMTP_ENCRYPTION === 'ssl' ? 'ssl://' : '';
    $socket = @stream_socket_client(
        $transport . SMTP_HOST . ':' . SMTP_PORT,
        $errno,
        $error,
        15,
        STREAM_CLIENT_CONNECT
    );
    if (!$socket) {
        throw new RuntimeException('No se pudo conectar al servidor SMTP: ' . $error);
    }

    stream_set_timeout($socket, 15);
    try {
        smtpRead($socket, 220);
        smtpCommand($socket, 'EHLO localhost', 250);
        if (SMTP_ENCRYPTION === 'tls') {
            smtpCommand($socket, 'STARTTLS', 220);
            if (!stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                throw new RuntimeException('No se pudo activar TLS en SMTP');
            }
            smtpCommand($socket, 'EHLO localhost', 250);
        }
        smtpCommand($socket, 'AUTH LOGIN', 334);
        smtpCommand($socket, base64_encode(SMTP_USERNAME), 334);
        smtpCommand($socket, base64_encode(SMTP_PASSWORD), 235);
        smtpCommand($socket, 'MAIL FROM:<' . SMTP_FROM_EMAIL . '>', 250);
        smtpCommand($socket, 'RCPT TO:<' . $destinatario . '>', 250);
        smtpCommand($socket, 'DATA', 354);

        $headers = [
            'From: ' . SMTP_FROM_NAME . ' <' . SMTP_FROM_EMAIL . '>',
            'To: <' . $destinatario . '>',
            'Subject: ' . '=?UTF-8?B?' . base64_encode($asunto) . '?=',
            'MIME-Version: 1.0',
            'Content-Type: text/html; charset=UTF-8'
        ];
        $message = implode("\r\n", $headers) . "\r\n\r\n" . $html;
        $message = str_replace(["\r\n.", "\n."], ["\r\n..", "\n.."], $message);
        fwrite($socket, $message . "\r\n.\r\n");
        smtpRead($socket, 250);
        smtpCommand($socket, 'QUIT', 221);
    } finally {
        fclose($socket);
    }
}
?>
