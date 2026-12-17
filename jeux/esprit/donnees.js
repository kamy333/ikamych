// Each fact is an authored question with a stable index in all three languages.
const countries=[
['France|France|França','Paris','Tour Eiffel|Eiffel Tower|Torre Eiffel','v#184697 #fff #ed3948'],
['Italie|Italy|Itália','Rome|Rome|Roma','Colisée|Colosseum|Coliseu','v#139559 #fff #e43245'],
['Allemagne|Germany|Alemanha','Berlin|Berlin|Berlim','Porte de Brandebourg|Brandenburg Gate|Portão de Brandemburgo','h#202129 #ec3031 #ffcf31'],
['Belgique|Belgium|Bélgica','Bruxelles|Brussels|Bruxelas','Atomium','v#191923 #ffda36 #f23b46'],
['Autriche|Austria|Áustria','Vienne|Vienna|Viena','Château de Schönbrunn|Schönbrunn Palace|Palácio de Schönbrunn','h#ea3744 #fff #ea3744'],
['Pays-Bas|Netherlands|Países Baixos','Amsterdam|Amsterdam|Amsterdã','Rijksmuseum','h#bc2139 #fff #1f4597'],
['Irlande|Ireland|Irlanda','Dublin','Falaises de Moher|Cliffs of Moher|Falésias de Moher','v#139559 #fff #ff8925'],
['Pologne|Poland|Polônia','Varsovie|Warsaw|Varsóvia','Château du Wawel|Wawel Royal Castle|Castelo de Wawel','h#fff #e71c50'],
['Hongrie|Hungary|Hungria','Budapest|Budapest|Budapeste','Bastion des pêcheurs|Fisherman’s Bastion|Bastião dos Pescadores','h#d5314c #fff #36764a'],
['Lituanie|Lithuania|Lituânia','Vilnius','Château de Trakai|Trakai Island Castle|Castelo de Trakai','h#ffcb29 #057657 #c62a36'],
['Estonie|Estonia|Estônia','Tallinn','Château de Toompea|Toompea Castle|Castelo de Toompea','h#208bee #161522 #fff'],
['Bulgarie|Bulgaria|Bulgária','Sofia|Sofia|Sófia','Monastère de Rila|Rila Monastery|Mosteiro de Rila','h#fff #048c6e #e33427'],
['Roumanie|Romania|Romênia','Bucarest|Bucharest|Bucareste','Château de Bran|Bran Castle|Castelo de Bran','v#153693 #ffcf32 #df202f'],
['Luxembourg|Luxembourg|Luxemburgo','Luxembourg|Luxembourg City|Luxemburgo','Château de Vianden|Vianden Castle|Castelo de Vianden','h#e92946 #fff #00a1de'],
['Ukraine|Ukraine|Ucrânia','Kyiv|Kyiv|Kyiv','Porte dorée de Kyiv|Golden Gate of Kyiv|Portão de Ouro de Kyiv','h#126dd1 #ffdc18'],
['Japon|Japan|Japão','Tokyo|Tokyo|Tóquio','Mont Fuji|Mount Fuji|Monte Fuji','j'],
['Suisse|Switzerland|Suíça','Berne|Bern|Berna','Château de Chillon|Chillon Castle|Castelo de Chillon','s'],
['Danemark|Denmark|Dinamarca','Copenhague|Copenhagen|Copenhague','La Petite Sirène|The Little Mermaid statue|Estátua da Pequena Sereia','c#cc173c #fff'],
['Suède|Sweden|Suécia','Stockholm|Stockholm|Estocolmo','Musée Vasa|Vasa Museum|Museu Vasa','c#006baa #ffcd00'],
['Finlande|Finland|Finlândia','Helsinki|Helsinki|Helsinque','Forteresse de Suomenlinna|Suomenlinna fortress|Fortaleza de Suomenlinna','c#fff #083781'],
['Nigeria|Nigeria|Nigéria','Abuja','Rocher de Zuma|Zuma Rock|Rocha de Zuma','v#00865a #fff #00865a'],
['Pérou|Peru|Peru','Lima','Machu Picchu','v#dd1941 #fff #dd1941'],
['Bangladesh|Bangladesh|Bangladesh','Dacca|Dhaka|Daca','Fort de Lalbagh|Lalbagh Fort|Forte de Lalbagh','b'],
['Colombie|Colombia|Colômbia','Bogota|Bogotá|Bogotá','Cathédrale de sel de Zipaquirá|Salt Cathedral of Zipaquirá|Catedral de Sal de Zipaquirá','h#ffcf00 #ffcf00 #193b91 #ed3349'],
['Gabon|Gabon|Gabão','Libreville','Parc national de la Lopé|Lopé National Park|Parque Nacional de Lopé','h#00845a #ffdc28 #2183c5']
];
// Word, clue, historical root and sense.
const glossary=[
['téléphone|telephone|telefone','Appareil qui transmet la voix à distance|Device that carries voices over a distance|Aparelho que transmite a voz à distância','têle + phônê','loin + voix|far + voice|longe + voz'],
['microscope|microscope|microscópio','Instrument pour observer de minuscules objets|Instrument for viewing tiny objects|Instrumento para observar objetos minúsculos','mikrós + skopeîn','petit + observer|small + observe|pequeno + observar'],
['géographie|geography|geografia','Étude des territoires et de leurs habitants|Study of places and the people living there|Estudo dos territórios e de seus habitantes','gê + graphein','terre + écrire|earth + write|terra + escrever'],
['bibliothèque|library|biblioteca','Lieu où emprunter des livres|Place where you borrow books|Lugar onde se emprestam livros','biblíon + thḗkē|liber|biblíon + thḗkē','livre + dépôt|book|livro + depósito'],
['biologie|biology|biologia','Science des êtres vivants|Science of living things|Ciência dos seres vivos','bíos + lógos','vie + étude|life + study|vida + estudo'],
['astronomie|astronomy|astronomia','Science des astres|Science of celestial objects|Ciência dos astros','ástron + nómos','astre + loi|star + law|astro + lei'],
['photographie|photography|fotografia','Technique pour fixer une image grâce à la lumière|Capturing an image using light|Técnica de registrar imagens com a luz','phôs + graphein','lumière + écrire|light + write|luz + escrever'],
['chronomètre|chronometer|cronômetro','Instrument qui mesure précisément le temps|Instrument that measures time precisely|Instrumento que mede o tempo com precisão','chrónos + métron','temps + mesure|time + measure|tempo + medida'],
['philosophie|philosophy|filosofia','Réflexion sur la connaissance et le sens de la vie|Study of knowledge and the meaning of life|Reflexão sobre o conhecimento e o sentido da vida','phílos + sophía','ami + sagesse|friend + wisdom|amigo + sabedoria'],
['démocratie|democracy|democracia','Régime dans lequel le peuple exerce le pouvoir|System in which people hold power|Regime em que o povo exerce o poder','dêmos + krátos','peuple + pouvoir|people + power|povo + poder'],
['télescope|telescope|telescópio','Instrument pour observer les objets lointains|Instrument for observing distant objects|Instrumento para observar objetos distantes','têle + skopeîn','loin + observer|far + observe|longe + observar'],
['thermomètre|thermometer|termômetro','Instrument qui mesure la température|Instrument that measures temperature|Instrumento que mede a temperatura','thermós + métron','chaud + mesure|hot + measure|quente + medida'],
['polygone|polygon|polígono','Figure plane fermée à côtés droits|Closed flat shape with straight sides|Figura plana fechada com lados retos','polýs + gōnía','nombreux + angle|many + angle|muitos + ângulo'],
['synonyme|synonym|sinônimo','Mot de sens très proche d’un autre|Word with nearly the same meaning as another|Palavra de sentido próximo ao de outra','sýn + ónoma','avec + nom|with + name|junto + nome'],
['zoologie|zoology|zoologia','Science qui étudie les animaux|Science that studies animals|Ciência que estuda os animais','zôion + lógos','animal + étude|animal + study|animal + estudo']
];
const words=[
['bateau|boat|barco','Il flotte sur l’eau|It floats on water|Flutua na água'],
['jardin|garden|jardim','On y fait pousser des fleurs|You grow flowers here|Nele cultivamos flores'],
['château|castle|castelo','Une demeure fortifiée|A fortified home|Uma residência fortificada'],
['nuage|cloud|nuvem','Il peut apporter la pluie|It may bring rain|Pode trazer chuva'],
['étoile|star|estrela','Le Soleil en est une|The Sun is one|O Sol é uma delas'],
['piano','Instrument à touches noires et blanches|Instrument with black and white keys|Instrumento com teclas pretas e brancas'],
['orange|orange|laranja','Un fruit et une couleur|A fruit and a colour|Uma fruta e uma cor'],
['papillon|butterfly|borboleta','Ancienne chenille|It used to be a caterpillar|Já foi uma lagarta'],
['miroir|mirror|espelho','Tu y vois ton reflet|You see your reflection in it|Mostra seu reflexo'],
['fenêtre|window|janela','Ouverture vitrée dans un mur|Glass opening in a wall|Abertura com vidro na parede'],
['océan|ocean|oceano','Immense étendue d’eau salée|Vast expanse of salt water|Grande extensão de água salgada'],
['soleil|sun|sol','Notre étoile|Our star|Nossa estrela'],
['livre|book|livro','Objet à pages|An object with pages|Objeto com páginas'],
['lapin|rabbit|coelho','Animal aux longues oreilles|Long-eared animal|Animal de orelhas compridas'],
['montagne|mountain|montanha','Un sommet à gravir|A peak to climb|Um pico para escalar'],
['bougie|candle|vela','Elle éclaire en fondant|It gives light as it melts|Ilumina enquanto derrete'],
['plume|feather|pena','Elle couvre un oiseau|It covers a bird|Cobre uma ave'],
['trésor|treasure|tesouro','Les pirates le cachent|Pirates hide it|Piratas o escondem'],
['avion|plane|avião','Il décolle d’une piste|It takes off from a runway|Decola de uma pista'],
['boussole|compass|bússola','Son aiguille indique le nord|Its needle points north|A agulha indica o norte']
];
const ladders=[
['CHAT CHAR CHER','PAIN MAIN MAIS MARS','LIRE DIRE DURE DUNE','PEND REND ROND POND','ROSE POSE POTE NOTE','TOUR FOUR COUR COUP','MOT POT PET MET','CAGE PAGE RAGE RAME','SAC LAC BAC BAL','LAME LIME LIRE DIRE','BOL SOL SEL TEL','LOUP COUP COUR FOUR','VENT VEND REND ROND'],
['COLD CORD CARD WARD WARM','CAT COT DOT DOG','BOOK COOK COOL POOL','HEAD HEAL TEAL TELL TALL TAIL','FISH FIST MIST MINT','HAND HARD HARE CARE','SAND SEND SEED FEED','PEN PAN CAN CAR','KING RING RANG RANK','TREE FREE FLEE FLEA','MOON MOOD FOOD FOOT','MIND MILD WILD WILL'],
['GATO RATO RALO','CASA CAMA LAMA LATA','BOLA BALA SALA MALA','FACA VACA VAGA PAGA','MAR MAL SAL SOL','CANO PANO PATO GATO','VIDA VILA FILA FINA','PESO PISO RISO RICO','RUA LUA LIA DIA','LUTA LATA LAPA MAPA','ROSA RODA ROTA NOTA']
];
