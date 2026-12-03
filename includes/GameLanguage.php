<?php
require_once __DIR__ . '/ui_language.php';

const IKAMY_GAME_LANGUAGES = ['fr', 'en', 'pt-BR'];
const IKAMY_GAME_LANGUAGE_COOKIE = 'ikamy_game_language';

function ikamy_game_language(): string
{
    $language = $_COOKIE[IKAMY_GAME_LANGUAGE_COOKIE] ?? null;
    return in_array($language, IKAMY_GAME_LANGUAGES, true) ? $language : ikamy_ui_language();
}

function ikamy_game_tr(string $english, string $french): string
{
    $language = ikamy_game_language();
    if ($language === 'pt-BR') {
        static $dictionary;
        $dictionary ??= json_decode(file_get_contents(dirname(__DIR__) . '/jeux/pt-br.json'), true, 8, JSON_THROW_ON_ERROR);
        return $dictionary[$english] ?? $dictionary[$french] ?? $english;
    }
    return $language === 'en' ? $english : $french;
}
