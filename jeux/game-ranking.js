(() => {
  'use strict';

  // Sort the displayed rows only. Their official ranks, replay links and the
  // set of games returned by the server stay the same.
  function key(cell, type) {
    if (type === 'date') {
      const time = cell.querySelector('time')?.dateTime;
      return time ? Date.parse(time) : null;
    }
    const value = cell.dataset.sortValue ?? cell.textContent.trim();
    if (value === '' || value === '—') return null;
    return type === 'number' ? Number(value) : value;
  }

  window.mountGameRankings = root => {
    const lang = document.querySelector('.game-club[lang]')?.lang ?? window.gameLanguage?.current ?? document.documentElement.lang;
    const collator = new Intl.Collator(lang, {numeric: true, sensitivity: 'base'});
    const tr = (fr, en, pt) => lang === 'pt-BR' ? pt : lang === 'en' ? en : fr;
    const nextAction = ascending => ascending
      ? tr('Trier par ordre décroissant', 'Sort descending', 'Ordenar em ordem decrescente')
      : tr('Trier par ordre croissant', 'Sort ascending', 'Ordenar em ordem crescente');

    for (const table of root.querySelectorAll('.game-club-table table')) {
      if (!table.tHead || !table.tBodies.length || table.querySelector('.game-sort')) continue;
      const headers = Array.from(table.tHead.rows[0].cells);
      const body = table.tBodies[0];
      const rows = Array.from(body.rows);
      const update = () => {
        for (const header of headers) {
          const button = header.querySelector('.game-sort');
          const action = nextAction(header.getAttribute('aria-sort') === 'ascending');
          button.title = action;
          button.setAttribute('aria-label', button.dataset.label + ' · ' + action);
        }
      };
      for (const header of headers) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'game-sort';
        button.dataset.ikSafe = '';
        button.translate = false;
        // Comparison headers keep the link that opens the corresponding game.
        const link = header.querySelector('a');
        button.dataset.label = (link ?? header).textContent.trim();
        if (!link) button.append(...header.childNodes);
        button.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 14 18" aria-hidden="true"><path d="M2 7 7 2l5 5"/><path d="m2 11 5 5 5-5"/></svg>');
        header.append(button);
        button.addEventListener('click', () => {
          const ascending = header.getAttribute('aria-sort') !== 'ascending';
          const values = rows.map(row => ({row, value: key(row.cells[header.cellIndex], header.dataset.sort)}));
          values.sort((a, b) => {
            if (a.value === null || b.value === null) return Number(a.value === null) - Number(b.value === null);
            const order = typeof a.value === 'number' ? a.value - b.value : collator.compare(a.value, b.value);
            return ascending ? order : -order;
          });
          body.append(...values.map(item => item.row));
          for (const other of headers) other.removeAttribute('aria-sort');
          header.setAttribute('aria-sort', ascending ? 'ascending' : 'descending');
          update();
        });
      }
      update();
    }

    const directory = root.querySelector('.game-club-directory');
    if (directory && !directory.parentElement.querySelector('.game-name-sort')) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ikamy-button ikamy-button--quiet game-name-sort';
      const names = Array.from(directory.children);
      let ascending = true;
      function sortNames() {
        names.sort((a,b) => collator.compare(a.textContent.trim(), b.textContent.trim()) * (ascending ? 1 : -1));
        directory.append(...names);
        button.textContent = tr('Nom', 'Name', 'Nome') + (ascending ? ' ↑' : ' ↓');
        button.title = nextAction(ascending);
        button.setAttribute('aria-label', button.textContent + ' · ' + button.title);
      }
      button.onclick = () => { ascending = !ascending; sortNames(); };
      directory.before(button);
      sortNames();
    }
  };
})();
