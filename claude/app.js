/* =========================================================
   CLAUDE — shared motion engine
   GSAP + ScrollTrigger + Lenis + Three.js particle field
   ========================================================= */
(() => {
  gsap.registerPlugin(ScrollTrigger);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const EASE = 'expo.out';
  const FX = { warp: 0, boost: 0 }; // driven by page transitions, read by the particle field

  /* ---------- smooth scroll ---------- */
  const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 1, smoothWheel: !reduce });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  let velocity = 0;
  lenis.on('scroll', e => { velocity = e.velocity; });

  /* ---------- text splitting ---------- */
  function splitChars(el) {
    if (el.dataset.splitDone) return $$('.split-char', el);
    const html = el.innerHTML.split(/<br\s*\/?>/i);
    el.innerHTML = '';
    html.forEach((line, li) => {
      const tmp = document.createElement('div'); tmp.innerHTML = line;
      const lineEl = document.createElement('span'); lineEl.className = 'split-line';
      // keep inline wrappers (like <span class="accent">) by walking nodes
      const walk = (node, parent) => {
        node.childNodes.forEach(n => {
          if (n.nodeType === 3) {
            n.textContent.split(/(\s+)/).forEach(tok => {
              if (!tok) return;
              if (/^\s+$/.test(tok)) { parent.appendChild(document.createTextNode(' ')); return; }
              const w = document.createElement('span'); w.className = 'split-word';
              [...tok].forEach(ch => { const c = document.createElement('span'); c.className = 'split-char'; c.textContent = ch; w.appendChild(c); });
              parent.appendChild(w);
            });
          } else if (n.nodeType === 1) {
            const clone = n.cloneNode(false); parent.appendChild(clone); walk(n, clone);
          }
        });
      };
      walk(tmp, lineEl);
      el.appendChild(lineEl);
    });
    el.dataset.splitDone = 1;
    return $$('.split-char', el);
  }
  function splitWords(el) {
    const text = el.textContent.trim().split(/\s+/);
    el.innerHTML = text.map(w => `<span class="w">${w}</span>`).join(' ');
    return $$('.w', el);
  }

  /* ---------- scramble ---------- */
  const GLYPHS = '!<>-_\\/[]{}—=+*^?#01ABCDEFXYZ✦';
  function scramble(el, dur = 0.9) {
    const final = el.dataset.text || (el.dataset.text = el.textContent);
    const len = final.length; let frame = 0; const total = Math.round(dur * 60);
    cancelAnimationFrame(el._raf);
    const tick = () => {
      let out = '';
      for (let i = 0; i < len; i++) {
        const reveal = (i / len) * total * 0.7 + total * 0.3 * Math.random() * 0.3;
        out += frame >= reveal ? final[i] : (final[i] === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0]);
      }
      el.textContent = out;
      if (frame++ < total) el._raf = requestAnimationFrame(tick); else el.textContent = final;
    };
    tick();
  }

  /* ---------- cursor ---------- */
  const mouse = { x: innerWidth / 2, y: innerHeight / 2, nx: 0, ny: 0 };
  addEventListener('mousemove', e => {
    mouse.x = e.clientX; mouse.y = e.clientY;
    mouse.nx = e.clientX / innerWidth * 2 - 1; mouse.ny = -(e.clientY / innerHeight * 2 - 1);
  });
  addEventListener('touchmove', e => {
    const t = e.touches[0]; if (!t) return;
    mouse.nx = t.clientX / innerWidth * 2 - 1; mouse.ny = -(t.clientY / innerHeight * 2 - 1);
  }, { passive: true });
  if (fine) {
    const c = document.createElement('div');
    c.className = 'cursor';
    c.innerHTML = '<div class="ring"><i></i><i></i><i></i><i></i></div><div class="dot"></div><div class="label"></div>';
    document.body.appendChild(c);
    const ring = $('.ring', c), dot = $('.dot', c), label = $('.label', c);
    const rp = { x: mouse.x, y: mouse.y };
    gsap.ticker.add(() => {
      rp.x += (mouse.x - rp.x) * 0.18; rp.y += (mouse.y - rp.y) * 0.18;
      dot.style.transform = `translate(${mouse.x}px,${mouse.y}px)`;
      ring.style.transform = `translate(${rp.x}px,${rp.y}px) rotate(${velocity * 2}deg)`;
      label.style.transform = `translate(${rp.x}px,${rp.y}px)`;
    });
    document.addEventListener('mouseover', e => {
      const t = e.target.closest('a,button,summary,[data-cursor],.spot');
      c.classList.toggle('hover', !!t);
      label.textContent = t ? (t.dataset.cursor || (t.tagName === 'A' ? 'open' : '')) : '';
    });
  }

  /* ---------- magnetic ---------- */
  if (fine) $$('[data-magnetic], .btn, .nav .cta').forEach(el => {
    const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'elastic.out(1,0.4)' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'elastic.out(1,0.4)' });
    el.addEventListener('mousemove', e => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - r.left - r.width / 2) * 0.35); yTo((e.clientY - r.top - r.height / 2) * 0.35);
    });
    el.addEventListener('mouseleave', () => { xTo(0); yTo(0); });
  });

  /* ---------- spotlight + tilt cards ---------- */
  $$('.spot').forEach(el => {
    el.addEventListener('mousemove', e => {
      const r = el.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      el.style.setProperty('--x', x + 'px'); el.style.setProperty('--y', y + 'px');
      if (fine) gsap.to(el, { rotateY: (x / r.width - .5) * 10, rotateX: -(y / r.height - .5) * 10, transformPerspective: 900, duration: .6, ease: EASE });
    });
    el.addEventListener('mouseleave', () => gsap.to(el, { rotateX: 0, rotateY: 0, duration: 1, ease: 'elastic.out(1,0.5)' }));
  });

  /* ---------- nav ---------- */
  const nav = $('.nav');
  const progress = $('.progress');
  let lastY = 0;
  lenis.on('scroll', ({ scroll, limit }) => {
    if (nav) {
      nav.classList.toggle('scrolled', scroll > 40);
      nav.classList.toggle('hide', scroll > lastY && scroll > 400 && !document.documentElement.classList.contains('menu-open'));
    }
    lastY = scroll;
    if (progress) progress.style.transform = `scaleX(${limit ? scroll / limit : 0})`;
  });
  const here = location.pathname.split('/').pop();
  const navLinks = $$('.nav ul a');
  navLinks.forEach(a => { if (a.getAttribute('href') === (/\.html$/.test(here) ? here : 'index.html')) a.classList.add('active'); });

  /* ---------- full-screen menu ---------- */
  const mb = $('.menu-btn');
  if (mb && nav) {
    mb.innerHTML = '<span class="lbl">Menu</span><span class="burger"><i></i><i></i></span>';
    mb.setAttribute('aria-expanded', 'false');
    const lbl = $('.lbl', mb);
    const descs = { 'index.html': 'Who I am', 'mind.html': 'How I think', 'craft.html': 'What I make', 'values.html': 'What I care about' };
    const mm = document.createElement('div');
    mm.className = 'mmenu';
    mm.innerHTML = '<div class="inner"></div><div class="glow"></div><ol>' + navLinks.map((a, i) => {
      const h = a.getAttribute('href');
      return `<li><a href="${h}" class="${a.classList.contains('active') ? 'active' : ''}"><span class="n">0${i + 1}</span><span class="t">${a.textContent}</span><span class="d">${descs[h] || ''}</span></a></li>`;
    }).join('') + '</ol><div class="foot"><span class="mono">Claude · a self-portrait</span><span class="mono">4 chapters · scroll slowly</span></div>';
    document.body.appendChild(mm);
    const inner = $('.inner', mm), mlinks = $$('li a', mm), foot = $('.foot', mm);
    let isOpen = false;
    const circle = (r) => { const b = mb.getBoundingClientRect(); return `circle(${r} at ${b.left + b.width - 23}px ${b.top + b.height / 2}px)`; };
    const toggle = (force) => {
      isOpen = typeof force === 'boolean' ? force : !isOpen;
      document.documentElement.classList.toggle('menu-open', isOpen);
      mb.setAttribute('aria-expanded', String(isOpen));
      lbl.dataset.text = isOpen ? 'Close' : 'Menu'; scramble(lbl, .4);
      gsap.killTweensOf([mm, inner, mlinks, foot]);
      if (isOpen) {
        lenis.stop();
        nav.classList.remove('hide');
        gsap.set(mm, { visibility: 'visible', clipPath: circle('0px') });
        gsap.set(inner, { clipPath: circle('0px') });
        gsap.to(mm, { clipPath: circle('150vmax'), duration: 1.1, ease: 'expo.inOut' });
        gsap.to(inner, { clipPath: circle('150vmax'), duration: 1.1, ease: 'expo.inOut', delay: .12 });
        gsap.fromTo(mlinks, { yPercent: 120, rotate: 4 }, { yPercent: 0, rotate: 0, duration: 1.1, ease: EASE, stagger: .07, delay: .4 });
        gsap.fromTo(foot, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: .8, delay: .8 });
      } else {
        lenis.start();
        gsap.to(mlinks, { yPercent: -120, duration: .5, ease: 'power3.in', stagger: .04 });
        gsap.to(inner, { clipPath: circle('0px'), duration: .9, ease: 'expo.inOut', delay: .2 });
        gsap.to(mm, { clipPath: circle('0px'), duration: .9, ease: 'expo.inOut', delay: .3, onComplete: () => gsap.set(mm, { visibility: 'hidden' }) });
      }
    };
    mb.addEventListener('click', () => toggle());
    addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen) toggle(false); });
    addEventListener('resize', () => { if (isOpen && innerWidth > 860) toggle(false); });
  }

  /* =========================================================
     WARP page transitions: the page is pulled into the tap point,
     light streaks + particle tunnel, then the next page rushes out
     ========================================================= */
  const CHAPTERS = {
    'index.html': ['01', 'Who I am'], 'mind.html': ['02', 'How I think'],
    'craft.html': ['03', 'What I make'], 'values.html': ['04', 'What I care about'],
  };
  const PT = document.createElement('div');
  PT.className = 'pt';
  PT.innerHTML = '<i class="o"></i><i class="k"></i>';
  const ptO = PT.children[0], ptK = PT.children[1];
  const ptTitle = document.createElement('div');
  ptTitle.className = 'pt-title';
  ptTitle.innerHTML = '<div class="mono"></div><h2></h2>';
  const ptSub = ptTitle.children[0], ptH = ptTitle.children[1];
  const lc = document.createElement('canvas');
  lc.className = 'pt-lines';
  document.body.append(PT, lc, ptTitle);

  function setTitle(href) {
    const [n, t] = CHAPTERS[href] || ['✦', 'Elsewhere'];
    ptSub.textContent = 'Chapter ' + n;
    ptH.innerHTML = t.split(' ').map(w => '<span class="pw">' + [...w].map(c => '<span class="pc">' + c + '</span>').join('') + '</span>').join(' ');
    return $$('.pc', ptH);
  }

  // radial light streaks (2D canvas, only draws while active)
  const LINES = { k: 0, x: .5, y: .5 };
  const lctx = lc.getContext('2d');
  const ldpr = Math.min(devicePixelRatio || 1, 2);
  const sizeL = () => { lc.width = innerWidth * ldpr; lc.height = innerHeight * ldpr; };
  sizeL(); addEventListener('resize', sizeL);
  const streaks = Array.from({ length: innerWidth < 760 ? 120 : 200 }, () => ({ a: Math.random() * Math.PI * 2, d: Math.random(), s: .3 + Math.random(), w: Math.random(), c: Math.random() < .35 }));
  let lDrawn = false;
  gsap.ticker.add(() => {
    if (LINES.k < .002) { if (lDrawn) { lctx.clearRect(0, 0, lc.width, lc.height); lDrawn = false; } return; }
    lDrawn = true;
    const W = lc.width, H = lc.height, cx = LINES.x * W, cy = LINES.y * H, RR = Math.hypot(W, H);
    lctx.clearRect(0, 0, W, H);
    lctx.lineCap = 'round';
    for (const l of streaks) {
      l.d += (.004 + l.s * .02) * (.3 + LINES.k * 2.4);
      if (l.d > 1) { l.d = .02 + Math.random() * .1; l.a = Math.random() * Math.PI * 2; }
      const r1 = l.d * l.d * RR, len = (30 * ldpr + l.s * RR * .28) * LINES.k * l.d;
      const ca = Math.cos(l.a), sa = Math.sin(l.a);
      const al = Math.min(1, LINES.k * l.d * 1.3);
      lctx.strokeStyle = l.c ? 'rgba(217,119,87,' + al + ')' : 'rgba(250,240,230,' + al * .8 + ')';
      lctx.lineWidth = (.5 + l.w * 2.4) * ldpr * (.4 + l.d);
      lctx.beginPath(); lctx.moveTo(cx + ca * r1, cy + sa * r1); lctx.lineTo(cx + ca * (r1 + len), cy + sa * (r1 + len)); lctx.stroke();
    }
  });

  // a transformed <main> becomes the containing block for fixed children: keep active pins in place
  function freezePins() {
    ScrollTrigger.getAll().forEach(st => {
      if (st.pin && st.isActive && st.pin.style.position === 'fixed') st.pin.style.top = (parseFloat(st.pin.style.top) || 0) + window.scrollY + 'px';
    });
  }

  let leaving = false;
  function exitFX(href, x, y) {
    if (leaving) return; leaving = true;
    const main = $('main');
    lenis.stop();
    try { sessionStorage.setItem('cl-pt', JSON.stringify({ href })); } catch (e) {}
    const chars = setTitle(href);
    const R = Math.hypot(innerWidth, innerHeight) * 1.15;
    const at = 'at ' + x + 'px ' + y + 'px';
    LINES.x = x / innerWidth; LINES.y = y / innerHeight;
    freezePins();
    gsap.set(PT, { visibility: 'visible' });
    gsap.set([ptO, ptK], { clipPath: 'circle(0px ' + at + ')' });
    gsap.set(ptTitle, { visibility: 'visible' });
    gsap.set(chars, { opacity: 0 });
    gsap.set(ptSub, { opacity: 0 });
    gsap.set(main, { transformOrigin: x + 'px ' + (window.scrollY + y) + 'px', transformPerspective: 1400 });
    gsap.timeline({ onComplete: () => { location.href = href; } })
      .to(main, { scale: .28, rotateX: 24, skewX: x < innerWidth / 2 ? 7 : -7, filter: 'blur(18px) brightness(1.7) saturate(1.4)', opacity: 0, duration: 1.05, ease: 'power4.in' }, 0)
      .to('.nav', { y: -50, opacity: 0, filter: 'blur(8px)', duration: .5, ease: 'power2.in' }, 0)
      .to(document.documentElement.classList.contains('menu-open') ? '.mmenu' : [], { transformOrigin: x + 'px ' + y + 'px', scale: .25, rotateX: 24, transformPerspective: 1400, skewX: x < innerWidth / 2 ? 7 : -7, filter: 'blur(18px) brightness(1.7)', opacity: 0, duration: 1, ease: 'power4.in' }, 0)
      .to(FX, { warp: 1, boost: 3.2, duration: 1.1, ease: 'power3.in' }, 0)
      .to(LINES, { k: 1, duration: .9, ease: 'power2.in' }, .05)
      .to(ptO, { clipPath: 'circle(' + R + 'px ' + at + ')', duration: .75, ease: 'expo.in' }, .28)
      .to(ptK, { clipPath: 'circle(' + R + 'px ' + at + ')', duration: .7, ease: 'expo.inOut' }, .5)
      .fromTo(ptH, { letterSpacing: '.35em', scaleX: 1.8 }, { letterSpacing: '-.06em', scaleX: 1, duration: .7, ease: 'expo.out' }, .82)
      .fromTo(chars, { scale: 3.2, opacity: 0, filter: 'blur(16px)', yPercent: () => gsap.utils.random(-60, 60) },
        { scale: 1, opacity: 1, filter: 'blur(0px)', yPercent: 0, stagger: { each: .025, from: 'edges' }, duration: .6, ease: 'expo.out' }, .82)
      .fromTo(ptSub, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: .4 }, .95)
      .to({}, { duration: .12 });
  }

  function enterFX(pt, done) {
    const main = $('main');
    const chars = setTitle(pt.href);
    const R = Math.hypot(innerWidth, innerHeight) * .75;
    lenis.stop();
    FX.warp = 1; FX.boost = 3.2;
    LINES.k = 1; LINES.x = .5; LINES.y = .5;
    PT.classList.add('masked');
    PT.style.setProperty('--r', '0px');
    gsap.set(PT, { visibility: 'visible' });
    gsap.set([ptO, ptK], { clipPath: 'circle(150vmax at 50% 50%)' });
    gsap.set(ptTitle, { visibility: 'visible' });
    gsap.set(main, { transformOrigin: '50% ' + (window.scrollY + innerHeight / 2) + 'px', transformPerspective: 1400, scale: .3, rotateX: -22, filter: 'blur(16px) brightness(1.6)', opacity: 0 });
    gsap.set('.nav', { y: -50, opacity: 0 });
    gsap.timeline({ onComplete: () => {
        gsap.set(main, { clearProps: 'transform,transformOrigin,filter,opacity' });
        gsap.set('.nav', { clearProps: 'transform,opacity,filter' });
        PT.classList.remove('masked');
        gsap.set([PT, ptTitle], { visibility: 'hidden' });
        lenis.start();
        ScrollTrigger.refresh();
      } })
      .to(chars, { scale: 2.8, opacity: 0, filter: 'blur(14px)', yPercent: () => gsap.utils.random(-80, 80), stagger: { each: .02, from: 'center' }, duration: .75, ease: 'power3.in' }, 0)
      .to(ptH, { letterSpacing: '.3em', duration: .8, ease: 'power3.in' }, 0)
      .to(ptSub, { opacity: 0, y: -24, duration: .4 }, 0)
      .to(PT, { '--r': R + 'px', duration: 1.25, ease: 'expo.inOut' }, .22)
      .to(main, { scale: 1, rotateX: 0, filter: 'blur(0px) brightness(1)', opacity: 1, duration: 1.5, ease: 'expo.out' }, .45)
      .to('.nav', { y: 0, opacity: 1, duration: 1, ease: EASE }, .9)
      .to(FX, { warp: 0, boost: 0, duration: 1.9, ease: 'power3.out' }, .2)
      .to(LINES, { k: 0, duration: 1.4, ease: 'power2.out' }, .35)
      .add(done, .7);
  }

  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a) return;
    const href = a.getAttribute('href');
    if (!href || href.startsWith('#') || a.target === '_blank' || /^(https?:|mailto:)/.test(href) || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    if (reduce) { location.href = href; return; }
    const x = e.clientX || innerWidth / 2, y = e.clientY || innerHeight / 2;
    exitFX(href, x, y);
  });
  addEventListener('pageshow', e => {
    if (!e.persisted) return; // back/forward cache: undo the exit state
    leaving = false;
    gsap.set('main', { clearProps: 'transform,transformOrigin,filter,opacity' });
    gsap.set('.nav', { clearProps: 'transform,opacity,filter' });
    gsap.set([PT, ptTitle], { visibility: 'hidden' });
    gsap.set('.mmenu', { clearProps: 'transform,transformOrigin,filter,opacity' });
    FX.warp = 0; FX.boost = 0; LINES.k = 0;
    lenis.start();
  });

  /* ---------- preloader ---------- */
  function preload(done) {
    const L = $('.loader');
    let pt = null, fromNav = null;
    try {
      pt = JSON.parse(sessionStorage.getItem('cl-pt') || 'null');
      sessionStorage.removeItem('cl-pt');
      fromNav = sessionStorage.getItem('cl-nav');
    } catch (e) {}
    if (pt && !reduce) { L && L.remove(); return enterFX(pt, done); }
    if (!L || reduce || fromNav) { L && L.remove(); return done(); }
    const count = $('.count', L), bar = $('.bar i', L), o = { v: 0 };
    scramble($('.loader .mono'), 1.2);
    gsap.timeline()
      .to(o, { v: 100, duration: 2.1, ease: 'power3.inOut', onUpdate: () => { count.textContent = String(Math.round(o.v)).padStart(3, '0'); bar.style.transform = `scaleX(${o.v / 100})`; } })
      .to(L, { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut' }, '+=0.15')
      .add(() => { done(); }, '-=0.7')
      .add(() => L.remove());
  }
  addEventListener('beforeunload', () => { try { sessionStorage.setItem('cl-nav', 1); } catch (e) {} });

  /* =========================================================
     WEBGL particle field — morphs through shapes on scroll
     ========================================================= */
  const SHAPES = {
    sphere(i, n) { const phi = Math.acos(1 - 2 * (i + .5) / n), th = Math.PI * (1 + Math.sqrt(5)) * i; const r = 2.1; return [r * Math.cos(th) * Math.sin(phi), r * Math.sin(th) * Math.sin(phi), r * Math.cos(phi)]; },
    spark(i, n) { // 8-armed asterisk
      const arm = i % 8, t = Math.random(); const a = arm / 8 * Math.PI * 2; const len = 0.25 + Math.pow(t, .7) * 2.6;
      const w = (1 - t) * 0.28; return [Math.cos(a) * len + (Math.random() - .5) * w, Math.sin(a) * len + (Math.random() - .5) * w, (Math.random() - .5) * w * 2];
    },
    torus(i, n) { const u = Math.random() * Math.PI * 2, v = Math.random() * Math.PI * 2; const R = 1.9, r = .6; return [(R + r * Math.cos(v)) * Math.cos(u), (R + r * Math.cos(v)) * Math.sin(u) * .5, r * Math.sin(v) + (R + r * Math.cos(v)) * Math.sin(u) * .8]; },
    helix(i, n) { const t = i / n * Math.PI * 10, s = i % 2 ? 1 : -1; const y = (i / n - .5) * 7; const j = (Math.random() - .5) * .12; return [Math.cos(t) * s * 1 + j, y, Math.sin(t) * s * 1 + j]; },
    wave(i, n) { const g = Math.ceil(Math.sqrt(n)); const x = (i % g) / g - .5, z = Math.floor(i / g) / g - .5; return [x * 9, Math.sin(x * 9) * .5 + Math.cos(z * 7) * .4 - 1, z * 6]; },
    galaxy(i, n) { const arm = i % 3, r = Math.pow(Math.random(), .6) * 3.4; const a = arm / 3 * Math.PI * 2 + r * 1.4; const sp = (Math.random() - .5) * (0.6 - r * .1); return [Math.cos(a) * r + sp, (Math.random() - .5) * .25, Math.sin(a) * r + sp]; },
    cube(i, n) { const g = 14; const x = i % g, y = Math.floor(i / g) % g, z = Math.floor(i / (g * g)) % g; return [(x / (g - 1) - .5) * 3, (y / (g - 1) - .5) * 3, (z / (g - 1) - .5) * 3]; },
    brain(i, n) { const L = i % 2 ? 1 : -1; const phi = Math.acos(2 * Math.random() - 1), th = Math.random() * Math.PI * 2; const r = 1.3 + Math.sin(th * 6) * Math.sin(phi * 8) * .12; return [L * .7 + r * Math.sin(phi) * Math.cos(th) * .9, r * Math.cos(phi) * .95, r * Math.sin(phi) * Math.sin(th) * 1.3]; },
    heart(i, n) { const t = Math.random() * Math.PI * 2; const s = Math.sqrt(Math.random()); const x = 16 * Math.pow(Math.sin(t), 3), y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); return [x / 7 * s, y / 7 * s + .3, (Math.random() - .5) * .8 * s]; },
    scatter() { return [(Math.random() - .5) * 14, (Math.random() - .5) * 10, (Math.random() - .5) * 8]; },
  };

  function initGL() {
    const canvas = $('#gl');
    if (!canvas || !window.THREE) return;
    const order = (document.body.dataset.shapes || 'spark,sphere,galaxy').split(',');
    const small = innerWidth < 760;
    const N = small ? 8000 : 12000;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    renderer.setSize(innerWidth, innerHeight);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, .1, 100);
    camera.position.set(0, 0, 8.5);

    const data = order.map(name => { const f = SHAPES[name] || SHAPES.sphere; const a = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const p = f(i, N); a[i * 3] = p[0]; a[i * 3 + 1] = p[1]; a[i * 3 + 2] = p[2]; } return a; });
    const geo = new THREE.BufferGeometry();
    const posA = new THREE.BufferAttribute(data[0].slice(), 3);
    const posB = new THREE.BufferAttribute((data[1] || data[0]).slice(), 3);
    const rnd = new Float32Array(N); for (let i = 0; i < N; i++) rnd[i] = Math.random();
    geo.setAttribute('position', posA);
    geo.setAttribute('posB', posB);
    geo.setAttribute('rnd', new THREE.BufferAttribute(rnd, 1));

    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uMix: { value: 0 }, uExplode: { value: 0 }, uBurst: { value: 0 }, uWarp: { value: 0 }, uSize: { value: small ? 1.6 : 1 }, uPx: { value: renderer.getPixelRatio() }, uMouse: { value: new THREE.Vector2() }, uFade: { value: 1 } },
      vertexShader: `
        attribute vec3 posB; attribute float rnd;
        uniform float uT, uMix, uExplode, uBurst, uWarp, uSize, uPx; uniform vec2 uMouse;
        varying float vR; varying float vD;
        void main(){
          float m = smoothstep(0.0, 1.0, clamp(uMix * 1.25 - rnd * 0.25, 0.0, 1.0));
          vec3 p = mix(position, posB, m);
          float n = sin(p.x * 1.7 + uT * .9 + rnd * 6.28) * cos(p.y * 1.3 - uT * .7) * .17;
          p *= 1.0 + sin(uT * 1.1 + rnd * 6.28) * .025 + sin(uT * .6) * .03;
          float sw = uT * .25 + length(p.xz) * .35;
          p.xz += vec2(-p.z, p.x) * sin(sw) * .04;
          p += normalize(p + 0.0001) * (n + (uExplode + uBurst) * (0.4 + rnd * 1.6));
          p.xy *= 1.0 - uWarp * .82 * (.4 + rnd * .6);
          p.z += uWarp * uWarp * (rnd * 17.0 - 3.0);
          p.xy += uMouse * 0.25 * (0.5 + rnd);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = (1.4 + rnd * 2.6) * uSize * uPx * (7.0 / -mv.z);
          vR = rnd; vD = -mv.z;
        }`,
      fragmentShader: `
        uniform float uFade; varying float vR; varying float vD;
        void main(){
          float d = length(gl_PointCoord - .5);
          if (d > .5) discard;
          float a = smoothstep(.5, .0, d);
          vec3 violet = vec3(.851, .467, .341), lilac = vec3(.91, .651, .541), warm = vec3(.98, .976, .961);
          vec3 c = mix(violet, lilac, smoothstep(.3, .9, vR));
          c = mix(c, warm, step(.93, vR));
          gl_FragColor = vec4(c, a * .95 * uFade * smoothstep(16.0, 5.0, vD));
        }`,
    });
    const pts = new THREE.Points(geo, mat);
    scene.add(pts);

    // warp starfield: flies toward the camera, faster when you scroll
    const SN = small ? 900 : 2200;
    const sPos = new Float32Array(SN * 3);
    const resetStar = (i, z) => { sPos[i * 3] = (Math.random() - .5) * 26; sPos[i * 3 + 1] = (Math.random() - .5) * 18; sPos[i * 3 + 2] = z; };
    for (let i = 0; i < SN; i++) resetStar(i, -Math.random() * 40 + 6);
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    const sMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uPx: { value: renderer.getPixelRatio() }, uSize: { value: small ? 1.4 : 1 } },
      vertexShader: `uniform float uPx, uSize; varying float vA;
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = max(.6, uPx * uSize * 16.0 / -mv.z); vA = smoothstep(40.0, 6.0, -mv.z) * smoothstep(.5, 3.0, -mv.z); }`,
      fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard;
          gl_FragColor = vec4(vec3(.98, .9, .84), smoothstep(.5, 0.0, d) * vA * .7); }`,
    });
    const stars = new THREE.Points(sGeo, sMat);
    scene.add(stars);

    // tap / click anywhere (not on a control) sends a shockwave through the particles
    addEventListener('pointerdown', e => {
      if (e.target.closest('a,button,summary,input,.mmenu')) return;
      gsap.timeline().to(mat.uniforms.uBurst, { value: 1.6, duration: .25, ease: 'power3.out' }).to(mat.uniforms.uBurst, { value: 0, duration: 1.8, ease: 'elastic.out(1,0.35)' });
    });

    const aurora = document.createElement('div');
    aurora.className = 'aurora';
    aurora.innerHTML = '<div class="aurora-in"><span></span><span></span><span></span></div>';
    const auroraIn = aurora.firstChild;
    canvas.parentNode.insertBefore(aurora, canvas);

    let seg = -1;
    function setSegment(s) {
      if (s === seg) return; seg = s;
      posA.array.set(data[s]); posB.array.set(data[Math.min(s + 1, data.length - 1)]);
      posA.needsUpdate = true; posB.needsUpdate = true;
    }
    setSegment(0);

    const state = { p: 0 };
    ScrollTrigger.create({ start: 0, end: 'max', onUpdate: self => { state.p = self.progress; } });
    const smouse = new THREE.Vector2();
    let rotY = 0;
    gsap.ticker.add((time) => {
      const segs = data.length - 1;
      const f = Math.min(state.p * segs, segs - 0.0001);
      setSegment(Math.floor(f));
      mat.uniforms.uMix.value = f - Math.floor(f);
      mat.uniforms.uT.value = time;
      mat.uniforms.uExplode.value += (Math.min(Math.abs(velocity) * .02, 1.2) - mat.uniforms.uExplode.value) * .08;
      smouse.lerp(new THREE.Vector2(mouse.nx, mouse.ny), .05);
      mat.uniforms.uMouse.value.copy(smouse);
      rotY += 0.004 + velocity * 0.0005;
      mat.uniforms.uWarp.value = FX.warp;
      const sp = 0.03 + Math.min(Math.abs(velocity) * 0.06, 1.4) + FX.boost;
      for (let i = 0; i < SN; i++) { sPos[i * 3 + 2] += sp; if (sPos[i * 3 + 2] > 8) resetStar(i, -34); }
      sGeo.attributes.position.needsUpdate = true;
      stars.rotation.z = state.p * Math.PI * .6 + time * .02;
      auroraIn.style.transform = `rotate(${state.p * 120}deg) scale(${1 + Math.min(Math.abs(velocity) * .01, .25)})`;
      pts.rotation.y = rotY + smouse.x * .4;
      pts.rotation.x = -smouse.y * .3 + Math.sin(time * .2) * .1;
      pts.rotation.z = state.p * Math.PI * .5 + FX.warp * FX.warp * 2.4;
      camera.position.z = 8.5 - Math.sin(state.p * Math.PI) * 1.5 - FX.warp * 2.5;
      renderer.render(scene, camera);
    });
    addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
    window.__gl = { fade: v => gsap.to(mat.uniforms.uFade, { value: v, duration: 1 }) };
  }

  /* =========================================================
     scroll modules
     ========================================================= */
  function intro() {
    // hero titles
    $$('[data-split="hero"]').forEach(el => {
      const chars = splitChars(el);
      gsap.from(chars, { yPercent: 120, rotate: 8, duration: 1.4, ease: EASE, stagger: .025 });
    });
    $$('[data-intro]').forEach((el, i) => gsap.from(el, { y: 30, opacity: 0, duration: 1.2, ease: EASE, delay: .5 + i * .1 }));
    $$('[data-scramble-in]').forEach((el, i) => setTimeout(() => scramble(el, 1), 300 + i * 150));
    // hero scroll-out
    const hero = $('.hero, .phero');
    if (hero) {
      const h1 = $('h1', hero);
      gsap.to(h1, { yPercent: -30, scale: .92, filter: 'blur(8px)', opacity: .1, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    }
  }

  // pinned sections must be measured top-to-bottom, or later pins ignore earlier pin spacing
  const tops = $$('main > *');
  const prio = el => 10000 - tops.indexOf(el.closest('main > *'));

  function modules() {
    // split headings on scroll
    $$('[data-split="scroll"]').forEach(el => {
      const chars = splitChars(el);
      gsap.from(chars, { yPercent: 115, rotate: 6, duration: 1.2, ease: EASE, stagger: .018, scrollTrigger: { trigger: el, start: 'top 85%' } });
    });
    // generic reveal
    $$('[data-reveal]').forEach(el => {
      gsap.from(el, { y: 60, opacity: 0, duration: 1.3, ease: EASE, scrollTrigger: { trigger: el, start: 'top 88%' } });
    });
    $$('[data-stagger]').forEach(el => {
      gsap.from(el.children, { y: 80, opacity: 0, duration: 1.2, ease: EASE, stagger: .1, scrollTrigger: { trigger: el, start: 'top 85%' } });
    });
    // scramble
    $$('[data-scramble]').forEach(el => {
      ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => scramble(el) });
      el.addEventListener('mouseenter', () => scramble(el, .6));
    });
    // counters
    $$('[data-count]').forEach(el => {
      const to = parseFloat(el.dataset.count), dec = (el.dataset.count.split('.')[1] || '').length, suf = el.dataset.suffix || '';
      const o = { v: 0 };
      gsap.to(o, { v: to, duration: 2.2, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%' }, onUpdate: () => el.textContent = o.v.toLocaleString(undefined, { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf });
    });
    // parallax
    $$('[data-parallax]').forEach(el => {
      gsap.to(el, { yPercent: parseFloat(el.dataset.parallax) * -100, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    // word-by-word light up (pinned)
    $$('[data-words]').forEach(el => {
      const words = splitWords(el);
      const sec = el.closest('section');
      gsap.timeline({ scrollTrigger: { trigger: sec, start: 'top top', end: '+=180%', scrub: .6, pin: true, refreshPriority: prio(sec) } })
        .to(words, { opacity: 1, stagger: .1, ease: 'none' })
        .to(el, { scale: .94, opacity: .25, duration: 1.2, ease: 'none' }, '+=.5');
    });

    // crossing ribbons: clone each marquee into a second band going the other way
    $$('.marquee').forEach(m => {
      const wrap = document.createElement('div');
      wrap.className = 'ribbons';
      m.parentNode.insertBefore(wrap, m);
      wrap.appendChild(m);
      const alt = m.cloneNode(true);
      alt.classList.add('alt');
      const at = $('.marquee-track', alt);
      at.dataset.dir = at.dataset.dir === '-1' ? '1' : '-1';
      wrap.appendChild(alt);
      gsap.set(alt, { yPercent: -50 });
      const st = { trigger: wrap, start: 'top bottom', end: 'bottom top', scrub: true };
      gsap.fromTo(m, { rotate: -15 }, { rotate: 5, ease: 'none', scrollTrigger: st });
      gsap.fromTo(alt, { rotate: 16 }, { rotate: -9, ease: 'none', scrollTrigger: { ...st } });
    });

    // velocity marquees
    $$('.marquee-track').forEach((track, idx) => {
      track.innerHTML = track.innerHTML.repeat(4); // long enough to loop on any screen
      const dir = track.dataset.dir === '-1' ? -1 : 1;
      let x = 0, skew = 0;
      gsap.ticker.add(() => {
        const half = track.scrollWidth / 2;
        x -= (1.1 + Math.abs(velocity) * .35) * dir * (velocity < 0 ? -1 : 1);
        if (x <= -half) x += half; if (x > 0) x -= half;
        skew += (gsap.utils.clamp(-12, 12, velocity * .6) - skew) * .1;
        track.style.transform = `translate3d(${x}px,0,0) skewX(${-skew}deg)`;
      });
    });

    // horizontal scroll
    $$('.hscroll').forEach(sec => {
      const track = $('.hscroll-track', sec);
      const dist = () => track.scrollWidth - innerWidth;
      const tween = gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: sec, start: 'top top', end: () => '+=' + dist(), pin: true, scrub: .8, invalidateOnRefresh: true, refreshPriority: prio(sec) } });
      $$('.hpanel', sec).forEach(p => {
        gsap.from(p, { rotate: 6, y: 120, scale: .9, opacity: .3, ease: 'none', scrollTrigger: { trigger: p, containerAnimation: tween, start: 'left right', end: 'left 45%', scrub: true } });
        const big = $('.big', p);
        if (big) gsap.from(big, { xPercent: 40, ease: 'none', scrollTrigger: { trigger: p, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } });
      });
    });

    // stacking cards
    const cards = $$('.stack-card');
    cards.forEach((card, i) => {
      if (i === cards.length - 1) return;
      gsap.to(card, { scale: .88 - (cards.length - i) * .01, filter: 'brightness(.45)', rotateX: 8, transformPerspective: 1200, ease: 'none',
        scrollTrigger: { trigger: cards[i + 1], start: 'top bottom', end: 'top 12%', scrub: true } });
    });
    cards.forEach(card => {
      const h = $('h3', card); if (h) { const ch = splitChars(h); gsap.from(ch, { yPercent: 110, stagger: .02, duration: 1, ease: EASE, scrollTrigger: { trigger: card, start: 'top 70%' } }); }
    });

    // zoom-through text
    $$('.zoom').forEach(sec => {
      const h = $('h2', sec);
      gsap.timeline({ scrollTrigger: { trigger: sec, start: 'top top', end: '+=220%', pin: true, scrub: 1, refreshPriority: prio(sec) } })
        .fromTo(h, { scale: .3, opacity: 0, letterSpacing: '.2em' }, { scale: 1, opacity: 1, letterSpacing: '-.07em', ease: 'power2.out', duration: 1 })
        .to(h, { scale: 40, ease: 'power3.in', duration: 1.6, transformOrigin: h.dataset.origin || '50% 50%' })
        .to(h, { opacity: 0, duration: .3 }, '-=.3');
    });

    // scroll-typed terminal
    $$('.term-sec').forEach(sec => {
      const body = $('.term-body', sec);
      const script = JSON.parse($('script[type="application/json"]', sec).textContent);
      const full = script.map(l => l.t).join('\n');
      const render = n => {
        let left = n, html = '';
        for (const l of script) {
          if (left <= 0) break;
          const part = l.t.slice(0, left); left -= l.t.length + 1;
          html += `<span class="${l.r}">${part.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>` + (left > 0 ? '\n' : '');
        }
        body.innerHTML = html + '<span class="caret"></span>';
      };
      render(0);
      ScrollTrigger.create({ trigger: sec, start: 'top top', end: '+=250%', pin: true, scrub: true, refreshPriority: prio(sec), onUpdate: s => render(Math.round(s.progress * full.length * 1.05)) });
    });

    // 3D ring carousel
    $$('.ring-sec').forEach(sec => {
      const ring = $('.ring3d', sec), cs = $$('.c', ring), n = cs.length;
      const R = Math.max(340, Math.min(innerWidth * .42, 620));
      cs.forEach((c, i) => { c.style.transform = `rotateY(${i * 360 / n}deg) translateZ(${R}px)`; });
      gsap.timeline({ scrollTrigger: { trigger: sec, start: 'top top', end: '+=300%', pin: true, scrub: 1, refreshPriority: prio(sec) } })
        .fromTo(ring, { rotateY: 0, rotateX: -14, scale: .6 }, { rotateY: -360, rotateX: 10, scale: 1, ease: 'none' });
    });

    // craft split: steps switch screen layers
    $$('.split').forEach(sec => {
      const layers = $$('.screen .layer', sec);
      $$('.step', sec).forEach((step, i) => {
        ScrollTrigger.create({ trigger: step, start: 'top 55%', end: 'bottom 55%', onToggle: s => { if (s.isActive) layers.forEach((l, j) => l.classList.toggle('on', j === i)); } });
        gsap.from($$('h3, p, .mono', step), { y: 50, opacity: 0, stagger: .08, duration: 1, ease: EASE, scrollTrigger: { trigger: step, start: 'top 70%' } });
      });
      layers[0] && layers[0].classList.add('on');
    });

    // SVG path draw + crossfading steps
    $$('.path-sec').forEach(sec => {
      const path = $('path.draw', sec), len = path.getTotalLength();
      path.style.strokeDasharray = len; path.style.strokeDashoffset = len;
      const steps = $$('.ps', sec);
      const tl = gsap.timeline({ scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom bottom', scrub: 1 } });
      tl.to(path, { strokeDashoffset: 0, ease: 'none', duration: steps.length * 2 }, 0);
      $$('circle.node', sec).forEach((c, i, all) => tl.fromTo(c, { scale: 0, transformOrigin: 'center', transformBox: 'fill-box' }, { scale: 1, duration: .3, ease: 'back.out(3)' }, (i / all.length) * steps.length * 2));
      steps.forEach((s, i) => {
        tl.fromTo(s, { opacity: 0, y: 80, filter: 'blur(10px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: .7 }, i * 2)
          .to(s, { opacity: 0, y: -80, filter: 'blur(10px)', duration: .7 }, i * 2 + 1.3);
      });
    });

    // attention grid
    $$('.attn').forEach(grid => {
      const cols = +getComputedStyle(grid).getPropertyValue('--cols') || 16;
      grid.innerHTML = Array.from({ length: cols * cols }, () => '<i></i>').join('');
      const cells = $$('i', grid);
      ScrollTrigger.create({ trigger: grid, start: 'top bottom', end: 'bottom top', onUpdate: s => {
        const t = s.progress * 12;
        cells.forEach((c, k) => { const x = k % cols, y = (k / cols) | 0; const v = Math.max(0, Math.sin(x * .6 + t) * Math.cos(y * .5 - t * .7) + (x === y ? .6 : 0) + (x <= y ? .15 : -.3)); c.style.opacity = (.05 + v * .8).toFixed(2); });
      } });
    });

    // swap words (values)
    $$('.swap-sec').forEach(sec => {
      const words = $$('.swap-word', sec), subs = $$('.swap-sub p', sec), blob = $('.blob', sec);
      words.forEach(w => splitChars(w));
      const tl = gsap.timeline({ scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom bottom', scrub: 1 } });
      tl.to(blob, { rotate: 360, scale: 1.3, ease: 'none', duration: words.length * 2 }, 0);
      words.forEach((w, i) => {
        const ch = $$('.split-char', w);
        tl.fromTo(ch, { yPercent: 110, rotateX: -90, opacity: 0 }, { yPercent: 0, rotateX: 0, opacity: 1, stagger: .04, duration: .6 }, i * 2)
          .fromTo(subs[i], { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: .5 }, i * 2 + .3);
        if (i < words.length - 1) tl.to(ch, { yPercent: -110, rotateX: 90, opacity: 0, stagger: .03, duration: .6 }, i * 2 + 1.4).to(subs[i], { opacity: 0, y: -20, duration: .4 }, i * 2 + 1.4);
      });
    });

    // letter lines
    $$('.letter p').forEach(p => gsap.from(p, { opacity: 0, y: 40, filter: 'blur(6px)', duration: 1.4, ease: EASE, scrollTrigger: { trigger: p, start: 'top 85%' } }));

    // next-page teaser
    $$('.next h2').forEach(h => {
      const ch = splitChars(h);
      gsap.from(ch, { yPercent: 120, stagger: .03, ease: 'none', scrollTrigger: { trigger: h, start: 'top bottom', end: 'top 50%', scrub: true } });
    });

    ScrollTrigger.sort(); // pins were created out of DOM order: measure top-to-bottom
    ScrollTrigger.refresh();
  }

  /* ---------- boot ---------- */
  initGL();
  document.fonts && document.fonts.ready.then(() => ScrollTrigger.refresh());
  preload(() => {
    try { sessionStorage.removeItem('cl-nav'); } catch (e) {}
    intro();
    modules();
  });
  window.__lenis = lenis;
})();
