<?php
declare(strict_types=1);

require_once __DIR__.'/catalogue.php';

final class Calculs
{
    // Build both lanes together. Match the skill tested at each step without
    // ever dealing a question twice, including to the other player.
    public static function decks(string $game, int $level, string $op, int $seats): array
    {
        $decks = array_fill(0, $seats, []);
        $seen = [];
        $ops = ['+', '−', '×', '÷'];
        for ($i = 0; $i < 10; $i++) {
            if ($i % 4 === 0) shuffle($ops);
            $symbol = $op === 'mix' ? $ops[$i % 4] : $op;
            for ($seat = 0; $seat < $seats; $seat++) {
                do {
                    $q = match ($game) {
                        Ateliers::SPRINT => self::sprint($level, $symbol),
                        Ateliers::PORT => self::port($level, $i),
                        Ateliers::TARGET => self::target($level),
                        Ateliers::SHOP => self::shop($level, $i),
                    };
                } while (isset($seen[$q['text']]));
                $seen[$q['text']] = true;
                $decks[$seat][] = $q;
            }
        }
        return $decks;
    }

    private static function sprint(int $l, string $op): array
    {
        $a = random_int([2, 15, 115][$l], [19, 98, 985][$l]);
        $b = random_int([2, 12, 55][$l], [12, 95, 890][$l]);
        if ($op === '×' || $op === '÷') {
            $a = random_int([2, 6, 14][$l], [10, 20, 59][$l]);
            $b = random_int([2, 3, 7][$l], [10, 12, 25][$l]);
        }
        if ($op === '÷') {
            $a *= $b;
            $answer = intdiv($a, $b);
            $base = $answer > 10 ? intdiv($answer-1,10)*10 : intdiv($answer,2);
            $hint = "Cherche combien de fois $b tient dans $a. Déjà, $b × $base = ".($b*$base).".";
            $why = "$a ÷ $b = $answer. Vérifie en sens inverse, $answer × $b = $a.";
        } elseif ($op === '×') {
            $answer = $a*$b;
            $base = $a > 10 ? intdiv($a-1,10)*10 : intdiv($a,2);
            $rest = $a-$base;
            $hint = "Découpe $a en $base + $rest et multiplie chaque morceau par $b.";
            $why = "$base × $b + $rest × $b = ".($base*$b)." + ".($rest*$b)." = $answer.";
        } else {
            if ($op === '−' && $b > $a) [$a, $b] = [$b, $a];
            $chunk = $b >= 10 && $b%10 ? intdiv($b,10)*10 : intdiv($b,2);
            $units = $b-$chunk;
            $mid = $op === '+' ? $a+$chunk : $a-$chunk;
            $answer = $op === '+' ? $a+$b : $a-$b;
            $hint = "Commence par $a $op $chunk, puis calcule encore $op $units.";
            $why = "$a $op $chunk = $mid, puis $mid $op $units = $answer.";
        }
        $text = "$a $op $b";
        $answer = (string)$answer;
        return compact('text','answer','hint','why');
    }

    private static function port(int $l, int $i): array
    {
        $boats = random_int([2,3,7][$l], [8,10,19][$l]);
        $each = random_int([2,3,13][$l], [10,18,59][$l]);
        $rest = $l === 0 || $i%4 === 0 ? 0 : random_int(1,$boats-1);
        $boxes = $boats*$each+$rest;
        $text = "$boxes colis · $boats bateaux";
        $withRest = $l > 0;
        $answer = (string)$each.($withRest ? "/$rest" : '');
        $hint = "Cherche le plus grand multiple de $boats qui ne dépasse pas $boxes. ".($withRest
            ? "Le reste doit être plus petit que $boats." : "Chaque bateau reçoit autant de colis.");
        $why = "$boats × $each = ".($boats*$each).". Il reste $boxes − ".($boats*$each)." = $rest à quai.";
        return compact('text','boats','boxes','withRest','answer','hint','why');
    }

    public static function money(int $cents): string
    {
        return number_format($cents/100, $cents%100 ? 2 : 0, ',', ' ')." fr.";
    }

