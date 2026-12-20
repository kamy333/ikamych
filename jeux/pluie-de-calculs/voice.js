(() => {
  'use strict';
  if (window.GameLive?.spectating || new URLSearchParams(location.search).has('replay')) return;

  const toggle = document.querySelector('#voice-toggle');
  const language = document.querySelector('#voice-language');
  const status = document.querySelector('#voice-status');
  const inputStatus = document.querySelector('#voice-input');
  const device = document.querySelector('#voice-device');
  const showDevices = document.querySelector('#voice-devices');
  const deviceStatus = document.querySelector('#voice-device-status');
  const options = document.querySelector('#game-options');
  const levelControl = document.querySelector('#voice-level-control');
  const level = document.querySelector('#voice-level');
  const answer = document.querySelector('#answer');
  const round = document.querySelector('#round');
  const practice = document.querySelector('#start-practice');
  const stop = document.querySelector('#stop-round');
  const historyDialog = document.querySelector('#history-dialog');
  const openHistory = document.querySelector('#open-history');
  const closeHistory = document.querySelector('#close-history');
  const Audio = window.AudioContext || window.webkitAudioContext;
  const media = navigator.mediaDevices;
  const voiceAssets = new URL('voice-models/', document.baseURI);
  const playerProfile = window.ikamyGame;
  const preferenceKey = 'ikamy.pluie-de-calculs.voiceLanguage';
  const deviceKey = () => 'ikamy.pluie-de-calculs.voiceDevice' + (playerProfile?.player ? '.player.' + playerProfile.player.id : '');
  const unavailableDevice = 'Le micro choisi est indisponible. Rebranche-le ou change le micro dans Options.';
  const deviceErrors = new Set(['NotFoundError', 'OverconstrainedError', 'NotReadableError']);
  const frenchSmall = ['zero', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'];
  const englishSmall = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const frenchTens = new Map([['vingt', 20], ['trente', 30], ['quarante', 40], ['cinquante', 50], ['soixante', 60], ['septante', 70], ['huitante', 80], ['nonante', 90]]);
  const englishTens = new Map([['twenty', 20], ['thirty', 30], ['forty', 40], ['fifty', 50], ['sixty', 60], ['seventy', 70], ['eighty', 80], ['ninety', 90]]);
  const confirmationWords = new Set(['ok', 'okay', 'valide', 'confirm', 'confirmar', 'confirma']);
  const portugueseSmall = ['zero','um','dois','três','quatro','cinco','seis','sete','oito','nove','dez','onze','doze','treze','quatorze','quinze','dezesseis','dezessete','dezoito','dezenove'];
  const portugueseTens = ['', '', 'vinte','trinta','quarenta','cinquenta','sessenta','setenta','oitenta','noventa'];
  function portugueseNumber(n) {
    if (n<20) return portugueseSmall[n];
    if (n===100) return 'cem';
    if (n>100) return 'cento e '+portugueseNumber(n-100);
    return portugueseTens[Math.floor(n/10)] + (n%10 ? ' e '+portugueseSmall[n%10] : '');
  }
  // Use the same vocabulary for recognition and parsing, including unaccented transcripts.
  const portugueseAnswers = new Map(Array.from({length:145},(_,n)=>[wordsFrom(portugueseNumber(n)).filter(w=>w!=='e').join(' '),n]));

  let enabled = false;
  let selectedExplicitly = false;
  let current;
  let library;
  let preferredDevice;
  let microphoneProbe;
  let microphones = new Map();

  function message(text) {
    status.textContent = text;
  }

  function numberUnderHundred(words, french) {
    if (!words.length) return 0;
    const small = french ? frenchSmall : englishSmall;
    const tens = french ? frenchTens : englishTens;
    const firstSmall = small.indexOf(words[0]);
    if (words.length === 1 && firstSmall >= 0) return firstSmall;
    if (french && words[0] === 'dix' && words.length === 2) {
      const units = small.indexOf(words[1]);
      return units >= 7 && units <= 9 ? 10 + units : null;
    }

    if (french && words[0] === 'quatre' && /^(vingt|vingts)$/.test(words[1] ?? '')) {
      const tail = numberUnderHundred(words.slice(2), true);
      return tail !== null && tail <= 19 ? 80 + tail : null;
    }

    const ten = tens.get(words[0]);
    if (ten === undefined) return null;
    if (words.length === 1) return ten;
    if (french && ten === 60 && words.length <= 3) {
      const tail = numberUnderHundred(words.slice(1), true);
      return tail !== null && tail > 0 && tail <= 19 ? ten + tail : null;
    }
    const units = small.indexOf(words[1]);
    return words.length === 2 && units > 0 && units <= 9 ? ten + units : null;
  }

  function parseNumber(words, locale) {
    if (words.length === 1 && /^\d{1,3}$/.test(words[0])) return Number(words[0]);
    if (!words.length) return null;
    if (locale==='pt-BR') {
      const key=words.filter(w=>w!=='e').map(w=>w==='catorze'?'quatorze':w).join(' ');
      return portugueseAnswers.get(key) ?? null;
    }
    const french = locale === 'fr-FR';
    const numberWords = words.filter(word => word !== (french ? 'et' : 'and'));
    if (!numberWords.length) return null;
    const hundred = numberWords.findIndex(word => french ? /^cents?$/.test(word) : word === 'hundred');
    if (hundred < 0) return numberUnderHundred(numberWords, french);
    const hundreds = hundred === 0 && french ? 1 : (french ? frenchSmall : englishSmall).indexOf(numberWords[0]);
    if (hundred > 1 || hundreds < 1 || hundreds > 9) return null;
    const tail = numberUnderHundred(numberWords.slice(hundred + 1), french);
    return tail === null ? null : 100 * hundreds + tail;
  }

  function wordsFrom(transcript) {
    return transcript.toLowerCase().normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\bo\s+k\b/g, 'ok')
      .trim().split(/\s+/).filter(Boolean);
  }

  function practiceInput() {
    return window.rainReview.isOpen() && !document.querySelector('#drill').hidden && !document.querySelector('#drill-form').hidden
      ? document.querySelector('#drill-answer') : null;
  }

  function enterNumber(words, locale, field) {
    const value = parseNumber(words, locale);
    if (value === null) {
      message('Nombre non reconnu. Réessaie avec « nombre, OK ».');
      return false;
    }
    field.value = String(value);
    return true;
  }

  function handleSpeech(transcript, locale) {
    const words = wordsFrom(transcript);
    const command = words.join(' ');
    const phrase = locale==='pt-BR' ? ({
      jogar:'play', continuar:'resume', pausar:'pause', pausa:'pause', parar:'stop',
      apagar:'clear', limpar:'clear', treino:'practice', treinar:'practice',
      historico:'history', fechar:'close', 'desligar microfone':'microphone off'
    }[command] ?? command) : command;
    if (!words.length) return;

    if (phrase === 'couper le micro' || phrase === 'microphone off') {
      disable('Micro coupé.');
      return;
    }
    if (window.rainReview.isOpen()) {
      const field = practiceInput();
      if (['fermer', 'close'].includes(phrase)) window.rainReview.close();
      else if (field) {
        if (phrase === 'effacer' || phrase === 'clear') field.value = '';
        else submitNumbers(words, locale, field);
      }
      return;
    }
    if (historyDialog.open) {
      if (['fermer', 'close', 'close history'].includes(phrase)) closeHistory.click();
      return;
    }
    if (phrase === 'historique' || phrase === 'history') {
      openHistory.click();
      return;
    }
    if (phrase === 'entrainement' || phrase === 'practice') {
      practice.click();
      return;
    }
    if (['arreter', 'arrete', 'stop'].includes(phrase)) {
      if (!stop.hidden) stop.click();
      return;
    }
    if (answer.disabled) {
      if (['jouer', 'reprendre', 'play', 'resume'].includes(phrase)) round.click();
      else message('Mode vocal en attente de la partie.');
      return;
    }
    if (phrase === 'pause') {
      round.click();
      return;
    }
    if (phrase === 'effacer' || phrase === 'clear') {
      answer.value = '';
      message('Dis un nombre, puis « OK ».');
      return;
    }

    submitNumbers(words, locale, answer);
  }

  function submitNumbers(words, locale, field) {
    let pending = [];
    for (const word of words) {
      if (!confirmationWords.has(word)) {
        pending.push(word);
        continue;
      }
      if ((!pending.length || enterNumber(pending, locale, field)) && field.value) field.form.requestSubmit();
      if (field.form.hidden) return;
      pending = [];
    }
    if (pending.length && enterNumber(pending, locale, field)) message('Nombre entendu. Dis « OK » pour valider.');
  }

  function frenchNumber(value, swiss = false) {
    if (value === 0) return 'zéro';
    if (value < frenchSmall.length) return frenchSmall[value];
    if (value < 20) return `dix ${frenchSmall[value - 10]}`;
    if (value === 100) return 'cent';
    if (value > 100) return `cent ${frenchNumber(value - 100, swiss)}`;
    if (!swiss && value >= 80) {
      return value === 80 ? 'quatre vingts' : `quatre vingt ${frenchNumber(value - 80)}`;
    }
    if (!swiss && value >= 70) {
      return value === 71 ? 'soixante et onze' : `soixante ${frenchNumber(value - 60)}`;
    }
    const units = value % 10;
    const ten = Array.from(frenchTens.keys())[Math.floor(value / 10) - 2];
    if (!units) return ten;
    return `${ten} ${units === 1 ? 'et ' : ''}${frenchSmall[units]}`;
  }

  function englishNumber(value, and = false) {
    if (value < englishSmall.length) return englishSmall[value];
    if (value === 100) return 'one hundred';
    if (value > 100) return `one hundred ${and ? 'and ' : ''}${englishNumber(value - 100)}`;
    const units = value % 10;
    const ten = Array.from(englishTens.keys())[Math.floor(value / 10) - 2];
    return units ? `${ten} ${englishSmall[units]}` : ten;
  }

  function vocabulary(locale) {
    const french = locale === 'fr-FR';
    const pt = locale==='pt-BR';
    const confirmations = pt ? ['ok','confirmar','confirma'] : ['ok', 'okay', french ? 'valide' : 'confirm'];
    const phrases = new Set([...confirmations, '[unk]', 'pause', 'stop']);
    const commands = pt
      ? ['jogar','continuar','pausar','pausa','parar','apagar','limpar','treino','treinar','histórico','fechar','desligar microfone']
      : french
      ? ['jouer', 'reprendre', 'effacer', 'couper le micro', 'entraînement', 'entrainement', 'arrêter', 'arrête', 'historique', 'fermer']
      : ['play', 'resume', 'clear', 'microphone off', 'practice', 'history', 'close', 'close history'];
    for (const command of commands) {
      phrases.add(command);
    }
    const spell = pt ? portugueseNumber : french ? frenchNumber : englishNumber;
    for (let value = 0; value <= 144; value++) {
      const numbers = new Set([spell(value), spell(value, true)]);
      if (pt && (value===14 || value===114)) numbers.add(spell(value).replace('quatorze','catorze'));
      if (french) {
        for (const number of [...numbers]) numbers.add(number.replace(/ /g, '-'));
        if (value === 0) numbers.add('zero');
      }
      for (const number of numbers) {
        phrases.add(number);
        for (const confirmation of confirmations) phrases.add(`${number} ${confirmation}`);
      }
    }
    return JSON.stringify([...phrases]);
  }

  function loadLibrary() {
    if (window.Vosk) return Promise.resolve(window.Vosk);
    if (!library) {
      library = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = new URL('vosk.js', voiceAssets).href;
        script.addEventListener('load', () => resolve(window.Vosk), { once: true });
        script.addEventListener('error', () => reject(new Error('Voice engine unavailable')), { once: true });
        document.head.append(script);
      }).catch(error => {
        library = undefined;
        throw error;
      });
    }
    return library;
  }

  function waitForModel(session) {
    return new Promise((resolve, reject) => {
      function finish(error) {
        clearTimeout(timeout);
        session.cancelLoad = undefined;
        if (error) reject(error);
        else resolve();
      }
      const timeout = setTimeout(() => finish(new Error('Voice model timed out')), 120000);
      session.cancelLoad = () => finish(new Error('Voice model cancelled'));
      session.model.on('load', event => finish(event.result ? undefined : new Error('Voice model unavailable')));
      session.model.on('error', event => finish(new Error(event.error)));
    });
  }

  function updateToggle() {
    const listening = Boolean(current?.listening);
    toggle.textContent = listening ? 'Couper le micro' : enabled ? 'Annuler' : 'Mode vocal';
    toggle.setAttribute('aria-pressed', String(listening));
    toggle.setAttribute('aria-busy', String(enabled && !listening));
  }

  function updateDeviceOptions() {
    device.length = 1;
    for (const [id, label] of microphones) device.add(new Option(label, id));
    if (preferredDevice && !microphones.has(preferredDevice.id)) {
      device.add(new Option(preferredDevice.label, preferredDevice.id));
    }
    device.value = preferredDevice?.id ?? '';
    showDevices.textContent = microphones.size ? 'Actualiser les micros' : 'Afficher les micros';
  }

  async function refreshMicrophones() {
    if (!media.enumerateDevices || document.hidden) return false;
    try {
      const devices = (await media.enumerateDevices()).filter(({ kind, deviceId, label }) =>
        kind === 'audioinput' && label && deviceId && deviceId !== 'default' && deviceId !== 'communications');
      if (!devices.length) return false;
      microphones = new Map(devices.map(({ deviceId, label }) => [deviceId, label]));
      updateDeviceOptions();
      return true;
    } catch {
      return false;
    }
  }

  function stopMicrophoneProbe() {
    microphoneProbe?.getTracks().forEach(track => track.stop());
    microphoneProbe = undefined;
  }

  async function showMicrophones() {
    showDevices.disabled = true;
    deviceStatus.textContent = '';
    const selected = preferredDevice;
    try {
      if (await refreshMicrophones() || enabled || document.hidden) return;
      deviceStatus.textContent = 'Autorise le micro pour afficher les entrées de cet appareil.';
      microphoneProbe = await media.getUserMedia({ audio: selected ? { deviceId: { exact: selected.id } } : true });
      deviceStatus.textContent = await refreshMicrophones() ? '' : 'Aucun microphone disponible.';
    } catch (error) {
      if (selected && deviceErrors.has(error.name)) deviceStatus.textContent = unavailableDevice;
      else if (error.name === 'NotFoundError') deviceStatus.textContent = 'Aucun microphone disponible.';
      else deviceStatus.textContent = 'Impossible d’afficher les micros. Vérifie les autorisations du navigateur.';
    } finally {
      stopMicrophoneProbe();
      showDevices.disabled = false;
    }
  }

  function stopListening() {
    const previous = current;
    current = undefined;
    previous?.cancelLoad?.();
    previous?.stream?.getTracks().forEach(track => track.stop());
    previous?.capture?.disconnect();
    previous?.recognizer?.remove();
    previous?.model?.terminate();
    previous?.audio?.close().catch(() => {});
    inputStatus.textContent = '';
    level.value = level.min;
    levelControl.hidden = true;
    updateToggle();
  }

  function disable(reason) {
    enabled = false;
    stopListening();
    message(reason);
  }

  async function listen() {
    if (!enabled || current || document.hidden) return;
    const locale = language.value;
    const selected = preferredDevice;
    const session = {};
    current = session;
    updateToggle();
    message('Chargement du modèle vocal…');
    try {
      session.audio = new Audio();
      await session.audio.resume();
      const vosk = await loadLibrary();
      if (current !== session) return;
      session.model = new vosk.Model(new URL(`${locale}.tar.gz`, voiceAssets).href, -2);
      await waitForModel(session);
    } catch {
      if (current === session) disable('Le modèle vocal n’a pas pu être chargé. Réessaie en activant le mode vocal.');
      return;
    }
    if (current !== session) return;

    message('En attente de l’autorisation du micro…');
    try {
      const stream = await media.getUserMedia({
        audio: {
          ...(selected && { deviceId: { exact: selected.id } }),
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: { ideal: true },
        },
      });
      if (current !== session) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      session.stream = stream;
      const [track] = stream.getAudioTracks();
      const actualId = track.getSettings().deviceId;
      if (selected && actualId && actualId !== selected.id) {
        disable(unavailableDevice);
        return;
      }
      track.addEventListener('ended', () => {
        if (current === session) disable(selected ? unavailableDevice : 'Micro indisponible. Vérifie le micro et les autorisations.');
      }, { once: true });
      refreshMicrophones();
      message('Préparation de l’écoute…');
      const { audio, model } = session;
      await audio.audioWorklet.addModule('voice-capture.js');
      if (current !== session) return;
      const recognizer = new model.KaldiRecognizer(audio.sampleRate, vocabulary(locale));
      session.recognizer = recognizer;
      let confirmation = '';
      let finalizing = false;
      recognizer.on('partialresult', event => {
        if (current !== session || finalizing) return;
        const words = wordsFrom(event.result.partial);
        const command = words.pop();
        const field = practiceInput() ?? answer;
        const hasAnswer = words.length ? parseNumber(words, locale) !== null : Boolean(field.value);
        const candidate = !field.disabled && confirmationWords.has(command) && hasAnswer
          ? [...words, command].join(' ')
          : '';
        if (candidate && candidate === confirmation) {
          finalizing = true;
          recognizer.retrieveFinalResult();
        }
        confirmation = candidate;
      });
      recognizer.on('result', event => {
        confirmation = '';
        finalizing = false;
        if (current === session && event.result.text) handleSpeech(event.result.text, locale);
      });
      recognizer.on('error', () => {
        if (current === session) disable('Écoute interrompue. Réactive le mode vocal pour réessayer.');
      });
      const capture = new AudioWorkletNode(audio, 'ikamy-game-voice', { channelCount: 1 });
      session.capture = capture;
      capture.port.onmessage = event => {
        if (current !== session) return;
        const samples = event.data;
        recognizer.acceptWaveformFloat(samples, audio.sampleRate);
        if (!options.hidden) {
          let peak = 0;
          for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
          const decibels = 20 * Math.log10(peak);
          level.value = Math.max(level.min, Math.min(level.max, decibels));
        }
      };
      audio.createMediaStreamSource(stream).connect(capture);
      capture.connect(audio.destination);
      session.listening = true;
      updateToggle();
      const actualLabel = track.label || microphones.get(actualId) || selected?.label || 'Microphone sans nom';
      inputStatus.textContent = `Micro utilisé : ${actualLabel}`;
      deviceStatus.textContent = '';
      levelControl.hidden = false;
      message('Écoute sur cet appareil.');
    } catch (error) {
      if (current !== session) return;
      if (selected && deviceErrors.has(error.name)) {
        disable(unavailableDevice);
        return;
      }
      disable(error.name === 'NotAllowedError'
        ? 'Autorise le micro pour jouer à la voix.'
        : 'Micro indisponible. Vérifie le micro et les autorisations.');
    }
  }

  const gameLocale = () => ({en:'en-US','pt-BR':'pt-BR'})[document.documentElement.lang] || 'fr-FR';
  function showVoiceGuide() {
    const [start, confirm, train, pause, resume, stop] = {
      'fr-FR':['Jouer','Valide','Entraînement','Pause','Reprendre','Arrêter'],
      'en-US':['Play','Confirm','Practice','Pause','Resume','Stop'],
      'pt-BR':['Jogar','Confirmar','Treinar','Pausar','Continuar','Parar']
    }[language.value];
    const guide = document.querySelector('#voice-guide');
    guide.translate = false;
    guide.textContent = {
      fr: 'Dis « '+start+' », puis un nombre suivi de « OK » ou « '+confirm+' ». Autres commandes possibles — « '+train+' », « '+pause+' », « '+resume+' » et « '+stop+' ». La voix est traitée sur cet appareil.',
      en: 'Say “'+start+'”, then a number followed by “OK” or “'+confirm+'”. You can also say “'+train+'”, “'+pause+'”, “'+resume+'” or “'+stop+'”. Speech is processed on this device.',
      'pt-BR': 'Diga “'+start+'”, depois um número seguido de “OK” ou “'+confirm+'”. Você também pode dizer “'+train+'”, “'+pause+'”, “'+resume+'” ou “'+stop+'”. A voz é processada neste aparelho.'
    }[document.documentElement.lang];
  }
  document.addEventListener('game-language-change',followGameLanguage);
  language.addEventListener('change',showVoiceGuide);
  language.value=gameLocale();
  showVoiceGuide();
  if (!window.isSecureContext) {
    toggle.disabled = true;
    device.disabled = true;
    showDevices.disabled = true;
    message('Pour utiliser le micro, ouvre le jeu en HTTPS ou sur localhost.');
    return;
  }

  if (!Audio || !window.AudioWorkletNode || !media?.getUserMedia) {
    toggle.disabled = true;
    device.disabled = true;
    showDevices.disabled = true;
    message('Voix indisponible dans ce navigateur. Essaie Chrome.');
    return;
  }

  function loadPreferredDevice() {
    preferredDevice = undefined;
    try {
      const saved = JSON.parse(localStorage.getItem(deviceKey()));
      if (typeof saved?.id === 'string' && saved.id && typeof saved.label === 'string') preferredDevice = saved;
    } catch { /* Use the default microphone. */ }
  }
  loadPreferredDevice();
  if (media.enumerateDevices) {
    updateDeviceOptions();
    refreshMicrophones();
    media.addEventListener('devicechange', refreshMicrophones);
    showDevices.addEventListener('click', showMicrophones);
    device.addEventListener('change', () => {
      preferredDevice = device.value ? { id: device.value, label: device.selectedOptions[0].textContent } : undefined;
      deviceStatus.textContent = '';
      try {
        if (preferredDevice) localStorage.setItem(deviceKey(), JSON.stringify(preferredDevice));
        else localStorage.removeItem(deviceKey());
      } catch { /* Keep the selection for this page. */ }
      if (enabled) {
        restartListening();
      } else {
        message('');
      }
    });
  } else {
    device.disabled = true;
    showDevices.disabled = true;
    deviceStatus.textContent = 'Choix du micro indisponible dans ce navigateur.';
  }

  function loadPreferredLanguage() {
    selectedExplicitly = false;
    try {
      const saved = (playerProfile?.deviceStorage ?? localStorage).getItem(preferenceKey);
      if (['fr-FR','en-US','pt-BR'].includes(saved)) {
        language.value = saved;
        selectedExplicitly = true;
      }
    } catch { /* Use the selected game language. */ }
  }
  loadPreferredLanguage();

  function restartListening() {
    stopListening();
    listen();
  }

  function followGameLanguage() {
    const locale = selectedExplicitly ? language.value : gameLocale();
    const changed=language.value!==locale;
    language.value = locale;
    showVoiceGuide();
    if (changed && enabled) restartListening();
  }

  document.addEventListener('game-player-changed', () => {
    disable('');
    stopMicrophoneProbe();
    loadPreferredDevice();
    loadPreferredLanguage();
    followGameLanguage();
    if (media.enumerateDevices) refreshMicrophones();
  });
  followGameLanguage();

  language.addEventListener('change', () => {
    selectedExplicitly = true;
    try { (playerProfile?.deviceStorage ?? localStorage).setItem(preferenceKey, language.value); } catch { /* Use the current selection. */ }
    restartListening();
  });

  toggle.addEventListener('click', () => {
    if (enabled) {
      disable(current?.listening ? 'Micro coupé.' : 'Démarrage du mode vocal annulé.');
      return;
    }
    enabled = true;
    listen();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopMicrophoneProbe();
      stopListening();
    } else {
      refreshMicrophones();
      listen();
    }
  });
  window.addEventListener('pagehide', () => {
    stopMicrophoneProbe();
    stopListening();
  });
})();
