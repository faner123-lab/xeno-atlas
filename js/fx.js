/* FANGZIER // XENO ATLAS v5.0 — 视觉动效引擎（星尘画布 · 准星 · 进场 · 磁吸 · 计数） */
window.XenoFX = (function () {
  'use strict';

  const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fineMQ = window.matchMedia('(hover: hover) and (pointer: fine)');
  const reduced = () => reduceMQ.matches;
  const fine = () => fineMQ.matches;

  /* ---------- ① 深空星尘：视差星层 + 偶发流星 ---------- */
  function cosmos(canvas) {
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, stars = [], meteors = [], raf = 0, running = false, last = 0;
    const m = { x: 0, y: 0, tx: 0, ty: 0 };
    const TINTS = ['232,237,247', '120,245,230', '244,200,115', '156,140,255'];

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(220, (w * h) / 7600));
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * w, y: Math.random() * h, z: Math.random() * .9 + .1,
        r: Math.random() * 1.1 + .2, p: Math.random() * 6.28,
        c: Math.random() < .8 ? TINTS[0] : TINTS[1 + ((Math.random() * 3) | 0)]
      }));
    }

    function draw(t) {
      ctx.clearRect(0, 0, w, h);
      m.x += (m.tx - m.x) * .04; m.y += (m.ty - m.y) * .04;
      const time = t * .001, sy = window.scrollY || 0;
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const x = ((s.x - m.x * 40 * s.z) % w + w) % w;
        const y = ((s.y - sy * .06 * s.z - m.y * 40 * s.z) % h + h) % h;
        const a = .25 + .6 * Math.abs(Math.sin(time * .7 + s.p)) * s.z;
        ctx.fillStyle = 'rgba(' + s.c + ',' + a.toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(x, y, s.r * (.6 + s.z), 0, 6.283); ctx.fill();
      }
      if (t - last > 3800 && Math.random() < .02) {
        last = t;
        meteors.push({ x: Math.random() * w * .8 + w * .2, y: Math.random() * h * .4, l: 0 });
      }
      for (let i = meteors.length - 1; i >= 0; i--) {
        const me = meteors[i]; me.l += 1;
        const k = me.l / 60, x = me.x - k * 320, y = me.y + k * 140;
        const g = ctx.createLinearGradient(x, y, x + 120, y - 52);
        g.addColorStop(0, 'rgba(120,245,230,' + (.8 * (1 - k)).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(120,245,230,0)');
        ctx.strokeStyle = g; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 120, y - 52); ctx.stroke();
        if (me.l > 60) meteors.splice(i, 1);
      }
    }

    function loop(t) { draw(t); raf = requestAnimationFrame(loop); }
    function start() { if (running || reduced()) return; running = true; raf = requestAnimationFrame(loop); }
    function stop() { running = false; cancelAnimationFrame(raf); }

    resize(); draw(0); start();
    let rt = 0;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { resize(); if (!running) draw(0); }, 160); });
    window.addEventListener('pointermove', (e) => { m.tx = e.clientX / w - .5; m.ty = e.clientY / h - .5; }, { passive: true });
    document.addEventListener('visibilitychange', () => { document.hidden ? stop() : start(); });
  }

  /* ---------- ② 准星光标 ---------- */
  function reticle() {
    if (!fine() || reduced()) return;
    const el = document.createElement('div');
    el.className = 'reticle'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<div class="reticle-ring"></div><div class="reticle-label mono"><span></span></div>';
    document.body.appendChild(el);
    const ring = el.firstChild, label = el.lastChild, text = label.firstChild;
    let x = -100, y = -100, rx = -100, ry = -100, cur = null;
    const LABELS = { play: '▶ 播放', compare: '⇆ 拖动', zoom: '⌕ 放大' };
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX; y = e.clientY;
      const t = e.target.closest && e.target.closest('[data-cursor]');
      if (t !== cur) {
        cur = t;
        if (t) { text.textContent = t.dataset.cursorLabel || LABELS[t.dataset.cursor] || ''; el.classList.add('is-label'); }
        else el.classList.remove('is-label');
      }
    }, { passive: true });
    (function tick() {
      rx += (x - rx) * .2; ry += (y - ry) * .2;
      const tr = 'translate3d(' + rx + 'px,' + ry + 'px,0)';
      ring.style.transform = tr; label.style.transform = tr;
      requestAnimationFrame(tick);
    })();
  }

  /* ---------- ③ 进场显现（错峰） ---------- */
  function reveal() {
    const els = Array.from(document.querySelectorAll('.reveal'));
    if (!('IntersectionObserver' in window) || reduced()) { els.forEach((e) => e.classList.add('is-in')); return; }
    const io = new IntersectionObserver((entries) => {
      let n = 0;
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.style.setProperty('--d', (n++ * .07).toFixed(2) + 's');
        en.target.classList.add('is-in');
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    els.forEach((e) => io.observe(e));
  }

  /* ---------- ④ 磁吸按钮 ---------- */
  function magnet() {
    if (!fine() || reduced()) return;
    document.querySelectorAll('[data-magnet]').forEach((b) => {
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        const dx = (e.clientX - r.left - r.width / 2) * .22, dy = (e.clientY - r.top - r.height / 2) * .3;
        b.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    });
  }

  /* ---------- ⑤ 卡片聚光 ---------- */
  function spotlight() {
    if (!fine()) return;
    document.querySelectorAll('.cell').forEach((c) => {
      c.addEventListener('pointermove', (e) => {
        const r = c.getBoundingClientRect();
        c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        c.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  }

  /* ---------- ⑥ 数字滚动 ---------- */
  function counters() {
    const els = Array.from(document.querySelectorAll('[data-count]'));
    if (!els.length || !('IntersectionObserver' in window) || reduced()) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        const el = en.target, to = +el.dataset.count, t0 = performance.now(), dur = 1400;
        (function step(t) {
          const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4);
          el.textContent = Math.round(to * e);
          if (k < 1) requestAnimationFrame(step);
        })(t0);
      });
    }, { threshold: .4 });
    els.forEach((e) => io.observe(e));
  }

  return { reduced, fine, cosmos, reticle, reveal, magnet, spotlight, counters };
})();
