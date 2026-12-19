;(() => {
  'use strict';
  if (window.top !== window.self) return;

  function mount() {
    const nav = document.querySelector('.ikamy-navbar-primary .navbar-header');
    const host = nav || document.querySelector('[data-game-language]');
    if (!host || document.getElementById('ik-refresh') || window.GameLive?.spectating) return;
    const game = !nav && window.ikamyGameConfig?.game;
    const tr = (fr, en, pt) => {
      const lang = window.gameLanguage?.current || document.documentElement.lang;
      return lang === 'en' ? en : lang === 'pt-BR' ? pt : fr;
    };
    const styles = document.createElement('style');
    styles.textContent = `
      body #ik-refresh, #app #top #ik-refresh {
        box-sizing:border-box; position:relative; display:inline-flex; flex:none;
        align-items:center; justify-content:center; gap:6px; width:auto; min-width:42px;
        height:42px; min-height:42px; margin:0; padding:5px 8px; border:1px solid #728aa7;
        color:white; background:#14263c; border-radius:9px; font:700 14px/1.2 system-ui;
        cursor:pointer; touch-action:manipulation; letter-spacing:normal; text-transform:none;
      }
      body #ik-refresh svg {display:block;position:static;width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2}
      body #ik-refresh span {display:none}
      body #ik-refresh:is(:hover,:focus-visible),#ik-update button:focus-visible {outline:3px solid #e69424;outline-offset:1px}
      body #ik-refresh:disabled {opacity:.65;cursor:progress}
      body #ik-refresh[data-new]::after {content:'';position:absolute;right:-3px;top:-3px;width:13px;height:13px;background:#ed304d;border:2px solid white;border-radius:50%}
      @media(min-width:1280px) and (min-height:560px) {
        body:not(.home) [data-game-language]:not(.ik-games *) #ik-refresh span {display:inline}
      }
      .game-window #ik-refresh-game {
        box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:9px;
        margin:0 0 14px;width:100%;min-height:46px;padding:9px;border:1px solid #97b9ea;
        border-radius:10px;background:#edf4ff;color:#103f84;cursor:pointer;font:700 16px/1.35 system-ui;
      }
      .game-window #ik-refresh-game svg{display:block;width:21px;height:21px;flex:none;fill:none;stroke:currentColor;stroke-width:2}
      .game-window #ik-refresh-game[data-new]{background:#ffdf94;color:#253049;border-color:#edbd4d}
      .game-window #ik-refresh-game span{white-space:pre-line;text-align:center}
      .game-window #ik-refresh-game:focus-visible{outline:3px solid #225fa5;outline-offset:2px}
      .ikamy-navbar-primary #ik-refresh {float:left;background:#edf4ff;color:#0b397c;border-color:#b5ceef;height:38px;min-height:38px;margin:6px 5px}
      @media(min-width:1440px),(min-width:430px) and (max-width:1280px) {
        .ikamy-navbar-primary #ik-refresh span {display:inline}
      }
      @media(min-width:340px) and (max-width:429px){
        .ikamy-navbar-primary:not(:has(.ikamy-games-shortcut:not([hidden]),.ikamy-logo-context-label)) #ik-refresh span {display:inline}
      }
      @media(max-width:1280px){.ikamy-navbar-primary #ik-refresh{float:right}}
      @media(max-width:550px){
        body #ik-refresh,#app #top #ik-refresh{min-width:38px;height:40px;min-height:40px;padding:5px}
        .ikamy-navbar-primary #ik-refresh{margin-inline:2px}
        .ikamy-navbar-primary .ikamy-language{margin-inline:3px}
      }
      #ik-update[hidden] {display:none!important}
      #ik-update {
        position:fixed; z-index:2147483646; top:calc(58px + env(safe-area-inset-top,0px)); left:50%; transform:translateX(-50%);
        display:flex; gap:8px; align-items:center; justify-content:center; flex-wrap:wrap;
        box-sizing:border-box; width:max-content; max-width:calc(100vw - 24px); padding:12px 14px;
        background:#112c4b; border:1px solid #55779d; color:#fff; box-shadow:0 6px 30px #00153144;
        border-radius:14px; text-align:center; font:650 16px/1.35 system-ui; letter-spacing:normal;
      }
      #ik-update button {display:inline-flex;justify-content:center;align-items:center;margin:0;min-height:44px;width:auto;
        padding:8px 12px;border:1px solid #b1c3da;border-radius:9px;background:none;color:white;font:inherit;cursor:pointer}
      #ik-update button:first-of-type {background:#ffdc85;color:#14263c;border-color:#ffdc85}
      @media(max-width:540px){#ik-update span{flex-basis:100%}}
    `;
    document.head.append(styles);

    function button() {
      const node = document.createElement('button');
      node.type = 'button';
      node.translate = false;
      node.dataset.noHover = '';
      return node;
    }
    const refresh = button();
    refresh.id = 'ik-refresh';
    refresh.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round"><path d="M21 4v6h-6M20.5 10a8.5 8.5 0 1 0-.6 6"/></svg><span></span>';
    host.append(refresh);

    const notice = document.createElement('div');
    notice.id = 'ik-update';
    notice.hidden = true;
    notice.translate = false;
    const message = document.createElement('span');
    message.setAttribute('role','status');
    const apply = button(), later = button();
    notice.append(message, apply, later);
    document.body.append(notice);
    const versionKey = 'ikamy.app.appliedVersion';
    const landing = /^\/(?:public\/(?:index\.php)?|jeux\/(?:index\.php)?)?$/.test(location.pathname);
    let baseline, available, dismissed, pending, timeout, gameButton, retry, resumeTimer;
    let checking = false, dirty = false;
    // Each document keeps its own baseline even when another tab updates first.
    // A reload has already fetched the current document. Never reload it twice
    // on startup, even when storage is readable but cannot be written.
    if (performance.getEntriesByType('navigation')[0]?.type !== 'reload') {
      try { baseline = localStorage.getItem(versionKey); } catch {}
    }

    function remember(version) {
      if (!version) return;
      baseline = version;
      try { localStorage.setItem(versionKey, version); } catch {}
    }
    function inProgress() {
      if (window.IKPair?.room || window.IKPair?.armed || window.gameDuel?.inProgress ||
          /^#(?:ensemble|duel|course)=/.test(location.hash)) return true;
      if (!game) return false;
      if (new URLSearchParams(location.search).has('replay') || document.body.dataset.view ||
          document.body.classList.contains('rr-active')) return true;
      if (game === 'demain-a-deux') return !document.body.classList.contains('home');
      if (game === 'port-azur' && document.getElementById('welcome')?.hidden) return true;
      // Guest rounds in Pacman may have no recorder. Its existing reload veto covers them.
      if (game === 'pacman' && !document.dispatchEvent(new Event('game-login-reload', {cancelable:true}))) return true;
      // Never interrupt a game whose state is not yet known.
      return window.ikamyGame?.isPlaying?.() ?? true;
    }
    function safeToUpdate() {
      return (game || landing) && !document.hidden && document.readyState === 'complete' &&
        !dirty && !document.getElementById('games-find')?.value &&
        !document.querySelector('dialog[open],.modal.in,[contenteditable=true]:focus') &&
        !document.getElementById('ikamy-pair')?.shadowRoot?.querySelector('dialog[open]') &&
        !document.activeElement?.matches('input,textarea,select') && !inProgress();
    }
    document.addEventListener('input', event => {
      if (landing && event.target.matches('input:not(#games-find),textarea,select,[contenteditable=true]')) dirty = true;
    }, true);

    // Keep a labelled action in the profile even when the toolbar only has room for the icon.
    if (game) window.ikamyRefresh = {
      inProgress,
      mountGameButton(content) {
        gameButton = button();
        gameButton.id = 'ik-refresh-game';
        gameButton.append(refresh.querySelector('svg').cloneNode(true), document.createElement('span'));
        gameButton.onclick = () => reload();
        const tabs = content.querySelector('.game-profile-tabs');
        if (tabs) tabs.after(gameButton);
        else content.prepend(gameButton);
        labels();
      }
    };

    function labels() {
      const label = tr('Rafraîchir','Refresh','Atualizar');
      const update = tr('Mise à jour disponible','Update available','Atualização disponível');
      refresh.title = available ? update + ' · ' + label : label;
      refresh.setAttribute('aria-label', refresh.title);
      refresh.toggleAttribute('data-new', !!available);
      refresh.querySelector('span').textContent = label;
      if (gameButton) {
        gameButton.toggleAttribute('data-new', !!available);
        gameButton.querySelector('span').textContent = (available ? update + '\n' : '') +
          tr('Rafraîchir le jeu','Refresh game','Atualizar jogo');
      }
      message.textContent = notice.dataset.error === 'style'
        ? tr('La mise en page est indisponible. La page actuelle reste ouverte.',
             'Styles are unavailable. This page will stay open.',
             'Os estilos estão indisponíveis. Esta página continuará aberta.')
        : notice.dataset.error
        ? tr('Connexion indisponible. La page reste ouverte.', 'Offline. This page will stay open.', 'Sem conexão. Esta página continuará aberta.')
        : update;
      apply.textContent = notice.dataset.error ? tr('Réessayer','Retry','Tentar de novo') : label;
      later.textContent = tr('Plus tard','Later','Mais tarde');
    }
    function hide() {
      clearTimeout(timeout);
      dismissed = available;
      notice.hidden = true;
    }
    function show(error = '') {
      clearTimeout(timeout);
      notice.dataset.error = error;
      const panel = gameButton?.closest('dialog[open]');
      (panel || document.body).append(notice);
      if (panel) panel.addEventListener('close', () => {
        if (notice.parentNode === panel) document.body.append(notice);
      }, {once:true});
      notice.hidden = false;
      labels();
      // The toolbar badge stays available after the temporary message disappears.
      timeout = setTimeout(() => {
        if (!notice.matches(':focus-within,:hover')) hide();
      }, 12000);
    }
    function version() {
      if (!pending) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 6500);
        pending = fetch('/app-version.php', {cache:'no-store', signal:controller.signal})
          .then(async response => {
            // The server may be reachable during a partial rollout of the version endpoint.
            // Keep the manual refresh usable in that case.
            if (!response.ok) return null;
            const data = await response.json().catch(() => null);
            return /^[a-f0-9]{64}$/.test(data?.version) ? data.version : null;
          }).finally(() => { clearTimeout(timer); pending = null; });
      }
      return pending;
    }
    function deferUpdate() {
      clearTimeout(retry);
      if (!game || document.hidden || !available || available === dismissed) return;
      // No polling of the server while waiting for a round to finish.
      retry = setTimeout(() => safeToUpdate() ? check() : deferUpdate(), 15000);
    }
    async function check() {
      if (document.hidden || checking || refresh.disabled) return;
      checking = true;
      try {
        const current = await version();
        if (!current) return;
        if (!baseline) remember(current);
        if (current === baseline) {
          clearTimeout(retry);
          if (available || notice.dataset.error) {
            available = null;
            hide();
            labels();
          }
          return;
        }
        available = current;
        labels();
        if (current === dismissed || document.hidden) return;
        if (safeToUpdate()) {
          await reload(true);
        } else if (game || landing) {
          // Leave just the badge during play, including pauses and local duos.
          deferUpdate();
        } else if (notice.hidden) show();
      } catch { /* Keep the current page when offline. */ }
      finally { checking = false; }
    }
    function layoutLinks() {
      return [...document.querySelectorAll('link[rel="stylesheet"][href]')].filter(link => {
        const url = new URL(link.href);
        return url.origin === location.origin && !link.disabled &&
          (/^\/public\/css\/(bootstrap(?:\.min)?|custom|styles|ikamy-home)\.css$/.test(url.pathname) ||
           /^\/jeux\/.*\.css$/.test(url.pathname));
      });
    }
    async function checkLayout() {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        await Promise.all(layoutLinks().map(async link => {
          const response = await fetch(link.href, {cache:'no-cache', signal:controller.signal});
          if (response.status !== 200 || response.redirected ||
              !/^text\/css\b/i.test(response.headers.get('Content-Type') || '')) throw Error();
          const css = await response.text();
          // A CSS source map contains the selectors in its embedded source, too.
          if (!css.includes('}') || /^\s*[<{]/.test(css)) throw Error();
          if (isBootstrap(link) && !/\.sr-only\s*\{\s*position\s*:\s*absolute\b/.test(css)) throw Error();
        }));
      } finally {
        clearTimeout(timer);
        controller.abort();
      }
    }
    async function reload(automatic = false) {
      if (refresh.disabled) return;
      if (!automatic && game && inProgress() &&
          !confirm(tr('Rafraîchir peut interrompre la partie en cours. Continuer ?',
            'Refreshing may interrupt your current game. Continue?',
            'Atualizar pode interromper a partida atual. Continuar?'))) return;
      refresh.disabled = apply.disabled = true;
      if (gameButton) gameButton.disabled = true;
      let failure = '1';
      try {
        const target = automatic ? available : await version();
        if ('serviceWorker' in navigator) {
          const update = navigator.serviceWorker.getRegistration()
            .then(reg => reg?.update()).catch(() => {});
          await Promise.race([update, new Promise(resolve => setTimeout(resolve, 2000))]);
        }
        failure = 'style';
        await checkLayout();
        // A round can start while the service worker and styles are being fetched.
        if (automatic && !safeToUpdate()) {
          deferUpdate();
          return;
        }
        remember(target);
        location.reload();
      } catch {
        if (!automatic) show(failure);
      } finally {
        refresh.disabled = apply.disabled = false;
        if (gameButton) gameButton.disabled = false;
      }
    }
    refresh.onclick = apply.onclick = () => reload();
    later.onclick = hide;
    labels();
    function isBootstrap(link) {
      return /^\/public\/css\/bootstrap(?:\.min)?\.css$/.test(new URL(link.href).pathname);
    }
    function loaded(link) {
      // Chromium can expose a sheet object even when the request was aborted.
      try {
        if (!link.sheet?.cssRules.length) return false;
        return !nav || !isBootstrap(link) ||
          getComputedStyle(nav.closest('.navbar')).position === 'fixed';
      } catch { return false; }
    }
    // Recover a missing sheet on initial load as well, without restarting a game.
    for (const link of layoutLinks()) {
      if (loaded(link)) continue;
      const retry = new URL(link.href);
      if (isBootstrap(link)) retry.pathname = '/public/css/bootstrap.css';
      retry.searchParams.set('retry', Date.now());
      link.addEventListener('load', () => { if (!loaded(link)) show('style'); }, {once:true});
      link.addEventListener('error', () => show('style'), {once:true});
      link.href = retry.href;
    }
    document.addEventListener('game-language-change', labels);
    // Phone resumes often send all three events in quick succession.
    function resume() {
      clearTimeout(resumeTimer);
      if (!document.hidden) resumeTimer = setTimeout(check, 200);
    }
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('pageshow', resume);
    window.addEventListener('focus', resume);
    window.addEventListener('online', resume);
    setInterval(check, 5 * 60 * 1000);
    if (document.readyState === 'complete') resume();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
