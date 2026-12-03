<?php
require_once dirname(__DIR__) . '/includes/GameLanguage.php';

header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: private, no-store');
$selected = $_GET['lang'] ?? null;
if ($selected !== null) {
    if (!in_array($selected, IKAMY_GAME_LANGUAGES, true)) {
        http_response_code(422);
        exit;
    }
    setcookie(IKAMY_GAME_LANGUAGE_COOKIE, $selected, [
        'expires' => time() + 365 * 86400,
        'path' => '/jeux/',
        'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}
echo json_encode(['language' => $selected ?? ikamy_game_language()]);
