<?php
declare(strict_types=1);

final class Lac
{
    public const POOL = 'billard-des-cantons';
    public const LIGHT = 'lac-aux-miroirs';
    public const RACE = 'regate-des-lanternes';
    public const ECHO = 'echos-du-leman';
    public const CANAL = 'canaux-des-alpes';
    public const PASS = 'chrono-des-cols';
    public const TITLES = [
        self::ECHO => ['Échos du Léman', 'Echoes of Lake Geneva', 'Ecos do Lago Léman'],
        self::CANAL => ['Les Canaux des Alpes', 'Alpine Canals', 'Canais dos Alpes'],
        self::PASS => ['Chrono des cols', 'Alpine Time Trial', 'Contra o relógio nos Alpes'],
        self::POOL => ['Billard des cantons', 'Canton Pool', 'Sinuca dos cantões'],
        self::LIGHT => ['Le Lac aux miroirs', 'Mirror Lake', 'Lago dos espelhos'],
        self::RACE => ['Régate des lanternes', 'Lantern Regatta', 'Regata das lanternas'],
    ];
    public const DESCRIPTIONS = [
        self::ECHO => [
            'Sonde les profondeurs du Léman et pilote ton sous-marin pour retrouver cinq balises, seul ou avec un équipier.',
            'Scan Lake Geneva and pilot a submarine to find five beacons, alone or with a crewmate.',
            'Explore o Lago Léman com o sonar e pilote o submarino para localizar cinco sinalizadores, a sós ou em dupla.',
        ],
        self::CANAL => [
            'Inverse le courant pour alimenter le moulin sans assécher les vergers. Douze défis en solo ou à deux.',
            'Reverse the flow to power the mill without drying out the orchards. Twelve puzzles for one or two.',
            'Inverta a corrente para abastecer o moinho sem secar os pomares. Doze desafios para um ou dois jogadores.',
        ],
        self::PASS => [
            'Négocie les épingles de trois cols alpins. Bats ton record, poursuis un fantôme ou défie un autre pilote.',
            'Take on the hairpins of three mountain passes. Beat your best time, chase a ghost or race a friend.',
            'Encare as curvas de três passos alpinos. Bata seu recorde, persiga um fantasma ou dispute uma corrida.',
        ],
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

    public static function stages(string $game, int $lang): array
    {
        return match ($game) {
            self::ECHO => [
                ['La baie de Chillon','Les ruines de Lavaux','La fosse du Léman'],
                ['Chillon Bay','Lavaux Ruins','The Deep Basin'],
                ['Baía de Chillon','Ruínas de Lavaux','Fossa do Léman'],
            ][$lang],
            self::CANAL => array_map(static fn($n) => ['Vallée ','Valley ','Vale '][$lang].$n, range(1,12)),
            self::PASS => [
                ['Col des Mélèzes','Col du Glacier','Col du Crépuscule'],
                ['Larch Pass','Glacier Pass','Twilight Pass'],
                ['Passo dos Lariços','Passo da Geleira','Passo do Crepúsculo'],
            ][$lang],
            self::POOL => [['Vaud','Genève','Valais'],['Vaud','Geneva','Valais'],['Vaud','Genebra','Valais']][$lang],
            self::LIGHT => array_map(static fn($n) => ['Lac ','Lake ','Lago '][$lang].$n, range(1,12)),
            self::RACE => ['90 s'],
        };
    }

    public static function boards(string $game, int $lang): array
    {
        $modes = [['Solo','Duo'],['Solo','Duo'],['Solo','Dupla']][$lang];
        $stages = self::stages($game, $lang);
        $result = [];
        foreach ($modes as $i => $name) {
            foreach ($stages as $j => $stage) {
                $result[($i ? 'duo-' : 'solo-').($j+1)] = $name.' · '.$stage;
            }
        }
        return $result;
    }
}
