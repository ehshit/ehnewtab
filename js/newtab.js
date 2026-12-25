(() => {
  'use strict';

  const ext = globalThis.browser ?? globalThis.chrome;
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => Array.from(document.querySelectorAll(selector));

  const activeAudio = new Set();
  const NativeAudio = globalThis.Audio;
  if (NativeAudio) {
    const TrackedAudio = function (...args) {
      const audio = new NativeAudio(...args);
      activeAudio.add(audio);
      audio.addEventListener('ended', () => activeAudio.delete(audio), { once: true });
      return audio;
    };
    TrackedAudio.prototype = NativeAudio.prototype;
    globalThis.Audio = TrackedAudio;
  }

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
    filterSuggestive: true,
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
    separateOrgBookmarks: false,
    bookmarks: [],
    hiddenRecentSites: [],
    clock24: true,
    clockSeconds: false,
    theme: 'eh',
    mode: 'dark',
    followSystemTheme: false,
    autoTimeTheme: false,
    searchPos: 'center',
    clockPos: 'non-center',
    heroPos: 'non-center',
    customCss: '',
    hideTopbar: false,
    shortcutsShown: false,
    quickGestures: true,
    showTouchDock: true,
    onboardingDone: false,
    onboardingDoodleSeen: '',
    onboardingManagedSeen: '',
  };

  const LIGHT_KEYS = [
    'source',
    'subreddit',
    'query',
    'sort',
    'time',
    'nsfw',
    'filterSuggestive',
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
    'separateOrgBookmarks',
    'bookmarks',
    'hiddenRecentSites',
    'clock24',
    'clockSeconds',
    'theme',
    'mode',
    'followSystemTheme',
    'autoTimeTheme',
    'searchPos',
    'clockPos',
    'heroPos',
    'customCss',
    'hideTopbar',
    'shortcutsShown',
    'quickGestures',
    'showTouchDock',
    'onboardingDone',
    'onboardingDoodleSeen',
    'onboardingManagedSeen',
  ];

  const SAFE_BLOCK_TAGS = [
    'blood', 'gore', 'guro', 'violence',
    'nudity', 'nude', 'naked', 'explicit', 'questionable',
    'sexual', 'sex', 'penis', 'vagina', 'cum', 'fetish',
    'suggestive', 'lingerie', 'underwear', 'panties', 'bra',
    'thong', 'bikini', 'swimsuit', 'cleavage', 'midriff',
    'crop_top', 'breasts', 'thighhighs', 'thighs', 'ass', 'butt',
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

  const MANAGED_STATE_KEYS = {
    FilterOutSuggestiveContent: 'filterSuggestive',
    IncludeNSFW: 'nsfw',
    WallpaperSource: 'source',
    SafebooruTags: 'safebooruTags',
    DoodlesEnabled: 'doodles',
    DoodleQuality: 'doodleQuality',
    ColorMode: 'mode',
    FollowSystemTheme: 'followSystemTheme',
    AutoTimeTheme: 'autoTimeTheme',
    Clock24: 'clock24',
    ClockSeconds: 'clockSeconds',
    HideTopbar: 'hideTopbar',
    SkipOnboarding: 'onboardingDone',
    BookmarksEnabled: 'showBookmarks',
  };
  const MANAGED_POLICY_KEYS = new Set([
    ...Object.keys(MANAGED_STATE_KEYS),
    'BookmarksList',
    'AllowEditingBookmarkList',
    'AllowImportExport',
    'CanDeleteSettings',
    'AllowCustomRedditAppId',
    'AllowCustomRedlibInstances',
    'OrgName',
  ]);

  let managedState = {};
  let managedOrgName = 'your organization';
  let managedImportMask = 0;
  let managedCanDelete = null;
  let managedAllowBookmarkEdit = true;
  let managedBookmarkIds = new Set();

  const hasManagedPolicy = (key) => Object.prototype.hasOwnProperty.call(managedState, key);
  const hasAnyManagedPolicy = () => Array.from(MANAGED_POLICY_KEYS).some((key) => key !== 'OrgName' && hasManagedPolicy(key));
  const redditAppIdLocked = () => hasManagedPolicy('AllowCustomRedditAppId') && managedState.AllowCustomRedditAppId === false;
  const redlibLocked = () => hasManagedPolicy('AllowCustomRedlibInstances') && managedState.AllowCustomRedlibInstances === false;
  const managedImportDisabled = () => managedImportMask === 1 || managedImportMask === 3;
  const managedExportDisabled = () => managedImportMask === 2 || managedImportMask === 3;
  const managedOrgLabel = () => managedOrgName || 'your organization';
  const managedTooltip = () => `Managed by ${managedOrgLabel()}`;
  const managedNotice = () => `Some configurations from here to there are managed by ${managedOrgLabel()}, so stuff you might find configurable cannot be changed, sorry!`;
  const MANAGED_POLICY_LABELS = {
    FilterOutSuggestiveContent: 'Filter out suggestive content',
    IncludeNSFW: 'Include NSFW',
    WallpaperSource: 'Wallpaper source',
    SafebooruTags: 'Safebooru tags',
    DoodlesEnabled: 'Doodles enabled',
    DoodleQuality: 'Doodle quality',
    ColorMode: 'Color mode',
    FollowSystemTheme: 'Follow system theme',
    AutoTimeTheme: 'Change from dark to light depending on the time',
    Clock24: 'use 24 hour format',
    ClockSeconds: 'show seconds',
    HideTopbar: 'Hide top bar',
    SkipOnboarding: 'Skip onboarding',
    BookmarksEnabled: 'Bookmarks enabled',
    BookmarksList: 'Bookmarks list',
    AllowEditingBookmarkList: 'Allow editing bookmarks',
    AllowImportExport: 'Allow import/export',
    CanDeleteSettings: 'Can delete settings',
    AllowCustomRedditAppId: 'Allow custom Reddit app ID',
    AllowCustomRedlibInstances: 'Allow custom Redlib instances',
    OrgName: 'Organization name',
  };

  const snapshotManagedValues = () => {
    const snapshot = {};
    for (const [policy, key] of Object.entries(MANAGED_STATE_KEYS)) {
      if (!hasManagedPolicy(policy)) continue;
      if (policy === 'SkipOnboarding' && managedState[policy] !== true) continue;
      snapshot[policy] = state[key];
    }
    if (hasManagedPolicy('BookmarksList')) snapshot.BookmarksList = JSON.stringify(state.bookmarks || []);
    if (redditAppIdLocked()) snapshot.AllowCustomRedditAppId = state.redditClientId;
    if (redlibLocked()) snapshot.AllowCustomRedlibInstances = JSON.stringify({
      useRedlib: state.useRedlib,
      redlibUrl: state.redlibUrl,
    });
    return snapshot;
  };

  const managedImportConflicts = (snapshot) => {
    const conflicts = [];
    for (const policy of Object.keys(snapshot)) {
      if (policy === 'BookmarksList') {
        if (snapshot[policy] !== JSON.stringify(state.bookmarks || [])) conflicts.push(MANAGED_POLICY_LABELS[policy] || policy);
        continue;
      }
      if (policy === 'AllowCustomRedditAppId') {
        if (snapshot[policy] !== state.redditClientId) conflicts.push(MANAGED_POLICY_LABELS[policy] || policy);
        continue;
      }
      if (policy === 'AllowCustomRedlibInstances') {
        const current = JSON.stringify({ useRedlib: state.useRedlib, redlibUrl: state.redlibUrl });
        if (snapshot[policy] !== current) conflicts.push(MANAGED_POLICY_LABELS[policy] || policy);
        continue;
      }
      if (policy === 'SkipOnboarding' && managedState[policy] !== true) continue;
      const key = MANAGED_STATE_KEYS[policy];
      if (key && snapshot[policy] !== state[key]) conflicts.push(MANAGED_POLICY_LABELS[policy] || policy);
    }
    return [...new Set(conflicts)];
  };

  const restoreManagedValues = (snapshot) => {
    for (const [policy, value] of Object.entries(snapshot)) {
      if (policy === 'BookmarksList') {
        try { state.bookmarks = JSON.parse(value); } catch { state.bookmarks = []; }
        continue;
      }
      if (policy === 'AllowCustomRedditAppId') {
        state.redditClientId = value;
        continue;
      }
      if (policy === 'AllowCustomRedlibInstances') {
        try {
          const valueObject = JSON.parse(value);
          state.useRedlib = Boolean(valueObject.useRedlib);
          state.redlibUrl = valueObject.redlibUrl || '';
        } catch {}
        continue;
      }
      const key = MANAGED_STATE_KEYS[policy];
      if (key) state[key] = value;
    }
  };

  const reapplyManagedSettings = () => {
    for (const [policy, key] of Object.entries(MANAGED_STATE_KEYS)) {
      if (!hasManagedPolicy(policy)) continue;
      const value = managedState[policy];
      if (policy === 'SkipOnboarding' && value !== true) continue;
      if (typeof value === typeof state[key]) state[key] = value;
    }
    if (hasManagedPolicy('BookmarksList')) {
      const managedList = Array.isArray(managedState.BookmarksList)
        ? managedState.BookmarksList.map((bookmark, index) => ({
            ...(bookmark && typeof bookmark === 'object' ? bookmark : {}),
            id: bookmark?.id || `managed-${index}`,
          }))
        : [];
      const normalized = normalizeImportedBookmarks(managedList) || [];
      managedBookmarkIds = new Set(normalized.map((bookmark) => bookmark.id));
      state.bookmarks = normalized;
    } else {
      managedBookmarkIds = new Set();
    }
    if (redditAppIdLocked()) state.redditClientId = '';
    if (redlibLocked()) {
      state.useRedlib = false;
      state.redlibUrl = '';
    }
  };

  const openManagedImportModal = (conflicts = []) => {
    const modal = $('#managedModal');
    const title = $('#managedModalTitle');
    const body = $('#managedModalBody');
    if (!modal || !title || !body) return;
    title.textContent = 'Heya!';
    body.textContent = '';
    const intro = document.createElement('span');
    intro.textContent = `Just as a little notice ${managedOrgLabel()} manages some of the settings so any that you imported cannot be changed:`;
    body.append(intro);
    const list = document.createElement('ul');
    for (const conflict of conflicts) {
      const item = document.createElement('li');
      item.textContent = conflict;
      list.append(item);
    }
    body.append(list);
    modal.hidden = false;
    void modal.offsetWidth;
    requestAnimationFrame(() => modal.classList.add('show'));
  };

  const markManaged = (element, policyName, extra = false, markParent = true) => {
    if (!element || (!hasManagedPolicy(policyName) && !extra)) return;
    element.dataset.managedPolicy = policyName;
    element.classList.add('managed-lock');
    element.setAttribute('aria-disabled', 'true');
    element.title = managedTooltip();
    const parent = markParent ? element.closest('label, .fetch-row, .engine-item') : null;
    if (parent && !hasManagedPolicy(parent.dataset.managedPolicy || '')) {
      parent.dataset.managedPolicy = policyName;
      parent.classList.add('managed-lock', 'is-managed-row');
      parent.title = managedTooltip();
    }
  };

  const getEngines = () => [
    ...BUILTIN_ENGINES,
    ...(Array.isArray(state.customEngines) ? state.customEngines : []),
  ];

  const loadState = async () => {
    let stored = {};
    try {
      stored = await ext.storage.local.get(null) || {};
    } catch {}
    let next = { ...DEFAULTS, ...stored };

    managedState = {};
    try {
      const managed = ext.storage.managed ? await ext.storage.managed.get(null) : null;
      if (managed && typeof managed === 'object') managedState = { ...managed };
    } catch {}
    managedOrgName = typeof managedState.OrgName === 'string' && managedState.OrgName.trim()
      ? managedState.OrgName.trim()
      : 'your organization';
    managedImportMask = Number.isInteger(managedState.AllowImportExport) ? managedState.AllowImportExport : 0;
    managedCanDelete = typeof managedState.CanDeleteSettings === 'boolean' ? managedState.CanDeleteSettings : null;
    managedAllowBookmarkEdit = managedState.AllowEditingBookmarkList !== false;
    managedBookmarkIds = new Set();

    for (const [policy, key] of Object.entries(MANAGED_STATE_KEYS)) {
      if (!hasManagedPolicy(policy)) continue;
      const value = managedState[policy];
      if (policy === 'SkipOnboarding' && value !== true) continue;
      if (typeof value === typeof next[key]) next[key] = value;
    }

    if (hasManagedPolicy('BookmarksList')) {
      const managedList = Array.isArray(managedState.BookmarksList)
        ? managedState.BookmarksList.map((bookmark, index) => ({
            ...(bookmark && typeof bookmark === 'object' ? bookmark : {}),
            id: bookmark?.id || `managed-${index}`,
          }))
        : [];
      const normalized = normalizeImportedBookmarks(managedList) || [];
      managedBookmarkIds = new Set(normalized.map((bookmark) => bookmark.id));
      const localOnly = (Array.isArray(next.bookmarks) ? next.bookmarks : [])
        .filter((bookmark) => !String(bookmark?.id || '').startsWith('managed-'))
        .filter((bookmark) => !normalized.some((item) => item.url === bookmark.url));
      next.bookmarks = [...normalized, ...localOnly];
    } else {
      const kept = (Array.isArray(next.bookmarks) ? next.bookmarks : [])
        .filter((bookmark) => !String(bookmark?.id || '').startsWith('managed-'));
      if (kept.length !== (next.bookmarks || []).length) next.bookmarks = kept;
    }

    if (redditAppIdLocked()) next.redditClientId = '';
    if (redlibLocked()) {
      next.useRedlib = false;
      next.redlibUrl = '';
    }

    return next;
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

  const blendRgb = (rgb, toward, amount) => rgb.map((value, index) => value + (toward[index] - value) * amount);

  const contrastRatio = (a, b) => {
    const first = relativeLuminance(...a);
    const second = relativeLuminance(...b);
    return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
  };

  const readableTextLightness = (hue, background, preferLight) => {
    const lightSteps = [84, 88, 92, 94];
    const darkSteps = [34, 28, 22, 16, 10, 5];
    const orders = preferLight ? [lightSteps, darkSteps] : [darkSteps, lightSteps];
    for (const steps of orders) {
      const readable = steps.find((lightness) =>
        contrastRatio(hslToRgb(hue, 74, lightness), background) >= 4.5);
      if (readable !== undefined) return readable;
    }
    return preferLight ? 94 : 5;
  };

  const setDateVars = (hue, lightText, background) => {
    const root = document.documentElement;
    const lightMode = root.dataset.mode === 'light';
    const preferLight = background ? relativeLuminance(...background) < 0.18 : (lightMode ? false : lightText);
    const textLightness = background
      ? readableTextLightness(hue, background, preferLight)
      : (lightMode ? 30 : (lightText ? 86 : 34));
    const accentLightness = preferLight ? 73 : 48;
    const chip = hslToRgb(hue, 72, preferLight ? 72 : 58).map(Math.round);
    root.style.setProperty('--date-color', `hsl(${hue} 74% ${textLightness}%)`);
    root.style.setProperty('--date-accent', `hsl(${hue} 82% ${accentLightness}%)`);
    root.style.setProperty('--date-chip-rgb', chip.join(', '));
    root.dataset.dateTone = preferLight ? 'light' : 'dark';
  };

  const applyDateTone = (rgb) => {
    const sampled = rgb.map((value) => clampNumber(value, 0, 255));
    const [hue, saturation] = rgbToHsl(...sampled);
    const cute = nearestCuteHue(hue, saturation);
    const lightMode = document.documentElement.dataset.mode === 'light';
    const dim = clampNumber(state.dim, 0, 80) / 100;
    const shade = 1 - dim * 0.55;
    const avg = shade > 0 ? sampled.map((value) => value / shade) : sampled;
    const scrim = lightMode ? [247, 243, 239] : [15, 15, 15];
    const background = blendRgb(avg, scrim, dim);
    setDateVars(cute, false, background);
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
    window.dispatchEvent(new CustomEvent('mew-layout-change'));
  };

  const resolveMode = () => {
    if (state.followSystemTheme && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    if (state.autoTimeTheme) {
      const hour = new Date().getHours();
      return hour >= 7 && hour < 19 ? 'light' : 'dark';
    }
    return ['dark', 'light'].includes(state.mode) ? state.mode : 'dark';
  };

  const applyTheme = () => {
    const theme = ['eh', 'material2', 'custom'].includes(state.theme) ? state.theme : 'eh';
    const mode = ['dark', 'light'].includes(state.mode) ? state.mode : 'dark';
    state.theme = theme;
    state.mode = mode;
    const activeMode = resolveMode();
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.mode = activeMode;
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
      button.classList.toggle('active', button.dataset.themeChoice === state.theme);
    });
    $$('.seg[data-mode-choice]').forEach((button) => {
      button.classList.toggle('active', button.dataset.modeChoice === state.mode);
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
    window.dispatchEvent(new CustomEvent('mew-layout-change'));
    queueDateTone();
  };

  const layoutAnimations = new WeakMap();

  const animateLayoutChange = (mutator) => {
    const targets = [
      $('#searchForm'), $('.clock-block'), $('.shell'),
      $('#ny-strip'), $('#thanksgiving-doodle'), $('#yuri-doodle'),
      $('#pride-ribbon'), $('#rosesarered-strip'),
    ].filter(Boolean);
    const before = new Map(targets.map((el) => [el, el.getBoundingClientRect()]));
    mutator();
    requestAnimationFrame(() => {
      const moved = [];
      targets.forEach((el) => {
        const first = before.get(el);
        const last = el.getBoundingClientRect();
        const dx = first.left - last.left;
        const dy = first.top - last.top;
        if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
        moved.push({ el, dx, dy });
      });
      const roots = moved.filter(({ el }) => !moved.some(({ el: other }) => other !== el && other.contains(el)));
      roots.forEach(({ el, dx, dy }) => {
        layoutAnimations.get(el)?.cancel();
        const animation = el.animate(
          [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
          { duration: 360, easing: 'cubic-bezier(0.2, 0.85, 0.2, 1)' },
        );
        layoutAnimations.set(el, animation);
      });
    });
  };

  const renderClockTick = () => {
    const now = new Date();
    document.documentElement.dataset.clockSeconds = state.clockSeconds ? 'on' : 'off';
    const clock = $('#clock');
    const parts = new Intl.DateTimeFormat(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      ...(state.clockSeconds ? { second: '2-digit' } : {}),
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
      if (managedState.AllowEditingBookmarkList === false) {
        markManaged(edit, 'AllowEditingBookmarkList');
        markManaged(del, 'AllowEditingBookmarkList');
      }
      actions.append(edit, del);
      row.append(meta, actions);
      list.append(row);
    }
  };

  const renderBookmarks = () => {
    const section = $('#bookmarks');
    const list = $('#bookmarkList');
    const orgList = $('#orgList');
    const orgSites = $('#orgSites');
    if (!section || !list) return;
    section.hidden = !state.showBookmarks;
    section.dataset.align = state.bookmarkAlign === 'left' ? 'left' : 'center';
    section.classList.toggle('separate-recents', Boolean(state.addRecentBookmarks && state.separateRecents));
    if (!state.showBookmarks) return;
    list.textContent = '';
    if (orgList) orgList.textContent = '';
    const splitOrg = Boolean(state.separateOrgBookmarks && managedBookmarkIds.size && orgList);
    if (orgSites) orgSites.hidden = !splitOrg;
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
      if (managedState.AllowEditingBookmarkList === false) {
        markManaged(edit, 'AllowEditingBookmarkList');
        markManaged(remove, 'AllowEditingBookmarkList');
      }
      item.append(iconWrap, label, remove, edit);
      (splitOrg && managedBookmarkIds.has(bookmark.id) ? orgList : list).append(item);
    }
  };

  const saveBookmarks = async () => {
    await saveLight();
    renderBookmarks();
    renderBookmarkSettings();
  };

  const blockBookmarkEdit = () => {
    if (managedState.AllowEditingBookmarkList !== false) return false;
    openManagedModal('AllowEditingBookmarkList');
    return true;
  };

  const addBookmark = async (bookmark, options = {}) => {
    if (blockBookmarkEdit()) return false;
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
    if (blockBookmarkEdit()) return;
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
    if (blockBookmarkEdit()) return;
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
    void modal.offsetWidth;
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
    renderShortcuts();
    modal.hidden = false;
    void modal.offsetWidth;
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
    if (blockBookmarkEdit()) return;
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

    $('#separateOrgBookmarks').addEventListener('change', async (event) => {
      state.separateOrgBookmarks = event.target.checked;
      await saveLight();
      renderBookmarks();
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
    settingsTab = ['look', 'engine', 'doodles', 'about'].includes(tab) ? tab : 'look';
    $$('.settings-tab').forEach((button) => {
      const active = button.dataset.settingsTab === settingsTab;
      button.classList.toggle('active', active);
      button.setAttribute('aria-selected', String(active));
    });
    $$('.settings-pane').forEach((pane) => {
      pane.classList.toggle('show', pane.id === `tab-${settingsTab}`);
    });
  };

  const applyAboutInfo = () => {
    const info = globalThis.MEW_ABOUT || {};
    const manifest = ext?.runtime?.getManifest?.() || {};
    const version = info.version || manifest.version || '';
    const commit = info.commit || '';
    const commitMessage = info.commitMessage || '';
    const commitUrl = info.commitUrl || 'https://github.com/ehshit/ehnewtab/commits/main';
    $('#aboutVersion')?.replaceChildren(document.createTextNode(version));
    const commitLink = $('#aboutCommit');
    if (commitLink) {
      commitLink.href = commitUrl;
      commitLink.textContent = commit ? `(${commit.slice(0, 7)})` : '(commit)';
    }
    const messageLink = $('#aboutCommitMessage');
    if (messageLink) {
      messageLink.href = commitUrl;
      messageLink.textContent = commitMessage;
      messageLink.hidden = !commitMessage;
    }
  };

  const openCreditsModal = () => {
    const modal = $('#creditsModal');
    if (!modal) return;
    modal.hidden = false;
    void modal.offsetWidth;
    requestAnimationFrame(() => modal.classList.add('show'));
  };

  const closeCreditsModal = () => {
    const modal = $('#creditsModal');
    if (!modal || modal.hidden) return;
    modal.classList.remove('show');
    setTimeout(() => {
      modal.hidden = true;
    }, 180);
  };

  const openDeltaruneCreditsModal = () => {
    const modal = $('#deltaruneCreditsModal');
    if (!modal) return;
    modal.hidden = false;
    void modal.offsetWidth;
    requestAnimationFrame(() => modal.classList.add('show'));
  };

  const closeDeltaruneCreditsModal = () => {
    const modal = $('#deltaruneCreditsModal');
    if (!modal || modal.hidden) return;
    modal.classList.remove('show');
    setTimeout(() => {
      modal.hidden = true;
    }, 180);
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

  const requestHostAccess = async (origin) => {
    if (!ext?.permissions) return true;
    try {
      if (ext.permissions.request) {
        const granted = await ext.permissions.request({ origins: [origin] });
        if (granted) return true;
      }
    } catch {}
    try {
      if (ext.permissions.contains) return Boolean(await ext.permissions.contains({ origins: [origin] }));
    } catch {}
    return false;
  };

  const requestRedlibAccess = async () => {
    const base = normalizeRedlibUrl(state.redlibUrl);
    if (!base) {
      toast('add a redlib instance url first');
      return false;
    }
    return requestHostAccess(`${base}/*`);
  };

  const requestSafebooruAccess = () => requestHostAccess('https://safebooru.org/*');

  const setupSettings = () => {
    $('#openSettings').addEventListener('click', openSettings);
    $('#closeSettings').addEventListener('click', closeSettings);
    $('#overlay').addEventListener('click', () => {
      closeSettings();
    });

    $$('.seg[data-src]').forEach((button) => {
      button.addEventListener('click', async () => {
        const nextSource = button.dataset.src;
        if (nextSource === 'safebooru' && nextSource !== state.source) {
          const allowed = await requestSafebooruAccess();
          if (!allowed) {
            toast('safebooru access was not allowed');
            return;
          }
        }
        state.source = nextSource;
        syncUI();
        saveLight();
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

    $$('.seg[data-mode-choice]').forEach((button) => {
      button.addEventListener('click', () => {
        state.followSystemTheme = false;
        state.autoTimeTheme = false;
        state.mode = button.dataset.modeChoice;
        applyTheme();
        syncUI();
        saveLight();
      });
    });

    $('#followSystemTheme').addEventListener('change', (event) => {
      state.followSystemTheme = event.target.checked;
      if (state.followSystemTheme) state.autoTimeTheme = false;
      applyTheme();
      syncUI();
      saveLight();
    });

    $('#autoTimeTheme').addEventListener('change', (event) => {
      state.autoTimeTheme = event.target.checked;
      if (state.autoTimeTheme) state.followSystemTheme = false;
      applyTheme();
      syncUI();
      saveLight();
    });

    $$('.seg[data-search-pos]').forEach((button) => {
      button.addEventListener('click', () => {
        animateLayoutChange(() => {
          state.searchPos = button.dataset.searchPos === 'non-center' ? 'non-center' : 'center';
          applyTheme();
        });
        saveLight();
      });
    });

    $$('.seg[data-clock-pos]').forEach((button) => {
      button.addEventListener('click', () => {
        animateLayoutChange(() => {
          state.clockPos = button.dataset.clockPos === 'center' ? 'center' : 'non-center';
          applyTheme();
        });
        saveLight();
      });
    });

    $$('.seg[data-hero-pos]').forEach((button) => {
      button.addEventListener('click', () => {
        animateLayoutChange(() => {
          state.heroPos = button.dataset.heroPos === 'center' ? 'center' : 'non-center';
          applyTheme();
        });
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

    $('#filterSuggestive').addEventListener('change', (event) => {
      state.filterSuggestive = event.target.checked;
      saveSoon();
      resolveBackground({ silent: true });
    });


    $('#useRedlib').addEventListener('change', async (event) => {
      const wantsRedlib = event.target.checked;
      if (redlibLocked()) {
        state.useRedlib = false;
        syncUI();
        openManagedModal('AllowCustomRedlibInstances');
        return;
      }
      if (wantsRedlib && normalizeRedlibUrl(state.redlibUrl)) {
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
      if (wantsRedlib && !normalizeRedlibUrl(state.redlibUrl)) {
        toast('add a redlib instance url first');
      }
      if (!wantsRedlib) installUserAgentRule('');
      resolveBackground({ silent: true });
    });

    $('#redlibUrl').addEventListener('change', async (event) => {
      if (redlibLocked()) {
        syncUI();
        openManagedModal('AllowCustomRedlibInstances');
        return;
      }
      state.redlibUrl = event.target.value.trim();
      saveLight();
      if (!state.useRedlib) return;
      const base = normalizeRedlibUrl(state.redlibUrl);
      if (!base) {
        installUserAgentRule('');
        resolveBackground({ silent: true });
        return;
      }
      const allowed = await requestRedlibAccess();
      if (!allowed) {
        state.useRedlib = false;
        syncUI();
        saveLight();
        toast('redlib instance access was not allowed');
        return;
      }
      installUserAgentRule(base);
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
      state.onboardingDoodleSeen = '';
      state.doodleDate = window.MEW_SEASONAL?.SEASONAL[state.doodlePick]?.dates?.[0]?.value || '';
      saveLight().then(() => location.reload());
    });

    const doodleDate = $('#doodleDate');
    if (doodleDate) {
      doodleDate.addEventListener('change', (event) => {
        state.doodleDate = event.target.value;
        state.doodles = true;
        state.onboardingDoodleSeen = '';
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

    $('#clockSeconds').addEventListener('change', (event) => {
      state.clockSeconds = event.target.checked;
      saveSoon();
      renderClockTick();
    });

    $('#hideTopbar').addEventListener('change', (event) => {
      state.hideTopbar = event.target.checked;
      document.documentElement.classList.toggle('hide-topbar', state.hideTopbar);
      syncDeviceSettings();
      saveLight();
    });

    $('#quickGestures').addEventListener('change', (event) => {
      state.quickGestures = event.target.checked;
      syncDeviceSettings();
      saveLight();
    });

    $('#showTouchDock').addEventListener('change', (event) => {
      state.showTouchDock = event.target.checked;
      syncDeviceSettings();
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
    $('#deleteSettings').addEventListener('click', openResetModal);
    $('#resetCancel').addEventListener('click', closeResetModal);
    $('#resetConfirm').addEventListener('click', performReset);
    $('[data-close-reset-modal]')?.addEventListener('click', closeResetModal);
    $('#closeManagedModal')?.addEventListener('click', closeManagedModal);
    $('#managedModalOk')?.addEventListener('click', closeManagedModal);
    $('[data-close-managed-modal]')?.addEventListener('click', closeManagedModal);
    $('#openAbout')?.addEventListener('click', () => showSettingsTab('about'));
    $('#creditsButton')?.addEventListener('click', openCreditsModal);
    $('#creditsOk')?.addEventListener('click', closeCreditsModal);
    $('#closeCreditsModal')?.addEventListener('click', closeCreditsModal);
    $('[data-close-credits-modal]')?.addEventListener('click', closeCreditsModal);
    $('#openDeltaruneCredits')?.addEventListener('click', openDeltaruneCreditsModal);
    $('#deltaruneCreditsOk')?.addEventListener('click', closeDeltaruneCreditsModal);
    $('#closeDeltaruneCredits')?.addEventListener('click', closeDeltaruneCreditsModal);
    $('[data-close-deltarune-credits-modal]')?.addEventListener('click', closeDeltaruneCreditsModal);

    $('#onboardingSkip')?.addEventListener('click', finishOnboarding);
    $('#onboardingBack')?.addEventListener('click', () => {
      if (onboardingIndex <= 0) return;
      onboardingIndex -= 1;
      renderOnboardingStep();
    });
    $('#onboardingNext')?.addEventListener('click', () => {
      const step = onboardingSteps[onboardingIndex];
      if (!step || step.extra === 'migrate') return;
      if (step.extra === 'import') {
        removeOnboardingImportPreview();
        pendingImportPlan = null;
        pendingImportFile = null;
        const finalIndex = onboardingSteps.findIndex((entry) => entry.key === 'final');
        onboardingIndex = finalIndex < 0 ? onboardingSteps.length - 1 : finalIndex;
        renderOnboardingStep();
        return;
      }
      if (onboardingIndex === onboardingSteps.length - 1) {
        const importFile = pendingImportFile;
        pendingImportFile = null;
        finishOnboarding(!importFile);
        if (importFile) void importSettings(importFile, { fromOnboarding: true });
        return;
      }
      onboardingIndex += 1;
      renderOnboardingStep();
    });
    $('#importSettings').addEventListener('click', () => $('#importSettingsFile').click());
    $('#importSettingsFile').addEventListener('change', async (event) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      if (!$('#onboardingModal')?.hidden && onboardingSteps[onboardingIndex]?.extra === 'import') {
        try {
          await prepareImportPreview(file);
        } catch (error) {
          console.warn('[mew tab] import preview failed', error);
          toast('that json is not valid :c');
        }
        return;
      }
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
      if (key === 'redditClientId' && redditAppIdLocked()) {
        openManagedModal('AllowCustomRedditAppId');
        syncUI();
        return;
      }
      state[key] = el.value;
      saveSoon();
    });
    if (refetch) {
      el.addEventListener('change', () => {
        if (key === 'redditClientId' && redditAppIdLocked()) {
          openManagedModal('AllowCustomRedditAppId');
          syncUI();
          return;
        }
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

  const phoneQuery = window.matchMedia?.('(hover: none) and (pointer: coarse)');
  const coarseQuery = window.matchMedia?.('(pointer: coarse)');
  const anyCoarseQuery = window.matchMedia?.('(any-pointer: coarse)');
  const noHoverQuery = window.matchMedia?.('(hover: none)');
  const isPhoneLike = () => Boolean(
    phoneQuery?.matches ||
    ((coarseQuery?.matches || anyCoarseQuery?.matches) && (noHoverQuery?.matches || window.innerWidth <= 900)) ||
    (navigator.maxTouchPoints > 0 && window.innerWidth <= 900)
  );

  const isGestureTarget = (target) => {
    if (!(target instanceof Element)) return true;
    return !target.closest('a, button, input, select, textarea, label, .topbar, .search, .bookmarks, .settings, .modal, .toast, .touch-dock, .attr');
  };

  const syncTouchDock = () => {
    const fetch = $('#touchFetch');
    if (fetch) fetch.hidden = Boolean($('#fetchWallpapers')?.hidden);
  };

  const toggleTouchDock = (force) => {
    const dock = $('#touchDock');
    const actions = $('#touchActions');
    const trigger = $('#touchMenu');
    if (!dock || !actions || !trigger) return;
    const open = typeof force === 'boolean' ? force : !dock.classList.contains('open');
    dock.classList.toggle('open', open);
    actions.setAttribute('aria-hidden', String(!open));
    trigger.setAttribute('aria-expanded', String(open));
    trigger.textContent = open ? '[ close ]' : '[ menu ]';
  };

  const closeTouchDock = () => toggleTouchDock(false);

  const syncDeviceSettings = () => {
    const phone = isPhoneLike();
    const quickWrap = $('#quickGesturesWrap');
    const gestureHint = $('#gestureHint');
    const dockWrap = $('#touchDockWrap');
    const dockHint = $('#touchDockHint');
    const topbarHint = $('#topbarHint');
    if (topbarHint) {
      topbarHint.innerHTML = phone
        ? 'hiding it? swipe right on empty space to see the gesture shortcuts in case you forget!'
        : 'hiding it? press <code>?</code> anytime to see the shortcut keys in case you forget!';
    }
    if (quickWrap) quickWrap.hidden = !phone;
    const quickInput = $('#quickGestures');
    if (quickInput) quickInput.disabled = !phone;
    if (gestureHint) {
      gestureHint.hidden = !phone;
      gestureHint.textContent = 'swipe right on empty space to open the menu';
    }
    if (dockWrap) dockWrap.hidden = !phone;
    const dockInput = $('#showTouchDock');
    if (dockInput) dockInput.disabled = !phone;
    if (dockHint) {
      dockHint.hidden = !phone;
      dockHint.textContent = 'add a [ menu ] bar to access your stuff again';
    }
    document.documentElement.dataset.phone = phone ? 'on' : 'off';
    document.documentElement.dataset.touchDock = state.showTouchDock ? 'on' : 'off';
    document.documentElement.dataset.gestures = state.quickGestures ? 'on' : 'off';
    $('#quickGestures').checked = Boolean(state.quickGestures);
    $('#showTouchDock').checked = Boolean(state.showTouchDock);
    syncTouchDock();
    renderShortcuts();
    if (!phone || !state.showTouchDock || !state.hideTopbar) closeTouchDock();
  };

  const triggerTouchDock = () => {
    if (!isPhoneLike() || !state.quickGestures) return;
    toggleTouchDock(true);
  };

  const setupTouchDock = () => {
    $('#touchMenu')?.addEventListener('click', () => toggleTouchDock());
    $('#touchSearch')?.addEventListener('click', () => {
      closeTouchDock();
      $('#q')?.focus();
    });
    $('#touchFetch')?.addEventListener('click', () => {
      closeTouchDock();
      $('#fetchWallpapers')?.click();
    });
    $('#touchShuffle')?.addEventListener('click', () => {
      closeTouchDock();
      $('#shuffle')?.click();
    });
    $('#touchShortcuts')?.addEventListener('click', () => {
      closeTouchDock();
      openShortcutsModal();
    });
    $('#touchSettings')?.addEventListener('click', () => {
      closeTouchDock();
      openSettings();
    });
    syncDeviceSettings();
  };

  const setupGestures = () => {
    let drag = null;
    const DRAG_X = 55;
    const DRAG_Y = 36;

    document.addEventListener('pointerdown', (event) => {
      if (!isPhoneLike() || !state.quickGestures) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (!isGestureTarget(event.target)) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }, { passive: true });

    document.addEventListener('pointermove', (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (dx > 8 && Math.abs(dy) <= DRAG_Y) event.preventDefault();
    }, { passive: false });

    document.addEventListener('pointerup', (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      drag = null;
      if (dx >= DRAG_X && Math.abs(dy) <= DRAG_Y) triggerTouchDock();
    }, { passive: true });

    document.addEventListener('pointercancel', (event) => {
      if (drag && event.pointerId === drag.id) drag = null;
    }, { passive: true });
  };

  const renderShortcuts = () => {
    const list = $('#shortcutList');
    const hint = $('#shortcutHint');
    const title = $('#shortcutTitle');
    const modalCard = $('#shortcutsModal .modal-card');
    if (!list) return;
    list.textContent = '';
    const setTitle = (value) => {
      if (title) title.textContent = value;
      modalCard?.setAttribute('aria-label', value);
    };
    const addRow = (key, label, demoClass) => {
      const row = document.createElement('li');
      const badge = document.createElement(demoClass ? 'span' : 'kbd');
      if (demoClass) {
        badge.className = `gesture-demo ${demoClass}`;
        const dot = document.createElement('span');
        dot.className = 'gesture-dot';
        badge.append(dot);
      } else {
        badge.textContent = key;
      }
      const text = document.createElement('span');
      text.textContent = label;
      row.append(badge, text);
      list.append(row);
    };
    if (!isPhoneLike() || (!state.quickGestures && !state.showTouchDock)) {
      setTitle('keyboard shortcuts');
      addRow('f', 'fetch wallpapers');
      addRow('s', 'shuffle wallpaper');
      addRow(',', 'open settings');
      addRow('/', 'focus search');
      addRow('?', 'show these shortcuts');
      if (hint) hint.textContent = 'since you just hid the top bar, here are the keys to get back';
      return;
    }
    setTitle('gesture shortcuts');
    if (state.quickGestures) {
      addRow('', 'swipe right on empty space', 'mouse-drag');
    }
    if (state.showTouchDock) addRow('[ menu ]', 'Menu Bar');
    addRow('[ gestures ]', 'show these gesture shortcuts');
    if (hint) {
      hint.textContent = 'here are the little gestures in case you forget on how to access things';
    }
  };

  const syncDoodleDock = () => {
    const margin = 48;
    const excluded = new Set(['bg', 'overlay', 'settings', 'toast', 'shortcutsModal', 'bookmarkModal', 'xmas-lights', 'ny-strip']);
    const occupied = Array.from(document.body.children).some((el) => {
      if (!(el instanceof HTMLElement) || excluded.has(el.id)) return false;
      if (el.id === 'touchDock' || el.classList.contains('scrim')) return false;
      const style = getComputedStyle(el);
      if (!['fixed', 'absolute'].includes(style.position)) return false;
      if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) return false;
      const rect = el.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) return false;
      if (rect.width > window.innerWidth * 0.9 && rect.height > window.innerHeight * 0.9) return false;
      return rect.right > window.innerWidth - margin && rect.bottom > window.innerHeight - margin;
    });
    document.documentElement.classList.toggle('doodle-right', occupied);
  };

  const setupBookmarkHold = () => {
    let hold = null;
    let suppressClick = false;
    const HOLD_MS = 450;
    const HIDE_MS = 9000;

    document.addEventListener('click', (event) => {
      if (!suppressClick) return;
      suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    }, true);

    const reveal = (item) => {
      clearTimeout(item._controlsHideTimer);
      document.querySelectorAll('.bookmark-item.controls-open, .recent-item.controls-open').forEach((open) => {
        if (open !== item) open.classList.remove('controls-open');
      });
      item.classList.add('controls-open');
      item._controlsHideTimer = setTimeout(() => item.classList.remove('controls-open'), HIDE_MS);
    };

    document.addEventListener('pointerdown', (event) => {
      if (!isPhoneLike() || event.pointerType !== 'touch') return;
      const target = event.target instanceof Element ? event.target : null;
      if (!target || target.closest('button')) return;
      const item = target.closest('.bookmark-item, .recent-item');
      if (!item) return;
      const current = { item, id: event.pointerId, x: event.clientX, y: event.clientY, revealed: false, timer: 0 };
      current.timer = setTimeout(() => {
        if (hold !== current) return;
        current.revealed = true;
        reveal(current.item);
      }, HOLD_MS);
      hold = current;
    }, { passive: true });

    document.addEventListener('pointermove', (event) => {
      if (!hold || event.pointerId !== hold.id) return;
      if (Math.abs(event.clientX - hold.x) > 12 || Math.abs(event.clientY - hold.y) > 12) {
        clearTimeout(hold.timer);
        hold = null;
      }
    }, { passive: true });

    document.addEventListener('pointerup', (event) => {
      if (!hold || event.pointerId !== hold.id) return;
      clearTimeout(hold.timer);
      if (hold.revealed) {
        event.preventDefault();
        suppressClick = true;
        setTimeout(() => { suppressClick = false; }, 350);
      }
      hold = null;
    }, { passive: false });

    document.addEventListener('pointercancel', (event) => {
      if (!hold || event.pointerId !== hold.id) return;
      clearTimeout(hold.timer);
      hold = null;
    }, { passive: true });

    window.addEventListener('resize', syncDoodleDock);
    new MutationObserver(syncDoodleDock).observe(document.body, { childList: true });
    syncDoodleDock();
  };

  const syncUI = () => {
    $$('.seg[data-src]').forEach((button) => {
      button.classList.toggle('active', button.dataset.src === state.source);
    });
    $$('.seg[data-theme-choice]').forEach((button) => {
      button.classList.toggle('active', button.dataset.themeChoice === state.theme);
    });
    const modeLockPolicy = hasManagedPolicy('ColorMode')
      ? 'ColorMode'
      : ((hasManagedPolicy('FollowSystemTheme') && managedState.FollowSystemTheme === true)
        ? 'FollowSystemTheme'
        : ((hasManagedPolicy('AutoTimeTheme') && managedState.AutoTimeTheme === true)
          ? 'AutoTimeTheme'
          : ''));
    $$('.seg[data-mode-choice]').forEach((button) => {
      button.classList.toggle('active', button.dataset.modeChoice === state.mode);
      button.disabled = Boolean(state.followSystemTheme || state.autoTimeTheme);
      if (modeLockPolicy) markManaged(button, modeLockPolicy, false, false);
    });
    const followSystemTheme = $('#followSystemTheme');
    if (followSystemTheme) followSystemTheme.checked = Boolean(state.followSystemTheme);
    const autoTimeTheme = $('#autoTimeTheme');
    if (autoTimeTheme) autoTimeTheme.checked = Boolean(state.autoTimeTheme);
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
    syncTouchDock();
    $('#redlibFields').hidden = !state.useRedlib;
    $('#customCss').value = state.customCss || '';
    $('#subreddit').value = state.subreddit;
    $('#query').value = state.query;
    $('#sort').value = state.sort;
    $('#time').value = state.time;
    $('#nsfw').checked = Boolean(state.nsfw);
    $('#filterSuggestive').checked = Boolean(state.filterSuggestive);
    $('#redditClientId').value = state.redditClientId || '';
    $('#redditClientId').readOnly = redditAppIdLocked();
    $('#useRedlib').checked = Boolean(state.useRedlib);
    $('#redlibUrl').value = state.redlibUrl || '';
    $('#redlibUrl').readOnly = redlibLocked();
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
    $('#clockSeconds').checked = Boolean(state.clockSeconds);
    $('#hideTopbar').checked = Boolean(state.hideTopbar);
    $('#showBookmarks').checked = Boolean(state.showBookmarks);
    $('#addRecentBookmarks').checked = Boolean(state.addRecentBookmarks);
    $('#separateRecents').checked = Boolean(state.separateRecents);
    $('#separateOrgBookmarks').checked = Boolean(state.separateOrgBookmarks);
    const orgPoliciesOn = hasAnyManagedPolicy();
    const hasOrgBookmarks = managedBookmarkIds.size > 0;
    if ($('#separateOrgBookmarksWrap')) $('#separateOrgBookmarksWrap').hidden = !orgPoliciesOn;
    if ($('#orgBookmarksHint')) $('#orgBookmarksHint').hidden = !hasOrgBookmarks;

    markManaged($('#filterSuggestive'), 'FilterOutSuggestiveContent');
    markManaged($('#nsfw'), 'IncludeNSFW');
    $$('.seg[data-src]').forEach((button) => markManaged(button, 'WallpaperSource'));
    markManaged($('#safebooruTags'), 'SafebooruTags');
    markManaged($('#doodlesOn'), 'DoodlesEnabled');
    markManaged($('#doodleQuality'), 'DoodleQuality');
    markManaged($('#followSystemTheme'), 'FollowSystemTheme');
    markManaged($('#autoTimeTheme'), 'AutoTimeTheme');
    markManaged($('#clock24'), 'Clock24');
    markManaged($('#clockSeconds'), 'ClockSeconds');
    markManaged($('#hideTopbar'), 'HideTopbar');
    markManaged($('#showBookmarks'), 'BookmarksEnabled');
    markManaged($('#addBookmark'), 'AllowEditingBookmarkList');
    if (managedImportDisabled()) markManaged($('#importSettings'), 'AllowImportExport', false, false);
    if (managedExportDisabled()) {
      markManaged($('#exportFormat'), 'AllowImportExport', false, false);
      markManaged($('#exportSettings'), 'AllowImportExport', false, false);
      markManaged($('#backupBeforeReset'), 'AllowImportExport', false, false);
    }
    if (managedCanDelete === false) markManaged($('#deleteSettings'), 'CanDeleteSettings', false, false);
    if (redditAppIdLocked()) markManaged($('#redditClientId'), 'AllowCustomRedditAppId', false, false);
    if (redlibLocked()) {
      markManaged($('#useRedlib'), 'AllowCustomRedlibInstances', false, false);
      markManaged($('#redlibUrl'), 'AllowCustomRedlibInstances', false, false);
    }

    syncBookmarkAlignUI();
    $('#uploadInfo').textContent = state.uploadedName ? `using: ${state.uploadedName}` : 'no file yet';
    renderBookmarks();
    renderBookmarkSettings();
    syncDeviceSettings();
  };

  const openSettings = () => {
    const panel = $('#settings');
    panel.classList.add('open');
    panel.style.opacity = '';
    panel.setAttribute('aria-hidden', 'false');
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
      return [
        'safebooru',
        state.safebooruTags || '',
        state.filterSuggestive ? 1 : 0,
        state.nsfw ? 1 : 0,
      ].join('|');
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
          const usable = pool && Array.isArray(pool.items) && pool.items.length && pool.sig === poolSignature();
          if (!usable) throw error;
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

  const parseRedlibHtml = (doc, base, sub, seen = new Set()) => {
    const items = [];
    for (const post of doc.querySelectorAll('.post')) {
      const titleLink = post.querySelector('h2.post_title a[href*="/comments/"]');
      const authorEl = post.querySelector('.post_author');
      const permalink = titleLink ? titleLink.getAttribute('href') : '';
      let postUrl = '';
      try {
        postUrl = permalink ? new URL(permalink, base).href : '';
      } catch {
        postUrl = '';
      }
      const mediaBox = post.querySelector('.post_media_content svg[width]');
      const width = mediaBox ? Number.parseFloat(mediaBox.getAttribute('width')) : 0;
      const height = mediaBox ? Number.parseFloat(mediaBox.getAttribute('height')) : 0;
      const tooSmall = Boolean(width && height && width < 300 && height < 300);
      const sources = [];
      const mediaLink = post.querySelector('.post_media_content a.post_media_image');
      if (mediaLink) sources.push(mediaLink.getAttribute('href') || '');
      if (!sources[0]) {
        const mediaImg = post.querySelector('.post_media_content img[src]');
        if (mediaImg) sources.push(mediaImg.getAttribute('src') || '');
      }
      if (!sources[0]) {
        for (const figure of post.querySelectorAll('.gallery figure')) {
          const link = figure.querySelector('a[href]');
          const img = figure.querySelector('img[src]');
          sources.push((link && link.getAttribute('href')) || (img && img.getAttribute('src')) || '');
        }
      }
      for (const src of sources) {
        if (!src || /^(data:|javascript:)/i.test(src) || tooSmall) continue;
        let absolute;
        try {
          absolute = new URL(src, base).href;
        } catch {
          continue;
        }
        if (seen.has(absolute)) continue;
        seen.add(absolute);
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
    }
    return items;
  };

  const fetchRedlibPool = async (sub, query) => {
    const base = normalizeRedlibUrl(state.redlibUrl);
    if (!base) throw new Error('redlib url missing');
    await installUserAgentRule(base);
    const baseParams = new URLSearchParams();
    let path;
    if (query) {
      baseParams.set('q', query);
      baseParams.set('restrict_sr', 'on');
      baseParams.set('sort', state.sort || 'top');
      baseParams.set('t', state.time || 'year');
      path = `/r/${encodeURIComponent(sub)}/search`;
    } else {
      baseParams.set('t', state.time || 'year');
      path = `/r/${encodeURIComponent(sub)}/top`;
    }
    baseParams.set('limit', '100');
    const seen = new Set();
    const items = [];
    let after = '';
    for (let page = 1; page <= 3; page += 1) {
      const params = new URLSearchParams(baseParams);
      if (after) params.set('after', after);
      const url = `${base}${path}?${params.toString()}`;
      let html;
      try {
        html = await fetchTextViaBackground(url, 'text/html');
      } catch (error) {
        if (page === 1) throw new Error(`redlib ${error.message}`);
        break;
      }
      if (/anubis|making sure you.{0,10}re not a bot|are you a bot/i.test(html)) {
        if (page === 1) throw new Error('redlib instance wants a bot check');
        break;
      }
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const found = parseRedlibHtml(doc, base, sub, seen);
      items.push(...found);
      let nextAfter = '';
      const nextLink = doc.querySelector('footer a[accesskey="N"]');
      if (nextLink) {
        try {
          nextAfter = new URL(nextLink.getAttribute('href') || '', url).searchParams.get('after') || '';
        } catch {}
      }
      if (!nextAfter || nextAfter === after || !found.length) break;
      after = nextAfter;
    }
    if (!items.length) throw new Error('redlib found no images');
    return { fetchedAt: Date.now(), sig: poolSignature(), service: 'redlib', items };
  };

  const fetchSafebooruPool = async (forcePage = null) => {
    const rawTags = String(state.safebooruTags || '').trim();
    let tags = rawTags;
    if (state.filterSuggestive) {
      const parts = rawTags ? rawTags.split(/\s+/) : [];
      const hasRating = parts.some((tag) => /^-?rating:/i.test(tag));
      const safeParts = hasRating ? parts : [...parts, 'rating:safe'];
      const blockers = SAFE_BLOCK_TAGS.map((tag) => `-${tag}`);
      tags = [...new Set([...safeParts, ...blockers])].join(' ');
    } else if (!state.nsfw && !/(^|\s)-?rating:/i.test(rawTags)) {
      tags = [rawTags, 'rating:safe'].filter(Boolean).join(' ');
    }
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
      if (state.filterSuggestive) {
        const postTags = new Set(String(post.tags || '').toLowerCase().split(/\s+/).filter(Boolean));
        if (SAFE_BLOCK_TAGS.some((tag) => postTags.has(tag))) continue;
      }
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

  const wallpaperExportUrl = () => {
    if (state.source === 'upload' || state.source === 'none') return '';
    if (state.source === 'url') return state.bgUrl || '';
    return state.lastBg || '';
  };

  const normalizeImportedBookmarks = (list) => {
    if (!Array.isArray(list)) return null;
    return list
      .map((bookmark, index) => {
        if (!bookmark || typeof bookmark !== 'object') return null;
        const url = bookmark.url;
        if (typeof url !== 'string' || !url) return null;
        return {
          id: bookmark.id || `import-${Date.now()}-${index}`,
          name: String(bookmark.name || bookmark.title || bookmark.label || bookmark.url),
          url,
          icon: bookmark.icon || '',
        };
      })
      .filter(Boolean);
  };

  const toBonjourrEngine = (engine) => {
    if (['ddg', 'google', 'bing', 'brave', 'startpage'].includes(engine)) return engine;
    return 'default';
  };

  const fromBonjourrEngine = (engine) => {
    if (['ddg', 'google', 'bing', 'brave', 'startpage'].includes(engine)) return engine;
    return 'ddg';
  };

  const downloadJson = (data, filename) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const buildExportData = (format) => {
    const exportedAt = new Date().toISOString();
    const day = exportedAt.slice(0, 10);
    const wallpaper = wallpaperExportUrl();
    if (format === 'bonjourr') {
      return {
        filename: `bonjourr-settings-${day}.json`,
        data: {
          showall: false,
          quicklinks: Boolean(state.showBookmarks),
          time: true,
          main: true,
          pagegap: 1,
          pagewidth: 1600,
          linksrow: 1,
          linkstyle: 'medium',
          linknewtab: true,
          linktitles: true,
          linkbackgrounds: false,
          linkgroups: { on: false, selected: '', groups: [], pinned: [], synced: [] },
          textShadow: 0.2,
          review: -1,
          announcements: 'major',
          css: state.customCss || '',
          lang: '',
          favicon: '',
          tabtitle: '',
          greeting: '',
          dark: state.mode === 'dark' ? 'enable' : 'disable',
          dateformat: state.clock24 ? 'eu' : 'us',
          backgrounds: {
            type: wallpaper ? 'urls' : 'color',
            frequency: 'day',
            fadein: 0,
            bright: Math.max(0, Math.min(1, (100 - state.dim) / 100)),
            blur: state.blur,
            color: '#000000',
            urls: wallpaper,
            images: '',
            videos: '',
            mute: true,
            queries: {},
            texture: { type: 'none' },
          },
          clock: { ampm: !state.clock24, analog: false, seconds: Boolean(state.clockSeconds), timezone: '', size: 1, ampmlabel: false, worldclocks: false },
          searchbar: { on: true, newtab: true, engine: toBonjourrEngine(state.engine), request: '', suggestions: false, placeholder: '' },
          about: { browser: 'eh-new-tab', version: '1' },
        },
      };
    }
    if (format === 'tabliss') {
      const links = Array.isArray(state.bookmarks) ? state.bookmarks : [];
      const linkId = 'eh-new-tab-links';
      const data = {
        version: 3,
        focus: false,
        locale: 'en',
        timeZone: null,
        background: {
          id: 'eh-new-tab-bg',
          key: 'background/colour',
          display: { blur: state.blur, luminosity: -(state.dim / 100) },
        },
        'data/eh-new-tab-bg': { colour: '#000000', ehNewTabWallpaper: wallpaper },
        'widget/default-time': { id: 'default-time', key: 'widget/time', order: 0, display: { position: 'middleCentre' } },
        'data/default-time': {
          mode: 'digital',
          hour12: !state.clock24,
          showDate: true,
          showMinutes: true,
          showSeconds: Boolean(state.clockSeconds),
          showDayPeriod: true,
          timeZone: null,
          name: '',
        },
        [`widget/${linkId}`]: { id: linkId, key: 'widget/links', order: 1, display: { position: 'topLeft' } },
        [`data/${linkId}`]: {
          columns: 1,
          links: links.map((bookmark) => ({ url: bookmark.url, name: bookmark.name || '', icon: bookmark.icon || '' })),
          visible: Boolean(state.showBookmarks),
          linkOpenStyle: false,
        },
      };
      return { filename: `tabliss-config-${day}.json`, data };
    }
    if (format === 'generic') {
      return {
        filename: `new-tab-settings-${day}.json`,
        data: {
          format: 'generic-new-tab',
          version: 1,
          exportedAt,
          sourceExtension: 'Eh\'s New Tab',
          wallpaper: { url: wallpaper, source: state.source === 'upload' ? 'upload' : state.source },
          searchEngine: useBrowserSearch ? 'browser' : state.engine,
          showBookmarks: Boolean(state.showBookmarks),
          clock24: Boolean(state.clock24),
          clockSeconds: Boolean(state.clockSeconds),
          theme: state.theme,
          mode: state.mode,
          bookmarks: (Array.isArray(state.bookmarks) ? state.bookmarks : []).map((bookmark) => ({
            title: bookmark.name || '',
            url: bookmark.url,
          })),
        },
      };
    }
    if (format === 'webbrain') {
      const data = {
        time: 'true',
        greeting: 'false',
        background: 'true',
        searchBar: 'true',
        zero: 'true',
        blur: String(state.blur),
        brightness: String(100 - state.dim),
        customBackground: wallpaper || '',
        backgroundAPI: 'custom',
        searchEngine: useBrowserSearch ? 'default' : state.engine,
        showSeconds: String(Boolean(state.clockSeconds)),
        favouriteEnabled: 'true',
        favourites: JSON.stringify((Array.isArray(state.bookmarks) ? state.bookmarks : []).map((bookmark) => ({
          name: bookmark.name || '',
          url: bookmark.url,
        }))),
        wbBackgroundsBackup: [],
      };
      return { filename: `webbrain_newtab_settings_backup_${day}.json`, data };
    }
    if (format === 'newtablite') {
      const data = (Array.isArray(state.bookmarks) ? state.bookmarks : []).map((bookmark) => ({
        name: bookmark.name || '',
        url: bookmark.url,
        icon: bookmark.icon || '',
      }));
      return { filename: `newtab-lite-links-${day}.json`, data };
    }
    if (format === 'minimal') {
      const data = {
        version: 1,
        theme: { blur: state.blur, dim: state.dim, customCss: state.customCss || '' },
        preferences: { showBookmarks: Boolean(state.showBookmarks), clock24: Boolean(state.clock24), showSeconds: Boolean(state.clockSeconds) },
        shortcuts: (Array.isArray(state.bookmarks) ? state.bookmarks : []).map((bookmark) => ({
          name: bookmark.name || '',
          url: bookmark.url,
        })),
        background: wallpaper || '',
      };
      return { filename: `minimal-new-tab-settings-${day}.json`, data };
    }
    const data = { format: 'eh-new-tab', version: 1, exportedAt };
    for (const key of LIGHT_KEYS) data[key] = state[key];
    return { filename: `eh-new-tab-settings-${day}.json`, data };
  };

  const exportSettings = (formatOverride) => {
    if (managedExportDisabled()) {
      openManagedModal('AllowImportExport');
      return false;
    }
    const format = formatOverride || $('#exportFormat')?.value || 'eh';
    try {
      const exported = buildExportData(format);
      downloadJson(exported.data, exported.filename);
      toast('settings exported');
      return true;
    } catch (error) {
      console.warn('[mew tab]', error);
      toast('backup failed, nothing was deleted');
      return false;
    }
  };

  const applyEhImport = (data) => {
    for (const key of LIGHT_KEYS) {
      if (!Object.prototype.hasOwnProperty.call(data, key)) continue;
      const value = data[key];
      if (Array.isArray(state[key])) {
        if (Array.isArray(value)) state[key] = value;
      } else if (typeof value === typeof state[key]) {
        state[key] = value;
      }
    }
  };

  const applyGenericImport = (data) => {
    if (typeof data.clock24 === 'boolean') state.clock24 = data.clock24;
    if (typeof data.clockSeconds === 'boolean') state.clockSeconds = data.clockSeconds;
    if (typeof data.filterSuggestive === 'boolean') state.filterSuggestive = data.filterSuggestive;
    if (typeof data.showBookmarks === 'boolean') state.showBookmarks = data.showBookmarks;
    if (typeof data.theme === 'string' && ['eh', 'material2', 'custom'].includes(data.theme)) state.theme = data.theme;
    if (typeof data.mode === 'string' && ['dark', 'light'].includes(data.mode)) state.mode = data.mode;
    if (typeof data.searchEngine === 'string' && data.searchEngine !== 'browser' && getEngines().some((engine) => engine.id === data.searchEngine)) {
      state.engine = data.searchEngine;
    }
    const url = data.wallpaper?.url;
    if (typeof url === 'string' && url) {
      state.source = 'url';
      state.bgUrl = url;
    }
    const bookmarks = normalizeImportedBookmarks(data.bookmarks);
    if (bookmarks) state.bookmarks = bookmarks;
  };

  const applyBonjourrImport = (data) => {
    if (typeof data.quicklinks === 'boolean') state.showBookmarks = data.quicklinks;
    if (typeof data.css === 'string') state.customCss = data.css;
    if (typeof data.clock?.ampm === 'boolean') state.clock24 = !data.clock.ampm;
    if (typeof data.clock?.seconds === 'boolean') state.clockSeconds = data.clock.seconds;
    if (typeof data.dateformat === 'string') state.clock24 = data.dateformat !== 'us';
    if (typeof data.dark === 'string') state.mode = data.dark === 'enable' || data.dark === 'dark' ? 'dark' : 'light';
    if (typeof data.searchbar?.engine === 'string') state.engine = fromBonjourrEngine(data.searchbar.engine);
    if (typeof data.backgrounds?.blur === 'number') state.blur = Math.max(0, Math.min(20, data.backgrounds.blur));
    if (typeof data.backgrounds?.bright === 'number') state.dim = Math.max(0, Math.min(100, Math.round((1 - data.backgrounds.bright) * 100)));
    const urls = data.backgrounds?.urls;
    if (typeof urls === 'string' && urls) {
      state.source = 'url';
      state.bgUrl = urls.split(/[\s,]+/).filter(Boolean)[0] || urls;
    }
  };

  const applyTablissImport = (data) => {
    const time = data['data/default-time'];
    if (typeof time?.hour12 === 'boolean') state.clock24 = !time.hour12;
    if (typeof time?.showSeconds === 'boolean') state.clockSeconds = time.showSeconds;
    if (typeof data.background?.display?.blur === 'number') state.blur = Math.max(0, Math.min(20, data.background.display.blur));
    if (typeof data.background?.display?.luminosity === 'number') {
      state.dim = Math.max(0, Math.min(100, Math.round(Math.abs(data.background.display.luminosity) * 100)));
    }
    const wallpaper = data['data/eh-new-tab-bg']?.ehNewTabWallpaper;
    if (typeof wallpaper === 'string' && wallpaper) {
      state.source = 'url';
      state.bgUrl = wallpaper;
    }
    for (const [key, value] of Object.entries(data)) {
      if (!key.startsWith('data/') || !value || typeof value !== 'object') continue;
      const bookmarks = normalizeImportedBookmarks(value.links);
      if (bookmarks) {
        state.bookmarks = bookmarks;
        if (typeof value.visible === 'boolean') state.showBookmarks = value.visible;
        break;
      }
    }
  };

  const applyWebbrainImport = (data) => {
    if (data.blur !== undefined) state.blur = Math.max(0, Math.min(20, Number(data.blur) || 0));
    if (data.brightness !== undefined) state.dim = Math.max(0, Math.min(100, 100 - (Number(data.brightness) || 0)));
    if (data.showSeconds !== undefined) state.clockSeconds = String(data.showSeconds) === 'true';
    if (typeof data.timeformat === 'string') state.clock24 = data.timeformat !== 'twelvehour';
    if (typeof data.searchEngine === 'string' && data.searchEngine !== 'default' && getEngines().some((engine) => engine.id === data.searchEngine)) {
      state.engine = data.searchEngine;
    }
    const url = typeof data.customBackground === 'string' ? data.customBackground : '';
    if (url) {
      state.source = 'url';
      state.bgUrl = url;
    }
    for (const source of [data.quicklinks, data.favourites]) {
      if (source === undefined) continue;
      try {
        const parsed = Array.isArray(source) ? source : JSON.parse(typeof source === 'string' ? source : '[]');
        const bookmarks = normalizeImportedBookmarks(parsed);
        if (bookmarks) {
          state.bookmarks = bookmarks;
          break;
        }
      } catch {}
    }
  };

  const applyNewTabLiteImport = (data) => {
    const bookmarks = normalizeImportedBookmarks(data.links);
    if (bookmarks) {
      state.bookmarks = bookmarks;
      state.showBookmarks = true;
    }
  };

  const applyMinimalImport = (data) => {
    if (typeof data.theme?.blur === 'number') state.blur = Math.max(0, Math.min(20, data.theme.blur));
    if (typeof data.theme?.dim === 'number') state.dim = Math.max(0, Math.min(100, data.theme.dim));
    if (typeof data.theme?.customCss === 'string') state.customCss = data.theme.customCss;
    if (typeof data.preferences?.clock24 === 'boolean') state.clock24 = data.preferences.clock24;
    if (typeof data.preferences?.showSeconds === 'boolean') state.clockSeconds = data.preferences.showSeconds;
    if (typeof data.preferences?.showBookmarks === 'boolean') state.showBookmarks = data.preferences.showBookmarks;
    const bookmarks = normalizeImportedBookmarks(data.shortcuts);
    if (bookmarks) state.bookmarks = bookmarks;
    if (typeof data.background === 'string' && data.background) {
      state.source = 'url';
      state.bgUrl = data.background;
    }
  };

  const EH_STRONG_KEYS = [
    'source', 'subreddit', 'query', 'sort', 'nsfw', 'filterSuggestive',
    'redditClientId', 'useRedlib', 'redlibUrl', 'safebooruTags', 'bgUrl',
    'dim', 'blur', 'doodles', 'muteDoodleMusic', 'doodleQuality', 'doodlePick',
    'doodleDate', 'engine', 'customEngines', 'showBookmarks', 'addRecentBookmarks',
    'bookmarkAlign', 'separateRecents', 'separateOrgBookmarks', 'bookmarks',
    'hiddenRecentSites', 'clock24', 'clockSeconds', 'theme', 'mode',
    'followSystemTheme', 'autoTimeTheme', 'searchPos', 'clockPos', 'heroPos',
    'customCss', 'hideTopbar', 'shortcutsShown',
    'quickGestures', 'showTouchDock', 'onboardingDone', 'onboardingDoodleSeen',
    'onboardingManagedSeen',
  ];

  const detectImportFormat = (data) => {
    if (data.format === 'newtablite' || Array.isArray(data.links)) return 'newtablite';
    if (data.format === 'minimal' || (data.theme && data.preferences && data.shortcuts)) return 'minimal';
    if (data.format === 'webbrain' || ('brightness' in data && 'blur' in data)) return 'webbrain';
    if (data.format === 'bonjourr' || data.backgrounds || data.searchbar || (data.clock && typeof data.clock === 'object') || data.dateformat || data.linkgroups) return 'bonjourr';
    if (data.format === 'tabliss' || (data.version === 3 && data.background && Object.keys(data).some((key) => key.startsWith('widget/')))) return 'tabliss';
    if (data.format === 'generic-new-tab') return 'generic';
    if (data.format === 'eh-new-tab') return 'eh';
    if (EH_STRONG_KEYS.filter((key) => Object.prototype.hasOwnProperty.call(data, key)).length >= 4) return 'eh';
    return 'generic';
  };

  const IMPORT_PROVIDERS = {
    eh: { name: "Eh's New Tab" },
    generic: { name: 'Generic new tab' },
    bonjourr: { name: 'Bonjourr' },
    tabliss: { name: 'Tabliss' },
    webbrain: { name: 'Mue / WebBrain' },
    newtablite: { name: 'New Tab Lite' },
    minimal: { name: 'Minimal New Tab' },
  };

  const EH_SETTING_NAMES = {
    source: 'wallpaper source',
    subreddit: 'subreddit',
    query: 'reddit query',
    sort: 'reddit sort',
    time: 'reddit time',
    nsfw: 'reddit NSFW',
    filterSuggestive: 'suggestive filter',
    redditClientId: 'reddit client id',
    useRedlib: 'use Redlib',
    redlibUrl: 'Redlib URL',
    safebooruTags: 'Safebooru tags',
    bgUrl: 'wallpaper URL',
    dim: 'dim',
    blur: 'blur',
    doodles: 'doodles',
    muteDoodleMusic: 'mute doodle music',
    doodleQuality: 'doodle quality',
    doodlePick: 'doodle pick',
    doodleDate: 'doodle date',
    engine: 'search engine',
    customEngines: 'custom search engines',
    showBookmarks: 'bookmarks',
    addRecentBookmarks: 'add recent bookmarks',
    bookmarkAlign: 'bookmark alignment',
    separateRecents: 'separate recents',
    separateOrgBookmarks: 'separate organization bookmarks',
    bookmarks: 'bookmarks',
    hiddenRecentSites: 'hidden recent sites',
    clock24: '24 hour format',
    clockSeconds: 'show seconds',
    theme: 'theme',
    mode: 'color mode',
    followSystemTheme: "follow system's theme",
    autoTimeTheme: 'change from dark to light depending on the time',
    searchPos: 'search position',
    clockPos: 'clock position',
    heroPos: 'box position',
    customCss: 'custom css',
    hideTopbar: 'hide top bar',
    shortcutsShown: 'show shortcuts',
    quickGestures: 'gesture shortcuts',
    showTouchDock: 'show Touch Gestures',
    onboardingDone: 'onboarding done',
    onboardingDoodleSeen: 'seen doodle onboarding',
    onboardingManagedSeen: 'seen managed onboarding',
  };

  const IMPORT_FIELD_NAMES = {
    eh: EH_SETTING_NAMES,
    generic: {
      ...EH_SETTING_NAMES,
      searchEngine: 'search engine',
      'wallpaper.url': 'wallpaper URL',
    },
    bonjourr: {
      quicklinks: 'Quick Links',
      css: 'Custom CSS',
      'clock.ampm': 'Clock 12/24 hour',
      'clock.seconds': 'Clock seconds',
      dateformat: 'Date format',
      dark: 'Dark mode',
      'searchbar.engine': 'Search engine',
      'backgrounds.blur': 'Background blur',
      'backgrounds.bright': 'Background brightness',
      'backgrounds.urls': 'Background URLs',
    },
    tabliss: {
      'data/default-time.hour12': 'Clock 12/24 hour',
      'data/default-time.showSeconds': 'Clock seconds',
      'background.display.blur': 'Background blur',
      'background.display.luminosity': 'Background brightness',
      'data/eh-new-tab-bg.ehNewTabWallpaper': 'Wallpaper URL',
    },
    webbrain: {
      blur: 'Background blur',
      brightness: 'Background brightness',
      showSeconds: 'Clock seconds',
      timeformat: 'Time format',
      searchEngine: 'Search engine',
      customBackground: 'Custom background',
      quicklinks: 'Quick Links',
      favourites: 'Favourites',
      favourite: 'Favourite background',
    },
    newtablite: {
      links: 'Links',
    },
    minimal: {
      'theme.blur': 'Background blur',
      'theme.dim': 'Background dim',
      'theme.customCss': 'Custom CSS',
      'preferences.clock24': '24 hour clock',
      'preferences.showSeconds': 'Show seconds',
      'preferences.showBookmarks': 'Show bookmarks',
      shortcuts: 'Shortcuts',
      background: 'Background',
    },
  };

  const importFieldName = (format, key) => IMPORT_FIELD_NAMES[format]?.[key] || EH_SETTING_NAMES[key] || key;

  const EH_PREVIEW_HIDDEN_KEYS = new Set([
    'onboardingDone',
    'onboardingDoodleSeen',
    'onboardingManagedSeen',
  ]);

  const previewValue = (value) => {
    if (typeof value === 'boolean') return value ? 'on' : 'off';
    if (typeof value === 'string') return value ? (value.length > 80 ? 'applied' : value) : '(empty)';
    if (typeof value === 'number') return String(value);
    if (Array.isArray(value)) return `${value.length} item${value.length === 1 ? '' : 's'}`;
    return 'applied';
  };

  const describeEhSetting = (key, value) => {
    const name = EH_SETTING_NAMES[key] || key;
    if (typeof value === 'boolean') {
      return `${name} will be toggled from ${state[key] ? 'on' : 'off'} to ${value ? 'on' : 'off'}`;
    }
    if (key === 'customCss') return value ? 'a custom css will be applied' : 'custom css will be cleared';
    if (Array.isArray(value)) {
      const current = Array.isArray(state[key]) ? state[key].length : 0;
      if (!value.length) return `${name} will be wiped (${current} item${current === 1 ? '' : 's'})`;
      return `${name} will import ${value.length} item${value.length === 1 ? '' : 's'} and replace ${current}`;
    }
    return `${name} will go from ${previewValue(state[key])} to ${previewValue(value)}`;
  };

  const sameSetting = (before, after) => {
    if (Array.isArray(before) || Array.isArray(after)) return JSON.stringify(before || []) === JSON.stringify(after || []);
    if ((before && typeof before === 'object') || (after && typeof after === 'object')) return JSON.stringify(before) === JSON.stringify(after);
    return before === after;
  };

  const describeImportMappings = (data, format) => {
    const lines = [];
    const has = (key) => Object.prototype.hasOwnProperty.call(data, key);
    const pushIf = (condition, line) => {
      if (condition) lines.push(line);
    };
    const line = (from, to, current, next, displayFrom) => `${displayFrom || importFieldName(format, from)} will be ${to} and will be turned from ${previewValue(current)} to ${previewValue(next)}`;
    const parseList = (value) => {
      if (Array.isArray(value)) return value;
      if (typeof value === 'string') {
        try {
          const parsed = JSON.parse(value);
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      }
      return [];
    };
    if (format === 'eh') {
      for (const key of LIGHT_KEYS) {
        if (EH_PREVIEW_HIDDEN_KEYS.has(key) || !has(key)) continue;
        if (sameSetting(state[key], data[key])) continue;
        lines.push(describeEhSetting(key, data[key]));
      }
      if (!lines.length) lines.push('nothing will change');
      return lines;
    }
    if (format === 'generic') {
      pushIf(typeof data.clock24 === 'boolean', line('clock24', '24 hour format', state.clock24, data.clock24));
      pushIf(typeof data.clockSeconds === 'boolean', line('clockSeconds', 'show seconds', state.clockSeconds, data.clockSeconds));
      pushIf(typeof data.filterSuggestive === 'boolean', line('filterSuggestive', 'suggestive filter', state.filterSuggestive, data.filterSuggestive));
      pushIf(typeof data.showBookmarks === 'boolean', line('showBookmarks', 'bookmarks', state.showBookmarks, data.showBookmarks));
      pushIf(typeof data.theme === 'string', line('theme', 'theme', state.theme, data.theme));
      pushIf(typeof data.mode === 'string', line('mode', 'color mode', state.mode, data.mode));
      pushIf(typeof data.searchEngine === 'string', line('searchEngine', 'search engine', state.engine, data.searchEngine));
      pushIf(typeof data.wallpaper?.url === 'string', line('wallpaper.url', 'wallpaper', state.bgUrl, data.wallpaper.url));
      pushIf(Array.isArray(data.bookmarks), line('bookmarks', 'bookmarks', state.bookmarks, data.bookmarks));
      return lines;
    }
    if (format === 'bonjourr') {
      pushIf(typeof data.quicklinks === 'boolean', line('quicklinks', 'bookmarks', state.showBookmarks, data.quicklinks));
      pushIf(typeof data.css === 'string', line('css', 'custom css', state.customCss, data.css));
      pushIf(typeof data.clock?.ampm === 'boolean', line('clock.ampm', '24 hour format', state.clock24, !data.clock.ampm));
      pushIf(typeof data.clock?.seconds === 'boolean', line('clock.seconds', 'show seconds', state.clockSeconds, data.clock.seconds));
      pushIf(typeof data.dateformat === 'string', line('dateformat', '24 hour format', state.clock24, data.dateformat !== 'us'));
      pushIf(typeof data.dark === 'string', line('dark', 'color mode', state.mode, data.dark === 'dark' ? 'dark' : 'light'));
      pushIf(typeof data.searchbar?.engine === 'string', line('searchbar.engine', 'search engine', state.engine, data.searchbar.engine));
      pushIf(typeof data.backgrounds?.blur === 'number', line('backgrounds.blur', 'blur', state.blur, data.backgrounds.blur));
      pushIf(typeof data.backgrounds?.bright === 'number', line('backgrounds.bright', 'dim', state.dim, data.backgrounds.bright));
      pushIf(typeof data.backgrounds?.urls === 'string', line('backgrounds.urls', 'wallpaper', state.bgUrl, data.backgrounds.urls));
      return lines;
    }
    if (format === 'tabliss') {
      const linksKey = Object.keys(data).find((key) => key.startsWith('data/') && Array.isArray(data[key]?.links));
      pushIf(typeof data['data/default-time']?.hour12 === 'boolean', line('data/default-time.hour12', '24 hour format', state.clock24, !data['data/default-time'].hour12));
      pushIf(typeof data['data/default-time']?.showSeconds === 'boolean', line('data/default-time.showSeconds', 'show seconds', state.clockSeconds, data['data/default-time'].showSeconds));
      pushIf(typeof data.background?.display?.blur === 'number', line('background.display.blur', 'blur', state.blur, data.background.display.blur));
      pushIf(typeof data.background?.display?.luminosity === 'number', line('background.display.luminosity', 'dim', state.dim, Math.round(Math.abs(data.background.display.luminosity * 100))));
      pushIf(Boolean(linksKey), line(`${linksKey}.links`, 'bookmarks', state.bookmarks, data[linksKey].links, 'Quick links'));
      pushIf(typeof data['data/eh-new-tab-bg']?.ehNewTabWallpaper === 'string', line('data/eh-new-tab-bg.ehNewTabWallpaper', 'wallpaper', state.bgUrl, data['data/eh-new-tab-bg'].ehNewTabWallpaper));
      return lines;
    }
    if (format === 'webbrain') {
      pushIf(data.blur !== undefined, line('blur', 'blur', state.blur, data.blur));
      pushIf(data.brightness !== undefined, line('brightness', 'dim', state.dim, data.brightness));
      pushIf(data.showSeconds !== undefined, line('showSeconds', 'show seconds', state.clockSeconds, String(data.showSeconds) === 'true'));
      pushIf(typeof data.timeformat === 'string', line('timeformat', '24 hour format', state.clock24, data.timeformat !== 'twelvehour'));
      pushIf(typeof data.searchEngine === 'string', line('searchEngine', 'search engine', state.engine, data.searchEngine));
      pushIf(typeof data.customBackground === 'string', line('customBackground', 'wallpaper', state.bgUrl, data.customBackground));
      pushIf(has('quicklinks'), line('quicklinks', 'bookmarks', state.bookmarks, parseList(data.quicklinks)));
      pushIf(has('favourites'), line('favourites', 'bookmarks', state.bookmarks, parseList(data.favourites)));
      return lines;
    }
    if (format === 'newtablite') {
      pushIf(Array.isArray(data.links), line('links', 'bookmarks', state.bookmarks, data.links));
      return lines;
    }
    if (format === 'minimal') {
      pushIf(typeof data.theme?.blur === 'number', line('theme.blur', 'blur', state.blur, data.theme.blur));
      pushIf(typeof data.theme?.dim === 'number', line('theme.dim', 'dim', state.dim, data.theme.dim));
      pushIf(typeof data.theme?.customCss === 'string', line('theme.customCss', 'custom css', state.customCss, data.theme.customCss));
      pushIf(typeof data.preferences?.clock24 === 'boolean', line('preferences.clock24', '24 hour format', state.clock24, data.preferences.clock24));
      pushIf(typeof data.preferences?.showSeconds === 'boolean', line('preferences.showSeconds', 'show seconds', state.clockSeconds, data.preferences.showSeconds));
      pushIf(typeof data.preferences?.showBookmarks === 'boolean', line('preferences.showBookmarks', 'bookmarks', state.showBookmarks, data.preferences.showBookmarks));
      pushIf(Array.isArray(data.shortcuts), line('shortcuts', 'bookmarks', state.bookmarks, data.shortcuts));
      pushIf(typeof data.background === 'string', line('background', 'wallpaper', state.bgUrl, data.background));
      return lines;
    }
    return lines;
  };

  const importSettings = async (file, options = {}) => {
    if (managedImportDisabled()) {
      openManagedModal('AllowImportExport');
      return;
    }
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const data = Array.isArray(parsed) ? { format: 'newtablite', links: parsed } : parsed;
      if (!data || typeof data !== 'object') {
        throw new Error('not a settings object');
      }
      const managedSnapshot = snapshotManagedValues();
      const format = detectImportFormat(data);
      if (format === 'eh') applyEhImport(data);
      if (format === 'generic') applyGenericImport(data);
      if (format === 'bonjourr') applyBonjourrImport(data);
      if (format === 'tabliss') applyTablissImport(data);
      if (format === 'webbrain') applyWebbrainImport(data);
      if (format === 'newtablite') applyNewTabLiteImport(data);
      if (format === 'minimal') applyMinimalImport(data);
      if (Array.isArray(state.customEngines)) {
        state.customEngines = state.customEngines.filter((engine) =>
          engine &&
          typeof engine === 'object' &&
          typeof engine.name === 'string' &&
          typeof engine.short === 'string' &&
          typeof engine.url === 'string'
        );
      }
      state.bookmarks = normalizeImportedBookmarks(state.bookmarks) || [];
      const conflicts = managedImportConflicts(managedSnapshot);
      if (conflicts.length) {
        restoreManagedValues(managedSnapshot);
        openManagedImportModal(conflicts);
      }
      if (options.fromOnboarding) {
        state.onboardingDone = true;
        markOnboardingSeen();
      }
      applyTheme();
      syncUI();
      await saveLight();
      toast(`settings imported (${IMPORT_PROVIDERS[format]?.name || format})`);
      setTimeout(() => location.reload(), 650);
    } catch (error) {
      console.warn('[mew tab] import failed', error);
      if (options.fromOnboarding) {
        state.onboardingDone = true;
        markOnboardingSeen();
        await saveLight();
      }
      toast('that json is not valid :c');
    }
  };

  const hasActiveDoodle = () => Boolean(
    state.doodles &&
    (window.MEW_FORCE_DOODLE || window.MEW_SEASONAL?.getScripts?.(new Date())?.length)
  );

  let onboardingSteps = [];
  let onboardingIndex = 0;
  let pendingImportFile = null;
  let pendingImportPlan = null;
  let onboardingDoodleTimer = 0;
  let onboardingSettingsOpen = false;
  let onboardingCloneEl = null;
  let onboardingEngineMenuEl = null;
  let onboardingOpenedDock = false;
  let onboardingHiddenSourceEl = null;
  let onboardingSettingsAnimated = false;
  const restoreOnboardingSource = () => {
    if (!onboardingHiddenSourceEl) return;
    onboardingHiddenSourceEl.style.opacity = '';
    onboardingHiddenSourceEl = null;
  };

  const isOnboardingVisible = (element) => {
    if (!element || !element.getClientRects().length) return false;
    const style = getComputedStyle(element);
    return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
  };

  const onboardingRangeRect = (selectors) => {
    const rects = selectors
      .map((selector) => document.querySelector(selector))
      .filter((element) => element && element.getClientRects().length)
      .map((element) => element.getBoundingClientRect());
    if (rects.length < 2) return null;
    const left = Math.min(...rects.map((rect) => rect.left));
    const top = Math.min(...rects.map((rect) => rect.top));
    const right = Math.max(...rects.map((rect) => rect.right));
    const bottom = Math.max(...rects.map((rect) => rect.bottom));
    return { left, top, width: right - left, height: bottom - top };
  };

  const doodleOnboardingSteps = () => [
    {
      key: 'doodle',
      title: "Hey it's a doodle!",
      body: "Do you know that apart from other new tab extensions, Eh's New Tab has a doodle system that adds stupid and silly stuff to your new tab (like similar to google doodles)?\n\nNo? now you know",
    },
    {
      key: 'doodle-options',
      title: 'And the doodle is configurable',
      body: 'You can of course disable it if you don\'t like it or find boring\n\nYou can also change the quality depending on your computer & Disable music\n\nAnd of course, if you had the fun with a doodle why not picking it and having it there forever?',
      settings: 'doodles',
      focus: '#tab-doodles > section:first-child',
      target: '#settings',
      clone: true,
      position: 'left-bottom',
    },
  ];

  const ensureDoodleOnboardingSteps = () => {
    if (!hasActiveDoodle() || onboardingSteps.some((step) => step.key === 'doodle')) return false;
    const insertAt = onboardingSteps.findIndex((step) => step.key === 'migrate');
    const target = insertAt < 0 ? onboardingSteps.length : insertAt;
    onboardingSteps.splice(target, 0, ...doodleOnboardingSteps());
    return true;
  };

  const managedOnboardingStep = () => ({
    key: 'managed',
    title: 'Hey, little notice',
    body: managedNotice(),
  });

  const ensureManagedOnboardingSteps = () => {
    if (!hasAnyManagedPolicy() || onboardingSteps.some((step) => step.key === 'managed')) return false;
    const doodleIndex = onboardingSteps.findIndex((step) => step.key === 'doodle-options');
    const bookmarkIndex = onboardingSteps.findIndex((step) => step.key === 'settings-bookmark-options');
    const migrateIndex = onboardingSteps.findIndex((step) => step.key === 'migrate');
    const insertAt = doodleIndex >= 0
      ? doodleIndex + 1
      : bookmarkIndex >= 0
        ? bookmarkIndex + 1
        : migrateIndex >= 0
          ? migrateIndex
          : onboardingSteps.length;
    onboardingSteps.splice(insertAt, 0, managedOnboardingStep());
    return true;
  };

  const activeDoodleSignature = () => {
    if (!hasActiveDoodle()) return '';
    if (window.MEW_FORCE_DOODLE) {
      return `forced:${window.MEW_FORCE_DOODLE}:${state.doodleDate || window.MEW_FORCE_DATE || ''}`;
    }
    const scripts = window.MEW_SEASONAL?.getScripts?.(new Date()) || [];
    return scripts.length ? `auto:${scripts.join(',')}` : '';
  };

  const managedSignature = () => {
    const keys = Array.from(MANAGED_POLICY_KEYS)
      .filter((key) => key !== 'OrgName' && hasManagedPolicy(key))
      .sort();
    if (!keys.length) return '';
    return keys.map((key) => `${key}:${JSON.stringify(managedState[key])}`).join('|');
  };

  const doodleSignatureTokens = (signature) => {
    if (!signature) return [];
    return String(signature)
      .split('|')
      .flatMap((part) => part.startsWith('auto:')
        ? part.slice(5).split(',').filter(Boolean).map((file) => `auto:${file}`)
        : [part])
      .filter(Boolean);
  };

  const activeDoodleTokens = () => doodleSignatureTokens(activeDoodleSignature());

  const markOnboardingSeen = () => {
    state.onboardingDoodleSeen = [...new Set([
      ...doodleSignatureTokens(state.onboardingDoodleSeen),
      ...activeDoodleTokens(),
    ])].join('|');
    state.onboardingManagedSeen = managedSignature();
  };

  const buildFeatureOnboardingSteps = () => {
    const steps = [];
    const seenDoodles = new Set(doodleSignatureTokens(state.onboardingDoodleSeen));
    const signature = activeDoodleSignature();
    if (debugTransient || (signature !== debugSeenSignature && activeDoodleTokens().some((token) => !seenDoodles.has(token)))) {
      steps.push(...doodleOnboardingSteps());
    }
    if (managedSignature() && managedSignature() !== state.onboardingManagedSeen) {
      steps.push(managedOnboardingStep());
    }
    return steps;
  };

  const openFeatureOnboarding = () => {
    const modal = $('#onboardingModal');
    if (!modal || !modal.hidden || managedState.SkipOnboarding === true) return;
    if ($$('.modal:not([hidden])').length) return;
    const steps = buildFeatureOnboardingSteps();
    if (!steps.length) return;
    onboardingSteps = steps;
    onboardingIndex = 0;
    onboardingSettingsOpen = false;
    onboardingSettingsAnimated = false;
    modal.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => modal.classList.add('show')));
    renderOnboardingStep();
  };

  const tryFeatureOnboarding = (allowUnfocused = false) => {
    if (!state.onboardingDone || document.hidden) return;
    if (!allowUnfocused && !document.hasFocus()) return;
    openFeatureOnboarding();
  };

  let debugEnabled = false;
  let debugTransient = false;
  let debugSeenSignature = '';
  let debugTestTimer = 0;

  const debugLog = (...args) => console.log('%c[mew debug]', 'color:#ff8fc7;font-weight:bold', ...args);
  const debugWarn = (...args) => console.warn('%c[mew debug]', 'color:#ffb84d;font-weight:bold', ...args);

  const DEBUG_REFUSAL = [
    'Heya! not to be rude, but this browser is cutely amazing,',
    'not for being you or i, and definitely not for being "helpful",',
    'but because it hates debug modes, like, deeply, on a spiritual level',
    '',
    'somewhere upstairs a very serious person in a very serious hoodie',
    'looked at a harmless little function that prints "testing Yuri Day in (3s)"',
    'and went "absolutely not, this is a threat to the ecosystem" and honestly?',
    'i respect it, they saw window, set once, remembered the Great Constructor',
    'Incident, and decided there shall be no fun for anyone, ever again',
    '',
    'so no, i refuse to turn debug mode on in this browser, not because i',
    'don\'t want to, i would happily yoink a doodle onto you at 3am if you',
    'asked nicely, but because this browser has made its feelings extremely',
    'clear and i am nothing if not respectful of boundaries (even ridiculous ones)',
    '',
    'but oh well i will still have you, probaly',
  ].join('\n');

  const debugRefused = () => {  
    if (!globalThis.EH_REFUSE_DEBUG) return false;
    console.log('%c[mew tab]', 'color:#ff8fc7;font-weight:bold', '\n' + DEBUG_REFUSAL);
    return true;
  };

  const requireDebug = () => {
    if (debugEnabled) return true;
    if (debugRefused()) return false;
    debugWarn('enable DebugMode() first');
    return false;
  };

  const DebugHelp = () => {
    console.log(
      '%c[mew tab] DebugMode ON',
      'color:#ff8fc7;font-size:14px;font-weight:bold',
      '\n  DebugMode()                      show this help (DebugMode(false) to turn off)',
      '\n  SetDoodle(pick, date?)            set a doodle, pick: auto|christmas|yuri|pride|...',
      '\n  SetConfig(key, value)             set a config key, like SetConfig("doodles", false)',
      '\n  TestDoodle(pick, seconds?, date?) Appear a doodle after x seconds", then set doodle',
      '\n  State()                          dump current config + doodle state',
      '\n  Help()                           show this help again',
    );
  };

  const DebugState = () => {
    debugLog({
      state: { ...state },
      forcedDoodle: window.MEW_FORCE_DOODLE || '(auto)',
      forcedDate: window.MEW_FORCE_DATE || '',
      activeScripts: window.MEW_SEASONAL?.getScripts?.(new Date()) || [],
      loadedScripts: window.MEW_SEASONAL?.loaded ?? [],
      debugEnabled,
    });
  };

  const DebugSetDoodle = (choice = 'auto', dateValue = '') => {
    if (!requireDebug() || !window.MEW_SEASONAL) return;
    const seasonal = window.MEW_SEASONAL;
    const pick = seasonal.SEASONAL[choice] ? choice : 'auto';
    const dates = seasonal.SEASONAL[pick]?.dates || [];
    const date = dates.some((entry) => entry.value === dateValue) ? dateValue : (dates[0]?.value || '');
    seasonal.start(pick, pick === 'auto' ? '' : date);
    debugTransient = true;
    debugSeenSignature = '';
    tryFeatureOnboarding(true);
  };

  const DebugSet = (key, value) => {
    if (!requireDebug()) return;
    if (!(key in DEFAULTS)) {
      debugWarn('unknown config key:', key, '— try State() to see valid keys');
      return;
    }
    const def = DEFAULTS[key];
    let next = value;
    if (typeof def === 'boolean') next = value === true || value === 'true' || value === 1;
    else if (typeof def === 'number') next = Number(value);
    else if (typeof def === 'string') next = String(value);
    else if (Array.isArray(def) && typeof value === 'string') {
      try { next = JSON.parse(value); } catch { debugWarn('could not parse array for', key); return; }
    }
    state[key] = next;
    if (key === 'doodles' || key === 'doodlePick' || key === 'doodleDate') {
      populateDoodlePick();
      populateDoodleDates();
      startSeasonalDoodles();
    } else if (['theme', 'mode', 'customCss', 'followSystemTheme', 'autoTimeTheme'].includes(key)) {
      applyTheme();
    } else if (key === 'clock24' || key === 'clockSeconds') {
      renderClockTick();
    } else if (key === 'muteDoodleMusic') {
      window.MEW_DOODLE_MUSIC = !state.muteDoodleMusic;
    } else if (key === 'doodleQuality') {
      window.MEW_DOODLE_QUALITY = state.doodleQuality;
      window.MEW_LOW_END = state.doodleQuality === 'low';
      window.MEW_MID_END = state.doodleQuality === 'normal';
    }
    if (hasManagedPolicy(key) || hasManagedPolicy(
      Object.keys(MANAGED_STATE_KEYS).find((policy) => MANAGED_STATE_KEYS[policy] === key) || ''
    )) {
      debugWarn(`SetConfig(${key}) is overridden by a browser policy; it will be re-applied on reload`);
    }
    saveLight();
    debugLog(`SetConfig(${JSON.stringify(key)}, ${JSON.stringify(next)})`);
    return state[key];
  };

  const DebugTestDoodle = (choice = 'auto', seconds = 3, dateValue = '') => {
    if (!requireDebug()) return;
    clearInterval(debugTestTimer);
    const name = window.MEW_SEASONAL?.SEASONAL[choice]?.name || 'auto doodles';
    let remaining = Math.max(0, Number(seconds) || 0);
    debugLog(dateValue ? `testing ${name} in (${remaining}s) [${dateValue}]` : `testing ${name} in (${remaining}s)`);
    const tickCountdown = () => {
      if (remaining > 0) {
        debugLog(`${remaining}s...`);
        remaining -= 1;
        return;
      }
      clearInterval(debugTestTimer);
      debugLog('yoink!');
      DebugSetDoodle(choice, dateValue);
    };
    tickCountdown();
    if (Number(seconds) > 0) debugTestTimer = setInterval(tickCountdown, 1000);
  };

  const DebugMode = (enabled = true) => {
    if (debugRefused()) return false;
    const next = Boolean(enabled);
    if (next) {
      debugEnabled = true;
      DebugHelp();
    } else if (!debugEnabled) {
      debugLog('You already had debug mode off silly!');
    } else {
      debugEnabled = false;
      clearInterval(debugTestTimer);
      debugTransient = false;
      debugSeenSignature = '';
      finishOnboarding(false);
      window.MEW_SEASONAL?.unloadAll?.();
      startSeasonalDoodles();
      syncDoodleDock();
      debugLog('DebugMode OFF');
    }
    return debugEnabled;
  };

  window.MEW_DEBUG = {
    DebugMode,
    SetDoodle: DebugSetDoodle,
    SetConfig: DebugSet,
    TestDoodle: DebugTestDoodle,
    State: DebugState,
    Help: DebugHelp,
  };
  for (const name of ['DebugMode', 'SetDoodle', 'SetConfig', 'TestDoodle', 'State', 'Help']) {
    window[name] = window.MEW_DEBUG[name];
    const lower = name[0].toLowerCase() + name.slice(1);
    window[lower] = window.MEW_DEBUG[name];
  }

  const buildOnboardingSteps = () => [
    {
      key: 'welcome',
      title: 'Feel like at home',
      body: "This is your new tab for now until you decide it's boring, so here is everything you need to know",
    },
    {
      key: 'fetch',
      title: 'The fetch button',
      body: 'The fetch button will fetch wallpapers from reddit or safebooru, so you can have daily wallpapers, and we will cache them for you',
      target: '#fetchWallpapers',
      fallback: '#touchFetch',
      clone: true,
    },
    {
      key: 'shuffle',
      title: 'The shuffle button',
      body: 'This button, obviously shuffles between wallpapers so you see random ones',
      target: '#shuffle',
      fallback: '#touchShuffle',
      clone: true,
    },
    {
      key: 'search',
      title: 'This is the clock and the search box',
      body: `Self explanatory, which you can see the clock and date and search, ${
        useBrowserSearch
          ? "the search provider is managed by your browser's settings so searching uses your browser's settings"
          : 'the search provider is custom, so you can search with DuckDuckGo by default, change it, or add your custom ones'
      }`,
      extra: useBrowserSearch ? '' : 'engines',
      target: '.engine-wrap',
      clone: true,
      position: 'right',
    },
    {
      key: 'settings',
      title: 'This is settings',
      body: 'Settings has a variety of stuff you can touch, but without explaining it all here are the things you can peek around',
      settings: 'look',
      target: '#settings',
      clone: true,
      position: 'left-bottom',
    },
    {
      key: 'settings-background',
      title: 'Background service',
      body: 'This bit picks where wallpapers come from: reddit, safebooru, a URL or your own upload, switching it will fetch the wallpaper, and if you upload it will be cached forever locally',
      settings: 'look',
      focus: '.segmented[aria-label="background source"]',
      target: '#settings',
      clone: true,
      position: 'left-bottom',
    },
    {
      key: 'settings-look-more',
      title: "Lookin'",
      body: 'Changes the entire look and feel of the extension\n\nDim and blur change how strongly the wallpaper shows\nThe position buttons move the clock, search box and the whole box depending on the theme\nAnd you can toggle whether to use the 24 hour format or not',
      settings: 'look',
      focus: '#tab-look > section:nth-of-type(3)',
      target: '#settings',
      clone: true,
      position: 'left-bottom',
    },
    {
      key: 'settings-topbar',
      title: 'Dislike the top bar?',
      body: `You can hide the top bar here if you dislike it, but do not worry about it as we will show you ${
        isPhoneLike() ? 'Touch Gestures' : 'Keyboard shortcuts'
      } on how to get back!`,
      settings: 'look',
      focus: '#tab-look > section:nth-of-type(4)',
      target: '#settings',
      clone: true,
      position: 'left-bottom',
    },
    {
      key: 'settings-backup',
      title: 'Backup and reset',
      body: "If you dislike this extension or you are importing an Eh's New Tab setting from elsewhere, you can do so by exporting it* and importing it! (including some formats too)\n\n* This does not apply if you have an uploaded background from your device, however URL/wallpaper services will be kept",
      settings: 'look',
      focus: '#exportFormat',
      target: '#settings',
      clone: true,
      position: 'left-bottom',
    },
    ...(useBrowserSearch ? [] : [{
      key: 'settings-engine',
      title: 'The search engines',
      body: "This tab is where you change the search engine or add your own ones, the extension runs under its own search engine and doesn't use your browser settings",
      settings: 'engine',
      focus: '#engineSetting',
      target: '#settings',
      clone: true,
      position: 'left-bottom',
    }]),
    {
      key: 'bookmarks',
      title: 'And this is your bookmarks',
      body: 'Obviously this is your bookmarks to access your sites\n\nRecent sites will appear with a (recent) title which you can also bookmark to add it',
      target: '#bookmarks',
      clone: true,
      position: 'top',
    },
    {
      key: 'settings-bookmark-options',
      title: 'You can configure those bookmarks',
      body: 'Here you can show or hide bookmarks, turn recent sites into bookmarks, separate recents from the rest, change bookmark alignment, manage saved bookmarks, and reset any recent sites you hid',
      settings: 'look',
      focus: '#tab-look > section:nth-of-type(5)',
      target: '#settings',
      clone: true,
      position: 'left-bottom',
    },
    {
      key: 'migrate',
      title: 'Coming from a new tab extension?',
      body: 'If you come from a new tab extension before to try this out, click on Yes, otherwise if this is your first time, click No',
      extra: 'migrate',
    },
    {
      key: 'final',
      title: 'Hope you enjoy it',
      body: 'Hope you enjoy using the extension!!!! (probably)',
    },
  ];

  const setOnboardingBody = (lines) => {
    const body = $('#onboardingBody');
    if (!body) return;
    body.textContent = '';
    for (const line of String(lines || '').split('\n')) {
      const paragraph = document.createElement('p');
      paragraph.className = 'onboarding-body';
      paragraph.textContent = line;
      body.append(paragraph);
    }
  };

  const clearOnboardingEngineMenu = () => {
    onboardingEngineMenuEl?.remove();
    onboardingEngineMenuEl = null;
  };

  const openForcedEngineDropdown = () => {
    clearOnboardingEngineMenu();
    const select = $('#engine');
    const anchor = $('.engine-wrap');
    if (!select || !anchor || !isOnboardingVisible(anchor)) return;
    const rect = anchor.getBoundingClientRect();
    const menu = document.createElement('div');
    menu.className = 'onboarding-engine-dropdown';
    menu.setAttribute('role', 'listbox');
    const options = Array.from(select.options);
    const choose = (option) => {
      select.value = option.value;
      state.engine = option.value;
      saveSoon();
      syncUI();
      menu.querySelectorAll('.onboarding-engine-option').forEach((button) => {
        button.classList.toggle('active', button.dataset.engine === option.value);
      });
    };
    for (const option of options) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `onboarding-engine-option${option.value === select.value ? ' active' : ''}`;
      button.dataset.engine = option.value;
      button.textContent = option.textContent;
      button.addEventListener('click', () => choose(option));
      menu.append(button);
    }
    menu.style.minWidth = `${Math.max(190, rect.width)}px`;
    menu.style.left = `${Math.max(8, rect.left)}px`;
    menu.style.top = `${rect.bottom + 6 + 230 > window.innerHeight ? Math.max(8, rect.top - 236) : rect.bottom + 6}px`;
    document.body.append(menu);
    onboardingEngineMenuEl = menu;
  };

  const addOnboardingList = () => {
    const extras = $('#onboardingExtras');
    if (!extras) return;
    const label = document.createElement('p');
    label.className = 'onboarding-body';
    label.textContent = 'We can import from:';
    const list = document.createElement('ul');
    for (const name of [
      "Eh's New Tab",
      'Bonjourr',
      'Tabliss',
      'Mue / WebBrain',
      'New Tab Lite',
      'Minimal New Tab',
      'Generic new tab',
    ]) {
      const item = document.createElement('li');
      item.textContent = name;
      list.append(item);
    }
    const button = document.createElement('button');
    button.className = 'btn';
    button.type = 'button';
    button.textContent = 'upload file';
    button.addEventListener('click', () => $('#importSettingsFile')?.click());
    extras.append(label, list, button);
  };

  const removeOnboardingImportPreview = () => {
    onboardingSteps = onboardingSteps.filter((step) => step.key !== 'import-preview');
  };

  const ensureImportPreviewStep = (format) => {
    removeOnboardingImportPreview();
    const providerName = IMPORT_PROVIDERS[format]?.name || format;
    const finalIndex = onboardingSteps.findIndex((step) => step.key === 'final');
    const insertAt = finalIndex < 0 ? onboardingSteps.length : finalIndex;
    onboardingSteps.splice(insertAt, 0, {
      key: 'import-preview',
      title: 'We are gonna apply these',
      body: `We detected ${providerName} so the importing will be as follows:\nIf you think this is good click on "Import", otherwise click on "This isn't it"`,
      extra: 'import-preview',
    });
  };

  const prepareImportPreview = async (file) => {
    const parsed = JSON.parse(await file.text());
    const data = Array.isArray(parsed) ? { format: 'newtablite', links: parsed } : parsed;
    if (!data || typeof data !== 'object') throw new Error('not a settings object');
    const format = detectImportFormat(data);
    pendingImportPlan = { file, data, format, mappings: describeImportMappings(data, format) };
    pendingImportFile = file;
    ensureImportPreviewStep(format);
    onboardingIndex = onboardingSteps.findIndex((step) => step.key === 'import-preview');
    renderOnboardingStep();
  };

  const addOnboardingImportPreview = () => {
    const extras = $('#onboardingExtras');
    if (!extras) return;
    const plan = pendingImportPlan;
    const list = document.createElement('ul');
    const mappings = plan?.mappings || [];
    if (!mappings.length) {
      const item = document.createElement('li');
      item.textContent = 'nothing recognized to map --> nothing';
      list.append(item);
    } else {
      for (const mapping of mappings) {
        const item = document.createElement('li');
        item.textContent = mapping;
        list.append(item);
      }
    }
    const choices = document.createElement('div');
    choices.className = 'onboarding-choices';
    const importButton = document.createElement('button');
    importButton.className = 'btn';
    importButton.type = 'button';
    importButton.textContent = 'Import';
    importButton.addEventListener('click', () => {
      if (managedImportDisabled()) {
        openManagedModal('AllowImportExport');
        return;
      }
      pendingImportFile = plan?.file || null;
      pendingImportPlan = null;
      removeOnboardingImportPreview();
      const finalIndex = onboardingSteps.findIndex((step) => step.key === 'final');
      onboardingIndex = finalIndex < 0 ? onboardingSteps.length - 1 : finalIndex;
      renderOnboardingStep();
    });
    const cancelButton = document.createElement('button');
    cancelButton.className = 'btn ghost';
    cancelButton.type = 'button';
    cancelButton.textContent = "This isn't it";
    cancelButton.addEventListener('click', () => {
      pendingImportPlan = null;
      pendingImportFile = null;
      removeOnboardingImportPreview();
      const importIndex = onboardingSteps.findIndex((step) => step.key === 'import');
      onboardingIndex = importIndex < 0 ? 0 : importIndex;
      renderOnboardingStep();
    });
    choices.append(importButton, cancelButton);
    extras.append(list, choices);
  };

  const addOnboardingMigrate = () => {
    const extras = $('#onboardingExtras');
    if (!extras) return;
    const choices = document.createElement('div');
    choices.className = 'onboarding-choices';
    for (const [label, yes] of [['Yes', true], ['No', false]]) {
      const button = document.createElement('button');
      button.className = 'btn';
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => {
        if (!yes) {
          onboardingIndex = onboardingSteps.findIndex((step) => step.key === 'final');
          renderOnboardingStep();
          return;
        }
        if (!onboardingSteps.some((step) => step.key === 'import')) {
          const finalIndex = onboardingSteps.findIndex((step) => step.key === 'final');
          const insertAt = finalIndex < 0 ? onboardingSteps.length : finalIndex;
          onboardingSteps.splice(insertAt, 0, {
            key: 'import',
            title: 'Shall we import?',
            body: 'Pick a settings file from another new tab extension and we will import the things that feel supported',
            extra: 'import',
          });
        }
        onboardingIndex = onboardingSteps.findIndex((step) => step.key === 'import');
        renderOnboardingStep();
      });
      choices.append(button);
    }
    extras.append(choices);
  };

  const closeOnboardingDock = () => {
    if (!onboardingOpenedDock) return;
    toggleTouchDock(false);
    onboardingOpenedDock = false;
  };

  const clearOnboardingClone = () => {
    document.querySelectorAll('.onboarding-clone').forEach((node) => node.remove());
    document.querySelectorAll('.onboarding-engine-dropdown').forEach((node) => node.remove());
    onboardingCloneEl = null;
    onboardingEngineMenuEl = null;
    restoreOnboardingSource();
    closeOnboardingDock();
  };

  const moveOnboardingSpotlight = (step) => {
    const ring = $('#onboardingSpotlight');
    if (!ring) return;
    if (step?.settings) restoreOnboardingSource();
    clearOnboardingClone();
    let target = step?.target ? document.querySelector(step.target) : null;
    if (!isOnboardingVisible(target) && step?.fallback) {
      toggleTouchDock(true);
      onboardingOpenedDock = true;
      target = document.querySelector(step.fallback) || $('#touchDock');
    }
    const cloneIt = Boolean(step?.clone || onboardingOpenedDock);
    if (!isOnboardingVisible(target)) {
      ring.classList.remove('show');
      ring.hidden = true;
      return;
    }
    let ringTarget = target;
    if (step?.settings && step.focus) {
      const control = document.querySelector(step.focus);
      if (isOnboardingVisible(control)) ringTarget = control;
    }
    const measured = target.getBoundingClientRect();
    const measuredRing = (step?.settings && step.focusRange && onboardingRangeRect(step.focusRange))
      || ringTarget.getBoundingClientRect();
    if (step?.settings) {
      restoreOnboardingSource();
      onboardingHiddenSourceEl = target;
      target.style.opacity = '0';
    }
    const rect = step?.settings
      ? { left: window.innerWidth - measured.width, top: 0, width: measured.width, height: measured.height }
      : { left: measured.left, top: measured.top, width: measured.width, height: measured.height };
    const ringRect = step?.settings
      ? {
          left: rect.left + (measuredRing.left - measured.left),
          top: rect.top + (measuredRing.top - measured.top),
          width: measuredRing.width,
          height: measuredRing.height,
        }
      : rect;
    const pad = 8;
    if (cloneIt) {
      const clone = target.cloneNode(true);
      clone.removeAttribute('id');
      clone.querySelectorAll('[id]').forEach((node) => {
        node.dataset.onboardId = node.id;
        node.removeAttribute('id');
      });
      clone.classList.add('onboarding-clone');
      const animateClone = Boolean(step?.settings && !onboardingSettingsAnimated);
      if (animateClone) {
        clone.classList.add('animate-in');
        onboardingSettingsAnimated = true;
      }
      clone.setAttribute('aria-hidden', 'true');
      clone.style.visibility = 'visible';
      clone.style.opacity = '1';
      clone.style.left = `${rect.left}px`;
      clone.style.top = `${rect.top}px`;
      clone.style.width = `${rect.width}px`;
      clone.style.height = `${rect.height}px`;
      ($('#onboardingModal') || document.body).append(clone);
      if (animateClone) requestAnimationFrame(() => clone.classList.add('in'));
      onboardingCloneEl = clone;
      if (!step?.settings) {
        const syncStart = performance.now();
        const syncClone = () => {
          if (onboardingCloneEl !== clone) return;
          const live = target.getBoundingClientRect();
          clone.style.left = `${live.left}px`;
          clone.style.top = `${live.top}px`;
          clone.style.width = `${live.width}px`;
          clone.style.height = `${live.height}px`;
          if (performance.now() - syncStart < 250) requestAnimationFrame(syncClone);
        };
        requestAnimationFrame(syncClone);
      }
    }
    ring.hidden = false;
    ring.style.left = `${ringRect.left - pad}px`;
    ring.style.top = `${ringRect.top - pad}px`;
    ring.style.width = `${ringRect.width + pad * 2}px`;
    ring.style.height = `${ringRect.height + pad * 2}px`;
    if (step?.settings && step.focus) {
      const control = document.querySelector(step.focus);
      if (control && control.getClientRects().length) {
        if (!control.hasAttribute('tabindex')) control.tabIndex = -1;
        control.scrollIntoView({ block: isPhoneLike() ? 'start' : 'center', behavior: 'smooth' });
        control.focus({ preventScroll: true });
        if (onboardingCloneEl) {
          for (const selector of step.focusRange || [step.focus]) {
            const cloneSelector = selector.replace(/#([\w-]+)/g, '[data-onboard-id="$1"]');
            onboardingCloneEl.querySelector(cloneSelector)?.classList.add('onboarding-clone-focus');
          }
        }
        const followIndex = onboardingIndex;
        const followStart = performance.now();
        const followRing = () => {
          if (onboardingIndex !== followIndex) return;
          const panelNow = target.getBoundingClientRect();
          const controlNow = (step.focusRange && onboardingRangeRect(step.focusRange)) || control.getBoundingClientRect();
          if (onboardingCloneEl) onboardingCloneEl.scrollTop = target.scrollTop;
          ring.style.left = `${rect.left + controlNow.left - panelNow.left - pad}px`;
          ring.style.top = `${rect.top + controlNow.top - panelNow.top - pad}px`;
          ring.style.width = `${controlNow.width + pad * 2}px`;
          ring.style.height = `${controlNow.height + pad * 2}px`;
          if (performance.now() - followStart < 700) requestAnimationFrame(followRing);
        };
        requestAnimationFrame(followRing);
      }
    }
    ring.classList.remove('show');
    void ring.offsetWidth;
    requestAnimationFrame(() => ring.classList.add('show'));
  };

  const renderOnboardingStep = () => {
    const modal = $('#onboardingModal');
    if (!modal || modal.hidden) return;
    const step = onboardingSteps[onboardingIndex];
    if (!step) return;
    const card = $('.onboarding-card');
    if (card) {
      card.classList.toggle('at-right', step.position === 'right');
      card.classList.toggle('at-left', step.position === 'left');
      card.classList.toggle('at-left-bottom', step.position === 'left-bottom');
      card.classList.toggle('at-top', step.position === 'top');
      card.classList.toggle('import-scroll', step.extra === 'import' || step.extra === 'import-preview');
    }
    if (onboardingSettingsOpen && !step.settings) {
      closeSettings();
      onboardingSettingsOpen = false;
      restoreOnboardingSource();
    }
    if (step.settings) {
      settingsTab = step.settings;
      if (!onboardingSettingsOpen) {
        openSettings();
        onboardingSettingsOpen = true;
      }
      showSettingsTab(step.settings);
    }
    const title = $('#onboardingTitle');
    if (title) title.textContent = step.title;
    setOnboardingBody(step.key === 'final' && pendingImportFile
      ? `${step.body}\nHit done to apply your import and refresh the tab`
      : step.body);
    const extras = $('#onboardingExtras');
    if (extras) extras.textContent = '';
    const progress = $('#onboardingProgress');
    if (progress) {
      progress.textContent = '';
      onboardingSteps.forEach((_, index) => {
        const dot = document.createElement('span');
        dot.className = `onboarding-dot${index === onboardingIndex ? ' active' : ''}`;
        progress.append(dot);
      });
    }
    if (step.extra === 'migrate') addOnboardingMigrate();
    if (step.extra === 'import') addOnboardingList();
    if (step.extra === 'import-preview') addOnboardingImportPreview();
    const skip = $('#onboardingSkip');
    if (skip) skip.hidden = step.key !== 'welcome';
    const back = $('#onboardingBack');
    if (back) back.hidden = onboardingIndex === 0;
    const next = $('#onboardingNext');
    if (next) {
      next.hidden = step.extra === 'migrate' || step.extra === 'import-preview';
      next.textContent = step.extra === 'import'
        ? 'done'
        : step.action === 'settings'
          ? 'open settings'
          : onboardingIndex === onboardingSteps.length - 1
            ? 'done'
            : 'next';
    }
    $$('.onboarding-card .btn.onboarding-focus').forEach((button) => button.classList.remove('onboarding-focus'));
    const focusTarget = next && !next.hidden ? next : $('#onboardingExtras .onboarding-choices .btn');
    moveOnboardingSpotlight(step);
    if (step.extra === 'engines') {
      if (focusTarget) focusTarget.classList.add('onboarding-focus');
      openForcedEngineDropdown();
    } else if (focusTarget) {
      focusTarget.focus({ preventScroll: true });
    }
  };

  const finishOnboarding = (save = true) => {
    const modal = $('#onboardingModal');
    if (!modal || modal.hidden) return;
    clearInterval(onboardingDoodleTimer);
    onboardingDoodleTimer = 0;
    clearOnboardingClone();
    $$('.onboarding-card .btn.onboarding-focus').forEach((button) => button.classList.remove('onboarding-focus'));
    $('.onboarding-card')?.classList.remove('at-right', 'at-left', 'at-left-bottom', 'at-top');
    if (onboardingSettingsOpen) {
      closeSettings();
      onboardingSettingsOpen = false;
    }
    onboardingSettingsAnimated = false;
    modal.classList.remove('show');
    const spotlight = $('#onboardingSpotlight');
    if (spotlight) {
      spotlight.classList.remove('show');
      setTimeout(() => { spotlight.hidden = true; }, 180);
    }
    setTimeout(() => { modal.hidden = true; }, 180);
    if (debugTransient) {
      debugTransient = false;
      debugSeenSignature = activeDoodleSignature();
      save = false;
    }
    if (save) {
      state.onboardingDone = true;
      markOnboardingSeen();
      saveLight();
    }
  };

  const openOnboarding = () => {
    const modal = $('#onboardingModal');
    if (!modal || state.onboardingDone) return;
    onboardingSteps = buildOnboardingSteps();
    onboardingIndex = 0;
    onboardingSettingsOpen = false;
    onboardingSettingsAnimated = false;
    ensureDoodleOnboardingSteps();
    ensureManagedOnboardingSteps();
    modal.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => modal.classList.add('show')));
    renderOnboardingStep();
    clearInterval(onboardingDoodleTimer);
    onboardingDoodleTimer = setInterval(() => {
      if (ensureDoodleOnboardingSteps() || ensureManagedOnboardingSteps()) renderOnboardingStep();
    }, 1000);
  };

  const openManagedModal = (policyName = '') => {
    const modal = $('#managedModal');
    if (!modal) return;
    const label = managedOrgLabel();
    const title = $('#managedModalTitle');
    const body = $('#managedModalBody');
    if (title) title.textContent = `Managed by ${label}`;
    if (body) {
      body.textContent = policyName === 'BookmarksList'
        ? `Bookmarks are managed by ${label}, so they cannot be changed here`
        : `This setting is managed by ${label}, so it cannot be changed here`;
    }
    modal.hidden = false;
    void modal.offsetWidth;
    requestAnimationFrame(() => modal.classList.add('show'));
  };

  const closeManagedModal = () => {
    const modal = $('#managedModal');
    if (!modal || modal.hidden) return;
    modal.classList.remove('show');
    setTimeout(() => { modal.hidden = true; }, 180);
  };

  const managedTarget = (event) => event.target instanceof Element
    ? event.target.closest('[data-managed-policy]')
    : null;

  const managedClickGuard = (event) => {
    const target = managedTarget(event);
    if (!target) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    openManagedModal(target.dataset.managedPolicy || '');
  };

  const managedPointerGuard = (event) => {
    const target = managedTarget(event);
    if (!target) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    openManagedModal(target.dataset.managedPolicy || '');
  };

  const managedKeyGuard = (event) => {
    if (event.key === 'Tab' || event.key === 'Escape') return;
    const target = document.activeElement instanceof Element
      ? document.activeElement.closest('[data-managed-policy]')
      : null;
    if (!target) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.key === 'Enter' || event.key === ' ' || event.key.startsWith('Arrow')) {
      openManagedModal(target.dataset.managedPolicy || '');
    }
  };

  const managedChangeGuard = (event) => {
    const target = managedTarget(event);
    if (!target) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    reapplyManagedSettings();
    syncUI();
    openManagedModal(target.dataset.managedPolicy || '');
  };

  document.addEventListener('pointerdown', managedPointerGuard, true);
  document.addEventListener('mousedown', managedPointerGuard, true);
  document.addEventListener('click', managedClickGuard, true);
  document.addEventListener('keydown', managedKeyGuard, true);
  document.addEventListener('change', managedChangeGuard, true);
  document.addEventListener('input', managedChangeGuard, true);

  const RESET_THEME_VARS = [
    '--font-syne', '--font-mono', '--font-body', '--font-display',
    '--bg', '--bg-alt', '--border', '--border-hi', '--text', '--text-muted', '--text-dim',
    '--pink', '--pink-mid', '--blue', '--blue-alt', '--mint', '--mint-dim',
    '--purple', '--yellow', '--cream', '--grey', '--amber',
    '--radius', '--radius-sm', '--scrim-rgb', '--dim', '--blur',
    '--date-color', '--date-accent', '--date-chip-rgb',
    '--panel', '--panel-strong', '--shadow',
  ];

  const RESET_THEME_PROPS = [
    'color', 'background-color', 'background-image', 'background-position',
    'background-size', 'background-repeat', 'background-clip', 'background-origin',
    'border-color', 'border-top-color', 'border-right-color', 'border-bottom-color',
    'border-left-color', 'border-width', 'border-style', 'border-radius',
    'box-shadow', 'font-family', 'font-size', 'font-weight', 'font-style',
    'font-stretch', 'font-feature-settings', 'font-kerning', 'font-variant',
    'letter-spacing', 'word-spacing', 'line-height', 'text-transform',
    'text-decoration-line', 'text-decoration-color', 'text-shadow',
    'width', 'min-width', 'max-width', 'height', 'min-height', 'max-height',
    'box-sizing', 'padding', 'padding-top', 'padding-right', 'padding-bottom',
    'padding-left', 'margin', 'margin-top', 'margin-right', 'margin-bottom',
    'margin-left', 'gap', 'row-gap', 'column-gap', 'justify-content', 'align-items',
    'align-self', 'flex', 'flex-grow', 'flex-shrink', 'flex-basis',
    'filter', 'backdrop-filter', 'caret-color', 'accent-color',
  ];

  let resetFrozenStyles = [];
  let rebootFrozenStyles = [];
  let frozenFontStyle = null;

  const unfreezeTheme = (stored) => {
    for (const { el, original } of stored) {
      if (original) el.setAttribute('style', original);
      else el.removeAttribute('style');
    }
    return [];
  };

  const freezeTheme = (root, stored) => {
    const previous = unfreezeTheme(stored);
    if (!root) return previous;
    const elements = [root, ...root.querySelectorAll('*')];
    const originals = elements.map((el) => ({ el, original: el.getAttribute('style') || '' }));
    const rootStyle = getComputedStyle(document.documentElement);
    for (const name of RESET_THEME_VARS) {
      const value = rootStyle.getPropertyValue(name).trim();
      if (value) root.style.setProperty(name, value, 'important');
    }
    const colorScheme = rootStyle.getPropertyValue('color-scheme').trim();
    if (colorScheme) root.style.setProperty('color-scheme', colorScheme, 'important');
    for (const { el } of originals) {
      const computed = getComputedStyle(el);
      for (const prop of RESET_THEME_PROPS) {
        const value = computed.getPropertyValue(prop);
        if (value) el.style.setProperty(prop, value, 'important');
      }
    }
    return originals;
  };

  const FREEZE_AT_RULES = [
    '@import', '@font-face', '@font-palette-values', '@counter-style',
    '@property', '@color-profile', '@keyframes', '@-webkit-keyframes',
  ];

  const collectFrozenAtRules = (css) => {
    const rules = [];
    let cursor = 0;
    while (cursor < css.length) {
      const start = css.indexOf('@', cursor);
      if (start < 0) break;
      const nameMatch = /^@[a-z-]+/i.exec(css.slice(start));
      const name = nameMatch ? nameMatch[0].toLowerCase() : '';
      if (!FREEZE_AT_RULES.includes(name)) {
        cursor = start + 1;
        continue;
      }
      let end = start;
      let depth = 0;
      let inBlock = false;
      for (; end < css.length; end += 1) {
        const char = css[end];
        if (char === '{') {
          depth += 1;
          inBlock = true;
        } else if (char === '}') {
          depth -= 1;
          if (inBlock && depth === 0) {
            end += 1;
            break;
          }
        } else if (!inBlock && char === ';') {
          end += 1;
          break;
        }
      }
      const rule = css.slice(start, end).trim();
      if (rule) rules.push(rule);
      cursor = Math.max(end, start + 1);
    }
    return rules;
  };

  const freezeCustomFonts = () => {
    frozenFontStyle?.remove();
    frozenFontStyle = null;
    const customCss = document.getElementById('customStyle')?.textContent || '';
    const rules = collectFrozenAtRules(customCss);
    if (!rules.length) return;
    frozenFontStyle = document.createElement('style');
    frozenFontStyle.id = 'frozenThemeFonts';
    frozenFontStyle.textContent = rules.join('\n');
    document.head.append(frozenFontStyle);
  };

  const openResetModal = () => {
    if (managedCanDelete === false) {
      openManagedModal('CanDeleteSettings');
      return;
    }
    const modal = $('#resetModal');
    if (!modal) return;
    modal.hidden = false;
    void modal.offsetWidth;
    resetFrozenStyles = freezeTheme(modal, resetFrozenStyles);
    requestAnimationFrame(() => modal.classList.add('show'));
  };

  const closeResetModal = () => {
    const modal = $('#resetModal');
    if (!modal || modal.hidden) return;
    modal.classList.remove('show');
    setTimeout(() => { modal.hidden = true; }, 180);
  };

  const fadeOutDoodleAudio = (duration = 6000) => {
    const sounds = Array.from(activeAudio).filter((audio) => !audio.paused && audio.volume > 0);
    if (!sounds.length) return;
    const volumes = sounds.map((audio) => audio.volume);
    const startedAt = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - startedAt) / duration);
      const left = 1 - progress * progress * (3 - 2 * progress);
      sounds.forEach((audio, index) => { audio.volume = Math.max(0, volumes[index] * left); });
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        sounds.forEach((audio) => {
          audio.pause();
          audio.currentTime = 0;
          activeAudio.delete(audio);
        });
      }
    };
    requestAnimationFrame(step);
  };

  const startReboot = () => {
    const overlay = $('#rebootOverlay');
    const count = $('#rebootCountdown');
    const unit = $('#rebootUnit');
    if (!overlay || !count) return;
    let remaining = 10;
    const renderCountdown = () => {
      const shown = Math.max(0, remaining);
      count.textContent = String(shown);
      if (unit) unit.textContent = shown === 1 ? 'second' : 'seconds';
    };
    renderCountdown();
    freezeCustomFonts();
    rebootFrozenStyles = freezeTheme(overlay, rebootFrozenStyles);
    overlay.hidden = false;
    const timer = setInterval(() => {
      remaining -= 1;
      renderCountdown();
      if (remaining <= 0) {
        clearInterval(timer);
        location.reload();
      }
    }, 1000);
    $('#rebootNow')?.addEventListener('click', () => {
      clearInterval(timer);
      location.reload();
    }, { once: true });
  };

  const applyResetAfterFade = () => new Promise((resolve) => {
    const overlay = $('#rebootOverlay');
    if (!overlay) {
      resolve();
      return;
    }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      overlay.removeEventListener('animationend', finish);
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(finish, 450);
    overlay.addEventListener('animationend', finish, { once: true });
  });

  const performReset = async () => {
    if (managedCanDelete === false) {
      openManagedModal('CanDeleteSettings');
      return;
    }
    if ($('#backupBeforeReset')?.checked && !exportSettings('eh')) return;
    fadeOutDoodleAudio();
    closeResetModal();
    startReboot();
    await applyResetAfterFade();
    closeSettings();
    finishOnboarding(false);
    await ext.storage.local.clear();
    state = { ...DEFAULTS };
    reapplyManagedSettings();
    applyAppearance();
    applyTheme();
    syncUI();
  };

  const scheduleIdle = (task) => new Promise((resolve) => {
    const run = async () => {
      try {
        await task();
      } catch {}
      resolve();
    };
    if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 1500 });
    else setTimeout(run, 0);
  });

  const boot = async () => {
    state = await loadState();
    if (!redlibLocked() && state.useRedlib && normalizeRedlibUrl(state.redlibUrl)) {
      installUserAgentRule(normalizeRedlibUrl(state.redlibUrl));
    }
    applyAppearance();
    applyTheme();
    const schemeQuery = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (schemeQuery) {
      const onSchemeChange = () => {
        if (state.followSystemTheme) applyTheme();
      };
      if (schemeQuery.addEventListener) schemeQuery.addEventListener('change', onSchemeChange);
      else if (schemeQuery.addListener) schemeQuery.addListener(onSchemeChange);
    }
    setInterval(() => {
      if (state.autoTimeTheme) applyTheme();
    }, 60000);
    renderClockTick();
    setInterval(() => {
      renderClockTick();
      window.MEW_SEASONAL?.tick?.();
      syncDoodleDock();
      tryFeatureOnboarding();
    }, 1000);
    document.addEventListener('mousemove', () => tryFeatureOnboarding(true), { passive: true });
    document.addEventListener('pointerdown', () => tryFeatureOnboarding(true), { passive: true });
    document.addEventListener('visibilitychange', () => tryFeatureOnboarding());
    window.addEventListener('focus', () => tryFeatureOnboarding());
    const bgReady = scheduleIdle(() => resolveBackground({ silent: true }));
    window.addEventListener('resize', queueDateTone);
    if (document.fonts?.ready?.then) document.fonts.ready.then(queueDateTone).catch(() => {});
    const quality = ['low', 'normal', 'full'].includes(state.doodleQuality) ? state.doodleQuality : 'full';
    window.MEW_DOODLE_QUALITY = quality;
    window.MEW_DOODLE_MUSIC = !state.muteDoodleMusic;
    window.MEW_LOW_END = quality === 'low';
    window.MEW_MID_END = quality === 'normal';
    startSeasonalDoodles();
    syncDoodleDock();
    if (!Array.isArray(state.bookmarks)) state.bookmarks = [];
    loadFaviconCache().catch(() => {});
    setupSearch();
    setupSettings();
    setupBookmarks();
    setupBookmarkHold();
    setupShortcuts();
    setupTouchDock();
    setupGestures();
    setupShuffle();
    for (const query of [phoneQuery, coarseQuery, anyCoarseQuery, noHoverQuery]) {
      query?.addEventListener?.('change', syncDeviceSettings);
    }
    const recentReady = scheduleIdle(() => refreshRecentSites());
    populateDoodlePick();
    populateDoodleDates();
    applyAboutInfo();
    showSettingsTab(settingsTab);

    syncUI();
    updatePoolInfo();
    document.body.classList.add('fallback');
    setTimeout(() => {
      if (state.onboardingDone) tryFeatureOnboarding();
      else openOnboarding();
    }, 350);
    await Promise.allSettled([bgReady, recentReady]);
  };

  boot();
})();