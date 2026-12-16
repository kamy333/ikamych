(() => {
  'use strict';

  const rules = window.solitaireRules;
  const language = window.gameLanguage;
  const storageKey = 'ikamy.solitaire.v1';
  const drawPreference = 'ikamy.solitaire.draw-count';
  const deviceStorage = window.ikamyGame?.deviceStorage;
  const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R'];
  const englishRanks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const pipLayouts = [
    [[1, 4]],
    [[1, 0], [1, 8]],
    [[1, 0], [1, 4], [1, 8]],
    [[0, 0], [2, 0], [0, 8], [2, 8]],
    [[0, 0], [2, 0], [1, 4], [0, 8], [2, 8]],
    [[0, 0], [2, 0], [0, 4], [2, 4], [0, 8], [2, 8]],
    [[0, 0], [2, 0], [1, 2], [0, 4], [2, 4], [0, 8], [2, 8]],
    [[0, 0], [2, 0], [1, 2], [0, 4], [2, 4], [1, 6], [0, 8], [2, 8]],
    [[0, 0], [2, 0], [0, 2.67], [2, 2.67], [1, 4], [0, 5.33], [2, 5.33], [0, 8], [2, 8]],
    [[0, 0], [2, 0], [1, 1.33], [0, 2.67], [2, 2.67], [0, 5.33], [2, 5.33], [1, 6.67], [0, 8], [2, 8]],
  ];
  const suitNames = { fr: ['Pique', 'Cœur', 'Trèfle', 'Carreau'], en: ['Spades', 'Hearts', 'Clubs', 'Diamonds'],
    'pt-BR': ['Espadas', 'Copas', 'Paus', 'Ouros'] };
  const byId = id => document.getElementById(id);
  const board = byId('board');
  const gameTable = board.closest('.game-table');
  const stock = byId('stock');
  const waste = byId('waste');
  const wastePreview = byId('waste-preview');
  const foundations = byId('foundations');
  const tableau = byId('tableau');
  const drawSetting = byId('draw-count');
  const undo = byId('undo');
  const hint = byId('hint');
  const solve = byId('solve');
  const playSolution = byId('play-solution');
  const stopSolution = byId('stop-solution');
  const message = byId('message');
  let deck;
  let rounds = [];
  let actions = [];
  let drawCount = 1;
  let legacyDraw;
  let elapsed = 0;
  let startedAt = null;
  let selected = null;
  let suggested = null;
  let worker;
  let solution;
  let playback;
  let dragging = false;
  let fitFrame = 0;
  const state = () => rounds.at(-1);

  // Never serialize the deck, concealed cards, previous moves or the solver.
  function visibleTable() {
    const { stock, waste, foundations, columns, score } = state();
    return {
      stock: stock.length, waste: waste.slice(-drawCount), foundations, score,
      columns: columns.map(({down, cards}) => [down, ...cards.slice(down)]),
      draw: drawCount, moves: actions.length, seconds: seconds()
    };
  }

  if (window.GameLive?.watch(data => {
    drawCount = data.draw;
    elapsed = data.seconds;
    rounds = [{
      stock: Array(data.stock), waste: data.waste, score: data.score, foundations: data.foundations,
      columns: data.columns.map(([down, ...visible]) => ({down, cards: [...Array(down), ...visible]}))
    }];
    render(null, data.moves);
  })) {
    window.addEventListener('resize', scheduleBoardFit);
    return;
  }
  const live = window.GameLive?.share(visibleTable);
  let sharingRound = false;
  function publishMove() {
    sharingRound = !rules.won(state());
    live?.update(sharingRound ? 'playing' : 'finished');
  }

  function announce(text) {
    language.write(message, text);
  }

  function useDeal(cards, count) {
    deck = cards;
    drawCount = count;
    rounds = [rules.deal(deck)];
    actions = [];
    elapsed = 0;
    startedAt = null;
    selected = null;
    suggested = null;
  }

  function seconds() {
    return elapsed + (startedAt === null ? 0 : Math.floor((performance.now() - startedAt) / 1000));
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ deck, drawCount, nextDraw: legacyDraw, actions, elapsed: seconds() }));
    } catch { /* The current game still works if browser storage is unavailable. */ }
  }

  function restore() {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey));
      if (data?.deck?.length !== 52 || new Set(data.deck).size !== 52 ||
          !data.deck.every(card => Number.isInteger(card) && card >= 0 && card < 52) ||
          ![1, 3].includes(data.drawCount) || !Array.isArray(data.actions)) return false;
      useDeal(data.deck, data.drawCount);
      for (const action of data.actions) {
        const next = rules.apply(state(), action, drawCount);
        if (!next) return false;
        rounds.push(next);
        actions.push(action);
      }
      if ([1, 3].includes(data.nextDraw)) legacyDraw = data.nextDraw;
      elapsed = Number.isSafeInteger(data.elapsed) && data.elapsed > 0 ? data.elapsed : 0;
      if (actions.length && !rules.won(state())) startedAt = performance.now();
      if (rules.won(state())) announce('Tu as rangé les 52 cartes. Partie gagnée !');
      else if (actions.length) announce('Partie restaurée.');
      return true;
    } catch {
      return false;
    }
  }

  function loadDrawPreference() {
    let choice;
    try { choice = (deviceStorage ?? localStorage).getItem(drawPreference); } catch {}
    drawSetting.value = choice === '1' || choice === '3' ? choice : String(legacyDraw ?? 1);
  }

  function locationOf(element) {
    return { zone: element.dataset.zone, index: +element.dataset.index, row: +element.dataset.row };
  }

  function sameLocation(first, second, includeRow = false) {
    return Boolean(first && second && first.zone === second.zone && first.index === second.index && (!includeRow || first.row === second.row));
  }

  function rankLetter(rank) {
    const letters = language.current === 'en' ? englishRanks : ranks;
    return letters[rank - 1];
  }

  function shortName(card) {
    return `${rankLetter(rules.rank(card))}${rules.suits[rules.suit(card)]}`;
  }

  function cardLabel(card) {
    return `${rankLetter(rules.rank(card))} · ${suitNames[language.current][rules.suit(card)]}`;
  }

  function button(zone, index, row = -1) {
    const element = document.createElement('button');
    element.type = 'button';
    element.dataset.zone = zone;
    element.dataset.index = index;
    element.dataset.row = row;
    return element;
  }

  function label(element, text) {
    element.setAttribute('aria-label', text);
  }

  function face(card, zone, index, row) {
    const element = zone ? button(zone, index, row) : document.createElement('div');
    const rank = rules.rank(card);
    const letter = rankLetter(rank);
    const symbol = rules.suits[rules.suit(card)] + '\uFE0E';
    element.className = 'card face';
    element.classList.toggle('red', rules.color(card) === 1);
    element.draggable = Boolean(zone);
    if (zone) label(element, cardLabel(card));
    else element.setAttribute('aria-hidden', 'true');
    const corner = document.createElement('span');
    corner.className = 'corner';
    corner.setAttribute('aria-hidden', 'true');
    const suitMark = document.createElement('span');
    suitMark.className = 'suit-mark';
    suitMark.textContent = symbol;
    corner.append(letter, suitMark);
    const mirrored = corner.cloneNode(true);
    mirrored.classList.add('corner-mirrored');
    const artwork = document.createElement('span');
    artwork.setAttribute('aria-hidden', 'true');
    if (rank <= 10) {
      artwork.className = 'pips';
      artwork.classList.toggle('ace', rank === 1);
      artwork.classList.toggle('pips-dense', rank >= 9);
      for (const [column, line] of pipLayouts[rank - 1]) {
        const pip = suitMark.cloneNode(true);
        pip.style.setProperty('--pip-column', column);
        pip.style.setProperty('--pip-line', line);
        pip.classList.toggle('pip-reversed', line > 4);
        artwork.append(pip);
      }
    } else {
      artwork.className = 'court-art';
      artwork.dataset.court = rank;
    }
    element.append(corner, artwork, mirrored);
    return element;
  }

  function slot(zone, index, symbol, name) {
    const element = button(zone, index);
    element.className = 'card slot';
    const glyph = document.createElement('span');
    glyph.setAttribute('aria-hidden', 'true');
    glyph.textContent = symbol;
    element.append(glyph);
    label(element, name);
    return element;
  }

  function cardBack() {
    const element = document.createElement('div');
    element.className = 'card back';
    element.setAttribute('aria-hidden', 'true');
    return element;
  }

  function drawTableau() {
    let longestSpread = 0;
    const columns = state().columns.map(({ down, cards }, index) => {
      const column = document.createElement('div');
      column.className = 'column';
      column.setAttribute('role', 'group');
      label(column, `Colonne ${index + 1}`);
      column.dataset.column = index;
      const spread = Math.max(0, cards.length - down - 1);
      longestSpread = Math.max(longestSpread, spread);
      column.style.setProperty('--down', down);
      column.style.setProperty('--up', spread);
      if (!cards.length) {
        column.append(slot('tableau', index, '◇', `Colonne ${index + 1} vide`));
        return column;
      }
      cards.forEach((card, row) => {
        const item = row < down ? cardBack() : face(card, 'tableau', index, row);
        item.style.top = `calc(${Math.min(down, row)} * var(--overlap-down) + ${Math.max(0, row - down)} * var(--overlap-up))`;
        column.append(item);
      });
      return column;
    });
    board.style.setProperty('--longest-spread', longestSpread);
    tableau.replaceChildren(...columns);
    scheduleBoardFit();
  }

  function scheduleBoardFit() {
    if (fitFrame) return;
    fitFrame = requestAnimationFrame(() => {
      fitFrame = 0;
      const bottomSpace = parseFloat(getComputedStyle(gameTable).paddingBottom) + 8;
      const pageLimit = document.documentElement.clientHeight - bottomSpace;
      const availableAt = element => {
        const pageTop = element.getBoundingClientRect().top + window.scrollY;
        return Math.max(0, Math.floor(pageLimit - pageTop));
      };
      // First fit the cards, then measure the height left below the stock and foundations.
      board.style.setProperty('--board-room', `${availableAt(board)}px`);
      board.style.setProperty('--tableau-room', `${availableAt(tableau)}px`);
    });
  }

  function buttonsOnBoard() {
    return [...board.querySelectorAll('button[data-zone]')].filter(element => !element.disabled);
  }

  function paintSelection() {
    for (const element of buttonsOnBoard()) {
      if (element === stock) {
        element.toggleAttribute('data-hint', Boolean(suggested?.stock));
        continue;
      }
      const location = locationOf(element);
      const moving = selected && location.zone === 'tableau' && sameLocation(location, selected) && location.row >= selected.row;
      const picked = selected && sameLocation(location, selected, true);
      const last = location.zone !== 'tableau' || !element.nextElementSibling;
      const legal = selected && last && rules.canMove(state(), selected, location);
      const hintSource = sameLocation(location, suggested?.from, true);
      const hintTarget = last && sameLocation(location, suggested?.to);
      element.toggleAttribute('data-selected', Boolean(picked || moving));
      element.toggleAttribute('data-target', Boolean(legal));
      element.toggleAttribute('data-hint', hintSource || hintTarget);
      element.toggleAttribute('data-hint-source', hintSource);
      element.toggleAttribute('data-hint-target', hintTarget);
      if (element.classList.contains('face')) element.setAttribute('aria-pressed', String(Boolean(picked)));
    }
  }

  function updateTime() {
    const total = seconds();
    byId('time').textContent = `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  }

  function drawWaste(discarded) {
    if (!discarded.length) {
      const empty = slot('waste', 0, '–', 'Défausse vide');
      empty.disabled = true;
      waste.replaceChildren(empty);
      return;
    }

    const visible = discarded.slice(-drawCount);
    const covered = visible.slice(0, -1);
    const cards = covered.map(card => {
      const peek = face(card);
      peek.classList.add('waste-peek');
      return peek;
    });
    const topCard = face(rules.top(visible), 'waste', 0, -1);
    if (covered.length) {
      language.write(wastePreview, `En dessous, de gauche à droite : ${covered.map(cardLabel).join(', ')}.`);
      topCard.setAttribute('aria-describedby', wastePreview.id);
    }
    cards.push(topCard);
    cards.forEach((card, index) => card.style.setProperty('--waste-index', index));
    waste.replaceChildren(...cards);
  }

  function render(preferredFocus, moves = actions.length) {
    const hadFocus = board.contains(document.activeElement);
    const oldFocus = hadFocus ? locationOf(document.activeElement) : null;
    const { stock: remaining, waste: discarded } = state();
    stock.className = remaining.length ? 'card back' : 'card slot';
    stock.textContent = remaining.length ? '' : '↻';
    stock.dataset.drawCount = `×${drawCount}`;
    stock.disabled = !remaining.length && !discarded.length;
    stock.removeAttribute('data-hint');
    label(stock, remaining.length ? (drawCount === 3 ? 'Piocher jusqu’à trois cartes' : 'Piocher une carte') : 'Retourner la pioche');
    language.write(byId('stock-label'), `Pioche · ${remaining.length}`);
    drawWaste(discarded);

    const foundationSlots = rules.suits.map((symbol, index) => {
      const card = rules.foundationCard(state(), index);
      return card === undefined
        ? slot('foundation', index, symbol, suitNames[language.current][index])
        : face(card, 'foundation', index, -1);
    });
    const foundationLabel = document.createElement('span');
    foundationLabel.className = 'pile-label';
    foundationLabel.setAttribute('aria-hidden', 'true');
    foundationLabel.textContent = 'Fondations';
    foundations.replaceChildren(...foundationSlots, foundationLabel);
    drawTableau();
    byId('score').textContent = String(state().score);
    byId('moves').textContent = String(moves);
    undo.disabled = !actions.length;
    hint.disabled = rules.won(state());
    solve.disabled = rules.won(state());
    updateTime();
    paintSelection();
    if (hadFocus) {
      const buttons = buttonsOnBoard();
      const target = preferredFocus ?? oldFocus;
      const matching = buttons.filter(element => sameLocation(locationOf(element), target));
      const exact = matching.find(element => locationOf(element).row === target.row);
      (exact ?? matching.at(-1) ?? buttons[0])?.focus({ preventScroll: true });
    }
  }

  function cancelSolver() {
    if (worker) worker.terminate();
    worker = null;
    if (playback) clearInterval(playback);
    playback = null;
    solution = null;
    playSolution.hidden = true;
    stopSolution.hidden = true;
  }

  function commit(action, automated = false) {
    const next = rules.apply(state(), action, drawCount);
    if (!next) return false;
    if (!automated) cancelSolver();
    rounds.push(next);
    actions.push(action);
    selected = null;
    suggested = null;
    if (startedAt === null) startedAt = performance.now();
    if (rules.won(next)) {
      elapsed = seconds();
      startedAt = null;
      const moveFocus = document.activeElement === stopSolution;
      cancelSolver();
      if (moveFocus) byId('new-game').focus({ preventScroll: true });
      announce('Tu as rangé les 52 cartes. Partie gagnée !');
    } else if (!automated && !action.stock) {
      announce(action.to.zone === 'foundation' ? 'Carte déplacée vers une fondation.' : 'Carte déplacée.');
    } else if (!automated) {
      announce('Clique sur une carte pour la déplacer. Pour choisir sa destination, fais-la glisser.');
    }
    save();
    render(action.to);
    publishMove();
    return true;
  }

  function pick(location) {
    if (playback || worker) cancelSolver();
    if (sameLocation(selected, location, true)) {
      selected = null;
      suggested = null;
      paintSelection();
      return;
    }
    if (selected && commit({ from: selected, to: location })) return;
    if (!rules.sourceCards(state(), location).length) {
      if (selected) announce('Ce déplacement est impossible.');
      return;
    }
    // A face-up card can be picked even if the previous selection could not be moved there.
    selected = location;
    suggested = null;
    paintSelection();
    announce(board.querySelector('[data-target]') ? 'Dépose la carte sur un emplacement surligné.' : 'Aucun emplacement disponible pour cette carte.');
  }

  function showHint() {
    cancelSolver();
    selected = null;
    const past = new Set(rounds.map(rules.key));
    suggested = rules.moves(state()).find(move => !past.has(rules.key(rules.apply(state(), move, drawCount))));
    if (!suggested) {
      announce('Aucun nouveau coup trouvé. Tu peux annuler un coup ou demander une solution.');
    } else if (suggested.stock) {
      if (!state().stock.length) announce('Indice : retourne la pioche.');
      else announce(drawCount === 3 ? 'Indice : pioche jusqu’à trois cartes.' : 'Indice : pioche une carte.');
    } else {
      const { from, to } = suggested;
      const moving = shortName(rules.sourceCards(state(), from)[0]);
      const target = to.zone === 'foundation' ? suitNames[language.current][to.index]
        : language.translate(`Colonne ${to.index + 1}`);
      announce(sameLocation(rules.automaticDestination(state(), from), to)
        ? `Indice : ${moving} → ${target}.`
        : `Indice : ${moving} → ${target}. Fais glisser la carte pour suivre cet indice.`);
    }
    paintSelection();
  }

  function findSolution() {
    cancelSolver();
    selected = null;
    suggested = null;
    paintSelection();
    try {
      worker = new Worker('solver.js?v=1');
    } catch {
      announce('La solution est indisponible.');
      return;
    }
    stopSolution.hidden = false;
    announce('Recherche d’une solution…');
    worker.onmessage = ({ data }) => {
      cancelSolver();
      if (!data?.length) {
        announce('Aucune solution trouvée depuis cette position. Tu peux annuler un coup ou recommencer.');
        return;
      }
      solution = data;
      playSolution.hidden = false;
      announce(`Solution trouvée en ${data.length} coups.`);
      if (document.activeElement === solve) playSolution.focus({ preventScroll: true });
    };
    worker.onerror = () => {
      cancelSolver();
      announce('La solution est indisponible.');
    };
    worker.postMessage({ state: state(), drawCount });
  }

  function startSolution() {
    if (!solution) return;
    const plan = solution;
    let step = 0;
    playSolution.hidden = true;
    stopSolution.hidden = false;
    stopSolution.focus({ preventScroll: true });
    announce('Solution en cours…');
    playback = setInterval(() => {
      if (step >= plan.length || !commit(plan[step++], true)) {
        cancelSolver();
        announce('Aide arrêtée.');
        solve.focus({ preventScroll: true });
      }
    }, 185);
  }

  function reset(fresh) {
    sharingRound = false;
    live?.reset();
    cancelSolver();
    useDeal(fresh ? rules.shuffledDeck() : deck, fresh ? +drawSetting.value : drawCount);
    announce(fresh ? 'Nouvelle donne prête.' : 'Même donne, reprise depuis le début.');
    save();
    render();
  }

  function undoMove() {
    if (!actions.length) return;
    cancelSolver();
    const wasWon = rules.won(state());
    rounds.pop();
    actions.pop();
    if (wasWon) startedAt = performance.now();
    selected = null;
    suggested = null;
    announce('Dernier coup annulé.');
    publishMove();
    save();
    render();
  }

  function dropLocation(target) {
    const element = target.closest('button[data-zone]');
    if (element) return locationOf(element);
    const column = target.closest('[data-column]');
    return column ? { zone: 'tableau', index: +column.dataset.column, row: -1 } : null;
  }

  board.addEventListener('click', event => {
    const location = dropLocation(event.target);
    if (!location || dragging) return;
    if (location.zone === 'stock') {
      commit({ stock: true });
    } else if (selected) {
      pick(location);
    } else if (event.target.closest('.face') && location.zone !== 'foundation') {
      if (playback || worker) cancelSolver();
      const to = rules.automaticDestination(state(), location);
      if (to) commit({ from: location, to });
      else announce('Aucun emplacement disponible pour cette carte.');
    }
  });

  board.addEventListener('dragstart', event => {
    const element = event.target.closest('.face');
    if (!element) return;
    if (playback || worker) cancelSolver();
    dragging = true;
    selected = locationOf(element);
    suggested = null;
    event.dataTransfer.setData('text/plain', element.getAttribute('aria-label'));
    event.dataTransfer.effectAllowed = 'move';
    paintSelection();
  });

  board.addEventListener('dragover', event => {
    const location = dropLocation(event.target);
    if (dragging && selected && location && rules.canMove(state(), selected, location)) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
    }
  });

  board.addEventListener('drop', event => {
    const to = dropLocation(event.target);
    if (!dragging || !selected || !to) return;
    event.preventDefault();
    if (commit({ from: selected, to })) dragging = false;
  });

  board.addEventListener('dragend', () => {
    if (!dragging) return;
    dragging = false;
    selected = null;
    paintSelection();
  });

  board.addEventListener('keydown', event => {
    const buttons = buttonsOnBoard();
    const current = buttons.indexOf(event.target);
    if (current < 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const from = locationOf(event.target);
    if ((event.key === 'Enter' || event.key === ' ') && event.target !== stock) {
      event.preventDefault();
      if (!event.repeat) pick(from);
      return;
    }
    const column = from.zone === 'tableau'
      ? buttons.filter(element => sameLocation(locationOf(element), from)) : [];
    const vertical = column.indexOf(event.target);
    let destination;
    switch (event.key) {
      case 'ArrowLeft': destination = buttons[current - 1]; break;
      case 'ArrowRight': destination = buttons[current + 1]; break;
      case 'ArrowUp': destination = column[vertical - 1] ?? buttons.find(element => locationOf(element).zone !== 'tableau'); break;
      case 'ArrowDown': destination = column[vertical + 1] ?? buttons.find(element => locationOf(element).zone === 'tableau'); break;
      default: return;
    }
    event.preventDefault();
    destination?.focus();
  });

  byId('new-game').addEventListener('click', () => reset(true));
  byId('restart').addEventListener('click', () => reset(false));
  undo.addEventListener('click', undoMove);
  hint.addEventListener('click', showHint);
  solve.addEventListener('click', findSolution);
  playSolution.addEventListener('click', startSolution);
  stopSolution.addEventListener('click', () => {
    cancelSolver();
    announce('Aide arrêtée.');
    solve.focus({ preventScroll: true });
  });
  drawSetting.addEventListener('change', () => {
    try { (deviceStorage ?? localStorage).setItem(drawPreference, drawSetting.value); } catch {}
    announce('Le tirage choisi sera utilisé pour la prochaine nouvelle partie.');
    save();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && selected) {
      selected = null;
      paintSelection();
    }
  });
  document.addEventListener('game-language-change', () => {
    render();
    if (suggested) showHint();
  });
  window.addEventListener('pagehide', save);
  document.addEventListener('game-login-reload', save);
  function updateSharing() {
    if (sharingRound) live?.update(document.hidden || document.querySelector('.game-window[open]') ? 'paused' : 'playing');
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) save();
    updateSharing();
  });
  document.addEventListener('game-window-open', () => {
    if (sharingRound) live?.update('paused');
  });
  document.addEventListener('close', event => {
    if (event.target.matches('.game-window')) updateSharing();
  }, true);

  document.addEventListener('game-player-changed', () => {
    sharingRound = false;
    cancelSolver();
    loadDrawPreference();
    save();
  });
  const restored = restore();
  loadDrawPreference();
  if (!restored) useDeal(rules.shuffledDeck(), +drawSetting.value);
  save();
  render();
  const fitObserver = new ResizeObserver(scheduleBoardFit);
  for (const region of [document.querySelector('.game-header'), gameTable.querySelector('.toolbar'),
    gameTable.querySelector('.feedback'), board.querySelector('.top-row')]) {
    fitObserver.observe(region);
  }
  window.addEventListener('resize', scheduleBoardFit);
  setInterval(updateTime, 500);
})();
