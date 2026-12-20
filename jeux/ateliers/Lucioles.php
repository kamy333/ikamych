<?php
declare(strict_types=1);

// A shared clue, a temporary pot for every player, and a choice between
// keeping the hand and protecting the pot. Only the current seat may act.
final class Lucioles
{
    public const SECTORS = [500, 'Relais', 250, 800, 'Nuit', 400, 2000, 300, 'Relais', 600, 150, 1000, 'Nuit', 350, 700, 200];
    public const SPIN_MS = 2300;
    private const TOPICS = [
        'Nature' => [
            ['AURORE BORÉALE','Un rideau de lumière danse dans le ciel du Nord.'],
            ['ÉTOILE FILANTE','On fait un vœu en la voyant.'],
            ['ARC-EN-CIEL','Il apparaît quand les gouttes décomposent la lumière.'],
            ['FLEUR DE CERISIER','Au Japon, on fête son arrivée au printemps.'],
            ['GRANDE MARÉE','Le niveau de la mer varie beaucoup ces jours-là.'],
            ['FORÊT TROPICALE','On y trouve des lianes et de fortes pluies.'],
            ['ÉCLIPSE DE SOLEIL','La Lune se place entre la Terre et notre étoile.'],
            ['PLUIE DE MÉTÉORES','Chaque été, les Perséides en offrent une.'],
            ['SOURCE THERMALE','Son eau arrive chaude des profondeurs.'],
            ['LA VOIE LACTÉE','Notre système solaire en fait partie.'],
        ],
        'En cuisine' => [
            ['TARTE AUX POMMES','On y range des quartiers de fruit sur une pâte.'],
            ['FONDUE AU FROMAGE','Un caquelon, des fourchettes et du pain.'],
            ['CHOCOLAT CHAUD','Une boisson au cacao pour le retour des pistes.'],
            ['SOUPE DE LÉGUMES','Un bol fumant qui vient du potager.'],
            ['PAIN PERDU','Le lait et les œufs donnent une deuxième vie aux tranches de la veille.'],
            ['MOUSSE AU CITRON','Un dessert léger et acidulé.'],
            ['CRÈME BRÛLÉE','On casse sa fine couche de caramel à la cuillère.'],
            ['POMMES DE TERRE','Elles poussent sous terre et se transforment en frites.'],
            ['BÂTON DE CANNELLE','Cette écorce roulée parfume les desserts.'],
            ['SALADE DE FRUITS','Un dessert de morceaux colorés, sans cuisson.'],
        ],
        'Expressions' => [
            ['DONNER SA LANGUE AU CHAT','Renoncer à chercher une réponse.'],
            ['AVOIR LE PIED MARIN','Se sentir à l’aise sur un bateau.'],
            ['TOMBER DANS LES POMMES','Perdre connaissance.'],
            ['PRENDRE LA MOUCHE','Se vexer très vite.'],
            ['VOIR LA VIE EN ROSE','Regarder le monde avec optimisme.'],
            ['COUP DE FOUDRE','Un amour qui commence en un instant.'],
            ['ÊTRE DANS LA LUNE','Rêvasser au lieu d’écouter.'],
            ['AVOIR LE BRAS LONG','Pouvoir faire jouer ses relations.'],
            ['POSER UN LAPIN','Manquer un rendez-vous sans prévenir.'],
            ['METTRE LA MAIN À LA PÂTE','Participer au travail collectif.'],
        ],
        'Animaux' => [
            ['CHEVAL DE MER','Un autre nom de l’hippocampe.'],
            ['OURS POLAIRE','Un géant blanc de la banquise.'],
            ['CHAUVE-SOURIS','Ce mammifère peut voler et se repérer grâce aux échos.'],
            ['ÉTOILE DE MER','Elle a souvent cinq bras sur le fond de l’océan.'],
            ['PAPILLON DE NUIT','Il est souvent attiré par les lampes.'],
            ['RENARD ROUX','Un canidé à la queue touffue.'],
            ['ABEILLE OUVRIÈRE','Elle récolte le nectar pour la ruche.'],
            ['PIE BAVARDE','Un oiseau noir et blanc au cri sonore.'],
            ['TORTUE MARINE','Elle revient sur une plage pour pondre ses œufs.'],
            ['CHIEN DE TRAÎNEAU','Il tire des charges dans la neige.'],
        ],
        'Voyage' => [
            ['TOUR DE PISE','Ce monument italien penche.'],
            ['JET D’EAU DE GENÈVE','Il s’élève dans la rade du Léman.'],
            ['GRANDE MURAILLE','Cette longue fortification serpente en Chine.'],
            ['ÎLE DÉSERTE','On s’y retrouve seul après un naufrage.'],
            ['PONT SUSPENDU','Des câbles tiennent son tablier.'],
            ['TRAIN DE NUIT','On peut y réserver une couchette.'],
            ['CARTE POSTALE','On y colle un timbre pour envoyer un souvenir de vacances.'],
            ['SAC À DOS','Ses deux bretelles sont utiles en randonnée.'],
            ['CHÂTEAU DE CHILLON','Une forteresse au bord du Léman, près de Montreux.'],
            ['PHARE EN MER','Sa lumière guide les navigateurs.'],
        ],
        'Loisirs' => [
            ['PISTE DE DANSE','On y bouge en rythme.'],
            ['JEU DE PISTE','Des indices successifs mènent à un trésor.'],
            ['FEU DE CAMP','On se réchauffe autour à la belle étoile.'],
            ['SALLE DE CINÉMA','On s’assoit devant un grand écran dans le noir.'],
            ['CHÂTEAU DE SABLE','La marée peut détruire ses remparts.'],
            ['VÉLO DE MONTAGNE','On l’utilise sur les sentiers escarpés.'],
            ['CERF-VOLANT','Une ficelle le retient dans le vent.'],
            ['JEU D’ÉCHECS','Deux rois se font face sur soixante-quatre cases.'],
            ['GUITARE ÉLECTRIQUE','Elle se branche sur un amplificateur.'],
            ['PATINS À GLACE','Deux lames pour glisser sur un lac gelé.'],
        ],
    ];

