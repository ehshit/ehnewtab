(function () {
  const BASE = '/assets/seasonal/newyear/';
  const QUALITY = window.MEW_DOODLE_QUALITY || 'full';
  const MUSIC = window.MEW_DOODLE_MUSIC !== false;
  const LOW_END = QUALITY === 'low';
  const MID_END = QUALITY === 'normal';
  const _t = (key, vars, fallback) => window.i18n ? (window.i18n.t(key, vars) || fallback) : fallback;

  function isSnowSeason(d) {
    return (d.getMonth() === 11) ||
           (d.getMonth() === 0  && d.getDate() <= 4);
  }

  function isNewYear(d) {
    return d.getMonth() === 0 && d.getDate() === 1;
  }

  function isCountdownVisible(d) {
    return (d.getMonth() === 11 && d.getDate() >= 23) ||
           (d.getMonth() === 0  && d.getDate() <= 4);
  }

  function getNextNewYear(d) {
    return new Date(d.getFullYear() + 1, 0, 1);
  }

  function dateKey(d) {
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  }

  let _xmasResizeTimer = null;
  let _xmasResizeBound = false;
  let _hatClockObserver = null;
  let _hatWaitObserver = null;

  function initLights() {
    if (LOW_END) return;
    const colors = ['#ff3b3b','#ffdd00','#3bff6e','#3bb5ff','#ff3bff','#ff8c00'];

    const build = () => {
      const count = Math.max(1, Math.ceil(window.innerWidth / 30));
      const topbar = document.querySelector('.topbar');
      const topOffset = document.documentElement.dataset.theme === 'material2' && topbar
        ? Math.round(topbar.getBoundingClientRect().height)
        : 0;

      const oldUl = document.getElementById('xmas-lights');
      if (oldUl) oldUl.remove();
      const oldStyle = document.getElementById('xmas-lights-style');
      if (oldStyle) oldStyle.remove();

      const style = document.createElement('style');
      style.id = 'xmas-lights-style';
      style.textContent = `
        #xmas-lights{
          position:fixed; top:${topOffset}px; left:0; right:0;
          display:grid;
          grid-template-columns:repeat(${count}, 1fr);
          z-index:9100;
          pointer-events:none;
          margin:0; padding:0; list-style:none;
          box-sizing:border-box;
          height:22px;
          overflow:hidden;
        }
        #xmas-lights li{
          position:relative;
          margin:0; padding:0;
          height:22px;
          list-style:none;
        }
        #xmas-lights li::before{
          content:'';
          position:absolute;
          top:0;
          left:50%;
          transform:translateX(-50%);
          width:2px;
          height:10px;
          background:#555;
        }
        #xmas-lights li span{
          position:absolute;
          top:6px;
          left:50%;
          transform:translateX(-50%);
          display:block;
          width:12px;
          height:16px;
          border-radius:50% 50% 50% 50%/60% 60% 40% 40%;
          ${MID_END ? '' : 'animation:xglow 1.5s infinite alternate;'}
        }
        @keyframes xglow{
          from{filter:brightness(0.7);}
          to{filter:brightness(1.4) drop-shadow(0 0 5px currentColor);}
        }
      `;
      document.head.appendChild(style);

      const ul = document.createElement('ul');
      ul.id = 'xmas-lights';
      for (let i = 0; i < count; i++) {
        const li = document.createElement('li');
        const span = document.createElement('span');
        const color = colors[i % colors.length];
        span.style.cssText = `background:${color};color:${color};${MID_END ? '' : `animation-delay:${(i * 0.15) % 1.5}s`}`;
        li.appendChild(span);
        ul.appendChild(li);
      }
      document.body.prepend(ul);
    };

    build();

    if (_xmasResizeBound) return;
    _xmasResizeBound = true;
    window.addEventListener('resize', () => {
      clearTimeout(_xmasResizeTimer);
      _xmasResizeTimer = setTimeout(build, 80);
    });
    window.addEventListener('mew-layout-change', build);
  }

  let _snowMusic = null;

  function initSnowMusic(d) {
    if (!MUSIC) return;
    const track = isNewYear(d) ? 'themejan1.mp3'
      : (Math.random() < 0.12 ? 'themealt2.mp3' : 'theme.mp3');
    _snowMusic = new Audio(BASE + track);
    _snowMusic.loop = true;
    _snowMusic.volume = 0.5;
    const ac = new AbortController();
    const unlock = () => { _snowMusic.play().catch(() => {}); ac.abort(); };
    document.addEventListener('click',   unlock, { signal: ac.signal });
    document.addEventListener('keydown', unlock, { signal: ac.signal });
  }

  function initSnow(d) {
    if (LOW_END) return;
    const script = document.createElement('script');
    script.src = '/assets/seasonal/snowflakes.js';
    script.onload = () => {
      new Snowflakes({
        color: '#ffffff', count: MID_END ? 24 : 60,
        minSize: MID_END ? 7 : 8, maxSize: MID_END ? 16 : 22,
        speed: MID_END ? 1 : 1.2, wind: !MID_END,
        rotation: !MID_END, minOpacity: 0.4,
        maxOpacity: 0.9, zIndex: 8000,
      });
      initSnowMusic(d);
    };
    document.head.appendChild(script);
  }

  function triggerNewYear(strip, year) {
    if (_snowMusic) { _snowMusic.pause(); _snowMusic.currentTime = 0; }

    const sfx = new Audio(BASE + 'happynewyear.mp3');
    localStorage.setItem('ny_celebrated', String(year));

    const overlay = document.createElement('div');
    Object.assign(overlay.style, {
      position: 'fixed', top: '0', left: '0',
      width: '100vw', height: '100vh',
      zIndex: '99999', pointerEvents: 'none', overflow: 'hidden',
    });
    document.body.appendChild(overlay);

    const showGifs = () => {
      const count = LOW_END ? 0 : MID_END ? 4 : 18;
      for (let i = 0; i < count; i++) {
        const img = document.createElement('img');
        img.src = QUALITY === 'full'
          ? BASE + 'happynewyear.gif?t=' + Date.now() + i
          : BASE + 'happynewyear.gif';
        Object.assign(img.style, {
          position: 'fixed', width: '280px',
          left: Math.random() * (window.innerWidth - 280) + 'px',
          top:  Math.random() * (window.innerHeight - 80) + 'px',
          zIndex: '99999', pointerEvents: 'none',
        });
        overlay.appendChild(img);
      }
    };

    sfx.addEventListener('play', showGifs, { once: true });

    sfx.addEventListener('ended', () => {
      overlay.remove();
      if (strip) strip.innerHTML = `<span>${_t('christmas.message', { year }, `🎉 Happy New Year ${year}!`)}</span>`;
      if (MUSIC) {
        const jan1music = new Audio(BASE + 'themejan1.mp3');
        jan1music.loop = true; jan1music.volume = 0.5;
        jan1music.play().catch(() => {});
        _snowMusic = jan1music;
      }
    }, { once: true });

    sfx.play().catch(() => {
      overlay.remove();
      if (strip) strip.innerHTML = `<span>${_t('christmas.message', { year }, `🎉 Happy New Year ${year}!`)}</span>`;
    });
  }

  function initStrip(d) {
    const installBox = document.querySelector('.install-box');
    const search = document.querySelector('.search');
    const shell = document.querySelector('.shell');
    if (!installBox && !search && !shell) return;

    const strip = document.createElement('div');
    strip.id = 'ny-strip';
    Object.assign(strip.style, {
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      gap: '0.75rem', marginTop: '1.25rem', fontFamily: 'monospace',
      fontSize: '0.95rem', color: 'var(--date-color, var(--text-dim))', width: '100%',
    });
    if (installBox) installBox.after(strip);
    else if (search) search.insertAdjacentElement('afterend', strip);
    else shell.appendChild(strip);

    if (isNewYear(d)) {
      const year = d.getFullYear();
      const showGif = Math.random() < 0.5;
      strip.innerHTML = showGif
        ? `<img src="${BASE}happynewyear.gif" style="height:28px;vertical-align:middle;margin-right:4px;">`
        : `<span>${_t('christmas.message', { year }, `🎉 Happy New Year ${year}!`)}</span>`;
      return;
    }

    if (d.getMonth() === 11 && d.getDate() === 31) {
      const target = getNextNewYear(d);
      const clock = document.createElement('span');
      strip.appendChild(clock);
      let fired = false;
      function tick() {
        if (!strip.isConnected) return;
        const diff = target - (window.MEW_NOW ? window.MEW_NOW() : new Date());
        if (diff <= 0) { if (!fired) { fired = true; clock.textContent = _t('christmas.zero', null, '🎉 00:00:00'); triggerNewYear(strip, target.getFullYear()); } return; }
        const h = Math.floor(diff / 3600000), m = Math.floor((diff % 3600000) / 60000), s = Math.floor((diff % 60000) / 1000);
        clock.textContent = '🎄 ' + String(h).padStart(2,'0') + ':' + String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0');
        setTimeout(tick, LOW_END ? 1000 : 500);
      }
      tick(); return;
    }

    if (d.getMonth() === 11 && d.getDate() >= 23) {
      const target = getNextNewYear(d);
      const clock = document.createElement('span');
      strip.appendChild(clock);
      function tick() {
        if (!strip.isConnected) return;
        const diff = target - (window.MEW_NOW ? window.MEW_NOW() : new Date());
        if (diff <= 0) { clock.textContent = _t('christmas.hny', null, '🎉 Happy New Year!'); return; }
        const days = Math.floor(diff / 86400000);
        const h = Math.floor((diff % 86400000) / 3600000), m = Math.floor((diff % 3600000) / 60000), s = Math.floor((diff % 60000) / 1000);
        clock.textContent = days > 0
          ? `🎄 ${days}d ${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`
          : `🎄 ${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
        setTimeout(tick, LOW_END ? 1000 : 500);
      }
      tick(); return;
    }

    strip.innerHTML = `<span>${_t('christmas.coming', null, "🎄 new year's coming...")}</span>`;
  }

function initTree() {
    if (document.getElementById('xmas-tree')) return;

    const style = document.createElement('style');
    style.id = 'xmas-tree-style';
    style.textContent = `
      #xmas-tree{
        position:fixed; right:12px; bottom:8px;
        width:170px; height:auto;
        z-index:9000; pointer-events:none;
        transform-origin:bottom center;
        ${LOW_END ? '' : 'animation:xtsway 6s ease-in-out infinite;'}
        ${LOW_END || MID_END ? '' : 'filter:drop-shadow(0 10px 14px rgba(0,0,0,0.35));'}
      }
      #xmas-tree img{ display:block; width:100%; height:auto; }
      @keyframes xtsway{ 0%,100%{transform:rotate(-1deg);} 50%{transform:rotate(1deg);} }
      @media (prefers-reduced-motion: reduce){
        #xmas-tree{ animation:none; }
      }
    `;
    document.head.appendChild(style);

    const tree = document.createElement('div');
    tree.id = 'xmas-tree';
    tree.setAttribute('aria-hidden', 'true');
    const img = document.createElement('img');
    img.src = BASE + 'animated-tree.svg';
    img.alt = '';
    tree.appendChild(img);
    document.body.appendChild(tree);
  }

  function initShat() {
    if (document.getElementById('xmas-shat')) return;
    const block = document.querySelector('.clock-block');
    if (!block) return;
    if (getComputedStyle(block).position === 'static') block.style.position = 'relative';
    document.body.classList.add('has-xmas-hat');

    const img = document.createElement('img');
    img.id = 'xmas-shat';
    img.src = '/img/shat.png';
    img.alt = '';
    Object.assign(img.style, {
      position: 'absolute',
      left: '0',
      top: '0',
      pointerEvents: 'none',
      zIndex: '9000',
      width: 'clamp(48px, 5.5vw, 78px)',
      height: 'auto',
      transform: 'translate(-50%, -100%)',
      filter: LOW_END || MID_END ? 'none' : 'drop-shadow(0 10px 18px rgba(0, 0, 0, 0.35))',
    });
    img.addEventListener('load', positionHat, { once: true });
    block.appendChild(img);

    function positionHat() {
      const hour = document.querySelector('.clock .hour') || document.querySelector('.clock');
      if (!hour) return false;
      const blockRect = block.getBoundingClientRect();
      const hourRect = hour.getBoundingClientRect();
      const style = getComputedStyle(hour);
      const fontSize = parseFloat(style.fontSize) || hourRect.height || 60;
      const lineHeight = style.lineHeight === 'normal' ? fontSize * 1.2 : (parseFloat(style.lineHeight) || fontSize * 1.2);
      const letterSpacing = parseFloat(style.letterSpacing) || 0;
      const bias = letterSpacing < 0 ? letterSpacing * 0.25 : 0;
      let centerX = hourRect.left - blockRect.left + hourRect.width / 2 + bias;
      let glyphTop = hourRect.top + Math.max(0, (lineHeight - fontSize) * 0.5 + fontSize * 0.91);
      let customAnchor = false;
      const hatW = Math.round(Math.max(fontSize * 0.86, 40));
      const walker = document.createTreeWalker(hour, NodeFilter.SHOW_TEXT);
      let text = null;
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (node.textContent && node.textContent.trim()) {
          text = node;
          break;
        }
      }
      if (text) {
        const char = Array.from(text.textContent).find((item) => item.trim()) || '0';
        const index = Math.max(0, text.textContent.indexOf(char));
        const range = document.createRange();
        range.setStart(text, index);
        range.setEnd(text, index + 1);
        const digitRect = range.getBoundingClientRect();
        if (digitRect.width > 0) {
          const customCssActive = document.documentElement.dataset.theme === 'custom'
            && Boolean((document.getElementById('customStyle')?.textContent || '').trim());
          if (customCssActive) {
            customAnchor = true;
            centerX = digitRect.left - blockRect.left + digitRect.width / 2;
            glyphTop = digitRect.top;
            const context = document.createElement('canvas').getContext('2d');
            if (context) {
              context.font = `${style.fontStyle} ${style.fontWeight} ${fontSize}px ${style.fontFamily}`;
              const metrics = context.measureText(char);
              const fontAscent = metrics.fontBoundingBoxAscent || fontSize * 0.8;
              const fontDescent = metrics.fontBoundingBoxDescent || fontSize * 0.2;
              const actualAscent = metrics.actualBoundingBoxAscent || fontAscent * 0.86;
              const actualLeft = metrics.actualBoundingBoxLeft || 0;
              const actualRight = metrics.actualBoundingBoxRight || metrics.width || fontSize * 0.6;
              const advance = (metrics.width || fontSize * 0.6) + letterSpacing;
              const scaleX = advance > 0 ? Math.max(0.25, Math.min(4, digitRect.width / advance)) : 1;
              const fontHeight = fontAscent + fontDescent;
              const scaleY = fontHeight > 0 ? Math.max(0.25, Math.min(4, digitRect.height / fontHeight)) : 1;
              const inkLeft = digitRect.left - actualLeft * scaleX;
              const inkRight = digitRect.left + actualRight * scaleX;
              const baseline = digitRect.top + fontAscent * scaleY;
              const inkTop = baseline - actualAscent * scaleY;
              centerX = (inkLeft + inkRight) / 2 - blockRect.left;
              if (inkTop > hourRect.top - fontSize * scaleY && inkTop < hourRect.bottom + fontSize * scaleY) glyphTop = inkTop;
            }
          } else {
            centerX = digitRect.left - blockRect.left + digitRect.width / 2 - fontSize * 0.15;
          }
        }
      }
      const brimGap = customAnchor ? 0 : hatW * (29 / 512);
      let top = glyphTop - blockRect.top + brimGap;
      if (document.documentElement.dataset.theme === 'material2') {
        const shell = document.querySelector('.shell');
        if (shell) {
          const shellRect = shell.getBoundingClientRect();
          const shellPadTop = parseFloat(getComputedStyle(shell).paddingTop) || 0;
          top = Math.max(top, shellRect.top + shellPadTop - blockRect.top);
        }
      }
      img.style.width = hatW + 'px';
      img.style.left = centerX + 'px';
      img.style.top = top + 'px';
      img.style.transform = customAnchor ? 'translate(-74.3%, -49%)' : 'translate(-50%, -100%)';
      return true;
    }

    const clockEl = document.querySelector('.clock');
    window.addEventListener('resize', positionHat);
    window.addEventListener('mew-layout-change', () => requestAnimationFrame(positionHat));
    if (document.fonts?.ready?.then) {
      document.fonts.ready.then(() => requestAnimationFrame(positionHat)).catch(() => {});
    }
    const watchClock = () => {
      if (!clockEl) return;
      if (QUALITY === 'full') {
        if (!_hatClockObserver) {
          _hatClockObserver = new MutationObserver(positionHat);
          _hatClockObserver.observe(clockEl, { childList: true, subtree: true });
        }
      } else if (!positionHat() && !_hatWaitObserver) {
        _hatWaitObserver = new MutationObserver(() => {
          if (positionHat()) {
            _hatWaitObserver.disconnect();
            _hatWaitObserver = null;
          }
        });
        _hatWaitObserver.observe(clockEl, { childList: true, subtree: true });
      }
    };
    img.addEventListener('load', watchClock, { once: true });
    if (img.complete) watchClock();
  }

  function refreshStrip(d) {
    const old = document.getElementById('ny-strip');
    if (old) old.remove();
    if (isSnowSeason(d) || isCountdownVisible(d)) initStrip(d);
  }

  function run(d) {
    initLights();
    initTree();
    initShat();
    if (isSnowSeason(d)) initSnow(d);
    refreshStrip(d);
    let lastDay = dateKey(d);
    setInterval(() => {
      const current = window.MEW_NOW ? window.MEW_NOW() : new Date();
      const key = dateKey(current);
      if (key === lastDay) return;
      lastDay = key;
      refreshStrip(current);
    }, 1000);
  }

  const now = window.MEW_FORCE_DATE ? new Date(window.MEW_FORCE_DATE) : new Date();
  if (isSnowSeason(now) || isCountdownVisible(now)) run(now);

})();