import {T} from './tools.js'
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
    T('Survole une cible pour fixer la visée. Choisis la force, ajuste avec les flèches courbes, puis survole Tirer. Viser libère la direction et Indice propose un tir direct si possible.','Rest over a target to aim. Choose power, adjust with the curved arrows, then hover over Shoot. Aim unlocks the direction. Hint looks for a direct shot.','Pare sobre o alvo para mirar. Escolha a força, ajuste com as setas e passe sobre Tacada. Mirar libera a direção. Dica procura uma tacada direta.'),
    T('Survole un miroir pour le tourner. Éloigne la souris avant de revenir pour le faire pivoter à nouveau.','Rest on a mirror to turn it. Move away and come back to turn it again.','Pare sobre um espelho para girar. Afaste o mouse e volte para girar de novo.'),
    T('Le bateau suit le pointeur. Rapproche-le du bateau pour ralentir. Sors du lac pour freiner.','Your boat follows the pointer. Move closer to slow down or leave the lake to brake.','O barco segue o ponteiro. Aproxime-o do barco para reduzir a velocidade ou saia do lago para frear.')
  ][kind]:[
    T('Clique ou touche pour viser, choisis la force et tire. Tu peux aussi tirer en glissant vers l’arrière et en relâchant. Au clavier, ← → pour viser, ↑ ↓ pour la force, Espace pour tirer.','Click or tap to aim, set power and shoot. You can also drag back and release. Use ← → to aim, ↑ ↓ for power and Space to shoot.','Clique ou toque para mirar, escolha a força e jogue. Também pode puxar para trás e soltar. Use ← → para mirar, ↑ ↓ para a força e Espaço para jogar.'),
    T('Clique ou touche un miroir pour le tourner. Les flèches sélectionnent un miroir, Espace le tourne. H donne un indice et Z annule.','Click or tap a mirror to rotate it. Select with the arrows and turn with Space. H gives a hint and Z undoes a move.','Clique ou toque para girar um espelho. Selecione com as setas e gire com Espaço. H mostra uma dica e Z desfaz.'),
    T('Clique ou touche pour fixer une destination. Pilote aussi avec les flèches, ZQSD ou WASD.','Click or tap a destination. You can also steer with the arrows or WASD.','Clique ou toque no destino. Também pode pilotar com as setas ou WASD.')
  ][kind]
  return {goal,duo,commands}
}
