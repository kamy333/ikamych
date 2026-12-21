(() => {
  'use strict';

  const board = document.querySelector('#board');
  const context = board.getContext('2d');
  const scoreText = document.querySelector('#score');
  const bestText = document.querySelector('#best');
  const action = document.querySelector('#action');
  const restart = document.querySelector('#restart');
  const message = document.querySelector('#board-message');
  const status = document.querySelector('#game-status');
  const cell = 16;
  const columns = board.width / cell;
  const rows = board.height / cell;
  const startingLength = 4;
  const startingStepMs = 330;
  const fastestStepMs = 150;
  const speedupPerAppleMs = 6;
  const recordKey = 'ikamy.snake.best';
  const profile = window.ikamyGame;
  const ink = '#203708';
  const directions = {
    up: { x: 0, y: -1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
    down: { x: 0, y: 1 },
  };
  const arrowKeys = {
    ArrowUp: 'up',
    ArrowLeft: 'left',
    ArrowRight: 'right',
    ArrowDown: 'down',
  };
  const views = {
    ready: { action: 'Start', message: '', status: '' },
    running: { action: 'Pause', message: '', status: 'Game in progress.' },
    paused: { action: 'Resume', message: 'Paused', status: 'Game paused.' },
    lost: { action: 'Replay', message: 'Game over', status: 'Game over.' },
    won: { action: 'Replay', message: 'You win', status: 'You filled the board.' },
  };

  let state = 'ready';
  let score = 0;
  let best = loadBest();
  let attempt;
  let timer;
  let direction = directions.right;
  const turns = [];
  const initialSnake = [
    { x: 13, y: 3 }, { x: 12, y: 3 }, { x: 11, y: 3 }, { x: 10, y: 3 }, { x: 9, y: 3 },
    { x: 9, y: 4 }, { x: 9, y: 5 }, { x: 9, y: 6 },
    { x: 8, y: 6 }, { x: 7, y: 6 }, { x: 6, y: 6 }, { x: 5, y: 6 }, { x: 4, y: 6 },
  ];
  const initialApple = { x: 17, y: 3 };
  let snake = initialSnake;
  let apple = initialApple;
  let swipe;

  const indexOfCell = point => point.y * columns + point.x;
  const cellAt = index => ({x: index % columns, y: Math.floor(index / columns)});
  if (window.GameLive?.watch(snapshot => {
    snake = snapshot.cells.map(cellAt);
    apple = snapshot.apple === null ? null : cellAt(snapshot.apple);
    direction = directions[snapshot.heading];
    score = snake.length - startingLength;
    showScores();
    draw();
  })) return;

  const live = window.GameLive?.share(() => ({
    cells: snake.map(indexOfCell),
    apple: apple ? indexOfCell(apple) : null,
    heading: Object.keys(directions).find(key => directions[key] === direction)
  }));

  function loadBest() {
    try {
      const value = Number((profile?.storage ?? localStorage).getItem(recordKey));
      if (Number.isInteger(value) && value >= 0 && value <= columns * rows - startingLength) {
        return value;
      }
    } catch {
      // The record is still kept for this page if storage is unavailable.
    }
    return 0;
  }

  function showScores() {
    scoreText.textContent = String(score).padStart(2, '0');
    bestText.textContent = String(best).padStart(2, '0');
  }

  function showState(nextState) {
    state = nextState;
    if (state === 'ready') live?.reset();
    else live?.update(state === 'running' ? 'playing' : state === 'paused' ? 'paused' : 'finished');
    if (state === 'lost' || state === 'won') profile?.record(attempt, 'classic', score);
    const view = views[state];
    action.textContent = view.action;
    if (restart) restart.disabled = state === 'ready';
    message.textContent = view.message;
    message.hidden = !view.message;
    status.textContent = state === 'lost' || state === 'won'
      ? `${view.status} Score ${score}. Best ${best}.`
      : view.status;
  }

  function draw() {
    context.clearRect(0, 0, board.width, board.height);
    context.fillStyle = '#344c182b';
    for (let x = 0; x < board.width; x += cell) {
      context.fillRect(x, 0, 1, board.height);
    }
    for (let y = 0; y < board.height; y += cell) {
      context.fillRect(0, y, board.width, 1);
    }
    context.fillRect(board.width - 1, 0, 1, board.height);
    context.fillRect(0, board.height - 1, board.width, 1);

    context.fillStyle = ink;
    if (apple) {
      const x = apple.x * cell;
      const y = apple.y * cell;
      context.fillRect(x + 5, y + 5, 8, 10);
      context.fillRect(x + 3, y + 7, 12, 6);
      context.fillRect(x + 9, y + 3, 2, 3);
      context.fillRect(x + 11, y + 1, 3, 2);
    }

    for (const segment of snake.slice(1)) {
      context.fillRect(segment.x * cell + 1, segment.y * cell + 1, cell - 2, cell - 2);
    }

    const head = snake[0];
    context.save();
    context.translate(head.x * cell + cell / 2, head.y * cell + cell / 2);
    context.rotate(Math.atan2(direction.y, direction.x));
    context.fillRect(-7, -7, 14, 14);
    context.clearRect(-4, -4, 2, 2);
    context.clearRect(2, -4, 2, 2);
    context.clearRect(1, 2, 6, 2);
    context.restore();
  }

  function spawnApple() {
    const occupied = new Set(snake.map(({ x, y }) => y * columns + x));
    const free = [];
    for (let index = 0; index < columns * rows; index++) {
      if (!occupied.has(index)) free.push(index);
    }
    if (!free.length) return null;
    const index = free[Math.floor(Math.random() * free.length)];
    return { x: index % columns, y: Math.floor(index / columns) };
  }

  function scheduleMove() {
    const stepMs = Math.max(fastestStepMs, startingStepMs - score * speedupPerAppleMs);
    timer = window.setTimeout(move, stepMs);
  }

  function move() {
    direction = turns.shift() ?? direction;
    const head = { x: snake[0].x + direction.x, y: snake[0].y + direction.y };
    const eating = head.x === apple.x && head.y === apple.y;
    const occupied = eating ? snake : snake.slice(0, -1);
    if (head.x < 0 || head.x >= columns || head.y < 0 || head.y >= rows
        || occupied.some(({ x, y }) => x === head.x && y === head.y)) {
      showState('lost');
      return;
    }

    snake.unshift(head);
    if (eating) {
      score++;
      if (score > best) {
        best = score;
        try {
          (profile?.storage ?? localStorage).setItem(recordKey, String(best));
        } catch {
          // Keep the current record even when the browser cannot save it.
        }
      }
      showScores();
      apple = spawnApple();
    } else {
      snake.pop();
    }

    draw();
    if (apple) scheduleMove();
    else showState('won');
  }

  function start(next = directions.right) {
    live?.reset();
    window.clearTimeout(timer);
    attempt = profile?.attempt();
    score = 0;
    direction = next;
    turns.length = 0;
    snake = Array.from({ length: startingLength }, (_, index) => ({
      x: 10 - index * direction.x,
      y: 4 - index * direction.y,
    }));
    apple = { x: 16, y: 4 };
    showScores();
    draw();
    showState('running');
    scheduleMove();
  }

  function pause() {
    if (state !== 'running') return;
    window.clearTimeout(timer);
    turns.length = 0;
    showState('paused');
  }

  function toggle() {
    if (state === 'running') {
      pause();
    } else if (state === 'paused') {
      showState('running');
      scheduleMove();
    } else {
      start();
    }
  }

  function steer(next) {
    if (state === 'ready') {
      start(next);
    } else if (state === 'running' && turns.length < 2) {
      const previous = turns.at(-1) ?? direction;
      if (next.x * previous.x + next.y * previous.y === 0) turns.push(next);
    }
  }

  // Accumulate very small pointer movements, without a drag or pointer lock.
  function explainMouse() {
    const text=window.ikamyPointer?.enabled ? 'Survole une flèche ou bouge la souris sur le plateau pour tourner.' : 'Arrow keys start and steer. Swipe to turn. Space pauses.';
    window.gameLanguage.write(document.querySelector('#controls-help'),text);
  }
  document.addEventListener('ikamy-pointer-change',explainMouse);
  explainMouse();
  let origin;
  board.addEventListener('pointermove',event=>{
    if (event.pointerType !== 'mouse' || !window.ikamyPointer?.enabled || state !== 'running' || event.buttons) {
      origin = null; return;
    }
    const point={x:event.clientX,y:event.clientY};
    if (!origin) {origin=point;return}
    const dx=point.x-origin.x,dy=point.y-origin.y;
    if (Math.max(Math.abs(dx),Math.abs(dy))<6)return;
    const dir=Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up');
    steer(directions[dir]);origin=point;
  });
  board.addEventListener('pointerleave',()=>{origin=null});
  action.addEventListener('click', toggle);
  restart?.addEventListener('click', () => start());
  document.querySelectorAll('[data-direction]').forEach((button) => {
    button.addEventListener('click', () => steer(directions[button.dataset.direction]));
  });

  document.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest('select, input, textarea')) return;
    if (Object.hasOwn(arrowKeys, event.key)) {
      event.preventDefault();
      if (!event.repeat) steer(directions[arrowKeys[event.key]]);
    } else if (event.code === 'Space' && !event.target.closest('button, a')) {
      event.preventDefault();
      if (!event.repeat) toggle();
    }
  });

  board.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
    board.setPointerCapture(event.pointerId);
  });
  board.addEventListener('pointerup', (event) => {
    if (!swipe || swipe.id !== event.pointerId) return;
    const x = event.clientX - swipe.x;
    const y = event.clientY - swipe.y;
    swipe = undefined;
    if (Math.max(Math.abs(x), Math.abs(y)) < 14) return;
    if (Math.abs(x) > Math.abs(y)) steer(x > 0 ? directions.right : directions.left);
    else steer(y > 0 ? directions.down : directions.up);
  });
  board.addEventListener('lostpointercapture', () => { swipe = undefined; });

  document.addEventListener('game-window-open', pause);
  window.GameSave?.bind(()=>['running','paused'].includes(state)
    ? [{snake,apple,score,attempt,heading:Object.keys(directions).find(k=>directions[k]===direction)},GameSave.score(score)] : null,
    s=>{
      if(!directions[s.heading]||!s.snake?.length||!s.apple)return false;
      ({snake,apple,score,attempt}=s);
      direction=directions[s.heading];turns.length=0;
      showScores();draw();showState('paused');
    });
  document.addEventListener('game-player-changed', () => {
    window.clearTimeout(timer);
    turns.length = 0;
    swipe = undefined;
    attempt = null;
    score = 0;
    best = loadBest();
    direction = directions.right;
    snake = initialSnake;
    apple = initialApple;
    showState('ready');
    showScores();
    draw();
  });
  document.addEventListener('game-login-reload', event => {
    if (state === 'running' || state === 'paused') event.preventDefault();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });

  showScores();
  draw();
})();
