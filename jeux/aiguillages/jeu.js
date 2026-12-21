"use strict";

const WIDTH = 960;
const HEIGHT = 510;
const TRAIN_SPEED = 162;
const SETTINGS_KEY = "ikamy-aiguillages-settings-v1";
const railProfile = window.ikamyGame;
const STATION_COLORS = ["#87e2c2", "#f8a5b1", "#91c7ff", "#ffca74", "#d9b8ff", "#b5d880"];
const LEVELS = [
  { name: "Premières voies", stations: 3, trains: 8, goal: 6, interval: 5.8, capacity: 2 },
  { name: "Bifurcations", stations: 4, trains: 10, goal: 8, interval: 4.8, capacity: 2 },
  { name: "Réseau régional", stations: 5, trains: 12, goal: 9, interval: 4, capacity: 3 },
  { name: "Grand réseau", stations: 6, trains: 14, goal: 11, interval: 3.5, capacity: 3 },
  { name: "Heure de pointe", stations: 6, trains: 18, goal: 15, interval: 2.8, capacity: 4 }
];

const $ = id => document.getElementById(id);
const canvas = $("tracks");
const ctx = canvas.getContext("2d");
const trafficCanvas = $("traffic");
const traffic = trafficCanvas.getContext("2d");
const levelPicker = $("level");
const speedPicker = $("speed");
const pacePicker = $("pace");
const playButton = $("play");
const pauseButton = $("pause");
const launchButton = $("launch");
const restartButton = $("restart");
const nextButton = $("next");
const switchPanel = $("switches");
const queueList = $("queue");
const entryRouteLabel = $("entry-route");
const alternateRouteLabel = $("alternate-route");
const trainRouteLabel = $("train-route");
const entrance = { x: 68, y: HEIGHT / 2 };

let level = 0;
let board;
let queue;
let trains;
let arrivals;
let journeys = [];
let correct;
let mistakes;
let phase = "ready";
let clock;
let nextDeparture;
let lastFrame = 0;
let previewJunction = null;
let railAttempt;
let railChallenge;
const live = window.GameLive?.share(() => ({
  level, correct, mistakes, speed: Number(speedPicker.value),
  switches: board.switches.map(junction => junction.selected),
  queue: queue.slice(0, 3).map(station => board.stations.indexOf(station)),
  trains: trains.map(train => [board.stations.indexOf(train.destination), board.tracks.indexOf(train.edge), Math.round(train.distance)]),
  arrivals: arrivals.map(item => [board.stations.indexOf(item.stop), item.isCorrect, Math.round((clock - item.time) * 1000)])
}));

function readSettings() {
  try {
    return JSON.parse((railProfile?.deviceStorage ?? localStorage).getItem(SETTINGS_KEY)) || {};
  } catch {
    return {};
  }
}

function saveSettings() {
  $("speed-value").textContent = speedPicker.value + " %";
  if ((phase === "playing" || phase === "paused") && railChallenge !== challenge()) railChallenge = "free";
  try {
    (railProfile?.deviceStorage ?? localStorage).setItem(SETTINGS_KEY, JSON.stringify({ speed: Number(speedPicker.value), pace: pacePicker.value, level }));
  } catch {
    // Current settings work even when browser storage is unavailable.
  }
}

function challenge() {
  const speed = Number(speedPicker.value);
  return speed === 55 || speed === 100 ? "level-" + (level + 1) + "-" + pacePicker.value + "-" + speed : "free";
}

function setStatus(message) {
  $("status").textContent = message;
}

function track(from, to) {
  const points = [];
  const bend = (to.x - from.x) * .44;
  let length = 0;
  for (let i = 0; i <= 36; i++) {
    const t = i / 36;
    const u = 1 - t;
    const x = u ** 3 * from.x + 3 * u * u * t * (from.x + bend) + 3 * u * t * t * (to.x - bend) + t ** 3 * to.x;
    const y = from.y + (to.y - from.y) * t * t * (3 - 2 * t);
    if (i > 0) length += Math.hypot(x - points[i - 1].x, y - points[i - 1].y);
    points.push({ x, y, distance: length });
  }
  return { points, to, length };
}

