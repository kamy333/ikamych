(() => {
  'use strict';

  const sizes = ['mini', 'tiny', 'small', 'medium', 'large'];
  const operators = ['+', '−', '×', '÷'];
  const outcomes = {
    correct: ['✓', 'Calcul réussi'],
    missed: ['✕', 'Goutte manquée'],
    wrong: ['✕', 'Réponse incorrecte'],
    pending: ['–', 'Calcul non terminé'],
  };

  // Each event stores game time and cumulative travel in ten-thousandths
  // of a fall. Pauses and changes in board dimensions do not shift the film.
  class Recorder {
    constructor(classic, units, size, timed = null) {
      this.timed = timed;
      this.header = [1, Number(classic), Number(units), Math.max(0, sizes.indexOf(size))];
      this.travel = 0;
      this.events = [];
      this.nextId = 0;
    }

    stamp(seconds) {
      return [Math.round(seconds * 1000), Math.round(this.travel * 10000)];
    }

    spawn(seconds, lane, label) {
      const [a, op, b] = label.split(' ');
      this.events.push([...this.stamp(seconds), 0, lane, Number(a), operators.indexOf(op), Number(b)]);
      return this.nextId++;
    }

    resolve(seconds, id, correct) {
      this.events.push([...this.stamp(seconds), correct ? 1 : 2, id]);
    }

    wrong(seconds, value) {
      this.events.push([...this.stamp(seconds), 3, value]);
    }

    snapshot(seconds) {
      const data = [...this.header, [...this.events, [...this.stamp(seconds), 4]]];
      if (this.timed) {
        data[0] = 2;
        data.push(this.timed.minutes, ['easy', 'normal', 'hard'].indexOf(this.timed.level));
      }
      return JSON.stringify(data);
    }
  }

  function decode(recording) {
    const [version, classic, units, size, events, minutes, level] = JSON.parse(recording);
    if (version !== 1 && version !== 2) throw new Error('Unsupported replay');
    const active = new Map();
    const drops = [];
    const entries = [];
    const retry = new Map();
    let solved = 0, missed = 0, wrong = 0, ambiguous = false;
    for (const [time, travel, type, value, a, op, b] of events) {
      if (type === 4) break;
      if (type === 0) {
        const label = `${a} ${operators[op]} ${b}`;
        const result = [a + b, a - b, a * b, a / b][op];
        const drop = {label, result, lane: value, start: time, travel, end: Infinity};
        active.set(drops.length, drop);
        drops.push(drop);
        continue;
      }
      let entry;
      if (type === 3) {
        wrong++;
        const calculations = Array.from(active.values());
        if (calculations.length > 1) ambiguous = true;
        if (calculations.length === 1) retry.set(calculations[0].label, calculations[0]);
        entry = {kind: 'wrong', answer: value, calculations};
      } else {
        const drop = active.get(value);
        active.delete(value);
        drop.end = time;
        drop.endTravel = travel;
        drop.correct = type === 1;
        if (drop.correct) solved++;
        else {
          missed++;
          retry.set(drop.label, drop);
        }
        entry = {kind: drop.correct ? 'correct' : 'missed', label: drop.label, result: drop.result};
      }
      entries.push({...entry, time, solved, missed});
    }
    return {events, drops, classic, units, minutes, level, size: sizes[size], duration: events.at(-1)[0],
      entries, solved, missed, wrong, ambiguous, retry: [...retry.values()]};
  }

  function solution({label, result}) {
    return `${label} = ${result}`;
  }

  // Older history entries have no per-round ID or timestamp of submission.
  // Infer a target only when there was exactly one visible calculation.
  function describe(entry) {
    const [mark, name] = outcomes[entry.kind];
    const target = entry.kind === 'wrong'
      ? (entry.calculations.length === 1 ? entry.calculations[0] : null) : entry;
    const given = entry.kind === 'correct' ? entry.result : entry.answer;
    const fields = [
      ['Calcul', target?.label ?? (entry.calculations.length ? 'Plusieurs gouttes' : 'Aucune goutte')],
      ['Réponse donnée', given ?? (entry.kind === 'missed' ? 'Aucune réponse juste' : '—')],
      ['Bonne réponse', target?.result ?? '—'],
    ];
    const context = !target && entry.calculations.length ? entry.calculations.map(solution).join('  ·  ') : '';
    return {mark, name, fields, context};
  }

  function row(entry, timestamp, seek) {
    const {mark, name, fields, context} = describe(entry);
    const item = document.createElement('li');
    item.dataset.kind = entry.kind;
    const head = document.createElement('header');
    const title = document.createElement('span');
    title.textContent = name;
    const icon = document.createElement('b');
    icon.textContent = mark;
    const time = document.createElement(seek ? 'button' : 'time');
    time.textContent = timestamp;
    if (seek) {
      time.type = 'button';
      time.addEventListener('click', () => seek(entry.time));
    }
    head.append(icon, title, time);
    const values = document.createElement('dl');
    for (const [key, value] of fields) {
      const field = document.createElement('div');
      const text = document.createElement('dt');
      const number = document.createElement('dd');
      text.textContent = key;
      number.textContent = value;
      field.append(text, number);
      values.append(field);
    }
    item.append(head, values);
    if (context) {
      const note = document.createElement('small');
      note.textContent = 'Calcul visé inconnu. Solutions à l’écran';
      const solutions = document.createElement('strong');
      solutions.textContent = context;
      item.append(note, solutions);
    }
    return item;
  }

  window.RainLog = {Recorder, decode, describe, solution, row};
})();
