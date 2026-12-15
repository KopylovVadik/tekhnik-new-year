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
  // Сколько ждать названий видео, прежде чем показать список (нужны, чтобы скрыть лишние).
  const TITLE_WAIT = 3500;
  const META_CACHE_KEY = 'tekhnik-ny-meta-v2';
  const DESKTOP = window.matchMedia('(min-width: 960px)');

  const playerCard = $('#playerCard');
  const frame = $('#playerFrame');
  const vkBox = $('#vkBox');
  const placeholder = $('#playerPlaceholder');
  const listEl = $('#videos');
  const prevBtn = $('#prevBtn');
  const nextBtn = $('#nextBtn');
  const sourceLink = $('#sourceLink');

  let cfg = {};
  let player = null;
  let playerReady = false;
  let ytIds = [];
  let ytState = 'loading'; // loading | ok | failed
  let items = []; // общий список: видео с YouTube и вставки с VK
  let built = false;
  let currentIndex = -1;
  let isPlaying = false;
  let lastState = -1;
  let loadTimer = 0;
  let tapTimer = 0;
  let meta = {}; // id видео YouTube → { t: название, a: канал }

  try {
    meta = JSON.parse(localStorage.getItem(META_CACHE_KEY) || '{}') || {};
  } catch (err) {
    meta = {};
  }

  function saveMeta() {
    try {
      localStorage.setItem(META_CACHE_KEY, JSON.stringify(meta));
    } catch (err) {
      /* приватный режим: просто не кэшируем */
    }
  }

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  /* ---------- Разбор ссылок ---------- */

  // Принимает и ссылку на плейлист, и голый ID.
  function parsePlaylistId(value) {
    const s = String(value || '').trim();
    const m = s.match(/[?&]list=([\w-]+)/);
    if (m) return m[1];
    return /^[\w-]{10,}$/.test(s) ? s : null;
  }

  function parseYouTubeVideoId(value) {
    const s = String(value || '').trim();
    const m = s.match(/(?:[?&]v=|youtu\.be\/|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/);
    if (m) return m[1];
    return /^[\w-]{11}$/.test(s) && /[A-Z0-9_-]/.test(s) ? s : null;
  }

  // Понимает ссылку на видео VK (vkvideo.ru/video-123_456) и код вставки (video_ext.php?oid=…&id=…&hash=…).
  function parseVk(value) {
    const s = String(value || '');
    let m = s.match(/video_ext\.php\?[^"'\s]*/);
    if (m) {
      const q = new URLSearchParams(m[0].split('?')[1].replace(/&amp;/g, '&'));
      if (q.get('oid') && q.get('id')) return { oid: q.get('oid'), vid: q.get('id'), hash: q.get('hash') || '' };
    }
    m = s.match(/video(-?\d+)_(\d+)/);
    return m ? { oid: m[1], vid: m[2], hash: '' } : null;
  }

  function vkEmbedUrl(item, autoplay) {
    let url = `https://vkvideo.ru/video_ext.php?oid=${item.oid}&id=${item.vid}&hd=2`;
    if (item.hash) url += `&hash=${encodeURIComponent(item.hash)}`;
    if (autoplay) url += '&autoplay=1';
    return url;
  }

  /* ---------- Какие видео скрыть ---------- */

  const normalize = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е');

  // Правило — ID или ссылка на видео YouTube, либо слова, которые все есть в названии или в имени канала.
  function isHidden(id) {
    const rules = Array.isArray(cfg.hide) ? cfg.hide : [];
    for (const rule of rules) {
      const ruleId = parseYouTubeVideoId(rule);
      if (ruleId) {
        if (ruleId === id) return true;
        continue;
      }
      const words = normalize(rule).split(/\s+/).filter(Boolean);
      const m = meta[id];
      if (!words.length || !m) continue;
      const hay = normalize(`${m.t} ${m.a}`);
      if (words.every((w) => hay.includes(w))) return true;
    }
    return false;
  }

  /* ---------- Загрузка ---------- */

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

  async function init() {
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
      ytFailed();
      return;
    }

    const url = `https://www.youtube.com/playlist?list=${listId}`;
    $('#ytLink').href = url;
    $('#errorLink').href = url;

    loadTimer = setTimeout(ytFailed, LOAD_TIMEOUT);
    window.onYouTubeIframeAPIReady = () => createPlayer(listId);
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = ytFailed; // YouTube недоступен
    document.head.appendChild(script);
  }

  // YouTube не загрузился: показываем то, что есть (видео с VK), и сообщение.
  function ytFailed() {
    if (ytState !== 'loading') return;
    ytState = 'failed';
    clearTimeout(loadTimer);
    if (!$('#ytLink').getAttribute('href').startsWith('http')) $('#ytLink').hidden = true;
    build();
  }

  function createPlayer(listId) {
    player = new window.YT.Player('ytPlayer', {
      host: 'https://www.youtube-nocookie.com',
      playerVars: { listType: 'playlist', list: listId, playsinline: 1, rel: 0, modestbranding: 1 },
      events: { onReady, onStateChange, onError },
    });
  }

  function onReady() {
    playerReady = true;
    waitForPlaylist(0);
  }

  // Список ID плейлиста появляется в плеере не сразу после загрузки.
  function waitForPlaylist(tries) {
    if (ytState !== 'loading' || !player) return;
    const list = player.getPlaylist && player.getPlaylist();
    if (list && list.length) {
      gotPlaylist(list);
    } else if (tries < 48) {
      setTimeout(() => waitForPlaylist(tries + 1), 250);
    }
  }

  async function gotPlaylist(list) {
    if (ytState !== 'loading') return;
    ytState = 'ok';
    clearTimeout(loadTimer);
    ytIds = list.slice();
    // ждём названия (из кэша — мгновенно), чтобы сразу убрать скрытые видео
    const titles = fetchAllMeta();
    await Promise.race([titles, sleep(TITLE_WAIT)]);
    build();
  }

  /* ---------- Названия видео YouTube ---------- */

  // Берём из oEmbed YouTube, а если он не отвечает, через noembed.com.
  async function fetchMeta(id) {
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
        if (data && data.title) return { t: data.title, a: data.author_name || '' };
      } catch (err) {
        /* пробуем следующий источник */
      }
    }
    return null;
  }

  async function fetchAllMeta() {
    const queue = [...new Set(ytIds)].filter((id) => !meta[id]);
    const worker = async () => {
      while (queue.length) {
        const id = queue.shift();
        const m = await fetchMeta(id);
        if (m) {
          meta[id] = m;
          saveMeta();
          onMeta(id);
        }
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
  }

  // Пришло название: обновляем подписи, а если видео надо скрыть, пересобираем список.
  function onMeta(id) {
    if (!built) return;
    if (isHidden(id) && items.some((it) => it.kind === 'yt' && it.id === id)) {
      build();
      return;
    }
    items.forEach((it, i) => {
      if (it.kind !== 'yt' || it.id !== id) return;
      const el = listEl.querySelector(`.video[data-index="${i}"] .video-title`);
      if (el) {
        el.textContent = meta[id].t;
        el.classList.remove('pending');
      }
      if (i === currentIndex) $('#nowTitle').textContent = meta[id].t;
    });
  }

  /* ---------- Общий список ---------- */

  function computeItems() {
    const list = ytIds.filter((id) => !isHidden(id)).map((id) => ({ kind: 'yt', id, key: `yt:${id}` }));

    const inserts = (Array.isArray(cfg.insert) ? cfg.insert : [])
      .map((x) => {
        const v = parseVk(x.vk);
        if (!v) return null;
        const link = String(x.vk).trim();
        return {
          kind: 'vk',
          ...v,
          key: `vk:${v.oid}_${v.vid}`,
          title: x.title || 'Новогоднее видео с VK',
          thumb: x.thumb || '',
          url: /^https?:\/\//.test(link) && !/video_ext/.test(link) ? link : `https://vkvideo.ru/video${v.oid}_${v.vid}`,
          position: Number(x.position) || Infinity,
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.position - b.position);

    // «position»: каким по счёту видео должно стоять в итоговом списке
    for (const it of inserts) {
      const at = Math.min(Math.max(it.position - 1, 0), list.length);
      list.splice(at, 0, it);
    }
    return list;
  }

  function titleFor(it, i) {
    if (it.kind === 'vk') return it.title;
    return (meta[it.id] && meta[it.id].t) || `Видео ${i + 1}`;
  }

  function build() {
    const prevKey = items[currentIndex] ? items[currentIndex].key : null;
    items = computeItems();
    built = true;

    const err = $('#error');
    if (ytState === 'failed') {
      $('#errorTitle').textContent = items.length
        ? 'Видео с YouTube не загрузились 😔'
        : 'Не получилось загрузить плейлист 😔';
      err.hidden = false;
    } else {
      err.hidden = true;
    }

    if (!items.length) {
      listEl.textContent = '';
      $('#count').textContent = '';
      playerCard.classList.add('failed');
      if (player) {
        placeholder.classList.add('gone'); // ошибку покажет сам плеер YouTube
      } else {
        placeholder.classList.remove('gone');
        placeholder.textContent = 'YouTube не открылся';
      }
      return;
    }

    playerCard.classList.remove('failed');
    renderList();

    const keep = prevKey ? items.findIndex((it) => it.key === prevKey) : -1;
    if (keep >= 0) setCurrent(keep);
    else select(0, false);
  }

  function renderList() {
    $('#count').textContent = `${items.length} видео`;
    listEl.textContent = '';
    const frag = document.createDocumentFragment();

    items.forEach((it, i) => {
      const li = document.createElement('li');
      li.className = 'video';
      li.dataset.index = i;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'video-btn';
      btn.addEventListener('click', () => playIndex(i));

      const thumb = document.createElement('span');
      thumb.className = 'thumb';
      const src = it.kind === 'yt' ? `https://i.ytimg.com/vi/${it.id}/mqdefault.jpg` : it.thumb;
      if (src) {
        const img = document.createElement('img');
        img.src = src;
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        thumb.appendChild(img);
      } else {
        const ph = document.createElement('span');
        ph.className = 'vk-ph';
        ph.textContent = 'VK Видео';
        thumb.appendChild(ph);
      }

      const num = document.createElement('span');
      num.className = 'num';
      num.textContent = i + 1;
      thumb.appendChild(num);

      if (it.kind === 'vk') {
        const badge = document.createElement('span');
        badge.className = 'src-badge';
        badge.textContent = 'VK';
        thumb.appendChild(badge);
      }

      const playing = document.createElement('span');
      playing.className = 'playing-badge';
      playing.innerHTML = '<span class="eq" aria-hidden="true"><span></span><span></span><span></span></span>';
      thumb.appendChild(playing);

      const known = it.kind === 'vk' || (meta[it.id] && meta[it.id].t);
      const title = document.createElement('span');
      title.className = `video-title${known ? '' : ' pending'}`;
      title.textContent = titleFor(it, i);

      btn.append(thumb, title);
      li.appendChild(btn);
      frag.appendChild(li);
    });

    listEl.appendChild(frag);
  }

  /* ---------- Что играет сейчас ---------- */

  function setCurrent(i) {
    const it = items[i];
    if (!it) return;
    currentIndex = i;

    listEl.querySelectorAll('.video.current').forEach((el) => el.classList.remove('current', 'is-playing'));
    const li = listEl.querySelector(`.video[data-index="${i}"]`);
    if (li) {
      li.classList.add('current');
      // на компьютере список прокручивается сам, чтобы текущее видео было видно
      if (DESKTOP.matches) revealInList(li);
    }
    updatePlayingBadge();

    $('#nowLabel').textContent = `Сейчас · ${i + 1} из ${items.length}`;
    $('#nowTitle').textContent = titleFor(it, i);

    sourceLink.hidden = false;
    if (it.kind === 'vk') {
      sourceLink.href = it.url;
      sourceLink.textContent = 'Открыть в VK Видео ↗';
    } else {
      sourceLink.href = `https://www.youtube.com/watch?v=${it.id}`;
      sourceLink.textContent = 'Открыть на YouTube ↗';
    }

    prevBtn.disabled = i <= 0;
    nextBtn.disabled = i >= items.length - 1;
  }

  function updatePlayingBadge() {
    const li = listEl.querySelector('.video.current');
    const it = items[currentIndex];
    if (li && it) li.classList.toggle('is-playing', it.kind === 'yt' && isPlaying);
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

  // Показывает видео в плеере: YouTube — в плеере YouTube, VK — во встроенном плеере VK.
  function select(i, autoplay) {
    const it = items[i];
    if (!it) return;
    setCurrent(i);
    clearTimeout(tapTimer);
    playerCard.classList.remove('needs-tap');

    if (it.kind === 'yt') {
      vkBox.textContent = '';
      frame.dataset.kind = 'yt';
      if (!playerReady) return;
      placeholder.classList.add('gone');
      if (autoplay) {
        player.loadVideoById(it.id);
        expectPlayback();
      } else {
        player.cueVideoById(it.id);
      }
    } else {
      if (playerReady) {
        try { player.pauseVideo(); } catch (err) { /* плеер ещё не готов */ }
      }
      isPlaying = false;
      frame.dataset.kind = 'vk';
      placeholder.classList.add('gone');
      const f = document.createElement('iframe');
      f.src = vkEmbedUrl(it, autoplay);
      f.title = it.title;
      f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture; screen-wake-lock';
      f.allowFullscreen = true;
      vkBox.textContent = '';
      vkBox.appendChild(f);
    }
  }

  function onStateChange(e) {
    const S = window.YT.PlayerState;
    lastState = e.data;
    if (ytState === 'loading') waitForPlaylist(0);

    if (e.data === S.PLAYING) {
      isPlaying = true;
      clearTimeout(tapTimer);
      playerCard.classList.remove('needs-tap');
    } else if (e.data !== S.BUFFERING) {
      isPlaying = false;
    }

    // название текущего видео можно взять прямо из плеера
    const data = player.getVideoData ? player.getVideoData() : null;
    if (data && data.video_id && data.title && !meta[data.video_id]) {
      meta[data.video_id] = { t: data.title, a: data.author || '' };
      saveMeta();
      onMeta(data.video_id);
    }

    const it = items[currentIndex];
    // видео закончилось: включаем следующее из общего списка
    if (built && e.data === S.ENDED && it && it.kind === 'yt' && currentIndex < items.length - 1) {
      select(currentIndex + 1, true);
      return;
    }
    updatePlayingBadge();
  }

  // Видео удалено или его запретили встраивать: переходим к следующему.
  function onError() {
    const it = items[currentIndex];
    if (!built || !it || it.kind !== 'yt') return;
    if (currentIndex < items.length - 1) setTimeout(() => select(currentIndex + 1, true), 1200);
  }

  // На iPhone плеер не всегда начинает играть по кнопке со страницы: просим нажать ▶ в нём.
  function expectPlayback() {
    clearTimeout(tapTimer);
    tapTimer = setTimeout(() => {
      const S = window.YT && window.YT.PlayerState;
      const it = items[currentIndex];
      if (it && it.kind === 'yt' && !isPlaying && !(S && lastState === S.BUFFERING)) {
        playerCard.classList.add('needs-tap');
      }
    }, 1800);
  }

  function playIndex(i) {
    if (!built || !items[i]) return;
    if (!DESKTOP.matches) playerCard.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
    if (i === currentIndex) {
      // то же видео: продолжаем с того же места, а не с начала
      const it = items[i];
      if (it.kind === 'yt' && playerReady && !isPlaying) {
        player.playVideo();
        expectPlayback();
      }
      return;
    }
    select(i, true);
  }

  prevBtn.addEventListener('click', () => {
    if (currentIndex > 0) playIndex(currentIndex - 1);
  });

  nextBtn.addEventListener('click', () => {
    if (currentIndex < items.length - 1) playIndex(currentIndex + 1);
  });

  initSnow();
  initGarland();
  initCountdown();
  init();
})();
