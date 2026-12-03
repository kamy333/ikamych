(() => {
  'use strict';

  window.setupGameLogin = (form, submit) => {
    const nickname = form.elements.namedItem('nickname');
    const password = form.elements.namedItem('password');
    const button = form.querySelector('[type="submit"]');
    const translate = (english, french) => {
      const language = window.gameLanguage?.current ?? document.documentElement.lang;
      if (language === 'pt-BR') return window.gameLanguage.translate(english);
      return language === 'en' ? english : french;
    };
    let submitting = false;
    form.noValidate = true;

    function showError(field, message = '') {
      const error = document.getElementById(field.getAttribute('aria-describedby'));
      error.textContent = message;
      error.hidden = !message;
      if (message) field.setAttribute('aria-invalid', 'true');
      else field.removeAttribute('aria-invalid');
    }

    for (const field of [nickname, password]) {
      field.addEventListener('input', () => showError(field));
    }

    form.addEventListener('submit', async event => {
      const validName = /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._'’-]{1,27}$/u.test(nickname.value.trim());
      const hasPassword = password.value.length > 0;
      showError(nickname, validName ? '' : translate('Enter your nickname.', 'Saisis ton pseudo.'));
      showError(password, hasPassword ? '' : translate('Enter your password.', 'Saisis ton mot de passe.'));
      if (!validName || !hasPassword) {
        event.preventDefault();
        (validName ? password : nickname).focus();
        return;
      }
      if (!submit) return;
      event.preventDefault();
      if (submitting) return;
      submitting = true;
      button.disabled = true;
      try {
        await submit(new URLSearchParams(new FormData(form)));
      } catch (error) {
        showError(password, error.message);
        password.focus();
      } finally {
        submitting = false;
        button.disabled = false;
      }
    });
  };
})();
