<?php
/* Formularz kontaktowy strony Metafora Architekci – wysyła wiadomość na adres pracowni.
   6.12.2026 (W-03 z audytu Z-261203-27): bez wyświetlania błędów, tylko pola tekstowe, limit rozmiaru, sprawdzenie Origin, limit 5 wiadomości na godzinę z jednego IP. */
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
$fail = function ($code, $err) { http_response_code($code); echo json_encode(['ok' => false, 'err' => $err]); exit; };
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { header('Allow: POST'); $fail(405, 'metoda'); }
if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 20000) { $fail(413, 'rozmiar'); }
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && !preg_match('~^https://(new\.)?metaforaarchitekci\.pl$~', $origin)) { $fail(403, 'origin'); }
$f = function ($k) { $v = $_POST[$k] ?? ''; return is_string($v) ? $v : null; };
foreach (['www', 'name', 'tel', 'place', 'email', 'msg'] as $k) { if ($f($k) === null) { $fail(400, 'dane'); } }
if (trim($f('www')) !== '') { echo '{"ok":true}'; exit; } /* pułapka na boty */
/* limit: 5 wiadomości na godzinę z jednego adresu IP */
$ip = $_SERVER['REMOTE_ADDR'] ?? 'x';
$rl = sys_get_temp_dir() . '/mf_kontakt_' . md5($ip . 'metafora');
$now = time(); $hits = [];
if (is_file($rl)) { $hits = array_filter(array_map('intval', explode(',', (string)@file_get_contents($rl))), function ($t) use ($now) { return $t > $now - 3600; }); }
if (count($hits) >= 5) { $fail(429, 'limit'); }
$clean = function ($v, $max) { $v = trim(strip_tags((string)$v)); $v = str_replace(["\r", "\n"], ' ', $v); return mb_substr($v, 0, $max); };
$name  = $clean($f('name'), 120);
$tel   = $clean($f('tel'), 40);
$place = $clean($f('place'), 80);
$mail  = filter_var(trim($f('email')), FILTER_VALIDATE_EMAIL);
$msg   = mb_substr(trim(strip_tags($f('msg'))), 0, 5000);
if (!$name || !$mail || mb_strlen($msg) < 3) { $fail(400, 'dane'); }
$hits[] = $now; @file_put_contents($rl, implode(',', $hits), LOCK_EX);
$to = 'biuro@metaforaarchitekci.pl';
$subject = '=?UTF-8?B?' . base64_encode('Strona www – zapytanie (' . ($place ?: 'kontakt') . ')') . '?=';
$body = "Miejsce: $place\nImię i nazwisko: $name\nE-mail: $mail\nTelefon: $tel\n\n$msg\n";
$headers = "From: Strona Metafora <no-reply@metaforaarchitekci.pl>\r\nReply-To: $mail\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\n";
$ok = @mail($to, $subject, $body, $headers, '-fno-reply@metaforaarchitekci.pl');
echo json_encode(['ok' => (bool)$ok]);