function pointOnTrack(edge, distance) {
  const index = edge.points.findIndex(point => point.distance >= distance);
  const end = Math.max(1, index < 0 ? edge.points.length - 1 : index);
  const a = edge.points[end - 1];
  const b = edge.points[end];
  const progress = Math.max(0, Math.min(1, (distance - a.distance) / (b.distance - a.distance)));
  return { x: a.x + (b.x - a.x) * progress, y: a.y + (b.y - a.y) * progress, angle: Math.atan2(b.y - a.y, b.x - a.x) };
}

function buildBoard(count) {
  const stations = Array.from({ length: count }, (_, i) => ({
    letter: String.fromCharCode(65 + i),
    color: STATION_COLORS[i],
    x: 842,
    y: 88 + 334 * i / (count - 1)
  }));
  const switches = [];
  const tracks = [];

  function buildSwitch(stops, depth) {
    if (stops.length === 1) return stops[0];
    const junction = {
      number: switches.length + 1,
      x: [273, 446, 619][depth],
      y: (stops[0].y + stops.at(-1).y) / 2,
      selected: 0,
      links: []
    };
    switches.push(junction);
    const split = Math.ceil(stops.length / 2);
    for (const group of [stops.slice(0, split), stops.slice(split)]) {
      const edge = track(junction, buildSwitch(group, depth + 1));
      junction.links.push(edge);
      tracks.push(edge);
    }
    return junction;
  }

  const entry = track(entrance, buildSwitch(stations, 0));
  tracks.unshift(entry);
  return { stations, switches, tracks, entry };
}

function routeFrom(edge) {
  const route = [edge];
  while (edge.to.links) {
    edge = edge.to.links[edge.to.selected];
    route.push(edge);
  }
  return { edges: route, station: edge.to };
}

function makeQueue(stations, count) {
  const order = [];
  while (order.length < count) {
    const batch = [...stations];
    for (let i = batch.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [batch[i], batch[j]] = [batch[j], batch[i]];
    }
    if (order.at(-1) === batch[0]) [batch[0], batch[1]] = [batch[1], batch[0]];
    order.push(...batch);
  }
  return order.slice(0, count);
}

function mountSwitches() {
  switchPanel.replaceChildren();
  for (const junction of board.switches) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "switch";
    button.style.left = junction.x / WIDTH * 100 + "%";
    button.style.top = junction.y / HEIGHT * 100 + "%";
    button.innerHTML = '<span class="switch-current" aria-hidden="true"><span class="switch-symbol"></span><span></span></span>' +
      '<span class="switch-alt" aria-hidden="true"></span>';
    junction.currentLabel = button.querySelector(".switch-current span:last-child");
    junction.alternateLabel = button.querySelector(".switch-alt");
    junction.button = button;
    switchPanel.append(button);
    if (window.GameLive?.spectating) continue;
    button.addEventListener("pointerenter", event => {
      if (event.pointerType !== "touch") showPreview(junction);
    });
    button.addEventListener("pointerleave", () => {
      if (previewJunction === junction) showPreview(null);
    });
    button.addEventListener("focus", () => {
      if (button.matches(":focus-visible")) showPreview(junction);
    });
    button.addEventListener("blur", () => {
      if (previewJunction === junction && !button.matches(":hover")) showPreview(null);
    });
    button.addEventListener("click", () => {
      junction.selected = 1 - junction.selected;
      previewJunction = null;
      renderMap();
      updateTrainRoute();
    });
  }
}

function showPreview(junction) {
  if (previewJunction === junction) return;
  previewJunction = junction;
  renderMap();
}

