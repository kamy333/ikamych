// Local strings are registered by the deferred game-language script.
window.gameLocalText = [
  ['Jouer en solo', 'Play solo', 'Jogar solo'],
  ['Duo en ligne', 'Online duo', 'Dupla on-line'],
  ['Affronte l’ordinateur ou invite un joueur en ligne. Le premier à 5 points gagne la manche.', 'Play the computer or invite someone online. First to 5 wins the round.', 'Enfrente o computador ou convide alguém on-line. Quem fizer 5 pontos primeiro vence a rodada.'],
  ['Quitter le duo', 'Leave match', 'Sair da dupla'],
  ['À toi la gauche', 'You play left', 'Você à esquerda'],
  ['À toi la droite', 'You play right', 'Você à direita'],
  ['5 points pour gagner', 'First to 5', 'Vence com 5 pontos'],
  ['Duel en direct', 'Live match', 'Duelo ao vivo'],
  ['Je suis prêt', 'Ready', 'Estou pronto'],
  ['Adversaire prêt', 'Opponent ready', 'Adversário pronto'],
  ['Reprise dans {0} s', 'Resuming in {0} s', 'Retomada em {0} s'],
  ['En attente de {0}…', 'Waiting for {0}…', 'Aguardando {0}…'],
  ['En attente de reconnexion…', 'Waiting for reconnection…', 'Aguardando reconexão…'],
  ['Connexion interrompue. La partie est en pause.', 'Connection interrupted. The game is paused.', 'Conexão interrompida. A partida está pausada.'],
  ['Reprenez quand vous êtes prêts tous les deux.', 'Resume when both players are ready.', 'Retomem quando os dois estiverem prontos.'],
  ['Raquette verte à gauche. Marque 5 points pour gagner.', 'Your green paddle is on the left. Score 5 points to win.', 'Sua raquete verde fica à esquerda. Faça 5 pontos para vencer.'],
  ['Raquette bleue à droite. Marque 5 points pour gagner.', 'Your blue paddle is on the right. Score 5 points to win.', 'Sua raquete azul fica à direita. Faça 5 pontos para vencer.'],
  ['Déplace ta raquette de haut en bas avec la souris, le doigt ou les flèches ↑ ↓. Vise avec les bords de ta raquette.', 'Move your paddle up and down using the mouse, touch or ↑ ↓. Aim with the edges of the paddle.', 'Mova a raquete para cima e para baixo com o mouse, o dedo ou ↑ ↓. Mire com as bordas da raquete.'],
  ['Service dans {0} s', 'Serve in {0} s', 'Saque em {0} s'],
  ['La partie est fermée ou a expiré.', 'The match is closed or expired.', 'A partida foi encerrada ou expirou.']
];

