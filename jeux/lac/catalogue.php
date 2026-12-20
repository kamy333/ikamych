<?php
declare(strict_types=1);

final class Lac
{
    public const POOL = 'billard-des-cantons';
    public const LIGHT = 'lac-aux-miroirs';
    public const RACE = 'regate-des-lanternes';
    public const TITLES = [
        self::POOL => ['Billard des cantons', 'Canton Pool', 'Sinuca dos cantões'],
        self::LIGHT => ['Le Lac aux miroirs', 'Mirror Lake', 'Lago dos espelhos'],
        self::RACE => ['Régate des lanternes', 'Lantern Regatta', 'Regata das lanternas'],
    ];
    public const DESCRIPTIONS = [
        self::POOL => [
            'Vise entre les rives de trois cantons suisses. Empoche les couleurs puis la noire, en solo ou en duel.',
            'Bank shots off the borders of three Swiss cantons. Sink the colours and finish with the black ball, solo or head-to-head.',
            'Use as bordas de três cantões suíços para acertar as caçapas. Encaçape as coloridas e depois a preta, a sós ou em duelo.',
        ],
        self::LIGHT => [
            'Tourne les miroirs du soleil et de la lune pour éclairer les chalets. Douze énigmes en solo ou en coopération.',
            'Turn the sun and moon mirrors to light up the cabins. Solve twelve puzzles on your own or as a team.',
            'Gire os espelhos do sol e da lua para iluminar os chalés. Resolva doze desafios a sós ou em dupla.',
        ],
        self::RACE => [
            'Pilote ton bateau sur le lac de nuit. Récolte le plus de lanternes en 90 secondes, en solo ou à deux.',
            'Steer across the lake at night. Collect as many lanterns as you can in 90 seconds, solo or with a friend.',
            'Pilote seu barco no lago à noite. Recolha o máximo de lanternas em 90 segundos, a sós ou em dupla.',
        ],
    ];

    public static function titles(int $lang): array
    {
        return array_map(static fn(array $names) => $names[$lang], self::TITLES);
    }

    public static function boards(string $game, int $lang): array
    {
        $modes = [['Solo','Duo'],['Solo','Duo'],['Solo','Dupla']][$lang];
        $stages = match ($game) {
            self::POOL => [['Vaud','Genève','Valais'],['Vaud','Geneva','Valais'],['Vaud','Genebra','Valais']][$lang],
            self::LIGHT => array_map(static fn($n) => ['Lac ','Lake ','Lago '][$lang].$n, range(1,12)),
            self::RACE => ['90 s'],
        };
        $result = [];
        foreach ($modes as $i => $name) {
            foreach ($stages as $j => $stage) {
                $result[($i ? 'duo-' : 'solo-').($j+1)] = $name.' · '.$stage;
            }
        }
        return $result;
    }
}
