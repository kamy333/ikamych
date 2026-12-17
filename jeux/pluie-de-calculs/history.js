(() => {
  'use strict';
  if (window.GameLive?.spectating || new URLSearchParams(location.search).has('replay')) return;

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
  const filter = document.querySelector('#history-filter');
  const {row, describe} = window.RainLog;
  let filtered = [];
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
    const time = Date.now();
    queueWrite(async () => {
      const key = await reference;
      if (key === undefined) return;
      await transact('readwrite', store => {
        const request = store.get(key);
        request.onsuccess = () => {
          const entry = request.result;
          if (entry) store.put({ ...entry, kind, time }, key);
        };
        return request;
      }, databaseKey);
    });
  }

  function recordAttempt(answer, calculations) {
    add({ kind: 'wrong', answer, calculations });
  }

  function recordRound(recording, score, total, minutes) {
    return add({kind: 'round', recording, score, total, minutes});
  }

  function roundRow(entry, timestamp) {
    const item = document.createElement('li');
    item.dataset.kind = 'round';
    const title = document.createElement('strong');
    title.textContent = timestamp + ' · ' + (entry.minutes ? entry.minutes + ' min · ' : '') + entry.score + ' / ' + entry.total;
    const button = document.createElement('button');
    button.textContent = 'Bilan et relecture';
    button.addEventListener('click', () => window.rainReview.open(entry.recording));
    item.append(title, button);
    return item;
  }

  function showMore() {
    const dates = new Intl.DateTimeFormat(document.documentElement.lang, {dateStyle: 'short', timeStyle: 'medium'});
    const batch = filtered.slice(rendered, rendered + pageSize);
    for (const entry of batch) {
      const timestamp = dates.format(entry.time);
      list.append(entry.kind === 'round' ? roundRow(entry, timestamp) : row(entry, timestamp));
    }
    rendered += batch.length;
    more.hidden = rendered >= filtered.length;
  }

  function renderHistory(message = '') {
    filtered = entries.filter(({kind}) => filter.value === 'all' || filter.value === kind
      || (filter.value === 'errors' && (kind === 'missed' || kind === 'wrong')));
    rendered = 0;
    list.replaceChildren();
    scroll.scrollTop = 0;
    scroll.hidden = filtered.length === 0;
    download.disabled = clear.disabled = entries.length === 0;
    status.textContent = message || (entries.length === 0 ? 'Aucun calcul enregistré.' :
      scroll.hidden ? 'Aucun résultat pour ce filtre.' : '');
    showMore();
  }

  filter.addEventListener('change', () => renderHistory());

  async function open() {
    if (dialog.open) return;
    confirm.hidden = true;
    entries = [];
    renderHistory('Chargement de l’historique…');
    dialog.showModal();
    const scope = historyKey();
    try {
      await writes;
      const data = await transact('readonly', store => store.getAll(), scope);
      if (scope !== historyKey() || !dialog.open) return;
      entries = data.reverse().sort((a, b) => b.time - a.time);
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
    const dates = new Intl.DateTimeFormat(document.documentElement.lang, { dateStyle: 'short', timeStyle: 'medium' });
    const lines = entries.map(entry => {
      if (entry.kind === 'round') return [dates.format(entry.time), translate('Bilan de la partie'), entry.score + ' / ' + entry.total].join(' | ');
      const {mark, name, fields, context} = describe(entry);
      const values = fields.map(([label, value]) => translate(label) + ' → ' + translate(String(value)));
      if (context) values.push(translate('Calcul visé inconnu. Solutions à l’écran') + ' → ' + context);
      return [dates.format(entry.time), mark + ' ' + translate(name), ...values].join(' | ');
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
      document.dispatchEvent(new Event('rain-history-cleared'));
    }
    renderHistory(cleared ? 'Historique effacé.' : 'Impossible de vider l’historique.');
    document.querySelector('#close-history').focus();
  });

  window.pluieHistory = { recordDrop, resolveDrop, recordAttempt, recordRound, open };
})();
