(() => {
  'use strict';

  const link = document.querySelector('#group-invite-link');
  const copy = document.querySelector('#group-invite-copy');
  copy?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(link.value);
    } catch {
      link.select();
      if (!document.execCommand('copy')) return;
    }
    copy.textContent = copy.dataset.copied;
  });

  const open = document.querySelector('#group-sign-in');
  const panel = open ? window.createGameWindow('pacman', () => location.reload(), {personalLogin: true}) : null;
  open?.addEventListener('click', () => panel('connexion'));

  function showInvitation() {
    const incoming = location.hash.match(/^#rejoindre=([a-f0-9]{64})$/)?.[1];
    const invitation = incoming ?? (location.hash === '#invitation-groupe' ? history.state?.gameGroupInvitation : null);
    if (!invitation) return;
    if (incoming) history.replaceState({...history.state, gameGroupInvitation: invitation}, '', '#invitation-groupe');
    const card = document.querySelector('#invitation-groupe');
    if (!card) {
      panel?.('connexion');
      return;
    }
    card.querySelector('[name=invite]').value = invitation;
    card.hidden = false;
    card.scrollIntoView({block: 'start'});
  }
  window.addEventListener('hashchange', showInvitation);
  showInvitation();
})();
