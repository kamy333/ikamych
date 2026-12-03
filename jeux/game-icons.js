(() => {
  'use strict';

  window.setGameIcon = (control, icon, label) => {
    control.classList.add('game-icon-button');
    control.dataset.gameIcon = icon;
    control.setAttribute('aria-label', label);
  };

  document.addEventListener('DOMContentLoaded', () => {
    for (const link of document.querySelectorAll('a.back-to-games')) {
      window.setGameIcon(link, 'home', 'Retour aux jeux');
    }
    for (const control of document.querySelectorAll('[data-fullscreen-toggle]')) {
      window.setGameIcon(control, 'expand', 'Agrandir');
    }
    const restart = document.querySelector('button#restart');
    if (restart) window.setGameIcon(restart, 'restart', 'Recommencer');
  });
})();