function prepareLevel(index) {
  live?.reset();
  level = index;
  levelPicker.value = index;
  const rules = LEVELS[level];
  board = buildBoard(rules.stations);
  queue = makeQueue(board.stations, rules.trains);
  trains = [];
  arrivals = [];
  journeys = [];
  window.Bilan?.review?.dialog.close();
  correct = mistakes = 0;
  clock = 0;
  nextDeparture = 1.2;
  phase = "ready";
  saveSettings();
  previewJunction = null;
  mountSwitches();
  $("current-level").textContent = (level + 1) + " / " + LEVELS.length;
  $("goal").textContent = "Objectif de la manche · " + rules.goal + " arrivées à bon port";
  setStatus("Oriente les voies avant le passage des trains.");
  updateReadouts();
  renderMap();
  renderTraffic();
}

function updateReadouts() {
  $("score").textContent = correct + " / " + LEVELS[level].trains;
  $("mistakes").textContent = mistakes;
  queueList.replaceChildren();
  for (const station of queue.slice(0, 3)) {
    const item = document.createElement("li");
    item.className = "departure";
    item.textContent = station.letter;
    item.style.backgroundColor = station.color;
    queueList.append(item);
  }
  if (!queue.length) {
    const item = document.createElement("li");
    item.className = "empty-queue";
    item.textContent = "Aucun";
    queueList.append(item);
  }
  updateTrainRoute();
  updateControls();
}

function updateTrainRoute() {
  const train = trains[0];
  trainRouteLabel.hidden = !train;
  if (!train) return;
  const station = routeFrom(train.edge).station;
  trainRouteLabel.textContent = "Train " + train.destination.letter + " · voie vers " + station.letter;
  trainRouteLabel.dataset.match = String(station === train.destination);
}

function updateControls() {
  const active = phase === "playing" || phase === "paused";
  pauseButton.disabled = !active;
  pauseButton.textContent = phase === "paused" ? "Reprendre" : "Pause";
  levelPicker.disabled = active;
  playButton.hidden = active;
  playButton.textContent = phase === "results" ? "Rejouer" : "Jouer";
  nextButton.hidden = phase !== "results" || correct < LEVELS[level].goal || level === LEVELS.length - 1;
  launchButton.hidden = !active || pacePicker.value !== "manual";
  launchButton.disabled = phase !== "playing" || !queue.length || trains.length > 0;
  restartButton.hidden = !active;
  $("analyse").hidden = !window.Bilan?.review || (phase !== "paused" && phase !== "results") || !journeys.some(t => t.arrival);
}

function start() {
  if (phase === "results") prepareLevel(level);
  railAttempt = railProfile?.attempt();
  railChallenge = challenge();
  phase = "playing";
  live?.update("playing");
  updateControls();
  describeTraffic();
}

function describeTraffic() {
  if (!queue.length) setStatus("Les derniers trains sont en route.");
  else if (pacePicker.value === "manual") setStatus("Prépare la voie, puis fais partir le train.");
  else setStatus("Observe la lettre du prochain train et prépare sa voie.");
}

function togglePause() {
  if (phase === "playing") {
    phase = "paused";
    setStatus("En pause. Tu peux encore changer la voie.");
  } else if (phase === "paused") {
    phase = "playing";
    describeTraffic();
  }
  live?.update(phase);
  updateControls();
}

function dispatchTrain() {
  const journey = { number: journeys.length + 1, destination: queue.shift(), decisions: [] };
  journeys.push(journey);
  trains.push({ destination: journey.destination, edge: board.entry, distance: 0, journey });
  nextDeparture = clock + LEVELS[level].interval;
  setStatus("Train " + trains.at(-1).destination.letter + " en route.");
  updateReadouts();
}