(() => {
  'use strict';
  const pair = window.IKPair;
  if (!pair || window.GameLive?.spectating) return;

  $('duo').onclick = () => pair.launch('rebond');
  function openInvitation() {
    if (location.hash !== '#duo' || pair.room) return;
    history.replaceState(null, '', location.pathname + location.search);
    if (phase === 'playing' || phase === 'serve') togglePause();
    $('duo').click();
  }
  window.addEventListener('DOMContentLoaded', openInvitation);
  window.addEventListener('hashchange', openInvitation);
  pair.bind(start);

  function start(room) {
    const {code, seat, names} = room;
    const other = 1 - seat;
    const paddles = [player, computer];
    const mine = paddles[seat], rival = paddles[other];
    const half = LEVELS[0].paddle / 2;
    const ready = $('duo-ready'), panel = $('duo-panel'), count = $('duo-count');
    function write(id, text) {
      if (window.gameLanguage) window.gameLanguage.write($(id), text);
      else $(id).textContent = text;
    }
    const home = () => location.replace(location.pathname + location.search);
    let board = room.board;
    let offset = null, bestRtt = Infinity, lastReply = performance.now();
    let timer, pending, busy = false, stopped = false, reconnecting = false;
    let last = 0, direction = 0, target = board.y[seat], countdown = -1;
    let flightDelay = 0, redraw = true;

    // Keep the solo level, attempts, records and optional public broadcast separate.
    live?.reset();
    phase = 'duo';
    level = 0;
    if (profile) profile.isPlaying = () => !stopped;
    document.body.dataset.duo = seat;
    $('overlay').hidden = true;
    $('my-side').hidden = $('duo-quit').hidden = false;
    write('my-side', seat ? 'À toi la droite' : 'À toi la gauche');
    write('level', 'Duel en direct');
    write('total', '5 points pour gagner');
    write('mouse-help', 'Déplace ta raquette de haut en bas avec la souris, le doigt ou les flèches ↑ ↓. Vise avec les bords de ta raquette.');
    document.querySelectorAll('.score-label').forEach((label, i) => {
      label.translate = false;
      label.textContent = label.title = names[i];
      paddles[i].y = board.y[i];
    });
    Object.assign(ball, {x: WIDTH / 2, y: HEIGHT / 2, spin: 0});

    function display() {
      const playing = board.phase === 'playing';
      const paused = board.phase === 'paused', done = board.phase === 'done';
      const waiting = board.ready[seat];
      $('player-score').textContent = board.points[0];
      $('computer-score').textContent = board.points[1];
      $('pause').disabled = !playing || reconnecting;
      ready.disabled = !!pending;
      panel.hidden = playing && !reconnecting;
      if (panel.hidden) return;
      count.hidden = true;
      direction = 0;
      ready.hidden = waiting || reconnecting;
      let title = seat ? 'À toi la droite' : 'À toi la gauche';
      let detail = seat ? 'Raquette bleue à droite. Marque 5 points pour gagner.' : 'Raquette verte à gauche. Marque 5 points pour gagner.';
      if (paused) {
        title = 'En pause';
        detail = board.reason === 'connection' ? 'Connexion interrompue. La partie est en pause.' : 'Reprenez quand vous êtes prêts tous les deux.';
      } else if (done) {
        title = names[Number(board.points[1] === POINTS_TO_WIN)] + ' gagne !';
        detail = board.points.join(' – ');
      }
      if (waiting) detail = 'En attente de ' + names[other] + '…';
      if (reconnecting) {
        title = 'En attente de reconnexion…';
        detail = '';
      }
      write('duo-title', title);
      write('duo-detail', detail);
      write('duo-ready', done ? 'Revanche' : paused ? 'Reprendre' : 'Je suis prêt');
      write('status', !reconnecting && board.ready[other] ? 'Adversaire prêt' : title);
    }

    function end(message) {
      room.state='closed'
      window.GameSave?.checkpoint()
      stopped = true;
      clearTimeout(timer);
      $('pause').disabled = true;
      panel.hidden = ready.hidden = ready.disabled = false;
      count.hidden = true;
      write('duo-title', 'Partie terminée');
      write('duo-detail', message);
      write('status', 'Partie terminée');
      write('duo-ready', 'Retour au jeu');
      ready.onclick = $('duo-quit').onclick = home;
    }

    // Estimate server time from low-latency samples, independent of device clock skew.
    // A single delayed response should not make the ball run backwards.
    function receive(reply, sent, now) {
      const rtt = now - sent;
      const sample = reply.now - (now + sent) / 2;
      bestRtt = Math.min(bestRtt + .5, rtt);
      if (offset === null || reconnecting) offset = sample;
      else if (rtt <= bestRtt + 25) offset += clamp((sample - offset) * .2, -2, 2);
      lastReply = now;
      const next = reply.board;
      const changed = next.epoch !== board.epoch;
      const refresh = changed || reconnecting || board.ready.some((value, i) => value !== next.ready[i]) ||
        next.points.some((value, i) => value !== board.points[i]);
      // If an impact arrives late, draw from the face and catch up over several
      // frames instead of jumping the whole network delay in one frame.
      if (changed || reconnecting) flightDelay = 0;
      else if (next.phase === 'playing' && next.ball.at !== board.ball.at) {
        flightDelay = clamp(now + offset - next.ball.at, 0, 220);
      }
      board = next;
      room.board = next;
      redraw ||= refresh;
      if (reconnecting) countdown = -1;
      reconnecting = false;
      if (changed || board.phase !== 'playing') {
        target = mine.y = board.y[seat];
        rival.y = board.y[other];
        countdown = -1;
        if (changed && board.phase === 'playing') court.focus({preventScroll:true});
      }
      if (refresh || (ready.disabled && !pending)) display();
    }

    async function exchange() {
      clearTimeout(timer);
      if (stopped || busy || document.hidden) return;
      busy = true;
      const command = pending;
      const sent = performance.now();
      const data = {code, y:Math.round(mine.y), sent:Math.round(sent + offset), epoch:board.epoch, ...command};
      let wait = 450;
      try {
        const reply = await pair.api('rally', data, {timeout:1600});
        if (stopped) return;
        if (reply.state !== 'active') return end('Ton partenaire a quitté la partie.');
        if (pending === command) pending = null;
        const now = performance.now();
        receive(reply, sent, now);
        if (board.phase === 'playing') {
          // Send a sample as the ball reaches our paddle, even between regular ticks.
          const untilHit = board.ball.hit - (now + offset);
          const interval = Math.max(8, 85 - (now - sent));
          wait = untilHit > 0 && board.ball.receiver === seat ? Math.min(interval, untilHit + 2) : interval;
        } else if (board.phase === 'done' && !board.ready[seat]) wait = 900;
      } catch (error) {
        if (['closed','expired','login','denied','invalid'].includes(error.reason)) return end('La partie est fermée ou a expiré.');
        if (!reconnecting) { reconnecting = true; display(); }
      } finally {
        busy = false;
        if (!stopped && !document.hidden) timer = setTimeout(exchange, pending && pending !== command ? 0 : wait);
      }
    }

    function request(cmd) {
      if (stopped) return;
      pending = {cmd, epoch:board.epoch};
      ready.disabled = true;
      exchange();
    }
    function pause() {
      direction = 0;
      if (board.phase === 'playing' || board.ready[seat] || pending?.cmd === 'ready') request('pause');
    }
    ready.onclick = () => request('ready');
    $('pause').addEventListener('click', pause);
    $('duo-quit').onclick = () => { pause(); pair.quit(); };
    document.addEventListener('game-window-open', pause);
    document.querySelector('.back').addEventListener('click', e => {
      if (stopped || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      // Going back to the catalogue pauses the match. Explicit quit still closes it.
      background();
      stopped = true;
    });
    function background() {
      direction = 0;
      clearTimeout(timer);
      if (stopped || (board.phase !== 'playing' && !board.ready[seat] && !pending)) return;
      pending = null;
      pair.api('rally', {code, cmd:'pause', epoch:board.epoch}, {keepalive:true}).catch(() => {});
    }
    document.addEventListener('visibilitychange', () => document.hidden ? background() : exchange());
    window.addEventListener('pagehide', background);
    window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });

    function point(event) {
      if (!panel.hidden || (event.pointerType === 'touch' && event.target !== court)) return;
      if (event.target.closest?.('button, a, select, label, dialog, summary')) return;
      const rect = court.getBoundingClientRect();
      target = clamp((event.clientY - rect.top) * HEIGHT / rect.height, half, HEIGHT - half);
    }
    document.addEventListener('pointermove', point);
    court.addEventListener('pointerdown', point);
    document.addEventListener('keydown', event => {
      if (!panel.hidden || event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]')) return;
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        direction = event.key === 'ArrowUp' ? -1 : 1;
      }
    });
    document.addEventListener('keyup', event => {
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') direction = 0;
    });
    window.addEventListener('blur', () => { direction = 0; });

    function draw(now) {
      if (stopped) return;
      requestAnimationFrame(draw);
      const dt = clamp((now - last) / 1000, 0, .05);
      last = now;
      if (now - lastReply > 1500 && !reconnecting) { reconnecting = true; display(); }
      if (reconnecting) return;
      const playing = board.phase === 'playing';
      if (!redraw && !playing) return;
      redraw = false;
      if (playing && offset === null) return;
      if (playing) {
        if (direction) target = clamp(mine.y + direction * 690 * dt, half, HEIGHT - half);
        mine.y = approach(mine.y, target, 2100 * dt);
        rival.y += (board.y[other] - rival.y) * (1 - Math.exp(-32 * dt));
      }
      const flight = board.ball;
      if (flight) {
        // Stop at the face until the server confirms the return or awards the point.
        const time = playing ? Math.max(board.resumeAt, now + offset - flightDelay) : board.frozen;
        flightDelay = Math.max(0, flightDelay - dt * 450);
        const elapsed = Math.max(0, Math.min(time, flight.hit) - flight.at) / 1000;
        ball.x = flight.x + flight.vx * elapsed;
        ball.y = reflectedY(flight.y + flight.vy * elapsed);
        const seconds = Math.max(0, Math.ceil((Math.max(flight.at, board.resumeAt) - now - offset) / 1000));
        if (playing && countdown !== seconds) {
          countdown = seconds;
          count.hidden = !seconds;
          count.textContent = seconds;
          const prefix = board.resumeAt > flight.at ? 'Reprise dans ' : 'Service dans ';
          write('status', seconds ? prefix + seconds + ' s' : 'Échange en cours');
        }
      }
      render();
    }
    display();
    exchange();
    requestAnimationFrame(draw);
  }
})();
