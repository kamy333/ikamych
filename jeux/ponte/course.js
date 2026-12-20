/* Content pack. Each pair is written in Brazilian Portuguese, then French.
   Each hint is in the learner's own language. IDs are shared by audio, review and bookmarks. */
(function (root) {
  'use strict'
  const courses = [
    {
      title: ['Premiers pas', 'Primeiros passos'],
      lessons: [
        [1, 'Saluer et dire au revoir', 'Cumprimentar e se despedir',
          'Apprends à dire bonjour et au revoir en portugais.', 'Aprenda a cumprimentar e a se despedir em francês.',
          'Dans « olá », appuie sur le dernier a. Pour « tchau », dis « tch » puis « aou » en un seul mouvement.',
          'Em « bonjour », o grupo ou soa como o u de « tudo ». Em « salut », arredonde os lábios como para u e diga i. O t final é mudo.',
          ['Olá !|Bonjour !','Oi !|Salut !','Boa noite !|Bonsoir !','Tchau !|Au revoir !','Até amanhã !|À demain !'],
          'Olá convient à toute heure. Oi est plus familier. Le matin, on dit aussi bom dia. Boa noite sert aussi à souhaiter une bonne nuit.',
          'Use bonjour durante o dia e bonsoir ao chegar à noite. Salut é informal e também serve para se despedir. Antes de dormir, diga bonne nuit.'],
        [2, 'Faire connaissance', 'Conhecer alguém',
          'Demande le prénom de quelqu’un et donne le tien.', 'Pergunte o nome de alguém e diga o seu.',
          'Dans « chama », ch sonne comme dans « chat ». Dans « nome », le e final se rapproche souvent d’un i.',
          'Em « appelle », o e final não forma outra sílaba. Em « vous », o s final é mudo quando a palavra vem sozinha.',
          ['Como você se chama ?|Comment tu t’appelles ?','Eu me chamo Ana.|Je m’appelle Ana.','E você ?|Et toi ?','Meu nome é Lucas.|Mon prénom est Lucas.','Muito prazer !|Enchanté !'],
          'Você s’adresse à ton interlocuteur. Le verbe prend la même forme qu’avec ele ou ela. Remplace Ana par ton prénom à l’oral.',
          'Tu é informal. Me e te perdem o e antes da vogal de appelle. Uma mulher escreve « enchantée », com o mesmo som.'],
        [3, 'Les mots polis', 'Palavras de cortesia',
          'Remercie, demande poliment et excuse-toi.', 'Agradeça, faça um pedido e peça desculpas.',
          'Dans « obrigado », l’accent tombe sur ga. Le o final sonne souvent comme le ou de « tout ».',
          'Em « merci », o c antes de i tem som de s. Em « pardon », deixe o som de on sair pelo nariz, sem acrescentar um i.',
          ['Por favor.|S’il vous plaît.','Obrigado !|Merci !','Muito obrigada !|Merci beaucoup !','De nada.|De rien.','Desculpe.|Pardon.'],
          'En général, un homme dit obrigado et une femme dit obrigada. C’est la personne qui remercie qui détermine la terminaison.',
          'Merci vale para qualquer pessoa. Com um amigo, troque « s’il vous plaît » por « s’il te plaît ».'],
        [14, 'Prendre des nouvelles', 'Perguntar como vai',
          'Demande comment ça va et réponds à ton tour.', 'Pergunte como a pessoa está e responda também.',
          'Dans « bem », la fin est nasale. Laisse passer l’air par le nez sans fermer les lèvres sur un m.',
          'Em « ça », a cedilha dá ao c o som de s. « Bien » termina com uma vogal nasal. Não pronuncie o n à parte.',
          ['Tudo bem ?|Ça va ?','Estou bem.|Je vais bien.','Muito bem !|Très bien !','Mais ou menos.|Comme ci, comme ça.','Até logo !|À bientôt !'],
          'Tudo bem ? est une question très courante. Avec une intonation descendante, Tudo bem. peut aussi servir de réponse.',
          'O verbo aller aparece em « je vais bien » e « ça va ». Uma pergunta curta pode ter as mesmas palavras da resposta.'],
        [4, 'Parler de ses origines', 'Falar da sua origem',
          'Dis d’où tu viens et où tu habites.', 'Diga de onde você é e onde mora.',
          'Dans « Brasil », le s entre deux voyelles vibre comme un z. Au Brésil, le l final ressemble souvent à un ou très bref.',
          'O s final de « Paris » é mudo. Em « France », o an é nasal e o c soa como s.',
          ['De onde você é ?|Tu viens d’où ?','Eu sou do Brasil.|Je viens du Brésil.','Sou da França.|Je viens de France.','Onde você mora ?|Où habites-tu ?','Moro em Paris.|J’habite à Paris.'],
          'De + o donne do et de + a donne da. Avec un nom de ville comme Paris, on dit em Paris.',
          'Use de antes de France e du antes de Brésil. Para a cidade onde mora, use à. O h de habite é mudo.']
      ],
      scene: ['Une première rencontre', 'O primeiro encontro',
        'Tu fais la connaissance de Lucas dans un café.', 'Você conhece Lucas em um café.',
        ['Oi, tudo bem ?|Salut, ça va ?', 'Estou bem, e você ?|Je vais bien, et toi ?', 'Muito bem ! Como você se chama ?|Très bien ! Comment tu t’appelles ?', 'Eu me chamo Ana.|Je m’appelle Ana.', 'Muito prazer, Ana ! De onde você é ?|Enchanté, Ana ! Tu viens d’où ?', 'Sou da França.|Je viens de France.']]
    },
    {
      title: ['Au café et au marché', 'No café e no mercado'],
      lessons: [
        [11, 'Compter jusqu’à cinq', 'Contar até cinco',
          'Compte tes premiers objets à voix haute.', 'Conte os primeiros objetos em voz alta.',
          'Dans « dois », glisse du o au i. Le s final peut ressembler à un s ou à un ch selon la région.',
          'Em « deux », faça um som de ê com os lábios arredondados. O x fica mudo. Em « cinq » isolado, ouve-se o som de k.',
          ['um|un','dois|deux','três|trois','quatro|quatre','cinco|cinq'],
          'Avec un nom féminin, um et dois deviennent uma et duas. Par exemple, duas casas signifie deux maisons.',
          'Use un para o masculino e une para o feminino. Deux não muda. O número trois leva um s, mesmo sozinho.'],
        [14, 'De six à dix', 'De seis a dez',
          'Reconnais les quantités jusqu’à dix.', 'Reconheça quantidades até dez.',
          'Dans de nombreuses régions, le te final de « sete » sonne comme « tchi » et le ve de « nove » comme « vi ».',
          'Ditos sozinhos, « six » e « dix » terminam com som de s. Em « sept », pronuncie o t, mas pule o p.',
          ['seis|six','sete|sept','oito|huit','nove|neuf','dez|dix'],
          'Pour compter des objets, place le nombre avant le nom. Dez reais signifie dix réaux brésiliens.',
          'Antes de uma consoante, o x de six e dix costuma ficar mudo. Antes de uma vogal, o x ganha som de z, como em « dix euros ».'],
        [8, 'Commander à boire', 'Pedir uma bebida',
          'Demande un café, de l’eau ou un jus.', 'Peça um café, água ou suco.',
          'Le é de « café » est ouvert, proche du è de « père ». Dans « leite », lie le e et le i.',
          'O é de « café » é fechado. Em « eau », as três letras formam um único som de ô.',
          ['Um café, por favor.|Un café, s’il vous plaît.','Quero água.|Je veux de l’eau.','Um suco de laranja.|Un jus d’orange.','Com leite.|Avec du lait.','Sem açúcar.|Sans sucre.'],
          'Pour demander avec douceur, remplace quero par eu gostaria de. Com et sem permettent de préciser ta boisson.',
          'Du, de la e de l’ indicam uma quantidade indefinida. Diga « je voudrais » para fazer um pedido mais delicado.'],
        [5, 'Choisir à manger', 'Escolher o que comer',
          'Compose un petit-déjeuner avec quelques aliments.', 'Monte um café da manhã com alguns alimentos.',
          'Le ão de « pão » est nasal. Pars d’un a nasal puis arrondis les lèvres vers un ou très bref.',
          'O grupo ain de « pain » forma uma vogal nasal. Em « fromage », o g antes de e soa como o j de « já ».',
          ['o pão|le pain','o queijo|le fromage','a manteiga|le beurre','uma maçã|une pomme','duas bananas|deux bananes'],
          'Apprends chaque aliment avec son article. Le genre peut changer d’une langue à l’autre, comme dans a manteiga et le beurre.',
          'Le acompanha o masculino e la o feminino. O s do plural geralmente aparece na escrita e não na fala.'],
        [3, 'Payer l’addition', 'Pagar a conta',
          'Demande le prix et choisis comment payer.', 'Pergunte o preço e escolha como pagar.',
          'Dans « cartão », le son nasal final porte l’accent. Dans « custa », fais entendre le s avant le t.',
          'Em « combien », a primeira e a última sílaba são nasais. O t de « fait » é mudo em « ça fait ».',
          ['Quanto custa ?|Combien ça coûte ?','É caro.|C’est cher.','A conta, por favor.|L’addition, s’il vous plaît.','Posso pagar com cartão ?|Je peux payer par carte ?','Em dinheiro.|En espèces.'],
          'Posso suivi d’un verbe sert à demander la permission. Pour un prix au féminin, caro devient cara, comme dans a maçã é cara.',
          'Depois de je peux, use o infinitivo. A palavra carte termina com um e mudo, mas o t se pronuncia.']
      ],
      scene: ['Au comptoir', 'No balcão', 'Le serveur prend ta commande. Réponds à ses questions.', 'O atendente anota o pedido. Responda às perguntas.',
        ['Bom dia ! O que você quer ?|Bonjour ! Qu’est-ce que vous voulez ?', 'Um café, por favor.|Un café, s’il vous plaît.', 'Com leite ?|Avec du lait ?', 'Sim, sem açúcar.|Oui, sans sucre.', 'Mais alguma coisa ?|Autre chose ?', 'Não, a conta, por favor.|Non, l’addition, s’il vous plaît.']]
    },
    {
      title: ['Ma vie au quotidien', 'Minha rotina'],
      lessons: [
        [9, 'Présenter sa famille', 'Apresentar a família',
          'Parle des personnes qui t’entourent.', 'Fale das pessoas da sua família.',
          'Dans « minha », nh se prononce comme le gn de « montagne ». Dans « mãe », le ã est nasal.',
          'Em « famille » e « fille », o grupo ill soa como um i curto deslizando. O e final fica mudo.',
          ['minha mãe|ma mère','meu pai|mon père','minha irmã|ma sœur','meu irmão|mon frère','minha filha|ma fille'],
          'Meu ou minha s’accorde avec la personne ou la chose dont tu parles. Pour plusieurs frères, dis meus irmãos.',
          'Mon e ma concordam com o nome que vem depois. Antes de vogal, diga mon amie mesmo no feminino.'],
        [12, 'Décrire la maison', 'Descrever a casa',
          'Nomme les principales pièces de la maison.', 'Dê nome aos cômodos principais da casa.',
          'Le s de « casa » sonne comme z. Dans « cozinha » et « banheiro », repère le son nh.',
          'Em « chambre », ch soa como em « chuva ». Na palavra « cuisine », o s entre vogais tem som de z.',
          ['a casa|la maison','a sala|le salon','a cozinha|la cuisine','o quarto|la chambre','o banheiro|la salle de bains'],
          'Pour dire dans la maison, combine em et a en na. De même, em + o donne no, comme dans no quarto.',
          'Para indicar o lugar, use dans le ou dans la. Em « salle de bains », só se ouve um l e o s final é mudo.'],
        [14, 'Suivre sa journée', 'Falar do dia a dia',
          'Raconte tes gestes du matin au soir.', 'Conte o que você faz de manhã até a noite.',
          'Le h de « trabalho » fait partie du groupe lh. Approche la langue du palais comme pour lier l et i.',
          'Em « travaille », o final tem um som parecido com ai de « pai ». Em « dors », r se pronuncia, mas s fica mudo.',
          ['Eu acordo.|Je me réveille.','Tomo café da manhã.|Je prends le petit-déjeuner.','Eu trabalho.|Je travaille.','Eu estudo.|J’étudie.','Eu durmo.|Je dors.'],
          'La terminaison en o indique souvent la première personne. Eu peut disparaître. Café da manhã désigne tout le petit-déjeuner.',
          'Em francês o pronome costuma ser necessário. Je perde o e antes de vogal e vira j’, como em j’étudie.'],
        [13, 'Donner l’heure', 'Dizer as horas',
          'Demande l’heure et fixe un rendez-vous.', 'Pergunte as horas e marque um horário.',
          'Le h de « horas » est muet. Dans « meia », lie le i à la voyelle qui suit.',
          'Ligue o x de « deux » a « heures » com som de z. Em « heure », o h não se pronuncia.',
          ['Que horas são ?|Quelle heure est-il ?','É uma hora.|Il est une heure.','São duas horas.|Il est deux heures.','É meio-dia.|Il est midi.','Às três e meia.|À trois heures et demie.'],
          'Emploie é au singulier et são au pluriel. Pour un rendez-vous à une heure, dis à uma hora.',
          'Il est continua no singular. Escreva heure com s a partir de duas horas. Em « trois heures et demie », demie concorda com heure.'],
        [15, 'Organiser la semaine', 'Organizar a semana',
          'Situe un événement dans le temps.', 'Diga quando algo acontece.',
          'Dans « hoje », le h est muet et le j se prononce comme dans « jour ». L’accent de « sábado » est sur sá.',
          'O h de « aujourd’hui » não tem som. Em « lundi », faça o un nasal sem acrescentar outra sílaba.',
          ['hoje|aujourd’hui','amanhã|demain','na segunda-feira|lundi','no sábado|samedi','no domingo|dimanche'],
          'Dans la conversation, na segunda peut suffire pour lundi. Les jours de la semaine s’écrivent en minuscules.',
          'Para um dia específico, diga « lundi ». Para o hábito de toda segunda-feira, diga « le lundi ».']
      ],
      scene: ['Un rendez-vous', 'Um encontro', 'Choisis un jour et une heure pour le café.', 'Combine um dia e um horário para o café.',
        ['Você trabalha hoje ?|Tu travailles aujourd’hui ?', 'Sim, eu trabalho.|Oui, je travaille.', 'E amanhã ?|Et demain ?', 'Amanhã eu estudo.|Demain, j’étudie.', 'Então, sábado ?|Alors, samedi ?', 'Sim, às três e meia.|Oui, à trois heures et demie.']]
    },
    {
      title: ['En ville', 'Na cidade'],
      lessons: [
        [9, 'Trouver un lieu', 'Encontrar um lugar',
          'Demande ton chemin dans un quartier inconnu.', 'Peça informações em um bairro novo.',
          'Dans « rua », le r initial s’entend comme un souffle dans beaucoup de régions du Brésil. Dans « praça », ç se lit s.',
          'Em « rue », diga i com os lábios de u. Em « gare », o g tem som de g de gato. O e final é mudo.',
          ['Onde fica a estação ?|Où est la gare ?','a rua|la rue','a praça|la place','o mercado|le marché','a farmácia|la pharmacie'],
          'Onde fica… ? permet de demander où se trouve un lieu. Au pluriel, emploie onde ficam… ?',
          'Où com acento indica lugar. Ou sem acento indica uma escolha. O ph de pharmacie tem som de f.'],
        [4, 'Suivre un itinéraire', 'Seguir um caminho',
          'Reconnais les indications d’un passant.', 'Entenda indicações de quem conhece o bairro.',
          'Dans « direita », le premier d suivi de i sonne souvent comme dj. Le a de « à » reste un a.',
          'Em « droite », oi soa como uá. Em « gauche », au soa como ô e ch como em chuva.',
          ['à direita|à droite','à esquerda|à gauche','siga em frente|allez tout droit','aqui perto|tout près d’ici','longe daqui|loin d’ici'],
          'L’accent grave sur à marque ici la rencontre de deux a. Écris bien à esquerda et à direita.',
          'Em « tout droit », não pronuncie o t final de droit. Já em « à droite », escuta-se o t.'],
        [13, 'Prendre les transports', 'Usar o transporte',
          'Achète un billet et repère ton arrêt.', 'Compre uma passagem e encontre seu ponto.',
          'Dans « ônibus », prononce le premier ô plus fort. Dans « metrô », c’est le ô final qui porte l’accent.',
          'O s final de « bus » se pronuncia. Em « train », o grupo ain forma um único som nasal.',
          ['o ônibus|le bus','o trem|le train','o metrô|le métro','Uma passagem, por favor.|Un billet, s’il vous plaît.','Qual é a próxima parada ?|Quel est le prochain arrêt ?'],
          'Pour indiquer le moyen de transport, emploie de sans article, comme dans de ônibus ou de metrô.',
          'Use en antes do meio de transporte, como en bus ou en train. Para caminhar, diga à pied.'],
        [7, 'À l’hôtel', 'No hotel',
          'Présente ta réservation et demande la clé.', 'Apresente a reserva e peça a chave.',
          'Le h de « hotel » est muet. Le l final ressemble souvent à un ou. Dans « chave », ch se lit comme en français.',
          'Em « hôtel », o h é mudo. O acento de « clé » indica um ê fechado. Em « nuit », pronuncie uma única sílaba.',
          ['Tenho uma reserva.|J’ai une réservation.','Por duas noites.|Pour deux nuits.','A chave, por favor.|La clé, s’il vous plaît.','Onde fica o elevador ?|Où est l’ascenseur ?','O café da manhã está incluído ?|Le petit-déjeuner est inclus ?'],
          'Tenho vient de ter, avoir. Pour une durée prévue, emploie por suivi du nombre de nuits.',
          'J’ai vem do verbo avoir. Use l’ antes de uma vogal ou de um h mudo, como em l’hôtel.'],
        [2, 'Demander de l’aide', 'Pedir ajuda',
          'Fais répéter une phrase et demande de l’aide.', 'Peça ajuda e peça para repetir uma frase.',
          'Dans « ajuda », le j vibre comme en français. Dans « devagar », le dernier r varie selon les régions.',
          'Em « pouvez-vous », o z de pouvez e o s de vous ficam mudos. O grupo ou tem som de u.',
          ['Pode me ajudar ?|Vous pouvez m’aider ?','Não entendi.|Je n’ai pas compris.','Pode repetir ?|Vous pouvez répéter ?','Mais devagar, por favor.|Plus lentement, s’il vous plaît.','Falo um pouco de português.|Je parle un peu portugais.'],
          'Não se place avant le verbe. Pour demander à quelqu’un de faire quelque chose, fais suivre pode de l’infinitif.',
          'Em « je n’ai pas compris », n’ e pas cercam o auxiliar ai. Troque portugais por français para falar do seu francês.']
      ],
      scene: ['À la gare', 'Na estação', 'Tu cherches le métro. Écoute les indications.', 'Você procura o metrô. Ouça as indicações.',
        ['Posso ajudar ?|Je peux vous aider ?', 'Onde fica o metrô ?|Où est le métro ?', 'Siga em frente.|Allez tout droit.', 'Pode repetir ?|Vous pouvez répéter ?', 'Em frente e depois à direita.|Tout droit et ensuite à droite.', 'Muito obrigado !|Merci beaucoup !']]
    },
    {
      title: ['Envies et loisirs', 'Gostos e lazer'],
      lessons: [
        [16, 'Dire ce qu’on aime', 'Dizer do que gosta',
          'Parle de musique, de sport et de tes préférences.', 'Fale de música, esporte e preferências.',
          'Dans « música », le s se prononce z. L’accent se trouve sur la première syllabe, mú.',
          'Em « j’aime », ai soa como é aberto. « Musique » começa com o u francês, os lábios arredondados e a língua na posição de i.',
          ['Gosto de música.|J’aime la musique.','Adoro dançar.|J’adore danser.','Você gosta de futebol ?|Tu aimes le football ?','Não gosto disso.|Je n’aime pas ça.','Prefiro ler.|Je préfère lire.'],
          'Gostar est suivi de de. Adorar et preferir se construisent directement avec le nom ou le verbe.',
          'Aimer não precisa de preposição antes do objeto. Para gostos em geral, use o artigo, como em « j’aime la musique ».'],
        [14, 'Parler du temps', 'Falar do tempo',
          'Décris le ciel avant une sortie.', 'Descreva o tempo antes de sair.',
          'Dans « chuva », ch sonne comme dans « chat ». Le dernier o de « frio » est souvent proche d’un ou.',
          'Em « chaud », au tem som de ô e o d é mudo. O d também é mudo em « froid », onde oi se lê uá.',
          ['Como está o tempo ?|Quel temps fait-il ?','Está fazendo calor.|Il fait chaud.','Está frio.|Il fait froid.','Está chovendo.|Il pleut.','Está fazendo sol.|Il y a du soleil.'],
          'Estar + un verbe en -ndo décrit une action en cours. Está chovendo indique que la pluie tombe en ce moment.',
          'O francês usa il mesmo sem uma pessoa como sujeito. Em « il y a », ligue as palavras ao falar.'],
        [7, 'Proposer une sortie', 'Fazer um convite',
          'Invite un ami à la plage ou au cinéma.', 'Convide alguém para a praia ou o cinema.',
          'Dans « vamos », appuie sur va. Dans « praia », prononce le groupe ai d’un seul élan.',
          'Em « on », o n indica nasalização. Em « va à », deixe as duas vogais se encontrar sem acrescentar consoante.',
          ['Vamos à praia ?|On va à la plage ?','Quer ir ao cinema ?|Tu veux aller au cinéma ?','Que boa ideia !|Quelle bonne idée !','Hoje não posso.|Aujourd’hui, je ne peux pas.','Que tal amanhã ?|Et si on y allait demain ?'],
          'Vamos + infinitif propose une activité. Avec un lieu, a et o se contractent en ao, a et a en à.',
          'Na conversa, on pode significar nós. O verbo fica no singular. À e le se juntam e formam au.'],
        [3, 'Dire ce que l’on ressent', 'Expressar o que sente',
          'Dis si tu as faim, soif ou sommeil.', 'Fale de fome, sede, sono e emoções.',
          'Dans « sede » au sens de soif, le premier e est fermé. Dans « feliz », le z final peut ressembler à un s.',
          'Para « faim », use o som nasal de pain. Em « soif », pronuncie o f. Em « heureux », o h e o x ficam mudos.',
          ['Estou com fome.|J’ai faim.','Estou com sede.|J’ai soif.','Estou com sono.|J’ai sommeil.','Estou feliz.|Je suis heureux.','Estou cansada.|Je suis fatiguée.'],
          'Pour ces sensations, utilise estar com. Feliz convient aux deux genres. Un homme dira cansado et une femme cansada.',
          'Use avoir para faim, soif e sommeil. Use être com os adjetivos. Uma mulher diz heureuse e um homem escreve fatigué.'],
        [5, 'Choisir une couleur', 'Escolher uma cor',
          'Décris un vêtement et choisis sa taille.', 'Descreva uma roupa e escolha o tamanho.',
          'Dans « vermelho », le lh est un l mouillé. Dans « azul », le z vibre comme dans « zéro ».',
          'Em « rouge », ou soa como u. Em « blanche », an é nasal. Em « vert », o t final é mudo.',
          ['uma camisa branca|une chemise blanche','um vestido vermelho|une robe rouge','uma saia azul|une jupe bleue','um casaco verde|un manteau vert','um tamanho maior|une taille au-dessus'],
          'Les couleurs suivent généralement le nom. Branco devient branca au féminin. Azul et verde gardent la même forme.',
          'As cores geralmente vêm depois do nome. Bleu vira bleue no feminino. Rouge não muda.']
      ],
      scene: ['Une sortie entre amis', 'Um passeio com amigos', 'Organise une sortie malgré la pluie.', 'Organize um passeio apesar da chuva.',
        ['Vamos à praia ?|On va à la plage ?', 'Hoje está chovendo.|Aujourd’hui, il pleut.', 'Quer ir ao cinema ?|Tu veux aller au cinéma ?', 'Que boa ideia !|Quelle bonne idée !', 'Às duas horas ?|À deux heures ?', 'Prefiro às três.|Je préfère à trois heures.']]
    },
    {
      title: ['Voyager et échanger', 'Viajar e conversar'],
      lessons: [
        [4, 'Préparer le départ', 'Preparar a viagem',
          'Vérifie tes affaires et ton vol.', 'Confira suas coisas e seu voo.',
          'Dans « viagem », le g devant e se prononce comme un j. La fin em est nasale.',
          'Em « passeport », o t é mudo. Em « bagages », ouve-se o primeiro g de gato e o segundo de gelo.',
          ['meu passaporte|mon passeport','minha mala|ma valise','a bagagem|les bagages','Meu voo está atrasado.|Mon vol est en retard.','Onde fica o portão ?|Où est la porte d’embarquement ?'],
          'Voo s’écrit avec deux o et sans accent. Dans un aéroport, le mot portão désigne la porte d’embarquement.',
          'Bagages costuma ir ao plural. Em porte d’embarquement, a preposição de perde o e antes de uma vogal.'],
        [2, 'Garder le contact', 'Manter contato',
          'Échange tes coordonnées et annonce un message.', 'Troque informações de contato e avise que vai escrever.',
          'Le f de « telefone » s’entend nettement. Dans « mensagem », le g suivi d’un e se prononce j.',
          'Em « numéro », o u é arredondado e o é é fechado. « Message » tem som de s entre vogais porque há dois s.',
          ['Qual é o seu número ?|Quel est ton numéro ?','Meu telefone está aqui.|Mon téléphone est ici.','Vou mandar uma mensagem.|Je vais envoyer un message.','Você tem internet ?|Tu as Internet ?','Até mais tarde !|À tout à l’heure !'],
          'Vou suivi d’un infinitif annonce une action à venir. Seu ou sua s’accorde avec l’objet possédé.',
          'Use aller no presente com um infinitivo para falar de planos. Ton é masculino e ta é feminino.'],
        [15, 'Raconter hier', 'Contar como foi ontem',
          'Raconte une promenade au passé.', 'Conte um passeio no passado.',
          'Dans « ontem », la première et la dernière syllabe sont nasales. Dans « foi », le o et le i restent dans la même syllabe.',
          'O som final de « marché » é o mesmo de marcher. Em « hier », o h é mudo e o r final se ouve.',
          ['ontem|hier','Fui à praia.|Je suis allé à la plage.','Caminhei muito.|J’ai beaucoup marché.','Tirei fotos.|J’ai pris des photos.','Foi ótimo !|C’était super !'],
          'Fui et foi peuvent venir de ir ou de ser. Le contexte permet de savoir si tu parles d’un déplacement ou d’un état.',
          'No passado composto, aller usa être. Uma mulher escreve « je suis allée ». Marcher e prendre usam avoir.'],
        [13, 'Parler de demain', 'Falar de amanhã',
          'Annonce tes projets de voyage.', 'Conte seus planos de viagem.',
          'Dans « viajar », le j vibre comme dans « jeu ». Essaie de lier vou et l’infinitif suivant sans longue pause.',
          'Em « vais », ai é aberto e o s fica mudo. Em « partir », faça soar o r final, ao contrário de visiter.',
          ['Vou viajar.|Je vais voyager.','Vamos sair cedo.|On va partir tôt.','Quero visitar o museu.|Je veux visiter le musée.','Vou comprar um presente.|Je vais acheter un cadeau.','Volto amanhã.|Je rentre demain.'],
          'Vou, vai et vamos indiquent qui fait l’action. Avec amanhã, le présent peut aussi annoncer le futur.',
          'Je vais e on va recebem o verbo no infinitivo. Com demain, o presente também pode indicar um plano já decidido.'],
        [5, 'Faire ses adieux', 'Despedir-se',
          'Remercie tes hôtes et garde le contact.', 'Agradeça a acolhida e mantenha contato.',
          'Dans « saudade », lie le a et le u de sau. Le dernier de se prononce souvent « dji » au Brésil.',
          'Em « bientôt », ien é nasal e o t final não se ouve. Em « voyage », o y faz a ligação entre dois sons.',
          ['Obrigado por tudo.|Merci pour tout.','Foi um prazer.|C’était un plaisir.','Vou sentir saudade.|Ça va me manquer.','Boa viagem !|Bon voyage !','Até a próxima !|À la prochaine !'],
          'Saudade exprime le manque de quelqu’un ou de quelque chose. Pour préciser qui va te manquer, ajoute de você.',
          'Em francês, a coisa que faz falta é o sujeito de manquer. « Tu vas me manquer » quer dizer que vou sentir sua falta.']
      ],
      scene: ['La dernière soirée', 'A última noite', 'Raconte ta journée avant de repartir.', 'Conte seu dia antes de voltar para casa.',
        ['O que você fez ontem ?|Qu’est-ce que tu as fait hier ?', 'Fui à praia e tirei fotos.|Je suis allé à la plage et j’ai pris des photos.', 'Quando você volta ?|Tu rentres quand ?', 'Volto amanhã.|Je rentre demain.', 'Boa viagem !|Bon voyage !', 'Obrigado por tudo !|Merci pour tout !']]
    }
  ]
  const daily = [
    [7,'praia|plage','Vamos à praia ?|On va à la plage ?'],
    [14,'sol|soleil','Hoje está fazendo sol.|Aujourd’hui, il y a du soleil.'],
    [8,'café|café','O café está quente.|Le café est chaud.'],
    [5,'flor|fleur','Que flor bonita !|Quelle jolie fleur !'],
    [16,'música|musique','Adoro essa música.|J’adore cette musique.'],
    [3,'amor|amour','Com muito amor.|Avec beaucoup d’amour.'],
    [9,'casa|maison','Estou em casa.|Je suis à la maison.'],
    [15,'mar|mer','O mar está calmo.|La mer est calme.'],
    [4,'viagem|voyage','Boa viagem !|Bon voyage !'],
    [13,'bonde|tramway','Vamos de bonde.|On prend le tramway.'],
    [12,'livro|livre','Estou lendo um livro.|Je lis un livre.'],
    [2,'conversa|conversation','Gostei da nossa conversa.|J’ai aimé notre conversation.'],
    [7,'ilha|île','A ilha é pequena.|L’île est petite.'],
    [1,'mão|main','Levante a mão.|Levez la main.'],
    [14,'manhã|matin','Até amanhã de manhã !|À demain matin !'],
    [8,'xícara|tasse','Uma xícara de chá.|Une tasse de thé.'],
    [5,'jardim|jardin','As crianças estão no jardim.|Les enfants sont dans le jardin.'],
    [16,'canção|chanson','Essa canção é linda.|Cette chanson est belle.'],
    [9,'árvore|arbre','Há uma árvore aqui.|Il y a un arbre ici.'],
    [15,'barco|bateau','O barco é vermelho.|Le bateau est rouge.'],
    [3,'coração|cœur','Meu coração bate rápido.|Mon cœur bat vite.'],
    [12,'lápis|crayon','Onde está o lápis ?|Où est le crayon ?'],
    [11,'voz|voix','Que voz bonita !|Quelle belle voix !'],
    [6,'vitória|victoire','É a nossa primeira vitória.|C’est notre première victoire.'],
    [10,'som|son','O som está muito alto.|Le son est trop fort.'],
    [7,'areia|sable','Estou andando na areia.|Je marche sur le sable.'],
    [14,'céu|ciel','O céu está azul.|Le ciel est bleu.'],
    [9,'janela|fenêtre','Abra a janela, por favor.|Ouvrez la fenêtre, s’il vous plaît.'],
    [4,'mundo|monde','Quero conhecer o mundo.|Je veux découvrir le monde.'],
    [5,'alegria|joie','Que alegria ver você !|Quelle joie de te voir !']
  ]
  // The repetition prompt features a sound described in that direction's tip.
  const oral = {
    pt:[0,0,1,1,1,null,1,1,0,0,3,null,0,0,2,1,0,null,1,0,0,2,0,null,0,3,0,1,1,null,2,1,0,0,2,null],
    fr:[1,1,1,0,4,null,1,0,1,0,0,null,4,3,2,2,0,null,1,0,1,1,2,null,0,1,0,0,1,null,0,0,2,0,3,null]
  }
  const all = {}, lessons = []
  const pair = (raw, id, lesson, art) => {
    const [pt,fr] = raw.split('|')
    all[id] = {id,lesson,art,pt:pt.replace(/ ([?!])/g,'$1'),fr}
    return id
  }
  courses.forEach(({lessons:rows,scene},unit)=>{
    const add = (art, title, goal, tips, notes, lines, dialog) => {
      const id = lessons.length
      lessons.push({id,unit,art,title,goal,tips,notes,dialog,oral:{pt:oral.pt[id]??0,fr:oral.fr[id]??0},ids:lines.map((line,i)=>pair(line,'l'+id+'-'+i,id,art))})
    }
    rows.forEach(([art,fr,pt,g,p,t,s,lines,n,m])=>add(art,[fr,pt],[g,p],[t,s],[n,m],lines,false))
    add(6,scene.slice(0,2),scene.slice(2,4),[],[],scene[4],true)
  })
  const words=daily.map(([art,w,ex],i)=>({art,id:pair(w,'d'+i,-1,art),example:pair(ex,'x'+i,-1,art)}))
  // The contrasts are specific to the target language. Both sides remain searchable.
  const sounds={
    pt:[
      ['avó|grand-mère','avô|grand-père','Le ó est ouvert, comme dans « bol ». Le ô est fermé, comme dans « beau ».'],
      ['caro|cher','carro|voiture','Entre deux voyelles, le r simple est un petit battement de langue. Le double r évoque souvent un souffle.'],
      ['mão|main','mãe|mère','Les deux mots commencent par le même a nasal. Termine ão en arrondissant les lèvres, et ãe en les étirant vers i.'],
      ['casa|maison','caça|chasse','Entre deux voyelles, s vibre comme un z. La cédille indique le son s.'],
      ['faca|couteau','vaca|vache','Pose les dents du haut sur la lèvre du bas. Pour le v, fais vibrer la gorge.'],
      ['vinho|vin','venho|je viens','Garde le même nh que le gn de « montagne ». Seule la première voyelle change.'],
      ['pão|pain','pau|bâton','Écoute la résonance nasale dans pão. Dans pau, l’air sort seulement par la bouche.'],
      ['tia|tante','dia|jour','Dans de nombreuses régions du Brésil, ti et di sonnent comme « tchi » et « dji ».']
    ],
    fr:[
      ['a rua|la rue','a roda|la roue','Em rue, arredonde os lábios como para u e mantenha a língua na posição de i. Em roue, ou soa como o u de rua.'],
      ['o veneno|le poison','o peixe|le poisson','Entre vogais, o s de poison tem som de z. O ss de poisson tem som de s.'],
      ['o pão|le pain','a ponte|le pont','As duas vogais são nasais. Estique os lábios para ain e arredonde para on. O t final é mudo.'],
      ['vento|vent','vinho|vin','Abra mais a boca para o som nasal de vent. Estique um pouco os lábios em vin.'],
      ['o arroz|le riz','a cama|le lit','Para o r de riz, o som vem do fundo da boca. Para o l de lit, encoste a língua atrás dos dentes de cima.'],
      ['em cima|dessus','embaixo|dessous','Escute a vogal no fim da palavra. Em dessus, diga i com os lábios arredondados. Em dessous, ou soa como u.'],
      ['repolho|chou','bochecha|joue','O ch de chou soa como em chuva. Para o j de joue, faça a garganta vibrar.'],
      ['sal|sel','céu|ciel','Em ciel, ouça o i curto antes da vogal aberta. Nos dois casos, encoste a língua atrás dos dentes para terminar o l.']
    ]
  }
  for(const lang of Object.keys(sounds)){
    sounds[lang]=sounds[lang].map(([a,b,tip],i)=>({
      tip,ids:[a,b].map((text,j)=>pair(text,'s'+lang+i+j,-2,10))
    }))
  }
  const basics=[
    'Bom dia !|Bonjour !','Boa tarde !|Bon après-midi !','Boa noite !|Bonne nuit !','Sim.|Oui.','Não.|Non.',
    'Sim, por favor.|Oui, s’il vous plaît.','Não, obrigado.|Non, merci.','Com licença.|Excusez-moi.',
    'Não sei.|Je ne sais pas.','Não entendo.|Je ne comprends pas.','Como se escreve ?|Comment ça s’écrit ?',
    'O que significa ?|Qu’est-ce que ça veut dire ?','Só um momento.|Un instant.','Tudo certo.|Tout va bien.',
    'Estou aprendendo.|J’apprends.','Você fala francês ?|Vous parlez français ?','Você fala português ?|Vous parlez portugais ?',
    'Preciso de ajuda.|J’ai besoin d’aide.','Cadê o banheiro ?|Où sont les toilettes ?','Até já !|À tout de suite !'
  ].map((text,i)=>pair(text,'b'+i,-3,2))
  root.PonteCourse = {
    languages: {pt:{locale:'pt-BR',image:'rio',keys:'ã õ á à â é ê í ó ô ú ç'},fr:{locale:'fr-FR',image:'paris',keys:'é è ê ë à â î ï ô œ ù û ç ’ -'}},
    units:courses.map(c=>c.title), lessons, words, all, sounds, basics
  }
})(globalThis)