    public static function plain(string $s): string
    {
        return preg_replace('/[^A-Z]/','',strtr(mb_strtoupper($s),[
            'É'=>'E','È'=>'E','Ê'=>'E','Ë'=>'E','À'=>'A','Â'=>'A','Î'=>'I','Ï'=>'I',
            'Ç'=>'C','Ô'=>'O','Ù'=>'U','Û'=>'U','Ü'=>'U','Œ'=>'OE',
            'Á'=>'A','Ã'=>'A','Í'=>'I','Ó'=>'O','Õ'=>'O','Ú'=>'U',
        ]));
    }

    public static function start(array &$r): void
    {
        $r['puzzles'] = [];
        // All players must see the same letters, even on devices with different menus.
        $topics = match ($r['language']??'fr') {
            'en' => require __DIR__.'/puzzles-en.php',
            'pt-BR' => require __DIR__.'/puzzles-pt-BR.php',
            default => self::TOPICS,
        };
        foreach (array_rand($topics,3) as $topic) {
            $list = $topics[$topic];
            $r['puzzles'][] = [$topic, ...$list[array_rand($list)]];
        }
        shuffle($r['puzzles']);
        $r['round'] = $r['spin'] = 0;
        $r['sector'] = 0;
        $r['log'] = [];
        self::next($r);
    }

    private static function next(array &$r): void
    {
        $r['phase'] = 'play';
        $r['turn'] = $r['round'] % count($r['players']);
        $r['round']++;
        $r['pot'] = array_fill(0,count($r['players']),0);
        $r['guessed'] = '';
        $r['lit'] = false;
        $r['moves'] = $r['value'] = $r['until'] = 0;
        $r['event'] = 'Nouvelle énigme ! Tourne la roue ou propose la réponse.';
    }

