(() => {
  'use strict';

  const link = document.querySelector('.navbar-nav .ikamy-games-link');
  if (!link) return;
  const header = link.closest('.navbar').querySelector('.navbar-header');
  const toggle = header.querySelector('.navbar-toggle');
  const shortcut = link.cloneNode(true);
  shortcut.classList.add('ikamy-games-shortcut');
  shortcut.hidden = true;
  header.append(shortcut);
  const label = link.textContent;
  let previous = 0;

  function placeShortcut() {
    shortcut.hidden = !previous || !toggle.offsetWidth;
  }

  function show(count) {
    if (count === previous) return;
    previous = count;
    const description = link.lang === 'fr'
      ? (count === 1 ? '1 joueur en direct' : count + ' joueurs en direct')
      : (count === 1 ? '1 player live' : count + ' players live');
    for (const target of [link, shortcut]) {
      const badge = target.querySelector('.ikamy-live-count');
      badge.textContent = count ? String(count) : '';
      badge.hidden = !count;
      if (count) {
        target.title = description;
        target.setAttribute('aria-label', label + ' · ' + description);
      } else {
        target.removeAttribute('title');
        target.removeAttribute('aria-label');
      }
    }
    placeShortcut();
  }

  new ResizeObserver(placeShortcut).observe(toggle);
  // The games page already receives the visible streams every two seconds.
  if (document.querySelector('[data-game-live="all"]')) {
    document.addEventListener('game-live-count', event => show(event.detail));
    return;
  }

  let timer, pending;
  async function refresh() {
    clearTimeout(timer);
    pending?.abort();
    if (document.hidden) return;
    const controller = pending = new AbortController();
    let delay = 3000;
    try {
      const reply = await fetch('/jeux/compteur-direct.php', {
        cache: 'no-store', signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5000)])
      });
      if (!reply.ok) throw new Error('Count unavailable');
      const {count} = await reply.json();
      if (!Number.isSafeInteger(count) || count < 0) throw new Error('Invalid count');
      if (!controller.signal.aborted) show(count);
    } catch {
      if (controller.signal.aborted) return;
      show(0);
      delay = 15000;
    }
    if (!controller.signal.aborted) timer = setTimeout(refresh, delay);
  }
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('online', refresh);
  refresh();
})();
