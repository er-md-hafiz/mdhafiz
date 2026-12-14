
const languageCodes = [
  'en', 'hi', 'ur', 'bn', 'pa', 'gu', 'mr', 'ta', 'te', 'kn', 'ml', 'or', 'as', 'ne', 'sa',
  'ar', 'fa', 'zh-CN', 'zh-TW', 'ja', 'ko', 'th', 'vi', 'id', 'ms', 'fil', 'km', 'my', 'tr', 'he',
  'fr', 'de', 'es', 'pt', 'it', 'nl', 'ru', 'uk', 'pl', 'cs', 'sk', 'hu', 'ro', 'el', 'sv',
  'no', 'da', 'fi', 'is', 'ga', 'cy', 'hr', 'sr', 'bg', 'sq',
  'sw', 'am', 'af', 'az', 'uz', 'kk', 'ka', 'lv', 'lt', 'et'
];
const rtl = new Set(['ur', 'ar', 'fa', 'he']);
const englishNames = new Intl.DisplayNames('en', { type: 'language' });
const names = {
  'zh-CN': ['Simplified Chinese', '简体中文'],
  'zh-TW': ['Traditional Chinese', '繁體中文'],
  sa: ['Sanskrit', 'संस्कृतम्'],
  or: ['Odia', 'ଓଡ଼ିଆ'],
  fil: ['Filipino', 'Filipino'],
  no: ['Norwegian', 'Norsk']
};
const searchAliases = { fa: 'Farsi', or: 'Oriya', my: 'Myanmar', no: 'Bokmål', 'zh-CN': 'Mandarin Chinese 中文', 'zh-TW': 'Mandarin Chinese 中文' };
const fontFamilies = {
  ar: 'Noto Sans Arabic', fa: 'Noto Sans Arabic', ur: 'Noto Nastaliq Urdu', he: 'Noto Sans Hebrew',
  hi: 'Noto Sans Devanagari', mr: 'Noto Sans Devanagari', ne: 'Noto Sans Devanagari', sa: 'Noto Sans Devanagari',
  bn: 'Noto Sans Bengali', as: 'Noto Sans Bengali', pa: 'Noto Sans Gurmukhi', gu: 'Noto Sans Gujarati',
  or: 'Noto Sans Oriya', ta: 'Noto Sans Tamil', te: 'Noto Sans Telugu', kn: 'Noto Sans Kannada', ml: 'Noto Sans Malayalam',
  'zh-CN': 'Noto Sans SC', 'zh-TW': 'Noto Sans TC', ja: 'Noto Sans JP', ko: 'Noto Sans KR',
  th: 'Noto Sans Thai', km: 'Noto Sans Khmer', my: 'Noto Sans Myanmar', am: 'Noto Sans Ethiopic', ka: 'Noto Sans Georgian'
};
const directionalTerms = /\b(?:The Indian Express|Financial Express|Loksatta|Android(?: Automotive OS| Automotive| SDK)?|Google Play(?: Console)?|Jetpack Compose|ProGuard|WebP|WorkManager|StateFlow|Crashlytics|Kotlin|Java|Firebase|Md Hafiz|Media3|ExoPlayer|MVVM|R8|FCM|SDK|ANR|UI|API)\b|(?<![\p{L}\p{N}])\p{Nd}+(?:[.,٫]\p{Nd}+)?(?:[MK](?![\p{L}\p{N}]))?[+%٪]?(?![\p{L}\p{N}])/gu;
const messages = {
  loading: ['loading.language', 'Loading language…'],
  error: ['this.language.could.not.load.english.is', 'This language could not load. English is shown. Try selecting the language again.']
};
const settings = [...document.querySelectorAll('.settings-control')];
const picker = document.getElementById('language-control');
const trigger = picker.querySelector('summary');
const display = document.getElementById('selected-language');
const search = document.getElementById('language-search');
const list = document.getElementById('language-list');
const noResults = document.getElementById('language-no-results');
const status = document.getElementById('language-status');
const root = document.documentElement;
const english = new Map();
const translations = new Map();
const languageRows = [];
const fontLinks = new Set();
const preferenceKey = 'mdhafiz-language';
let current = 'en';
let request;

