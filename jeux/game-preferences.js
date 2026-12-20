(() => {
  'use strict';

  const pacman = 'neon-maze-';
  const math = 'ikamy.pluie-de-calculs.';
  const railKey = 'ikamy-aiguillages-settings-v1';
  const choices = (label, key, fallback, values, target) => ({label, key, fallback, values, target});
  const range = (label, key, fallback, min, max, step, unit, target) => ({label, key, fallback, type: 'range', min, max, step, unit, target});
  const toggle = (label, key, fallback = 'false') => choices(label, key, fallback, {'false': 'Désactivé', 'true': 'Activé'});
  const color = (label, key, fallback) => ({label, key, fallback, type: 'color'});
  const levels = labels => Object.fromEntries(labels.map((label, index) => [index, (index + 1) + ' · ' + label]));
  const gameFields = {
    pacman: {
      label: 'Pacman',
      fields: [
        choices('Pilotage', pacman + 'steering', type => type === 'desktop' ? 'mouse' : 'arrows', {mouse: 'Souris', arrows: 'Flèches / clavier'}),
        choices('Disposition des flèches', pacman + 'arrow-layout', type => type === 'mobile' ? 'split' : 'keypad', {keypad: 'Les quatre flèches ensemble', split: 'Réparties des deux côtés'}),
        choices('Côté du pavé', pacman + 'left-handed', 'false', {'false': 'Droite', 'true': 'Gauche'}),
        choices('Taille des commandes', pacman + 'touch-control-size', 'standard', {compact: 'Compact', standard: 'Standard', large: 'Grand'}),
        choices('Rythme du jeu', pacman + 'pace', 'relaxed', {relaxed: 'Détendu', arcade: 'Arcade'}),
        toggle('Son', pacman + 'sound'),
        range('Sensibilité de la souris', pacman + 'mouse-distance', '5', 2, 20, 1, 'px')
      ],
      advanced: [
        toggle('Mode entraînement', pacman + 'mouse-practice'),
        toggle('Recentrer la souris aux bords', pacman + 'mouse-recenter'),
        toggle('Continuer au bord', pacman + 'mouse-continue-at-edge', 'true'),
        range('Délai de recentrage', pacman + 'mouse-recenter-delay', '200', 50, 1500, 50, 'ms'),
        range('Taille du compte à rebours', pacman + 'mouse-countdown-size', '100', 100, 200, 10, '%'),
        color('Couleur du compte à rebours', pacman + 'mouse-countdown-color', '#f1f6ff'),
        choices('Quand la souris s’immobilise', pacman + 'mouse-stop', 'click', {click: 'Continuer de bouger', rest: 'S’arrêter à l’immobilité'}),
        range('Délai avant l’arrêt', pacman + 'mouse-rest-delay', '180', 60, 1000, 20, 'ms'),
        range('Taille de la flèche', pacman + 'mouse-arrow-size', '100', 100, 200, 10, '%'),
        color('Couleur de la flèche', pacman + 'mouse-arrow-color', '#a4fbff'),
        range('Vitesse du coureur', pacman + 'mouse-runner-speed', '100', 25, 100, 5, '%'),
        range('Vitesse des sentinelles', pacman + 'mouse-sentry-speed', '100', 25, 100, 5, '%')
      ]
    },
    'pluie-de-calculs': {
      label: 'Pluie de calculs',
      note: 'Le microphone se choisit dans le jeu, sur l’appareil utilisé.',
      fields: [
        choices('Mode de partie', 'round-preset', 'classic:normal', {
          'classic:easy': 'Facile', 'classic:normal': 'Normal', 'classic:hard': 'Difficile',
          'practice:practice': 'Entraînement continu', 'continuous:easy': 'Facile en continu',
          'continuous:normal': 'Normal en continu', 'continuous:hard': 'Difficile en continu',
          'timed:easy': 'Chrono · Facile', 'timed:normal': 'Chrono · Normal', 'timed:hard': 'Chrono · Difficile'
        }, 'round-preset'),
        choices('Durée du chrono', math + 'minutes', '5', {1: '1 min', 2: '2 min', 5: '5 min', 10: '10 min', 15: '15 min'}, 'round-minutes'),
        choices('Taille du clavier', math + 'keypadSize', 'normal', {compact: 'Petit', normal: 'Standard', large: 'Grand'}, 'keypad-size'),
        choices('Espacement', math + 'keypadSpacing', 'normal', {tight: 'Serré', normal: 'Standard', wide: 'Espacé'}, 'keypad-spacing'),
        choices('Taille des gouttes', math + 'dropSize', 'small', {mini: 'Mini', tiny: 'Très petites', small: 'Petites', medium: 'Moyennes', large: 'Grandes'}, 'drop-size'),
        choices('Score', math + 'scoreMode', 'points', {points: 'Points (×10)', units: 'Unités (×1)'}, 'score-mode'),
        choices('Langue vocale', math + 'voiceLanguage', 'fr-FR', {'fr-FR': 'Français', 'en-US': 'English', 'pt-BR':'Português (Brasil)'}, 'voice-language')
      ]
    },
    aiguillages: {
      label: 'Aiguillages',
      fields: [
        choices('Niveau', 'level', '0', levels(['Premières voies', 'Bifurcations', 'Réseau régional', 'Grand réseau', 'Heure de pointe']), 'level'),
        choices('Départs', 'pace', 'single', {single: 'Un par un', manual: 'À mon rythme', convoy: 'En convoi'}, 'pace'),
        range('Vitesse', 'speed', '55', 15, 120, 5, '%', 'speed')
      ]
    },
    rebond: {
      label: 'Rebond',
      fields: [choices('Niveau de départ', 'ikamy-rebond-start-level', '0', levels(['Trajectoires', 'Placement', 'Échanges', 'Réflexes', 'Finale']), 'start-level')]
    },
    'coffre-secret': {
      label: 'Le Coffre secret',
      fields: [
        choices('Longueur du prochain code', 'coffre.length', '3', {3:'3 chiffres',4:'4 chiffres',5:'5 chiffres'}),
        choices('Jouer par survol', 'coffre.dwell', '0', {'0': 'Désactivé', '450': '0,45 s', '750': '0,75 s', '1200': '1,2 s'}),
        choices('Son', 'coffre.sound', 'off', {off: 'Désactivé', on: 'Activé'})
      ]
    },
    embouteillage: {
      label: 'Embouteillage',
      fields: [
        choices('Parking de départ', 'parking.level', '1', Object.fromEntries(Array.from({length:12}, (_,i)=>[i+1, 'Parking '+String(i+1).padStart(2,'0')]))),
        choices('Jouer par survol', 'parking.dwell', '0', {'0': 'Désactivé', '450': '0,45 s', '750': '0,75 s', '1200': '1,2 s'}),
        choices('Son', 'parking.sound', 'off', {off: 'Désactivé', on: 'Activé'})
      ]
    },
    'mot-mystere': {
      label: 'Mot Mystère',
      fields: [
        choices('Longueur du prochain mot', 'mystere.length', '5', {'5': '5 lettres', '6': '6 lettres', '7': '7 lettres'}),
        choices('Clavier', 'mystere.keys', 'azerty', {azerty: 'AZERTY', qwertz: 'QWERTZ', qwerty: 'QWERTY'}),
        choices('Jouer par survol', 'mystere.dwell', '0', {'0': 'Désactivé', '450': '0,45 s', '750': '0,75 s', '1200': '1,2 s'}),
        choices('Son', 'mystere.sound', 'off', {off: 'Désactivé', on: 'Activé'})
      ]
    },
    'la-chute-des-lettres': {
      label: 'La Chute des lettres',
      fields: [
        choices('Vitesse de chute', 'lettres.pace', 'easy', {easy: 'Douce', normal: 'Normale', fast: 'Rapide'}),
        choices('Jouer par survol', 'lettres.dwell', '0', {'0': 'Désactivé', '450': '0,45 s', '750': '0,75 s', '1200': '1,2 s'}),
        choices('Son', 'lettres.sound', 'off', {off: 'Désactivé', on: 'Activé'})
      ]
    },
    'port-azur': {
      label: 'Port Azur',
      fields: [
        choices('Jouer par survol', 'azur.hover', '0', {'0': 'Désactivé', '800': '0,8 s', '1200': '1,2 s', '1800': '1,8 s'}),
        choices('Tir automatique', 'azur.fire', 'no', {no: 'Désactivé', yes: 'Activé'}),
        choices('Vitesse', 'azur.pace', '1', {'1': '100 %', '0.65': '65 %'}),
        choices('Son', 'azur.sound', 'yes', {yes: 'Activé', no: 'Désactivé'})
      ]
    },
    'riviera-rush': {
      label: 'Riviera Rush',
      fields: [
        choices('Rythme de la prochaine course', 'riviera.pace', 'easy', {easy: 'Balade', arcade: 'Arcade'}, 'pace'),
        choices('Pointeur de la souris', 'riviera.pointerMode', 'center', {center:'Centré', free:'Libre'}, 'pointerMode'),
        choices('Freinage à la souris', 'riviera.mouseBrake', 'soft', {soft:'Progressif', classic:'Classique'}, 'mouseBrake'),
        range('Mouvement minimum de la souris', 'riviera.sensitivity', '5', 2, 20, 1, 'px', 'sensitivity'),
        choices('Disposition des flèches', 'riviera.layout', 'split', {split: 'Réparties', left: 'Pavé à gauche', right: 'Pavé à droite'}, 'layout'),
        choices('Taille des commandes', 'riviera.size', 'normal', {small: 'Compacte', normal: 'Normale', large: 'Grande'}, 'size'),
        choices('Son', 'riviera.sound', 'off', {off: 'Désactivé', on: 'Activé'})
      ]
    },
    snake: {label: 'Snake', fields: []},
    solitaire: {label: 'Solitaire', fields: [choices('Tirage', 'ikamy.solitaire.draw-count', '1', {'1': 'Une carte', '3': 'Trois cartes'}, 'draw-count')]}
  };

  for (const slug of ['billard-des-cantons','lac-aux-miroirs','regate-des-lanternes','echos-du-leman','canaux-des-alpes','chrono-des-cols']) {
    gameFields[slug] = {label:window.ikamyGameConfig.games[slug], fields:[
      choices('Commandes', slug+'.controls', 'auto', {auto:'Selon le profil', standard:'Classiques', mouse:'Souris sans clic'}),
      toggle('Son', slug+'.sound')
    ]};
  }

  function create(tag, text, className) {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    return element;
  }

  function write(element, text) {
    if (window.gameLanguage) window.gameLanguage.write(element, text);
    else element.textContent = text;
  }

  function settingKey(key, device) {
    return key === pacman + 'steering' && device !== 'desktop' ? pacman + 'touch-steering' : key;
  }

  function railValues(storage, device) {
    try { return JSON.parse(storage.getItem(railKey, device)) ?? {}; }
    catch { return {}; }
  }

  function readField(game, field, storage, device) {
    if (game === 'aiguillages') return railValues(storage, device)[field.key];
    if (field.key === 'round-preset') {
      const mode = storage.getItem(math + 'gameMode', device) ?? 'classic';
      const level = storage.getItem(math + 'difficulty', device) ?? 'normal';
      return mode === 'practice' ? 'practice:practice' : mode + ':' + level;
    }
    return storage.getItem(settingKey(field.key, device), device);
  }

  function writeField(game, field, storage, device, value) {
    if (game === 'aiguillages') {
      const settings = {level: 0, pace: 'single', speed: 55, ...railValues(storage, device)};
      settings[field.key] = field.key === 'pace' ? value : Number(value);
      storage.setItem(railKey, JSON.stringify(settings), device);
    } else if (field.key === 'round-preset') {
      const [mode, level] = value.split(':');
      storage.setItem(math + 'gameMode', mode, device);
      storage.setItem(math + 'difficulty', level, device);
    } else {
      storage.setItem(settingKey(field.key, device), value, device);
    }
  }

  function applyToOpenGame(field, value) {
    if (field.target) {
      const control = document.getElementById(field.target);
      if (control) {
        control.value = value;
        control.dispatchEvent(new Event(field.type === 'range' ? 'input' : 'change', {bubbles: true}));
      }
    } else {
      window.ikamyGame.applyGamePreference?.(field.key, value);
    }
  }

  function select(values) {
    const control = create('select');
    for (const [value, label] of Object.entries(values)) control.add(new Option(label, value));
    return control;
  }

  window.mountGameProfile = (content, {game, device: currentDevice, player, picker, preferencesForGame, selectPlayer}) => {
    const tabs = create('div', '', 'game-profile-tabs');
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', 'Profil joueur');
    const account = create('section', '', 'game-profile-section');
    const settings = create('section', '', 'game-profile-section');
    account.id = 'game-profile-account';
    settings.id = 'game-profile-settings';
    const accountButton = create('button', 'Compte');
    const settingsButton = create('button', 'Réglages');
    const buttons = [accountButton, settingsButton];
    for (const [index, panel] of [account, settings].entries()) {
      panel.setAttribute('role', 'tabpanel');
      const button = buttons[index];
      button.type = 'button';
      button.id = panel.id + '-tab';
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-controls', panel.id);
      panel.setAttribute('aria-labelledby', button.id);
      tabs.append(button);
    }

    account.append(...content.childNodes);
    if (picker) {
      const pickerLabel = create('label', 'Joueur actif', 'game-profile-player-select');
      const pickerControl = create('select');
      pickerControl.translate = false;
      pickerControl.add(new Option(picker.personal ?? (window.gameLanguage?.translate('Invité') ?? 'Invité'), '0'));
      for (const choice of picker.choices) pickerControl.add(new Option(choice.nickname, String(choice.id)));
      pickerControl.value = String(picker.selected);
      pickerControl.addEventListener('change', async () => {
        pickerControl.disabled = true;
        await selectPlayer(pickerControl.value);
      });
      pickerLabel.append(pickerControl);
      account.prepend(pickerLabel);
    }

    const identity = create('p', '', 'game-profile-settings-player');
    identity.append(create('span', 'Joueur actif'));
    const name = create('strong', player?.nickname ?? 'Invité');
    name.translate = !player;
    identity.append(name);
    const gameLabel = create('label', 'Jeu', 'game-profile-player-select');
    const catalog = window.ikamyGameConfig.games ?? Object.fromEntries(Object.entries(gameFields).map(([slug, config]) => [slug, config.label]));
    const gamePicker = select(catalog);
    gamePicker.value = game;
    gameLabel.append(gamePicker);
    const deviceButtons = create('div', '', 'game-profile-devices');
    deviceButtons.setAttribute('role', 'group');
    deviceButtons.setAttribute('aria-label', 'Réglages par appareil');
    const form = create('div');
    const status = create('p', '', 'game-profile-settings-status');
    status.setAttribute('role', 'status');
    let device = currentDevice;
    let loadVersion = 0;
    let saveVersion = 0;

    function makeField(field, slug, storage, type, layoutLabel) {
      const title = create('span', field.label);
      const lengths = field.key === 'mystere.length';
      const label = create(lengths ? 'div' : 'label', '', 'game-profile-field');
      const control = lengths ? create('div', '', 'game-profile-devices') : field.values ? select(field.values) : create('input');
      control.dataset.gamePreference = field.key;
      if (field.type) control.type = field.type;
      if (field.type === 'range') Object.assign(control, {min: field.min, max: field.max, step: field.step});
      const fallback = typeof field.fallback === 'function' ? field.fallback(type) : field.fallback;
      const value = readField(slug, field, storage, type);
      control.value = (field.values && !Object.hasOwn(field.values, value)) ? fallback : value ?? fallback;
      const amount = field.unit ? create('output', control.value + ' ' + field.unit) : null;
      label.append(title, control);
      if (lengths) {
        label.style.gridColumn = '1 / -1';
        control.setAttribute('role', 'group');
        control.setAttribute('aria-label', field.label);
        for (const [size, text] of Object.entries(field.values)) {
          const button = create('button', text, 'ikamy-button');
          button.type = 'button';
          button.setAttribute('aria-pressed', size === control.value);
          button.onclick = () => {
            control.value = size;
            for (const item of control.children) item.setAttribute('aria-pressed', item === button);
            control.dispatchEvent(new Event('change', {bubbles: true}));
          };
          control.append(button);
        }
      }
      if (amount) {
        label.append(amount);
        control.addEventListener('input', () => { amount.value = control.value + ' ' + field.unit; });
      }
      if (field.key === pacman + 'left-handed') {
        layoutLabel.setTitle(title);
      }
      if (field.key === pacman + 'arrow-layout') {
        layoutLabel.setMode(control.value);
      }
      control.addEventListener('change', async () => {
        const version = ++saveVersion;
        write(status, 'Enregistrement…');
        if (field.key === pacman + 'arrow-layout') layoutLabel.setMode(control.value);
        try {
          writeField(slug, field, storage, type, control.value);
          if (slug === game && type === currentDevice) applyToOpenGame(field, control.value);
          const saved = await storage.save();
          if (version === saveVersion) write(status, saved ? 'Réglage enregistré.' : 'Réglage en attente de synchronisation.');
        } catch {
          if (version === saveVersion) write(status, 'Impossible d’enregistrer ce réglage.');
        }
      });
      return label;
    }

    async function showSettings() {
      const version = ++loadVersion;
      saveVersion++;
      const slug = gamePicker.value;
      const type = device;
      const config = gameFields[slug] ?? {fields: []};
      form.replaceChildren();
      if (!config.fields.length) {
        write(status, 'Ce jeu n’a pas de réglages par appareil.');
        return;
      }
      write(status, 'Chargement…');
      try {
        const storage = await preferencesForGame(slug);
        if (version !== loadVersion) return;
        let side;
        let split = false;
        const layoutLabel = {
          setMode(value) { split = value === 'split'; if (side) write(side, split ? 'Côté des flèches haut et bas' : 'Côté du pavé'); },
          setTitle(title) { side = title; if (split) write(side, 'Côté des flèches haut et bas'); }
        };
        const fields = create('div', '', 'game-profile-fields');
        fields.append(...config.fields.map(field => makeField(field, slug, storage, type, layoutLabel)));
        form.append(fields);
        if (config.advanced) {
          const details = create('details', '', 'game-profile-advanced');
          const more = create('div', '', 'game-profile-fields');
          more.append(...config.advanced.map(field => makeField(field, slug, storage, type, layoutLabel)));
          details.append(create('summary', 'Options avancées de la souris'), more);
          form.append(details);
        }
        if (config.note) form.append(create('p', config.note, 'game-club-note game-profile-device-note'));
        write(status, player ? 'Les modifications sont enregistrées automatiquement pour l’appareil sélectionné.'
          : 'En mode invité, les réglages sont enregistrés dans ce navigateur.');
      } catch {
        if (version !== loadVersion) return;
        write(status, 'Impossible de charger les réglages.');
        const retry = create('button', 'Réessayer', 'ikamy-button');
        retry.type = 'button';
        retry.addEventListener('click', () => showSettings());
        form.append(retry);
      }
    }

    for (const [type, title] of Object.entries({mobile: 'Mobile', tablet: 'Tablette', desktop: 'PC / Mac'})) {
      const button = create('button', title, 'ikamy-button');
      button.type = 'button';
      button.dataset.preferenceDevice = type;
      button.setAttribute('aria-pressed', type === device);
      if (type === currentDevice) button.append(create('small', 'Appareil actuel'));
      button.addEventListener('click', () => {
        if (type === device) return;
        device = type;
        for (const item of deviceButtons.children) item.setAttribute('aria-pressed', item === button);
        showSettings();
      });
      deviceButtons.append(button);
    }
    gamePicker.addEventListener('change', showSettings);
    settings.append(identity, gameLabel, deviceButtons, form, status);

    function showTab(index) {
      account.hidden = index !== 0;
      settings.hidden = index !== 1;
      buttons.forEach((button, i) => {
        button.setAttribute('aria-selected', i === index);
        button.tabIndex = i === index ? 0 : -1;
      });
      if (index === 1 && loadVersion === 0) showSettings();
    }
    buttons.forEach((button, index) => {
      button.addEventListener('click', () => showTab(index));
      button.addEventListener('keydown', event => {
        if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
        event.preventDefault();
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : 1 - index;
        showTab(next);
        buttons[next].focus();
      });
    });

    content.append(tabs, account, settings);
    showTab(0);
    accountButton.focus({preventScroll: true});
    return true;
  };
})();
