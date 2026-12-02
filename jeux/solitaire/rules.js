(() => {
  'use strict';

  const suits = ['♠', '♥', '♣', '♦'];
  const rank = card => card % 13 + 1;
  const suit = card => Math.floor(card / 13);
  const color = card => suit(card) % 2;
  const top = pile => pile.at(-1);
  const won = state => state.foundations.every(count => count === 13);

  function shuffledDeck() {
    const cards = Array.from({ length: 52 }, (_, i) => i);
    for (let last = cards.length - 1; last > 0; last--) {
      const first = Math.floor(Math.random() * (last + 1));
      [cards[first], cards[last]] = [cards[last], cards[first]];
    }
    return cards;
  }

  function deal(deck) {
    const stock = [...deck];
    const columns = Array.from({ length: 7 }, () => ({ down: 0, cards: [] }));
    for (let start = 0; start < columns.length; start++) {
      for (let col = start; col < columns.length; col++) {
        columns[col].cards.push(stock.pop());
        columns[col].down = start;
      }
    }
    return { stock, waste: [], foundations: [0, 0, 0, 0], columns, score: 0 };
  }

  function foundationCard(state, index) {
    const count = state.foundations[index];
    return count ? index * 13 + count - 1 : undefined;
  }

  function sourceCards(state, source) {
    if (source.zone === 'tableau') {
      const column = state.columns[source.index];
      if (source.row >= column.down) return column.cards.slice(source.row);
      return [];
    }
    const card = source.zone === 'waste' ? top(state.waste) : foundationCard(state, source.index);
    return card === undefined ? [] : [card];
  }

  function canMove(state, from, to) {
    if (from.zone === to.zone && from.index === to.index) return false;
    const cards = sourceCards(state, from);
    if (!cards.length) return false;
    const card = cards[0];
    if (to.zone === 'foundation') {
      return cards.length === 1 && suit(card) === to.index && rank(card) === state.foundations[to.index] + 1;
    }
    if (to.zone !== 'tableau') return false;
    const target = top(state.columns[to.index].cards);
    return target === undefined ? rank(card) === 13 : rank(card) + 1 === rank(target) && color(card) !== color(target);
  }

  function automaticDestination(state, from) {
    if (from.zone !== 'tableau' && from.zone !== 'waste') return null;
    const [card] = sourceCards(state, from);
    if (card === undefined) return null;
    const foundation = { zone: 'foundation', index: suit(card) };
    const canBuildFoundation = canMove(state, from, foundation);
    if (rank(card) === 1 && canBuildFoundation) return foundation;

    for (const index of state.columns.keys()) {
      const target = { zone: 'tableau', index };
      if (canMove(state, from, target)) return target;
    }
    return canBuildFoundation ? foundation : null;
  }

  function apply(state, move, drawCount) {
    if (move.stock) {
      if (!state.stock.length && !state.waste.length) return null;
      const stock = state.stock.slice(0, -drawCount);
      return state.stock.length
        ? { ...state, stock, waste: [...state.waste, ...state.stock.slice(-drawCount).reverse()] }
        : { ...state, stock: [...state.waste].reverse(), waste: [] };
    }
    const { from, to } = move;
    if (!canMove(state, from, to)) return null;
    const next = { ...state, columns: [...state.columns], foundations: [...state.foundations] };
    const cards = sourceCards(state, from);
    if (from.zone === 'tableau') {
      const column = state.columns[from.index];
      const down = Math.min(column.down, Math.max(0, from.row - 1));
      next.columns[from.index] = { cards: column.cards.slice(0, from.row), down };
      if (down < column.down) next.score += 5;
    } else if (from.zone === 'waste') {
      next.waste = state.waste.slice(0, -1);
      if (to.zone === 'tableau') next.score += 5;
    } else {
      next.foundations[from.index]--;
      next.score = Math.max(0, next.score - 10);
    }
    if (to.zone === 'foundation') {
      next.foundations[to.index]++;
      next.score += 10;
    } else {
      const column = state.columns[to.index];
      next.columns[to.index] = { ...column, cards: [...column.cards, ...cards] };
    }
    return next;
  }

  function moves(state) {
    const candidates = [];
    const empty = state.columns.findIndex(column => !column.cards.length);
    const sources = state.columns.flatMap(({ down, cards }, index) =>
      cards.slice(down).map((_, offset) => ({ zone: 'tableau', index, row: down + offset })));
    if (state.waste.length) sources.push({ zone: 'waste', index: 0 });
    state.foundations.forEach((count, index) => {
      if (count) sources.push({ zone: 'foundation', index });
    });

    for (const from of sources) {
      const card = sourceCards(state, from)[0];
      const to = { zone: 'foundation', index: suit(card) };
      if (canMove(state, from, to)) {
        const opposite = state.foundations.filter((_, i) => i % 2 !== color(card));
        const safe = opposite.every(count => count >= rank(card) - 1);
        candidates.push({ from, to, weight: safe ? 95 : 50 });
      }
      const reveals = from.zone === 'tableau' && from.row > 0 && from.row === state.columns[from.index].down;
      for (const [index, column] of state.columns.entries()) {
        if (!column.cards.length && (index !== empty || (from.zone === 'tableau' && from.row === 0))) continue;
        const target = { zone: 'tableau', index };
        if (canMove(state, from, target)) {
          const weight = reveals ? 90 : { waste: 75, tableau: 20, foundation: -20 }[from.zone];
          candidates.push({ from, to: target, weight });
        }
      }
    }
    if (state.stock.length || state.waste.length) candidates.push({ stock: true, weight: 30 });
    return candidates.sort((a, b) => b.weight - a.weight);
  }

  function key(state) {
    const encode = cards => String.fromCharCode(...cards.map(card => card + 65));
    const columns = state.columns.map(column => column.down + encode(column.cards)).sort();
    return [encode(state.stock), encode(state.waste), state.foundations.join(','), ...columns].join('|');
  }

  globalThis.solitaireRules = { suits, rank, suit, color, top, won, shuffledDeck, deal, foundationCard, sourceCards, canMove,
    automaticDestination, apply, moves, key };
})();
