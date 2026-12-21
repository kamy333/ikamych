(() => {
  'use strict';

  const rules = window.solitaireRules;
  const language = window.gameLanguage;
  const storageKey = 'ikamy.solitaire.v1'+(window.GameSave?.owner?'.'+GameSave.owner:'');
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
  // Restoring the deck does not start a broadcast.
  if (window.ikamyGame) window.ikamyGame.isPlaying = () =>
    dragging || !!playback || !!selected || (actions.length > 0 && !rules.won(state()));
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

  function restore(saved) {
    try {
      const data = saved??JSON.parse(localStorage.getItem(storageKey));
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
    byId('analyse').hidden = !window.Bilan?.review || !!window.GameLive?.spectating;
    byId('analyse').classList.toggle('review-ready', rules.won(state()));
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
    actions.push(automated ? { ...action, automated: true } : action);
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
      explainMouse();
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

  board.addEventListener('ikamy-pick', event => {
    const location = dropLocation(event.target);
    if (!location || dragging || !window.ikamyPointer?.enabled) return;
    if (location.zone === 'stock') commit({ stock: true });
    else pick(location);
  });
  board.addEventListener('click', event => {
    const location = dropLocation(event.target);
    if (!location || dragging) return;
    if (location.zone === 'stock') {
      commit({ stock: true });
    } else if (selected || event.pointerType === 'touch' || (!event.pointerType && matchMedia('(pointer:coarse)').matches)) {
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

  // A lesson gets its own stack of immutable positions. Only commit() changes the game.
  function reviewCards() {
    const { begin, pages, box, node, btn, dialog } = window.Bilan.review;
    const wasStarted = startedAt, priorElapsed = elapsed, startedReview = performance.now();
    if (wasStarted !== null) { elapsed = seconds(); startedAt = null; }
    if (worker || playback) { cancelSolver(); announce('Aide arrêtée.'); }

    dialog.addEventListener('close', () => {
      if (wasStarted !== null) { elapsed = priorElapsed; startedAt = wasStarted + performance.now() - startedReview; }
      updateSharing();
    }, { once: true });
    const name = card => ranks[rules.rank(card) - 1] + rules.suits[rules.suit(card)] + '\uFE0E';
    const spot = loc => loc.zone === 'tableau' ? 'colonne ' + (loc.index + 1)
      : loc.zone === 'waste' ? 'défausse' : 'fondation ' + rules.suits[loc.index] + '\uFE0E';
    function caption(s, action) {
      if (action.stock) {
        if (!s.stock.length) return 'Retourner la pioche';
        const count = Math.min(drawCount, s.stock.length);
        return 'Piocher ' + count + (count === 1 ? ' carte' : ' cartes');
      }
      const { from, to } = action;
      const cards = rules.sourceCards(s, from);
      const dest = to.zone === 'tableau' && rules.top(s.columns[to.index].cards);
      const target = Number.isInteger(dest) ? name(dest) + ' (' + spot(to) + ')' : spot(to);
      return name(cards[0]) + (cards.length > 1 ? ' et sa suite' : '') + ' (' + spot(from) + ') → ' + target;
    }
    const reveals = (s,m) => m.from?.zone === 'tableau' && m.from.row > 0 && m.from.row === s.columns[m.from.index].down;
    function reason(s, m) {
      if (m.stock) return !s.stock.length ? 'Tu remets la défausse en jeu. Sans déplacement entre deux tours, les mêmes cartes reviendront dans le même ordre.'
        : drawCount === 3 ? 'Seule la dernière carte du tirage est jouable. La déplacer peut changer les prochains groupes de trois.' : 'La nouvelle carte recouvre la défausse. Seule celle du dessus est jouable.';
      const { from, to } = m;
      const card = rules.sourceCards(s, from)[0];
      const why = [];
      if (reveals(s, m)) why.push(`Ce déplacement découvre une carte cachée dans la colonne ${from.index + 1}.`);
      if (to.zone === 'foundation') {
        const safe = s.foundations.every((count, i) => i % 2 === rules.color(card) || count >= rules.rank(card) - 1);
        why.push(rules.rank(card) === 1 ? 'Un as commence sa fondation. Aucune carte ne peut se poser sur lui dans une colonne.'
          : safe ? 'Les deux cartes de rang inférieur et de couleur opposée sont déjà rangées. Cette carte ne leur sert plus de support.'
          : 'La fondation avance, mais cette carte pourrait encore servir de support dans une colonne. Tu peux la reprendre si nécessaire.');
      } else if (from.zone === 'foundation') {
        why.push('Reprendre une carte peut débloquer une suite, mais coûte jusqu’à 10 points. Vérifie quelle carte tu pourras poser dessus.');
      } else if (from.zone === 'waste') {
        why.push('Tu libères le dessus de la défausse et gagnes 5 points.');
      } else if (from.row === 0) {
        why.push('La colonne libérée ne pourra accueillir qu’un roi ou une suite commençant par un roi.');
      } else if (!why.length) {
        why.push(`La carte ${name(s.columns[from.index].cards[from.row - 1])} devient disponible en bas de sa colonne. Vérifie si tu peux la déplacer à son tour.`);
      }
      if (to.zone === 'tableau' && rules.rank(card) === 13) why.push('Un roi peut occuper une colonne vide.');
      return why.join(' ');
    }

    // Detect repeated layouts even when two whole columns have traded places.
    const seen = new Map();
    const rows = rounds.map((s, i) => {
      const before = rules.key(s);
      seen.set(before, i);
      const played = actions[i];
      const after = played && rules.key(rounds[i + 1]);
      const repeat = seen.get(after);
      const candidates = rules.moves(s);
      const different = candidates.filter(m => {
        const key = rules.key(rules.apply(s, m, drawCount));
        return key !== after && !seen.has(key);
      });
      const useful = different.find(m => reveals(s,m)) ?? different.find(m => m.weight >= 75);
      const missed = useful && played && !played.automated && !reveals(s, played) &&
        (played.stock || played.from.zone === 'foundation' ||
          (played.from.zone === 'tableau' && played.to.zone === 'tableau' && played.from.row > 0));
      const focus = repeat !== undefined || Boolean(missed);
      const label = played ? `${focus ? '★ ' : ''}Coup ${i + 1} · ${caption(s,played)}` : 'Position actuelle';
      return { label, i, s, played, repeat, focus, suggestion: useful ?? different[0], candidates };
    });
    const wins = rules.won(state());
    if (wins) rows.pop();
    const highlights = rows.filter(row => row.focus);
    const { body } = begin('Tes choix au Solitaire',
      `${actions.length} coup${actions.length === 1 ? '' : 's'} · Tirage de ${drawCount === 1 ? '1 carte' : '3 cartes'}. ${highlights.length ? '★ indique les décisions à revoir.' : 'Explore les coups joués et la position obtenue.'} Ces pistes ne garantissent pas la victoire. La donne et le score restent intacts.`);
    updateSharing();
    const list = node('div');
    let filtered = false;
    let current = highlights[0] ?? rows.at(-1);
    if (highlights.length && highlights.length < rows.length) {
      const filter = btn('Voir les moments clés (' + highlights.length + ')', () => {
        filtered = !filtered;
        filter.textContent = filtered ? 'Voir tous les coups' : 'Voir les moments clés (' + highlights.length + ')';
        filter.setAttribute('aria-pressed', String(filtered));
        show();
      });
      const bar = node('div',null,'ls-filter');
      bar.append(filter); body.append(bar);
    }
    body.append(list);
    function show() {
      const choices = filtered ? highlights : rows;
      pages(list, choices, Math.max(0, choices.indexOf(current)), (row, root) => {
        current = row;
        const { s, i, played, suggestion, repeat } = row;
        if (played) {
          const diff = rounds[i + 1].score - s.score;
          const recap = box(root, (played.automated ? 'Solution automatique' : 'Coup joué') + ' · ' + caption(s,played), reason(s,played));
          if (played.stock && s.stock.length) recap.append(node('p','Dessus de la défausse après le tirage · ' + name(rules.top(rounds[i+1].waste))));
          if (diff) recap.append(node('p', (diff > 0 ? '+' : '−') + Math.abs(diff) + ' points'));
          if (repeat !== undefined) recap.append(node('p', 'Tu retrouves ' + (repeat ? 'la position après le coup ' + repeat : 'la position de départ') +
            ', à l’ordre des colonnes près. Regarde si tu peux éviter ce détour.'));
        }
        if (suggestion) {
          box(root, played ? 'Une autre possibilité' : 'Une piste pour continuer',
            caption(s,suggestion) + '. ' + reason(s,suggestion), 'ls-tip');
        } else {
          box(root, played ? 'À retenir' : 'Comment te débloquer',
            played && repeat === undefined ? 'Aucune autre position nouvelle repérée en un coup. Un autre choix peut se trouver plus tôt dans la partie.' :
              'Aucune position nouvelle repérée en un coup. Reviens sur un coup précédent et essaie une autre suite. Cela ne prouve pas que la donne est perdue.', 'ls-tip');
        }
        practice(root, row);
      });
    }

    function practice(root, row) {
      const drill = box(root, row.played ? 'Réessaie avant le coup ' + (row.i + 1) : 'Essaie depuis cette position', null, 'ls-practice');
      const stack = [row.s];
      const table = node('div', null, 'ls-table');
      const move = node('select');
      move.setAttribute('aria-label','Coup à essayer');
      const feedback = node('p', '', 'ls-feedback');
      feedback.setAttribute('role','status');
      const run = btn('Essayer ce coup', () => {
        const s = stack.at(-1);
        const choice = options[move.selectedIndex];
        if (!choice) return;
        const next = rules.apply(s,choice,drawCount);
        const destination = rules.key(next);
        const loop = stack.some(prev => rules.key(prev) === destination);
        stack.push(next);
        feedback.textContent = rules.won(next) ? 'Bravo ! Tu as rangé les 52 cartes dans cet essai.' :
          loop ? 'Tu retrouves une position déjà vue dans cet essai. Essaie une autre action.' :
          caption(s,choice) + '. ' + reason(s,choice);
        refresh();
      }, 'ls-go');
      const back = btn('Annuler l’essai', () => {
        stack.pop(); feedback.textContent = ''; refresh();
      });
      const actionsBar = node('div',null,'ls-row');
      actionsBar.append(run,back);
      drill.append(table,move,actionsBar,feedback);
      let options;
      function refresh() {
        const s = stack.at(-1);
        const chip = (card, label) => {
          const item = node('span',card == null ? '–' : name(card));
          if (card != null && rules.color(card)) item.className = 'ls-red';
          if (label) item.setAttribute('aria-label',label + ' ' + item.textContent);
          return item;
        };
        const piles = node('div',null,'ls-piles');
        const wasteCards = s.waste.slice(-drawCount);
        piles.append(node('small','Pioche · ' + s.stock.length),node('small','Défausse'));
        if (!wasteCards.length) piles.append(chip(null));
        wasteCards.forEach((card,i) => {
          const item = chip(card,'Défausse');
          if (i < wasteCards.length - 1) item.style.opacity = '.6';
          piles.append(item);
        });
        const homes = node('div',null,'ls-piles');
        homes.append(node('small','Fondations'), ...rules.suits.map((_,i) => chip(rules.foundationCard(s,i), suitNames.fr[i])));
        const grid = node('div',null,'ls-columns');
        s.columns.forEach(({down,cards},i) => {
          const col = node('div');
          const number = node('small',String(i + 1));
          number.setAttribute('aria-label', 'Colonne ' + (i+1));
          col.append(number);
          if (down) {
            const hidden = node('b','×' + down);
            hidden.setAttribute('aria-label',down+' cachées');
            col.append(hidden);
          }
          if (!cards.length) col.append(chip(null));
          for (const card of cards.slice(down)) col.append(chip(card));
          grid.append(col);
        });
        table.replaceChildren(piles,homes,grid);
        const finished = rules.won(s);
        options = finished ? [] : stack.length === 1 ? row.candidates : rules.moves(s);
        move.replaceChildren(...options.map((m,i) => new Option(caption(s,m),i)));
        if (stack.length === 1 && row.suggestion) move.selectedIndex = options.indexOf(row.suggestion);
        run.hidden = move.hidden = !options.length;
        back.disabled = stack.length === 1;
        if (!finished && !options.length) feedback.textContent = 'Aucun déplacement utile ici. Essaie une autre suite plus tôt.';
        mark();
      }
      function mark() {
        const choice = options[move.selectedIndex];
        const columns = table.querySelector('.ls-columns').children;
        for (const col of columns) col.className = '';
        for (const place of [choice?.from,choice?.to]) {
          if (place?.zone === 'tableau') columns[place.index].className = 'ls-marked';
        }
      }
      move.onchange = mark;
      refresh();
    }
    show();
  }
  byId('analyse').addEventListener('click', reviewCards);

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
    if (sharingRound) live?.update(document.hidden || document.querySelector('.game-window[open], #lesson[open]') ? 'paused' : 'playing');
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) save();
    updateSharing();
  });
  document.addEventListener('game-window-open', () => {
    if (sharingRound) live?.update('paused');
  });
  document.addEventListener('close', event => {
    if (event.target.matches('.game-window,.ik-access')) updateSharing();
  }, true);

  document.addEventListener('game-player-changed', () => {
    window.Bilan?.review?.dialog.close();
    sharingRound = false;
    cancelSolver();
    loadDrawPreference();
    save();
  });
  function explainMouse(){
    if(matchMedia('(pointer:coarse)').matches){
      announce('Touche une carte puis un emplacement surligné. Touche la pioche pour tirer une carte.');
      return;
    }
    announce(window.ikamyPointer?.enabled
      ? 'Survole une carte puis sa destination. Pour piocher, survole la pioche.'
      : 'Clique sur une carte pour la déplacer. Pour choisir sa destination, fais-la glisser.');
  }
  document.addEventListener('ikamy-pointer-change',explainMouse);
  const restored = restore();
  loadDrawPreference();
  if (!restored) useDeal(rules.shuffledDeck(), +drawSetting.value);
  if(window.ikamyPointer?.enabled||matchMedia('(pointer:coarse)').matches)explainMouse();
  save();
  render();
  const fitObserver = new ResizeObserver(scheduleBoardFit);
  for (const region of [document.querySelector('.game-header'), gameTable.querySelector('.toolbar'),
    gameTable.querySelector('.feedback'), board.querySelector('.top-row')]) {
    fitObserver.observe(region);
  }
  window.addEventListener('resize', scheduleBoardFit);
  setInterval(updateTime, 500);
  window.GameSave?.bind(()=>actions.length&&!rules.won(state())?
    [{deck,drawCount,actions,elapsed:seconds()},GameSave.score(state().score)+' · '+GameSave.moves(actions.length)]:null,
    saved=>{if(!restore(saved))return false;save();render()},()=>reset(true),()=>reset(true));
})();
