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
    public static function titleLabels(string $game): array
    {
        return [self::TITLES[$game], ...match ($game) {
            self::SPRINT => ['Maths Sprint','Corrida de cálculo'],
            self::PORT => ['Division Harbour','Porto das divisões'],
            self::TARGET => ['Exact Target','Alvo exato'],
            self::SHOP => ['Little Cashier','Caixinha de troco'],
            self::WHEEL => ['Firefly Wheel','Roda dos vaga-lumes'],
        }];
    }
    public static function titles(int $language): array
    {
        $titles = [];
        foreach (self::TITLES as $key => $_) $titles[$key] = self::titleLabels($key)[$language];
        return $titles;
    }
    public const DESCRIPTIONS = [
        self::SPRINT => [
            'Choisis tes opérations et tape dix résultats sur le pavé numérique. En duo, garde un œil sur la course de ton adversaire.',
            'Choose your operations and key in ten answers. Race a friend on different problems.',
            'Escolha as operações e digite dez respostas. Dispute uma corrida com contas diferentes.',
        ],
        self::PORT => [
            'Répartis les colis entre les bateaux. Combien par bateau et combien resteront à quai ?',
            'Load the boats equally. How many boxes must stay on the dock?',
            'Divida a carga entre os barcos. Quantas caixas sobram no cais?',
        ],
        self::TARGET => [
            'Pars d’un nombre et enchaîne les bonnes touches de la calculatrice pour atteindre la cible.',
            'Start with a number and combine calculator keys to reach the target.',
            'Combine as teclas da calculadora para chegar ao número alvo.',
        ],
        self::SHOP => [
            'Rends la monnaie avec des pièces et des billets. Au fil des niveaux, les centimes et les remises entrent en jeu.',
            'Give change with coins and notes. Try cents and discounts on higher levels.',
            'Dê o troco com moedas e notas. Experimente centavos e descontos nos níveis seguintes.',
        ],
        self::WHEEL => [
            'Fais tourner la roue, révèle les lettres et mets tes points à l’abri avant la nuit. Trois énigmes à résoudre à deux ou à trois.',
            'Spin, reveal letters and bank your points before night falls. Solve three puzzles with two or three players.',
            'Gire a roda, revele letras e salve seus pontos antes do anoitecer. Três enigmas para dois ou três jogadores.',
        ],
    ];
    public const LEVELS = ['Facile', 'Intermédiaire', 'Difficile'];
    public const OPS = ['mix' => 'Mélange', '+' => 'Additions', '−' => 'Soustractions', '×' => 'Multiplications', '÷' => 'Divisions'];

    public static function boards(string $game, int $language=0): array
    {
        $boards = [];
        if ($game === self::WHEEL) {
            foreach ([2, 3] as $n) $boards["roue-$n"] = ["$n joueurs · 3 manches","$n players · 3 rounds","$n jogadores · 3 rodadas"][$language];
        } else {
            foreach ([self::LEVELS,['Easy','Intermediate','Hard'],['Fácil','Intermediário','Difícil']][$language] as $level => $label) {
                foreach (['libre' => ['Entraînement','Practice','Treino'], 'chrono' => ['Chrono','Timed','Cronômetro'], 'duo' => ['Duo','Duo','Dupla']] as $key => $mode) {
                    $boards["$key-$level"] = $mode[$language]." · $label";
                }
            }
        }
        return $boards;
    }
}