function tick(dt) {
  clock += dt;
  const rules = LEVELS[level];
  const pace = pacePicker.value;
  const room = pace === "convoy" ? trains.length < rules.capacity : trains.length === 0;
  if (queue.length && pace !== "manual" && room && clock >= nextDeparture) dispatchTrain();

  let changed = false;
  trains = trains.filter(train => {
    train.distance += TRAIN_SPEED * dt;
    if (train.distance < train.edge.length) return true;

    const stop = train.edge.to;
    if (stop.links) {
      // In a convoy the same switch may change between two trains.
      train.journey.decisions.push({ junction: stop, choice: stop.selected,
        settings: board.switches.map(j => j.selected) });
      train.distance -= train.edge.length;
      train.edge = stop.links[stop.selected];
      return true;
    }

    train.journey.arrival = stop;
    const isCorrect = stop === train.destination;
    if (isCorrect) correct++;
    else mistakes++;
    arrivals.push({ stop, isCorrect, time: clock });
    setStatus(isCorrect ? "Train " + stop.letter + " arrivé à bon port." :
      "Le train " + train.destination.letter + " est arrivé en gare " + stop.letter + ".");
    changed = true;
    if (pace === "single") nextDeparture = clock + .85;
    return false;
  });

  arrivals = arrivals.filter(arrival => clock - arrival.time < 1.5);
  if (!queue.length && !trains.length) {
    phase = "results";
    live?.update("finished");
    railProfile?.record(railAttempt, railChallenge, correct, rules.trains);
    const passed = correct >= rules.goal;
    setStatus(passed ? (level === LEVELS.length - 1 ? "Dernier niveau réussi !" : "Manche réussie !") :
      "Manche terminée. Tu peux rejouer à la vitesse qui te convient.");
    changed = true;
  }
  if (changed) updateReadouts();
}

function traceTrack(edge) {
  ctx.beginPath();
  ctx.moveTo(edge.points[0].x, edge.points[0].y);
  for (const point of edge.points.slice(1)) ctx.lineTo(point.x, point.y);
}

