(() => {
  'use strict';

  const query = new URLSearchParams(location.search);
  const spectating = window.parent !== window && query.get('embed') === '1' && query.get('live') === '1' && !query.has('replay');

  // Viewers use the game's renderer, without input, storage or a simulation loop.
  function watch(show) {
    if (!spectating) return false;
    document.body.dataset.liveView = window.ikamyGameConfig.game;
    document.body.inert = true;
    window.showLiveSnapshot = show;
    return true;
  }

  function tr(fr, en, pt) {
    const language = window.gameLanguage?.current ?? document.documentElement.lang;
    return language === 'pt-BR' ? pt : language === 'en' ? en : fr;
  }

  async function request({token, ...profile}, action, data = {}, signal) {
    const closing = action === 'stop' || action === 'leave';
    const response = await fetch('/jeux/direct.php', {
      method: 'POST', headers: {'Content-Type': 'application/json', 'X-Game-CSRF': token},
      body: JSON.stringify({...profile, action, ...data}),
      signal: signal ?? AbortSignal.timeout(5000), keepalive: closing || data.status === 'finished'
    });
    if (!response.ok) throw Object.assign(new Error('Live request failed'), {status: response.status});
    if (!closing) return response.json();
  }

  // The game supplies a snapshot reader. Only one publish can be in flight.
  // While nobody watches, send a slower heartbeat with a fresh joining point.
  function publisher(readSnapshot, notify) {
    let current;

    async function stop() {
      const session = current;
      if (!session) return;
      current = null;
      clearTimeout(session.timer);
      notify('idle', 0);
      if (session.stream) {
        await request(session.profile, 'stop', {stream: session.stream}).catch(() => {});
      } else {
        // Let a pending start finish so its new ID can be withdrawn as well.
        await session.pending;
      }
    }

    async function publish(session) {
      const {profile, stream, status} = session;
      try {
        const snapshot = session.final ?? readSnapshot();
        const result = await request(profile, stream ? 'publish' : 'start', {stream, status, snapshot});
        if (current !== session) {
          if (!stream) await request(profile, 'stop', {stream: result.stream}).catch(() => {});
          return;
        }
        session.stream = result.stream;
        if (status === 'finished') {
          current = null;
          notify('idle', 0);
          return;
        }
        notify('live', result.viewers);
        const snake = profile.game === 'snake' && status === 'playing';
        schedule(session, result.viewers && status === 'playing' ? (snake ? 150 : 220) : (snake ? 600 : 1200));
      } catch (error) {
        if (current !== session) return;
        if ((error.status && error.status < 500) || status === 'finished') {
          current = null;
          notify('failed', 0);
          return;
        }
        notify('retry', 0);
        schedule(session, 2500);
      }
    }

    function schedule(session, delay) {
      clearTimeout(session.timer);
      session.timer = setTimeout(() => {
        session.pending = publish(session);
      }, session.dirty ? 0 : delay);
      session.dirty = false;
      session.pending = null;
    }

    function update(status) {
      if (!current) {
        const profile = window.ikamyGame?.liveProfile();
        if (!profile || status === 'finished') return;
        current = {profile, status};
        notify('starting', 0);
      } else {
        if (current.status === status) return;
        current.status = status;
        if (status === 'finished') current.final = readSnapshot();
      }
      if (current.pending) current.dirty = true;
      else schedule(current, 0);
    }

    window.addEventListener('pagehide', stop);
    return {update, stop};
  }

  // Game adapters report only real play sessions, independently of score submission.
  function share(readSnapshot) {
    const profile = window.ikamyGame;
    const root = document.getElementById('broadcast');
    if (spectating || !profile || !root) return;
    profile.liveEnabled = true;
    const compact = root.classList.contains('game-share');
    if (compact) {
      root.translate = false;
      root.innerHTML = '<button type="button" id="broadcast-toggle" aria-describedby="broadcast-info"></button>' +
        '<span id="broadcast-info" role="status"></span>' +
        '<button type="button" id="broadcast-stop" hidden>■ <span id="broadcast-count"></span></button>';
    }
    const toggle = document.getElementById('broadcast-toggle');
    const start = document.getElementById('start-broadcast-toggle');
    const stop = document.getElementById('broadcast-stop');
    const info = document.getElementById('broadcast-info');
    const key = 'live-sharing';
    let enabled = false, state = 'idle', viewers = 0, change = 0, phase = null;
    // Games report their phase even for guests and when sharing is off.
    profile.isPlaying ??= () => phase !== null;

    function render() {
      const owner = profile.liveProfile();
      root.hidden = !owner;
      const on = enabled || state === 'saving';
      const audience = owner?.group
        ? tr('Direct réservé au groupe dès le début de la partie.', 'Live for your group when play starts.', 'Ao vivo para o grupo quando o jogo começar.')
        : tr('Les joueurs connectés peuvent regarder depuis le classement.', 'Signed-in players can watch from the leaderboard.', 'Jogadores conectados podem assistir pela classificação.');
      toggle.textContent = tr('Diffuser ma partie', 'Share my game live', 'Transmitir minha partida');
      toggle.setAttribute('aria-pressed', String(on));
      toggle.title = audience;
      if (start) {
        document.getElementById('start-broadcast').hidden = !owner;
        document.getElementById('start-broadcast-label').textContent = toggle.textContent;
        start.checked = on;
        start.setAttribute('aria-description', audience);
      }
      const count = viewers + ' ' + (viewers === 1 ? tr('spectateur', 'viewer', 'espectador') : tr('spectateurs', 'viewers', 'espectadores'));
      const idle = compact
        ? (owner?.group ? tr('Groupe uniquement', 'Group only', 'Apenas grupo') : tr('Joueurs connectés', 'Signed-in players', 'Jogadores conectados'))
        : audience;
      info.textContent = {
        idle: enabled ? idle : tr('Diffusion désactivée', 'Sharing off', 'Transmissão desativada'),
        saving: tr('Activation…', 'Enabling…', 'Ativando…'),
        starting: tr('Connexion…', 'Connecting…', 'Conectando…'),
        live: tr('En direct', 'Live', 'Ao vivo') + (compact ? '' : ' · ' + count),
        retry: tr('Reconnexion…', 'Reconnecting…', 'Reconectando…'),
        failed: tr('Direct interrompu. Réactive-le pour réessayer.', 'Stream stopped. Turn it on to retry.', 'Transmissão interrompida. Ative novamente para tentar.')
      }[state];
      root.dataset.state = state;
      stop.hidden = state !== 'live';
      stop.title = count + ' · ' + tr('Arrêter le direct', 'Stop sharing', 'Parar transmissão');
      stop.setAttribute('aria-label', stop.title);
      document.getElementById('broadcast-count').textContent = compact ? count : viewers;
    }
    const stream = publisher(readSnapshot, (next, total) => {
      if (state === next && viewers === total) return;
      state = next;
      viewers = total;
      if (next === 'failed') enabled = false;
      render();
    });
    function update(next) {
      phase = next === 'finished' ? null : next;
      if (enabled && next) stream.update(next);
    }
    function reset() {
      phase = null;
      return stream.stop();
    }
    function load() {
      change++;
      reset();
      enabled = Boolean(profile.liveProfile()) && (profile.storage.getItem(key) ?? (window.ikamyGameConfig.game === 'port-azur' ? 'false' : 'true')) === 'true';
      state = 'idle';
      render();
    }
    profile.stopLive = () => {
      change++;
      enabled = false;
      state = 'idle';
      render();
      return stream.stop();
    };
    async function choose(value) {
      if (!profile.liveProfile()) return;
      profile.storage.setItem(key, String(value));
      if (!value) {
        profile.stopLive();
        await profile.storage.save();
        return;
      }
      const request = ++change;
      state = 'saving';
      render();
      const saved = await profile.storage.save();
      if (change !== request) return;
      enabled = saved;
      state = saved ? 'idle' : 'failed';
      render();
      update(phase);
    }
    toggle.addEventListener('click', () => choose(toggle.getAttribute('aria-pressed') !== 'true'));
    start?.addEventListener('change', () => choose(start.checked));
    stop.addEventListener('click', () => choose(false));
    document.addEventListener('game-player-changed', load);
    document.addEventListener('game-language-change', render);
    window.addEventListener('pageshow', () => update(phase));
    load();
    return {update, reset};
  }

  // Each supported game renders ?live=1&embed=1 without controls and exposes
  // showLiveSnapshot(snapshot, status). The parent owns all spectator requests.
  function viewer(profile, initial, entries, opener, onClose) {
    const dialog = document.createElement('dialog');
    dialog.className = 'game-dialog game-live-dialog';
    dialog.translate = false;
    dialog.setAttribute('aria-labelledby', 'game-live-name');
    dialog.innerHTML = '<div class="game-dialog-header">' +
      '<div><span class="game-live-status" role="status"></span><h2 id="game-live-name"></h2></div>' +
      '<div class="game-live-nav"><button type="button">‹</button><button type="button">›</button></div>' +
      '<form method="dialog"><button type="submit" class="game-dialog-close" autofocus>×</button></form></div>' +
      '<div class="game-live-stage"></div>';
    const name = dialog.querySelector('h2');
    const label = dialog.querySelector('[role=status]');
    const stage = dialog.querySelector('.game-live-stage');
    const [prev, next, close] = dialog.querySelectorAll('button');
    function describe(button, text) {
      button.title = text;
      button.setAttribute('aria-label', text);
    }
    describe(prev, tr('Joueur précédent', 'Previous player', 'Jogador anterior'));
    describe(next, tr('Joueur suivant', 'Next player', 'Próximo jogador'));
    describe(close, profile.game ? tr('Retour au classement', 'Back to leaderboard', 'Voltar à classificação')
      : tr('Retour aux jeux', 'Back to Games', 'Voltar aos jogos'));
    let streams = entries;
    let selected;
    let watching;
    let frame;

    function status(state) {
      const text = {
        loading: tr('Connexion…', 'Connecting…', 'Conectando…'),
        playing: tr('En direct', 'Live', 'Ao vivo'),
        paused: tr('En pause', 'Paused', 'Em pausa'),
        retry: tr('Reconnexion…', 'Reconnecting…', 'Reconectando…'),
        ended: tr('Direct terminé', 'Stream ended', 'Transmissão encerrada'),
        finished: tr('Partie terminée', 'Game over', 'Fim de jogo'),
        unavailable: tr('Direct indisponible', 'Stream unavailable', 'Transmissão indisponível')
      }[state];
      if (label.textContent !== text) label.textContent = text;
      label.dataset.state = state;
    }

    function leave() {
      if (!watching) return;
      const {stream, timer, controller, scope} = watching;
      watching = null;
      clearTimeout(timer);
      controller.abort();
      request(scope, 'leave', {stream}).catch(() => {});
    }

    async function poll(session) {
      const {stream, after, controller} = session;
      let delay = 210;
      try {
        const heartbeat = performance.now() >= session.heartbeat;
        const data = await request(session.scope, 'watch', {stream, after, heartbeat},
          AbortSignal.any([controller.signal, AbortSignal.timeout(4500)]));
        if (watching !== session) return;
        if (heartbeat) session.heartbeat = performance.now() + 2000;
        if (data.snapshot) {
          frame.contentWindow.showLiveSnapshot(data.snapshot, data.status);
          session.after = data.sequence;
          frame.style.visibility = 'visible';
        }
        status(data.status);
        if (data.status === 'finished') return leave();
        if (data.status === 'paused') delay = 750;
      } catch (error) {
        if (watching !== session) return;
        if (error.status === 404 || error.status === 403 || error.status === 422) {
          status(error.status === 404 ? 'ended' : 'unavailable');
          if (error.status === 403) stage.replaceChildren();
          return leave();
        }
        status('retry');
        delay = 1400;
      }
      session.timer = setTimeout(() => poll(session), delay);
    }

    function navigate(direction) {
      if (!streams.length) return;
      const index = streams.findIndex(entry => entry.id === selected.id);
      const target = index < 0 ? (direction > 0 ? 0 : streams.length - 1) : (index + direction + streams.length) % streams.length;
      if (selected.id !== streams[target].id) select(streams[target]);
    }

    function keys(event) {
      event.stopPropagation();
      if (event.key === 'Escape') {
        event.preventDefault();
        dialog.close();
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        navigate(event.key === 'ArrowLeft' ? -1 : 1);
      }
    }

    function select(entry) {
      leave();
      selected = entry;
      dialog.dataset.game = entry.game;
      name.textContent = entry.title ? entry.nickname + ' · ' + entry.title : entry.nickname;
      status('loading');
      frame = document.createElement('iframe');
      frame.className = 'game-live-frame';
      frame.title = name.textContent;
      frame.style.visibility = 'hidden';
      frame.addEventListener('load', event => {
        if (!dialog.open || frame !== event.target) return;
        if (typeof frame.contentWindow.showLiveSnapshot !== 'function') return status('unavailable');
        frame.contentWindow.addEventListener('keydown', keys);
        if (!document.hidden) start();
      }, {once: true});
      frame.src = '/jeux/' + encodeURIComponent(entry.game) + '/?live=1&embed=1';
      stage.replaceChildren(frame);
      update(streams);
    }

    function start() {
      if (watching || !dialog.open) return;
      const scope = {token: profile.token, game: selected.game, group: selected.group};
      watching = {stream: selected.id, scope, after: 0, heartbeat: 0, controller: new AbortController()};
      poll(watching);
    }

    function update(entries) {
      streams = entries.filter(entry => !Number(entry.mine));
      prev.disabled = next.disabled = !streams.some(entry => entry.id !== selected.id);
    }

    function visibility() {
      if (document.hidden) leave();
      else if (!watching && ['playing', 'paused', 'loading', 'retry'].includes(label.dataset.state)
          && typeof frame.contentWindow?.showLiveSnapshot === 'function') start();
    }

    prev.onclick = () => navigate(-1);
    next.onclick = () => navigate(1);
    dialog.addEventListener('keydown', keys);
    document.addEventListener('visibilitychange', visibility);
    dialog.addEventListener('close', () => {
      document.removeEventListener('visibilitychange', visibility);
      leave();
      dialog.remove();
      if (opener.isConnected) opener.focus({preventScroll: true});
      onClose();
    }, {once: true});
    document.body.append(dialog);
    dialog.showModal();
    select(initial);
    return {update, close: () => dialog.close()};
  }

  // Only count watchable games in the current leaderboard scope. Never send
  // a player's presence just because they have opened the game.
  function indicator(button, getProfile, announce) {
    const badge = document.createElement('span');
    badge.className = 'game-live-count';
    badge.setAttribute('aria-hidden', 'true');
    button.append(badge);
    let count = 0;
    let timer, pending;
    let lastNotice = -Infinity;

    function render(next, notify = false) {
      const previous = count;
      count = next;
      if (!count) {
        delete button.dataset.liveLabel;
        button.removeAttribute('aria-description');
        badge.textContent = '';
        return;
      }
      const label = count === 1
        ? tr('1 autre joueur en direct', '1 other player live', '1 outro jogador ao vivo')
        : count + tr(' autres joueurs en direct', ' other players live', ' outros jogadores ao vivo');
      button.dataset.liveLabel = label;
      button.setAttribute('aria-description', label);
      badge.textContent = count > 99 ? '99+' : String(count);
      if (notify && count > previous && performance.now() - lastNotice > 30000 && !document.querySelector('dialog[open]')) {
        announce(label + tr(' · Voir le classement', ' · Open leaderboard', ' · Ver classificação'));
        lastNotice = performance.now();
      }
    }

    function update(streams, notify) {
      render(streams.filter(entry => !Number(entry.mine) && entry.status === 'playing').length, notify);
    }

    async function refresh() {
      clearTimeout(timer);
      pending?.abort();
      const profile = getProfile();
      if (!profile || document.hidden) return render(0);
      const controller = pending = new AbortController();
      if (!document.querySelector('.game-window[open]')) {
        try {
          const {streams} = await request(profile, 'list', {}, AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]));
          if (!controller.signal.aborted) update(streams, true);
        } catch (error) {
          if (controller.signal.aborted) return;
          render(0);
          if (error.status === 403) return;
        }
      }
      if (!controller.signal.aborted) timer = setTimeout(refresh, profile.game === 'snake' ? 1800 : 5000);
    }

    document.addEventListener('game-live-list', event => {
      const profile = getProfile();
      if (profile && event.detail.game === profile.game && event.detail.group === profile.group) update(event.detail.streams, false);
    });
    document.addEventListener('game-player-changed', () => { render(0); refresh(); });
    document.addEventListener('game-language-change', () => render(count));
    document.addEventListener('visibilitychange', refresh);
    document.addEventListener('close', event => {
      if (event.target.matches('.game-window')) refresh();
    }, true);
    refresh();
  }

  function mount(container) {
    const root = container.querySelector('[data-game-live]');
    if (!root) return;
    const home = root.dataset.gameLive === 'all';
    const profile = home ? {token: root.dataset.token}
      : {game: root.dataset.gameLive, group: Number(root.dataset.group) || null, token: root.dataset.token};
    const games = new Map();
    if (home) {
      for (const card of document.querySelectorAll('[data-game-slug]')) {
        games.set(card.dataset.gameSlug, {title: card.querySelector('h2').textContent, image: card.querySelector('img').src});
      }
    }
    const rows = new Map();
    let available = [];
    const heading = document.createElement(home ? 'h2' : 'strong');
    if (home) heading.id = 'games-live-title';
    heading.className = 'game-live-heading';
    const list = document.createElement('div');
    list.className = 'game-live-list';
    root.replaceChildren(heading, list);
    let active;
    let timer;
    let requestId;
    let disposed = false;

    function render(entries) {
      const streams = home
        ? entries.filter(entry => games.has(entry.game)).map(entry => ({
          ...entry, ...games.get(entry.game), group: Number(entry.group_id) || null
        }))
        : entries.map(entry => ({...entry, game: profile.game, group: profile.group}));
      if (home) {
        const playing = new Set(streams.filter(entry => entry.status === 'playing').map(entry => entry.nickname));
        document.dispatchEvent(new CustomEvent('game-live-count', {detail: playing.size}));
      } else {
        document.dispatchEvent(new CustomEvent('game-live-list', {detail: {game: profile.game, group: profile.group, streams}}));
      }
      available = streams;
      active?.update(streams);
      root.hidden = false;
      heading.textContent = streams.length
        ? tr('En direct', 'Live now', 'Ao vivo') + ' · ' + streams.length
        : tr('Aucune partie en direct', 'No live games', 'Nenhuma partida ao vivo');
      root.classList.toggle('has-streams', streams.length > 0);
      for (const [id, row] of rows) {
        if (!streams.some(entry => entry.id === id)) {
          row.remove();
          rows.delete(id);
        }
      }
      streams.forEach((entry, index) => {
        let row = rows.get(entry.id);
        if (!row) {
          row = document.createElement('div');
          row.className = 'game-live-row';
          row.innerHTML = '<div><strong></strong><span></span></div><button type="button"></button>';
          if (home) {
            const image = document.createElement('img');
            image.src = entry.image;
            image.alt = '';
            row.prepend(image);
            row.querySelector('strong').after(document.createElement('b'));
          }
          rows.set(entry.id, row);
          list.insertBefore(row, list.children[index] ?? null);
        }
        const watch = row.querySelector('button');
        watch.disabled = Boolean(Number(entry.mine));
        watch.textContent = watch.disabled ? tr('Toi', 'You', 'Você') : tr('Regarder', 'Watch', 'Assistir');
        watch.setAttribute('aria-label', [watch.textContent, entry.nickname, entry.title, entry.group_name].filter(Boolean).join(' · '));
        watch.onclick = () => {
          active = viewer(profile, entry, available, watch, () => { active = null; refresh(); });
        };
        row.querySelector('strong').textContent = entry.nickname;
        if (home) row.querySelector('b').textContent = entry.title;
        const state = entry.status === 'paused' ? tr('En pause', 'Paused', 'Em pausa') : tr('En jeu', 'Playing', 'Jogando');
        row.dataset.state = entry.status;
        const value = Number(entry.score);
        const unit = entry.game === 'snake'
          ? (value === 1 ? tr('pomme', 'apple', 'maçã') : tr('pommes', 'apples', 'maçãs'))
          : 'pts';
        const details = [state, value.toLocaleString(window.gameLanguage?.current) + ' ' + unit];
        if (entry.group_name) details.push(tr('Groupe', 'Group', 'Grupo') + ' ' + entry.group_name);
        row.querySelector('span').textContent = details.join(' · ');
      });
    }

    async function refresh() {
      clearTimeout(timer);
      requestId?.abort();
      if (disposed || document.hidden) return;
      const controller = requestId = new AbortController();
      try {
        const data = await request(profile, home ? 'overview' : 'list', {}, AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]));
        if (!controller.signal.aborted) render(data.streams);
      } catch (error) {
        if (controller.signal.aborted) return;
        root.hidden = true;
        if (home) document.dispatchEvent(new CustomEvent('game-live-count', {detail: 0}));
        if (error.status === 403) {
          dispose();
          if (home) location.reload();
          return;
        }
      }
      if (!controller.signal.aborted) timer = setTimeout(refresh, home ? 2000 : profile.game === 'snake' ? 1500 : 3000);
    }

    function dispose() {
      disposed = true;
      clearTimeout(timer);
      requestId?.abort();
      active?.close();
      document.removeEventListener('visibilitychange', refresh);
      document.removeEventListener('game-language-change', refresh);
    }
    document.addEventListener('visibilitychange', refresh);
    document.addEventListener('game-language-change', refresh);
    refresh();
    return dispose;
  }

  window.GameLive = {publisher, mount, indicator, share, spectating, watch};
  document.addEventListener('DOMContentLoaded', () => mount(document));
})();
