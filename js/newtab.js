(() => {
  'use strict';

  const ext = globalThis.browser ?? globalThis.chrome;
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => Array.from(document.querySelectorAll(selector));

  const unlockAudio = () => {
    try {
      const silent = new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=');
      silent.volume = 0;
      silent.play().catch(() => {});
    } catch {}
    try {
      const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (AudioCtx) new AudioCtx().resume().catch(() => {});
    } catch {}
    document.removeEventListener('pointerdown', unlockAudio);
    document.removeEventListener('keydown', unlockAudio);
    document.removeEventListener('touchstart', unlockAudio);
  };

  const isChrome = /Chrome\//.test(navigator.userAgent) &&
    !/Edg\//.test(navigator.userAgent) &&
    !/OPR\//.test(navigator.userAgent);

  const useBrowserSearch = globalThis.EH_BROWSER_SEARCH === true;

  if (isChrome) {
    document.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });
    document.addEventListener('keydown', unlockAudio, { once: true });
    document.addEventListener('touchstart', unlockAudio, { once: true, passive: true });
  }

  const BUILTIN_ENGINES = [
    { id: 'ddg', name: 'DuckDuckGo', short: 'ddg', url: 'https://duckduckgo.com/?q=%s' },
    { id: 'google', name: 'Google', short: 'google', url: 'https://www.google.com/search?q=%s' },
    { id: 'brave', name: 'Brave Search', short: 'brave', url: 'https://search.brave.com/search?q=%s' },
    { id: 'startpage', name: 'Startpage', short: 'startpage', url: 'https://www.startpage.com/sp/search?query=%s' },
    { id: 'bing', name: 'Bing', short: 'bing', url: 'https://www.bing.com/search?q=%s' },
    { id: 'mojeek', name: 'Mojeek', short: 'mojeek', url: 'https://www.mojeek.com/search?q=%s' },
    { id: 'wikipedia', name: 'Wikipedia', short: 'wiki', url: 'https://en.wikipedia.org/w/index.php?search=%s' },
  ];

  const DEFAULTS = {
    source: 'safebooru',
    subreddit: 'Animewallpaper',
    query: 'flair:"Desktop"',
    sort: 'top',
    time: 'year',
    nsfw: false,
    redditClientId: '',
    useRedlib: false,
    redlibUrl: '',
    safebooruTags: 'sort:score:desc',
    bgUrl: '',
    dim: 42,
    blur: 0,
    doodles: true,
    muteDoodleMusic: false,
    doodleQuality: 'full',
    doodlePick: 'auto',
    doodleDate: '',
    engine: 'ddg',
    customEngines: [],
    showBookmarks: true,
    addRecentBookmarks: false,
    bookmarkAlign: 'center',
    separateRecents: false,
    bookmarks: [],
    hiddenRecentSites: [],
    clock24: true,
    theme: 'eh',
    searchPos: 'center',
    clockPos: 'non-center',
    heroPos: 'non-center',
    customCss: '',
    hideTopbar: false,
    shortcutsShown: false,
  };

  const LIGHT_KEYS = [
    'source',
    'subreddit',
    'query',
    'sort',
    'time',
    'nsfw',
    'redditClientId',
    'useRedlib',
    'redlibUrl',
    'safebooruTags',
    'bgUrl',
    'dim',
    'blur',
    'doodles',
    'muteDoodleMusic',
    'doodleQuality',
    'doodlePick',
    'doodleDate',
    'engine',
    'customEngines',
    'showBookmarks',
    'addRecentBookmarks',
    'bookmarkAlign',
    'separateRecents',
    'bookmarks',
    'hiddenRecentSites',
    'clock24',
    'theme',
    'searchPos',
    'clockPos',
    'heroPos',
    'customCss',
    'hideTopbar',
    'shortcutsShown',
  ];

  const POOL_TTL = 6 * 60 * 60 * 1000;
  const TOKEN_MARGIN = 120 * 1000;

  let state = { ...DEFAULTS };
  let saveTimer = 0;
  let toastTimer = 0;
  let toastActionTimer = 0;
  let editingBookmarkId = null;
  let bgToken = 0;
  let settingsTab = 'look';

  const getEngines = () => [
    ...BUILTIN_ENGINES,
    ...(Array.isArray(state.customEngines) ? state.customEngines : []),
  ];

  const loadState = async () => {
    try {
      const stored = await ext.storage.local.get(null);
      return { ...DEFAULTS, ...stored };
    } catch {
      return { ...DEFAULTS };
    }
  };

  const saveSoon = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveLight, 450);
  };

  const saveLight = async () => {
    clearTimeout(saveTimer);
    const snapshot = {};
    for (const key of LIGHT_KEYS) snapshot[key] = state[key];
    try {
      await ext.storage.local.set(snapshot);
      flashSaved();
    } catch (error) {
      console.warn('[mew tab] save failed', error);
    }
  };

  const flashSaved = () => {
    const el = $('#saveState');
    if (!el) return;
    el.textContent = 'saved';
    el.classList.remove('pulse');
    void el.offsetWidth;
    el.classList.add('pulse');
  };

  const DHUES = [335, 195, 265, 45, 155];
  let dateToneToken = 0;
  let dateToneTimer = 0;
  let lastBgSource = '';

  const clampNumber = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0));

  const rgbToHsl = (r, g, b) => {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;
    if (delta) {
      s = delta / (1 - Math.abs(2 * l - 1));
      if (max === r) h = ((g - b) / delta) % 6;
      else if (max === g) h = (b - r) / delta + 2;
      else h = (r - g) / delta + 4;
      h *= 60;
      if (h < 0) h += 360;
    }
    return [h, s * 100, l * 100];
  };

  const hslToRgb = (h, s, l) => {
    h = ((h % 360) + 360) % 360;
    s /= 100;
    l /= 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let parts;
    if (h < 60) parts = [c, x, 0];
    else if (h < 120) parts = [x, c, 0];
    else if (h < 180) parts = [0, c, x];
    else if (h < 240) parts = [0, x, c];
    else if (h < 300) parts = [x, 0, c];
    else parts = [c, 0, x];
    return parts.map((part) => (part + m) * 255);
  };

  const hueDistance = (a, b) => {
    const distance = Math.abs(a - b) % 360;
    return Math.min(distance, 360 - distance);
  };

  const nearestCuteHue = (hue, saturation) => {
    if (saturation < 8) return DHUES[1];
    return DHUES.reduce((best, candidate) =>
      hueDistance(hue, candidate) < hueDistance(hue, best) ? candidate : best, DHUES[0]);
  };

  const relativeLuminance = (r, g, b) => {
    const channel = (value) => {
      value /= 255;
      return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };

  const setDateVars = (hue, lightText) => {
    const root = document.documentElement;
    const chip = hslToRgb(hue, 72, lightText ? 72 : 58).map(Math.round);
    const textLightness = lightText ? 86 : 34;
    const accentLightness = lightText ? 73 : 48;
    root.style.setProperty('--date-color', `hsl(${hue} 74% ${textLightness}%)`);
    root.style.setProperty('--date-accent', `hsl(${hue} 82% ${accentLightness}%)`);
    root.style.setProperty('--date-chip-rgb', chip.join(', '));
    root.dataset.dateTone = lightText ? 'light' : 'dark';
  };

  const applyDateTone = (rgb) => {
    const [r, g, b] = rgb.map((value) => clampNumber(value, 0, 255));
    const [hue, saturation] = rgbToHsl(r, g, b);
    const cute = nearestCuteHue(hue, saturation);
    setDateVars(cute, relativeLuminance(r, g, b) < 0.42);
  };

  const applyFallbackTone = (seed) => {
    let hash = 2166136261;
    for (const character of String(seed || '')) {
      hash ^= character.charCodeAt(0);
      hash = Math.imul(hash, 16777619);
    }
    setDateVars(DHUES[(hash >>> 0) % DHUES.length], true);
  };

  const resetDateTone = () => {
    const root = document.documentElement;
    for (const name of ['--date-color', '--date-accent', '--date-chip-rgb']) {
      root.style.removeProperty(name);
    }
    delete root.dataset.dateTone;
  };

  const fetchImageBlob = async (url) => {
    if (/^(blob|data):/i.test(url)) {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`http ${response.status}`);
      return response.blob();
    }
    try {
      const result = await ext.runtime.sendMessage({ type: 'mew-fetch-bytes', url });
      if (result && result.ok && result.buffer) {
        return new Blob([result.buffer], { type: result.contentType || 'image/jpeg' });
      }
    } catch {}
    const response = await fetch(url, {
      credentials: 'omit',
      cache: 'force-cache',
      referrerPolicy: 'no-referrer',
    });
    if (!response.ok) throw new Error(`http ${response.status}`);
    return response.blob();
  };

  const toBitmap = async (blob) => {
    if (typeof createImageBitmap === 'function') return createImageBitmap(blob);
    const objectUrl = URL.createObjectURL(blob);
    try {
      const image = new Image();
      image.decoding = 'async';
      image.src = objectUrl;
      await image.decode();
      return image;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  };

  const sampleBitmapAtDate = async (bitmap) => {
    const rect = $('#date')?.getBoundingClientRect();
    const width = bitmap.naturalWidth || bitmap.width;
    const height = bitmap.naturalHeight || bitmap.height;
    if (!rect || !width || !height) return [242, 198, 222];
    const vw = window.innerWidth || 1;
    const vh = window.innerHeight || 1;
    const insetX = vw * 0.06;
    const insetY = vh * 0.06;
    const boxW = vw * 1.12;
    const boxH = vh * 1.12;
    const scale = Math.max(boxW / width, boxH / height);
    const offsetX = (boxW - width * scale) / 2;
    const offsetY = (boxH - height * scale) / 2;
    const pad = 28 + (Number(state.blur) || 0) * 2;
    const toX = (x) => (x + insetX - offsetX) / scale;
    const toY = (y) => (y + insetY - offsetY) / scale;
    const sx = clampNumber(toX(rect.left - pad), 0, width - 1);
    const sy = clampNumber(toY(rect.top - pad), 0, height - 1);
    const ex = clampNumber(toX(rect.right + pad), sx + 1, width);
    const ey = clampNumber(toY(rect.bottom + pad), sy + 1, height);
    const canvas = document.createElement('canvas');
    canvas.width = 14;
    canvas.height = 6;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(bitmap, sx, sy, ex - sx, ey - sy, 0, 0, canvas.width, canvas.height);
    const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let r = 0;
    let g = 0;
    let b = 0;
    for (let index = 0; index < data.length; index += 4) {
      r += data[index];
      g += data[index + 1];
      b += data[index + 2];
    }
    const count = data.length / 4;
    const shade = 1 - (clampNumber(state.dim, 0, 80) / 100) * 0.55;
    return [(r / count) * shade, (g / count) * shade, (b / count) * shade];
  };

  const updateDateTone = async (url, expectedToken = bgToken) => {
    const token = ++dateToneToken;
    if (!url) {
      resetDateTone();
      return;
    }
    try {
      const blob = await fetchImageBlob(url);
      const bitmap = await toBitmap(blob);
      try {
        if (token !== dateToneToken || expectedToken !== bgToken) return;
        await new Promise((resolve) => requestAnimationFrame(() => resolve()));
        const rgb = await sampleBitmapAtDate(bitmap);
        if (token !== dateToneToken || expectedToken !== bgToken) return;
        applyDateTone(rgb);
      } finally {
        if (typeof bitmap.close === 'function') bitmap.close();
      }
    } catch (error) {
      console.warn('[mew tab] date tone failed', error);
      if (token === dateToneToken) applyFallbackTone(url);
    }
  };

  const queueDateTone = () => {
    clearTimeout(dateToneTimer);
    dateToneTimer = setTimeout(() => {
      if (lastBgSource) updateDateTone(lastBgSource);
    }, 140);
  };

  const applyAppearance = () => {
    const root = document.documentElement;
    root.style.setProperty('--dim', String(Math.max(0, Math.min(100, Number(state.dim) || 0)) / 100));
    root.style.setProperty('--blur', `${Math.max(0, Math.min(30, Number(state.blur) || 0))}px`);
    queueDateTone();
  };

  const applyCustomCss = () => {
    let el = document.getElementById('customStyle');
    if (!el) {
      el = document.createElement('style');
      el.id = 'customStyle';
      document.head.append(el);
    }
    el.textContent = state.theme === 'custom' ? state.customCss || '' : '';
  };

  const applyTheme = () => {
    const theme = ['eh', 'material2', 'custom'].includes(state.theme) ? state.theme : 'eh';
    state.theme = theme;
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.searchPos = state.searchPos === 'non-center' ? 'non-center' : 'center';
    document.documentElement.dataset.clockPos = state.clockPos === 'center' ? 'center' : 'non-center';
    document.documentElement.dataset.heroPos = state.heroPos === 'center' ? 'center' : 'non-center';
    document.documentElement.classList.toggle('hide-topbar', Boolean(state.hideTopbar));
    applyCustomCss();
    const wrap = $('#customWrap');
    if (wrap) wrap.classList.toggle('show', theme === 'custom');
    const posWrap = $('#searchPosWrap');
    if (posWrap) posWrap.hidden = false;
    const heroWrap = $('#heroPosWrap');
    if (heroWrap) heroWrap.hidden = !['material2', 'custom'].includes(theme);
    $$('.seg[data-theme-choice]').forEach((button) => {
      button.classList.toggle('active', button.dataset.themeChoice === theme);
    });
    $$('.seg[data-search-pos]').forEach((button) => {
      button.classList.toggle('active', button.dataset.searchPos === state.searchPos);
    });
    $$('.seg[data-clock-pos]').forEach((button) => {
      button.classList.toggle('active', button.dataset.clockPos === state.clockPos);
    });
    $$('.seg[data-hero-pos]').forEach((button) => {
      button.classList.toggle('active', button.dataset.heroPos === state.heroPos);
    });
    queueDateTone();
  };

  const renderClockTick = () => {
    const now = new Date();
    const clock = $('#clock');
    const parts = new Intl.DateTimeFormat(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: !state.clock24,
    }).formatToParts(now);
    clock.textContent = '';
    for (const part of parts) {
      const span = document.createElement('span');
      span.className = part.type === 'dayPeriod' ? 'ampm' : part.type === 'literal' ? 'colon' : part.type;
      span.textContent = part.value;
      clock.append(span);
    }
    $('#date').textContent = now.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });
  };

  const startSeasonalDoodles = () => {
    if (!state.doodles || !window.MEW_SEASONAL) return;
    const pick = window.MEW_SEASONAL.SEASONAL[state.doodlePick] ? state.doodlePick : 'auto';
    const dates = window.MEW_SEASONAL.SEASONAL[pick]?.dates || [];
    const dateValue = dates.some((date) => date.value === state.doodleDate) ? state.doodleDate : '';
    window.MEW_SEASONAL.start(pick, dateValue);
  };

  const lockEngineUi = () => {
    const pill = $('#engine');
    const setting = $('#engineSetting');
    if (pill) {
      pill.textContent = '';
      pill.append(new Option('browser', 'browser'));
      pill.value = 'browser';
      pill.disabled = true;
      pill.title = 'managed by your browser settings';
    }
    if (setting) {
      setting.textContent = '';
      setting.append(new Option("your browser's default", 'browser'));
      setting.value = 'browser';
      setting.disabled = true;
    }
    for (const selector of ['#engineName', '#engineShort', '#engineUrl', '#addEngine']) {
      const el = $(selector);
      if (el) el.disabled = true;
    }
    $$('#tab-engine > section').forEach((section) => {
      section.hidden = section.id !== 'engineLocked';
    });
    const locked = $('#engineLocked');
    if (locked) locked.hidden = false;
    const tab = $('.settings-tab[data-settings-tab="engine"]');
    if (tab) tab.classList.add('locked');
    const display = $('#engineDisplay');
    if (display) {
      display.textContent = '';
      const br1 = document.createElement('span');
      br1.className = 'br';
      br1.textContent = '[';
      const short = document.createElement('span');
      short.className = 'short';
      short.textContent = 'browser';
      const br2 = document.createElement('span');
      br2.className = 'br';
      br2.textContent = ']';
      display.append(br1, short, br2);
    }
    const input = $('#q');
    if (input) input.placeholder = 'Search with your default engine';
  };

  const fillEngineSelects = () => {
    if (useBrowserSearch) {
      lockEngineUi();
      return;
    }
    const pill = $('#engine');
    const setting = $('#engineSetting');
    const engines = getEngines();
    pill.textContent = '';
    setting.textContent = '';
    for (const engine of engines) {
      pill.append(new Option(engine.short, engine.id));
      setting.append(new Option(engine.name, engine.id));
    }
    if (!engines.some((engine) => engine.id === state.engine)) {
      state.engine = engines[0] ? engines[0].id : 'ddg';
    }
    pill.value = state.engine;
    setting.value = state.engine;
    updateEngineDisplay();
  };

  const updateEngineDisplay = () => {
    const display = $('#engineDisplay');
    if (!display) return;
    const engines = getEngines();
    const engine = engines.find((item) => item.id === state.engine) || engines[0];
    display.textContent = '';
    const br1 = document.createElement('span');
    br1.className = 'br';
    br1.textContent = '[';
    const short = document.createElement('span');
    short.className = 'short';
    short.textContent = engine ? engine.short : 'ddg';
    const br2 = document.createElement('span');
    br2.className = 'br';
    br2.textContent = ']';
    display.append(br1, short, br2);
    const input = $('#q');
    if (input) input.placeholder = engine ? `Search with ${engine.name}` : 'search the meowverse';
  };

  const renderEngineList = () => {
    if (useBrowserSearch) return;
    const list = $('#engineList');
    if (!list) return;
    list.textContent = '';
    const custom = Array.isArray(state.customEngines) ? state.customEngines : [];
    if (!custom.length) {
      const empty = document.createElement('p');
      empty.className = 'hint';
      empty.textContent = 'no custom engines yet.';
      list.append(empty);
      return;
    }
    for (const engine of custom) {
      const row = document.createElement('div');
      row.className = 'engine-item';
      const meta = document.createElement('div');
      meta.className = 'engine-meta';
      const name = document.createElement('span');
      name.className = 'engine-name';
      name.textContent = `${engine.name} [${engine.short}]`;
      const url = document.createElement('span');
      url.className = 'engine-url';
      url.textContent = engine.url;
      meta.append(name, url);
      const del = document.createElement('button');
      del.className = 'engine-del';
      del.type = 'button';
      del.textContent = 'remove';
      del.addEventListener('click', () => {
        state.customEngines = (state.customEngines || []).filter((item) => item.id !== engine.id);
        if (state.engine === engine.id) state.engine = 'ddg';
        saveLight();
        fillEngineSelects();
        renderEngineList();
      });
      row.append(meta, del);
      list.append(row);
    }
  };

  const addCustomEngine = () => {
    const name = $('#engineName').value.trim();
    const short = $('#engineShort').value.trim();
    const url = $('#engineUrl').value.trim();
    if (!name || !short || !url) {
      toast('name, short, and url are all needed');
      return;
    }
    if (!url.includes('%s')) {
      toast('the url needs %s where the search goes');
      return;
    }
    let parsed;
    try {
      parsed = new URL(url.replace('%s', 'test'));
    } catch {
      toast('that url is not valid');
      return;
    }
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      toast('only http and https urls');
      return;
    }
    const engine = {
      id: `custom-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
      name,
      short: short.slice(0, 12),
      url,
    };
    state.customEngines = [...(state.customEngines || []), engine];
    state.engine = engine.id;
    $('#engineName').value = '';
    $('#engineShort').value = '';
    $('#engineUrl').value = '';
    saveLight();
    fillEngineSelects();
    renderEngineList();
    toast('engine added');
  };

  const directUrl = (raw) => {
    if (/\s/.test(raw)) return null;
    if (/^[a-z][a-z\d+.-]*:\/\//i.test(raw)) {
      try {
        const url = new URL(raw);
        if (url.protocol === 'http:' || url.protocol === 'https:') return url.href;
      } catch (_) {}
      return null;
    }
    try {
      const url = new URL(`https://${raw}`);
      if (url.protocol !== 'https:') return null;
      if (url.hostname !== 'localhost' && !url.hostname.includes('.')) return null;
      return url.href;
    } catch (_) {
      return null;
    }
  };

  const MAX_BOOKMARK_ICON = 128;
  const FAVICON_TTL = 7 * 24 * 60 * 60 * 1000;
  const TOP_SITES_TTL = 6 * 60 * 60 * 1000;

  let faviconCache = {};
  let faviconCacheLoaded = false;
  const faviconPending = new Set();
  let lastRecentSites = [];

  const faviconHost = (value) => {
    try {
      return new URL(value).hostname.replace(/^www\./i, '');
    } catch {
      return '';
    }
  };

  const getFaviconUrl = (value) => {
    try {
      const url = new URL(value);
      if (!['http:', 'https:'].includes(url.protocol)) return '';
      const host = url.hostname;
      if (!host) return '';
      return `https://icons.duckduckgo.com/ip3/${encodeURIComponent(host)}.ico`;
    } catch {
      return '';
    }
  };

  const loadFaviconCache = async () => {
    try {
      const stored = await ext.storage.local.get('faviconCache');
      faviconCache = stored.faviconCache && typeof stored.faviconCache === 'object' ? stored.faviconCache : {};
    } catch {
      faviconCache = {};
    }
    faviconCacheLoaded = true;
  };

  const saveFaviconCache = async () => {
    const now = Date.now();
    const entries = Object.entries(faviconCache);
    if (entries.length > 100) {
      faviconCache = Object.fromEntries(
        entries.sort((a, b) => (b[1].fetchedAt || 0) - (a[1].fetchedAt || 0)).slice(0, 100)
      );
    } else {
      for (const [host, entry] of entries) {
        if (!entry || !entry.fetchedAt || now - entry.fetchedAt > FAVICON_TTL) delete faviconCache[host];
      }
    }
    try {
      await ext.storage.local.set({ faviconCache });
    } catch {}
  };

  const getCachedFavicon = (value) => {
    const host = faviconHost(value);
    if (!host) return '';
    const entry = faviconCache[host];
    if (!entry) return '';
    if (entry.failed || Date.now() - entry.fetchedAt > FAVICON_TTL) return '';
    return entry.data || '';
  };

  const bytesToDataUrl = (buffer, contentType) => {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunk = 0x8000;
    for (let index = 0; index < bytes.length; index += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(index, index + chunk));
    }
    return `data:${contentType || 'image/x-icon'};base64,${btoa(binary)}`;
  };

  const fetchFavicon = async (host) => {
    const remote = `https://icons.duckduckgo.com/ip3/${encodeURIComponent(host)}.ico`;
    try {
      const result = await ext.runtime.sendMessage({ type: 'mew-fetch-bytes', url: remote });
      if (result && result.ok && result.buffer) {
        return bytesToDataUrl(result.buffer, result.contentType);
      }
    } catch {}
    return '';
  };

  const ensureFavicon = async (value) => {
    const host = faviconHost(value);
    if (!host || faviconPending.has(host)) return;
    const entry = faviconCache[host];
    if (entry && (entry.failed || Date.now() - entry.fetchedAt < FAVICON_TTL)) return;
    faviconPending.add(host);
    try {
      if (!faviconCacheLoaded) await loadFaviconCache();
      const data = await fetchFavicon(host);
      faviconCache[host] = { data, fetchedAt: Date.now(), failed: !data };
      await saveFaviconCache();
      renderBookmarks();
      renderBookmarkSettings();
      if (lastRecentSites.length) renderRecentSites(lastRecentSites);
    } finally {
      faviconPending.delete(host);
    }
  };

  const iconForUrl = (value, provided) => {
    if (provided && provided.startsWith('data:')) return provided;
    const cached = getCachedFavicon(value);
    if (cached) return cached;
    const remote = getFaviconUrl(value);
    if (remote) ensureFavicon(value);
    return provided || remote || '';
  };

  const bookmarkIcon = (bookmark) => iconForUrl(bookmark.url, bookmark.icon);

  const normalizeBookmarkUrl = (raw) => {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return '';
    return directUrl(trimmed) || '';
  };

  const bookmarkNameFromUrl = (url) => {
    try {
      const parsed = new URL(url);
      const parts = parsed.hostname.split('.');
      const core = parts.length > 1 ? parts[parts.length - 2] : parts[0];
      return core.replace(/^www\./i, '').replace(/[-_]+/g, ' ').trim() || parsed.hostname;
    } catch {
      return 'bookmark';
    }
  };

  const shrinkIcon = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('read failed'));
      reader.onload = () => {
        const image = new Image();
        image.onerror = () => reject(new Error('decode failed'));
        image.onload = () => {
          const side = MAX_BOOKMARK_ICON;
          const scale = Math.min(1, side / Math.max(image.width, image.height));
          const width = Math.max(1, Math.round(image.width * scale));
          const height = Math.max(1, Math.round(image.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const context = canvas.getContext('2d');
          context.drawImage(image, 0, 0, width, height);
          resolve(canvas.toDataURL('image/png'));
        };
        image.src = reader.result;
      };
      reader.readAsDataURL(file);
    });

  const renderBookmarkSettings = () => {
    const list = $('#bookmarkSettingsList');
    if (!list) return;
    list.textContent = '';
    const bookmarks = Array.isArray(state.bookmarks) ? state.bookmarks : [];
    if (!bookmarks.length) {
      const empty = document.createElement('p');
      empty.className = 'hint';
      empty.textContent = 'no bookmarks yet!';
      list.append(empty);
      return;
    }
    for (const bookmark of bookmarks) {
      const row = document.createElement('div');
      row.className = 'engine-item';
      const meta = document.createElement('div');
      meta.className = 'engine-meta';
      const name = document.createElement('span');
      name.className = 'engine-name';
      name.textContent = bookmark.name;
      const url = document.createElement('span');
      url.className = 'engine-url';
      url.textContent = bookmark.url;
      meta.append(name, url);
      const actions = document.createElement('div');
      actions.className = 'engine-actions';
      const edit = document.createElement('button');
      edit.className = 'engine-del';
      edit.type = 'button';
      edit.textContent = 'edit';
      edit.addEventListener('click', () => openBookmarkModal(bookmark));
      const del = document.createElement('button');
      del.className = 'engine-del';
      del.type = 'button';
      del.textContent = 'remove';
      del.addEventListener('click', () => removeBookmark(bookmark.id));
      actions.append(edit, del);
      row.append(meta, actions);
      list.append(row);
    }
  };

  const renderBookmarks = () => {
    const section = $('#bookmarks');
    const list = $('#bookmarkList');
    if (!section || !list) return;
    section.hidden = !state.showBookmarks;
    section.dataset.align = state.bookmarkAlign === 'left' ? 'left' : 'center';
    section.classList.toggle('separate-recents', Boolean(state.addRecentBookmarks && state.separateRecents));
    if (!state.showBookmarks) return;
    list.textContent = '';
    if (state.addRecentBookmarks && !state.separateRecents) {
      const hidden = new Set(state.hiddenRecentSites || []);
      const recents = (lastRecentSites || []).filter((site) =>
        !hidden.has(site.url) && !(state.bookmarks || []).some((bookmark) => bookmark.url === site.url)
      );
      for (const site of recents) list.append(recentItemElement(site, true));
    }
    const bookmarks = Array.isArray(state.bookmarks) ? state.bookmarks : [];
    for (const bookmark of bookmarks) {
      const item = document.createElement('a');
      item.className = 'bookmark-item';
      item.href = bookmark.url;
      item.title = bookmark.name;
      const iconWrap = document.createElement('span');
      iconWrap.className = 'bookmark-icon';
      const iconSrc = bookmarkIcon(bookmark);
      if (iconSrc) {
        const image = document.createElement('img');
        image.src = iconSrc;
        image.alt = '';
        image.loading = 'lazy';
        image.referrerPolicy = 'no-referrer';
        image.onerror = () => {
          image.remove();
          iconWrap.textContent = String(bookmark.name || '?').slice(0, 1).toUpperCase();
        };
        iconWrap.append(image);
      } else {
        iconWrap.textContent = String(bookmark.name || '?').slice(0, 1).toUpperCase();
      }
      const label = document.createElement('span');
      label.className = 'bookmark-name';
      label.textContent = bookmark.name;
      const edit = document.createElement('button');
      edit.className = 'bookmark-edit';
      edit.type = 'button';
      edit.title = 'edit bookmark';
      edit.textContent = '✎';
      edit.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        openBookmarkModal(bookmark);
      });
      const remove = document.createElement('button');
      remove.className = 'bookmark-remove';
      remove.type = 'button';
      remove.title = 'remove bookmark';
      remove.textContent = '×';
      remove.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        removeBookmark(bookmark.id);
      });
      item.append(iconWrap, label, remove, edit);
      list.append(item);
    }
  };

  const saveBookmarks = async () => {
    await saveLight();
    renderBookmarks();
    renderBookmarkSettings();
  };

  const addBookmark = async (bookmark, options = {}) => {
    const { silent = false } = options;
    const normal = {
      id: bookmark.id || `bm-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
      name: String(bookmark.name || '').trim() || bookmarkNameFromUrl(bookmark.url),
      url: bookmark.url,
      icon: bookmark.icon || '',
    };
    if (!normal.url) {
      if (!silent) toast('that bookmark has no site');
      return false;
    }
    if ((state.bookmarks || []).some((item) => item.url === normal.url)) {
      if (!silent) toast('that one is already bookmarked');
      return false;
    }
    state.bookmarks = [...(state.bookmarks || []), normal];
    await saveBookmarks();
    if (!silent) toast('bookmark added');
    return true;
  };

  const removeBookmark = async (id) => {
    const list = state.bookmarks || [];
    const index = list.findIndex((item) => item.id === id);
    if (index === -1) return;
    const removed = list[index];
    state.bookmarks = list.filter((item) => item.id !== id);
    await saveBookmarks();
    toastAction('bookmark removed', 'undo', async () => {
      const current = state.bookmarks || [];
      current.splice(Math.min(index, current.length), 0, removed);
      state.bookmarks = current;
      await saveBookmarks();
    });
  };

  const openBookmarkModal = (bookmark = null) => {
    const modal = $('#bookmarkModal');
    if (!modal) return;
    editingBookmarkId = bookmark && bookmark.id ? bookmark.id : null;
    $('#bookmarkName').value = bookmark ? bookmark.name : '';
    $('#bookmarkUrl').value = bookmark ? bookmark.url : '';
    $('#bookmarkUseFavicon').checked = bookmark
      ? !(bookmark.icon && String(bookmark.icon).startsWith('data:'))
      : true;
    $('#bookmarkIconFile').value = '';
    const title = $('#bookmarkModalTitle');
    if (title) title.textContent = bookmark ? 'edit bookmark' : 'add bookmark';
    const save = $('#bookmarkSave');
    if (save) save.textContent = bookmark ? 'save' : 'add';
    $('#bookmarkIconInfo').textContent = bookmark && bookmark.icon
      ? 'using the current icon. pick a new one or use the favicon.'
      : 'leave the icon empty and we will grab the favicon for you!';
    $('#bookmarkUploadWrap').style.opacity = $('#bookmarkUseFavicon').checked ? '1' : '0.65';
    modal.hidden = false;
    requestAnimationFrame(() => modal.classList.add('show'));
    setTimeout(() => $('#bookmarkName').focus(), 50);
  };

  const closeBookmarkModal = () => {
    const modal = $('#bookmarkModal');
    if (!modal) return;
    modal.classList.remove('show');
    setTimeout(() => {
      modal.hidden = true;
    }, 180);
  };

  const openShortcutsModal = () => {
    const modal = $('#shortcutsModal');
    if (!modal) return;
    modal.hidden = false;
    requestAnimationFrame(() => modal.classList.add('show'));
  };

  const closeShortcutsModal = () => {
    const modal = $('#shortcutsModal');
    if (!modal || modal.hidden) return;
    modal.classList.remove('show');
    setTimeout(() => {
      modal.hidden = true;
    }, 180);
  };

  const saveBookmarkFromModal = async () => {
    const url = normalizeBookmarkUrl($('#bookmarkUrl').value);
    if (!url) {
      toast('that site url is not valid');
      return;
    }
    let name = $('#bookmarkName').value.trim();
    if (!name) name = bookmarkNameFromUrl(url);
    const existing = editingBookmarkId
      ? (state.bookmarks || []).find((item) => item.id === editingBookmarkId)
      : null;
    let icon = '';
    const file = $('#bookmarkIconFile').files?.[0];
    if (file) {
      try {
        icon = await shrinkIcon(file);
      } catch (error) {
        console.warn('[mew tab] icon upload failed', error);
        toast('could not read that icon :c');
        return;
      }
    } else if ($('#bookmarkUseFavicon').checked) {
      icon = getFaviconUrl(url);
    } else if (existing) {
      icon = existing.icon || '';
    }
    if (editingBookmarkId && existing) {
      if ((state.bookmarks || []).some((item) => item.id !== editingBookmarkId && item.url === url)) {
        toast('that one is already bookmarked');
        return;
      }
      existing.name = name;
      existing.url = url;
      existing.icon = icon;
      await saveBookmarks();
      toast('bookmark updated');
      closeBookmarkModal();
      return;
    }
    if (await addBookmark({ name, url, icon })) closeBookmarkModal();
  };

  const topSitesAvailable = () => Boolean(ext.topSites && typeof ext.topSites.get === 'function');

  const readTopSites = async (limit = 8) => {
    if (!topSitesAvailable()) return [];
    try {
      const stored = await ext.storage.local.get('topSitesCache');
      const cache = stored.topSitesCache;
      if (cache && Array.isArray(cache.items) && Date.now() - cache.fetchedAt < TOP_SITES_TTL) {
        return cache.items.slice(0, limit);
      }
    } catch {}
    let sites = [];
    try {
      sites = await ext.topSites.get({ limit, includeFavicon: true });
    } catch {
      try {
        sites = await ext.topSites.get({ limit });
      } catch {
        sites = [];
      }
    }
    if (Array.isArray(sites) && sites.length) {
      try {
        await ext.storage.local.set({ topSitesCache: { fetchedAt: Date.now(), items: sites } });
      } catch {}
    }
    return Array.isArray(sites) ? sites : [];
  };

  const recentItemElement = (site, inline = false) => {
    let host = '';
    try {
      host = new URL(site.url).hostname.replace(/^www\./i, '');
    } catch {}
    const item = document.createElement('a');
    item.className = inline ? 'bookmark-item recent-inline' : 'recent-item';
    item.href = site.url;
    item.title = site.title || host;
    const icon = document.createElement('img');
    icon.alt = '';
    icon.loading = 'lazy';
    icon.referrerPolicy = 'no-referrer';
    icon.src = iconForUrl(site.url, site.favicon);
    let iconWrap = null;
    if (inline) {
      iconWrap = document.createElement('span');
      iconWrap.className = 'bookmark-icon';
      iconWrap.append(icon);
    }
    icon.onerror = () => {
      icon.remove();
      const fallback = document.createElement('span');
      fallback.className = inline ? 'bookmark-fallback' : 'recent-fallback';
      fallback.textContent = String(host || site.title || '?').slice(0, 1).toUpperCase();
      if (inline && iconWrap) iconWrap.append(fallback);
      else item.prepend(fallback);
    };
    const label = document.createElement('span');
    label.className = inline ? 'bookmark-name' : 'recent-name';
    label.textContent = site.title || host;
    const already = (state.bookmarks || []).some((bookmark) => bookmark.url === site.url);
    const add = document.createElement('button');
    add.className = 'recent-bookmark';
    add.type = 'button';
    add.title = already ? 'already bookmarked' : 'bookmark this site';
    add.textContent = already ? '★' : '☆';
    add.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (already) {
        toast('that one is already bookmarked');
        return;
      }
      if (await addBookmark({ name: site.title || host, url: site.url, icon: iconForUrl(site.url, site.favicon) })) {
        add.textContent = '★';
        renderBookmarks();
      }
    });
    const remove = document.createElement('button');
    remove.className = 'bookmark-remove';
    remove.type = 'button';
    remove.title = 'remove from recent';
    remove.textContent = '×';
    remove.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();
      state.hiddenRecentSites = [...(state.hiddenRecentSites || []), site.url];
      await saveLight();
      lastRecentSites = lastRecentSites.filter((item) => item.url !== site.url);
      renderRecentSites(lastRecentSites);
      renderBookmarks();
    });
    if (inline) {
      const badge = document.createElement('span');
      badge.className = 'recent-badge';
      badge.textContent = '(recent)';
      item.append(iconWrap || icon, label, badge, add, remove);
    } else {
      item.append(icon, label, add, remove);
    }
    return item;
  };

  const renderRecentSites = (sites) => {
    const section = $('#recentSites');
    const list = $('#recentList');
    if (!section || !list) return;
    const allowed = state.showBookmarks && state.addRecentBookmarks && state.separateRecents && topSitesAvailable() && sites.length > 0;
    section.hidden = !allowed;
    section.dataset.align = state.bookmarkAlign === 'left' ? 'left' : 'center';
    if (!allowed) return;
    list.textContent = '';
    for (const site of sites) list.append(recentItemElement(site, false));
  };

  const applyRecentBookmarks = async (sites) => {
    if (!state.addRecentBookmarks || !state.showBookmarks || !sites.length) return;
    let changed = false;
    for (const site of sites) {
      const url = normalizeBookmarkUrl(site.url);
      if (!url) continue;
      if ((state.bookmarks || []).some((item) => item.url === url)) continue;
      state.bookmarks = [
        ...(state.bookmarks || []),
        {
          id: `bm-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
          name: site.title || bookmarkNameFromUrl(url),
          url,
          icon: iconForUrl(url, site.favicon),
        },
      ];
      changed = true;
    }
    if (changed) await saveBookmarks();
  };

  const refreshRecentSites = async () => {
    const available = topSitesAvailable();
    if (state.addRecentBookmarks) {
      const hidden = new Set(state.hiddenRecentSites || []);
      const sites = (await readTopSites(20)).filter((site) => !hidden.has(site.url)).slice(0, 8);
      lastRecentSites = sites;
      renderRecentSites(sites);
      renderBookmarks();
      await applyRecentBookmarks(sites);
    } else {
      state.separateRecents = false;
      lastRecentSites = [];
      renderRecentSites([]);
      renderBookmarks();
    }
    const checkbox = $('#addRecentBookmarks');
    const separate = $('#separateRecents');
    const hint = $('#recentBookmarksHint');
    if (checkbox) {
      checkbox.disabled = !available || !state.showBookmarks;
      checkbox.title = !available
        ? 'recent sites are not available in this browser'
        : !state.showBookmarks
          ? 'enable show bookmarks first'
          : '';
    }
    if (separate) {
      separate.checked = Boolean(state.addRecentBookmarks && state.separateRecents);
      separate.disabled = !available || !state.showBookmarks || !state.addRecentBookmarks;
      separate.title = !available
        ? 'recent sites are not available in this browser'
        : !state.showBookmarks
          ? 'enable show bookmarks first'
          : !state.addRecentBookmarks
            ? 'turn on add bookmarks from any recent site first'
            : '';
    }
    if (hint) {
      hint.textContent = !available
        ? 'recent sites are not available in this browser, sorry!'
        : !state.showBookmarks
          ? 'turn on show bookmarks to see, the bookmarks!'
          : !state.addRecentBookmarks
            ? 'recents are off, turn it on when you want it!'
            : 'pull the sites you visit the most so it shows as bookmarks';
    }
  };

  const syncBookmarkAlignUI = () => {
    const align = state.bookmarkAlign === 'left' ? 'left' : 'center';
    $$('.seg[data-bookmark-align]').forEach((button) => {
      button.classList.toggle('active', button.dataset.bookmarkAlign === align);
    });
  };

  const setupBookmarks = () => {
    $('#showBookmarks').addEventListener('change', async (event) => {
      state.showBookmarks = event.target.checked;
      if (!state.showBookmarks) {
        state.addRecentBookmarks = false;
        state.separateRecents = false;
      }
      await saveLight();
      $('#addRecentBookmarks').checked = Boolean(state.addRecentBookmarks);
      $('#separateRecents').checked = Boolean(state.separateRecents);
      renderBookmarks();
      await refreshRecentSites();
    });

    $('#addRecentBookmarks').addEventListener('change', async (event) => {
      state.addRecentBookmarks = event.target.checked;
      if (!state.addRecentBookmarks) state.separateRecents = false;
      await saveLight();
      $('#separateRecents').checked = Boolean(state.separateRecents);
      renderBookmarks();
      renderRecentSites(lastRecentSites);
      await refreshRecentSites();
    });

    $('#separateRecents').addEventListener('change', async (event) => {
      state.separateRecents = event.target.checked;
      await saveLight();
      renderBookmarks();
      renderRecentSites(lastRecentSites);
    });

    $('#addBookmark').addEventListener('click', () => openBookmarkModal());

    $('#clearHiddenRecent').addEventListener('click', async () => {
      state.hiddenRecentSites = [];
      await saveLight();
      await refreshRecentSites();
      toast('hidden recents cleared');
    });

    $$('.seg[data-bookmark-align]').forEach((button) => {
      button.addEventListener('click', async () => {
        state.bookmarkAlign = button.dataset.bookmarkAlign === 'left' ? 'left' : 'center';
        await saveLight();
        syncBookmarkAlignUI();
        renderBookmarks();
        renderRecentSites(lastRecentSites);
      });
    });

    $('#bookmarkSave').addEventListener('click', saveBookmarkFromModal);
    $('#bookmarkCancel').addEventListener('click', closeBookmarkModal);
    $('#closeBookmarkModal').addEventListener('click', closeBookmarkModal);
    $$('[data-close-bookmark-modal]').forEach((el) => {
      el.addEventListener('click', closeBookmarkModal);
    });
    $('#bookmarkIconFile').addEventListener('change', (event) => {
      const file = event.target.files?.[0];
      const info = $('#bookmarkIconInfo');
      if (info) {
        info.textContent = file
          ? `using uploaded icon: ${file.name}`
          : 'leave the icon empty and we will grab the favicon for you.';
      }
    });
    $('#bookmarkUseFavicon').addEventListener('change', (event) => {
      const wrap = $('#bookmarkUploadWrap');
      if (wrap) wrap.style.opacity = event.target.checked ? '1' : '0.65';
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && $('#bookmarkModal')?.classList.contains('show')) {
        closeBookmarkModal();
      }
      if (event.key === 'Enter' && document.activeElement && document.activeElement.closest('#bookmarkModal')) {
        event.preventDefault();
        saveBookmarkFromModal();
      }
    });
    renderBookmarks();
    renderBookmarkSettings();
    syncBookmarkAlignUI();
  };

  const setupSearch = () => {
    fillEngineSelects();
    renderEngineList();
    const pill = $('#engine');
    const setting = $('#engineSetting');

    pill.addEventListener('change', () => {
      state.engine = pill.value;
      setting.value = state.engine;
      updateEngineDisplay();
      saveLight();
    });

    setting.addEventListener('change', () => {
      state.engine = setting.value;
      pill.value = state.engine;
      updateEngineDisplay();
      saveLight();
    });

    $('#addEngine').addEventListener('click', addCustomEngine);

    $('#searchForm').addEventListener('submit', (event) => {
      event.preventDefault();
      const raw = $('#q').value.trim();
      if (!raw) {
        $('#q').focus();
        return;
      }
      const target = directUrl(raw);
      if (target) {
        location.href = target;
        return;
      }
      if (useBrowserSearch) {
        if (ext.search?.query) {
          ext.search.query({ text: raw, disposition: 'CURRENT_TAB' });
        } else {
          toast('browser search is not available');
        }
        return;
      }
      const engines = getEngines();
      const engine = engines.find((item) => item.id === state.engine) || engines[0];
      if (engine) location.href = engine.url.replace('%s', encodeURIComponent(raw));
    });
  };

  const showSettingsTab = (tab) => {
    settingsTab = ['look', 'engine', 'doodles'].includes(tab) ? tab : 'look';
    $$('.settings-tab').forEach((button) => {
      const active = button.dataset.settingsTab === settingsTab;
      button.classList.toggle('active', active);
      button.setAttribute('aria-selected', String(active));
    });
    $$('.settings-pane').forEach((pane) => {
      pane.classList.toggle('show', pane.id === `tab-${settingsTab}`);
    });
  };

  const syncHalloweenReset = () => {
    const button = $('#resetHalloween');
    if (button) button.hidden = state.doodlePick !== 'halloween';
  };

  const populateDoodlePick = () => {
    const select = $('#doodlePick');
    if (!select || !window.MEW_SEASONAL) return;
    select.textContent = '';
    select.append(new Option('Auto (by date)', 'auto'));
    for (const [id, doodle] of Object.entries(window.MEW_SEASONAL.SEASONAL)) {
      select.append(new Option(doodle.name, id));
    }
    select.value = state.doodlePick || 'auto';
    if (!select.value) {
      select.value = 'auto';
      state.doodlePick = 'auto';
    }
    syncHalloweenReset();
  };

  const populateDoodleDates = () => {
    const wrap = $('#doodleDateWrap');
    const select = $('#doodleDate');
    if (!wrap || !select || !window.MEW_SEASONAL) return;
    const dates = window.MEW_SEASONAL.SEASONAL[state.doodlePick]?.dates || [];
    select.textContent = '';
    wrap.hidden = dates.length === 0;
    if (!dates.length) {
      state.doodleDate = '';
      return;
    }
    for (const date of dates) select.append(new Option(date.label, date.value));
    const current = dates.some((date) => date.value === state.doodleDate) ? state.doodleDate : dates[0].value;
    select.value = current;
    state.doodleDate = current;
  };

  const normalizeRedlibUrl = (value) => {
    try {
      const url = new URL(String(value || '').trim());
      if (!['http:', 'https:'].includes(url.protocol)) return '';
      return url.origin;
    } catch {
      return '';
    }
  };

  const requestRedlibAccess = async () => {
    const base = normalizeRedlibUrl(state.redlibUrl);
    if (!base) {
      toast('add a redlib instance url first');
      return false;
    }
    const origins = [`${base}/*`];
    if (!ext.permissions) return true;
    try {
      if (ext.permissions.contains && await ext.permissions.contains({ origins })) return true;
    } catch {}
    if (!ext.permissions.request) return true;
    try {
      return await ext.permissions.request({ origins });
    } catch {
      return false;
    }
  };

  const requestSafebooruAccess = async () => {
    const origins = ['https://safebooru.org/*'];
    if (!ext.permissions) return true;
    try {
      if (ext.permissions.contains && await ext.permissions.contains({ origins })) return true;
    } catch {}
    if (!ext.permissions.request) return true;
    try {
      return await ext.permissions.request({ origins });
    } catch {
      return false;
    }
  };

  const setupSettings = () => {
    $('#openSettings').addEventListener('click', openSettings);
    $('#closeSettings').addEventListener('click', closeSettings);
    $('#overlay').addEventListener('click', () => {
      closeSettings();
    });

    $$('.seg[data-src]').forEach((button) => {
      button.addEventListener('click', async () => {
        state.source = button.dataset.src;
        syncUI();
        saveLight();
        if (state.source === 'safebooru') {
          const allowed = await requestSafebooruAccess();
          if (!allowed) toast('safebooru access was not allowed');
        }
        resolveBackground({ silent: true });
      });
    });

    $$('.settings-tab').forEach((button) => {
      button.addEventListener('click', () => showSettingsTab(button.dataset.settingsTab));
    });

    $$('.seg[data-theme-choice]').forEach((button) => {
      button.addEventListener('click', () => {
        state.theme = button.dataset.themeChoice;
        applyTheme();
        syncUI();
        saveLight();
      });
    });

    $$('.seg[data-search-pos]').forEach((button) => {
      button.addEventListener('click', () => {
        state.searchPos = button.dataset.searchPos === 'non-center' ? 'non-center' : 'center';
        applyTheme();
        saveLight();
      });
    });

    $$('.seg[data-clock-pos]').forEach((button) => {
      button.addEventListener('click', () => {
        state.clockPos = button.dataset.clockPos === 'center' ? 'center' : 'non-center';
        applyTheme();
        saveLight();
      });
    });

    $$('.seg[data-hero-pos]').forEach((button) => {
      button.addEventListener('click', () => {
        state.heroPos = button.dataset.heroPos === 'center' ? 'center' : 'non-center';
        applyTheme();
        saveLight();
      });
    });

    $('#customCss').addEventListener('input', (event) => {
      state.customCss = event.target.value;
      applyCustomCss();
      saveSoon();
    });

    bindText('#subreddit', 'subreddit', true);
    bindText('#query', 'query', true);
    bindText('#bgUrl', 'bgUrl', true);
    bindText('#redditClientId', 'redditClientId', true);
    bindText('#safebooruTags', 'safebooruTags', true);

    bindChange('#sort', 'sort', () => resolveBackground({ silent: true }));
    bindChange('#time', 'time', () => resolveBackground({ silent: true }));

    $('#nsfw').addEventListener('change', (event) => {
      state.nsfw = event.target.checked;
      saveSoon();
      resolveBackground({ silent: true });
    });

    $('#useRedlib').addEventListener('change', async (event) => {
      const wantsRedlib = event.target.checked;
      if (wantsRedlib) {
        const allowed = await requestRedlibAccess();
        if (!allowed) {
          state.useRedlib = false;
          syncUI();
          saveLight();
          toast('redlib instance access was not allowed');
          return;
        }
      }
      state.useRedlib = wantsRedlib;
      syncUI();
      saveLight();
      if (!wantsRedlib) installUserAgentRule('');
      resolveBackground({ silent: true });
    });

    $('#redlibUrl').addEventListener('change', async (event) => {
      state.redlibUrl = event.target.value.trim();
      saveLight();
      if (!state.useRedlib) return;
      const allowed = await requestRedlibAccess();
      if (!allowed) {
        state.useRedlib = false;
        syncUI();
        saveLight();
        toast('redlib instance access was not allowed');
        return;
      }
      installUserAgentRule(normalizeRedlibUrl(state.redlibUrl));
      resolveBackground({ silent: true });
    });

    $('#doodlesOn').addEventListener('change', (event) => {
      state.doodles = event.target.checked;
      saveLight().then(() => location.reload());
    });

    $('#muteDoodleMusic').addEventListener('change', (event) => {
      state.muteDoodleMusic = event.target.checked;
      saveLight().then(() => location.reload());
    });

    $('#doodleQuality').addEventListener('change', (event) => {
      state.doodleQuality = event.target.value;
      saveLight().then(() => location.reload());
    });

    $('#doodlePick').addEventListener('change', (event) => {
      state.doodlePick = event.target.value;
      state.doodles = true;
      state.doodleDate = window.MEW_SEASONAL?.SEASONAL[state.doodlePick]?.dates?.[0]?.value || '';
      saveLight().then(() => location.reload());
    });

    const doodleDate = $('#doodleDate');
    if (doodleDate) {
      doodleDate.addEventListener('change', (event) => {
        state.doodleDate = event.target.value;
        state.doodles = true;
        saveLight().then(() => location.reload());
      });
    }

    const resetHalloween = $('#resetHalloween');
    if (resetHalloween) {
      resetHalloween.addEventListener('click', () => {
        try {
          localStorage.removeItem('halloween_killed');
        } catch {}
        location.reload();
      });
    }

    $('#clock24').addEventListener('change', (event) => {
      state.clock24 = event.target.checked;
      saveSoon();
      renderClockTick();
    });

    $('#hideTopbar').addEventListener('change', (event) => {
      state.hideTopbar = event.target.checked;
      document.documentElement.classList.toggle('hide-topbar', state.hideTopbar);
      saveLight();
    });

    $('#closeShortcutsModal')?.addEventListener('click', closeShortcutsModal);
    $('#shortcutsOk')?.addEventListener('click', closeShortcutsModal);
    $$('[data-close-shortcuts-modal]').forEach((el) => el.addEventListener('click', closeShortcutsModal));

    $('#dim').addEventListener('input', (event) => {
      state.dim = Number(event.target.value);
      $('#dimVal').textContent = `${state.dim}%`;
      applyAppearance();
      saveSoon();
    });

    $('#blur').addEventListener('input', (event) => {
      state.blur = Number(event.target.value);
      $('#blurVal').textContent = `${state.blur}px`;
      applyAppearance();
      saveSoon();
    });

    $('#bgUpload').addEventListener('change', async (event) => {
      const file = event.target.files && event.target.files[0];
      if (file) await handleUpload(file);
      event.target.value = '';
    });

    $('#removeUpload').addEventListener('click', removeUpload);
    $('#tryFetch').addEventListener('click', tryFetch);
    $('#exportSettings').addEventListener('click', exportSettings);
    $('#importSettings').addEventListener('click', () => $('#importSettingsFile').click());
    $('#importSettingsFile').addEventListener('change', (event) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      importSettings(file);
    });
    const fetchWallpapers = $('#fetchWallpapers');
    fetchWallpapers.addEventListener('click', async () => {
      fetchWallpapers.classList.add('spin');
      try {
        await tryFetch();
      } finally {
        fetchWallpapers.classList.remove('spin');
      }
    });
  };

  const bindText = (selector, key, refetch) => {
    const el = $(selector);
    el.addEventListener('input', () => {
      state[key] = el.value;
      saveSoon();
    });
    if (refetch) {
      el.addEventListener('change', () => {
        state[key] = el.value;
        resolveBackground({ silent: true });
      });
    }
  };

  const bindChange = (selector, key, after) => {
    const el = $(selector);
    el.addEventListener('change', () => {
      state[key] = el.value;
      saveSoon();
      if (after) after();
    });
  };

  const syncUI = () => {
    $$('.seg[data-src]').forEach((button) => {
      button.classList.toggle('active', button.dataset.src === state.source);
    });
    $$('.seg[data-theme-choice]').forEach((button) => {
      button.classList.toggle('active', button.dataset.themeChoice === state.theme);
    });
    $$('.seg[data-search-pos]').forEach((button) => {
      button.classList.toggle('active', button.dataset.searchPos === state.searchPos);
    });
    $$('.seg[data-clock-pos]').forEach((button) => {
      button.classList.toggle('active', button.dataset.clockPos === state.clockPos);
    });
    $$('.seg[data-hero-pos]').forEach((button) => {
      button.classList.toggle('active', button.dataset.heroPos === state.heroPos);
    });
    $$('.panel-treatment').forEach((panel) => {
      panel.classList.toggle('show', panel.id === `panel-${state.source}`);
    });
    $('#customWrap').classList.toggle('show', state.theme === 'custom');
    $('#searchPosWrap').hidden = false;
    $('#heroPosWrap').hidden = !['material2', 'custom'].includes(state.theme);
    $('#fetchRow').hidden = !['reddit', 'safebooru'].includes(state.source);
    $('#fetchWallpapers').hidden = !['reddit', 'safebooru'].includes(state.source);
    $('#redlibFields').hidden = !state.useRedlib;
    $('#customCss').value = state.customCss || '';
    $('#subreddit').value = state.subreddit;
    $('#query').value = state.query;
    $('#sort').value = state.sort;
    $('#time').value = state.time;
    $('#nsfw').checked = Boolean(state.nsfw);
    $('#redditClientId').value = state.redditClientId || '';
    $('#useRedlib').checked = Boolean(state.useRedlib);
    $('#redlibUrl').value = state.redlibUrl || '';
    $('#safebooruTags').value = state.safebooruTags || '';
    $('#bgUrl').value = state.bgUrl || '';
    $('#dim').value = state.dim;
    $('#blur').value = state.blur;
    $('#dimVal').textContent = `${state.dim}%`;
    $('#blurVal').textContent = `${state.blur}px`;
    $('#doodlesOn').checked = Boolean(state.doodles);
    $('#muteDoodleMusic').checked = Boolean(state.muteDoodleMusic);
    $('#doodleQuality').value = ['low', 'normal', 'full'].includes(state.doodleQuality) ? state.doodleQuality : 'full';
    $('#doodlePick').value = state.doodlePick || 'auto';
    if ($('#doodleDate')) $('#doodleDate').value = state.doodleDate || '';
    if (!useBrowserSearch) {
      $('#engineSetting').value = state.engine;
      $('#engine').value = state.engine;
    }
    $('#clock24').checked = Boolean(state.clock24);
    $('#hideTopbar').checked = Boolean(state.hideTopbar);
    $('#showBookmarks').checked = Boolean(state.showBookmarks);
    $('#addRecentBookmarks').checked = Boolean(state.addRecentBookmarks);
    $('#separateRecents').checked = Boolean(state.separateRecents);
    syncBookmarkAlignUI();
    $('#uploadInfo').textContent = state.uploadedName ? `using: ${state.uploadedName}` : 'no file yet';
    renderBookmarks();
    renderBookmarkSettings();
  };

  const openSettings = () => {
    $('#settings').classList.add('open');
    $('#settings').setAttribute('aria-hidden', 'false');
    showOverlay();
    showSettingsTab(settingsTab);
    updatePoolInfo();
    refreshRecentSites();
  };

  const closeSettings = () => {
    const wasOpen = $('#settings').classList.contains('open');
    $('#settings').classList.remove('open');
    $('#settings').setAttribute('aria-hidden', 'true');
    hideOverlay();
    if (wasOpen && state.hideTopbar && !state.shortcutsShown) {
      state.shortcutsShown = true;
      saveLight();
      openShortcutsModal();
    }
  };

  const showOverlay = () => {
    const overlay = $('#overlay');
    overlay.hidden = false;
    requestAnimationFrame(() => overlay.classList.add('show'));
  };

  const hideOverlay = () => {
    const overlay = $('#overlay');
    overlay.classList.remove('show');
    setTimeout(() => {
      if (!overlay.classList.contains('show')) overlay.hidden = true;
    }, 260);
  };

  const toast = (message) => {
    const el = $('#toast');
    clearTimeout(toastActionTimer);
    el.textContent = message;
    el.hidden = false;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => {
        el.hidden = true;
      }, 300);
    }, 3200);
  };

  const toastAction = (message, label, action, duration = 6000) => {
    const el = $('#toast');
    clearTimeout(toastTimer);
    clearTimeout(toastActionTimer);
    el.textContent = '';
    const text = document.createElement('span');
    text.textContent = message;
    const button = document.createElement('button');
    button.className = 'toast-action';
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', async () => {
      clearTimeout(toastTimer);
      clearTimeout(toastActionTimer);
      await action();
      el.classList.remove('show');
      setTimeout(() => {
        el.hidden = true;
      }, 300);
    });
    el.append(text, button);
    el.hidden = false;
    el.classList.add('show');
    toastActionTimer = setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => {
        el.hidden = true;
      }, 300);
    }, duration);
  };

  const setupShuffle = () => {
    const button = $('#shuffle');
    button.addEventListener('click', async () => {
      button.classList.add('spin');
      setTimeout(() => button.classList.remove('spin'), 600);
      if (!['reddit', 'safebooru'].includes(state.source)) {
        toast("sorri that's for wallpaper services :(");
        return;
      }
      await resolveBackground({ silent: false });
    });
  };

  const setupShortcuts = () => {
    document.addEventListener('keydown', (event) => {
      const el = document.activeElement;
      const tag = el && el.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (event.key === 'Escape') {
        closeShortcutsModal();
        closeSettings();
        if (typing && el) el.blur();
        return;
      }
      if (typing) return;
      const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
      if (event.key === '/') {
        event.preventDefault();
        $('#q').focus();
        return;
      }
      if (event.key === '?') {
        event.preventDefault();
        openShortcutsModal();
        return;
      }
      if (!plain) return;
      const busy = $('#settings').classList.contains('open')
        || !$('#bookmarkModal').hidden
        || !$('#shortcutsModal').hidden;
      if (event.key === ',') {
        event.preventDefault();
        if (!busy) openSettings();
        return;
      }
      if (busy) return;
      if (event.key === 'f' || event.key === 'F') {
        event.preventDefault();
        $('#fetchWallpapers')?.click();
        return;
      }
      if (event.key === 's' || event.key === 'S') {
        event.preventDefault();
        $('#shuffle')?.click();
      }
    });
  };

  const isHttpUrl = (value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
      return false;
    }
  };

  const isImageUrl = (value) => {
    try {
      const url = new URL(value);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
      return /\.(jpe?g|png|webp|avif|gif)$/i.test(url.pathname);
    } catch {
      return false;
    }
  };

  const USER_AGENT =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0 via EhNewTab (me@ehis.gay)';
  const UA_RULE_IDS = [4711, 4712, 4713, 4714];

  const installUserAgentRule = async (origin) => {
    const dnr = ext.declarativeNetRequest;
    if (!dnr || !dnr.updateDynamicRules) return false;
    let host = '';
    try {
      host = new URL(origin).host;
    } catch {
      host = '';
    }
    const condition = { urlFilter: `||${host}^`, resourceTypes: ['xmlhttprequest', 'other'] };
    const addRules = host
      ? [
          {
            id: UA_RULE_IDS[0],
            priority: 1,
            action: {
              type: 'modifyHeaders',
              requestHeaders: [{ header: 'user-agent', operation: 'set', value: USER_AGENT }],
            },
            condition,
          },
          ...['sec-ch-ua', 'sec-ch-ua-mobile', 'sec-ch-ua-platform'].map((header, index) => ({
            id: UA_RULE_IDS[index + 1],
            priority: 1,
            action: { type: 'modifyHeaders', requestHeaders: [{ header, operation: 'remove' }] },
            condition,
          })),
        ]
      : [];
    try {
      await dnr.updateDynamicRules({ removeRuleIds: UA_RULE_IDS, addRules });
      return true;
    } catch (error) {
      console.warn('[mew tab] could not set user-agent rule', error);
      return false;
    }
  };

  const fetchTextViaBackground = async (url, accept = 'application/json') => {
    try {
      const result = await ext.runtime.sendMessage({
        type: 'mew-fetch',
        url,
        headers: { Accept: accept },
      });
      if (result && result.ok && typeof result.text === 'string') return result.text;
      if (result && result.error) throw new Error(result.error);
      if (result && !result.ok) throw new Error(`http ${result.status}`);
    } catch (error) {
      console.warn('[mew tab] background fetch failed', error);
    }

    const response = await fetch(url, {
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      headers: { Accept: accept },
    });
    if (!response.ok) throw new Error(`http ${response.status}`);
    return response.text();
  };

  const renderAttr = (item) => {
    const attr = $('#attr');
    attr.hidden = false;
    attr.textContent = '';
    if (!item) return;
    const fragment = document.createDocumentFragment();
    const dot = document.createElement('span');
    dot.textContent = ' · ';

    if (item.site === 'safebooru') {
      fragment.append('art by ');
      const author = document.createElement('a');
      author.href = item.postUrl || 'https://safebooru.org/';
      author.textContent = item.author || 'unknown';
      author.target = '_blank';
      author.rel = 'noreferrer';
      const site = document.createElement('a');
      site.href = 'https://safebooru.org/';
      site.textContent = 'safebooru';
      site.target = '_blank';
      site.rel = 'noreferrer';
      fragment.append(author, dot, site);
    } else {
      fragment.append('photo by ');
      const author = document.createElement('a');
      author.href = item.author
        ? `https://www.reddit.com/user/${encodeURIComponent(item.author)}/`
        : 'https://www.reddit.com/';
      author.textContent = item.author ? `u/${item.author}` : 'unknown';
      author.target = '_blank';
      author.rel = 'noreferrer';
      const post = document.createElement('a');
      post.href = item.postUrl || item.permalink || 'https://www.reddit.com/';
      post.textContent = item.subreddit ? `r/${item.subreddit}` : 'reddit';
      post.target = '_blank';
      post.rel = 'noreferrer';
      fragment.append(author, dot, post);
    }

    if (item.redlibError) {
      const note = document.createElement('span');
      note.textContent = ` · redlib failed: ${item.redlibError}`;
      fragment.append(note);
    }

    attr.append(fragment);
  };

  const paintBackground = (src, item, fullSrc) => {
    const token = ++bgToken;
    const bg = $('#bg');
    const paint = (url) => {
      document.body.classList.remove('fallback');
      bg.style.backgroundImage = `url("${String(url).replace(/"/g, '%22')}")`;
      bg.classList.add('show');
      lastBgSource = url;
      updateDateTone(url, token);
      if (item) renderAttr(item);
      else $('#attr').hidden = true;
    };
    const paintDecoded = async (image, url) => {
      try {
        await image.decode();
      } catch {}
      if (token !== bgToken) return false;
      paint(url);
      return true;
    };
    const upgrade = () => {
      if (!fullSrc || fullSrc === src) return;
      const full = new Image();
      full.decoding = 'async';
      full.onload = () => {
        paintDecoded(full, fullSrc);
      };
      full.src = fullSrc;
    };
    const img = new Image();
    img.decoding = 'async';
    img.onload = async () => {
      if (await paintDecoded(img, src)) upgrade();
    };
    img.onerror = () => {
      if (token !== bgToken) return;
      if (fullSrc && fullSrc !== src) {
        const full = new Image();
        full.decoding = 'async';
        full.onload = () => {
          paintDecoded(full, fullSrc);
        };
        full.onerror = () => {
          if (token === bgToken) fallbackBackground('that one would not load :c');
        };
        full.src = fullSrc;
        return;
      }
      fallbackBackground('that one would not load :c');
    };
    img.src = src;
  };

  const fallbackBackground = (message) => {
    bgToken += 1;
    dateToneToken += 1;
    lastBgSource = '';
    resetDateTone();
    $('#bg').classList.remove('show');
    document.body.classList.add('fallback');
    const attr = $('#attr');
    attr.hidden = false;
    attr.textContent = message || '';
  };

  const poolSignature = () => {
    if (state.source === 'safebooru') {
      return `safebooru|${state.safebooruTags || ''}`;
    }
    if (state.source === 'reddit') {
      return [
        'reddit',
        state.subreddit,
        state.query,
        state.sort,
        state.time,
        state.nsfw ? 1 : 0,
        state.useRedlib ? 1 : 0,
        state.redlibUrl || '',
      ].join('|');
    }
    return state.source;
  };

  const getPool = async () => {
    try {
      const stored = await ext.storage.local.get('wallpaperPool');
      return stored.wallpaperPool || null;
    } catch {
      return null;
    }
  };

  const pickWallpaper = (items) => {
    if (!items.length) return null;
    let pond = items;
    if (items.length > 1 && state.lastBg) {
      const fresh = items.filter((item) => item.url !== state.lastBg);
      if (fresh.length) pond = fresh;
    }
    const pick = pond[Math.floor(Math.random() * pond.length)];
    state.lastBg = pick.url;
    ext.storage.local.set({ lastBg: pick.url }).catch(() => {});
    return pick;
  };

  const resolveBackground = async (options = {}) => {
    const { silent = false, forceFetch = false } = options;

    if (state.source === 'upload') {
      if (state.uploadedBg) paintBackground(state.uploadedBg, null);
      else fallbackBackground('no upload yet, add one in settings');
      return;
    }

    if (state.source === 'url') {
      if (isHttpUrl(state.bgUrl)) paintBackground(state.bgUrl, null);
      else fallbackBackground('add an image url in settings');
      return;
    }

    try {
      let pool = await getPool();
      const stale =
        !pool ||
        !Array.isArray(pool.items) ||
        pool.items.length === 0 ||
        pool.sig !== poolSignature() ||
        Date.now() - pool.fetchedAt > POOL_TTL;

      if (forceFetch || stale) {
        try {
          const fresh = await fetchPool();
          if (!fresh.items.length) throw new Error('no wallpapers found');
          pool = fresh;
          await ext.storage.local.set({ wallpaperPool: pool });
          updatePoolInfo();
        } catch (error) {
          if (!pool || !pool.items || !pool.items.length) throw error;
          if (!silent) toast(`could not refresh (${error.message}), showing the old stash`);
        }
      }

      const item = pickWallpaper(pool.items);
      if (!item) throw new Error('the pond is empty');
      if (pool.redlibError) item.redlibError = pool.redlibError;
      paintBackground(item.sampleUrl || item.url, item, item.sampleUrl ? item.url : '');
    } catch (error) {
      console.warn('[mew tab]', error);
      fallbackBackground(`could not fetch wallpapers${error && error.message ? ` (${error.message})` : ''}`);
      if (!silent) toast(`could not fetch wallpapers: ${error.message}`);
    }
  };

  const getDeviceId = async () => {
    try {
      const stored = await ext.storage.local.get('redditDeviceId');
      if (stored.redditDeviceId) return stored.redditDeviceId;
    } catch {}
    const id =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `mew-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    try {
      await ext.storage.local.set({ redditDeviceId: id });
    } catch {}
    return id;
  };

  const shortErrorBody = async (response) => {
    try {
      const text = await response.text();
      const cleaned = String(text)
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&[a-z#0-9]+;/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      return cleaned.slice(0, 140);
    } catch {
      return '';
    }
  };

  const httpError = async (response, label) => {
    const detail = await shortErrorBody(response);
    return new Error(`${label} http ${response.status}${detail ? `: ${detail}` : ''}`);
  };

  const getRedditToken = async (clientId) => {
    const cached = await ext.storage.local.get('redditToken');
    const token = cached.redditToken;
    if (token && token.clientId === clientId && token.expiresAt > Date.now() + TOKEN_MARGIN) {
      return token.token;
    }
    const deviceId = await getDeviceId();
    const response = await fetch('https://www.reddit.com/api/v1/access_token', {
      method: 'POST',
      credentials: 'omit',
      cache: 'no-store',
      headers: {
        Authorization: `Basic ${btoa(`${clientId}:`)}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: new URLSearchParams({
        grant_type: 'https://oauth.reddit.com/grants/installed_client',
        device_id: deviceId,
      }),
    });
    if (!response.ok) throw await httpError(response, 'reddit auth');
    const data = await response.json();
    if (!data.access_token) throw new Error('reddit auth failed');
    const expiresAt = Date.now() + Math.max(60, Number(data.expires_in) || 3600) * 1000 - TOKEN_MARGIN;
    await ext.storage.local.set({
      redditToken: { token: data.access_token, expiresAt, clientId },
    });
    return data.access_token;
  };

  const searchParams = (query) => {
    const params = new URLSearchParams();
    if (query) {
      params.set('q', query);
      params.set('restrict_sr', 'true');
      params.set('sort', state.sort || 'top');
      params.set('t', state.time || 'year');
      params.set('limit', '100');
      params.set('raw_json', '1');
      if (!state.nsfw) params.set('include_over_18', 'off');
    } else {
      params.set('t', state.time || 'year');
      params.set('limit', '100');
      params.set('raw_json', '1');
    }
    return params;
  };

  const fetchWithOAuth = async (sub, query, clientId) => {
    const token = await getRedditToken(clientId);
    const params = searchParams(query);
    const path = query
      ? `/r/${encodeURIComponent(sub)}/search`
      : `/r/${encodeURIComponent(sub)}/top`;
    const response = await fetch(`https://oauth.reddit.com${path}?${params.toString()}`, {
      credentials: 'omit',
      cache: 'no-store',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    });
    if (!response.ok) throw await httpError(response, 'reddit oauth');
    return response.json();
  };

  const fetchWithPublicJson = async (sub, query) => {
    const params = new URLSearchParams();
    let base;
    if (query) {
      params.set('q', query);
      params.set('sort', state.sort || 'top');
      params.set('t', state.time || 'year');
      params.set('show', 'all');
      params.set('restrict_sr', '1');
      params.set('include_over_18', state.nsfw ? 'on' : 'off');
      params.set('limit', '100');
      params.set('raw_json', '1');
      base = `https://www.reddit.com/r/${encodeURIComponent(sub)}/search.json?${params.toString()}`;
    } else {
      params.set('t', state.time || 'year');
      params.set('limit', '100');
      params.set('raw_json', '1');
      base = `https://www.reddit.com/r/${encodeURIComponent(sub)}/top.json?${params.toString()}`;
    }

    let lastError = null;
    for (const url of [base, base.replace('https://www.reddit.com', 'https://old.reddit.com')]) {
      try {
        const response = await fetch(url, {
          credentials: 'omit',
          cache: 'no-store',
          referrerPolicy: 'no-referrer',
          headers: { Accept: 'application/json' },
        });
        if (!response.ok) throw await httpError(response, `reddit ${new URL(url).host}`);
        return await response.json();
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError || new Error('reddit fetch failed');
  };

  const parseRedditChildren = (json, sub) => {
    const children = json && json.data && json.data.children;
    if (!Array.isArray(children)) throw new Error('unexpected reddit reply');

    const seen = new Set();
    const items = [];
    for (const child of children) {
      const data = child && child.data;
      if (!data || data.stickied) continue;
      if (data.over_18 && !state.nsfw) continue;
      let src = data.url_overridden_by_dest || data.url || '';
      if (!isImageUrl(src)) {
        const preview =
          data.preview &&
          data.preview.images &&
          data.preview.images[0] &&
          data.preview.images[0].source &&
          data.preview.images[0].source.url;
        if (preview) src = String(preview).replace(/&amp;/g, '&');
      }
      if (!isImageUrl(src) || seen.has(src)) continue;
      seen.add(src);
      items.push({
        id: String(data.id || ''),
        url: src,
        title: String(data.title || ''),
        author: String(data.author || ''),
        permalink: data.permalink ? `https://www.reddit.com${data.permalink}` : '',
        postUrl: data.permalink ? `https://www.reddit.com${data.permalink}` : '',
        subreddit: sub,
        site: 'reddit',
        created: Number(data.created_utc || 0),
      });
    }

    return { fetchedAt: Date.now(), sig: poolSignature(), service: 'reddit', items };
  };

  const fetchRedditPool = async () => {
    const sub =
      String(state.subreddit || 'Animewallpaper')
        .trim()
        .replace(/^\/?r\//i, '')
        .replace(/^\/+|\/+$/g, '') || 'Animewallpaper';
    const query = String(state.query || '').trim();
    const clientId = String(state.redditClientId || '').trim();

    let redlibError = '';
    if (state.useRedlib && normalizeRedlibUrl(state.redlibUrl)) {
      try {
        return await fetchRedlibPool(sub, query);
      } catch (error) {
        redlibError = error && error.message ? error.message : String(error);
        console.warn('[mew tab] redlib failed, falling back to reddit', error);
      }
    }

    try {
      let json = null;
      if (clientId) {
        try {
          json = await fetchWithOAuth(sub, query, clientId);
        } catch (error) {
          console.warn('[mew tab] oauth failed, falling back to public json', error);
        }
      }
      if (!json) json = await fetchWithPublicJson(sub, query);
      const pool = parseRedditChildren(json, sub);
      if (redlibError) pool.redlibError = redlibError;
      return pool;
    } catch (error) {
      if (redlibError) {
        throw new Error(`redlib failed (${redlibError}); reddit failed (${error.message})`);
      }
      throw error;
    }
  };

  const parseRedlibHtml = (html, base, sub) => {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const seen = new Set();
    const items = [];
    for (const post of doc.querySelectorAll('.post')) {
      const titleLink = post.querySelector('h2.post_title a[href*="/comments/"]');
      const mediaLink = post.querySelector('.post_media_content a.post_media_image');
      let src = mediaLink ? mediaLink.getAttribute('href') : '';
      if (!src) {
        const gallery = post.querySelector('.gallery figure a[href]');
        if (gallery) src = gallery.getAttribute('href');
      }
      if (!src) continue;
      let absolute;
      try {
        absolute = new URL(src, base).href;
      } catch {
        continue;
      }
      if (seen.has(absolute)) continue;
      const mediaBox = post.querySelector('.post_media_content svg[width]');
      const width = mediaBox ? Number.parseFloat(mediaBox.getAttribute('width')) : 0;
      const height = mediaBox ? Number.parseFloat(mediaBox.getAttribute('height')) : 0;
      if (width && height && width < 900 && height < 900) continue;
      seen.add(absolute);
      const authorEl = post.querySelector('.post_author');
      const permalink = titleLink ? titleLink.getAttribute('href') : '';
      let postUrl = '';
      try {
        postUrl = permalink ? new URL(permalink, base).href : '';
      } catch {
        postUrl = '';
      }
      items.push({
        id: String(post.id || ''),
        url: absolute,
        title: titleLink ? titleLink.textContent.trim() : '',
        author: authorEl ? authorEl.textContent.trim().replace(/^u\//, '') : '',
        permalink: postUrl,
        postUrl,
        subreddit: sub,
        site: 'redlib',
        created: 0,
      });
    }
    if (!items.length) throw new Error('redlib found no images');
    return { fetchedAt: Date.now(), sig: poolSignature(), service: 'redlib', items };
  };

  const fetchRedlibPool = async (sub, query) => {
    const base = normalizeRedlibUrl(state.redlibUrl);
    if (!base) throw new Error('redlib url missing');
    await installUserAgentRule(base);
    const params = new URLSearchParams();
    let path;
    if (query) {
      params.set('q', query);
      params.set('restrict_sr', 'on');
      params.set('sort', state.sort || 'top');
      params.set('t', state.time || 'year');
      path = `/r/${encodeURIComponent(sub)}/search`;
    } else {
      params.set('t', state.time || 'year');
      path = `/r/${encodeURIComponent(sub)}/top`;
    }
    const url = `${base}${path}?${params.toString()}`;
    let html;
    try {
      html = await fetchTextViaBackground(url, 'text/html');
    } catch (error) {
      throw new Error(`redlib ${error.message}`);
    }
    if (/anubis|making sure you.{0,10}re not a bot|are you a bot/i.test(html)) {
      throw new Error('redlib instance wants a bot check');
    }
    return parseRedlibHtml(html, base, sub);
  };

  const fetchSafebooruPool = async (forcePage = null) => {
    const tags = String(state.safebooruTags || '').trim();
    const pid = forcePage == null ? Math.floor(Math.random() * 8) : forcePage;
    const params = new URLSearchParams({
      page: 'dapi',
      s: 'post',
      q: 'index',
      json: '1',
      limit: '40',
      pid: String(pid),
    });
    if (tags) params.set('tags', tags);
    const url = `https://safebooru.org/index.php?${params.toString()}`;
    let text;
    try {
      text = await fetchTextViaBackground(url, 'application/json');
    } catch (error) {
      throw new Error(`safebooru ${error.message}`);
    }
    let json;
    try {
      json = JSON.parse(text);
    } catch (error) {
      const end = text.lastIndexOf('}');
      if (end > 0) {
        try {
          json = JSON.parse(`${text.slice(0, end + 1)}]`);
        } catch {}
      }
      if (!json) throw error;
    }
    if (!Array.isArray(json)) throw new Error('unexpected safebooru reply');

    const seen = new Set();
    const all = [];
    for (const post of json) {
      if (!post) continue;
      if (post.rating && !['safe', 'general'].includes(post.rating)) continue;
      const src = post.file_url || post.sample_url || '';
      if (!src || !isHttpUrl(src) || seen.has(src)) continue;
      seen.add(src);
      const sample = post.sample_url && post.sample_url !== src ? post.sample_url : '';
      all.push({
        id: String(post.id || ''),
        url: src,
        sampleUrl: sample,
        title: '',
        author: String(post.owner || ''),
        permalink: '',
        postUrl: `https://safebooru.org/index.php?page=post&s=view&id=${encodeURIComponent(post.id || '')}`,
        subreddit: '',
        site: 'safebooru',
        width: Number(post.width || 0),
        height: Number(post.height || 0),
        created: Number(post.change || 0),
      });
    }
    const wide = all.filter((item) => item.width > item.height);
    const items = wide.length ? wide : all;
    if (!items.length && pid !== 0) return fetchSafebooruPool(0);
    if (!items.length) throw new Error('no safebooru images found');
    return { fetchedAt: Date.now(), sig: poolSignature(), service: 'safebooru', items };
  };

  const fetchPool = async () => {
    if (state.source === 'safebooru') return fetchSafebooruPool();
    return fetchRedditPool();
  };

  const updatePoolInfo = async () => {
    const el = $('#poolInfo');
    if (!el) return;
    try {
      const pool = await getPool();
      if (!pool || !pool.items || !pool.items.length) {
        el.textContent = 'pond is empty, fetch some';
        return;
      }
      const minutes = Math.round((Date.now() - pool.fetchedAt) / 60000);
      const age =
        minutes < 1 ? 'just now' : minutes < 60 ? `${minutes}m ago` : `${Math.round(minutes / 60)}h ago`;
      const redlibNote = pool.redlibError ? ` · redlib failed: ${pool.redlibError}` : '';
      el.textContent = `${pool.items.length} ${pool.service || 'reddit'} wallpapers · ${age}${redlibNote}`;
    } catch {
      el.textContent = '';
    }
  };

  const tryFetch = async () => {
    const active = $('.seg[data-src].active');
    if (active && active.dataset.src) state.source = active.dataset.src;
    const el = $('#poolInfo');
    if (state.source === 'safebooru') {
      const allowed = await requestSafebooruAccess();
      if (!allowed) {
        if (el) el.textContent = 'safebooru access was not allowed';
        return;
      }
    }
    if (el) el.textContent = 'fetching…';
    try {
      const fresh = await fetchPool();
      if (!fresh.items.length) throw new Error('nothing found');
      await ext.storage.local.set({ wallpaperPool: fresh });
      const redlibNote = fresh.redlibError ? ` (redlib failed: ${fresh.redlibError})` : '';
      if (el) el.textContent = `${fresh.items.length} ${fresh.service || 'reddit'} wallpapers${redlibNote}`;
      await resolveBackground({ silent: true });
      toast(fresh.redlibError ? `redlib failed (${fresh.redlibError}), used reddit` : `found ${fresh.items.length} wallpapers`);
    } catch (error) {
      console.warn('[mew tab]', error);
      if (el) el.textContent = `failed: ${error.message}`;
      toast(`fetch failed: ${error.message}`);
    }
  };

  const shrinkImage = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('read failed'));
      reader.onload = () => {
        const image = new Image();
        image.onerror = () => reject(new Error('decode failed'));
        image.onload = () => {
          const maxSide = 2560;
          const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
          const width = Math.max(1, Math.round(image.width * scale));
          const height = Math.max(1, Math.round(image.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const context = canvas.getContext('2d');
          context.drawImage(image, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.9));
        };
        image.src = reader.result;
      };
      reader.readAsDataURL(file);
    });

  const handleUpload = async (file) => {
    if (!file.type.startsWith('image/')) {
      toast('that is not an image :c');
      return;
    }
    try {
      toast('squishing image…');
      const dataUrl = await shrinkImage(file);
      state.uploadedBg = dataUrl;
      state.uploadedName = file.name;
      state.source = 'upload';
      await ext.storage.local.set({ uploadedBg: dataUrl, uploadedName: file.name });
      await saveLight();
      syncUI();
      await resolveBackground({ silent: true });
      toast('uploaded');
    } catch (error) {
      console.warn('[mew tab]', error);
      toast('could not read that image :c');
    }
  };

  const removeUpload = async () => {
    state.uploadedBg = '';
    state.uploadedName = '';
    await ext.storage.local.set({ uploadedBg: '', uploadedName: '' });
    syncUI();
    if (state.source === 'upload') await resolveBackground({ silent: true });
    toast('removed the upload');
  };

  const exportSettings = () => {
    const data = { version: 1, exportedAt: new Date().toISOString() };
    for (const key of LIGHT_KEYS) data[key] = state[key];
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `eh-new-tab-settings-${new Date().toISOString().slice(0, 10)}.json`;
    link.style.display = 'none';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('settings exported');
  };

  const importSettings = async (file) => {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new Error('not a settings object');
      }
      for (const key of LIGHT_KEYS) {
        if (!Object.prototype.hasOwnProperty.call(data, key)) continue;
        const value = data[key];
        if (Array.isArray(state[key])) {
          if (Array.isArray(value)) state[key] = value;
        } else if (typeof value === typeof state[key]) {
          state[key] = value;
        }
      }
      if (Array.isArray(state.customEngines)) {
        state.customEngines = state.customEngines.filter((engine) =>
          engine &&
          typeof engine === 'object' &&
          typeof engine.name === 'string' &&
          typeof engine.short === 'string' &&
          typeof engine.url === 'string'
        );
      }
      applyTheme();
      syncUI();
      await saveLight();
      toast('settings imported');
      setTimeout(() => location.reload(), 650);
    } catch (error) {
      console.warn('[mew tab] import failed', error);
      toast('that json is not valid :c');
    }
  };

  const boot = async () => {
    state = await loadState();
    if (state.useRedlib && normalizeRedlibUrl(state.redlibUrl)) {
      installUserAgentRule(normalizeRedlibUrl(state.redlibUrl));
    }
    applyAppearance();
    applyTheme();
    window.addEventListener('resize', queueDateTone);
    if (document.fonts?.ready?.then) document.fonts.ready.then(queueDateTone).catch(() => {});
    const quality = ['low', 'normal', 'full'].includes(state.doodleQuality) ? state.doodleQuality : 'full';
    window.MEW_DOODLE_QUALITY = quality;
    window.MEW_DOODLE_MUSIC = !state.muteDoodleMusic;
    window.MEW_LOW_END = quality === 'low';
    window.MEW_MID_END = quality === 'normal';
    startSeasonalDoodles();
    if (!Array.isArray(state.bookmarks)) state.bookmarks = [];
    await loadFaviconCache();
    setupSearch();
    setupSettings();
    setupBookmarks();
    setupShortcuts();
    setupShuffle();
    await refreshRecentSites();
    renderClockTick();
    setInterval(renderClockTick, 1000);
    populateDoodlePick();
    populateDoodleDates();
    showSettingsTab(settingsTab);
    syncUI();
    updatePoolInfo();
    document.body.classList.add('fallback');
    await resolveBackground({ silent: true });
  };

  boot();
})();