const textBindings = [...document.querySelectorAll('[data-i18n]')].map(node => {
  const key = node.dataset.i18n;
  english.set(key, node.textContent.trim());
  return { key, node, original: [...node.childNodes], originalLanguage: node.getAttribute("lang") };
});
const attributeBindings = [];
for (const attribute of ['aria-label', 'alt', 'title', 'placeholder', 'content']) {
  const data = 'data-i18n-' + attribute;
  for (const node of document.querySelectorAll('[' + data + ']')) {
    const key = node.getAttribute(data);
    const original = node.getAttribute(attribute);
    english.set(key, original);
    attributeBindings.push({ key, node, attribute, original });
  }
}
const dateBindings = [...document.querySelectorAll('[data-start]')].map(node => ({
  node, original: node.textContent, start: node.dataset.start, end: node.dataset.end
}));

function readPreference() {
  try { return localStorage.getItem(preferenceKey); } catch { return null; }
}

function writePreference(code) {
  try { localStorage.setItem(preferenceKey, code); } catch { /* The active selection still works. */ }
}

function makeText(value, direction) {
  if (direction !== 'rtl') return [value];
  const fragments = [];
  let previous = 0;
  for (const match of value.matchAll(directionalTerms)) {
    fragments.push(value.slice(previous, match.index));
    const isolated = document.createElement('bdi');
    isolated.dir = 'ltr';
    isolated.textContent = match[0];
    fragments.push(isolated);
    previous = match.index + match[0].length;
  }
  fragments.push(value.slice(previous));
  return fragments;
}

function loadFont(code) {
  const family = fontFamilies[code];
  if (!family || fontLinks.has(family)) return;
  const font = document.createElement('link');
  font.rel = 'stylesheet';
  font.href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(family).replaceAll('%20', '+') +
    ':wght@400;700&display=swap';
  document.head.append(font);
  fontLinks.add(family);
}

function applyLanguage(code, catalog) {
  const direction = rtl.has(code) ? 'rtl' : 'ltr';
  root.lang = code;
  root.dir = direction;
  current = code;
  loadFont(code);
  for (const { key, node, original, originalLanguage } of textBindings) {
    const value = catalog[key];
    const translated = typeof value === 'string' && value.trim();
    if (code !== 'en' && !translated) node.lang = 'en';
    else if (originalLanguage) node.lang = originalLanguage;
    else node.removeAttribute('lang');
    if (!translated || value === english.get(key)) {
      node.replaceChildren(...original);
    } else if (node.tagName === 'TITLE') {
      node.textContent = value;
    } else {
      node.replaceChildren(...makeText(value, direction));
    }
  }
  for (const { key, node, attribute, original } of attributeBindings) {
    const value = catalog[key];
    node.setAttribute(attribute, typeof value === 'string' && value.trim() ? value : original);
  }
  const formatter = new Intl.DateTimeFormat(code, {
    month: 'short', year: 'numeric', timeZone: 'UTC', calendar: 'gregory'
  });
  const formatDate = date => formatter.format(new Date(date + '-01T00:00:00Z'));
  for (const { node, start, end, original } of dateBindings) {
    node.textContent = code === 'en' ? original : formatDate(start) + ' – ' +
      (end ? formatDate(end) : catalog.present || 'Present');
  }
  for (const date of document.querySelectorAll('[data-project-date]')) {
    const fullDate = new Intl.DateTimeFormat(code, { dateStyle: 'medium', timeZone: 'UTC', calendar: 'gregory' });
    date.textContent = fullDate.format(new Date(date.dateTime + 'T00:00:00Z'));
  }
  const selected = languageRows.find(row => row.code === code);
  display.lang = code;
  display.textContent = selected.native;
  const languageLabel = (catalog.language || 'Language') + ' · ' + selected.native;
  trigger.setAttribute('aria-label', languageLabel);
  trigger.title = languageLabel;
  for (const { code: option, button } of languageRows) {
    if (option === code) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  }
}

function showStatus(message, catalog = {}, locale = current) {
  status.lang = locale;
  status.dir = rtl.has(locale) ? 'rtl' : 'ltr';
  status.textContent = message ? catalog[message[0]] || message[1] : '';
}

