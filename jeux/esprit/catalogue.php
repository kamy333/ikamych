<?php
// Shared by the public library, player pages and individual games.
function espritTitles(): array {
    static $titles;
    return $titles ??= [
      'defi-du-jour' => ['Défi cérébral du jour','Daily brain challenge','Desafio mental do dia','🌞','Five exercises a day. See your progress in memory, maths, words and logic.','Cinq exercices par jour. Suis tes progrès en mémoire, calcul, vocabulaire et logique.','Cinco exercícios diários. Acompanhe seu progresso em memória, cálculo, vocabulário e lógica.'],
      'memoire-photo' => ['Mémoire photographique','Photographic memory','Memória fotográfica','📷','Study the scene, then spot what disappeared or moved.','Observe la scène, puis retrouve ce qui a disparu ou changé de place.','Observe a cena e descubra o que sumiu ou mudou de lugar.'],
      'suite-mysterieuse' => ['La Suite mystérieuse','Mystery sequence','Sequência misteriosa','🔢','Find the rule and predict the next number.','Trouve la règle et complète la suite de nombres.','Descubra a regra e complete a sequência de números.'],
      'cerveau-inverse' => ['Le Cerveau inversé','Colour clash','Cores trocadas','🎨','Pick the ink colour and ignore the word.','Choisis la couleur de l’encre en ignorant le mot écrit.','Escolha a cor da tinta e ignore a palavra escrita.'],
      'enquetes-de-kamy' => ['Les Enquêtes de Kamy','Kamy’s casebook','Investigações de Kamy','🔎','Use statements and timelines to identify a suspect.','Croise témoignages et horaires pour identifier un suspect.','Compare depoimentos e horários para identificar um suspeito.'],
      'balance-magique' => ['La Balance magique','Magic scales','Balança mágica','⚖️','Compare two scales and work out the missing weight.','Compare les deux balances pour déduire le poids manquant.','Compare duas balanças para deduzir o peso que falta.'],
      'tubes-de-couleurs' => ['Les Tubes de couleurs','Colour tubes','Tubos coloridos','🧪','Pour the liquids until each tube contains just one colour.','Verse les liquides pour réunir chaque couleur dans un seul tube.','Transfira os líquidos para reunir cada cor em um tubo.'],
      'reseau-electrique' => ['Le Réseau électrique','Power grid','Rede elétrica','💡','Rotate the wires to light every house.','Tourne les câbles pour alimenter toutes les maisons.','Gire os cabos para iluminar todas as casas.'],
      'les-ponts' => ['Les Ponts','Bridges','Pontes','🌉','Connect all the islands without crossing any bridges.','Relie toutes les îles en respectant les nombres et sans croiser les ponts.','Ligue todas as ilhas respeitando os números e sem cruzar pontes.'],
      'magasinier' => ['Le Magasinier','Warehouse keeper','O Almoxarife','📦','Push the crates onto the targets without getting stuck.','Pousse les caisses sur les cibles sans te coincer.','Empurre as caixas até os alvos sem ficar preso.'],
      'conquete-des-iles' => ['La Conquête des îles','Island conquest','Conquista das ilhas','⛵','Manage your fleet and take more islands than the computer.','Gère ta flotte et conquiers plus d’îles que l’ordinateur.','Administre sua frota e conquiste mais ilhas que o computador.'],
      'mots-melanges' => ['Les Mots mélangés','Scrambled words','Letras embaralhadas','🔤','Put the letters back in order using a clue.','Remets les lettres dans l’ordre à l’aide d’un indice.','Use a pista e coloque as letras na ordem certa.'],
      'chaine-des-mots' => ['La Chaîne des mots','Word ladder','Corrente de palavras','🔗','Change one letter at a time to reach the target word.','Change une seule lettre à la fois pour atteindre le mot cible.','Troque uma letra por vez até chegar à palavra final.'],
      'tour-du-monde' => ['Le Tour du monde','Around the world','Volta ao mundo','🌍','Match flags, capitals and landmarks to countries.','Associe les drapeaux, les capitales et les monuments à leur pays.','Associe bandeiras, capitais e monumentos aos países.'],
      'mot-juste' => ['Le Mot juste','The right word','A palavra certa','📖','Find a word from its definition and learn its origin.','Trouve le mot grâce à sa définition et découvre son origine.','Identifique a palavra pela definição e conheça sua origem.'],
      'questions-de-kamy' => ['Les 100 questions de Kamy','Kamy’s 100 questions','As 100 perguntas de Kamy','❓','Test your knowledge. Questions you miss come back for review.','Teste tes connaissances. Les questions manquées reviennent pour la révision.','Teste seus conhecimentos. As perguntas que você errar voltam para revisão.']
    ];
}
function espritLanguage(): int {
    return match (ikamy_game_language()) {'en'=>1,'pt-BR'=>2,default=>0};
}
function espritNames(): array {
    return array_map(static fn($item)=>$item[espritLanguage()], espritTitles());
}
function espritDay(): string {
    return (new DateTimeImmutable('now',new DateTimeZone('Europe/Zurich')))->format('Y-m-d');
}
function espritBoard(string $game): string {
    return $game==='defi-du-jour' ? 'jour-'.espritDay() : 'classic';
}
