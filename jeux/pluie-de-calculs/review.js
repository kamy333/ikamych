(() => {
  'use strict';
  if (window.GameLive?.spectating) return;
  const $ = id => document.getElementById(id);
  const dialog = $('review');
  const query = new URLSearchParams(location.search);
  const remote = query.has('replay');
  const buttons = [...$('review-nav').querySelectorAll('button')];
  const details = $('film-details');
  const seek = $('film-seek');
  const board = $('film-board');
  const layer = board.querySelector('.drops');
  const {decode, solution, row} = window.RainLog;
  const sync = $('rain-sync');
  let activeScore;
  document.addEventListener('rain-score-status', ({detail}) => {
    if (!activeScore || activeScore.attempt !== detail.attempt || activeScore.board !== detail.board) return;
    sync.textContent = {
      saved: 'Score et relecture enregistrés sur le serveur.',
      pending: 'Enregistrement en attente. La synchronisation reprendra à la reconnexion.',
      invalid: 'Partie non classée. La relecture reste sur cet appareil.',
    }[detail.outcome];
  });
  let game, rendered, clock, frame, lastTick, nextDrop, lastEntry, queue;
  const visible = new Map();

  function timestamp(ms) {
    const seconds = Math.floor(ms / 1000);
    return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  }

  function pause() {
    cancelAnimationFrame(frame);
    frame = null;
    $('film-play').textContent = 'Lecture';
  }

  function play() {
    if (clock >= game.duration) paint(0);
    lastTick = performance.now();
    $('film-play').textContent = 'Pause';
    frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    const step = Math.max(0, now - lastTick);
    lastTick = now;
    paint(clock + step * Number($('film-speed').value));
    if (clock >= game.duration) pause();
    else frame = requestAnimationFrame(tick);
  }

  function through(items, time, getTime) {
    let low = 0, high = items.length;
    while (low < high) {
      const mid = (low + high) >>> 1;
      if (getTime(items[mid]) <= time) low = mid + 1;
      else high = mid;
    }
    return low;
  }

  function paint(time) {
    const {entries, events, drops, duration} = game;
    time = Math.max(0, Math.min(duration, time));
    if (time < clock) {
      visible.clear();
      layer.replaceChildren();
      nextDrop = 0;
    }
    clock = time;
    seek.value = time;
    const position = timestamp(time) + ' / ' + timestamp(duration)
      + (game.minutes ? '  ·  ⏱ ' + timestamp(Math.ceil((duration - time) / 1000) * 1000) : '');
    if ($('film-time').textContent !== position) $('film-time').textContent = position;

    const index = through(events, time, event => event[0]);
    const [t, distance] = events[index - 1];
    const [nextTime, nextDistance] = events[index] ?? [t, distance];
    const travel = distance + (nextDistance - distance) * ((time - t) / (nextTime - t || 1));
    while (nextDrop < drops.length && drops[nextDrop].start <= time) {
      const drop = drops[nextDrop++];
      if (drop.end + 1100 <= time) continue;
      const element = document.createElement('span');
      element.style.setProperty('--x', [13, 38, 62, 87][drop.lane] + '%');
      layer.append(element);
      visible.set(drop, element);
    }
    for (const [drop, element] of visible) {
      if (time >= drop.end + 1100) {
        element.remove();
        visible.delete(drop);
        continue;
      }
      const done = time >= drop.end;
      element.hidden = done && !details.checked;
      if (done && element.className !== 'film-impact') {
        element.className = 'film-impact';
        element.dataset.correct = drop.correct;
        element.textContent = (drop.correct ? '✓ ' : '✕ ') + drop.result;
      } else if (!done && !element.className) {
        element.className = 'drop';
        element.textContent = drop.label;
      }
      const distance = (done ? drop.endTravel : travel) - drop.travel;
      const y = 12 + Math.min(1, distance / 10000) * game.span;
      element.style.setProperty('--y', y + '%');
    }

    const count = through(entries, time, entry => entry.time);
    if (count === lastEntry) return;
    lastEntry = count;
    const {solved = 0, missed = 0} = entries[count - 1] ?? {};
    const score = game.units ? solved + ' / ' + (solved + missed) : solved * 10;
    const status = game.classic ? '♥ ' + Math.max(0, 3 - missed) : '✕ ' + missed;
    $('film-score').textContent = '★ ' + score + '    ' + status;
    $('film-answers').hidden = !details.checked;
    $('film-empty').hidden = count !== 0;
    $('film-log').replaceChildren();
    if (details.checked) {
      for (const entry of entries.slice(Math.max(0, count - 20), count).reverse()) {
        $('film-log').append(row(entry, timestamp(entry.time)));
      }
    }
    $('film-answers').scrollTop = 0;
  }

  function view(name) {
    pause();
    for (const button of buttons) {
      const active = button.dataset.view === name;
      $(button.dataset.view).hidden = !active;
      button.setAttribute('aria-pressed', String(active));
    }
    dialog.scrollTop = 0;
    if (name === 'film') paint(clock);
    if (name === 'drill') {
      if (!queue) startDrill();
      else if (queue.length) $('drill-answer').focus();
    }
  }

  function more() {
    const batch = game.entries.slice(rendered, rendered + 50);
    for (const entry of batch) {
      $('rain-log').append(row(entry, timestamp(entry.time), time => {
        view('film');
        paint(time);
        $('film-play').focus();
      }));
    }
    rendered += batch.length;
    $('rain-more').hidden = rendered >= game.entries.length;
  }

  function open(recording, nickname = '', score = null) {
    game = decode(recording);
    $('explain-rain').hidden = !game.entries.length;
    activeScore = score;
    sync.hidden = !score;
    if (score) sync.textContent = 'Enregistrement sur le serveur…';
    const {solved, missed, wrong, retry} = game;
    const total = solved + missed;
    $('review-challenge').hidden = !game.minutes;
    if (game.minutes) {
      const level = ['Chrono · Facile', 'Chrono · Normal', 'Chrono · Difficile'][game.level];
      $('review-challenge').textContent = window.gameLanguage.translate(level) + ' · ' + game.minutes + ' min';
    }
    $('review-status').setAttribute('translate', 'no');
    $('review-status').textContent = nickname;
    $('review-nav').hidden = false;
    $('rain-rate').textContent = total ? Math.round(solved / total * 100) + ' %' : '—';
    $('rain-solved').textContent = solved + ' / ' + total;
    $('rain-missed').textContent = missed;
    $('rain-wrong').textContent = wrong;
    $('rain-ambiguous').hidden = !game.ambiguous;
    $('rain-retry-list').textContent = retry.map(solution).join('   ·   ') || 'Aucun calcul à retravailler.';
    buttons.find(button => button.dataset.view === 'drill').hidden = !retry.length;
    $('rain-log').replaceChildren();
    rendered = 0;
    more();
    queue = null;
    lastEntry = -1;
    clock = nextDrop = 0;
    visible.clear();
    layer.replaceChildren();
    seek.max = game.duration;
    board.dataset.dropSize = game.size;
    if (!dialog.open) dialog.showModal();
    game.span = 78 - Number(getComputedStyle(board).getPropertyValue('--drop-height')) * 4 / 9;
    view(remote ? 'film' : 'summary');
    if (remote) play();
  }

  function startDrill() {
    queue = [...game.retry];
    $('drill-feedback').textContent = '';
    question();
  }

  function question() {
    $('drill-form').hidden = !queue.length;
    $('drill-again').hidden = Boolean(queue.length);
    $('drill-count').textContent = queue.length
      ? `${game.retry.length - queue.length} / ${game.retry.length}` : 'Bravo, tous les calculs sont réussis !';
    if (!queue.length) return;
    $('drill-question').textContent = queue[0].label + ' =';
    $('drill-answer').value = '';
    $('drill-answer').focus();
  }

  $('drill-form').addEventListener('submit', event => {
    event.preventDefault();
    if (!queue?.length) return;
    const given = Number($('drill-answer').value);
    const target = queue.shift();
    const ok = given === target.result;
    if (!ok) queue.push(target);
    $('drill-feedback').dataset.correct = ok;
    $('drill-feedback').textContent = (ok ? '✓ ' : '✕ ' + given + '   ·   ') + solution(target);
    question();
  });
  $('explain-rain').onclick = () => Bilan.calculs(game);
  $('drill-again').addEventListener('click', startDrill);
  $('rain-more').addEventListener('click', more);
  for (const button of buttons) button.addEventListener('click', () => {
    view(button.dataset.view);
    if (button.dataset.view === 'film') play();
  });
  $('film-play').addEventListener('click', () => frame == null ? play() : pause());
  $('film-back').addEventListener('click', () => paint(clock - 5000));
  $('film-next').addEventListener('click', () => paint(clock + 5000));
  seek.addEventListener('input', () => paint(Number(seek.value)));
  details.addEventListener('change', () => {
    lastEntry = -1;
    paint(clock);
  });
  dialog.addEventListener('close', () => {
    pause();
    game = queue = activeScore = null;
    visible.clear();
    $('rain-log').replaceChildren();
    if (remote && window.parent === window) location.replace(location.pathname);
  });
  $('review-close').addEventListener('click', () => dialog.close());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && dialog.open) pause();
  });
  window.rainReview = {open, isOpen: () => dialog.open, close: () => dialog.close()};

  if (remote) {
    document.body.dataset.rainReplay = '';
    $('review-close').hidden = window.parent !== window;
    $('review-status').textContent = 'Chargement…';
    dialog.showModal();
    const id = query.get('replay');
    fetch('replay.php?id=' + encodeURIComponent(id), {cache: 'no-store'})
      .then(response => {
        if (!response.ok) throw new Error('Replay unavailable');
        return response.json();
      })
      .then(data => open(data.recording, data.nickname))
      .catch(() => { $('review-status').textContent = 'Cette relecture est indisponible.'; });
  }
})();
