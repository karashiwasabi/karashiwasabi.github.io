

(function (global) {
  'use strict';

  const LANG_STORAGE_KEY = 'threekingdom_selected_lang';
  const DEFAULT_LANG = 'ja';
  const SWITCH_FONT_SIZE_REM = 0.78;
  const SWITCH_BTN_PADDING = '2px 8px';
  const SWITCH_BTN_GAP_PX = 3;

  const LANGS = [
    { code: 'ja',    label: '日', title: '日本語',   htmlLang: 'ja' },
    { code: 'zh_tw', label: '繁', title: '繁體中文', htmlLang: 'zh-Hant' },
    { code: 'zh_cn', label: '簡', title: '简体中文', htmlLang: 'zh-Hans' },
    { code: 'ko',    label: '韓', title: '한국어',   htmlLang: 'ko' }
  ];

  const HOST_BAR_IDS = ['paraTopNav', 'rightTopBar'];

  const RERENDER_FN_NAMES = ['renderCatTabs', 'renderIndexControls', 'renderReaderList', 'renderIndexCatalogList', 'renderRightResultPane'];
  const TYPE_TO_DATA_KEY = { place: 'places', person: 'persons', office: 'offices', special: 'specials' };
  const FALLBACK_NOTE = {
    zh_tw: '（此段尚未翻譯，暫以日文譯文顯示）',
    zh_cn: '（此段尚未翻译，暂以日文译文显示）',
    ko: '(이 단락은 아직 번역되지 않아 일본어 번역을 표시합니다)'
  };

  const DATA = global.THREEKINGDOM_I18N || {};
  const listeners = [];
  let lastHandledSearch = null;

  function isValidLang(code) {
    return LANGS.some(l => l.code === code);
  }

  function normalizeQueryLang(raw) {
    if (!raw) return null;
    const s = String(raw).trim().toLowerCase().replace(/-/g, '_');
    if (isValidLang(s)) return s;
    if (s === 'zh_hant' || s === 'zh_hk' || s === 'zh_mo' || s === 'tw') return 'zh_tw';
    if (s === 'zh_hans' || s === 'zh_sg' || s === 'zh' || s === 'cn') return 'zh_cn';
    if (s === 'ko_kr' || s === 'kr') return 'ko';
    if (s === 'ja_jp' || s === 'jp') return 'ja';
    return null;
  }

  function applyUrlLangIfPresent() {
    try {
      const searchStr = (global.location && typeof global.location.search === 'string') ? global.location.search : '';
      if (!searchStr || searchStr === lastHandledSearch) return null;
      lastHandledSearch = searchStr;
      const params = new URLSearchParams(searchStr);
      const qLang = normalizeQueryLang(params.get('lang'));
      if (qLang) {
        try { global.localStorage.setItem(LANG_STORAGE_KEY, qLang); } catch (e) {  }
        return qLang;
      }
    } catch (e) {  }
    return null;
  }

  function detectBrowserLang() {
    try {
      const navObj = global.navigator;
      if (!navObj) return DEFAULT_LANG;
      const primary = (Array.isArray(navObj.languages) && navObj.languages.length > 0 && navObj.languages[0])
        ? navObj.languages[0]
        : navObj.language;
      if (!primary) return DEFAULT_LANG;
      const lc = String(primary).trim().toLowerCase().replace(/_/g, '-');
      if (lc.startsWith('ko')) return 'ko';
      if (
        lc === 'zh-tw' || lc === 'zh-hk' || lc === 'zh-mo' || lc.startsWith('zh-hant') ||
        lc.includes('-tw') || lc.includes('-hk') || lc.includes('-mo') || lc.includes('-hant')
      ) {
        return 'zh_tw';
      }
      if (lc.startsWith('zh')) return 'zh_cn';
    } catch (e) {  }
    return DEFAULT_LANG;
  }

  function getLang() {
    const fromUrl = applyUrlLangIfPresent();
    if (fromUrl) return fromUrl;
    try {
      const saved = global.localStorage.getItem(LANG_STORAGE_KEY);
      if (isValidLang(saved)) return saved;
    } catch (e) {  }
    return detectBrowserLang();
  }

  applyUrlLangIfPresent();

  function localName(type, key, fallback) {
    const base = fallback !== undefined && fallback !== null ? fallback : key;
    const lang = getLang();
    if (lang === DEFAULT_LANG) return base;
    const table = DATA[TYPE_TO_DATA_KEY[type]] || {};
    const entry = table[key] && table[key][lang];
    return entry && entry.name ? entry.name : base;
  }

  function localPlaceModern(key, fallback) {
    const lang = getLang();
    if (lang === DEFAULT_LANG) return fallback;
    const table = DATA.places || {};
    const entry = table[key] && table[key][lang];
    return entry && entry.modern ? entry.modern : fallback;
  }

  function renderCardBody(rec, renderTags) {
    const lang = getLang();
    if (lang === DEFAULT_LANG) {

      return `
        <div class="raw-text">${renderTags(rec.raw_tagged)}</div>
        <div class="kakikudashi">${renderTags(rec.kakikudashi_tagged)}</div>
        <div class="translation">${renderTags(rec.translation_tagged)}</div>
      `;
    }
    const tr = (DATA.records && DATA.records[rec.id] && DATA.records[rec.id][lang]) || null;
    const rawTagged = tr && tr.raw_tagged ? tr.raw_tagged : rec.raw_tagged;
    if (tr && tr.translation_tagged) {
      return `
        <div class="raw-text">${renderTags(rawTagged)}</div>
        <div class="translation">${renderTags(tr.translation_tagged)}</div>
      `;
    }

    return `
        <div class="raw-text">${renderTags(rawTagged)}</div>
        <div class="translation">${renderTags(rec.translation_tagged)}</div>
        <div class="i18n-fallback-note">${FALLBACK_NOTE[lang] || ''}</div>
      `;
  }

  function injectStyle() {
    if (document.getElementById('i18nSwitchStyle')) return;
    const st = document.createElement('style');
    st.id = 'i18nSwitchStyle';
    st.textContent =
      `.lang-switch{display:inline-flex;gap:${SWITCH_BTN_GAP_PX}px;margin-left:auto;flex-shrink:0;}` +
      `.lang-btn{background:transparent;border:1px solid #8c6d46;color:#f7f1e5;border-radius:4px;` +
      `padding:${SWITCH_BTN_PADDING};font-size:${SWITCH_FONT_SIZE_REM}rem;cursor:pointer;line-height:1.2;}` +
      `.lang-btn.active{background:#d4af37;color:#2c241b;font-weight:bold;border-color:#d4af37;}` +
      `.i18n-fallback-note{font-size:0.74rem;color:#8d6e63;margin-top:4px;}`;
    document.head.appendChild(st);
  }

  function buildSwitch() {
    const cur = getLang();
    const wrap = document.createElement('span');
    wrap.className = 'lang-switch';
    wrap.setAttribute('role', 'group');
    LANGS.forEach(l => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lang-btn' + (l.code === cur ? ' active' : '');
      btn.textContent = l.label;
      btn.title = l.title;
      btn.addEventListener('click', () => setLang(l.code));
      wrap.appendChild(btn);
    });
    return wrap;
  }

  function refreshSwitches() {
    document.querySelectorAll('.lang-switch').forEach(el => {
      const fresh = buildSwitch();
      el.replaceWith(fresh);
    });
  }

  function setLang(code) {
    if (!isValidLang(code)) return;
    try { global.localStorage.setItem(LANG_STORAGE_KEY, code); } catch (e) {  }
    const meta = LANGS.find(l => l.code === code);
    document.documentElement.lang = meta.htmlLang;
    refreshSwitches();
    RERENDER_FN_NAMES.forEach(name => {
      if (typeof global[name] === 'function') global[name]();
    });
    listeners.forEach(cb => cb(code));
  }

  function onChange(cb) {
    if (typeof cb === 'function') listeners.push(cb);
  }

  function mountOnHost(host) {
    const ensure = () => {
      if (!host.querySelector('.lang-switch')) host.appendChild(buildSwitch());
    };
    ensure();
    new MutationObserver(ensure).observe(host, { childList: true });
  }

  function init() {
    injectStyle();
    const meta = LANGS.find(l => l.code === getLang());
    document.documentElement.lang = meta.htmlLang;
    HOST_BAR_IDS.forEach(id => {
      const host = document.getElementById(id);
      if (host) mountOnHost(host);
    });

    if (getLang() !== DEFAULT_LANG) {
      RERENDER_FN_NAMES.forEach(name => {
        if (typeof global[name] === 'function') global[name]();
      });
    }
  }

  global.ThreeKingdomI18n = {
    LANGS: LANGS,
    getLang: getLang,
    setLang: setLang,
    onChange: onChange,
    localName: localName,
    localPlaceModern: localPlaceModern,
    renderCardBody: renderCardBody,
    init: init
  };

  if (typeof document !== 'undefined' && document.addEventListener) {

    global.addEventListener('load', init);
  }
})(typeof window !== 'undefined' ? window : globalThis);
