<?php
// Used by the main catalogue and the multiplayer invitation picker.
require_once __DIR__.'/ateliers/catalogue.php';
require_once __DIR__.'/lac/catalogue.php';

return [
    'calcul' => ['calculator', ['Calcul', 'Maths', 'Cálculo'], [
        'jardin-des-tables', Ateliers::SPRINT, Ateliers::PORT, Ateliers::TARGET, Ateliers::SHOP,
        'pluie-de-calculs', 'balance-magique', 'suite-mysterieuse', 'defi-du-jour']],
    'memoire' => ['eye', ['Mémoire', 'Memory', 'Memória'], [
        'memoire-photo', 'defi-du-jour', 'questions-de-kamy', 'tour-du-monde']],
    'lettres' => ['font', ['Lettres', 'Words', 'Letras'], [
        'ponte', Ateliers::WHEEL, 'mot-mystere', 'la-chute-des-lettres', 'mots-melanges', 'chaine-des-mots', 'mot-juste', 'defi-du-jour']],
    'logique' => ['puzzle-piece', ['Logique', 'Logic', 'Lógica'], [
        Lac::CANAL, Lac::ECHO, Lac::LIGHT, Ateliers::TARGET, 'defi-du-jour', 'suite-mysterieuse', 'cerveau-inverse', 'enquetes-de-kamy', 'balance-magique',
        'tubes-de-couleurs', 'reseau-electrique', 'les-ponts', 'magasinier', 'embouteillage', 'coffre-secret', 'aiguillages', 'solitaire']],
    'culture' => ['globe', ['Culture', 'Knowledge', 'Cultura'], [
        'ponte', 'questions-de-kamy', 'tour-du-monde', 'mot-juste', 'demain-a-deux']],
    'arcade' => ['gamepad', ['Arcade', 'Arcade', 'Arcade'], [
        Lac::PASS, Lac::ECHO, Lac::POOL, Lac::RACE, 'port-azur', 'riviera-rush', 'pacman', 'snake', 'rebond', 'aiguillages', 'la-chute-des-lettres', 'pluie-de-calculs', 'cerveau-inverse']],
    'strategie' => ['flag', ['Stratégie', 'Strategy', 'Estratégia'], [
        Lac::CANAL, Lac::POOL, Lac::LIGHT, 'conquete-des-iles', 'solitaire', 'demain-a-deux', 'aiguillages', 'magasinier', 'les-ponts']],
];
