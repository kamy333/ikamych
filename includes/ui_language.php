<?php

const IKAMY_UI_LANGUAGES = ['fr', 'en'];
const IKAMY_UI_LANGUAGE_COOKIE = 'ikamy_ui_language';

function ikamy_ui_language(): string
{
    $language = $_COOKIE[IKAMY_UI_LANGUAGE_COOKIE] ?? '';

    return in_array($language, IKAMY_UI_LANGUAGES, true) ? $language : 'fr';
}

function ikamy_ui_language_url(string $language, ?string $path = null): string
{
    $path ??= explode('?', $_SERVER['REQUEST_URI'] ?? '/', 2)[0];
    $decoded = rawurldecode($path);
    if (!str_starts_with($decoded, '/') || str_starts_with($decoded, '//') || preg_match('~[\\\\\x00-\x20\x7f]~', $decoded)) {
        $path = '/public/index.php';
    }

    $params = $_GET;
    unset($params['ui_lang']);
    if ($language !== '') {
        $params['ui_lang'] = $language;
    }

    return $path . ($params ? '?' . http_build_query($params, '', '&', PHP_QUERY_RFC3986) : '');
}

function ikamy_apply_ui_language(): void
{
    $language = $_GET['ui_lang'] ?? '';
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET' || !in_array($language, IKAMY_UI_LANGUAGES, true) || headers_sent()) {
        return;
    }

    setcookie(IKAMY_UI_LANGUAGE_COOKIE, $language, [
        'expires' => time() + 365 * 86400,
        'path' => '/',
        'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    header('Cache-Control: private, no-store');
    header('Location: ' . ikamy_ui_language_url(''), true, 303);
    exit;
}

function ikamy_tr(string $english, string $french): string
{
    return ikamy_ui_language() === 'en' ? $english : $french;
}

function ikamy_t(string $text): string
{
    static $catalogues = [];
    $language = ikamy_ui_language();
    if (!$catalogues) {
        foreach (require __DIR__ . '/ui_language/catalogue.php' as [$english, $french]) {
            $catalogues['fr'][$english] ??= $french;
            $catalogues['en'][$french] ??= $english;
        }
    }

    return $catalogues[$language][$text] ?? $text;
}

function ikamy_te(string $text): string
{
    return htmlspecialchars(ikamy_t($text), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function ikamy_tj(string $text): string
{
    return json_encode(ikamy_t($text), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_INVALID_UTF8_SUBSTITUTE);
}

function ikamy_tribute_url(): string
{
    return '/Inspinia/papa/' . ikamy_tr('anglais_discours.php', 'francais_discours.php');
}

function ikamy_ui_date(DateTimeInterface $date, string $pattern = 'l d.m.Y'): string
{
    if (ikamy_ui_language() === 'fr' && str_starts_with($pattern, 'l ')) {
        return ikamy_t($date->format('l')) . ' ' . $date->format(substr($pattern, 2));
    }

    return $date->format($pattern);
}

ikamy_apply_ui_language();
