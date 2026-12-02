(() => {
  'use strict';

  const endpoint = '/jeux/langue.php';
  const refreshKey = 'ikamy.games.language.refresh';
  const attributes = ['aria-label', 'aria-valuetext', 'title', 'placeholder', 'alt'];
  const textSources = new WeakMap();
  const attributeSources = new WeakMap();
  const exact = { fr: new Map(), en: new Map() };
  const patterns = { fr: [], en: [] };
  const attributesSelector = attributes.map(name => `[${name}]`).join(',');
  const chooserHost = document.querySelector('[data-game-language]');
  const originalTitle = document.title;
  let language = document.documentElement.lang === 'en' ? 'en' : 'fr';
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

  function translate(source) {
    if (!source || !source.trim()) return source;
    const value = source.trim().replace(/\s+/g, ' ');
    let result = exact[language].get(value);
    if (!result && /[a-zà-ž]/i.test(value)) {
      for (const { expression, placeholders, translated } of patterns[language]) {
        const match = expression.exec(value);
        if (!match) continue;
        result = placeholders.reduce((message, token, index) =>
          message.replace(token, exact[language].get(match[index + 1]) ?? match[index + 1]), translated);
        break;
      }
    }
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
    return element?.closest('style, script, [data-game-language]');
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
  };

  const languages = { fr: 'Français', en: 'English' };
  const flagPath = code => `/jeux/flag-${code}.webp`;
  const picker = document.createElement('details');
  picker.className = 'game-language-menu';
  picker.innerHTML = `
    <summary class="game-language-toggle" id="game-language"><img alt=""><span></span></summary>
    <ul class="game-language-options">
      ${Object.entries(languages).map(([code, name]) => `
        <li><button type="button" data-language-choice="${code}" lang="${code}" aria-label="${code.toUpperCase()} — ${name}">
          <img src="${flagPath(code)}" alt="">${code.toUpperCase()}
        </button></li>`).join('')}
    </ul>`;
  const toggle = picker.querySelector('summary');
  const flag = toggle.querySelector('img');
  const codeDisplay = toggle.querySelector('span');
  const options = [...picker.querySelectorAll('[data-language-choice]')];
  const status = document.createElement('span');
  status.className = 'game-language-status';
  status.setAttribute('role', 'status');
  chooserHost?.append(picker, status);

  function apply(next) {
    language = next;
    document.documentElement.lang = next;
    const code = next.toUpperCase();
    flag.src = flagPath(next);
    codeDisplay.textContent = code;
    toggle.setAttribute('aria-label', next === 'fr' ? `Choisir la langue du jeu (${code})` : `Choose game language (${code})`);
    for (const option of options) {
      if (option.dataset.languageChoice === next) option.setAttribute('aria-current', 'true');
      else option.removeAttribute('aria-current');
    }
    document.title = translate(originalTitle);
    localizeTree(document.body);
    document.dispatchEvent(new CustomEvent('game-language-change', { detail: next }));
  }

  async function fetchLanguage(choice = '') {
    const url = choice ? `${endpoint}?ui_lang=${choice}` : endpoint;
    const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
    if (!response.ok) throw new Error('Language unavailable');
    const { language: selected } = await response.json();
    if (selected !== 'fr' && selected !== 'en') throw new Error('Invalid language');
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
      apply(await fetchLanguage(choice));
      try { localStorage.setItem(refreshKey, String(Date.now())); } catch { /* The cookie is already saved. */ }
    } catch {
      status.textContent = language === 'fr' ? 'Langue indisponible.' : 'Language unavailable.';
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
    if (!picker.contains(event.relatedTarget)) picker.open = false;
  });
  document.addEventListener('click', event => {
    if (!picker.contains(event.target)) picker.open = false;
  });

  function refresh() {
    if (changing) return;
    const request = ++revision;
    fetchLanguage().then(next => {
      if (request === revision && !changing && next !== language) apply(next);
    }).catch(() => {});
  }

  const observer = new MutationObserver(changes => {
    for (const change of changes) {
      if (change.type === 'characterData') localizeTree(change.target);
      if (change.type === 'attributes' && !excluded(change.target)) localizeAttribute(change.target, change.attributeName);
      for (const node of change.addedNodes) localizeTree(node);
    }
  });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributeFilter: attributes });
  apply(language);
  refresh();
  window.addEventListener('storage', event => { if (event.key === refreshKey) refresh(); });
  window.addEventListener('focus', refresh);
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
})();