    private static function shop(int $l, int $i): array
    {
        $paid = [1000,2000,5000,10000][random_int($l,min(3,$l+2))];
        $rate = $l !== 2 ? 0 : [10,25,50,20][$i%4];
        $unit = $l === 0 ? 100 : ($l === 1 ? 10 : [50,20,10,25][$i%4]);
        $price = random_int(intdiv($paid, $unit*4), intdiv($paid-1, $unit))*$unit;
        $discount = intdiv($price*$rate,100);
        $net = $price-$discount;
        $change = $paid-$net;
        $answer = (string)$change;
        $priceLabel = self::money($price);
        $paidLabel = self::money($paid);
        $text = "$priceLabel".($rate ? " − $rate %" : '')." · reçu $paidLabel";
        if ($rate) {
            $part = [10=>'un dixième',20=>'un cinquième',25=>'un quart',50=>'la moitié'][$rate];
            $hint = "La remise représente $part du prix. Retire-la du prix avant de calculer la monnaie.";
        } else {
            $hint = "Compte en remontant depuis $priceLabel jusqu’à $paidLabel. Vise d’abord le prochain franc ou la prochaine dizaine.";
        }
        $why = ($rate ? "$rate % de $priceLabel = ".self::money($discount)." de remise. " : '')
            ."$paidLabel − ".self::money($net)." = ".self::money($change)." à rendre.";
        return compact('text','price','rate','paid','answer','hint','why');
    }

    public static function apply(int $n, string $key): ?int
    {
        $v = (int)mb_substr($key,1);
        $result = match (mb_substr($key,0,1)) {
            '+' => $n+$v, '−' => $n-$v, '×' => $n*$v,
            '÷' => $n%$v === 0 ? intdiv($n,$v) : -1,
        };
        return $result >= 0 && $result <= 9999 ? $result : null;
    }

    private static function target(int $l): array
    {
        $steps = 2+$l;
        do {
            $start = random_int(3, [16,35,65][$l]);
            $n = $start;
            $keys = $trail = [];
            $numbers = [$n];
            for ($i=0; $i<$steps; $i++) {
                $options = [];
                $symbols = $l === 0 ? ['+','−'] : ['+','−','×','÷'];
                foreach ($symbols as $symbol) {
                    for ($k=2; $k<=($symbol==='×' ? 4 : 9+$l*2); $k++) {
                        $key = $symbol.$k;
                        $next = self::apply($n,$key);
                        if ($next > 0 && $next <= [40,120,400][$l] && !in_array($next,$numbers,true)
                            && !in_array($key,$keys,true)) $options[$symbol][] = $key;
                    }
                }
                if (!$options) break;
                $set = $options[array_rand($options)];
                $key = $set[array_rand($set)];
                $keys[] = $key;
                $next = self::apply($n,$key);
                $trail[] = "$n $key = $next";
                $n = $next;
                $numbers[] = $n;
            }
        } while (count($keys) !== $steps || ($l === 2 && !str_contains(implode($keys),'÷')));
        $goal = $n;
        $text = "$start → $goal en $steps coups";
        $hint = "Essaie de commencer par $keys[0]. Il te restera ".($steps===2 ? 'une touche.' : ($steps-1).' touches.');
        $why = implode(', puis ', $trail).'.';
        $answer = implode(' ', $keys);
        while (count($keys)<$steps+2) {
            $set = $l === 0 ? ['+','−'] : ['+','−','×','÷'];
            $key = $set[array_rand($set)].random_int(2,9);
            if (!in_array($key,$keys,true)) $keys[] = $key;
        }
        shuffle($keys);
        return compact('text','start','goal','steps','keys','answer','hint','why');
    }

    // The answer comes from the server's deck. The calculator can have several
    // valid paths, so evaluate each pressed key and enforce its single use.
    public static function check(array $q, string $input): array
    {
        if (isset($q['keys'])) {
            $n = $q['start'];
            $used = [];
            $path = [];
            foreach (explode(',', $input) as $id) {
                if (!preg_match('/^[0-5]$/D', $id) || !isset($q['keys'][$id]) || isset($used[$id])) {
                    throw new DomainException('invalid');
                }
                $used[$id] = true;
                $key = $q['keys'][$id];
                $path[] = $key;
                $n = self::apply($n,$key);
                if ($n === null) throw new DomainException('invalid');
            }
            if (count($used) !== $q['steps']) throw new DomainException('invalid');
            return [$n === $q['goal'], implode(' ', $path)." = $n"];
        }
        if (!preg_match('/^[0-9]{1,6}(\/[0-9]{1,4})?$/D',$input)) throw new DomainException('invalid');
        $input = implode('/', array_map('intval',explode('/',$input)));
        $display = isset($q['paid']) ? self::money((int)$input) : $input;
        if (!empty($q['withRest'])) $display=str_replace('/',' par bateau, reste ', $input);
        return [$input === $q['answer'], $display];
    }
}
