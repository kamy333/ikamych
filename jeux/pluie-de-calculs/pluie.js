(() => {
  'use strict';

  // The guest microphone page uses a separate loopback origin on this installation.
  if (location.hostname === 'ikamy.localhost') {
    for (const link of document.querySelectorAll('a.back-to-games')) link.href = 'http://ikamy.local/jeux/';
  }
  if (new URLSearchParams(location.search).has('replay')) return;
  const page = document.querySelector('.page');
  const viewToggle = document.querySelector('#expand-game');
  const setFullscreenExit = window.createGameFullscreenExit?.(page, reduceGame);
  const restart = document.querySelector('#restart');
  const layer = document.querySelector('#drops');
  const effects = document.querySelector('#drop-effects');
  const board = layer.closest('.board');
  const calculationHistory = window.pluieHistory;
  const playerProfile = window.ikamyGame;
  const historyDialog = document.querySelector('#history-dialog');
  const round = document.querySelector('#round');
  const startPractice = document.querySelector('#start-practice');
  const stopRound = document.querySelector('#stop-round');
  const roundPreset = document.querySelector('#round-preset');
  const quitTimer = document.querySelector('#quit-timer');
  const minutes = document.querySelector('#round-minutes');
  const timerStat = document.querySelector('#timer-stat');
  const clock = document.querySelector('#round-clock');
  const timedOptions = document.querySelector('#timed-options');
  const scoreLabel = document.querySelector('#score-label');
  const scoreText = document.querySelector('#score');
  const bestText = document.querySelector('#best');
  const bestStat = document.querySelector('#best-stat');
  const successStat = document.querySelector('#success-stat');
  const successText = document.querySelector('#success');
  const livesLabel = document.querySelector('#lives-label');
  const livesText = document.querySelector('#lives');
  const continuousSummary = document.querySelector('#continuous-summary');
  const checkpointOutputs = new Map([
    [50, document.querySelector('#record-50')],
    [100, document.querySelector('#record-100')],
  ]);
  const overlay = document.querySelector('#overlay');
  const overlayMessage = document.querySelector('#overlay-message');
  const form = document.querySelector('#answer-form');
  const voiceToggle = form.querySelector('#voice-toggle');
  const answerControls = document.querySelector('#answer-controls');
  const answer = document.querySelector('#answer');
  const erase = document.querySelector('#erase');
  const optionsToggle = document.querySelector('#options-toggle');
  const gameOptions = document.querySelector('#game-options');
  const dropSizeSetting = document.querySelector('#drop-size-setting');
  const expandedDropSettings = document.querySelector('#expanded-drop-settings');
  const settingsTransfer = gameOptions.querySelector('.settings-transfer');
  const feedback = document.querySelector('#feedback');
  const copySettings = document.querySelector('#copy-settings');
  const settingsFile = document.querySelector('#settings-file');
  const settingsLink = document.querySelector('#settings-link');
  const settingsStatus = document.querySelector('#settings-status');

  const preferences = {
    minutes: {control: minutes},
    keypadSize: { control: document.querySelector('#keypad-size'), target: form },
    keypadSpacing: { control: document.querySelector('#keypad-spacing'), target: form },
    dropSize: { control: document.querySelector('#drop-size'), target: board },
    scoreMode: { control: document.querySelector('#score-mode') },
  };
  const settingsFormat = 'ikamy.pluie-de-calculs';
  const settingsVersion = 1;
  const settingsLimit = 4096;

  const laneCenters = [13, 38, 62, 87];
  const startHeight = 12;
  const startingLives = 3;
  const pointsPerDrop = 10;
  const voiceGraceSeconds = 1;
  const practicePreset = 'practice:practice';
  const presets = new Map(Array.from(roundPreset.options, option => {
    const [mode, level] = option.value.split(':');
    return [option.value, { mode, level }];
  }));
  const profiles = {
    practice: {
      speed: 3.2, maxSpeed: 6.2, interval: 7, minInterval: 3.5, rampSeconds: 175,
      limit: 9, maxLimit: 14, table: 3, operations: ['+', '−'],
    },
    easy: {
      speed: 4.2, maxSpeed: 9, interval: 5.4, minInterval: 2.4, rampSeconds: 135,
      limit: 10, table: 3, extraAt: 65, operations: ['+', '−'], extra: '×',
    },
    normal: {
      speed: 5.4, maxSpeed: 12.3, interval: 4.2, minInterval: 1.7, rampSeconds: 120,
      limit: 19, table: 5, extraAt: 42, operations: ['+', '−', '×'], extra: '÷',
    },
    hard: {
      speed: 6.8, maxSpeed: 14.9, interval: 3.2, minInterval: 1.3, rampSeconds: 105,
      limit: 34, table: 8, extraAt: 0, operations: ['+', '−', '×'], extra: '÷',
    },
  };
  const roundLabels = { ready: 'Jouer', playing: 'Pause', paused: 'Reprendre', ended: 'Rejouer' };

  let phase = 'ready';
  let attempt;
  let recorder;
  let lastRecording;
  const reviewButton = document.querySelector('#last-review');
  reviewButton.addEventListener('click', () => {
    pause();
    window.rainReview.open(lastRecording);
  });

  function recordScore(challenge, recording) {
    // Oversized continuous sessions still get a score and a local replay.
    playerProfile?.record(attempt, challenge, successful, resolved, recording.length <= 1857000 ? recording : null);
  }
  let roundConfig = presets.get(roundPreset.value);
  let timeLimit = 0;
  let drops = [];
  let successful = 0;
  let resolved = 0;
  let lives = startingLives;
  let elapsed = 0;
  let nextDropAt = 0;
  let frame;
  let lastTime = null;
  let splashHeight = 81;
  let dropSpacing = 18;
  let speedScale = 1;
  let nativeFullscreen = false;
  const records = new Map();

  function isContinuous() {
    return roundConfig.mode !== 'classic';
  }

  function displayClock(seconds) {
    const value = Math.max(0, Math.ceil(seconds));
    const text = String(Math.floor(value / 60)).padStart(2, '0') + ':' + String(value % 60).padStart(2, '0');
    if (clock.textContent !== text) {
      clock.textContent = text;
      clock.toggleAttribute('data-urgent', value <= 10);
    }
  }

  function roundBoard() {
    if (timeLimit) return 'timed-' + roundConfig.level + '-' + timeLimit / 60;
    if (roundConfig.mode === 'practice') return 'practice';
    return roundConfig.mode + '-' + roundConfig.level;
  }

  function roundInProgress() {
    return phase === 'playing' || phase === 'paused';
  }

  function showsUnits() {
    return Boolean(timeLimit) || preferences.scoreMode.control.value === 'units';
  }

  function recordKey() {
    return `${settingsFormat}.record.${roundConfig.level}`;
  }

  function checkpointKey(target) {
    return `${settingsFormat}.record.continuous.${roundConfig.level}.${target}`;
  }

  function refreshRecord(key, maximum = Number.MAX_SAFE_INTEGER) {
    try {
      const stored = (playerProfile?.storage ?? localStorage).getItem(key);
      if (stored === null) return;
      const value = Number(stored);
      if (Number.isSafeInteger(value) && value >= 0 && value <= maximum) {
        records.set(key, Math.max(value, records.get(key) ?? 0));
      }
    } catch {
      // Keep the records achieved in this tab when storage is unavailable.
    }
  }

  function saveBest(key, value, maximum) {
    refreshRecord(key, maximum);
    if (value <= (records.get(key) ?? -1)) return;
    records.set(key, value);
    try {
      (playerProfile?.storage ?? localStorage).setItem(key, String(value));
    } catch {
      // Keep displaying the record achieved in this tab.
    }
  }

  function settleDrop(correct) {
    resolved++;
    if (correct) successful++;
    if (!timeLimit && isContinuous() && checkpointOutputs.has(resolved)) {
      saveBest(checkpointKey(resolved), successful, resolved);
      if (roundConfig.mode === 'continuous') recordScore('continuous-' + roundConfig.level + '-' + resolved, recorder.snapshot(elapsed));
    }
  }

  function displayScores() {
    const units = showsUnits();
    const continuous = isContinuous();
    const ratio = `${successful} / ${resolved}`;
    const best = records.get(recordKey()) ?? 0;
    scoreLabel.textContent = units ? 'Réussies' : 'Score';
    scoreText.textContent = units ? ratio : successful * pointsPerDrop;
    bestStat.hidden = continuous;
    bestText.textContent = units ? Math.floor(best / pointsPerDrop) : best;
    successStat.hidden = !continuous || units;
    successText.textContent = ratio;
    livesLabel.textContent = continuous ? 'Manquées' : 'Vies';
    livesText.textContent = continuous ? resolved - successful : lives;
    timerStat.hidden = timedOptions.hidden = !timeLimit;
    if (timeLimit) displayClock(timeLimit - elapsed);
    continuousSummary.hidden = !continuous || Boolean(timeLimit);
    if (continuous && !timeLimit) {
      for (const [target, output] of checkpointOutputs) {
        const record = records.get(checkpointKey(target));
        output.textContent = record === undefined ? '—' : `${record} / ${target}`;
      }
    }
  }

  function report(message = '', kind = 'info') {
    feedback.textContent = message;
    feedback.dataset.kind = kind;
  }

  function showPhase(next) {
    phase = next;
    if (phase === 'ready') live?.reset();
    else live?.update(phase === 'ended' ? 'finished' : phase);
    board.dataset.phase = next;
    round.textContent = roundLabels[phase];
    if (restart) restart.disabled = phase === 'ready';
    const canAnswer = phase === 'playing';
    answerControls.disabled = !canAnswer;
    answer.disabled = !canAnswer;
    const active = roundInProgress();
    roundPreset.disabled = minutes.disabled = active;
    quitTimer.hidden = !timeLimit || phase !== 'paused';
    startPractice.hidden = active || roundConfig.mode === 'practice';
    stopRound.hidden = !isContinuous() || Boolean(timeLimit) || !active;
    overlay.hidden = phase !== 'paused' && phase !== 'ended';
    overlayMessage.textContent = phase === 'paused' ? 'Pause' : 'Partie terminée';
  }

  function showOptions(open) {
    gameOptions.hidden = !open;
    optionsToggle.setAttribute('aria-expanded', String(open));
  }

  function setExpanded(expanded) {
    if (page.hasAttribute('data-expanded') === expanded) return;
    page.toggleAttribute('data-expanded', expanded);
    viewToggle.textContent = expanded ? 'Réduire' : 'Agrandir';
    window.setGameIcon?.(viewToggle, expanded ? 'reduce' : 'expand', viewToggle.textContent);
    setFullscreenExit?.(expanded);
    if (expanded) {
      showOptions(false);
      expandedDropSettings?.append(dropSizeSetting);
    } else if (expandedDropSettings) {
      settingsTransfer.before(dropSizeSetting);
    }
    measureBoard();
    (phase === 'playing' ? answer : viewToggle).focus({ preventScroll: true });
  }

  async function expandGame() {
    setExpanded(true);
    if (!page.requestFullscreen || document.fullscreenElement) return;
    try {
      await page.requestFullscreen();
    } catch {
      // The expanded layout is also available inside the browser viewport.
    }
  }

  function exitNativeFullscreen() {
    if (document.fullscreenElement === page) document.exitFullscreen().catch(() => {});
  }

  function reduceGame() {
    setExpanded(false);
    exitNativeFullscreen();
  }

  function syncFullscreen() {
    if (document.fullscreenElement === page) {
      if (page.hasAttribute('data-expanded')) nativeFullscreen = true;
      else exitNativeFullscreen();
    } else if (nativeFullscreen) {
      nativeFullscreen = false;
      setExpanded(false);
    }
  }

  function acceptsSetting(control, value) {
    return Array.from(control.options).some(option => option.value === value);
  }

  function presetValue(mode, level) {
    return mode === 'practice' ? practicePreset : `${mode}:${level === 'practice' ? 'normal' : level}`;
  }

  function setRoundPreset(value) {
    roundPreset.value = value;
    const { mode, level } = presets.get(value);
    try {
      const storage = playerProfile?.deviceStorage ?? localStorage;
      storage.setItem(`${settingsFormat}.gameMode`, mode);
      storage.setItem(`${settingsFormat}.difficulty`, level);
    } catch {
      // Keep the selection active even when browser storage is unavailable.
    }
  }

  const defaultRoundPreset = roundPreset.value;
  const defaultOptions = Object.fromEntries(Object.entries(preferences).map(([name, {control}]) => [name, control.value]));

  function loadPreset() {
    roundPreset.value = defaultRoundPreset;
    try {
      const storage = playerProfile?.deviceStorage ?? localStorage;
      const mode = storage.getItem(`${settingsFormat}.gameMode`) ?? 'classic';
      const level = storage.getItem(`${settingsFormat}.difficulty`) ?? 'normal';
      const savedPreset = presetValue(mode, level);
      if (presets.has(savedPreset)) roundPreset.value = savedPreset;
    } catch {
      // Use the default choice when browser storage is unavailable.
    }
  }

  function setPreference(name, value) {
    const { control, target } = preferences[name];
    control.value = value;
    if (target) target.dataset[name] = value;
    if (target === board) measureBoard();
    try {
      (playerProfile?.deviceStorage ?? localStorage).setItem(`${settingsFormat}.${name}`, value);
    } catch {
      // Keep the setting active even when browser storage is unavailable.
    }
  }

  function loadPlayerSettings() {
    document.querySelector('#replay-notice').hidden = !playerProfile?.player;
    loadPreset();
    for (const [name, {control}] of Object.entries(preferences)) {
      let saved;
      try { saved = (playerProfile?.deviceStorage ?? localStorage).getItem(settingsFormat + '.' + name); } catch {}
      setPreference(name, acceptsSetting(control, saved) ? saved : defaultOptions[name]);
    }
  }

  // Live snapshots exclude answers. Only completed replays include submitted numbers.
  let fallSpeed = 0;
  if (window.GameLive?.watch((data, status) => {
    cancelAnimationFrame(frame);
    board.dataset.phase = status;
    successful = data.successful;
    resolved = data.resolved;
    lives = data.lives;
    timeLimit = data.minutes ? data.minutes * 60 : 0;
    elapsed = timeLimit ? timeLimit - data.remaining : 0;
    roundConfig = {mode: timeLimit ? 'timed' : data.continuous ? 'continuous' : 'classic'};
    preferences.scoreMode.control.value = data.units ? 'units' : 'points';
    board.dataset.dropSize = data.size;
    displayScores();
    layer.replaceChildren();
    const visible = data.drops.map(([label, lane, y]) => addDrop(label, lane, y / 100));
    const received = performance.now();
    function animate(now) {
      const dt = Math.max(0, now - received) / 1000;
      data.drops.forEach(([, lane, y], index) => {
        position(visible[index], lane, Math.min(90, (y + dt * data.speed) / 100));
      });
      if (dt < .5) frame = requestAnimationFrame(animate);
    }
    if (status === 'playing') frame = requestAnimationFrame(animate);
  })) return;
  const live = window.GameLive?.share(() => ({
    successful, resolved, lives, continuous: isContinuous(), units: showsUnits(),
    ...(timeLimit ? {minutes: timeLimit / 60, remaining: Math.max(0, Math.ceil(timeLimit - elapsed))} : {}),
    size: preferences.dropSize.control.value, speed: Math.round(fallSpeed * 100),
    drops: drops.map(drop => [drop.label, drop.lane, Math.round(drop.height * 100)])
  }));
  if (playerProfile) playerProfile.getLeaderboardBoard = () => {
    if (timeLimit || !isContinuous()) return roundBoard();
    if (roundConfig.mode === 'continuous') return roundBoard() + (resolved >= 100 ? '-100' : '-50');
    return 'classic-normal';
  };
  loadPlayerSettings();
  for (const [name, { control }] of Object.entries(preferences)) {
    control.addEventListener('change', () => {
      if (name === 'dropSize' && page.hasAttribute('data-expanded')) pause();
      setPreference(name, control.value);
      if (name === 'scoreMode') displayScores();
      if (name === 'minutes' && timeLimit && !roundInProgress()) prepare();
      settingsLink.hidden = true;
      showSettingsMessage('');
    });
  }

  preferences.dropSize.control.addEventListener('pointerdown', () => {
    if (page.hasAttribute('data-expanded')) pause();
  });

  function settingsData() {
    const settings = Object.fromEntries(Object.entries(preferences).map(([name, { control }]) => [name, control.value]));
    const { mode, level } = presets.get(roundPreset.value);
    settings.gameMode = mode;
    settings.difficulty = level;
    return { format: settingsFormat, version: settingsVersion, settings };
  }

  function applySettings(data) {
    const settings = data?.settings;
    if (data?.format !== settingsFormat || data.version !== settingsVersion || !settings) {
      throw new Error('Réglages invalides');
    }
    const values = Object.entries(preferences).map(([name, { control }]) => {
      const value = ['scoreMode', 'minutes'].includes(name) && !Object.hasOwn(settings, name) ? control.value : settings[name];
      if (!acceptsSetting(control, value)) throw new Error('Réglages invalides');
      return [name, value];
    });
    const selected = presets.get(roundPreset.value);
    const mode = Object.hasOwn(settings, 'gameMode') ? settings.gameMode : selected.mode;
    const level = Object.hasOwn(settings, 'difficulty') ? settings.difficulty : selected.level;
    const nextPreset = presetValue(mode, level);
    if (!presets.has(nextPreset)) throw new Error('Réglages invalides');
    pause();
    for (const [name, value] of values) setPreference(name, value);
    setRoundPreset(nextPreset);
    const presetChanged = roundConfig !== presets.get(nextPreset) || Boolean(timeLimit && timeLimit !== Number(minutes.value) * 60);
    if (presetChanged && !roundInProgress()) prepare();
    else displayScores();
    settingsLink.hidden = true;
    return presetChanged && roundInProgress()
      ? 'Réglages chargés. Le mode sera appliqué à la prochaine partie.'
      : 'Réglages personnels chargés.';
  }

  function showSettingsMessage(message, kind = 'info') {
    settingsStatus.textContent = message;
    settingsStatus.dataset.kind = kind;
  }

  function publishSettingsMessage(message, kind) {
    if (gameOptions.hidden) report(message, kind);
    showSettingsMessage(message, kind);
  }

  function loadSettingsLink() {
    if (!location.hash.startsWith('#reglages=')) return;
    try {
      if (location.hash.length > settingsLimit) throw new Error('Lien trop long');
      const raw = new URLSearchParams(location.hash.slice(1)).get('reglages');
      publishSettingsMessage(applySettings(JSON.parse(raw)));
    } catch {
      publishSettingsMessage('Ce lien de réglages est invalide.', 'error');
    }
    try {
      history.replaceState(history.state, '', location.pathname + location.search);
    } catch {
      // The settings are applied even if the address bar cannot be updated.
    }
  }

  function pickInteger(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  function problem() {
    const profile = profiles[roundConfig.level];
    const stage = Math.floor(elapsed / 23);
    const limit = Math.min(profile.maxLimit ?? 65, profile.limit + stage * 5);
    const table = Math.min(12, profile.table + stage);
    const operators = profile.extra && elapsed >= profile.extraAt ? [...profile.operations, profile.extra] : profile.operations;
    const operator = operators[pickInteger(0, operators.length - 1)];
    let left;
    let right;
    let result;

    switch (operator) {
      case '+':
        left = pickInteger(1, limit);
        right = pickInteger(1, limit);
        result = left + right;
        break;
      case '−':
        left = pickInteger(2, limit);
        right = pickInteger(1, left);
        result = left - right;
        break;
      case '×':
        left = pickInteger(2, table);
        right = pickInteger(2, Math.min(12, table + 2));
        result = left * right;
        break;
      case '÷':
        right = pickInteger(2, table);
        result = pickInteger(2, Math.min(12, table + 2));
        left = right * result;
        break;
    }
    return { label: `${left} ${operator} ${right}`, result };
  }

  function position(element, lane, height) {
    element.style.setProperty('--x', `${laneCenters[lane]}%`);
    element.style.setProperty('--y', `${height}%`);
  }

  function measureBoard() {
    if (!layer.clientHeight) return;
    const style = getComputedStyle(board);
    const previousLine = splashHeight;
    speedScale = layer.clientWidth / layer.clientHeight;
    const height = Number(style.getPropertyValue('--drop-height')) * speedScale;
    splashHeight = parseFloat(style.getPropertyValue('--waterline')) - height / 2;
    dropSpacing = height + 2;
    if (splashHeight === previousLine) return;
    for (const drop of drops) {
      const progress = (drop.height - startHeight) / (previousLine - startHeight);
      drop.height = startHeight + progress * (splashHeight - startHeight);
      position(drop.element, drop.lane, drop.height);
    }
  }

  function addDrop(label, lane, height) {
    const element = document.createElement('span');
    element.className = 'drop';
    element.textContent = label;
    position(element, lane, height);
    layer.append(element);
    return element;
  }

  function spawnDrop() {
    const openLanes = laneCenters.map((_, index) => index)
      .filter(lane => !drops.some(drop => drop.lane === lane && drop.height < startHeight + dropSpacing));
    if (!openLanes.length) return;
    const lane = openLanes[pickInteger(0, openLanes.length - 1)];
    let equation = problem();
    for (let attempt = 0; attempt < 8 && drops.some(drop => drop.result === equation.result); attempt++) {
      equation = problem();
    }
    drops.push({
      replayId: recorder.spawn(elapsed, lane, equation.label),
      label: equation.label,
      result: equation.result,
      historyEntry: calculationHistory.recordDrop(equation.label, equation.result),
      lane,
      height: startHeight,
      element: addDrop(equation.label, lane, startHeight),
    });
  }

  function showImpact(drop, correct) {
    recorder.resolve(elapsed, drop.replayId, correct);
    calculationHistory.resolveDrop(drop.historyEntry, correct ? 'correct' : 'missed');
    drop.element.remove();
    const impact = document.createElement('span');
    impact.className = `drop-impact ${correct ? 'splash' : 'missed-splash'}`;
    const mark = document.createElement('span');
    mark.className = 'impact-mark';
    mark.textContent = correct ? `+${showsUnits() ? 1 : pointsPerDrop}` : `× ${drop.result}`;
    impact.append(mark);
    position(impact, drop.lane, drop.height);
    effects.append(impact);
    setTimeout(() => impact.remove(), 1150);
  }

  function tick(now) {
    advance(now);
    if (phase === 'playing') frame = requestAnimationFrame(tick);
  }

  // Count active time, independent of the display refresh rate. Subdivide
  // slow frames so drops still spawn and reach the water in the right order.
  function advance(now) {
    const delta = lastTime === null ? 0 : Math.max(0, now - lastTime) / 1000;
    lastTime = Math.max(lastTime ?? now, now);
    if (!timeLimit) return stepGame(Math.min(delta, .1));
    const target = Math.min(timeLimit, elapsed + delta);
    while (target - elapsed > .1) stepGame(.1);
    if (target > elapsed) stepGame(target - elapsed);
    displayClock(timeLimit - target);
    if (target >= timeLimit) finishRound('Temps écoulé', 'info');
  }

  function stepGame(step) {
    elapsed += step;
    const profile = profiles[roundConfig.level];
    const progress = Math.min(1, elapsed / profile.rampSeconds);
    const speed = (profile.speed + (profile.maxSpeed - profile.speed) * progress) * speedScale;
    fallSpeed = speed;
    recorder.travel += speed * step / (splashHeight - startHeight);
    const voiceListening = voiceToggle.getAttribute('aria-pressed') === 'true';
    const stillFalling = [];
    let missed = 0;
    for (const drop of drops) {
      drop.height = Math.min(splashHeight, drop.height + speed * step);
      if (drop.height >= splashHeight && voiceListening && drop.graceUntil === undefined) {
        drop.graceUntil = elapsed + voiceGraceSeconds;
        drop.element.classList.add('drop-at-water');
      }
      if (drop.height >= splashHeight && (!voiceListening || elapsed >= drop.graceUntil)) {
        showImpact(drop, false);
        missed++;
        settleDrop(false);
      } else {
        position(drop.element, drop.lane, drop.height);
        stillFalling.push(drop);
      }
    }
    drops = stillFalling;

    if (missed) {
      if (!isContinuous()) lives = Math.max(0, lives - missed);
      displayScores();
      if (!isContinuous() && !lives) {
        finishRound('Partie terminée', 'error');
        return;
      }
      const message = missed === 1 ? 'Goutte manquée.' : `${missed} gouttes manquées.`;
      report(isContinuous() ? message : `${message} ${lives} ${lives > 1 ? 'vies restantes' : 'vie restante'}.`, 'error');
    }

    if (elapsed >= nextDropAt && (!timeLimit || elapsed < timeLimit)) {
      spawnDrop();
      nextDropAt = elapsed + profile.interval - (profile.interval - profile.minInterval) * progress;
    }
  }

  function resetRound() {
    roundConfig = presets.get(roundPreset.value);
    timeLimit = roundConfig.mode === 'timed' ? Number(minutes.value) * 60 : 0;
    successful = 0;
    resolved = 0;
    lives = startingLives;
    elapsed = 0;
    nextDropAt = profiles[roundConfig.level].interval;
    drops = [];
    answer.value = '';
    layer.replaceChildren();
    effects.replaceChildren();
    refreshRecord(recordKey());
    if (isContinuous() && !timeLimit) {
      for (const target of checkpointOutputs.keys()) refreshRecord(checkpointKey(target), target);
    }
    displayScores();
  }

  function prepare() {
    resetRound();
    addDrop('7 + 5', 0, 23);
    addDrop('3 × 6', 2, 39);
    addDrop('18 − 9', 1, 63);
    report();
    showPhase('ready');
  }

  function resume() {
    showOptions(false);
    showPhase('playing');
    report();
    answer.focus({ preventScroll: true });
    lastTime = timeLimit ? performance.now() : null;
    frame = requestAnimationFrame(tick);
  }

  function pause() {
    if (timeLimit && phase === 'playing') advance(performance.now());
    if (phase !== 'playing') return;
    cancelAnimationFrame(frame);
    showPhase('paused');
    report('Partie en pause.');
  }

  function start() {
    cancelAnimationFrame(frame);
    live?.reset();
    fallSpeed = 0;
    attempt = playerProfile?.attempt();
    resetRound();
    recorder = new window.RainLog.Recorder(!isContinuous(), showsUnits(), board.dataset.dropSize,
      timeLimit ? {minutes: timeLimit / 60, level: roundConfig.level} : null);
    spawnDrop();
    resume();
  }

  function finishRound(title, kind) {
    cancelAnimationFrame(frame);
    lastRecording = recorder.snapshot(elapsed);
    reviewButton.hidden = false;
    calculationHistory.recordRound(lastRecording, successful, resolved, timeLimit / 60);
    if (resolved) recordScore(roundBoard(), lastRecording);
    showOptions(false);
    showPhase('ended');
    overlayMessage.textContent = title;
    const result = isContinuous() || showsUnits() ? `Résultat : ${successful} / ${resolved}.` : `Score : ${successful * pointsPerDrop}.`;
    report(`${title}. ${result}`, kind);
    round.focus({ preventScroll: true });
    const syncing = resolved && attempt && lastRecording.length <= 1857000;
    window.rainReview.open(lastRecording, '', syncing ? {attempt, board: roundBoard()} : null);
  }

  round.addEventListener('click', () => {
    if (phase === 'playing') pause();
    else if (phase === 'paused') resume();
    else start();
  });
  restart?.addEventListener('click', start);
  quitTimer.addEventListener('click', () => {
    if (!timeLimit || phase !== 'paused') return;
    recorder = attempt = null;
    prepare();
    roundPreset.focus();
  });
  startPractice.addEventListener('click', () => {
    if (roundInProgress()) return;
    setRoundPreset(practicePreset);
    start();
  });
  stopRound.addEventListener('click', () => {
    if (isContinuous() && !timeLimit && roundInProgress()) finishRound('Partie arrêtée', 'info');
  });
  viewToggle.addEventListener('click', () => {
    if (page.hasAttribute('data-expanded')) reduceGame();
    else expandGame();
  });
  document.addEventListener('fullscreenchange', syncFullscreen);
  roundPreset.addEventListener('change', () => {
    if (roundInProgress()) return;
    setRoundPreset(roundPreset.value);
    prepare();
  });
  document.querySelector('#open-history').addEventListener('click', () => {
    pause();
    calculationHistory.open();
  });
  optionsToggle.addEventListener('click', () => {
    const open = gameOptions.hidden;
    if (open) pause();
    showOptions(open);
  });

  copySettings.addEventListener('click', async () => {
    const link = new URL(location.pathname, location.origin);
    link.hash = new URLSearchParams({ reglages: JSON.stringify(settingsData()) }).toString();
    try {
      await navigator.clipboard.writeText(link.href);
      settingsLink.hidden = true;
      showSettingsMessage('Lien copié.');
      return;
    } catch {
      settingsLink.value = link.href;
      settingsLink.hidden = false;
      settingsLink.focus({ preventScroll: true });
      settingsLink.select();
      try {
        if (document.execCommand('copy')) {
          settingsLink.hidden = true;
          copySettings.focus({ preventScroll: true });
          showSettingsMessage('Lien copié.');
          return;
        }
      } catch {
        // Leave the link selected so it can be copied manually.
      }
      showSettingsMessage('Copie le lien sélectionné.');
    }
  });

  document.querySelector('#export-settings').addEventListener('click', () => {
    const file = new Blob([JSON.stringify(settingsData(), null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    const download = document.createElement('a');
    download.href = url;
    download.download = 'pluie-de-calculs-reglages.json';
    document.body.append(download);
    download.click();
    download.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showSettingsMessage('Fichier de réglages exporté.');
  });

  document.querySelector('#import-settings').addEventListener('click', () => settingsFile.click());
  settingsFile.addEventListener('change', async () => {
    const file = settingsFile.files[0];
    if (!file) return;
    try {
      if (file.size > settingsLimit) throw new Error('Fichier trop volumineux');
      showSettingsMessage(applySettings(JSON.parse(await file.text())));
    } catch {
      showSettingsMessage('Ce fichier ne contient pas des réglages de Pluie de calculs.', 'error');
    } finally {
      settingsFile.value = '';
    }
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (timeLimit && phase === 'playing') advance(performance.now());
    if (phase !== 'playing') return;
    answer.focus({ preventScroll: true });
    if (!answer.value) return;

    const result = Number(answer.value);
    answer.value = '';
    const match = drops.findIndex(drop => drop.result === result);
    if (match < 0) {
      recorder.wrong(elapsed, result);
      calculationHistory.recordAttempt(result, drops.map(({ label, result }) => ({ label, result })));
      report('Aucune goutte ne correspond.', 'error');
      return;
    }

    const [drop] = drops.splice(match, 1);
    showImpact(drop, true);
    settleDrop(true);
    if (!isContinuous()) saveBest(recordKey(), successful * pointsPerDrop);
    displayScores();
    report(showsUnits() ? 'Bonne réponse. +1 unité !' : `Bonne réponse. +${pointsPerDrop} points !`);
  });

  answer.addEventListener('input', () => { answer.value = answer.value.replace(/[^0-9]/g, '').slice(0, 3); });
  function eraseLastDigit() {
    answer.value = answer.value.slice(0, -1);
  }

  erase.addEventListener('click', () => {
    if (phase !== 'playing') return;
    eraseLastDigit();
    answer.focus({ preventScroll: true });
  });

  document.querySelector('#keypad').addEventListener('click', event => {
    if (phase !== 'playing') return;
    const key = event.target.closest('button');
    if (key?.dataset.digit && answer.value.length < 3) answer.value += key.dataset.digit;
  });

  document.addEventListener('keydown', event => {
    if (historyDialog.open || window.rainReview.isOpen()) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Escape' && page.hasAttribute('data-expanded')) {
      event.preventDefault();
      reduceGame();
      return;
    }
    if (phase !== 'playing') return;
    if (event.key === 'Escape') {
      event.preventDefault();
      pause();
      round.focus({ preventScroll: true });
      return;
    }
    if (event.target === answer || event.target.closest('select, a')) return;
    if (/^[0-9]$/.test(event.key) && answer.value.length < 3) {
      event.preventDefault();
      answer.value += event.key;
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      eraseLastDigit();
    } else if (event.key === 'Enter' && !event.target.closest('button')) {
      event.preventDefault();
      form.requestSubmit();
    }
  });

  document.addEventListener('DOMContentLoaded', () => window.setGameIcon?.(viewToggle, 'expand', 'Agrandir'));
  document.addEventListener('game-window-open', pause);
  document.addEventListener('game-player-changed', () => {
    cancelAnimationFrame(frame);
    records.clear();
    attempt = null;
    lastRecording = null;
    reviewButton.hidden = true;
    historyDialog.close();
    window.rainReview.close();
    loadPlayerSettings();
    prepare();
  });
  document.addEventListener('rain-history-cleared', () => {
    lastRecording = null;
    reviewButton.hidden = true;
  });
  document.addEventListener('game-login-reload', event => {
    if (phase === 'playing' || phase === 'paused') event.preventDefault();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });

  new ResizeObserver(measureBoard).observe(layer);
  window.GameSave?.bind(()=>roundInProgress()?
    [{preset:roundPreset.value,minutes:minutes.value,attempt,recorder,elapsed,nextDropAt,successful,resolved,lives,fallSpeed,input:answer.value,
      drops:drops.map(({label,result,lane,height,replayId})=>({label,result,lane,height,replayId}))},
     successful+' / '+resolved+' · '+lives+' ♥']:null,s=>{
      if(!presets.has(s.preset))return false;
      roundPreset.value=s.preset;minutes.value=s.minutes;resetRound();
      ({attempt,elapsed,nextDropAt,successful,resolved,lives,fallSpeed}=s);
      recorder=Object.assign(new window.RainLog.Recorder(),s.recorder);
      drops=s.drops.map(d=>({...d,element:addDrop(d.label,d.lane,d.height),historyEntry:calculationHistory.recordDrop(d.label,d.result)}));
      answer.value=s.input;displayScores();showPhase('paused');report('Partie en pause.');
    });
  window.addEventListener('hashchange', loadSettingsLink);
  prepare();
  loadSettingsLink();
})();
