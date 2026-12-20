(() => {
  'use strict';

  const endpoint = '/jeux/langue.php';
  const refreshKey = 'ikamy.games.language.refresh';
  const attributes = ['aria-label', 'aria-valuetext', 'title', 'placeholder', 'alt'];
  const textSources = new WeakMap();
  const attributeSources = new WeakMap();
  const exact = { fr: new Map(), en: new Map(), 'pt-BR': new Map() };
  const patterns = { fr: [], en: [], 'pt-BR': [] };
  const attributesSelector = attributes.map(name => `[${name}]`).join(',');
  const chooserHost = document.querySelector('[data-game-language]');
  const serverPage = chooserHost?.closest('[data-game-language-page]');
  const originalTitle = document.title;
  const extraRoots = new Set();
  const startingLanguage = serverPage?.lang ?? document.documentElement.lang;
  let language = ['fr', 'en', 'pt-BR'].includes(startingLanguage) ? startingLanguage : 'fr';
  let portuguese;
  let changing = false;
  let revision = 0;

  function register(target, source, translated) {
    if (!source.includes('{')) {
      exact[target].set(source, translated);
      return;
    }
    const placeholders = [];
    const expression = source.split(/(\{\d+\})/).map(part => {
      if (/^\{\d+\}$/.test(part)) {
        placeholders.push(part);
        return '(.+?)';
      }
      return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }).join('');
    patterns[target].push({ expression: new RegExp(`^${expression}$`), placeholders, translated });
  }

  for (const [french, english] of window.ikamyGameTranslations ?? []) {
    register('fr', english, french);
    register('en', french, english);
  }

  // Additional game text includes complete sentences and numbered insertions.
  for (const [fr,en,pt] of window.espritText ?? []) {
    if (!fr.includes('{')) {
      register('en',fr,en);
      register('pt-BR',fr,pt);
    }
  }
  for (const [fr,en,pt] of window.ikamyPhrases ?? []) {
    register('en',fr,en);
    register('pt-BR',fr,pt);
    register('pt-BR',en,pt);
    register('fr',en,fr);
  }
  // A game can supply additional French source strings without changing
  // the translations used by other games.
  const localText = window.gameLocalText ?? [];
  for (const [fr,en,pt] of localText) {
    register('en',fr,en);
    register('pt-BR',fr,pt);
  }
  // A more specific phrase (e.g. "Record personnel …") wins over "Record …".
  for (const rules of Object.values(patterns)) rules.sort((a,b)=>b.expression.source.length-a.expression.source.length);
  function loadPortuguese() {
    portuguese ??= fetch('/jeux/pt-br.json?v=20').then(response => {
      if (!response.ok) throw new Error('Language unavailable');
      return response.json();
    }).then(dictionary => {
      for (const [source, translation] of Object.entries(dictionary)) register('pt-BR', source, translation);
      for (const [french, english] of window.ikamyGameTranslations ?? []) {
        const translation = dictionary[english] ?? dictionary[french];
        if (!translation) continue;
        register('pt-BR', french, translation);
        register('pt-BR', english, translation);
      }
      for (const [fr,,pt] of localText) if (!fr.includes('{')) register('pt-BR',fr,pt);
      patterns['pt-BR'].sort((a,b)=>b.expression.source.length-a.expression.source.length);
    }).catch(error => {
      portuguese = undefined;
      throw error;
    });
    return portuguese;
  }

  function translate(source) {
    if (!source || !source.trim()) return source;
    const value = source.trim().replace(/\s+/g, ' ');
    let result = exact[language].get(value);
    const composite=localText.length && language !== 'fr' && value.includes(' · ');
    if (!result && localText.length && language !== 'fr') result = window.gameDynamicText?.(value, language);
    if (!result && /[a-zà-ž]/i.test(value)) {
      for (const { expression, placeholders, translated } of patterns[language]) {
        if (composite && !expression.source.includes(' · ')) continue;
        const match = expression.exec(value);
        if (!match) continue;
        result = placeholders.reduce((message, token, index) =>
          message.replaceAll(token, () => exact[language].get(match[index + 1]) ?? match[index + 1]), translated);
        break;
      }
    }
    if (!result && composite) {
      result = value.split(' · ').map(translate).join(' · ');
    }
    result ||= window.extraGameText?.(value, language);
    return result ? source.replace(/\S[\s\S]*\S|\S/, () => result) : source;
  }

  function localizeText(node) {
    const previous = textSources.get(node);
    const original = previous?.rendered === node.data ? previous.source : node.data;
    const rendered = translate(original);
    textSources.set(node, { source: original, rendered });
    if (rendered !== node.data) node.data = rendered;
  }

  function localizeAttribute(element, name) {
    const value = element.getAttribute(name);
    if (!value) return;
    let sources = attributeSources.get(element);
    if (!sources) {
      sources = new Map();
      attributeSources.set(element, sources);
    }
    const previous = sources.get(name);
    const original = previous?.rendered === value ? previous.source : value;
    const rendered = translate(original);
    sources.set(name, { source: original, rendered });
    if (rendered !== value) element.setAttribute(name, rendered);
  }

  function excluded(element) {
    return element?.closest('style, script, [data-game-language], [translate="no"]');
  }

  function localizeTree(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (!excluded(node.parentElement)) localizeText(node);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || excluded(node)) return;
    for (const name of attributes) localizeAttribute(node, name);
    for (const element of node.querySelectorAll(attributesSelector)) {
      if (!excluded(element)) for (const name of attributes) localizeAttribute(element, name);
    }
    const text = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    while (text.nextNode()) {
      if (!excluded(text.currentNode.parentElement)) localizeText(text.currentNode);
    }
  }

  function write(element, source) {
    const prior = textSources.get(element.firstChild);
    if (prior?.source === source && element.firstChild.data === prior.rendered) return;
    const rendered = translate(source);
    if (element.textContent !== rendered) element.textContent = rendered;
    if (element.firstChild?.nodeType === Node.TEXT_NODE) {
      textSources.set(element.firstChild, { source, rendered });
    }
  }

  window.gameLanguage = {
    get current() { return language; },
    translate,
    write,
    // The invitation dialogs use a shadow tree, outside the body observer.
    observe(root) {
      extraRoots.add(root);
      watch(root);
      for(const node of root.children) localizeTree(node);
    },
  };

  const languages = { fr: 'Français', en: 'English', 'pt-BR': 'Português (Brasil)' };
  const flagPath = code => `/jeux/flag-${code.toLowerCase()}.webp`;
  const picker = document.createElement('details');
  picker.className = 'game-language-menu';
  picker.innerHTML = `
    <summary class="game-language-toggle" id="game-language"><img alt=""><span></span></summary>
    <ul class="game-language-options">
      ${Object.entries(languages).map(([code, name]) => `
        <li><button type="button" data-language-choice="${code}" lang="${code}" aria-label="${code.toUpperCase()} — ${name}">
          <img src="${flagPath(code)}" alt="">${name}
        </button></li>`).join('')}
    </ul>`;
  const toggle = picker.querySelector('summary');
  const flag = toggle.querySelector('img');
  const codeDisplay = toggle.querySelector('span');
  const options = [...picker.querySelectorAll('[data-language-choice]')];
  const list = picker.querySelector('ul');
  function positionList() {
    if (!picker.open) return;
    list.style.removeProperty('transform');
    const rect = list.getBoundingClientRect();
    const dx = Math.max(6-rect.left, Math.min(0,innerWidth-rect.right-6));
    const dy = rect.bottom>innerHeight && rect.top>rect.height+toggle.offsetHeight+8 ? -rect.height-toggle.offsetHeight-8 : 0;
    if (dx||dy) list.style.transform = `translate(${dx}px,${dy}px)`;
  }
  picker.addEventListener('toggle', positionList);
  window.addEventListener('resize', positionList);
  const status = document.createElement('span');
  status.className = 'game-language-status';
  status.setAttribute('role', 'status');
  chooserHost?.append(picker, status);

  async function apply(next, expectedRevision = revision) {
    if (next === 'pt-BR') await loadPortuguese();
    if (expectedRevision !== revision) return;
    language = next;
    (serverPage ?? document.documentElement).lang = next;
    const code = next.toUpperCase();
    flag.src = flagPath(next);
    codeDisplay.textContent = next === 'pt-BR' ? 'PT' : code;
    toggle.setAttribute('aria-label', next === 'pt-BR' ? 'Escolher o idioma do jogo (PT-BR)' : next === 'fr' ? `Choisir la langue du jeu (${code})` : `Choose game language (${code})`);
    for (const option of options) {
      if (option.dataset.languageChoice === next) option.setAttribute('aria-current', 'true');
      else option.removeAttribute('aria-current');
    }
    if (!serverPage) {
      document.title = translate(originalTitle);
      localizeTree(document.body);
    }
    for (const root of extraRoots) for (const node of root.children) localizeTree(node);
    document.dispatchEvent(new CustomEvent('game-language-change', { detail: next }));
  }

  async function fetchLanguage(choice = '') {
    const url = choice ? `${endpoint}?lang=${encodeURIComponent(choice)}` : endpoint;
    const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
    if (!response.ok) throw new Error('Language unavailable');
    const { language: selected } = await response.json();
    if (!Object.hasOwn(languages, selected)) throw new Error('Invalid language');
    return selected;
  }

  picker.addEventListener('click', async event => {
    const choice = event.target.closest('[data-language-choice]')?.dataset.languageChoice;
    if (!choice || changing) return;
    picker.open = false;
    toggle.focus({ preventScroll: true });
    if (choice === language) return;
    revision++;
    changing = true;
    status.textContent = '';
    try {
      const next = await fetchLanguage(choice);
      if (!serverPage) await apply(next);
      try { localStorage.setItem(refreshKey, String(Date.now())); } catch { /* The cookie is already saved. */ }
      if (serverPage) location.reload();
    } catch {
      status.textContent = language === 'pt-BR' ? 'Idioma indisponível.' : language === 'fr' ? 'Langue indisponible.' : 'Language unavailable.';
    } finally {
      changing = false;
    }
  });

  picker.addEventListener('keydown', event => {
    if (event.key === 'Escape' && picker.open) {
      event.preventDefault();
      event.stopPropagation();
      picker.open = false;
      toggle.focus({ preventScroll: true });
    } else if (event.key === ' ' || event.key === 'Enter' || (picker.open && event.key.startsWith('Arrow'))) {
      event.stopPropagation();
    }
  });
  picker.addEventListener('focusout', event => {
    if (event.relatedTarget && !picker.contains(event.relatedTarget)) picker.open = false;
  });
  document.addEventListener('click', event => {
    if (!picker.contains(event.target)) picker.open = false;
  });

  function refresh() {
    if (changing) return;
    const request = ++revision;
    fetchLanguage().then(next => {
      if (request === revision && !changing && (next !== language || !codeDisplay.textContent)) {
        if (serverPage && next !== language) location.reload();
        else return apply(next);
      }
    }).catch(() => {});
  }

  const observer = new MutationObserver(changes => {
    for (const change of changes) {
      if (change.type === 'characterData') localizeTree(change.target);
      if (change.type === 'attributes' && !excluded(change.target)) localizeAttribute(change.target, change.attributeName);
      for (const node of change.addedNodes) localizeTree(node);
    }
  });
  function watch(root) {
    observer.observe(root, { subtree: true, childList: true, characterData: true, attributeFilter: attributes });
  }
  if (!serverPage) watch(document.body);
  apply(language).catch(() => {});
  const address = new URL(location.href);
  const localLanguage = address.hostname === 'ikamy.localhost' ? address.searchParams.get('idioma') : null;
  if (Object.hasOwn(languages, localLanguage)) {
    changing = true;
    fetchLanguage(localLanguage).then(next => apply(next)).then(() => {
      address.searchParams.delete('idioma');
      address.searchParams.delete('hover');
      history.replaceState(history.state, '', address);
    }).catch(() => {}).finally(() => { changing = false; });
  } else {
    refresh();
  }
  window.addEventListener('storage', event => { if (event.key === refreshKey) refresh(); });
  window.addEventListener('focus', refresh);
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
})();