    public static function view(array $r): array
    {
        [$topic,$phrase,$tip] = $r['puzzles'][$r['round']-1];
        $mask = preg_replace_callback('/\p{L}/u',fn($m)=>str_contains($r['guessed'],self::plain($m[0])) ? $m[0] : '_',$phrase);
        return compact('topic') + [
            'phrase'=>$r['phase']==='play' ? $mask : $phrase, 'tip'=>$r['lit'] ? $tip : '',
        ] + array_intersect_key($r,array_flip(['round','spin','sector','turn','pot','guessed','value','until','event','moves']));
    }

    public static function act(array &$r, int $seat, string $action, string $input, int $now): void
    {
        if ($r['phase']==='between' && $action==='next') {
            self::next($r);
            return;
        }
        if ($r['phase']!=='play' || $seat!==$r['turn'] || $now<$r['until']) throw new DomainException('turn');
        [$topic,$phrase,$tip] = $r['puzzles'][$r['round']-1];
        $letters = self::plain($phrase);
        $name = $r['players'][$seat]['name'];
        $pass = $solved = false;
        if ($action==='hint' && !$r['lit']) {
            $r['lit'] = true;
            $r['event'] = "$name allume une luciole. L’indice est partagé, le bonus passe à 500 points.";
            return;
        }
        if ($action==='spin' && !$r['value']) {
            $r['sector'] = random_int(0,count(self::SECTORS)-1);
            $r['spin']++;
            $r['until'] = $now+self::SPIN_MS;
            $value = self::SECTORS[$r['sector']];
            if (is_int($value)) {
                $r['value'] = $value;
                $r['event'] = "$name, choisis une lettre. Chaque apparition vaut $value points.";
                return;
            }
            $pass = true;
            if ($value==='Nuit') {
                $lost = $r['pot'][$seat];
                $r['pot'][$seat] = 0;
                $r['event'] = "Nuit ! $name perd $lost points en jeu. La réserve reste intacte.";
            } else $r['event'] = "Relais ! $name passe la main.";
        } elseif ($action==='bank' && !$r['value'] && $r['pot'][$seat]) {
            $amount = $r['pot'][$seat];
            $r['players'][$seat]['score'] += $amount;
            $r['pot'][$seat] = 0;
            $r['event'] = "$name met $amount points à l’abri et passe la main.";
            $pass = true;
        } elseif ($action==='letter' && $r['value'] && preg_match('/^[A-Z]$/D',$input) && !str_contains($r['guessed'],$input)) {
            $r['guessed'] .= $input;
            $n = substr_count($letters,$input);
            $gain = $n*$r['value'];
            $r['pot'][$seat] += $gain;
            $pass = !$n;
            $r['event'] = $n ? "$name trouve $n × $input et gagne $gain points." : "Pas de $input. $name passe la main.";
            $solved = strspn($letters,$r['guessed'])===strlen($letters);
        } elseif ($action==='solve' && self::plain($input)!=='') {
            $solved = self::plain($input)===$letters;
            $pass = !$solved;
            $r['event'] = "Ce n’est pas la réponse. $name passe la main.";
        } else throw new DomainException('invalid');
        $r['value'] = 0;
        if ($pass) $r['turn'] = ($seat+1)%count($r['players']);
        if (++$r['moves']<20 && !$solved) return;
        $bonus = $r['lit'] ? 500 : 1000;
        if ($solved) $r['players'][$seat]['score'] += $bonus;
        foreach ($r['pot'] as $i=>$amount) $r['players'][$i]['score'] += $amount;
        $r['pot'] = array_fill(0,count($r['players']),0);
        $r['event'] = $solved ? "$name résout l’énigme et gagne $bonus points de bonus !" : 'Vingt tours écoulés. Tous les points restants sont à l’abri.';
        $r['log'][] = ['text'=>$topic, 'answer'=>$phrase, 'why'=>$tip, 'result'=>$r['event']];
        $r['phase'] = $r['round']===3 ? 'end' : 'between';
    }
}