function drawTrack(edge, active) {
  traceTrack(edge);
  ctx.lineCap = "round";
  ctx.strokeStyle = active ? "#ffc778" : "#547181";
  ctx.lineWidth = active ? 14 : 12;
  ctx.stroke();
  ctx.strokeStyle = "#10232e";
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = active ? "#ffc778" : "#688a98";
  ctx.lineWidth = 3;
  ctx.setLineDash([3, 9]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawPreview(edge) {
  traceTrack(edge);
  ctx.strokeStyle = "#112630";
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.strokeStyle = "#91e8ff";
  ctx.lineWidth = 6;
  ctx.setLineDash([11, 9]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawStation(station, active, preview) {
  ctx.beginPath();
  ctx.roundRect(station.x - 25, station.y - 26, 87, 52, 11);
  ctx.fillStyle = "#16303e";
  ctx.fill();
  ctx.strokeStyle = preview ? "#91e8ff" : active ? "#ffcb79" : station.color;
  ctx.lineWidth = active || preview ? 4 : 2;
  if (preview) ctx.setLineDash([8, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.roundRect(station.x - 16, station.y - 18, 68, 36, 6);
  ctx.fillStyle = station.color;
  ctx.fill();
  ctx.fillStyle = "#142430";
  ctx.font = "800 28px 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(station.letter, station.x + 18, station.y + 1);
}

function drawTrain(train) {
  const p = pointOnTrack(train.edge, train.distance);
  traffic.save();
  traffic.translate(p.x, p.y);
  traffic.rotate(p.angle);

  traffic.fillStyle = "#91aab5";
  traffic.fillRect(-18, 4, 14, 4);
  traffic.beginPath();
  traffic.roundRect(-43, -13, 28, 25, 4);
  traffic.roundRect(-10, -20, 20, 32, 4);
  traffic.roundRect(5, -11, 33, 23, [3, 10, 6, 3]);
  traffic.rect(23, -19, 7, 10);
  traffic.rect(21, -21, 11, 4);
  traffic.fillStyle = train.destination.color;
  traffic.strokeStyle = "#0a1820";
  traffic.lineWidth = 4;
  traffic.stroke();
  traffic.fill();
  traffic.fillStyle = "#254855";
  traffic.beginPath();
  traffic.roundRect(-6, -16, 12, 10, 2);
  traffic.fill();
  traffic.fillStyle = "#fff1b5";
  traffic.fillRect(32, -4, 5, 5);
  for (const x of [-37, -22, 0, 15, 30]) {
    traffic.beginPath();
    traffic.arc(x, 12, 5, 0, Math.PI * 2);
    traffic.fillStyle = "#182631";
    traffic.fill();
    traffic.strokeStyle = "#abc2ca";
    traffic.lineWidth = 1.5;
    traffic.stroke();
  }
  traffic.restore();
  traffic.fillStyle = "#142430";
  traffic.font = "900 20px 'Segoe UI', sans-serif";
  traffic.textAlign = "center";
  traffic.textBaseline = "middle";
  traffic.fillText(train.destination.letter, p.x - 29 * Math.cos(p.angle), p.y - 29 * Math.sin(p.angle));
}

function renderMap() {
  ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
  ctx.fillStyle = "#112630";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = "#324a54";
  for (let x = 26; x < WIDTH - 20; x += 21) {
    for (let y = 24; y < HEIGHT - 19; y += 21) ctx.fillRect(x, y, 1.5, 1.5);
  }
  ctx.strokeStyle = "#385564";
  ctx.lineWidth = 1;
  ctx.strokeRect(17, 17, WIDTH - 34, HEIGHT - 34);

  const route = routeFrom(board.entry);
  const preview = previewJunction && routeFrom(previewJunction.links[1 - previewJunction.selected]);
  for (const edge of board.tracks) if (!route.edges.includes(edge)) drawTrack(edge, false);
  for (const edge of route.edges) drawTrack(edge, true);
  if (preview) for (const edge of preview.edges) drawPreview(edge);
  for (const station of board.stations) {
    drawStation(station, station === route.station, station === preview?.station);
  }

  ctx.fillStyle = "#98b9c8";
  ctx.font = "700 17px 'Segoe UI', sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(window.gameLanguage?.translate("ENTRÉE") ?? "ENTRÉE", entrance.x - 22, entrance.y - 35);
  ctx.fillText(window.gameLanguage?.translate("GARES") ?? "GARES", 827, 40);
  ctx.fillStyle = "#ffc778";
  ctx.fillRect(entrance.x - 10, entrance.y - 10, 10, 20);

  for (const junction of board.switches) {
    const current = junction.links[junction.selected];
    const currentStation = routeFrom(current).station.letter;
    const alternateStation = routeFrom(junction.links[1 - junction.selected]).station.letter;
    junction.currentLabel.textContent = currentStation;
    junction.alternateLabel.textContent = (matchMedia('(pointer:coarse)').matches ? "→ " : "Clic ") + alternateStation;
    junction.button.classList.toggle("lower", junction.selected === 1);
    junction.button.classList.toggle("on-route", route.edges.includes(current));
    junction.button.classList.toggle("preview-source", junction === previewJunction);
    junction.button.setAttribute("aria-label", "Aiguillage " + junction.number + ". Voie actuelle vers la gare " +
      currentStation + ". Au clic, voie vers la gare " + alternateStation + ".");
  }
  entryRouteLabel.textContent = "Depuis l’entrée · gare " + route.station.letter;
  alternateRouteLabel.toggleAttribute("data-preview", Boolean(preview));
  alternateRouteLabel.textContent = preview ? "Après un clic sur cet aiguillage · gare " + preview.station.letter :
    matchMedia('(pointer:coarse)').matches ? "Touche un aiguillage pour choisir la gare indiquée par la flèche." :
    "Survole un aiguillage pour voir la voie après le clic.";
}

function renderTraffic() {
  traffic.setTransform(trafficCanvas.width / WIDTH, 0, 0, trafficCanvas.height / HEIGHT, 0, 0);
  traffic.clearRect(0, 0, WIDTH, HEIGHT);
  for (const { stop, isCorrect, time } of arrivals) {
    traffic.beginPath();
    traffic.roundRect(stop.x - 30, stop.y - 30, 97, 60, 13);
    traffic.strokeStyle = isCorrect ? "#a2f2d2" : "#ff9ca9";
    traffic.globalAlpha = Math.max(0, 1 - (clock - time) / 1.5);
    traffic.lineWidth = 4;
    traffic.stroke();
  }
  traffic.globalAlpha = 1;
  for (const train of trains) drawTrain(train);
  if (!trains.length && queue.length) drawTrain({ edge: board.entry, distance: 0, destination: queue[0] });
}

function resize() {
  const width = Math.max(1, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)));
  const height = Math.max(1, Math.round(width * HEIGHT / WIDTH));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = trafficCanvas.width = width;
    canvas.height = trafficCanvas.height = height;
  }
  renderMap();
  renderTraffic();
}

function frame(now) {
  const dt = lastFrame ? Math.min((now - lastFrame) / 1000, .05) : 0;
  lastFrame = now;
  if (phase === "playing") {
    tick(dt * Number(speedPicker.value) / 100);
    renderTraffic();
  }
  requestAnimationFrame(frame);
}

function watchRailway() {
  let animation;
  window.GameLive.watch((data, status) => {
    cancelAnimationFrame(animation);
    if (!board || level !== data.level) {
      level = data.level;
      board = buildBoard(LEVELS[level].stations);
      mountSwitches();
      $("current-level").textContent = (level + 1) + " / " + LEVELS.length;
    }
    board.switches.forEach((junction, i) => { junction.selected = data.switches[i]; });
    correct = data.correct;
    mistakes = data.mistakes;
    queue = data.queue.map(id => board.stations[id]);
    trains = data.trains.map(([id, edge, distance]) => ({
      destination: board.stations[id], edge: board.tracks[edge], distance
    }));
    arrivals = data.arrivals.map(([id, isCorrect, age]) => ({stop: board.stations[id], isCorrect, time: -age / 1000}));
    clock = 0;
    updateReadouts();
    resize();
    const received = performance.now();
    function animate(now) {
      const dt = Math.max(0, now - received) / 1000;
      clock = dt * data.speed / 100;
      // Only move along a confirmed track. The next packet picks the branch.
      trains.forEach((train, i) => {
        train.distance = Math.min(train.edge.length, data.trains[i][2] + TRAIN_SPEED * clock);
      });
      renderTraffic();
      if (dt < .5) animation = requestAnimationFrame(animate);
    }
    if (status === "playing") animation = requestAnimationFrame(animate);
  });
  new ResizeObserver(() => { if (board) resize(); }).observe(canvas);
}

if (window.GameLive?.spectating) watchRailway();
else setupRailway();

function setupRailway() {
  LEVELS.forEach((rules, index) => levelPicker.add(new Option((index + 1) + " · " + rules.name, index)));
  function loadPlayerSettings() {
    const settings = readSettings();
    speedPicker.value = Number.isFinite(settings.speed) ? settings.speed : speedPicker.defaultValue;
    pacePicker.value = ["single", "manual", "convoy"].includes(settings.pace) ? settings.pace : "single";
    prepareLevel(Number.isInteger(settings.level) && LEVELS[settings.level] ? settings.level : 0);
  }
  document.addEventListener("game-player-changed", loadPlayerSettings);
  loadPlayerSettings();
  window.GameSave?.bind(()=>['playing','paused'].includes(phase)?[{
    level,clock,nextDeparture,correct,mistakes,railAttempt,railChallenge,speed:speedPicker.value,pace:pacePicker.value,
    switches:board.switches.map(j=>j.selected),queue:queue.map(s=>board.stations.indexOf(s)),
    journeys:journeys.map(j=>({number:j.number,destination:board.stations.indexOf(j.destination),arrival:board.stations.indexOf(j.arrival),
      decisions:j.decisions.map(d=>({...d,junction:board.switches.indexOf(d.junction)}))})),
    trains:trains.map(t=>[t.journey.number,board.tracks.indexOf(t.edge),t.distance])
  },GameSave.level(level+1)+' · '+correct+' / '+LEVELS[level].trains]:null,s=>{
    pacePicker.value=s.pace;speedPicker.value=s.speed;prepareLevel(s.level);
    ({clock,nextDeparture,correct,mistakes,railAttempt,railChallenge}=s);
    board.switches.forEach((j,i)=>j.selected=s.switches[i]);
    queue=s.queue.map(i=>board.stations[i]);
    journeys=s.journeys.map(j=>({...j,destination:board.stations[j.destination],arrival:board.stations[j.arrival],
      decisions:j.decisions.map(d=>({...d,junction:board.switches[d.junction]}))}));
    trains=s.trains.map(([number,edge,distance])=>({destination:journeys[number-1].destination,journey:journeys[number-1],edge:board.tracks[edge],distance}));
    phase='playing';togglePause();updateReadouts();resize();
  });
  new ResizeObserver(resize).observe(canvas);
  requestAnimationFrame(frame);

  document.addEventListener('game-language-change', renderMap);

  levelPicker.addEventListener("change", () => prepareLevel(Number(levelPicker.value)));
  speedPicker.addEventListener("input", saveSettings);
  pacePicker.addEventListener("change", () => {
    saveSettings();
    updateControls();
    if (phase === "playing") describeTraffic();
  });
  $("analyse").addEventListener("click", reviewJourneys);
  playButton.addEventListener("click", start);
  pauseButton.addEventListener("click", togglePause);
  launchButton.addEventListener("click", dispatchTrain);
  restartButton.addEventListener("click", () => {
    prepareLevel(level);
    start();
    restartButton.focus({ preventScroll: true });
  });
  nextButton.addEventListener("click", () => {
    prepareLevel(level + 1);
    start();
  });
  document.addEventListener("game-window-open", () => {
    if (phase === "playing") togglePause();
  });
  document.addEventListener("game-login-reload", event => {
    if (phase === "playing" || phase === "paused") event.preventDefault();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && phase === "playing") togglePause();
  });
}

// Work from the train's crossings, independently of the switches on the live map.
function reviewJourneys() {
  const { begin, pages, box, node, btn } = window.Bilan.review;
  const lower = "bas", upper = "haut";
  const arrow = side => side ? "↘" : "↗";
  function pathTo(edge, destination) {
    const junction = edge.to;
    if (!junction.links) return junction === destination ? [] : null;
    for (const [choice, link] of junction.links.entries()) {
      const tail = pathTo(link, destination);
      if (tail) return [{ junction, choice }, ...tail];
    }
    return null;
  }
  const items = journeys.filter(t => t.arrival).map(t => {
    const path = pathTo(board.entry, t.destination);
    const miss = path.findIndex((step, i) => step.choice !== t.decisions[i].choice);
    const label = `Train ${t.number} · ${t.destination.letter} ${miss < 0 ? "✓" : "→ " + t.arrival.letter + " · à revoir"}`;
    return { t, path, miss, label };
  });
  if (!items.length) return;
  const { body } = begin("Le trajet des trains",
    `Niveau ${level + 1} · ${correct} sur ${items.length} à bon port. ${mistakes ? "Choisis un train pour revoir sa route." : "Tous les trains arrivés ont rejoint leur gare."} Les essais ne changent pas ton score.`);
  const route = steps => steps.map(s => s.junction.number + " " + arrow(s.choice)).join("   ·   ");
  pages(body, items, Math.max(0, items.findIndex(row => row.miss >= 0)), ({ t, path, miss }, root) => {
    const goal = t.destination.letter;
    const wrong = miss >= 0;
    const first = wrong ? miss : 0;
    const step = path[first];
    const n = step.junction.number;
    const recap = box(root, `Train ${t.number} · Gare visée ${goal} · Arrivée ${t.arrival.letter}`);
    const map = node("canvas", null, "ls-rails");
    map.width = WIDTH; map.height = HEIGHT;
    map.setAttribute("aria-hidden", "true");
    recap.append(node("p", "Ton trajet · " + route(t.decisions) + " → " + t.arrival.letter));
    const tip = box(root, wrong ? "Le premier écart à l’aiguillage " + n : "Le bon itinéraire",
      wrong ? `Le train est parti vers le ${step.choice ? upper : lower}. Il fallait choisir le ${step.choice ? lower : upper} avant son passage. Ensuite, aucune voie ne rejoignait ${goal}.` :
        `Tu as bien orienté les ${path.length === 1 ? "voies" : "aiguillages"}. Une fois le train passé, tu peux préparer cet aiguillage pour le suivant.`, "ls-tip");
    if (wrong) tip.append(node("p", "Trajet conseillé · " + route(path) + " → " + goal));
    const drill = box(root, "À toi de guider le train",
      `Repars de l’aiguillage ${n} pour atteindre ${goal} ★. En jaune, ta voie d’essai.${wrong ? " En pointillés roses, le trajet joué." : ""}`, "ls-practice");
    // Keep the shared prefix locked, then restore the actual map just before the fork.
    const original = t.decisions[first].settings.slice();
    path.slice(0, first).forEach(s => { original[s.junction.number - 1] = s.choice; });
    let settings = original.slice();
    const controls = node("div", null, "ls-row");
    const feedback = node("p", "", "ls-feedback");
    feedback.setAttribute("role", "status");
    const buttons = board.switches.map((junction, i) => {
      const control = btn("", () => { settings[i] ^= 1; paint(); });
      controls.append(control);
      return control;
    });
    controls.append(btn("Réinitialiser", () => { settings = original.slice(); paint(); }));
    drill.append(map, controls, feedback);
    function paint() {
      const c = map.getContext("2d");
      const current = [board.entry];
      while (current.at(-1).to.links) {
        const j = current.at(-1).to;
        current.push(j.links[settings[j.number - 1]]);
      }
      const end = current.at(-1).to;
      c.fillStyle = "#112630"; c.fillRect(0, 0, WIDTH, HEIGHT);
      function line(edge, color, size, dash = []) {
        c.strokeStyle = color; c.lineWidth = size; c.setLineDash(dash);
        c.beginPath();
        for (const p of edge.points) c.lineTo(p.x, p.y);
        c.stroke(); c.setLineDash([]);
      }
      board.tracks.forEach(e => line(e, "#587488", 9));
      if (wrong) t.decisions.forEach(s => line(s.junction.links[s.choice], "#ff99ac", 14, [19, 12]));
      current.forEach(e => line(e, "#ffd47b", 8));
      c.textAlign = "center"; c.textBaseline = "middle"; c.font = "bold 40px system-ui";
      c.fillStyle = "#ffd47b"; c.fillText("▶", entrance.x, entrance.y);
      for (const s of board.stations) {
        c.fillStyle = s.color;
        c.beginPath(); c.roundRect(s.x - 25, s.y - 26, 68, 52, 10); c.fill();
        c.fillStyle = "#10202d"; c.fillText(s.letter, s.x + 9, s.y);
        if (s === t.destination) { c.fillStyle = "#95ffdc"; c.fillText("★", s.x + 76, s.y); }
      }
      board.switches.forEach((j, i) => {
        const open = current.indexOf(j.links[settings[i]]) > first;
        buttons[i].hidden = !open;
        buttons[i].textContent = `Voie ${j.number} ${arrow(settings[i])} ${settings[i] ? lower : upper}`;
        buttons[i].setAttribute("aria-label", `Inverser l’aiguillage ${j.number}, actuellement vers le ${settings[i] ? lower : upper}`);
        c.fillStyle = open ? "#ffd47b" : "#7890ae";
        c.beginPath(); c.arc(j.x,j.y,29,0,Math.PI*2); c.fill();
        c.fillStyle = "#132039"; c.fillText(j.number,j.x,j.y);
      });
      const next = path.find(s => settings[s.junction.number - 1] !== s.choice);
      feedback.textContent = !next ? `Bravo ! La voie mène bien à ${goal}.` :
        `Tu irais en gare ${end.letter}. Inverse l’aiguillage ${next.junction.number} pour te rapprocher de ${goal}.`;
    }
    paint();
  });
}