async function selectLanguage(code, { persist = true, announce = true } = {}) {
  request?.abort();
  const pending = new AbortController();
  request = pending;
  const timeout = setTimeout(() => pending.abort(), 12000);
  const previous = current;
  const previousCatalog = translations.get(previous) || {};
  if (announce && code !== 'en' && !translations.has(code)) showStatus(messages.loading, previousCatalog, previous);
  try {
    let catalog = translations.get(code) || {};
    if (code !== 'en' && !translations.has(code)) {
      const response = await fetch(new URL('locales/' + code + '.json', import.meta.url), { signal: pending.signal });
      if (!response.ok) throw new Error('Language file unavailable');
      catalog = await response.json();
      if (!catalog || Array.isArray(catalog) || typeof catalog !== 'object') throw new Error('Invalid language file');
      translations.set(code, catalog);
    }
    if (request !== pending) return;
    applyLanguage(code, catalog);
    if (persist) writePreference(code);
    showStatus(null);
  } catch {
    if (request !== pending) return;
    applyLanguage('en', {});
    showStatus(messages.error, previousCatalog, previous);
  } finally {
    clearTimeout(timeout);
  }
}

function searchable(value) {
  return value.toLowerCase().normalize('NFKD').replace(/\p{Diacritic}/gu, '');
}

function filterLanguages() {
  const query = searchable(search.value.trim()).split(/\s+/u);
  let firstMatch;
  let selectedMatch;
  for (const { code, row, button, keywords } of languageRows) {
    row.hidden = !query.every(term => keywords.includes(term));
    if (row.hidden) continue;
    firstMatch ??= button;
    if (code === current) selectedMatch = button;
  }
  const tabStop = selectedMatch ?? firstMatch;
  for (const { button } of languageRows) button.tabIndex = button === tabStop ? 0 : -1;
  noResults.hidden = !!firstMatch;
}

for (const code of languageCodes) {
  const [englishName, native] = names[code] ?? [
    englishNames.of(code),
    new Intl.DisplayNames(code, { type: 'language' }).of(code)
  ];
  const row = document.createElement('li');
  const button = document.createElement('button');
  const label = document.createElement('bdi');
  const indicator = document.createElement('code');
  button.type = 'button';
  button.dataset.language = code;
  label.lang = code;
  label.textContent = native;
  indicator.dir = 'ltr';
  indicator.textContent = code;
  button.append(label, indicator);
  row.append(button);
  list.append(row);
  languageRows.push({ code, native, row, button, keywords: searchable([code, englishName, native, searchAliases[code]].join(' ')) });
}

function closeControl(control, restoreFocus = false) {
  control.open = false;
  if (restoreFocus) control.querySelector('summary').focus();
}

for (const control of settings) {
  control.addEventListener('toggle', () => {
    if (!control.open) return;
    for (const other of settings) if (other !== control) closeControl(other);
    if (control !== picker) return;
    search.value = '';
    filterLanguages();
    search.focus();
  });
  control.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !control.open) return;
    event.preventDefault();
    event.stopPropagation();
    closeControl(control, true);
  });
}
document.addEventListener('pointerdown', event => {
  for (const control of settings) if (control.open && !control.contains(event.target)) closeControl(control);
});
document.addEventListener('focusin', event => {
  for (const control of settings) if (control.open && !control.contains(event.target)) closeControl(control);
});

search.addEventListener('input', filterLanguages);
list.addEventListener('focusin', event => {
  for (const { button } of languageRows) button.tabIndex = button === event.target ? 0 : -1;
});
list.addEventListener('click', event => {
  const button = event.target.closest('[data-language]');
  if (!button) return;
  closeControl(picker, true);
  selectLanguage(button.dataset.language);
});
picker.addEventListener('keydown', event => {
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter'].includes(event.key)) return;
  const buttons = languageRows.filter(({ row }) => !row.hidden).map(({ button }) => button);
  if (!buttons.length || (event.target !== search && !buttons.includes(event.target))) return;
  if (event.target === search && (event.key === 'Home' || event.key === 'End')) return;
  if (event.key === 'Enter' && event.target !== search) return;
  event.preventDefault();
  const index = buttons.indexOf(event.target);
  if (event.key === 'Enter') buttons[0].click();
  else if (event.key === 'Home') buttons[0].focus();
  else if (event.key === 'End') buttons.at(-1).focus();
  else if (event.key === 'ArrowDown') buttons[Math.min(index + 1, buttons.length - 1)].focus();
  else if (index <= 0) search.focus();
  else buttons[index - 1].focus();
});

applyLanguage('en', {});
picker.hidden = false;
const saved = readPreference();
if (saved !== 'en' && languageCodes.includes(saved)) selectLanguage(saved, { persist: false, announce: false });
