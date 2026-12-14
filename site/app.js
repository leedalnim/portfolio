// leedalnim 포트폴리오 — 화면 동작 (프레임워크 없이 가볍게)
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const S = window.SITE || {};
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, reduce ? 0 : ms));
  const blinds = $('.blinds');

  /* ---------- 블라인드 (세로 막대 4개) ---------- */
  async function cover(color = '#142FB2') {
    blinds.style.setProperty('--bc', color);
    blinds.classList.remove('out');
    blinds.classList.add('on');
    await wait(780);
  }
  async function uncover() {
    blinds.classList.add('out');
    await wait(780);
    blinds.classList.remove('on', 'out');
  }

  // 페이지 이동: 막대가 덮은 뒤 이동, 새 페이지에서는 막대가 걷히며 시작
  if (sessionStorage.getItem('pf-nav')) {
    sessionStorage.removeItem('pf-nav');
    // 새 페이지는 막대가 이미 덮인 상태에서 시작 (다시 내려오는 움직임 없이 바로 걷히게)
    blinds.classList.add('instant', 'on');
    void blinds.offsetWidth;
    blinds.classList.remove('instant');
    requestAnimationFrame(() => requestAnimationFrame(uncover));
  }
  document.addEventListener('click', async (e) => {
    const a = e.target.closest('a[data-nav]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname && url.search === location.search && !layer.classList.contains('open')) return;
    e.preventDefault();
    closeMenu(true);
    await cover();
    try {
      sessionStorage.setItem('pf-nav', '1');
    } catch {}
    location.href = url.href;
  });
  addEventListener('pageshow', (e) => {
    if (e.persisted) blinds.classList.remove('on', 'out');
  });

  /* ---------- 나타나기 ---------- */
  const io = new IntersectionObserver(
    (en) =>
      en.forEach((x) => {
        if (x.isIntersecting) {
          x.target.classList.add('in');
          io.unobserve(x.target);
        }
      }),
    { rootMargin: '0px 0px -8% 0px' },
  );
  // 코드 섹션(관리자에서 HTML로 짠 목업)도 기본 섹션처럼 큰 덩어리마다 차례로 떠오르게.
  // 자체 transform(회전 등)이 있는 덩어리는 모양이 바뀌지 않게 투명도만 바꾼다.
  const markCode = (root) => $$('.dt-code', root).forEach((sec) => {
    let k = 0;
    [...sec.children].forEach((el) => {
      if (el.matches('style,script,link,.lb,.tx,.rv') || el.classList.contains('rv-fade')) return;
      const t = getComputedStyle(el).transform;
      el.classList.add(t && t !== 'none' ? 'rv-fade' : 'rv');
      el.style.setProperty('--d', String(2 + k++ * 2));
    });
  });
  markCode(document);
  $$('.rv, .rv-fade').forEach((el) => io.observe(el));

  /* ---------- 위로 ---------- */
  $$('[data-top]').forEach((b) => b.addEventListener('click', () => scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })));
  // 따라다니는 Top 버튼: 조금 내려가면 나타남
  const toTop = $('.to-top');
  if (toTop) {
    const onScroll = () => toTop.classList.toggle('on', scrollY > innerHeight * 0.6);
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }
  // Back: 이 사이트에서 왔으면 뒤로, 아니면 처음으로
  $$('[data-back]').forEach((b) =>
    b.addEventListener('click', (e) => {
      if (document.referrer.startsWith(location.origin) && history.length > 1) {
        e.preventDefault();
        history.back();
      }
    }),
  );
  // 모바일 메인 입력창은 짧은 안내 문구
  const mq = matchMedia('(max-width: 1023px)');
  const ph = () => $$('[data-ph-mo]').forEach((i) => {
    i.dataset.phPc ??= i.placeholder;
    i.placeholder = mq.matches ? i.dataset.phMo : i.dataset.phPc;
  });
  mq.addEventListener?.('change', ph);
  ph();

  /* ---------- 모바일 전체 메뉴 ---------- */
  const menu = $('#menu');
  const menuBtn = $('[data-menu]');
  async function openMenu() {
    await cover('#142FB2');
    menu.classList.add('open');
    menuBtn?.setAttribute('aria-expanded', 'true');
    document.body.classList.add('locked');
    blinds.classList.remove('on', 'out');
    requestAnimationFrame(() => menu.classList.add('ready'));
    $('.close', menu)?.focus();
  }
  function closeMenu(instant) {
    if (!menu.classList.contains('open')) return;
    menu.classList.remove('ready');
    const end = () => {
      menu.classList.remove('open');
      document.body.classList.remove('locked');
      menuBtn?.setAttribute('aria-expanded', 'false');
    };
    if (instant) return end();
    setTimeout(end, reduce ? 0 : 250);
    menuBtn?.focus();
  }
  menuBtn?.addEventListener('click', openMenu);
  $('[data-menu-close]')?.addEventListener('click', () => closeMenu());

  /* ---------- 구분 탭 (ALL / WORK / NOT WORK) ---------- */
  // 목록 바꿀 때 잠깐 흐려졌다가 남은 항목이 차례로 떠오르게
  function fadeSwap(box, change, sel) {
    if (reduce) return change();
    box.classList.add('fading');
    setTimeout(() => {
      change();
      box.classList.remove('fading');
      $$(sel, box)
        .filter((el) => !el.hidden)
        .forEach((el, k) => {
          el.classList.remove('fi');
          void el.offsetWidth;
          el.style.setProperty('--k', Math.min(k, 12));
          el.classList.add('fi');
        });
    }, 180);
  }
  function setupList(scope, getItems, onChange) {
    const tabs = $(`[data-tabs="${scope}"]`);
    if (!tabs) return null;
    const state = { kind: '' };
    tabs.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      state.kind = b.dataset.kind;
      $$('button', tabs).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      onChange(state);
    });
    return state;
  }

  // 메인 아카이브
  const homeList = $('[data-list="home"]');
  if (homeList) {
    setupList('home', null, ({ kind }) => {
      fadeSwap(homeList, () => $$('li[data-kind]', homeList).forEach((li) => (li.hidden = !!kind && li.dataset.kind !== kind)), 'li[data-kind]');
    });
    // 마우스를 따라다니는 미리보기 사진
    const peek = $('.peek');
    let raf = 0,
      mx = 0,
      my = 0,
      px = 0,
      py = 0;
    const loop = () => {
      px += (mx - px) * 0.18;
      py += (my - py) * 0.18;
      peek.style.left = px + 'px';
      peek.style.top = py + 'px';
      raf = Math.abs(mx - px) + Math.abs(my - py) > 0.5 ? requestAnimationFrame(loop) : 0;
    };
    homeList.addEventListener('mousemove', (e) => {
      const a = e.target.closest('a[data-peek]');
      if (!a || !a.dataset.peek) return peek.classList.remove('on');
      if (peek.dataset.src !== a.dataset.peek) {
        // 줄마다 조금씩 다른 각도로 기울여서 보여 준다
        const n = [...homeList.querySelectorAll('a[data-peek]')].indexOf(a);
        peek.style.setProperty('--rot', [-4, 3, -2, 5, -6, 2, -3, 6, -1, 4][n % 10] + 'deg');
        peek.dataset.src = a.dataset.peek;
        peek.style.backgroundImage = `url("${a.dataset.peek}")`;
      }
      mx = e.clientX + 170;
      my = e.clientY - 20;
      if (!peek.classList.contains('on')) {
        px = mx;
        py = my;
      }
      peek.classList.add('on');
      if (!raf) raf = requestAnimationFrame(loop);
    });
    homeList.addEventListener('mouseleave', () => peek.classList.remove('on'));
  }

  // 프로젝트 목록: 칩(필터) + 탭(구분) + 정렬
  const cards = $('[data-list="cards"]');
  if (cards) {
    const NAMES = { ux: 'UX DESIGN', visual: 'VISUAL DESIGN', ai: 'AI WORKFLOW', solo: 'SOLO BUILD' };
    const params = new URLSearchParams(location.search);
    const st = { kind: '', f: NAMES[params.get('f')] ? params.get('f') : '' };
    const sel = $('[data-sel]');
    const apply = () => {
      let shown = 0;
      $$('.card', cards).forEach((c) => {
        const ok = (!st.kind || c.dataset.kind === st.kind) && (!st.f || c.dataset.f.split(' ').includes(st.f));
        c.hidden = !ok;
        if (ok) shown++;
      });
      $('[data-empty]').hidden = shown > 0;
      $$('.chip[data-chip]').forEach((c) => {
        c.classList.toggle('dim', !!st.f && c.dataset.chip !== st.f);
        c.classList.toggle('on', c.dataset.chip === st.f);
        c.setAttribute('aria-pressed', String(c.dataset.chip === st.f));
      });
      sel.classList.toggle('on', !!st.f);
      if (st.f) {
        const b = $('[data-sel-name]');
        b.textContent = NAMES[st.f];
        const x = document.createElement('i');
        x.className = 'x';
        x.setAttribute('aria-hidden', 'true');
        b.append(x);
      }
      // 탭 숫자도 걸러진 기준으로
      const base = $$('.card', cards).filter((c) => !st.f || c.dataset.f.split(' ').includes(st.f));
      $$('[data-tabs="cards"] button').forEach((b) => {
        const k = b.dataset.kind;
        b.querySelector('sup').textContent = base.filter((c) => !k || c.dataset.kind === k).length;
      });
      const u = new URL(location.href);
      st.f ? u.searchParams.set('f', st.f) : u.searchParams.delete('f');
      history.replaceState(history.state, '', u);
    };
    setupList('cards', null, ({ kind }) => {
      st.kind = kind;
      fadeSwap(cards, apply, '.card');
    });
    $$('.chip[data-chip]').forEach((c) =>
      c.addEventListener('click', (e) => {
        e.preventDefault();
        st.f = st.f === c.dataset.chip ? '' : c.dataset.chip;
        c.classList.remove('tap');
        void c.offsetWidth;
        c.classList.add('tap');
        fadeSwap(cards, apply, '.card');
      }),
    );
    $('[data-sel-name]').addEventListener('click', () => {
      st.f = '';
      fadeSwap(cards, apply, '.card');
    });
    $('[data-clear]').addEventListener('click', () => {
      st.f = '';
      st.kind = '';
      $$('[data-tabs="cards"] button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === 0)));
      apply();
    });
    const sortBtn = $('[data-sort]');
    sortBtn.addEventListener('click', () => {
      const list = $$('.card', cards).reverse();
      list.forEach((c) => cards.insertBefore(c, $('[data-empty]')));
      sortBtn.textContent = sortBtn.textContent.includes('최신') ? '오래된순 ↑' : '최신순 ↓';
    });
    apply();
  }

  /* ---------- 상세: 목록 위에 덮이는 팝업 ---------- */
  const layer = $('#layer');
  const scroller = $('.scroll', layer);
  const cache = new Map();
  let opener = null;
  let listUrl = null;
  const getDetail = (url) => {
    if (!cache.has(url))
      cache.set(
        url,
        fetch(url)
          .then((r) => (r.ok ? r.text() : Promise.reject()))
          .then((t) => new DOMParser().parseFromString(t, 'text/html').querySelector('#detail'))
          .catch(() => (cache.delete(url), null)),
      );
    return cache.get(url);
  };
  // 목록 카드 호버 모자이크: 화면에 떠 있는 썸네일을 그 자리에서 칸으로 쪼갠다 (가로 칸 수: 잘게 → 굵게)
  const MZ = [80, 52, 34, 24];
  // 칸 단계별 작은 그림을 미리 만들어 둔다 (화면에 보이는 카드부터, 브라우저가 한가할 때). 호버 때는 키워 그리기만 한다
  function mzPrep(card) {
    const img = card.querySelector('.th img');
    if (!img || !img.complete || !img.naturalWidth && !/\.svg/i.test(img.currentSrc || img.src)) return null;
    const W = card.clientWidth, H = card.clientHeight;
    if (!W || !H) return null;
    const key = W + 'x' + H + (img.currentSrc || img.src);
    if (card._mzf && card._mzf.key === key) return card._mzf;
    const iw = img.naturalWidth || W, ih = img.naturalHeight || H;
    const frames = MZ.map((cols) => {
      const rows = Math.max(1, Math.round((cols * H) / W));
      const f = document.createElement('canvas');
      f.width = cols; f.height = rows;
      // object-fit: cover, 위쪽 기준. 원본 픽셀 좌표로 자르면 srcset 이미지(고해상도)에서 확대돼 보여서, 이미지 전체를 비율대로 그려 넘치는 부분을 잘라낸다
      const sc = Math.max(cols / iw, rows / ih);
      f.getContext('2d').drawImage(img, (cols - iw * sc) / 2, 0, iw * sc, ih * sc);
      return f;
    });
    let cv = card.querySelector('canvas.mz');
    if (!cv) {
      cv = document.createElement('canvas');
      cv.className = 'mz';
      cv.setAttribute('aria-hidden', 'true');
      card.querySelector('.th').appendChild(cv);
    }
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return (card._mzf = { key, frames, cv, ctx, W, H });
  }
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 60));
  const mzIO = 'IntersectionObserver' in window && matchMedia('(hover: hover)').matches
    ? new IntersectionObserver((es) => es.forEach((e) => {
        if (!e.isIntersecting) return;
        mzIO.unobserve(e.target);
        const img = e.target.querySelector('.th img');
        const go = () => idle(() => { try { mzPrep(e.target); } catch {} });
        if (img && !img.complete) img.addEventListener('load', go, { once: true }); else go();
      }), { rootMargin: '300px' })
    : null;
  const mzWatch = () => mzIO && $$('.card').forEach((c) => !c._mzw && (c._mzw = 1, mzIO.observe(c)));
  mzWatch();
  if (mzIO) new MutationObserver(mzWatch).observe(document.body, { childList: true, subtree: true });

  function mosaic(card, on) {
    const st = card._mz || (card._mz = { k: -1, t: 0 });
    clearTimeout(st.t);
    let m;
    try { m = mzPrep(card); } catch { m = null; }
    if (!m) return;
    const draw = (k) => { const f = m.frames[k]; m.ctx.drawImage(f, 0, 0, f.width, f.height, 0, 0, m.W, m.H); };
    if (on) {
      if (reduce) { st.k = MZ.length - 1; draw(st.k); m.cv.classList.add('on'); return; }
      const up = () => { if (st.k < MZ.length - 1) { draw(++st.k); m.cv.classList.add('on'); st.t = setTimeout(up, 45); } };
      up();
    } else {
      const down = () => {
        if (st.k > 0 && !reduce) { draw(--st.k); st.t = setTimeout(down, 30); }
        else { st.k = -1; m.cv.classList.remove('on'); }
      };
      down();
    }
  }
  const hoverCard = (e, on) => {
    const card = e.target.closest?.('.card');
    if (!card || (e.relatedTarget && card.contains(e.relatedTarget))) return;
    if (e.pointerType && e.pointerType !== 'mouse') return;
    mosaic(card, on);
  };
  document.addEventListener('pointerover', (e) => hoverCard(e, true));
  document.addEventListener('pointerout', (e) => hoverCard(e, false));
  document.addEventListener('focusin', (e) => e.target.matches?.('.card') && mosaic(e.target, true));
  document.addEventListener('focusout', (e) => e.target.matches?.('.card') && mosaic(e.target, false));

  // 마우스를 올리는 순간 미리 받아 둔다
  document.addEventListener('pointerover', (e) => {
    const a = e.target.closest('a[data-detail]');
    if (a) getDetail(a.href);
  });
  let dio;
  async function openDetail(url, push = true, replace = false) {
    const node = await getDetail(url);
    if (!node) return (location.href = url);
    if (!layer.classList.contains('open')) {
      listUrl = location.href;
      await cover();
      layer.classList.add('open');
      layer.setAttribute('aria-hidden', 'false');
      document.body.classList.add('locked');
    } else {
      layer.classList.remove('ready');
      await wait(250);
    }
    scroller.replaceChildren(document.importNode(node, true));
    scroller.scrollTop = 0;
    // 상세 안에서도 스크롤하면 글·이미지가 차례로 떠오르게 (팝업은 자체 스크롤 영역이라 따로 관찰)
    dio?.disconnect();
    dio = new IntersectionObserver(
      (en) => en.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('in'); dio.unobserve(x.target); } }),
      { root: scroller, rootMargin: '0px 0px -8% 0px' },
    );
    markCode(scroller);
    $$('.rv, .rv-fade', scroller).forEach((el) => dio.observe(el));
    autoScroll(scroller);
    if (push) history[replace ? 'replaceState' : 'pushState']({ detail: url }, '', url);
    if (push) trackView(); // 상세를 겹쳐 열 때도 한 번 기록
    document.title = (node.querySelector('.dt-ttl')?.textContent || '') + ' — DALNIM';
    if (blinds.classList.contains('on')) uncover(); // 덮을 때와 같은 방향으로 이어서 걷힘
    requestAnimationFrame(() => layer.classList.add('ready'));
    $('.dt-close', scroller)?.focus({ preventScroll: true });
  }
  async function closeDetail(push = true) {
    if (!layer.classList.contains('open')) return;
    layer.classList.remove('ready');
    blinds.style.setProperty('--bc', '#142FB2');
    blinds.classList.add('on');
    await wait(450);
    layer.classList.remove('open');
    layer.setAttribute('aria-hidden', 'true');
    scroller.replaceChildren();
    document.body.classList.remove('locked');
    await uncover();
    if (push && listUrl) history.pushState(null, '', listUrl);
    document.title = document.querySelector('title')?.textContent || document.title;
    opener?.focus({ preventScroll: true });
  }
  const standalone = !!$('#main > #detail');
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-detail]');
    if (a && !standalone && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
      e.preventDefault();
      if (!a.closest('#layer')) opener = a;
      openDetail(a.href, true, !!a.closest('#layer'));
      return;
    }
    const c = e.target.closest('a[data-close]');
    if (c && layer.classList.contains('open')) {
      e.preventDefault();
      if (history.state?.detail) history.back();
      else closeDetail();
    }
  });
  addEventListener('popstate', (e) => {
    if (e.state?.detail) openDetail(e.state.detail, false);
    else if (layer.classList.contains('open')) closeDetail(false);
  });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (menu.classList.contains('open')) closeMenu();
    else if (layer.classList.contains('open')) history.state?.detail ? history.back() : closeDetail();
  });
  // 상세 단독 페이지에서 닫기 → 목록으로
  if (standalone) document.documentElement.classList.add('is-detail');


  /* ---------- 화면 미리보기 자동 스크롤 (상세 페이지의 PC·노트북 화면 등) ----------
     평소에는 천천히 내려갔다 올라오고, 마우스를 올리거나 손가락으로 만지면 멈춰서 직접 스크롤할 수 있다.
     손을 떼면 그 위치에서 다시 이어서 움직인다. data-autoscroll 값 = 끝까지 내려가는 데 걸리는 초 */
  function autoScroll(root = document) {
    $$('[data-autoscroll]', root).forEach((el) => {
      if (el._as) return;
      const st = (el._as = { dir: 1, hold: performance.now() + 1500, user: false, resume: 0, last: 0, pos: 0, vis: false });
      const sec = parseFloat(el.dataset.autoscroll) || 10;
      const stop = () => { st.user = true; clearTimeout(st.resume); };
      const go = (ms) => { clearTimeout(st.resume); st.resume = setTimeout(() => { st.user = false; st.pos = el.scrollTop; st.hold = performance.now() + 400; }, ms); };
      el.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && stop());
      el.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && go(600));
      el.addEventListener('touchstart', stop, { passive: true });
      el.addEventListener('touchend', () => go(2500), { passive: true });
      el.addEventListener('wheel', () => { stop(); if (!el.matches(':hover')) go(2500); }, { passive: true });
      new IntersectionObserver(([en]) => { st.vis = en.isIntersecting; }).observe(el);
      // 전체 화면 보기 버튼 (누르면 긴 화면 전체를 레이어 팝업으로)
      const img = el.querySelector('img');
      const host = el.parentElement;
      if (img && host && !host.querySelector(':scope > .fv-btn')) {
        if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'fv-btn';
        b.textContent = '전체 화면 보기 ↗';
        b.addEventListener('click', () => fullView(img));
        el.after(b);
      }
      if (reduce) return;
      const tick = (t) => {
        if (!el.isConnected) return;
        const dt = Math.min(64, t - (st.last || t));
        st.last = t;
        const max = el.scrollHeight - el.clientHeight;
        if (st.vis && !st.user && max > 0 && t > st.hold) {
          const v = (max / sec / 1000) * (st.dir > 0 ? 1 : 1.6);
          st.pos = Math.min(max, Math.max(0, st.pos + st.dir * v * dt));
          el.scrollTop = st.pos;
          if (st.pos >= max) { st.dir = -1; st.hold = t + 2200; }
          else if (st.pos <= 0) { st.dir = 1; st.hold = t + 1800; }
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }
  autoScroll();

  /* ---------- 방문 기록 (통계용) ----------
     관리자로 로그인한 브라우저는 빼고, 페이지를 열 때마다 한 번 보낸다. 쿠키·IP는 쓰지 않는다.
     주소 끝에 ?me 를 붙여 한 번 열면 그 기기는 앞으로 기록하지 않는다 (휴대폰·회사 PC용). */
  try {
    const q = new URLSearchParams(location.search);
    if (q.has('me')) {
      localStorage.setItem('pf-no-track', '1');
      q.delete('me');
      history.replaceState(history.state, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
    }
  } catch {}
  function track(data) {
    if (!S.track) return;
    try { if (localStorage.getItem('pf-no-track')) return; } catch {}
    try { fetch(S.track, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(data), keepalive: true }).catch(() => {}); } catch {}
  }
  function trackView() {
    const path = location.pathname.replace(S.base, '/') || '/';
    const m = path.match(/^\/projects\/([^/]+)\//);
    let ref = '';
    try { const r = new URL(document.referrer); if (r.host !== location.host) ref = r.host.replace(/^www\./, ''); } catch {}
    const w = window.innerWidth;
    track({ type: 'view', path, slug: m ? decodeURIComponent(m[1]) : '', ref, device: w < 768 ? 'mobile' : w < 1024 ? 'tablet' : 'pc' });
  }
  trackView();

  /* ---------- 전체 화면 보기 레이어 팝업 ---------- */
  function fullView(img) {
    let d = $('dialog.fv');
    if (!d) {
      d = document.createElement('dialog');
      d.className = 'fv';
      d.setAttribute('aria-label', '전체 화면 보기');
      d.innerHTML = '<div class="fv-top"><span class="fv-ttl"></span><button type="button" class="close" data-fv-close>Close <span class="x" aria-hidden="true"></span></button></div><div class="fv-body"><img alt=""></div>';
      document.body.append(d);
      d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-fv-close]')) d.close(); });
      d.addEventListener('close', () => document.documentElement.classList.remove('fv-open'));
    }
    const big = (img.getAttribute('srcset') || '').split(',').map((x) => x.trim().split(' ')[0]).filter(Boolean).pop() || img.currentSrc || img.src;
    const im = $('.fv-body img', d);
    im.src = big;
    im.alt = img.alt || '';
    $('.fv-ttl', d).textContent = img.alt || '전체 화면';
    $('.fv-body', d).scrollTop = 0;
    document.documentElement.classList.add('fv-open');
    d.showModal();
  }

  /* ---------- AI 질문 ---------- */
  $$('form[data-ask]').forEach((f) => {
    f.addEventListener('click', (e) => {
      const b = e.target.closest('[data-q]');
      if (!b) return;
      f.q.value = b.dataset.q;
      f.requestSubmit();
    });
    if (f.hasAttribute('data-live'))
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = f.q.value.trim();
        if (q) ask(q);
        f.q.value = '';
      });
  });

  const log = $('[data-log]');
  const projects = window.PROJECTS || [];
  function faq(q) {
    const t = q.toLowerCase();
    let best = null,
      score = 0;
    for (const item of S.chat?.faq || []) {
      const s = String(item.keywords || '')
        .split(',')
        .map((k) => k.trim().toLowerCase())
        .filter((k) => k && t.includes(k))
        .reduce((n, k) => n + k.length, 0); // 더 길고 구체적인 키워드가 맞을수록 높은 점수
      if (s > score) (best = item), (score = s);
    }
    return best ? { answer: best.answer, instant: !!best.instant, related: String(best.related || '').split(',').map((x) => x.trim()).filter(Boolean) } : null;
  }
  // 장난·테스트·너무 짧은 질문은 AI를 부르지 않고 안내만 한다
  function junk(q) {
    const t = q.replace(/[\s?!.~,]/g, '').toLowerCase();
    return t.length < 3 || /^[ㄱ-ㅎㅏ-ㅣ]+$/.test(t) || /^(test|테스트|ㅌㅅㅌ|hi|hello|안녕|하이|ㅎㅇ|asdf|1234|뭐야|모야)/.test(t) || /^[ㅋㅎㅠㅜ]+/.test(t);
  }
  function card(slug) {
    const p = projects.find((x) => x.slug === slug);
    if (!p) return '';
    return `<a href="${p.href}" data-detail>${p.thumb ? `<img src="${p.thumb}" alt="" loading="lazy">` : ''}<span>${p.title} ↗</span></a>`;
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-pdf-empty]')) e.preventDefault();
  });
  const hist = [];
  async function ask(q) {
    if (!log) return;
    const qEl = document.createElement('div');
    qEl.className = 'q';
    qEl.textContent = q;
    log.append(qEl);
    const wrap = document.createElement('div');
    wrap.innerHTML = '<div class="a-lb">AI 답변</div><div class="ans wait">답변을 준비하고 있습니다</div>';
    log.append(wrap);
    wrap.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    const box = $('.ans', wrap);
    let res = null;
    // 장난 질문과 고정 답변(연락처 등)만 바로 답하고, 나머지는 AI가 질문 맥락에 맞게 답한다
    const f = faq(q);
    const local = junk(q) ? { answer: S.chat?.offtopic || '포트폴리오에 관한 질문을 해 주세요.', related: [] } : f && f.instant ? f : null;
    if (local) track({ type: 'chat', q, answer: local.answer, source: junk(q) ? 'junk' : 'instant' });
    if (local) {
      // 미리 써둔 답도 AI 답변처럼 잠깐 준비하는 시간을 둔다 (0.9~1.6초)
      await new Promise((r) => setTimeout(r, reduce ? 300 : 900 + Math.random() * 700));
      res = local;
    }
    else if (S.ask && S.chat?.enabled !== false) {
      try {
        const r = await fetch(S.ask, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: S.key, Authorization: 'Bearer ' + S.key }, body: JSON.stringify({ q, history: hist.slice(-4) }) });
        const j = await r.json().catch(() => ({}));
        if (r.status === 429) res = { answer: S.chat.limit };
        else if (r.ok && j.answer) res = j;
      } catch {}
    }
    if (!res && f && !f.instant) res = f; // AI를 못 부를 때는 미리 써둔 답으로 대신한다
    if (!res) res = local || { answer: S.chat?.fallback || '지금은 답변을 드릴 수 없습니다.' };
    box.classList.remove('wait');
    // 글자가 써지듯 보여 준다 (움직임 줄이기 설정이면 한 번에)
    if (reduce) box.textContent = res.answer;
    else {
      box.textContent = '';
      const txt = document.createTextNode('');
      box.append(txt);
      // 어절(띄어쓰기·줄바꿈 포함) 1~3개씩 덩어리로, 간격은 들쭉날쭉하게, 문장 끝에서는 조금 더 쉰다
      const parts = res.answer.match(/\S+\s*/g) || [res.answer];
      for (let i = 0; i < parts.length; ) {
        const n = 1 + Math.floor(Math.random() * 3);
        const chunk = parts.slice(i, i + n).join('');
        i += n;
        txt.data += chunk;
        await new Promise((r) => setTimeout(r, (/[.?!]\s*$/.test(chunk) ? 140 : 30) + Math.random() * 50));
      }
    }
    hist.push({ role: 'user', text: q }, { role: 'model', text: res.answer });
    // 첫 답변 뒤에는 이어서 물어볼 질문으로 바꿔 준다
    const sug = $('form[data-live] .ask-sug');
    const fu = (S.chat?.followups || []).filter((x) => x !== q);
    if (sug && fu.length && !sug.dataset.fu) {
      sug.dataset.fu = '1';
      sug.innerHTML = fu.map((x) => `<button type="button" data-q="${x.replace(/"/g, '&quot;')}">${x.replace(/</g, '&lt;')}</button>`).join('');
      sug.classList.remove('fi');
      void sug.offsetWidth;
      sug.classList.add('fi');
    }
    // 관련 프로젝트: 받은 목록 + 답변에 이름이 나온 프로젝트 (최대 4개)
    const relSlugs = [...(res.related || [])];
    for (const p of projects) if (p.title && res.answer.includes(p.title) && !relSlugs.includes(p.slug)) relSlugs.push(p.slug);
    const rel = relSlugs.map(card).filter(Boolean).slice(0, 4);
    if (rel.length) {
      const d = document.createElement('div');
      d.className = 'rel';
      d.innerHTML = `<b>관련 프로젝트</b><div>${rel.join('')}</div>`;
      box.append(d);
    }
    // 출처 안내는 말풍선마다 붙이지 않고 입력창 아래 안내 문구에 함께 둔다
  }
  const q0 = new URLSearchParams(location.search).get('q');
  if (log && q0) ask(q0.slice(0, 300));
})();
