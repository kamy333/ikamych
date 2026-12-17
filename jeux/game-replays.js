(() => {
  'use strict';

  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[data-game-replay]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (typeof HTMLDialogElement === 'undefined') return;

    const url = new URL(link.href);
    if (url.origin !== location.origin || !['/jeux/pacman/', '/jeux/pluie-de-calculs/', '/jeux/port-azur/', '/jeux/riviera-rush/', '/jeux/la-chute-des-lettres/', '/jeux/mot-mystere/', '/jeux/embouteillage/', '/jeux/coffre-secret/'].includes(url.pathname) || !url.searchParams.has('replay')) return;
    event.preventDefault();
    url.searchParams.set('embed', '1');

    const dialog = document.createElement('dialog');
    dialog.className = 'game-dialog game-replay-dialog';
    dialog.setAttribute('aria-labelledby', 'game-replay-dialog-title');
    dialog.innerHTML = '<div class="game-dialog-header"><h2 id="game-replay-dialog-title"></h2>' +
      '<form method="dialog"><button type="submit" class="game-dialog-close" autofocus>×</button></form></div>';
    const label = link.getAttribute('aria-label');
    dialog.querySelector('h2').textContent = label;
    dialog.querySelector('button').setAttribute('aria-label', link.dataset.closeLabel);

    const frame = document.createElement('iframe');
    frame.className = 'game-replay-frame';
    frame.title = label;
    frame.addEventListener('load', () => {
      frame.contentWindow?.addEventListener('keydown', event => {
        if (event.key === 'Escape') dialog.close();
      });
    });
    frame.src = url.href;
    dialog.append(frame);
    dialog.addEventListener('keydown', event => event.stopPropagation());
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (link.isConnected) link.focus({preventScroll: true});
    }, {once: true});
    document.body.append(dialog);
    dialog.showModal();
  });
})();
