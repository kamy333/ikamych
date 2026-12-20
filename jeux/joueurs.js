(() => {
  'use strict';

  window.mountGameRankings(document);
  const dialogTriggers = document.querySelectorAll('[data-game-dialog]');
  const openDialog = dialog => {
    if (dialog instanceof HTMLDialogElement && !dialog.open) dialog.showModal();
  };
  for (const trigger of dialogTriggers) {
    const dialog = document.getElementById(trigger.dataset.gameDialog);
    trigger.addEventListener('click', () => {
      openDialog(dialog);
      if (trigger.dataset.gameFocus) document.getElementById(trigger.dataset.gameFocus)?.focus();
    });
  }
  for (const dialog of document.querySelectorAll('.game-club-dialog')) {
    dialog.addEventListener('close', () => {
      if (location.hash === '#' + dialog.id) history.replaceState(history.state, '', location.pathname + location.search);
    });
  }
  openDialog(document.getElementById(location.hash.slice(1)));
  const login = document.querySelector('[data-game-login]');
  if (login) window.setupGameLogin(login);
  const playerPicker = document.querySelector('#game-player-pick');
  if (playerPicker) {
    playerPicker.form.querySelector('[type="submit"]').hidden = true;
    playerPicker.addEventListener('change', () => playerPicker.form.requestSubmit());
  }
  for (const rankingFilter of document.querySelectorAll('[data-game-ranking-filter]')) {
    rankingFilter.querySelector('[type="submit"]').hidden = true;
    rankingFilter.addEventListener('change', event => {
      if (event.target.matches('select, input[type="date"]')) rankingFilter.requestSubmit();
    });
  }

  const activation = document.querySelector('#activation');
  const confirmation = document.querySelector('#game-confirmation');
  const password = document.querySelector('#game-new-password');
  if (activation) {
    const form = activation.querySelector('#game-activate');
    const invite = form.elements.namedItem('invite');
    const nickname = form.elements.namedItem('username');
    const status = activation.querySelector('#game-invitation-status');
    const previousError = activation.querySelector('#activation-error');
    const confirmPassword = () => {
      confirmation.setCustomValidity(confirmation.value && confirmation.value !== password.value
        ? (document.documentElement.lang === 'en' ? 'Enter the same password twice.' : 'Saisis deux fois le même mot de passe.')
        : '');
    };

    async function openInvitation() {
      const incoming = location.hash.match(/^#activation=([a-f0-9]{64})$/)?.[1];
      const token = incoming ?? (location.hash === '#activation' ? history.state?.gameInvitation : null);
      if (!token || (!incoming && (!form.hidden || previousError))) return;

      history.replaceState({...history.state, gameInvitation: token}, '', '#activation');
      activation.hidden = false;
      form.hidden = true;
      if (previousError) previousError.hidden = true;
      invite.value = token;
      nickname.value = password.value = confirmation.value = '';
      confirmPassword();
      status.textContent = status.dataset.loading;
      status.hidden = false;
      activation.scrollIntoView({block: 'start'});

      try {
        const response = await fetch(form.getAttribute('action'), {
          method: 'POST',
          body: new URLSearchParams({action: 'invitation-profile', csrf: form.elements.namedItem('csrf').value, invite: token})
        });
        if (invite.value !== token) return;
        if (response.status === 404) {
          status.textContent = status.dataset.invalid;
          return;
        }
        if (!response.ok) throw new Error('Invitation could not be checked');
        const profile = await response.json();
        if (invite.value !== token) return;
        nickname.value = profile.nickname;
        status.hidden = true;
        form.hidden = false;
        if (location.hash === '#activation') password.focus({preventScroll: true});
      } catch {
        if (invite.value === token) status.textContent = status.dataset.error;
      }
    }

    password.addEventListener('input', confirmPassword);
    confirmation.addEventListener('input', confirmPassword);
    window.addEventListener('hashchange', openInvitation);
    openInvitation();
  }

  const copy = document.querySelector('#game-invite-copy');
  copy?.addEventListener('click', async () => {
    const message = document.querySelector('#game-invite-message');
    const status = document.querySelector('#game-invite-status');
    let copied = false;
    try {
      await navigator.clipboard.writeText(message.value);
      copied = true;
    } catch {
      message.focus();
      message.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        // Leave the text selected for manual copying.
      }
    }
    status.textContent = copied ? status.dataset.copied : status.dataset.manual;
  });
})();
