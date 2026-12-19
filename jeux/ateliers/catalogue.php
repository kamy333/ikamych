<?php
declare(strict_types=1);

// The same identifiers drive the library, the room API and the club rankings.
final class Ateliers
{
    public const SPRINT = 'sprint-calcul';
    public const PORT = 'port-des-divisions';
    public const TARGET = 'cible-exacte';
    public const SHOP = 'petite-caisse';
    public const WHEEL = 'roue-des-lucioles';

    public const TITLES = [
        self::SPRINT => 'Sprint calcul',
        self::PORT => 'Le Port des divisions',
        self::TARGET => 'Cible exacte',
        self::SHOP => 'La Petite Caisse',
        self::WHEEL => 'La Roue des lucioles',
    ];
    public const DESCRIPTIONS = [
        self::SPRINT => [
            'Choisis tes opérations et tape dix résultats sur le pavé numérique. En duo, garde un œil sur la course de ton adversaire.',
            'Choose your operations and key in ten answers. Race a friend on different problems. In French.',
            'Escolha as operações e digite dez respostas. Dispute uma corrida com contas diferentes. Em francês.',
        ],
        self::PORT => [
            'Répartis les colis entre les bateaux. Combien par bateau et combien resteront à quai ?',
            'Load the boats equally. How many boxes must stay on the dock? In French.',
            'Divida a carga entre os barcos. Quantas caixas sobram no cais? Em francês.',
        ],
        self::TARGET => [
            'Pars d’un nombre et enchaîne les bonnes touches de la calculatrice pour atteindre la cible.',
            'Start with a number and combine calculator keys to reach the target. In French.',
            'Combine as teclas da calculadora para chegar ao número alvo. Em francês.',
        ],
        self::SHOP => [
            'Rends la monnaie avec des pièces et des billets. Au fil des niveaux, les centimes et les remises entrent en jeu.',
            'Give change with coins and notes. Try cents and discounts on higher levels. In French.',
            'Dê o troco com moedas e notas. Experimente centavos e descontos nos níveis seguintes. Em francês.',
        ],
        self::WHEEL => [
            'Fais tourner la roue, révèle les lettres et mets tes points à l’abri avant la nuit. Trois énigmes à résoudre à deux ou à trois.',
            'Spin, reveal letters and bank your points before night falls. Solve three French puzzles with two or three players.',
            'Gire a roda, revele letras e salve seus pontos antes do anoitecer. Três enigmas em francês para dois ou três jogadores.',
        ],
    ];
    public const LEVELS = ['Facile', 'Intermédiaire', 'Difficile'];
    public const OPS = ['mix' => 'Mélange', '+' => 'Additions', '−' => 'Soustractions', '×' => 'Multiplications', '÷' => 'Divisions'];

    public static function boards(string $game): array
    {
        $boards = [];
        if ($game === self::WHEEL) {
            foreach ([2, 3] as $n) $boards["roue-$n"] = "$n joueurs · 3 manches";
        } else {
            foreach (self::LEVELS as $level => $label) {
                foreach (['libre' => 'Entraînement', 'chrono' => 'Chrono', 'duo' => 'Duo'] as $key => $mode) {
                    $boards["$key-$level"] = "$mode · $label";
                }
            }
        }
        return $boards;
    }
}
