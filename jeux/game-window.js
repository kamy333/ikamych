(() => {
  'use strict';

  const translate = (english, french) => {
    const language = window.gameLanguage?.current ?? document.documentElement.lang;
    if (language === 'pt-BR') return window.gameLanguage?.translate(english) ?? english;
    return language === 'en' ? english : french;
  };

  window.createGameWindow = (game, onSignIn, {group = null, personalLogin = false, beforeSessionChange, onSessionChange, mountPreferences} = {}) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'game-dialog game-window';
    dialog.setAttribute('aria-labelledby', 'game-window-title');
    dialog.innerHTML = '<div class="game-dialog-header"><h2 id="game-window-title"></h2>' +
      '<form method="dialog"><button type="submit" class="game-dialog-close">×</button></form></div>' +
      '<div class="game-dialog-content"></div>';
    const title = dialog.querySelector('h2');
    const content = dialog.querySelector('.game-dialog-content');
    const close = dialog.querySelector('.game-dialog-close');
    const page = '/jeux/joueurs.php';
    let loading;
    let stopLive;
    let changingSession = false;
    document.body.append(dialog);

    function panelUrl(panel, board) {
      const url = new URL(page, location.origin);
      url.searchParams.set('panneau', panel);
      url.searchParams.set('jeu', game);
      if (panel === 'classement' && board) url.searchParams.set('epreuve', board);
      if (group) url.searchParams.set('groupe', group);
      if (panel === 'connexion' && personalLogin) url.searchParams.set('personnel', '1');
      return url;
    }

    async function refreshSession(form, url) {
      try {
        if (onSessionChange) {
          await onSessionChange();
          if (dialog.open && content.contains(form)) await load(url);
          return;
        }
      } catch {
        // Reload the current page if the new session could not be loaded in place.
      }
      location.reload();
    }

    function setupSignOut(form, url) {
      const error = form.querySelector('[role="alert"]');
      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (changingSession) return;
        const values = new URLSearchParams(new FormData(form));
        values.set('action', event.submitter?.value ?? 'logout');
        const buttons = content.querySelectorAll('[data-game-logout] button[type="submit"], [data-game-login] button[type="submit"]');
        changingSession = true;
        buttons.forEach(button => { button.disabled = true; });
        error.hidden = true;
        try {
          await beforeSessionChange?.();
          const reply = await fetch(form.getAttribute('action'), {method: 'POST', body: values});
          const result = await reply.json().catch(() => ({}));
          if (!reply.ok || !result.updated) throw new Error(result.message);
          await refreshSession(form, url);
        } catch (failure) {
          error.textContent = failure.message || translate('Could not end the game session. Try again.', 'Impossible de fermer la session de jeu. Réessaie.');
          error.hidden = false;
        } finally {
          buttons.forEach(button => { button.disabled = false; });
          if (!error.hidden) event.submitter?.focus();
          changingSession = false;
        }
      });
    }

    async function load(url, rankingForm = null) {
      loading?.abort();
      const request = new AbortController();
      loading = request;
      const results = rankingForm && content.querySelector('[data-game-ranking-results]');
      const target = results || content;
      if (target.querySelector('[data-game-live]')) {
        stopLive?.();
        stopLive = null;
      }
      const retry = results && rankingForm.querySelector('[type="submit"]');
      if (retry) {
        if (document.activeElement === retry) rankingForm.querySelector('select').focus({preventScroll: true});
        retry.hidden = true;
      }
      const panel = url.searchParams.get('panneau');
      title.textContent = panel === 'connexion'
        ? translate('Player sign-in', 'Connexion joueur')
        : translate('Leaderboard', 'Classement');
      if (!results) content.scrollTop = 0;
      target.setAttribute('aria-busy', 'true');
      target.textContent = translate('Loading…', 'Chargement…');
      try {
        const response = await fetch(url, {signal: request.signal});
        if (!response.ok) throw new Error('Panel unavailable');
        const html = await response.text();
        if (request.signal.aborted) return;
        if (results) {
          const template = document.createElement('template');
          template.innerHTML = html;
          const updatedResults = template.content.querySelector('[data-game-ranking-results]');
          if (!updatedResults) throw new Error('Leaderboard unavailable');
          // Keep links to history and the top tens on the newly selected challenge.
          const views = content.querySelector('#classement > .game-ranking-views');
          const updatedViews = template.content.querySelector('#classement > .game-ranking-views');
          if (views && updatedViews) views.replaceWith(updatedViews);
          results.replaceChildren(...updatedResults.childNodes);
          window.mountGameRankings?.(results);
          if (results.querySelector('[data-game-live]')) stopLive = window.GameLive?.mount(results);
          return;
        }
        content.innerHTML = html;
        if (panel === 'classement') {
          window.mountGameRankings?.(content);
          window.gameDuel?.mount(content);
        }
        stopLive = window.GameLive?.mount(content);
        content.scrollTop = 0;
        const rankingSubmit = content.querySelector('[data-game-ranking-filter] [type="submit"]');
        if (rankingSubmit) rankingSubmit.hidden = true;
        content.querySelector('#profile-player, #top-game, #history-player')?.focus({preventScroll: true});
        const logoutForms = content.querySelectorAll('[data-game-logout]');
        if (logoutForms.length) {
          title.textContent = translate('Player profile', 'Profil joueur');
          for (const logout of logoutForms) setupSignOut(logout, url);
          logoutForms[0].querySelector('[type="submit"]').focus({preventScroll: true});
        }
        const login = content.querySelector('[data-game-login]');
        if (login) {
          window.setupGameLogin(login, async values => {
            if (changingSession) return;
            changingSession = true;
            logoutForms.forEach(form => { form.querySelector('[type="submit"]').disabled = true; });
            try {
              await beforeSessionChange?.();
              const reply = await fetch(login.getAttribute('action'), {method: 'POST', body: values});
              const result = await reply.json().catch(() => ({}));
              if (!reply.ok || !result.signedIn) {
                throw new Error(result.message || translate('Sign-in is unavailable. Try again.', 'La connexion est indisponible. Réessaie.'));
              }
              if (result.sharedPlay) await refreshSession(login, url);
              else onSignIn(result.nickname, content);
            } finally {
              changingSession = false;
              logoutForms.forEach(form => { form.querySelector('[type="submit"]').disabled = false; });
            }
          });
          login.elements.namedItem('nickname').focus({preventScroll: true});
        }
        if (panel === 'connexion' && mountPreferences?.(content)) {
          title.textContent = translate('Player profile', 'Profil joueur');
          content.scrollTop = 0;
        }
        if (panel === 'connexion') {
          window.IKPair?.showPlayers?.(content);
          window.ikamyRefresh?.mountGameButton(content);
        }
      } catch {
        if (request.signal.aborted) return;
        if (results) {
          results.textContent = translate('Could not refresh the leaderboard. Try again.', 'Impossible d’actualiser le classement. Réessaie.');
          if (retry) {
            retry.textContent = translate('Try again', 'Réessayer');
            retry.hidden = false;
          }
        } else {
          content.textContent = translate('Could not load this panel. Close it and try again.', 'Impossible de charger cette fenêtre. Ferme-la puis réessaie.');
        }
      } finally {
        if (loading === request) target.removeAttribute('aria-busy');
      }
    }

    content.addEventListener('change', event => {
      if (event.target.matches('[data-game-ranking-filter] select, .game-history-filter input[type="date"]')) event.target.form.requestSubmit();
    });
    content.addEventListener('submit', event => {
      const form = event.target;
      if (!form.matches('.game-club-filter')) return;
      event.preventDefault();
      const url = new URL(form.getAttribute('action'), location.origin);
      url.search = new URLSearchParams(new FormData(form, event.submitter));
      url.searchParams.set('panneau', 'classement');
      // Rebuild navigation too when the selected game or challenge changes it.
      const refreshPanel = url.searchParams.get('jeu') === 'pluie-de-calculs' || form.querySelector('optgroup')
        || (form.matches('.game-history-filter') && !form.elements.jeu.selectedOptions[0].defaultSelected);
      load(url, !refreshPanel && form.matches('[data-game-ranking-filter]') ? form : null).then(() => {
        if (form.hasAttribute('data-length-filter')) content.querySelector('[data-length-filter] [aria-pressed=true]')?.focus({preventScroll:true});
      });
    });
    content.addEventListener('click', event => {
      const login = event.target.closest('[data-game-panel-login]');
      if (login) {
        load(panelUrl('connexion'));
        return;
      }
      const link = event.target.closest('a[href]');
      if (!link || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
      const url = new URL(link.href);
      if (url.origin !== location.origin || url.pathname !== page || url.searchParams.get('panneau') !== 'classement') return;
      event.preventDefault();
      load(url);
    });
    dialog.addEventListener('keydown', event => event.stopPropagation());
    dialog.addEventListener('close', () => {
      loading?.abort();
      stopLive?.();
      stopLive = null;
    });

    return (panel, board) => {
      close.setAttribute('aria-label', translate('Close', 'Fermer'));
      if (!dialog.open) {
        document.dispatchEvent(new Event('game-window-open'));
        dialog.showModal();
      }
      load(panelUrl(panel, board));
    };
  };
})();
