(() => {
  'use strict';

  const {game} = window.ikamyGameConfig;
  const touchDevice = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0
    && (/Android|iPad|iPhone|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel'));
  const device = !touchDevice ? 'desktop' : Math.min(screen.width, screen.height) <= 600 ? 'mobile' : 'tablet';
  const groupId = new URL(location.href).searchParams.get('groupe');
  const group = /^[1-9]\d{0,9}$/.test(groupId ?? '') ? Number(groupId) : null;
  let current = loadScope(window.ikamyGameConfig);
  let switching = false;
  let loadProfileOnRestart = false;
  let status;
  let toast;

  function loadScope(config) {
    const {player, token, preferences, picker, revision = 0} = config;
    const playedWith = player?.played_with ?? null;
    const scoreScope = group ? 'ikamy.games.group.' + group + '.' + encodeURIComponent(playedWith ?? '') + '.'
      : playedWith ? 'ikamy.games.hosted.' + encodeURIComponent(playedWith) + '.' : 'ikamy.games.pending.';
    const gameKey = revision ? 'r' + revision + '.' + game : game;
    return {
      player, token, picker, playedWith, revision,
      queuePrefix: player ? scoreScope + player.id + '.' + gameKey + '.' : '',
      settingsPrefix: player ? 'ikamy.games.settings.' + player.id + '.' + gameKey + '.' : '',
      settings: new Map(Object.entries(preferences ?? {})),
      changes: new Map(),
      scores: new Map()
    };
  }

  function announce(message, scope = current) {
    if (!status || scope !== current) return;
    clearTimeout(toast);
    status.textContent = message;
    toast = setTimeout(() => { status.textContent = ''; }, 4200);
  }

  async function send(scope, action, payload) {
    const response = await fetch('/jeux/enregistrer-jeu.php', {
      method: 'POST',
      headers: {'Content-Type': 'application/json', 'X-Game-CSRF': scope.token},
      body: JSON.stringify({...payload, game, player: Number(scope.player.id), action, playedWith: scope.playedWith,
        revision: scope.revision, group}),
      keepalive: true
    });
    if (response.status === 403) {
      scope.sessionEnded = true;
      announce('Session de jeu terminée. Reconnecte-toi pour synchroniser.', scope);
    }
    if (response.status === 409) {
      scope.sessionEnded = true;
      announce('Ce jeu a été remis à zéro. Recharge la page pour jouer.', scope);
    }
    return response.ok ? 'saved' : response.status === 422 ? 'invalid' : 'retry';
  }

  function flushSettings(scope = current) {
    if (!scope.player || scope.sessionEnded || scope.settingsRequest || !scope.changes.size) return scope.settingsRequest;
    const selected = [...scope.changes].slice(0, 40);
    for (const [key] of selected) scope.changes.delete(key);
    scope.settingsRequest = (async () => {
      let outcome = 'retry';
      try {
        outcome = await send(scope, 'settings', {values: Object.fromEntries(selected)});
      } catch {
        // The pending settings are kept for the next connection.
      }

      if (outcome === 'saved' || outcome === 'invalid') {
        try {
          for (const [key, value] of selected) {
            if (localStorage.getItem(scope.settingsPrefix + key) === value) localStorage.removeItem(scope.settingsPrefix + key);
          }
        } catch {}
      } else if (!scope.sessionEnded) {
        for (const [key, value] of selected) {
          if (!scope.changes.has(key)) scope.changes.set(key, value);
        }
        announce('Réglages en attente de synchronisation.', scope);
      }

      scope.settingsRequest = null;
      if (outcome === 'saved' && scope === current && !switching && scope.changes.size) flushSettings(scope);
    })();
    return scope.settingsRequest;
  }

  function restorePending(scope = current) {
    if (!scope.player) return;
    try {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith(scope.settingsPrefix)) {
          const preference = key.slice(scope.settingsPrefix.length);
          const value = localStorage.getItem(key);
          if (value !== null) {
            scope.settings.set(preference, value);
            scope.changes.set(preference, value);
          }
        } else if (key.startsWith(scope.queuePrefix)) {
          const result = JSON.parse(localStorage.getItem(key));
          if (result && typeof result === 'object') scope.scores.set(key, result);
        }
      }
    } catch {
      // Results already held in memory can still be submitted.
    }
  }

  function flushScores(scope = current) {
    if (!scope.player || scope.sessionEnded || scope.scoresRequest || !scope.scores.size) return scope.scoresRequest;
    scope.scoresRequest = (async () => {
      try {
        for (const [key, result] of scope.scores) {
          const outcome = await send(scope, 'score', result);
          if (outcome === 'retry') break;
          scope.scores.delete(key);
          try { localStorage.removeItem(key); } catch {}
          announce(outcome === 'saved' ? 'Score enregistré.' : 'Ce résultat ne peut pas être classé.', scope);
        }
      } catch {
        // Pending results stay attached to this profile and game.
      } finally {
        scope.scoresRequest = null;
        if (scope.scores.size && !scope.sessionEnded) announce('Scores en attente de synchronisation.', scope);
      }
    })();
    return scope.scoresRequest;
  }

  function record(attempt, board, score, total = null) {
    if (!current.player || !attempt) return;
    const key = current.queuePrefix + attempt + '.' + board;
    const result = {attempt, board, score, total};
    current.scores.set(key, result);
    try { localStorage.setItem(key, JSON.stringify(result)); } catch {}
    flushScores();
  }

  const storage = {
    getItem(key) {
      return current.player ? current.settings.get(key) ?? null : localStorage.getItem(key);
    },
    setItem(key, value) {
      if (!current.player) {
        localStorage.setItem(key, value);
      } else if (current.settings.get(key) !== String(value)) {
        const scope = current;
        scope.settings.set(key, String(value));
        scope.changes.set(key, String(value));
        try { localStorage.setItem(scope.settingsPrefix + key, String(value)); } catch {}
        clearTimeout(scope.timer);
        scope.timer = setTimeout(() => flushSettings(scope), 180);
      }
    }
  };

  window.ikamyGame = {
    get player() { return current.player; },
    get revision() { return current.revision; },
    device,
    storage,
    deviceStorage: {
      getItem(key) { return storage.getItem(device + '.' + key) ?? storage.getItem(key); },
      setItem(key, value) { storage.setItem(device + '.' + key, value); }
    },
    attempt() {
      if (loadProfileOnRestart) {
        location.reload();
        return null;
      }
      if (!current.player) return null;
      return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
    },
    record
  };

  function sync() {
    return Promise.all([flushSettings(), flushScores()]);
  }

  window.addEventListener('online', sync);
  window.addEventListener('pagehide', sync);
  for (const type of ['contextmenu', 'selectstart']) {
    document.addEventListener(type, event => {
      if (event.target.closest?.('[data-game-touch]')) event.preventDefault();
    });
  }
  restorePending();
  sync();

  function applyProfile(config) {
    current = loadScope(config);
    loadProfileOnRestart = false;
    restorePending();
    document.dispatchEvent(new Event('game-player-changed'));
    sync();
  }

  function updateSession(config) {
    const {player, token, picker, revision = 0} = config;
    if (current.playedWith && current.player.id === player?.id
      && current.playedWith === player.played_with && current.revision === revision) {
      Object.assign(current, {player, token, picker, sessionEnded: false});
      sync();
    } else {
      applyProfile(config);
    }
  }

  async function selectPlayer(id) {
    if (switching || !current.picker || id === String(current.picker.selected)) return;
    switching = true;
    const previous = current;
    document.dispatchEvent(new Event('game-window-open'));
    try {
      clearTimeout(previous.timer);
      await sync();
      const response = await fetch('/jeux/profil-jeu.php?jeu=' + encodeURIComponent(game), {
        method: 'POST',
        body: new URLSearchParams({player_id: id, csrf: previous.token})
      });
      if (!response.ok) throw new Error('Player unavailable');
      applyProfile(await response.json());
    } catch {
      announce('Impossible de changer de joueur. Réessaie.');
    } finally {
      switching = false;
    }
  }

  function loadSignedInProfile(nickname, panel) {
    if (document.dispatchEvent(new Event('game-login-reload', {cancelable: true}))) {
      location.reload();
      return;
    }
    loadProfileOnRestart = true;
    const language = window.gameLanguage?.current ?? document.documentElement.lang;
    const note = document.createElement('p');
    note.textContent = language === 'pt-BR'
      ? nickname + ' entrou. Termine a partida atual como convidado ou carregue o perfil para começar outra.'
      : language === 'en'
      ? nickname + ' is signed in. Finish the current guest game or load the profile now to start a new game.'
      : nickname + ' est connecté. Tu peux finir la partie en cours ou charger le profil pour en commencer une nouvelle.';
    const loadProfile = document.createElement('button');
    loadProfile.type = 'button';
    loadProfile.className = 'ikamy-button ikamy-button--primary';
    loadProfile.textContent = language === 'pt-BR' ? 'Carregar meu perfil' : language === 'en' ? 'Load my profile' : 'Charger mon profil';
    loadProfile.addEventListener('click', () => location.reload());
    panel.replaceChildren(note, loadProfile);
    loadProfile.focus();
    announce('Le profil sera chargé à la prochaine partie.');
  }

  document.addEventListener('DOMContentLoaded', () => {
    const language = document.querySelector('[data-game-language]');
    if (!language) return;
    const openPanel = window.createGameWindow(game, loadSignedInProfile, {
      group,
      beforeSessionChange: sync,
      onSessionChange: async () => {
        const response = await fetch('/jeux/profil-jeu.php?' + new URLSearchParams({jeu: game, format: 'json'}));
        if (!response.ok) throw new Error('Game profile unavailable');
        updateSession(await response.json());
        renderPlayer();
        showGroup();
      }
    });
    const leaderboard = game === 'solitaire' ? null : document.createElement('button');
    if (leaderboard) {
      leaderboard.type = 'button';
      leaderboard.setAttribute('aria-haspopup', 'dialog');
      window.setGameIcon(leaderboard, 'leaderboard', 'Classement');
      leaderboard.addEventListener('click', () => openPanel('classement', window.ikamyGame.getLeaderboardBoard?.()));
      language.before(leaderboard);
    }

    const account = document.createElement('button');
    account.type = 'button';
    account.setAttribute('aria-haspopup', 'dialog');
    account.addEventListener('click', () => openPanel('connexion'));
    language.after(account);

    const playerDisplay = document.createElement('div');
    playerDisplay.className = 'game-player-tools';
    const normalSlot = document.querySelector('[data-game-player-slot]');
    const expandedSlot = document.querySelector('[data-game-expanded-player]');
    const expandedValue = expandedSlot?.querySelector('[data-game-expanded-player-value]') ?? expandedSlot;
    function placePlayer() {
      const expanded = document.body.dataset.gameExpanded === 'true' || document.querySelector('.page[data-expanded]') !== null;
      if (expandedSlot) expandedSlot.hidden = !expanded;
      if (expanded && expandedValue) expandedValue.append(playerDisplay);
      else if (normalSlot) normalSlot.append(playerDisplay);
      else (leaderboard ?? language).before(playerDisplay);
    }
    async function showGroup() {
      if (!group || !leaderboard) return;
      try {
        const response = await fetch('/jeux/groupes.php?contexte=' + group);
        if (!response.ok) {
          announce('Ce classement est réservé aux membres du groupe.');
          return;
        }
        const details = await response.json();
        if (details.name) {
          playerDisplay.title = details.name;
          leaderboard.setAttribute('aria-label', 'Classement du groupe : ' + details.name);
          if (!details.canPlay) announce('Choisis un profil membre pour marquer dans ce groupe.');
        }
      } catch {}
    }
    function renderPlayer() {
      const {player, picker} = current;
      window.setGameIcon(account, 'account', player ? 'Profil joueur' : 'Connexion joueur');
      account.dataset.connected = String(Boolean(player));
      if (picker) {
        const select = playerDisplay.querySelector('select') ?? document.createElement('select');
        select.id = 'game-active-player';
        select.name = 'player_id';
        select.setAttribute('aria-label', 'Qui joue ?');
        select.title = player?.nickname ?? 'Partie invitée';
        select.replaceChildren(new Option('Invité', '0'));
        if (picker.personal) select.options[0].textContent = picker.personal;
        if (picker.personal) select.options[0].translate = false;
        for (const choice of picker.choices) {
          const option = new Option(choice.nickname, String(choice.id));
          option.translate = false;
          select.add(option);
        }
        select.value = String(picker.selected);
        if (!select.parentElement) {
          const wrapper = document.createElement('div');
          wrapper.className = 'game-player-picker';
          wrapper.dataset.gameIcon = 'players';
          wrapper.append(select);
          playerDisplay.replaceChildren(wrapper);
          select.addEventListener('change', async () => {
            select.disabled = true;
            await selectPlayer(select.value);
            renderPlayer();
            showGroup();
            select.disabled = false;
          });
        }
      } else {
        const identity = document.createElement('span');
        identity.className = 'game-player-name';
        identity.textContent = player?.nickname ?? 'Invité';
        identity.translate = !player;
        identity.title = player?.nickname ?? 'Partie invitée';
        playerDisplay.replaceChildren(identity);
      }
      placePlayer();
    }

    status = document.createElement('div');
    status.className = 'game-profile-status';
    status.setAttribute('role', 'status');
    document.body.append(status);

    renderPlayer();
    showGroup();
    if (expandedSlot) {
      const observeExpansion = new MutationObserver(placePlayer);
      observeExpansion.observe(document.body, {attributes: true, attributeFilter: ['data-game-expanded']});
      const page = document.querySelector('.page');
      if (page) observeExpansion.observe(page, {attributes: true, attributeFilter: ['data-expanded']});
    }
    window.addEventListener('pageshow', event => { if (event.persisted && (current.picker || loadProfileOnRestart)) location.reload(); });
  });
})();
