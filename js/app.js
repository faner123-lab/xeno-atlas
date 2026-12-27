/* FANGZIER // XENO ATLAS v5.0 — 页面交互主控 */
(function () {
  'use strict';

  const D = window.XENO_DATA;
  const FX = window.XenoFX;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const asset = (p) => D.A + '/' + p;
  const byId = (id) => D.videos.find((v) => v.id === id);
  const hoverMQ = window.matchMedia('(hover: hover) and (pointer: fine)');
  const fmt = (s) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  const PLAY_SVG = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3.5l10 6.5-10 6.5z"/></svg>';

  /* ---------- Toast & 剪贴板 ---------- */
  let toastT = 0;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('is-show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('is-show'), 2200);
  }
  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
    } catch (e) { /* 回退到 execCommand */ }
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none;font-size:16px;';
    document.body.appendChild(ta);
    ta.select(); ta.setSelectionRange(0, text.length);
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }

  /* ---------- 弹窗（含旧内核回退） ---------- */
  function openDialog(dlg) {
    $$('dialog[open]').forEach((d) => { if (d !== dlg) closeDialog(d); });
    if (typeof dlg.showModal === 'function') { if (!dlg.open) dlg.showModal(); }
    else { dlg.setAttribute('open', ''); dlg.classList.add('dlg-fallback'); }
    document.documentElement.style.overflow = 'hidden';
  }
  function closeDialog(dlg) {
    if (typeof dlg.close === 'function' && dlg.open) dlg.close();
    else { dlg.removeAttribute('open'); dlg.classList.remove('dlg-fallback'); onClosed(dlg); }
  }
  function onClosed(dlg) {
    $$('video', dlg).forEach((v) => { v.pause(); });
    if (!$('dialog[open]')) document.documentElement.style.overflow = '';
  }
  function setupDialog(dlg) {
    dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDialog(dlg); });
    $$('[data-close]', dlg).forEach((b) => b.addEventListener('click', () => closeDialog(dlg)));
    dlg.addEventListener('close', () => onClosed(dlg));
  }

  /* ---------- Tabs（方向键 + aria） ---------- */
  function setupTabs(list, onChange) {
    const tabs = $$('[role="tab"]', list);
    function select(tab, focus) {
      tabs.forEach((t) => { const on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
      if (focus) tab.focus();
      onChange(tab.dataset.filter);
    }
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => { if (tab.getAttribute('aria-selected') !== 'true') select(tab); });
      tab.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        select(tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length], true);
      });
    });
  }
  function swap(fn) {
    if (document.startViewTransition && !FX.reduced()) document.startViewTransition(fn); else fn();
  }

  /* =====================================================
     I · 放映厅
     ===================================================== */
  const LAYOUT = { 8: ['is-xl', '', '', 'is-m', 'is-m', '', '', ''], 4: ['is-xl', '', '', 'is-w'] };

  function renderWorks() {
    const grid = $('#worksGrid');
    grid.innerHTML = D.videos.map((v) => {
      const tag = v.cat === 'commercial' ? '<span class="tag gold">带货剧情</span>' : '<span class="tag cyan">高维干货</span>';
      return '<button type="button" class="work" data-id="' + v.id + '" data-cat="' + v.cat + '" data-play="' + v.id + '" data-cursor="play" aria-label="播放：' + esc(v.title + ' · ' + v.sub) + '" style="view-transition-name:w-' + v.id + '">' +
        '<img src="' + asset('posters/' + v.id + '.webp') + '" alt="" width="1280" height="720" loading="lazy" decoding="async">' +
        '<video muted loop playsinline webkit-playsinline x5-playsinline preload="none" data-src="' + asset('teasers/' + v.id + '.mp4') + '" aria-hidden="true" tabindex="-1"></video>' +
        '<span class="work-top mono">' + tag + '<span class="tag">' + v.dur + '</span></span>' +
        '<span class="work-body">' +
          '<span class="work-no mono">FILM ' + v.no + ' · ' + v.code + '</span>' +
          '<span class="work-title">' + esc(v.title) + '</span>' +
          '<span class="work-sub">' + esc(v.sub) + ' · ' + esc(v.cast) + '</span>' +
          '<span class="work-chips">' + v.spectacles.map((s) => '<span>' + esc(s) + '</span>').join('') + '</span>' +
        '</span>' +
        '<span class="play-disc" aria-hidden="true">' + PLAY_SVG + '</span>' +
      '</button>';
    }).join('');

    const cards = $$('.work', grid);
    applyLayout(cards);

    // 桌面悬停预览
    cards.forEach((card) => {
      let timer = 0;
      card.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'mouse') return;
        timer = setTimeout(() => playTeaser(card), 110);
      });
      card.addEventListener('pointerleave', () => { clearTimeout(timer); stopTeaser(card); });
    });

    // 触屏：滚到视口中心的那一张自动静音预览（同一时间只播一张）
    if (!hoverMQ.matches && 'IntersectionObserver' in window && !FX.reduced()) {
      let current = null;
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting && en.intersectionRatio > .75) {
            if (current && current !== en.target) stopTeaser(current);
            current = en.target; playTeaser(current);
          } else if (en.target === current && en.intersectionRatio < .4) {
            stopTeaser(current); current = null;
          }
        });
      }, { threshold: [0, .4, .75, 1], rootMargin: '-15% 0px -15% 0px' });
      cards.forEach((c) => io.observe(c));
    }

    setupTabs($('#worksTabs'), (f) => {
      swap(() => {
        cards.forEach((c) => c.classList.toggle('is-hidden', f !== 'all' && c.dataset.cat !== f));
        applyLayout(cards.filter((c) => !c.classList.contains('is-hidden')));
      });
    });
  }
  function applyLayout(visible) {
    const pat = LAYOUT[visible.length] || [];
    $$('.work').forEach((c) => c.classList.remove('is-xl', 'is-m', 'is-w'));
    visible.forEach((c, i) => { if (pat[i]) c.classList.add(pat[i]); });
  }
  function playTeaser(card) {
    const v = $('video', card);
    if (!v.src) v.src = v.dataset.src;
    const p = v.play();
    if (p && p.then) p.then(() => card.classList.add('is-previewing')).catch(() => {});
  }
  function stopTeaser(card) {
    const v = $('video', card);
    card.classList.remove('is-previewing');
    if (v.src) { v.pause(); try { v.currentTime = 0; } catch (e) { /* noop */ } }
  }

  /* ---------- 影院 ---------- */
  const cinema = { idx: 0 };
  function setView(view) {
    $$('#cinema .view').forEach((s) => s.classList.toggle('is-active', s.dataset.view === view));
    $$('#cinema [data-stage]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.stage === view));
    if (view !== 'film') $('#cinemaVideo').pause();
  }
  function loadCinema(id, autoplay) {
    const v = byId(id); if (!v) return;
    cinema.idx = D.videos.indexOf(v);
    const mentor = D.mentors.find((m) => m.id === v.mentor);
    $('#cinemaNo').textContent = 'FILM ' + v.no + ' / ' + String(D.videos.length).padStart(2, '0') + ' · ' + v.dur;
    $('#cinemaCode').textContent = v.code + (mentor ? ' · 导师 ' + mentor.name + ' · ' + mentor.role : '');
    $('#cinemaTitle').textContent = v.title + ' · ' + v.sub;
    $('#cinemaCast').textContent = v.cast + ' · ' + v.spectacles.join(' / ');
    $('#cinemaDossier').innerHTML = v.dossier.map((d) => '<div><dt>' + esc(d[0]) + '</dt><dd>' + esc(d[1]) + '</dd></div>').join('');
    const vid = $('#cinemaVideo');
    vid.poster = asset('posters/' + v.id + '.webp');
    vid.src = asset('videos/' + v.id + '.mp4');
    const qaBtn = $('#cinema [data-stage="qa"]'), cvBtn = $('#cinema [data-stage="cover"]');
    qaBtn.disabled = !v.qa; cvBtn.disabled = !v.cover;
    qaBtn.title = v.qa ? '' : '本片未单独导出质检总图';
    cvBtn.title = v.cover ? '' : '本片未单独导出 3:4 封面';
    $('#cinemaQa').src = v.qa ? asset('proofs/' + v.qa + '.webp') : '';
    $('#cinemaCover').src = v.cover ? asset('covers/' + v.cover + '.webp') : '';
    setView('film');
    if (autoplay) { const p = vid.play(); if (p && p.catch) p.catch(() => {}); }
  }
  function setupCinema() {
    const dlg = $('#cinema');
    setupDialog(dlg);
    $$('[data-stage]', dlg).forEach((b) => b.addEventListener('click', () => { if (!b.disabled) setView(b.dataset.stage); }));
    $('#cinemaPrev').addEventListener('click', () => loadCinema(D.videos[(cinema.idx - 1 + D.videos.length) % D.videos.length].id, true));
    $('#cinemaNext').addEventListener('click', () => loadCinema(D.videos[(cinema.idx + 1) % D.videos.length].id, true));
    document.addEventListener('click', (e) => {
      const t = e.target.closest('[data-play]');
      if (!t) return;
      e.preventDefault();
      if ($('.work.is-previewing')) $$('.work.is-previewing').forEach(stopTeaser);
      openDialog(dlg);
      loadCinema(t.dataset.play, true);
    });
  }

  /* ---------- 高清放大 ---------- */
  function setupZoom() {
    const dlg = $('#zoom');
    setupDialog(dlg);
    document.addEventListener('click', (e) => {
      const t = e.target.closest('[data-zoom]');
      if (!t) return;
      $('#zoomImg').src = t.dataset.zoom;
      $('#zoomImg').alt = t.dataset.zoomCap || '';
      $('#zoomCap').textContent = t.dataset.zoomCap || '';
      openDialog(dlg);
    });
  }

  /* ---------- 代差对比 ---------- */
  function setupCompare() {
    const box = $('#compare'), range = $('#cmpRange');
    const apply = () => box.style.setProperty('--pos', range.value + '%');
    range.addEventListener('input', apply);
    apply();
    // 首次进入视野时做一次自动扫描，提示可拖动
    if ('IntersectionObserver' in window && !FX.reduced()) {
      const io = new IntersectionObserver((en) => {
        if (!en[0].isIntersecting) return;
        io.disconnect();
        const t0 = performance.now();
        (function step(t) {
          const k = Math.min(1, (t - t0) / 1800);
          range.value = 50 + Math.sin(k * Math.PI * 2) * 28; apply();
          if (k < 1) requestAnimationFrame(step); else { range.value = 50; apply(); }
        })(t0);
      }, { threshold: .6 });
      io.observe(box);
    }
  }

  /* ---------- 导师星图 ---------- */
  function renderMentors() {
    $('#mentorRail').innerHTML = D.mentors.map((m) => {
      const w = byId(m.work);
      return '<button type="button" class="mentor reveal" data-hue="' + m.hue + '" data-play="' + m.work + '" data-cursor="play" data-cursor-label="▶ 代表作" aria-label="' + esc(m.name + '，' + m.role + '，播放代表作') + '">' +
        '<img src="' + asset('mentors/' + m.id + '.webp') + '" alt="" width="600" height="800" loading="lazy" decoding="async">' +
        '<span class="mentor-en mono">' + m.en + '</span>' +
        '<span class="mentor-body">' +
          '<span class="mentor-name">' + esc(m.name) + '</span>' +
          '<span class="mentor-role">' + esc(m.role) + '</span>' +
          '<span class="mentor-desc">' + esc(m.desc) + '</span>' +
          '<span class="mentor-go mono">▶ 代表作 · ' + esc(w ? w.title : '') + '</span>' +
        '</span></button>';
    }).join('');
  }

  /* =====================================================
     II · 引擎室
     ===================================================== */
  function screenHTML(key) {
    if (key === 'radar') {
      const pos = [[30, 28], [70, 36], [58, 70], [24, 62], [78, 66], [44, 20]];
      return '<div class="radar"><div class="radar-scope"><div class="radar-sweep"></div>' +
        D.radar.map((r, i) => '<span class="blip ' + (r.k === 'ace' ? '' : r.k) + '" style="left:' + pos[i][0] + '%;top:' + pos[i][1] + '%;animation-delay:' + (i * .3) + 's"></span>').join('') +
        '</div><ul class="radar-list">' +
        D.radar.map((r) => '<li class="' + r.k + '"><b><span>' + esc(r.t) + '</span><em>' + (r.k === 'red' ? '熔断' : r.s) + '</em></b><div class="radar-bar"><i style="--w:' + r.s + '%"></i></div></li>').join('') +
        '</ul></div>';
    }
    if (key === 'gate') {
      return '<div class="gate">' + D.gateChecks.map((g) => '<div class="gate-row"><span class="st">○</span><span>' + esc(g[0]) + ' <small>' + esc(g[1]) + '</small></span><span class="st">WAIT</span></div>').join('') +
        '<div class="gate-sum"><span>机械门禁 · 全量扫描</span><b class="mono">—</b></div></div>';
    }
    if (key === 'render') {
      const bars = Array.from({ length: 64 }, (_, i) => {
        const h = 18 + Math.round(Math.abs(Math.sin(i * .9) * Math.cos(i * .37)) * 78);
        return '<i' + (i >= 38 && i <= 43 ? ' class="fix"' : '') + ' style="--h:' + h + '%"></i>';
      }).join('');
      return '<div class="render"><button type="button" class="render-shot" data-zoom="' + asset('proofs/jimeng_workbench_live.webp') + '" data-zoom-cap="即梦出片工作台真机：36 任务同屏并发调度" data-cursor="zoom">' +
        '<img src="' + asset('proofs/jimeng_workbench_live.webp') + '" alt="即梦出片工作台真机截图" width="1280" height="720" loading="lazy" decoding="async"></button>' +
        '<div class="render-wave"><div class="wave">' + bars + '</div><p><b>微创补音</b>第 3 幕 · 只补这 4.5s</p></div></div>';
    }
    const covers = [['cover_01_niacinamide', '带货模式 · 睡足 8 小时咋还累'], ['cover_02_bloodorange', '带货模式 · 少吃猛练没变化'], ['cover_03_peoplesdaily', '干货模式 · 5 个抗阻黄金动作'], ['cover_04_pelvic', '干货模式 · 骨盆前倾躺练 4 招']];
    return '<div class="covers">' + covers.map((c) => '<button type="button" data-zoom="' + asset('covers/' + c[0] + '.webp') + '" data-zoom-cap="3:4 真帧锁人封面 · ' + esc(c[1]) + '" data-cursor="zoom"><img src="' + asset('covers/' + c[0] + '.webp') + '" alt="3:4 真帧锁人封面：' + esc(c[1]) + '" width="675" height="900" loading="lazy" decoding="async"></button>').join('') +
      '<span class="covers-cap mono">抽本片 2 张真实高清帧锁人 · 3:4 · 多号原生定时</span></div>';
  }
  const gateTimers = new WeakMap();
  function runScreen(screen) {
    if (screen.dataset.key !== 'gate') return;
    (gateTimers.get(screen) || []).forEach(clearTimeout);
    const rows = $$('.gate-row', screen), sum = $('.gate-sum', screen);
    rows.forEach((r) => { r.classList.remove('is-pass'); $$('.st', r)[0].textContent = '○'; $$('.st', r)[1].textContent = 'WAIT'; });
    sum.classList.remove('is-done'); $('b', sum).textContent = '—';
    const ts = rows.map((r, i) => setTimeout(() => {
      r.classList.add('is-pass'); $$('.st', r)[0].textContent = '✔'; $$('.st', r)[1].textContent = 'PASS';
    }, 220 + i * 160));
    ts.push(setTimeout(() => { sum.classList.add('is-done'); $('b', sum).textContent = '0.08s · ALL PASS'; }, 220 + rows.length * 160));
    gateTimers.set(screen, ts);
  }

  function setupEngine() {
    const list = $('#stations'), stage = $('#stageScreens');
    list.innerHTML = D.stations.map((s, i) =>
      '<li class="station' + (i === 0 ? ' is-active' : '') + '" data-i="' + i + '">' +
        '<span class="st-no mono">' + s.no + ' · ' + s.en + '</span>' +
        '<h3 class="st-name">' + esc(s.name) + '</h3>' +
        '<p class="st-lead">' + esc(s.lead) + '</p>' +
        '<p class="st-text">' + esc(s.text) + '</p>' +
        '<div class="st-stat"><b>' + esc(s.stat[0]) + '</b><span>' + esc(s.stat[1]) + '</span></div>' +
        '<div class="st-visual"><div class="screen" data-key="' + s.key + '">' + screenHTML(s.key) + '</div></div>' +
      '</li>').join('');
    stage.innerHTML = D.stations.map((s, i) => '<div class="screen' + (i === 0 ? ' is-active' : '') + '" data-key="' + s.key + '">' + screenHTML(s.key) + '</div>').join('');

    const stations = $$('.station', list), screens = $$('.screen', stage);
    let active = -1;
    function activate(i) {
      if (i === active) return;
      active = i;
      stations.forEach((s, k) => s.classList.toggle('is-active', k === i));
      screens.forEach((s, k) => s.classList.toggle('is-active', k === i));
      $('#stageLabel').textContent = 'FANGZIER://WORKBENCH/' + D.stations[i].no + ' · ' + D.stations[i].en;
      runScreen(screens[i]);
    }
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => { if (en.isIntersecting) activate(+en.target.dataset.i); });
      }, { rootMargin: '-45% 0px -45% 0px' });
      stations.forEach((s) => io.observe(s));
      // 移动端内嵌屏：进入视野即运行
      const io2 = new IntersectionObserver((entries) => {
        entries.forEach((en) => { if (en.isIntersecting) { runScreen(en.target); io2.unobserve(en.target); } });
      }, { threshold: .5 });
      $$('.st-visual .screen', list).forEach((s) => io2.observe(s));
    } else activate(0);

    // 工作台时钟
    const clock = $('#stageClock'), t0 = Date.now();
    setInterval(() => {
      const s = Math.floor((Date.now() - t0) / 1000);
      clock.textContent = 'T+' + String(Math.floor(s / 3600)).padStart(2, '0') + ':' + fmt(s % 3600);
    }, 1000);
  }

  /* =====================================================
     III · 助学基建
     ===================================================== */
  const TERM = [
    ['u', '› 帮我安装 FANGZIER v5.0 外星人工作流，并完成环境体检。'],
    ['', '⟳ 拉取 v5.0 技能仓 …… 完成'],
    ['q', '? 请选择安装版本：'],
    ['choice', ''],
    ['', '▶ python check_env.py'],
    ['ok', '  运行环境 ……………… PASS'],
    ['ok', '  FFmpeg 精剪组件 ……… PASS'],
    ['ok', '  技能仓 v5.0 ………… PASS'],
    ['ok', '  D 盘缓存目录 ……… PASS'],
    ['ok', '  即梦工作台挂载 …… PASS'],
    ['ok', '✔ 体检全部通过，可以开始第一条成片。']
  ];
  let termTimers = [];
  function playTerm() {
    const term = $('#term');
    termTimers.forEach(clearTimeout); termTimers = [];
    term.innerHTML = '';
    let delay = 0;
    TERM.forEach((line, i) => {
      delay += i === 0 ? 200 : (line[0] === 'ok' ? 260 : 620);
      termTimers.push(setTimeout(() => {
        $$('.caret', term).forEach((c) => c.classList.remove('caret'));
        const p = document.createElement('p');
        if (line[0] === 'choice') p.innerHTML = '<span class="choice on">● 完整版（含即梦工作台）</span><span class="choice">○ 精简纯技能版</span>';
        else { p.className = line[0]; p.textContent = line[1]; }
        p.classList.add('caret');
        term.appendChild(p);
      }, FX.reduced() ? 0 : delay));
    });
  }
  function setupTerm() {
    $('#termReplay').addEventListener('click', playTerm);
    if (!('IntersectionObserver' in window)) return playTerm();
    const io = new IntersectionObserver((en) => { if (en[0].isIntersecting) { io.disconnect(); playTerm(); } }, { threshold: .4 });
    io.observe($('#term'));
  }

  function setupCourse() {
    const box = $('#chapters');
    box.innerHTML = D.chapters.map((c, i) => '<button type="button" role="listitem" aria-pressed="' + (i === 0) + '" data-t="' + c.t + '"><span>' + fmt(c.t) + '</span>' + esc(c.label) + '</button>').join('');
    const head = $('#scrubHead'), time = $('#lessonTime'), btns = $$('button', box);
    btns.forEach((b) => b.addEventListener('click', () => {
      btns.forEach((x) => x.setAttribute('aria-pressed', x === b));
      const t = +b.dataset.t;
      head.style.setProperty('--w', (t / D.lessonTotal * 100).toFixed(2) + '%');
      time.textContent = fmt(t) + ' / ' + fmt(D.lessonTotal);
    }));
  }

  function setupKB() {
    const input = $('#kbInput'), list = $('#kbList');
    const hl = (s, q) => q ? esc(s).replace(new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), (m) => '<mark>' + m + '</mark>') : esc(s);
    function render() {
      const q = input.value.trim();
      const hits = D.kb.filter((k) => !q || (k.q + k.a).toLowerCase().includes(q.toLowerCase()));
      list.innerHTML = hits.length
        ? hits.map((k) => '<li><b>' + hl(k.q, q) + '</b><span>' + hl(k.a, q) + '</span></li>').join('')
        : '<li class="none">没搜到？复制「万能排错词」+ 截图发给 AI，或直接发到交流群。</li>';
    }
    input.addEventListener('input', render);
    render();
  }

  function setupSOP() {
    $('#sopList').innerHTML = D.sop.map((s, i) => '<button type="button" data-sop="' + i + '"><b>' + esc(s.title) + '</b><span class="mono">⧉ 点击复制指令</span></button>').join('');
    $$('#sopList button').forEach((b) => b.addEventListener('click', async () => {
      const ok = await copyText(D.sop[+b.dataset.sop].text);
      toast(ok ? '✔ 已复制：' + D.sop[+b.dataset.sop].title : '复制失败，请稍后重试');
    }));
  }

  /* =====================================================
     IV · 成果展厅
     ===================================================== */
  function renderCrew() {
    const grid = $('#crewGrid');
    grid.innerHTML = D.students.map((s) => {
      const cjk = /[^\x00-\x7F]/.test(s.metric);
      return '<article class="crew-card reveal" data-tags="' + s.tags.join(' ') + '" style="view-transition-name:c-' + s.id + '">' +
        '<div class="crew-top"><span class="crew-name">' + esc(s.name) + '</span><span class="crew-start">' + esc(s.start) + '</span></div>' +
        '<div class="crew-metric"><b class="' + (cjk || s.metric.length > 2 ? 'cjk' : '') + '">' + esc(s.metric) + '</b>' + (s.unit ? '<em>' + esc(s.unit) + '</em>' : '') + '</div>' +
        '<div class="crew-label mono">' + esc(s.label) + '</div>' +
        '<p class="crew-result">' + esc(s.result) + '</p>' +
        '<div class="crew-path"><p class="mono">突破卡点 · 我具体做了什么</p><ul>' + s.steps.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul></div>' +
      '</article>';
    }).join('');
    const cards = $$('.crew-card', grid);
    setupTabs($('#crewTabs'), (f) => swap(() => {
      cards.forEach((c) => c.classList.toggle('is-hidden', f !== 'all' && !c.dataset.tags.split(' ').includes(f)));
    }));
  }

  /* =====================================================
     通讯频道
     ===================================================== */
  function setupContact() {
    const dlg = $('#comm'), C = D.contact;
    setupDialog(dlg);
    document.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-copy]');
      if (!b) return;
      const it = C.intents[b.dataset.intent] || C.intents.learn;
      const ok = await copyText(C.wx);
      $('#commK').textContent = it.k;
      $('#commTitle').textContent = ok ? '微信号已复制' : '请长按下方微信号手动复制';
      $('#commId').textContent = C.wx;
      $('#commMemo').textContent = it.memo;
      $('#commTopics').innerHTML = it.topics.map((t, i) => '<li><button type="button" data-topic="' + i + '">' + esc(t) + '</button></li>').join('');
      $$('#commTopics button').forEach((tb) => tb.addEventListener('click', async () => {
        const okk = await copyText(it.topics[+tb.dataset.topic]);
        toast(okk ? '✔ 破冰话术已复制，粘贴到微信即可' : '复制失败，请长按手动复制');
      }));
      openDialog(dlg);
      if (ok) toast('✔ 已复制微信号 ' + C.wx);
    });
    $('#commRecopy').addEventListener('click', async () => {
      const ok = await copyText(C.wx);
      toast(ok ? '✔ 已再次复制 ' + C.wx : '复制失败，请长按微信号手动复制');
    });
  }

  /* =====================================================
     滚动编排：进度条 · 导航高亮/隐藏 · 传送门展开 · 底部舱
     ===================================================== */
  function setupScroll() {
    const bar = $('#progressBar'), nav = $('#nav'), dock = $('#dock'), wrap = $('#portalWrap');
    const links = $$('[data-nav]');
    const secs = links.map((a) => $('#' + a.dataset.nav));
    const contact = $('#contact');
    let lastY = window.scrollY, ticking = false;
    function update() {
      ticking = false;
      const y = window.scrollY, H = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = 'scaleX(' + (H > 0 ? y / H : 0).toFixed(4) + ')';
      const down = y > lastY + 4, up = y < lastY - 4;
      if (y < 120 || up) nav.classList.remove('is-hidden'); else if (down) nav.classList.add('is-hidden');
      lastY = y;
      wrap.style.setProperty('--p', Math.min(1, y / (innerHeight * .6)).toFixed(3));
      let cur = -1;
      secs.forEach((s, i) => { if (s && s.getBoundingClientRect().top < innerHeight * .4) cur = i; });
      links.forEach((a, i) => a.classList.toggle('is-active', i === cur));
      const cr = contact.getBoundingClientRect();
      dock.classList.toggle('is-hidden', y < innerHeight * .5 || cr.top < innerHeight * .7);
    }
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* 微信 / iOS 内置浏览器：首个手势或 WeixinJSBridge 就绪后补播首屏混剪 */
  function nudgeHero() {
    const v = $('#heroVideo');
    if (!v) return;
    const kick = () => { const p = v.play(); if (p && p.catch) p.catch(() => {}); };
    kick();
    document.addEventListener('WeixinJSBridgeReady', kick, false);
    ['touchstart', 'pointerdown'].forEach((ev) => document.addEventListener(ev, kick, { once: true, passive: true }));
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((en) => { en[0].isIntersecting ? kick() : v.pause(); }).observe(v);
    }
  }

  /* ---------- 启动 ---------- */
  renderWorks();
  renderMentors();
  renderCrew();
  setupEngine();
  setupCinema();
  setupZoom();
  setupCompare();
  setupTerm();
  setupCourse();
  setupKB();
  setupSOP();
  setupContact();
  setupScroll();
  nudgeHero();
  FX.cosmos($('#cosmos'));
  FX.reveal();
  FX.magnet();
  FX.spotlight();
  FX.counters();
  FX.reticle();
})();
