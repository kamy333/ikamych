import {T} from './tools.js'
function expedition(kind,assist){
  if(kind===3)return {
    goal:T('Retrouve cinq balises. Sonde une station. La flèche indique la direction et le cercle la distance de la balise. Envoie le sous-marin au bon endroit. Chaque plongée manquée coûte 40 points et une aide en coûte 60.',
      'Find five beacons. Scan a station. The arrow shows the bearing and the circle shows the distance. Send your sub to the right spot. A missed dive costs 40 points and a hint costs 60.',
      'Encontre cinco sinalizadores. Sonde uma estação. A seta indica a direção e o círculo, a distância. Envie o submarino ao local correto. Cada erro custa 40 pontos e uma dica custa 60.'),
    duo:T('Le premier joueur sonde, le second pilote. Échangez les rôles à chaque balise retrouvée. Vous partagez le score, sans chronomètre.',
      'One player scans, the other pilots. Switch roles after each discovery. Share a score with no time limit.',
      'Um jogador usa o sonar e o outro pilota. Troquem de função a cada descoberta. A pontuação é conjunta e não há limite de tempo.'),
    commands:assist?T('Survole une station pour sonder puis une autre pour plonger. Pour revenir sur la même station, sors du cercle puis reviens.',
      'Hover over a station to scan, then over the destination to dive. Leave a circle before selecting it again.',
      'Passe o mouse sobre a estação para sondar e depois sobre o destino para mergulhar. Saia do círculo antes de selecioná-lo de novo.'):
      T('Clique ou touche les stations numérotées. Au clavier, déplace la sélection avec les flèches et valide avec Espace.',
      'Click or tap a numbered station. Use the arrows and Space to select it.',
      'Clique ou toque nas estações numeradas. Use as setas e a barra de espaço para selecionar.')
  }
  if(kind===4)return {
    goal:T('Inverse le dernier canal pour alimenter le moulin. Chaque verger affiche la quantité reçue et son minimum. Une ou deux gouttes sur une vanne indiquent le débit. Un mouvement qui prive un verger est bloqué.',
      'Reverse the final canal to power the mill. Each orchard shows its supply and minimum. One or two drops on a gate indicate the flow. A move that drains an orchard is blocked.',
      'Inverta o último canal para alimentar o moinho. Cada pomar mostra o volume recebido e o mínimo. Uma ou duas gotas indicam a vazão. Uma mudança que prejudica um pomar é bloqueada.'),
    duo:T('Sur un écran, jouez chacun votre tour sur le même réseau. En ligne, résolvez la même vallée sur deux plateaux. Le moins de coups gagne. Une aide compte pour trois coups.',
      'On one screen, take turns on one network. Online, solve the same valley on separate boards. Fewest moves wins. A hint counts as three moves.',
      'Na mesma tela, alternem as jogadas em uma rede. On-line, resolvam o mesmo vale em tabuleiros separados. Vence quem usar menos jogadas. Uma dica vale três jogadas.'),
    commands:assist?T('Survole la flèche pour inverser le courant. Sors du bouton pour répéter.',
      'Hover over an arrow to reverse the flow. Move away before repeating.',
      'Pare o mouse sobre a seta para inverter o fluxo. Afaste o mouse para repetir.'):
      T('Clique ou touche une vanne. Les flèches la sélectionnent et Espace inverse le courant. H donne un indice et Z annule.',
      'Click or tap a gate. Select with arrows and reverse with Space. H gives a hint, Z undoes a move.',
      'Clique ou toque em uma comporta. Selecione com as setas e inverta com Espaço. H dá uma dica e Z desfaz.')
  }
  return {
    goal:T('Atteins le sommet au plus vite. La voiture accélère seule. Freine avant les virages et évite les accotements. L’aide au freinage limite la vitesse en courbe. Le meilleur temps de chaque col gagne.',
      'Reach the summit as fast as possible. The car accelerates automatically. Brake before bends and avoid the shoulders. Brake assist limits speed in turns. Fastest time wins.',
      'Chegue ao topo o mais rápido possível. O carro acelera sozinho. Freie antes das curvas e evite o acostamento. A assistência limita a velocidade nas curvas. Vence o menor tempo.'),
    duo:T('Sur un écran, le second pilote poursuit le fantôme du premier. En ligne, partez ensemble sans collisions. En solo, retrouve le fantôme de ton meilleur temps sur ce navigateur.',
      'On one screen, chase the first driver’s ghost. Online, start together without collisions. In solo, chase your best run on this browser.',
      'Na mesma tela, o segundo piloto persegue o fantasma do primeiro. On-line, larguem juntos sem colisões. No solo, desafie seu melhor tempo neste navegador.'),
    commands:assist?T('Déplace la souris à gauche ou à droite du centre pour tourner. Descends pour freiner et remonte pour accélérer. Le pointeur peut rester sur la route pendant toute la course.',
      'Move left or right of centre to steer. Move down to brake and up to accelerate. Keep the pointer on the road throughout the race.',
      'Mova o mouse para os lados a partir do centro. Desça para frear e suba para acelerar. Deixe o ponteiro na pista durante a corrida.'):
      T('Pilote avec les flèches ou ZQSD / WASD. Freine avec ↓ ou Espace. À la souris ou au toucher, glisse sur la piste et descends pour freiner.',
      'Steer with arrows or WASD. Brake with ↓ or Space. With a mouse or finger, drag on the road and move down to brake.',
      'Use as setas ou WASD. Freie com ↓ ou Espaço. Arraste na pista com o mouse ou dedo e desça para frear.')
  }
}
export const texts=()=>({
  solo:T('Solo','Solo','Solo'),duo:T('Duo','Duo','Dupla'),local:T('Même écran','One screen','Uma tela'),net:T('En ligne','Online','On-line'),
  start:T('Jouer','Play','Jogar'),home:T('Menu du jeu','Game menu','Menu do jogo'),next:T('Lac suivant','Next lake','Próximo lago'),
  again:T('Rejouer','Play again','Jogar de novo'),back:T('Retour','Back','Voltar'),go:T('Reprendre','Resume','Continuar'),
  how:T('Règles et commandes','Rules and controls','Regras e controles'),pause:T('Pause','Pause','Pausa'),
  hold:T('Partie en pause','Game paused','Partida pausada'),standard:T('Classiques','Standard','Convencionais'),
  mouse:T('Sans clic','No clicks','Sem cliques'),controls:T('Commandes','Controls','Controles'),
  choose:T('Choisir un lac','Choose a lake','Escolher um lago'),lake:T('Lac','Lake','Lago'),
  prev:T('Précédent','Previous','Anterior'),after:T('Suivant','Next','Próximo'),
  player:T('Joueur','Player','Jogador'),score:T('Points','Points','Pontos'),best:T('Mon record','My best','Meu recorde'),
  game:T('Jeux','Games','Jogos'),sound:T('Son','Sound','Som'),
  data:T('Partie en ligne','Online match','Partida on-line'),create:T('Créer la partie','Create match','Criar partida'),
  link:T('Copier le lien','Copy link','Copiar link'),copied:T('Lien copié','Link copied','Link copiado'),
  invite:T('Inviter','Invite','Convidar'),sent:T('Invitation envoyée','Invitation sent','Convite enviado'),
  enter:T('Rejoindre','Join','Entrar'),lobby:T('En attente du partenaire','Waiting for a partner','Aguardando a dupla'),
  leave:T('Quitter','Leave','Sair'),retry:T('Réessayer','Retry','Tentar de novo'),
  waiting:T('Ton partenaire joue.','Your partner is playing.','É a vez da outra pessoa.'),
  cancel:T('Annuler','Cancel','Cancelar'),lost:T('Connexion interrompue. Nouvelle tentative…','Connection lost. Retrying…','Conexão perdida. Tentando novamente…'),
  room:T('Envoie ce lien à ton partenaire. La partie débutera à son arrivée.','Share this link. The game starts when your partner joins.','Compartilhe este link. A partida começa quando a outra pessoa entrar.'),
  unavailable:T('Salon fermé, complet ou inaccessible à ce profil.','Room closed, full or unavailable to this profile.','Sala encerrada, cheia ou indisponível para este perfil.'),
  confirm:T('Quitter cette partie ?','Leave this game?','Sair desta partida?'),
  waitVote:T('En attente de la revanche…','Waiting for a rematch…','Aguardando a revanche…'),
  ready:T('Prêt à jouer ?','Ready to play?','Vamos jogar?'),
  setup:T('Choisis tes commandes','Choose your controls','Escolha os controles')
})
export function guide(kind,assist){
  if(kind>=3)return expedition(kind,assist)
  const goal=[
    T('Empoche les cinq billes colorées, puis la noire. Si la blanche tombe, elle revient et tu passes la main. La noire trop tôt ou avec la blanche fait perdre la manche.',
      'Pocket all five colours, then the black. Sinking the cue ball resets it and ends your turn. An early black or pocketing it with the cue ball loses the round.',
      'Encaçape as cinco coloridas e depois a preta. Se a branca cair, ela volta e você perde a vez. Encaçapar a preta antes da hora ou junto com a branca perde a rodada.'),
    T('Envoie la lumière dans chaque chalet en même temps. Un miroir dévie le rayon à angle droit. Chaque rotation coûte 10 points, chaque indice 40. Annuler ne rembourse pas les coups.',
      'Light every cabin at once. Mirrors deflect light at a right angle. Each move costs 10 points and a hint costs 40. Undo does not refund moves.',
      'Ilumine todos os chalés ao mesmo tempo. Os espelhos desviam a luz em ângulo reto. Cada jogada custa 10 pontos e cada dica custa 40. Desfazer não devolve pontos.'),
    T('Traverse les lanternes dorées pour marquer un point. Elles réapparaissent ailleurs. Le triangle indique ton bateau. Les contacts changent ta trajectoire. Tu as 90 secondes.',
      'Collect golden lanterns for one point each. They reappear elsewhere. The triangle marks your boat. Bumping another boat can change your path. You have 90 seconds.',
      'Cada lanterna dourada vale um ponto e reaparece em outro lugar. O triângulo indica seu barco. As colisões alteram a direção. Você tem 90 segundos.')
  ][kind]
  const duo=[
    T('À deux, visez les mêmes billes. Empocher une couleur permet de continuer. Deux manches gagnées remportent le match. À vous de jouer chacun votre tour.',
      'Both players shoot the same balls. Pocket a colour to keep your turn. First to win two rounds takes the match.',
      'Os dois jogam com as mesmas bolas. Encaçape uma colorida para jogar de novo. Vence quem ganhar duas rodadas.'),
    T('En duo, le premier joueur tourne les soleils et le second les lunes. Alternez les coups ou passez la main. Le score est commun.',
      'In duo, the first player turns the suns and the second turns the moons. Alternate or pass. You share a score.',
      'Na dupla, o primeiro jogador gira os sóis e o segundo, as luas. Alternem ou passem a vez. A pontuação é conjunta.'),
    T('En solo, affronte le bateau orange. À deux sur le même écran, chacun pilote le bateau turquoise sur le même parcours à tour de rôle. En ligne, les deux bateaux jouent simultanément.',
      'Race the orange bot solo. On one screen, take turns piloting the turquoise boat on the same course. Online, both boats race at once.',
      'No solo, enfrente o barco laranja. Na mesma tela, alternem o comando do barco turquesa no mesmo percurso. On-line, os dois competem ao mesmo tempo.')
  ][kind]
  const commands=assist?[
    T('En visée aidée, survole la bille ou son numéro, puis le trou ou sa lettre de A à F. Attends à chaque fois que le cercle ou la barre se remplisse. La canne et la force se règlent. Les trous verts cochés indiquent les tirs possibles. Le tracé montre les rebonds prévus. En orange, essaie un autre trou. Survole « Tirer » pour jouer. Pour le premier coup, tu peux simplement survoler « Aide au tir », puis « Tirer ».',
      'In assisted aim, rest on a ball or its number, then a pocket or its letter A–F. Wait for the ring or bar to fill each time. The cue and power adjust automatically. Green pockets with a check mark show possible shots. The line shows predicted rebounds. For orange, try another pocket. Rest on Shoot to play. For the break, try Shot help and then Shoot.',
      'Na mira assistida, pare sobre a bola ou seu número e depois na caçapa ou sua letra de A a F. Espere o círculo ou a barra encher a cada vez. O taco e a força se ajustam automaticamente. As caçapas verdes com uma marca de seleção indicam as tacadas possíveis. A linha mostra o trajeto previsto. Se aparecer laranja, tente outra caçapa. Pare sobre Tacada para jogar. Para abrir o jogo, use Ajuda e depois Tacada.'),
    T('Survole un miroir pour le tourner. Éloigne la souris avant de revenir pour le faire pivoter à nouveau.','Rest on a mirror to turn it. Move away and come back to turn it again.','Pare sobre um espelho para girar. Afaste o mouse e volte para girar de novo.'),
    T('Le bateau suit le pointeur. Rapproche-le du bateau pour ralentir. Sors du lac pour freiner.','Your boat follows the pointer. Move closer to slow down or leave the lake to brake.','O barco segue o ponteiro. Aproxime-o do barco para reduzir a velocidade ou saia do lago para frear.')
  ][kind]:[
    T('En visée aidée, choisis la bille puis le trou sur le tapis ou avec les boutons numérotés et les lettres A à F. La canne et la force se règlent. Les trous verts cochés indiquent les tirs possibles. Le tracé montre les rebonds prévus. En orange, essaie un autre trou. Ajuste avec ↶ ↷ ou choisis « Réaligner », puis « Tirer ». « Viser » libère la canne. En visée libre, tu peux glisser vers l’arrière pour tirer. Au clavier, utilise ← → pour viser, ↑ ↓ pour la force, H pour l’aide et Espace pour tirer.',
      'In assisted aim, choose a ball and then a pocket on the table or use the numbers and letters A–F. Aim and power adjust automatically. Green pockets with a check mark show possible shots. The line shows predicted rebounds. For orange, try another pocket. Adjust with ↶ ↷ or Realign, then Shoot. Aim unlocks the cue. In free aim you can drag back to shoot. Use ← → to aim, ↑ ↓ for power, H for help and Space to shoot.',
      'Na mira assistida, escolha a bola e a caçapa na mesa ou use os números e as letras de A a F. A mira e a força se ajustam. As caçapas verdes com uma marca de seleção indicam as tacadas possíveis. A linha mostra o trajeto previsto. Se aparecer laranja, tente outra caçapa. Ajuste com ↶ ↷ ou Realinhar e selecione Tacada. Mirar libera o taco. Na mira livre, puxe para trás para jogar. Use ← → para mirar, ↑ ↓ para força, H para ajuda e Espaço para jogar.'),
    T('Clique ou touche un miroir pour le tourner. Les flèches sélectionnent un miroir, Espace le tourne. H donne un indice et Z annule.','Click or tap a mirror to rotate it. Select with the arrows and turn with Space. H gives a hint and Z undoes a move.','Clique ou toque para girar um espelho. Selecione com as setas e gire com Espaço. H mostra uma dica e Z desfaz.'),
    T('Clique ou touche pour fixer une destination. Pilote aussi avec les flèches, ZQSD ou WASD.','Click or tap a destination. You can also steer with the arrows or WASD.','Clique ou toque no destino. Também pode pilotar com as setas ou WASD.')
  ][kind]
  return {goal,duo,commands}
}
