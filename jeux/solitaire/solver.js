'use strict';

importScripts('rules.js?v=1');

const { apply, key, moves, won } = globalThis.solitaireRules;

function push(queue, node) {
  let index = queue.length;
  while (index > 0) {
    const parent = (index - 1) >> 1;
    if (queue[parent].priority >= node.priority) break;
    queue[index] = queue[parent];
    index = parent;
  }
  queue[index] = node;
}

function pop(queue) {
  const first = queue[0];
  const last = queue.pop();
  if (!queue.length) return first;
  let index = 0;
  while (index * 2 + 1 < queue.length) {
    let child = index * 2 + 1;
    if (child + 1 < queue.length && queue[child + 1].priority > queue[child].priority) child++;
    if (last.priority >= queue[child].priority) break;
    queue[index] = queue[child];
    index = child;
  }
  queue[index] = last;
  return first;
}

function solve(state, drawCount) {
  const queue = [{ state, depth: 0, priority: 0 }];
  const visited = new Set([key(state)]);
  const deadline = performance.now() + 4500;
  while (queue.length && visited.size < 70000 && performance.now() < deadline) {
    const node = pop(queue);
    if (won(node.state)) {
      const plan = [];
      for (let step = node; step.move; step = step.parent) plan.push(step.move);
      return plan.reverse();
    }
    for (const move of moves(node.state)) {
      const next = apply(node.state, move, drawCount);
      const signature = key(next);
      if (visited.has(signature)) continue;
      visited.add(signature);
      const down = next.columns.reduce((total, column) => total + column.down, 0);
      const home = next.foundations.reduce((total, count) => total + count, 0);
      const outside = next.stock.length + next.waste.length;
      const empty = next.columns.filter(column => !column.cards.length).length;
      const depth = node.depth + 1;
      const priority = 13 * home - 20 * down - 6 * outside + 4 * empty - depth * 3.2 + move.weight * 0.025;
      push(queue, { state: next, move, depth, priority, parent: node });
    }
  }
  return null;
}

self.onmessage = ({ data }) => self.postMessage(solve(data.state, data.drawCount));
