(() => {
  'use strict';

  const replayGames = ['port-azur', 'pluie-de-calculs', 'riviera-rush', 'la-chute-des-lettres', 'mot-mystere', 'embouteillage', 'coffre-secret'];
  if (window.GameLive?.spectating || (replayGames.includes(window.ikamyGameConfig.game) && new URLSearchParams(location.search).has('replay'))) return;

  const {game} = window.ikamyGameConfig;
  const touchDevice = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0
    && (/Android|iPad|iPhone|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel'));
  const device = !touchDevice ? 'desktop' : Math.min(screen.width, screen.height) <= 600 ? 'mobile' : 'tablet';
  const groupId = new URL(location.href).searchParams.get('groupe');
  const group = /^[1-9]\d{0,9}$/.test(groupId ?? '') ? Number(groupId) : null;
  let current = loadScope(window.ikamyGameConfig);
  const preferenceScopes = new Map([[game, current]]);
  let switching = false;
  let loadProfileOnRestart = false;
  let status;
  let toast;

  function loadScope(config) {
    const {game: scopeGame, player, token, preferences, picker, revision = 0} = config;
    const playedWith = player?.played_with ?? null;
    const scoreScope = group ? 'ikamy.games.group.' + group + '.' + encodeURIComponent(playedWith ?? '') + '.'
      : playedWith ? 'ikamy.games.hosted.' + encodeURIComponent(playedWith) + '.' : 'ikamy.games.pending.';
    const gameKey = revision ? 'r' + revision + '.' + scopeGame : scopeGame;
    return {
      game: scopeGame, player, token, picker, playedWith, revision,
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
    const body = JSON.stringify({...payload, game: scope.game, player: Number(scope.player.id), action, playedWith: scope.playedWith,
      revision: scope.revision, group});
    const response = await fetch('/jeux/enregistrer-jeu.php', {
      method: 'POST',
      headers: {'Content-Type': 'application/json', 'X-Game-CSRF': scope.token},
      body,
      keepalive: !payload.replay || body.length < 60 * 1024
    });
    if (response.status === 403) {
      scope.sessionEnded = true;
      if (scope === current) document.dispatchEvent(new Event('game-session-ended'));
      announce('Session de jeu terminée. Reconnecte-toi pour synchroniser.', scope);
    }
    if (response.status === 409) {
      scope.sessionEnded = true;
      if (scope === current) document.dispatchEvent(new Event('game-session-ended'));
      announce('Ce jeu a été remis à zéro. Recharge la page pour jouer.', scope);
    }
    if (action === 'score' && (payload.duel || replayGames.includes(scope.game)) && response.ok) {
      const result = await response.json();
      if (payload.duel && scope === current && result.saved) window.gameDuel?.result(payload.duel.code, result.turn);
      return result.saved === true ? 'saved' : 'retry';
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
      if (outcome === 'saved' && preferenceScopes.get(scope.game) === scope && !switching && scope.changes.size) flushSettings(scope);
      return outcome;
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

  function notifyRainScore(scope, result, outcome) {
    if (scope !== current || scope.game !== 'pluie-de-calculs') return;
    const {attempt, board} = result;
    document.dispatchEvent(new CustomEvent('rain-score-status', {detail: {attempt, board, outcome}}));
  }

  function flushScores(scope = current) {
    if (!scope.player || scope.sessionEnded || scope.scoresRequest || !scope.scores.size) return scope.scoresRequest;
    scope.scoresRequest = (async () => {
      try {
        for (const [key, result] of scope.scores) {
          const outcome = await send(scope, 'score', result);
          if (outcome === 'retry') break;
          notifyRainScore(scope, result, outcome);
          scope.scores.delete(key);
          try { localStorage.removeItem(key); } catch {}
          announce(outcome === 'saved' ? 'Score enregistré.' : 'Ce résultat ne peut pas être classé.', scope);
        }
      } catch {
        // Pending results stay attached to this profile and game.
      } finally {
        scope.scoresRequest = null;
        for (const result of scope.scores.values()) notifyRainScore(scope, result, 'pending');
        if (scope.scores.size && !scope.sessionEnded) announce('Scores en attente de synchronisation.', scope);
      }
    })();
    return scope.scoresRequest;
  }

  function record(attempt, board, score, total = null, replay = null) {
    if (window.IKPair?.record(attempt, board, score)) return;
    if (!current.player || !attempt) return;
    const key = current.queuePrefix + attempt + '.' + board;
    const result = {attempt, board, score, total, duel: window.gameDuel?.take(attempt)};
    if (replay && (current.game === 'pacman' || replayGames.includes(current.game))) result.replay = replay;
    current.scores.set(key, result);
    try { localStorage.setItem(key, JSON.stringify(result)); } catch {}
    flushScores();
  }

  function getPreference(scope, key) {
    return scope.player ? scope.settings.get(key) ?? null : localStorage.getItem(key);
  }

  function setPreference(scope, key, value) {
    if (!scope.player) {
      localStorage.setItem(key, value);
    } else if (scope.settings.get(key) !== String(value)) {
      scope.settings.set(key, String(value));
      scope.changes.set(key, String(value));
      try { localStorage.setItem(scope.settingsPrefix + key, String(value)); } catch {}
      clearTimeout(scope.timer);
      scope.timer = setTimeout(() => flushSettings(scope), 180);
    }
  }

  async function savePreferences(scope) {
    if (preferenceScopes.get(scope.game) !== scope || scope.sessionEnded) return false;
    if (!scope.player) return true;
    clearTimeout(scope.timer);
    while (scope.settingsRequest || scope.changes.size) {
      if (await flushSettings(scope) !== 'saved' || preferenceScopes.get(scope.game) !== scope) return false;
    }
    return true;
  }

  async function preferencesForGame(targetGame) {
    const owner = current;
    if (!preferenceScopes.has(targetGame)) {
      let config = {game: targetGame, player: null};
      if (owner.player) {
        const response = await fetch('/jeux/profil-jeu.php?' + new URLSearchParams({jeu: targetGame, format: 'json'}));
        if (!response.ok) throw new Error('Game preferences unavailable');
        config = await response.json();
        if (current !== owner || config.player?.id !== owner.player.id || config.player.played_with !== owner.player.played_with) {
          throw new Error('Active player changed');
        }
      }
      if (!preferenceScopes.has(targetGame)) {
        const scope = loadScope(config);
        preferenceScopes.set(targetGame, scope);
        restorePending(scope);
      }
    }
    const scope = preferenceScopes.get(targetGame);
    return {
      getItem(key, type) { return getPreference(scope, type + '.' + key) ?? getPreference(scope, key); },
      setItem(key, value, type) {
        if (preferenceScopes.get(targetGame) !== scope || switching) throw new Error('Active player changed');
        setPreference(scope, type + '.' + key, value);
      },
      save: () => savePreferences(scope)
    };
  }

  window.ikamyGame = {
    get player() { return current.player; },
    get personalControls() {
      return !current.player?.played_with && (current.picker?.selected === 0 || current.player?.nickname?.toLowerCase() === 'kamy');
    },
    get revision() { return current.revision; },
    liveProfile() {
      if (!current.player || current.sessionEnded) return null;
      return {game, group, token: current.token, player: Number(current.player.id), playedWith: current.playedWith, revision: current.revision};
    },
    device,
    storage: {
      getItem(key) { return getPreference(current, key); },
      setItem(key, value) { setPreference(current, key, value); },
      save() { return savePreferences(current); }
    },
    deviceStorage: {
      getItem(key, type = device) { return getPreference(current, type + '.' + key) ?? getPreference(current, key); },
      setItem(key, value, type = device) { setPreference(current, type + '.' + key, value); }
    },
    attempt() {
      if (loadProfileOnRestart) {
        location.reload();
        return null;
      }
      if (!current.player && !window.IKPair?.armed) return null;
      const attempt = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
      if (window.IKPair?.friendly) window.IKPair.begin(attempt);
      else window.gameDuel?.begin(attempt);
      return attempt;
    },
    record
  };

  function sync() {
    return Promise.all([...Array.from(preferenceScopes.values(), scope => flushSettings(scope)), flushScores()]);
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
  document.addEventListener('duel-armed', e => announce('Tour activé. Lance une nouvelle partie' + (e.detail.pace ? ' · ' + e.detail.pace : '') + '.'));

  function applyProfile(config) {
    current = loadScope(config);
    preferenceScopes.clear();
    preferenceScopes.set(game, current);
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
      for (const scope of preferenceScopes.values()) scope.token = token;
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
      await window.ikamyGame.stopLive?.();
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
      beforeSessionChange: async () => {
        await window.ikamyGame.stopLive?.();
        await sync();
      },
      mountPreferences: content => window.mountGameProfile?.(content, {
        game, device, player: current.player, picker: current.picker, preferencesForGame,
        selectPlayer: async id => {
          await selectPlayer(id);
          renderPlayer();
          showGroup();
          openPanel('connexion');
        }
      }),
      onSessionChange: async () => {
        const response = await fetch('/jeux/profil-jeu.php?' + new URLSearchParams({jeu: game, format: 'json'}));
        if (!response.ok) throw new Error('Game profile unavailable');
        updateSession(await response.json());
        renderPlayer();
        showGroup();
      }
    });
    const leaderboard = document.createElement('button');
    leaderboard.type = 'button';
    leaderboard.setAttribute('aria-haspopup', 'dialog');
    window.setGameIcon(leaderboard, 'leaderboard', 'Classement');
    leaderboard.addEventListener('click', () => openPanel('classement', window.ikamyGame.getLeaderboardBoard?.()));
    language.before(leaderboard);

    const account = document.createElement('button');
    account.type = 'button';
    account.setAttribute('aria-haspopup', 'dialog');
    const label = document.createElement('span');
    label.className = 'game-account-label';
    label.textContent = 'Profil';
    account.append(label);
    account.addEventListener('click', () => openPanel('connexion'));
    language.after(account);

    const playerDisplay = document.createElement('div');
    playerDisplay.className = 'game-player-tools';
    const normalSlot = document.querySelector('[data-game-player-slot]');
    const expandedSlot = document.querySelector('[data-game-expanded-player]');
    const expandedLeaderboard = document.querySelector('[data-game-expanded-leaderboard]');
    const expandedValue = expandedSlot?.querySelector('[data-game-expanded-player-value]') ?? expandedSlot;
    function placePlayer() {
      const expanded = document.body.dataset.gameExpanded === 'true' || document.querySelector('.page[data-expanded]') !== null;
      if (leaderboard && expandedLeaderboard) (expanded ? expandedLeaderboard : language).before(leaderboard);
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
    function showConnection() {
      const {player, sessionEnded} = current;
      const connected = !!player && !sessionEnded;
      const language = window.gameLanguage?.current ?? document.documentElement.lang;
      const online = language === 'fr' ? 'En ligne' : 'Online';
      const profile = language === 'en' ? 'Profile' : language === 'pt-BR' ? 'Perfil' : 'Profil';
      label.textContent = connected && !player.played_with ? online : profile;
      account.dataset.connected = String(connected);
      account.translate = false;
      const details = language === 'en' ? 'Profile, online players and settings'
        : language === 'pt-BR' ? 'Perfil, jogadores online e configurações' : 'Profil, joueurs en ligne et réglages';
      window.setGameIcon(account, 'account', connected ? [player.nickname, player.played_with ? profile : online, details].join(' · ') : details);
    }
    document.addEventListener('game-language-change', showConnection);
    document.addEventListener('game-session-ended', showConnection);
    function renderPlayer() {
      const {player, picker} = current;
      showConnection();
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
        const identity = document.createElement('button');
        identity.type = 'button';
        identity.setAttribute('aria-haspopup', 'dialog');
        identity.addEventListener('click', () => account.click());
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
    if (leaderboard && window.ikamyGame.liveEnabled) {
      window.GameLive?.indicator(leaderboard, window.ikamyGame.liveProfile, announce);
    }
    if (expandedSlot) {
      const observeExpansion = new MutationObserver(placePlayer);
      observeExpansion.observe(document.body, {attributes: true, attributeFilter: ['data-game-expanded']});
      const page = document.querySelector('.page');
      if (page) observeExpansion.observe(page, {attributes: true, attributeFilter: ['data-expanded']});
    }
    window.addEventListener('pageshow', event => {
      if (event.persisted && (current.picker || loadProfileOnRestart) && !window.ikamyRefresh?.inProgress?.()) location.reload();
    });
  });
})();
