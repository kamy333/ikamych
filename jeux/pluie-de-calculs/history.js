(() => {
  'use strict';

  const dialog = document.querySelector('#history-dialog');
  const list = document.querySelector('#history-list');
  const scroll = document.querySelector('#history-scroll');
  const status = document.querySelector('#history-status');
  const more = document.querySelector('#history-more');
  const download = document.querySelector('#history-download');
  const clear = document.querySelector('#history-clear');
  const confirm = document.querySelector('#history-confirm');
  const confirmClear = document.querySelector('#history-confirm-clear');
  const cancelClear = document.querySelector('#history-cancel-clear');
  const pageSize = 50;
  const outcomes = {
    correct: ['✓', 'Calcul réussi'],
    missed: ['✕', 'Goutte manquée'],
    wrong: ['✕', 'Réponse incorrecte'],
    pending: ['–', 'Sans réponse'],
  };
  const databases = new Map();
  let writes = Promise.resolve();
  let saveFailed = false;
  let entries = [];
  let rendered = 0;

  function historyKey() {
    const player = window.ikamyGame?.player;
    const revision = window.ikamyGame?.revision;
    return 'ikamy.pluie-de-calculs.history' + (player ? '.player.' + player.id + (revision ? '.r' + revision : '') : '');
  }

  function openDatabase(key) {
    if (!databases.has(key)) {
      databases.set(key, new Promise((resolve, reject) => {
        const request = indexedDB.open(key, 1);
        request.onupgradeneeded = () => request.result.createObjectStore('entries', { autoIncrement: true });
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(new Error('History database blocked'));
      }).catch(error => {
        databases.delete(key);
        throw error;
      }));
    }
    return databases.get(key);
  }

  async function transact(mode, operation, key = historyKey()) {
    const db = await openDatabase(key);
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('entries', mode);
      const request = operation(transaction.objectStore('entries'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  }

  function queueWrite(operation) {
    writes = writes.then(operation).catch(() => { saveFailed = true; });
    return writes;
  }

  function add(entry) {
    const key = historyKey();
    const record = { ...entry, time: Date.now() };
    return queueWrite(() => transact('readwrite', store => store.add(record), key));
  }

  function recordDrop(label, result) {
    return add({ kind: 'pending', label, result });
  }

  function resolveDrop(reference, kind) {
    const databaseKey = historyKey();
    queueWrite(async () => {
      const key = await reference;
      if (key === undefined) return;
      await transact('readwrite', store => {
        const request = store.get(key);
        request.onsuccess = () => {
          const entry = request.result;
          if (entry) store.put({ ...entry, kind }, key);
        };
        return request;
      }, databaseKey);
    });
  }

  function recordAttempt(answer, calculations) {
    add({ kind: 'wrong', answer, calculations });
  }

  function solution({ label, result }) {
    return `${label} = ${result}`;
  }

  function describe(entry) {
    if (entry.kind !== 'wrong') return [solution(entry)];
    const context = entry.calculations.map(solution).join(' · ');
    return [`Tu as répondu ${entry.answer}.`, context ? `Solutions des gouttes visibles — ${context}` : 'Aucun calcul à l’écran.'];
  }

  function showMore() {
    const batch = entries.slice(rendered, rendered + pageSize);
    const rows = batch.map(entry => {
      const [icon, label] = outcomes[entry.kind];
      const [title, detail] = describe(entry);
      const row = document.createElement('li');
      const mark = document.createElement('span');
      const content = document.createElement('div');
      const heading = document.createElement('strong');
      const description = document.createElement('small');
      row.dataset.kind = entry.kind;
      mark.setAttribute('aria-hidden', 'true');
      mark.textContent = icon;
      heading.textContent = title;
      description.textContent = label;
      content.append(heading, description);
      if (detail) {
        const context = document.createElement('small');
        context.textContent = detail;
        content.append(context);
      }
      row.append(mark, content);
      return row;
    });
    list.append(...rows);
    rendered += batch.length;
    more.hidden = rendered >= entries.length;
  }

  function renderHistory(message = '') {
    rendered = 0;
    list.replaceChildren();
    scroll.scrollTop = 0;
    scroll.hidden = entries.length === 0;
    download.disabled = scroll.hidden;
    clear.disabled = scroll.hidden;
    status.textContent = message || (entries.length === 0 ? 'Aucun calcul enregistré.' : '');
    showMore();
  }

  async function open() {
    if (dialog.open) return;
    confirm.hidden = true;
    entries = [];
    renderHistory('Chargement de l’historique…');
    dialog.showModal();
    try {
      await writes;
      entries = (await transact('readonly', store => store.getAll())).reverse();
      renderHistory(saveFailed ? 'Certains calculs n’ont pas pu être enregistrés.' : '');
    } catch {
      renderHistory('Impossible de lire l’historique dans ce navigateur.');
    }
  }

  function hideConfirmation() {
    confirm.hidden = true;
    clear.focus();
  }

  document.querySelector('#close-history').addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => {
    if (confirm.hidden) return;
    event.preventDefault();
    hideConfirmation();
  });
  more.addEventListener('click', () => {
    showMore();
    if (more.hidden) list.focus();
  });

  download.addEventListener('click', () => {
    const translate = window.gameLanguage?.translate ?? (text => text);
    const dates = new Intl.DateTimeFormat(document.documentElement.lang, { dateStyle: 'short', timeStyle: 'short' });
    const lines = entries.map(entry => {
      const [icon, label] = outcomes[entry.kind];
      return [dates.format(entry.time), `${icon} ${translate(label)}`, ...describe(entry).map(translate)].join(' | ');
    });
    const file = new Blob(['\ufeff', translate('Historique des calculs'), '\r\n\r\n', lines.join('\r\n'), '\r\n'], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pluie-de-calculs-historique.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  clear.addEventListener('click', () => {
    confirm.hidden = false;
    cancelClear.focus();
  });
  cancelClear.addEventListener('click', hideConfirmation);
  confirmClear.addEventListener('click', async () => {
    confirmClear.disabled = true;
    const cleared = await queueWrite(async () => {
      await transact('readwrite', store => store.clear());
      return true;
    });
    confirmClear.disabled = false;
    confirm.hidden = true;
    if (cleared) {
      entries = [];
      saveFailed = false;
    }
    renderHistory(cleared ? 'Historique effacé.' : 'Impossible de vider l’historique.');
    document.querySelector('#close-history').focus();
  });

  window.pluieHistory = { recordDrop, resolveDrop, recordAttempt, open };
})();
