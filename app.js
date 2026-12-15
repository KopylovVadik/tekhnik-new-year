(() => {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // На iPhone без этого не срабатывает :active у кнопок (эффект нажатия).
  document.addEventListener('touchstart', () => {}, { passive: true });

  /* ================= Снег ================= */

  function initSnow() {
    const canvas = $('#snow');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let flakes = [];
    let last = 0;
    let running = true;

    const makeFlake = (anywhere) => {
      const r = Math.pow(Math.random(), 2) * 2.3 + 0.6;
      return {
        x: Math.random() * w,
        y: anywhere ? Math.random() * h : -r * 2,
        r,
        vy: (14 + r * 14 + Math.random() * 10) * (reduceMotion ? 0.35 : 1),
        sway: 8 + Math.random() * 22,
        freq: 0.35 + Math.random() * 0.8,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.3 + Math.random() * 0.6,
      };
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const nw = Math.round(rect.width);
      const nh = Math.round(rect.height);
      // На iPhone высота «прыгает» при скрытии адресной строки: не пересоздаём холст по мелочам.
      if (flakes.length && nw === w && Math.abs(nh - h) < 160) return;
      w = nw;
      h = nh;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const target = Math.round(Math.max(40, Math.min(140, (w * h) / 6500)) * (reduceMotion ? 0.4 : 1));
      while (flakes.length < target) flakes.push(makeFlake(true));
      flakes.length = target;
    };

    const frame = (t) => {
      if (!running) return;
      const dt = last ? Math.min((t - last) / 1000, 0.05) : 0;
      last = t;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#ffffff';
      for (const f of flakes) {
        f.y += f.vy * dt;
        f.phase += f.freq * dt;
        if (f.y - f.r > h) {
          f.y = -f.r * 2;
          f.x = Math.random() * w;
        }
        const x = f.x + Math.sin(f.phase) * f.sway;
        ctx.globalAlpha = f.alpha;
        ctx.beginPath();
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      requestAnimationFrame(frame);
    };

    resize();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', () => {
      running = !document.hidden;
      if (running) {
        last = 0;
        requestAnimationFrame(frame);
      }
    });
    requestAnimationFrame(frame);
  }

  /* ================= Гирлянда ================= */

  function initGarland() {
    const host = $('#garland');
    const width = host.getBoundingClientRect().width || window.innerWidth;
    const sags = width > 720 ? 3 : 2;
    const depth = 20;
    const bulbs = Math.max(14, Math.min(34, Math.round(width / 30)));
    const colors = ['#f5d48b', '#ff5a5f', '#4fd1a0', '#7cc4ff', '#ffb35c'];

    let path = 'M0,2';
    for (let i = 0; i < sags; i++) {
      const x0 = (100 / sags) * i;
      const x1 = (100 / sags) * (i + 1);
      path += ` Q${(x0 + x1) / 2},${2 + depth * 2} ${x1},2`;
    }
    host.innerHTML =
      `<svg viewBox="0 0 100 34" preserveAspectRatio="none">` +
      `<path d="${path}" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.5" vector-effect="non-scaling-stroke"/>` +
      `</svg>`;

    for (let k = 0; k < bulbs; k++) {
      const x = (k + 0.5) / bulbs;
      const u = (x * sags) % 1;
      const y = 2 + depth * 4 * u * (1 - u);
      const b = document.createElement('span');
      b.className = 'bulb';
      b.style.left = `${x * 100}%`;
      b.style.top = `${y + 1}px`;
      b.style.setProperty('--c', colors[k % colors.length]);
      b.style.setProperty('--t', `${1.6 + Math.random() * 1.6}s`);
      b.style.setProperty('--delay', `${-Math.random() * 3}s`);
      host.appendChild(b);
    }
  }

  /* ================= Отсчёт до Нового года ================= */

  function plural(n, one, few, many) {
    const m10 = n % 10;
    const m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  }

  function initCountdown() {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const newYear = new Date(now.getFullYear() + 1, 0, 1);
    const days = Math.round((newYear - today) / 86400000);

    let text;
    if (now.getMonth() === 0 && now.getDate() <= 10) text = '🥂 С Новым годом!';
    else if (days === 1) text = '🥂 Новый год уже этой ночью!';
    else text = `🎄 До Нового года ${days} ${plural(days, 'день', 'дня', 'дней')}`;
    $('#countdown').textContent = text;
  }

  /* ================= Плейлист ================= */

  // Сколько ждать YouTube, прежде чем показать сообщение об ошибке.
  const LOAD_TIMEOUT = 15000;
  const TITLE_CACHE_KEY = 'tekhnik-ny-titles-v1';
  const DESKTOP = window.matchMedia('(min-width: 960px)');

  const playerCard = $('#playerCard');
  const listEl = $('#videos');
  const prevBtn = $('#prevBtn');
  const nextBtn = $('#nextBtn');

  let player = null;
  let ids = [];
  let loaded = false;
  let failed = false;
  let loadTimer = 0;
  let tapTimer = 0;
  let currentIndex = -1;
  let isPlaying = false;
  let lastState = -1;
  let titles = {};

  try {
    titles = JSON.parse(localStorage.getItem(TITLE_CACHE_KEY) || '{}') || {};
  } catch (err) {
    titles = {};
  }

  function saveTitles() {
    try {
      localStorage.setItem(TITLE_CACHE_KEY, JSON.stringify(titles));
    } catch (err) {
      /* приватный режим: просто не кэшируем */
    }
  }

  // Принимает и ссылку на плейлист, и голый ID.
  function parsePlaylistId(value) {
    const s = String(value || '').trim();
    const m = s.match(/[?&]list=([\w-]+)/);
    if (m) return m[1];
    return /^[\w-]{10,}$/.test(s) ? s : null;
  }

  function renderTitle(title) {
    // последние три слова выделяем золотым курсивом, как в шапке по умолчанию
    const h1 = $('#title');
    const words = String(title).trim().split(/\s+/);
    const cut = Math.max(1, words.length - 3);
    h1.textContent = `${words.slice(0, cut).join(' ')} `;
    const em = document.createElement('em');
    em.textContent = words.slice(cut).join(' ');
    h1.appendChild(em);
  }

  function fail() {
    if (loaded || failed) return;
    failed = true;
    clearTimeout(loadTimer);
    listEl.textContent = '';
    $('#count').textContent = '';
    $('#error').hidden = false;
    playerCard.classList.add('failed');
    const placeholder = $('#playerPlaceholder');
    if (player) {
      placeholder.classList.add('gone'); // ошибку покажет сам плеер YouTube
    } else {
      placeholder.classList.remove('gone');
      placeholder.textContent = 'YouTube не открылся';
    }
  }

  async function init() {
    let cfg = {};
    try {
      const res = await fetch('playlist.json', { cache: 'no-cache' });
      if (res.ok) cfg = await res.json();
    } catch (err) {
      console.error('Не удалось прочитать playlist.json:', err);
    }

    if (cfg.title) {
      renderTitle(cfg.title);
      document.title = `${cfg.title} 🎄`;
    }
    if (cfg.subtitle) $('#subtitle').textContent = cfg.subtitle;

    const listId = parsePlaylistId(cfg.youtubePlaylist);
    if (!listId) {
      fail();
      return;
    }

    const url = `https://www.youtube.com/playlist?list=${listId}`;
    $('#ytLink').href = url;
    $('#errorLink').href = url;

    loadTimer = setTimeout(fail, LOAD_TIMEOUT);
    window.onYouTubeIframeAPIReady = () => createPlayer(listId);
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = fail; // YouTube недоступен
    document.head.appendChild(script);
  }

  function createPlayer(listId) {
    player = new window.YT.Player('ytPlayer', {
      host: 'https://www.youtube-nocookie.com',
      playerVars: { listType: 'playlist', list: listId, playsinline: 1, rel: 0, modestbranding: 1 },
      events: { onReady, onStateChange, onError },
    });
  }

  function onReady() {
    $('#playerPlaceholder').classList.add('gone');
    waitForPlaylist(0);
  }

  // Список ID плейлиста появляется в плеере не сразу после загрузки.
  function waitForPlaylist(tries) {
    if (loaded || failed) return;
    const list = player.getPlaylist && player.getPlaylist();
    if (list && list.length) {
      onPlaylist(list);
    } else if (tries < 48) {
      setTimeout(() => waitForPlaylist(tries + 1), 250);
    }
  }

  function onPlaylist(list) {
    if (loaded || failed) return;
    loaded = true;
    clearTimeout(loadTimer);
    ids = list.slice();
    renderList();
    setCurrent(Math.max(0, player.getPlaylistIndex ? player.getPlaylistIndex() : 0));
    fetchTitles();
  }

  /* ---------- Список ---------- */

  function titleFor(i) {
    return titles[ids[i]] || `Видео ${i + 1}`;
  }

  function renderList() {
    $('#count').textContent = `${ids.length} видео`;
    listEl.textContent = '';
    const frag = document.createDocumentFragment();

    ids.forEach((id, i) => {
      const li = document.createElement('li');
      li.className = 'video';
      li.dataset.index = i;
      li.dataset.id = id;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'video-btn';
      btn.addEventListener('click', () => playIndex(i));

      const thumb = document.createElement('span');
      thumb.className = 'thumb';
      const img = document.createElement('img');
      img.src = `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      thumb.appendChild(img);

      const num = document.createElement('span');
      num.className = 'num';
      num.textContent = i + 1;
      thumb.appendChild(num);

      const badge = document.createElement('span');
      badge.className = 'playing-badge';
      badge.innerHTML = '<span class="eq" aria-hidden="true"><span></span><span></span><span></span></span>';
      thumb.appendChild(badge);

      const title = document.createElement('span');
      title.className = `video-title${titles[id] ? '' : ' pending'}`;
      title.textContent = titleFor(i);

      btn.append(thumb, title);
      li.appendChild(btn);
      frag.appendChild(li);
    });

    listEl.appendChild(frag);
  }

  function updateTitle(id) {
    listEl.querySelectorAll(`[data-id="${CSS.escape(id)}"] .video-title`).forEach((el) => {
      el.textContent = titles[id];
      el.classList.remove('pending');
    });
    if (ids[currentIndex] === id) $('#nowTitle').textContent = titles[id];
  }

  // Названия берём из oEmbed YouTube, а если он не отвечает, через noembed.com.
  async function fetchTitle(id) {
    const watch = encodeURIComponent(`https://www.youtube.com/watch?v=${id}`);
    const endpoints = [
      `https://www.youtube.com/oembed?format=json&url=${watch}`,
      `https://noembed.com/embed?url=${watch}`,
    ];
    for (const url of endpoints) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const data = await res.json();
        if (data && data.title) return data.title;
      } catch (err) {
        /* пробуем следующий источник */
      }
    }
    return null;
  }

  async function fetchTitles() {
    const queue = [...new Set(ids)].filter((id) => !titles[id]);
    const worker = async () => {
      while (queue.length) {
        const id = queue.shift();
        const title = await fetchTitle(id);
        if (title) {
          titles[id] = title;
          updateTitle(id);
          saveTitles();
        }
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
  }

  /* ---------- Что играет сейчас ---------- */

  function setCurrent(i) {
    if (i < 0 || i >= ids.length) return;
    currentIndex = i;

    listEl.querySelectorAll('.video.current').forEach((el) => el.classList.remove('current', 'is-playing'));
    const li = listEl.querySelector(`.video[data-index="${i}"]`);
    if (li) {
      li.classList.add('current');
      li.classList.toggle('is-playing', isPlaying);
      // на компьютере список прокручивается сам, чтобы текущее видео было видно
      if (DESKTOP.matches) revealInList(li);
    }

    $('#nowLabel').textContent = `Сейчас · ${i + 1} из ${ids.length}`;
    $('#nowTitle').textContent = titleFor(i);
    prevBtn.disabled = i <= 0;
    nextBtn.disabled = i >= ids.length - 1;
  }

  // Прокручивает только сам список, не всю страницу.
  function revealInList(li) {
    const box = listEl.getBoundingClientRect();
    const r = li.getBoundingClientRect();
    let delta = 0;
    if (r.top < box.top) delta = r.top - box.top - 8;
    else if (r.bottom > box.bottom) delta = r.bottom - box.bottom + 8;
    if (delta) listEl.scrollBy({ top: delta, behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  function syncFromPlayer() {
    if (!player || !loaded) return;
    const i = player.getPlaylistIndex ? player.getPlaylistIndex() : -1;
    if (typeof i === 'number' && i >= 0 && i !== currentIndex) setCurrent(i);

    const data = player.getVideoData ? player.getVideoData() : null;
    if (data && data.video_id && data.title && !titles[data.video_id]) {
      titles[data.video_id] = data.title;
      updateTitle(data.video_id);
      saveTitles();
    }

    const li = listEl.querySelector('.video.current');
    if (li) li.classList.toggle('is-playing', isPlaying);
  }

  function onStateChange(e) {
    const S = window.YT.PlayerState;
    lastState = e.data;
    if (e.data === S.PLAYING) {
      isPlaying = true;
      clearTimeout(tapTimer);
      playerCard.classList.remove('needs-tap');
    } else if (e.data !== S.BUFFERING) {
      isPlaying = false;
    }
    if (!loaded) waitForPlaylist(0);
    syncFromPlayer();
  }

  // Видео удалено или его запретили встраивать: переходим к следующему.
  function onError() {
    if (!loaded) return;
    if (currentIndex < ids.length - 1) setTimeout(() => player.nextVideo(), 1200);
  }

  // На iPhone плеер не всегда начинает играть по кнопке со страницы: просим нажать ▶ в нём.
  function expectPlayback() {
    clearTimeout(tapTimer);
    tapTimer = setTimeout(() => {
      const S = window.YT && window.YT.PlayerState;
      if (!isPlaying && !(S && lastState === S.BUFFERING)) playerCard.classList.add('needs-tap');
    }, 1800);
  }

  function playIndex(i) {
    if (!loaded) return;
    if (!DESKTOP.matches) playerCard.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
    if (i === currentIndex) {
      // то же видео: продолжаем с того же места, а не с начала
      if (!isPlaying) {
        player.playVideo();
        expectPlayback();
      }
      return;
    }
    setCurrent(i);
    player.playVideoAt(i);
    expectPlayback();
  }

  prevBtn.addEventListener('click', () => {
    if (!loaded || currentIndex <= 0) return;
    playIndex(currentIndex - 1);
  });

  nextBtn.addEventListener('click', () => {
    if (!loaded || currentIndex >= ids.length - 1) return;
    playIndex(currentIndex + 1);
  });

  initSnow();
  initGarland();
  initCountdown();
  init();
})();
