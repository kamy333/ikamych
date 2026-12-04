(() => {
  'use strict';

  const translate = (english, french) => {
    const language = window.gameLanguage?.current ?? document.documentElement.lang;
    if (language === 'pt-BR') return window.gameLanguage?.translate(english) ?? english;
    return language === 'en' ? english : french;
  };

  window.createGameWindow = (game, onSignIn, {group = null, personalLogin = false, beforeSignOut, onSignOut} = {}) => {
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

    function setupSignOut(form, url) {
      const buttons = [...form.querySelectorAll('button[type="submit"]')];
      const error = form.querySelector('[role="alert"]');
      let submitting = false;
      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (submitting) return;
        const values = new URLSearchParams(new FormData(form));
        values.set('action', event.submitter?.value ?? 'logout');
        submitting = true;
        buttons.forEach(button => { button.disabled = true; });
        error.hidden = true;
        try {
          await beforeSignOut?.();
          const reply = await fetch(form.getAttribute('action'), {method: 'POST', body: values});
          const result = await reply.json().catch(() => ({}));
          if (!reply.ok || !result.updated) throw new Error(result.message);
        } catch (failure) {
          error.textContent = failure.message || translate('Could not end the game session. Try again.', 'Impossible de fermer la session de jeu. Réessaie.');
          error.hidden = false;
          buttons.forEach(button => { button.disabled = false; });
          event.submitter?.focus();
          submitting = false;
          return;
        }

        try {
          if (onSignOut) {
            await onSignOut();
            if (dialog.open && content.contains(form)) load(url);
          } else {
            location.reload();
          }
        } catch {
          location.reload();
        }
      });
    }

    async function load(url, rankingForm = null) {
      loading?.abort();
      const request = new AbortController();
      loading = request;
      const results = rankingForm && content.querySelector('[data-game-ranking-results]');
      const target = results || content;
      const retry = results && rankingForm.querySelector('[type="submit"]');
      if (retry) {
        if (document.activeElement === retry) rankingForm.elements.namedItem('epreuve').focus({preventScroll: true});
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
          results.replaceChildren(...updatedResults.childNodes);
          return;
        }
        content.innerHTML = html;
        content.scrollTop = 0;
        const rankingSubmit = content.querySelector('[data-game-ranking-filter] [type="submit"]');
        if (rankingSubmit) rankingSubmit.hidden = true;
        const logout = content.querySelector('[data-game-logout]');
        if (logout) {
          title.textContent = translate('Player profile', 'Profil joueur');
          setupSignOut(logout, url);
          logout.querySelector('[type="submit"]').focus({preventScroll: true});
        }
        const login = content.querySelector('[data-game-login]');
        if (login) {
          window.setupGameLogin(login, async values => {
            const reply = await fetch(login.getAttribute('action'), {method: 'POST', body: values});
            const result = await reply.json().catch(() => ({}));
            if (!reply.ok || !result.signedIn) {
              throw new Error(result.message || translate('Sign-in is unavailable. Try again.', 'La connexion est indisponible. Réessaie.'));
            }
            onSignIn(result.nickname, content);
          });
          login.elements.namedItem('nickname').focus({preventScroll: true});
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
      if (event.target.matches('[data-game-ranking-filter] select[name="epreuve"]')) event.target.form.requestSubmit();
    });
    content.addEventListener('submit', event => {
      const form = event.target;
      if (!form.matches('.game-club-filter')) return;
      event.preventDefault();
      const url = new URL(form.getAttribute('action'), location.origin);
      url.search = new URLSearchParams(new FormData(form));
      url.searchParams.set('panneau', 'classement');
      load(url, form.matches('[data-game-ranking-filter]') ? form : null);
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
    dialog.addEventListener('close', () => loading?.abort());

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
