/* ==========================================================================
   SHIKUMI FILE // ナリユキPdM 仕組み解剖図鑑 — Interactive Engine
   Vanilla JS, zero dependencies, Web Audio API micro-SFX (OFF by default).
========================================================================== */

(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouchDevice = window.matchMedia('(hover: none) and (pointer: coarse)').matches;

  /* ------------------------------------------------------------------------
     UPDATABLE CHANNEL COUNTS (MEDIA3 §3 & §4)
     ※ 仕組み研究所の本数・noteの記事数・基準日を更新する際はここを編集
  ------------------------------------------------------------------------ */
  const LAB_STATS = {
    youtube: {
      published: 5,
      produced: 37,
      asOf: '2026.12.02',
    },
    note: {
      articles: 80,
      asOf: '2026.12.02',
    },
  };

  function hydrateLabStats() {
    const bindings = {
      'yt-published': String(LAB_STATS.youtube.published),
      'yt-produced': String(LAB_STATS.youtube.produced),
      'yt-asof': `${LAB_STATS.youtube.asOf}時点`,
      'yt-summary': `公開済み ${LAB_STATS.youtube.published}本 ／ 制作済み ${LAB_STATS.youtube.produced}本`,
      'note-articles': String(LAB_STATS.note.articles),
      'note-asof': `${LAB_STATS.note.asOf}時点`,
      'note-summary': `PdM連載 ／ 記事数 ${LAB_STATS.note.articles}`,
    };

    Object.entries(bindings).forEach(([key, value]) => {
      document.querySelectorAll(`[data-stat="${key}"]`).forEach((el) => {
        el.textContent = value;
      });
    });
  }
  hydrateLabStats();

  /* ------------------------------------------------------------------------
     STATE & TELEMETRY
  ------------------------------------------------------------------------ */
  const TOTAL_SPECIMENS = 6;
  const state = {
    decoded: new Set(),
    interest: { apps: 0, books: 0, lab: 0 },
    soundEnabled: false,
    unsealed: false,
    lastManualVinoAt: 0,
  };

  /* ------------------------------------------------------------------------
     SYNTHESIZED MICRO-SOUND ENGINE (OFF BY DEFAULT)
  ------------------------------------------------------------------------ */
  let audioCtx = null;

  function getAudioCtx() {
    if (!state.soundEnabled) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone({ freq = 440, endFreq = null, duration = 0.08, type = 'triangle', gain = 0.06, delay = 0 }) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  const sfx = {
    click() {
      playTone({ freq: 620, endFreq: 260, duration: 0.045, type: 'square', gain: 0.035 });
    },
    chime() {
      playTone({ freq: 440, duration: 0.1, type: 'triangle', gain: 0.06, delay: 0 });
      playTone({ freq: 554.37, duration: 0.1, type: 'triangle', gain: 0.06, delay: 0.07 });
      playTone({ freq: 659.25, duration: 0.16, type: 'triangle', gain: 0.07, delay: 0.14 });
    },
    tick() {
      playTone({ freq: 980, endFreq: 420, duration: 0.025, type: 'sine', gain: 0.03 });
    },
    stamp() {
      playTone({ freq: 190, endFreq: 80, duration: 0.11, type: 'sawtooth', gain: 0.055 });
      playTone({ freq: 740, duration: 0.09, type: 'triangle', gain: 0.04, delay: 0.06 });
    },
    unseal() {
      playTone({ freq: 220, endFreq: 110, duration: 0.14, type: 'sawtooth', gain: 0.05 });
      playTone({ freq: 440, duration: 0.16, type: 'triangle', gain: 0.055, delay: 0.1 });
      playTone({ freq: 554.37, duration: 0.18, type: 'triangle', gain: 0.055, delay: 0.18 });
      playTone({ freq: 880, duration: 0.28, type: 'triangle', gain: 0.06, delay: 0.26 });
    },
  };

  /* ------------------------------------------------------------------------
     HUD, VINO TICKER & DECODING PROGRESSION
  ------------------------------------------------------------------------ */
  const hudAct = document.getElementById('hudAct');
  const hudMessage = document.getElementById('hudMessage');
  const hudProgressCount = document.getElementById('hudProgressCount');
  const hudLeds = document.querySelectorAll('#hudLeds .led');
  const scrollProgressBar = document.getElementById('scrollProgressBar');
  const finalScoreText = document.getElementById('finalScoreText');
  const soundToggle = document.getElementById('soundToggle');
  const soundToggleLabel = document.getElementById('soundToggleLabel');

  function setVinoMessage(text, isManual = false) {
    if (!hudMessage) return;
    if (isManual) {
      state.lastManualVinoAt = Date.now();
    } else if (Date.now() - state.lastManualVinoAt < 4200) {
      return;
    }
    hudMessage.textContent = text;
  }

  function markDecoded(specimenId, category, vinoComment) {
    if (category && Object.prototype.hasOwnProperty.call(state.interest, category)) {
      state.interest[category] += 1;
    }

    const isFirstTime = !state.decoded.has(specimenId);
    if (isFirstTime) {
      state.decoded.add(specimenId);

      const stampEl = document.querySelector(`[data-stamp="${specimenId}"]`);
      if (stampEl) {
        stampEl.textContent = 'DECODED ✓';
        stampEl.classList.add('is-decoded');
      }

      const chipEl = document.querySelector(`[data-chip="${specimenId}"]`);
      if (chipEl) {
        chipEl.classList.add('is-done');
        if (!chipEl.textContent.includes('✓')) {
          chipEl.textContent = `${chipEl.textContent} ✓`;
        }
      }

      const count = state.decoded.size;
      if (hudProgressCount) hudProgressCount.textContent = `${count}/${TOTAL_SPECIMENS}`;
      if (finalScoreText) finalScoreText.textContent = `解読済み ${count} / ${TOTAL_SPECIMENS}`;

      hudLeds.forEach((led, idx) => {
        led.classList.toggle('is-on', idx < count);
      });

      sfx.stamp();
    }

    if (vinoComment) {
      setVinoMessage(vinoComment, true);
    }

    if (state.unsealed) {
      renderFinalDynamicPanels();
    }
  }

  // Sound toggle
  if (soundToggle) {
    soundToggle.addEventListener('click', () => {
      state.soundEnabled = !state.soundEnabled;
      soundToggle.setAttribute('aria-pressed', String(state.soundEnabled));
      if (soundToggleLabel) {
        soundToggleLabel.textContent = state.soundEnabled ? 'SFX: ON' : 'SFX: OFF';
      }
      if (state.soundEnabled) {
        sfx.chime();
        setVinoMessage('音響フィードバック ON。スイッチや切替時のクリック音が有効になった。', true);
      } else {
        setVinoMessage('音響フィードバック OFF。静粛モードに戻した。', true);
      }
    });
  }

  // Progress jump to ACT 05
  const progressJumpBtn = document.getElementById('progressJumpBtn');
  if (progressJumpBtn) {
    progressJumpBtn.addEventListener('click', () => {
      sfx.click();
      const target = document.getElementById('act-05');
      if (target) target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    });
  }

  /* ------------------------------------------------------------------------
     QUICK INDEX DRAWER
  ------------------------------------------------------------------------ */
  const drawer = document.getElementById('indexDrawer');
  const drawerBackdrop = document.getElementById('drawerBackdrop');
  const indexOpenBtn = document.getElementById('indexOpenBtn');
  const heroIndexBtn = document.getElementById('heroIndexBtn');
  const indexCloseBtn = document.getElementById('indexCloseBtn');
  let lastTriggerEl = null;

  function openDrawer(trigger) {
    if (!drawer || !drawerBackdrop) return;
    lastTriggerEl = trigger || indexOpenBtn;
    drawerBackdrop.hidden = false;
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (indexOpenBtn) indexOpenBtn.setAttribute('aria-expanded', 'true');
    sfx.click();
    if (indexCloseBtn) indexCloseBtn.focus();
  }

  function closeDrawer() {
    if (!drawer || !drawerBackdrop) return;
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    drawerBackdrop.hidden = true;
    document.body.style.overflow = '';
    if (indexOpenBtn) indexOpenBtn.setAttribute('aria-expanded', 'false');
    if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
      lastTriggerEl.focus();
    }
  }

  if (indexOpenBtn) indexOpenBtn.addEventListener('click', () => openDrawer(indexOpenBtn));
  if (heroIndexBtn) heroIndexBtn.addEventListener('click', () => openDrawer(heroIndexBtn));
  if (indexCloseBtn) indexCloseBtn.addEventListener('click', () => { sfx.click(); closeDrawer(); });
  if (drawerBackdrop) drawerBackdrop.addEventListener('click', closeDrawer);

  document.querySelectorAll('.drawer-link').forEach((link) => {
    link.addEventListener('click', () => {
      sfx.click();
      closeDrawer();
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer && drawer.classList.contains('is-open')) {
      closeDrawer();
    }
  });

  /* ------------------------------------------------------------------------
     SCROLL PROGRESS & ACT OBSERVER
  ------------------------------------------------------------------------ */
  function updateScrollBar() {
    if (!scrollProgressBar) return;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const pct = Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100));
    scrollProgressBar.style.width = `${pct.toFixed(1)}%`;
  }
  window.addEventListener('scroll', updateScrollBar, { passive: true });
  updateScrollBar();

  const actSections = document.querySelectorAll('section.act[data-act]');
  if ('IntersectionObserver' in window && actSections.length) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const actNum = entry.target.getAttribute('data-act');
            const vinoText = entry.target.getAttribute('data-vino');
            if (hudAct && actNum) hudAct.textContent = `ACT ${actNum}/05`;
            if (vinoText) setVinoMessage(vinoText, false);
          }
        });
      },
      { threshold: 0.22, rootMargin: '-12% 0px -45% 0px' }
    );
    actSections.forEach((sec) => observer.observe(sec));
  }

  /* ------------------------------------------------------------------------
     HERO KINETIC BLUEPRINT CANVAS (ACT 01)
  ------------------------------------------------------------------------ */
  (function initBlueprintCanvas() {
    const canvas = document.getElementById('blueprintCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let pointerX = 0.5;
    let pointerY = 0.5;
    let angle = 0;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    window.addEventListener('resize', () => {
      resize();
      if (prefersReducedMotion) drawFrame();
    }, { passive: true });

    if (!isTouchDevice) {
      window.addEventListener(
        'pointermove',
        (e) => {
          pointerX = e.clientX / Math.max(1, window.innerWidth);
          pointerY = e.clientY / Math.max(1, window.innerHeight);
        },
        { passive: true }
      );
    }

    function drawFrame() {
      ctx.clearRect(0, 0, width, height);

      const cx = width * (0.72 + (pointerX - 0.5) * 0.04);
      const cy = height * (0.38 + (pointerY - 0.5) * 0.04);
      const baseR = Math.min(width, height) * 0.34;

      // Outer Cobalt schematic rings
      ctx.save();
      ctx.strokeStyle = 'rgba(19, 38, 255, 0.38)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.setLineDash([8, 8]);
      ctx.strokeStyle = 'rgba(216, 255, 0, 0.24)';
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 0.72, angle, angle + Math.PI * 1.65);
      ctx.stroke();
      ctx.setLineDash([]);

      // Orbiting mechanism nodes
      const nodes = [];
      for (let i = 0; i < 4; i++) {
        const a = angle * (i % 2 === 0 ? 1 : -0.7) + (i * Math.PI) / 2;
        const r = i % 2 === 0 ? baseR : baseR * 0.72;
        const nx = cx + Math.cos(a) * r;
        const ny = cy + Math.sin(a) * r;
        nodes.push({ x: nx, y: ny });
      }

      // Linkage lines
      ctx.strokeStyle = 'rgba(242, 244, 248, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      nodes.forEach((n, idx) => {
        if (idx === 0) ctx.moveTo(n.x, n.y);
        else ctx.lineTo(n.x, n.y);
      });
      ctx.closePath();
      ctx.stroke();

      // Node points
      nodes.forEach((n, idx) => {
        ctx.fillStyle = idx === 0 ? '#D8FF00' : idx === 2 ? '#FF3B1D' : '#5EEAD4';
        ctx.beginPath();
        ctx.arc(n.x, n.y, idx === 0 ? 5 : 3.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // Crosshair axes
      ctx.strokeStyle = 'rgba(242, 244, 248, 0.08)';
      ctx.beginPath();
      ctx.moveTo(cx - baseR * 1.25, cy);
      ctx.lineTo(cx + baseR * 1.25, cy);
      ctx.moveTo(cx, cy - baseR * 1.25);
      ctx.lineTo(cx, cy + baseR * 1.25);
      ctx.stroke();
      ctx.restore();

      if (!prefersReducedMotion) {
        angle += 0.0038;
        requestAnimationFrame(drawFrame);
      }
    }

    drawFrame();
  })();

  /* ------------------------------------------------------------------------
     SPECIMEN 01: 16-YEAR CAREER BLUEPRINT (STRICTLY FACTS.MD & CAREER.MD)
  ------------------------------------------------------------------------ */
  const careerData = {
    rd: {
      code: 'LAYER 01 // 2009– R&D & COMMERCIALIZATION',
      heading: 'セキュリティR&Dから、スマートグラス・VRの商品化まで',
      body: '2009年に大学院で情報科学を修了後、大手システムインテグレータのR&Dへ。技術の検証で終わらせず、プロトタイプから事業化・売上貢献まで一貫してリードする原型をこの現場で築いた。',
      points: [
        '<strong>セキュリティR&amp;D（3年）</strong>：情報セキュリティスペシャリスト資格を取得し、Webアプリ／モバイルセキュリティの研究開発を担当。',
        '<strong>スマートグラス遠隔作業支援システム</strong>：R&amp;Dをリードしグループ内へ提供・商品化。<strong>売上数千万円規模</strong>へ立ち上げ。',
        '<strong>VR会議システム＆AR/VRグローバルR&amp;D</strong>：大学との共同研究でVR会議システム開発をリードし、国内外への技術提供で<strong>数億円規模の売上に貢献</strong>。海外拠点との共同プロトタイプ実装も牽引。',
      ],
      vino: 'ヴィノの所見：「まずはこの地層を押さえておけ。机上の空論ではなく、研究を商品化と売上まで持っていったのが土台だ。次の地層では舞台が一気に世界へ広がる。」',
      hud: '地層01確認：セキュリティR&D（3年）からスマートグラス・VRの商品化（数千万円〜数億円規模）まで。',
    },
    us: {
      code: 'LAYER 02 // ACCESS PLATFORM & SILICON VALLEY (2018–2020)',
      heading: '約2万ユーザー基盤の立ち上げと、シリコンバレー駐在での越境PoC',
      body: 'コンセプト設計からプロトタイプ、顧客との共同PoC、そして大規模な社内技術発信へ。技術と現場・国内外の境界を越えて「使われる形」に落とす推進力がここで磨かれた。',
      points: [
        '<strong>スマートデバイス向けアクセス基盤</strong>：コンセプト設計〜プロトタイプをリードし、<strong>約2万ユーザー</strong>が利用する基盤へ展開。<strong>海外セキュリティフォーラムで2回発表</strong>。',
        '<strong>米国駐在（2018〜2020・シリコンバレー）</strong>：スタートアップ発掘・技術評価と顧客PoCを推進（金融・保険・建設の大手企業と、自然言語処理／LiDAR／360度カメラ等の技術で共同PoC）。',
        '<strong>約3万人への社内技術情報発信</strong>：メルマガやウェビナーを通じて、最前線の技術動向を<strong>約3万人</strong>の社内へ継続発信。',
      ],
      vino: 'ヴィノの所見：「海外フォーラムで2回発表し、シリコンバレーで顧客PoCを回しながら約3万人に技術を発信していたとはな。前提が違う相手を動かす仕組みづくりが鍛えられた現場だ。」',
      hud: '地層02確認：約2万ユーザー基盤＆海外発表2回、シリコンバレー駐在で顧客PoCと約3万人向け技術発信。',
    },
    zt: {
      code: 'LAYER 03 // 2020– ZERO TRUST PLATFORM LEAD',
      heading: '約20名を率いた、海外展開ゼロトラスト基盤プロジェクト',
      body: 'クラウド／エンドポイントセキュリティ領域でゼロトラスト基盤開発のプロジェクトリーダを担う。多国籍チームと複数リージョンを束ね、本番基盤を届け切るフェーズだ。',
      points: [
        '<strong>プロジェクトリーダ（2020〜）</strong>：ゼロトラスト基盤開発で<strong>約20名</strong>のメンバーをリード。',
        '<strong>海外2リージョン・約6,000ユーザーへ提供</strong>：クラウド／エンドポイントセキュリティ基盤を海外拠点へ展開。',
        '<strong>16年を通底する型</strong>：先進技術の調査 → プロトタイプ → PoC → 商品化までを一貫して担い、多国籍チームをリードしてきた。',
      ],
      vino: 'ヴィノの所見：「約20名のメンバーで海外2リージョン・約6,000ユーザーへ提供。堅実どころか、相当ゴリゴリの技術・プロジェクト推進力だ。」',
      hud: '地層03確認：ゼロトラスト基盤PLとして約20名をリード、海外2リージョン・約6,000ユーザーへ提供。',
    },
    now: {
      code: 'LAYER 04 // CURRENT — MULTI-MILLION B2B PDM & SHIKUMI LAB',
      heading: '数百万規模B2Bの現役PdM——そして「仕組み」は日常へ越境する',
      body: '現在は数百万規模のB2Bサービスを担う現役プロダクトマネージャー。16年かけて磨いた「調査→プロトタイプ→検証→形にする」手つきは、仕事の外側にもあふれ出ている。',
      points: [
        '<strong>現在：現役B2B PdM</strong>：<strong>数百万規模のB2Bサービス</strong>でプロダクトマネジメントを担う当事者（業界歴16年）。',
        '<strong>日常への実装</strong>：公園のどんぐり、子どもの見えない残り時間、夜の寄り添い——生活の摩擦を<strong>3本のiOSアプリ</strong>へ。',
        '<strong>思考の体系化と発信</strong>：<strong>Kindle書籍2冊</strong>、<strong>note</strong>連載、<strong>Zenn</strong>（技術・AI実践、第4弾まで公開）、<strong>YouTube「仕組み研究所」</strong>、<strong>X</strong>で公開中。',
      ],
      vino: 'ヴィノの所見：「これで4層すべて繋がったな。数億円規模のR&Dや海外基盤、数百万規模B2Bを背負ってきた男がなぜどんぐりや時計まで作るのか——次の展示室で実物のスクリーンショットを確かめよう。」',
      hud: '地層04確認：数百万規模B2Bの現役PdM。次のACT 02で3つのアプリの実物スクリーンショットを確認しよう。',
    },
  };

  const careerNodes = document.querySelectorAll('.career-node');
  const careerCode = document.getElementById('careerCode');
  const careerHeading = document.getElementById('careerHeading');
  const careerBody = document.getElementById('careerBody');
  const careerPoints = document.getElementById('careerPoints');
  const careerVino = document.getElementById('careerVino');

  careerNodes.forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-career');
      const info = careerData[key];
      if (!info) return;

      careerNodes.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });

      if (careerCode) careerCode.textContent = info.code;
      if (careerHeading) careerHeading.textContent = info.heading;
      if (careerBody) careerBody.textContent = info.body;
      if (careerPoints && Array.isArray(info.points)) {
        careerPoints.innerHTML = info.points.map((item) => `<li>${item}</li>`).join('');
      }
      if (careerVino) {
        const sep = info.vino.indexOf('：');
        if (sep !== -1) {
          careerVino.innerHTML = `<strong>${info.vino.slice(0, sep + 1)}</strong>${info.vino.slice(sep + 1)}`;
        } else {
          careerVino.textContent = info.vino;
        }
      }

      sfx.click();
      markDecoded('career', 'lab', info.hud || `経歴ブループリント [${info.code}] を分解確認。次の証拠はACT 02にある。`);
    });
  });

  /* ------------------------------------------------------------------------
     SPECIMENS 02–04: APP STORE SCREENSHOT GALLERIES & LIGHTBOX (IMAGE VIEWING ONLY)
  ------------------------------------------------------------------------ */
  let openCustomLightbox = null;

  (function initAppGalleries() {
    const galleries = document.querySelectorAll('.shot-gallery[data-gallery]');

    const lightbox = document.getElementById('shotLightbox');
    const lightboxBackdrop = document.getElementById('lightboxBackdrop');
    const lightboxClose = document.getElementById('lightboxClose');
    const lightboxPrev = document.getElementById('lightboxPrev');
    const lightboxNext = document.getElementById('lightboxNext');
    const lightboxImg = document.getElementById('lightboxImg');
    const lightboxCaption = document.getElementById('lightboxCaption');
    const lightboxCounter = document.getElementById('lightboxCounter');
    const lightboxAppTitle = document.getElementById('lightboxAppTitle');
    const lightboxAppSub = document.getElementById('lightboxAppSub');
    const lightboxThumbs = document.getElementById('lightboxThumbs');

    const galleryVinoComments = {
      donguri: '「どんぐりカウンター」の実物スクリーンショットを確認。撮って数えて森へ返す設計がひと目で伝わるな。',
      tokei: '「子供にご飯を食べさせるための時計」のiPadパネルを確認。指で針を回す操作と時間切れの演出が強烈だ。',
      yorukoe: '「よるこえ」の実物スクリーンショットを確認。昼の2本から一転、夜の気配だけを残した引き算の設計だな。',
    };

    const galleryControllers = new Map();
    let activeLightboxKey = null;
    let activeCustomSession = null;
    let activeLightboxIndex = 0;
    let lightboxTriggerEl = null;

    function pad2(n) {
      return String(n).padStart(2, '0');
    }

    function setGalleryIndex(key, nextIndex, shouldScrollStrip = false) {
      const ctrl = galleryControllers.get(key);
      if (!ctrl || !ctrl.cards.length) return;
      const total = ctrl.cards.length;
      const idx = ((nextIndex % total) + total) % total;
      ctrl.index = idx;

      ctrl.cards.forEach((card, i) => {
        card.classList.toggle('is-active', i === idx);
      });

      if (ctrl.counterEl) {
        ctrl.counterEl.textContent = `${pad2(idx + 1)} / ${pad2(total)}`;
      }

      if (shouldScrollStrip && ctrl.stripEl && ctrl.stripEl.scrollWidth > ctrl.stripEl.clientWidth + 4) {
        const targetCard = ctrl.cards[idx];
        if (targetCard && typeof targetCard.scrollIntoView === 'function') {
          targetCard.scrollIntoView({
            behavior: prefersReducedMotion ? 'auto' : 'smooth',
            inline: 'center',
            block: 'nearest',
          });
        }
      }
    }

    function renderLightbox() {
      if (!lightbox) return;
      const ctrl = activeCustomSession || (activeLightboxKey ? galleryControllers.get(activeLightboxKey) : null);
      if (!ctrl || !ctrl.shots.length) return;

      const total = ctrl.shots.length;
      const idx = ((activeLightboxIndex % total) + total) % total;
      activeLightboxIndex = idx;
      const shot = ctrl.shots[idx];

      lightbox.classList.toggle('is-single', total <= 1);

      if (lightboxAppTitle) lightboxAppTitle.textContent = ctrl.appName;
      if (lightboxAppSub) lightboxAppSub.textContent = ctrl.appSub;
      if (lightboxCounter) lightboxCounter.textContent = `${pad2(idx + 1)} / ${pad2(total)}`;
      if (lightboxImg) {
        lightboxImg.src = shot.src;
        lightboxImg.alt = shot.alt;
      }
      if (lightboxCaption) lightboxCaption.textContent = shot.caption;

      if (lightboxThumbs) {
        lightboxThumbs.innerHTML = '';
        if (total > 1) {
          ctrl.shots.forEach((item, i) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `lightbox__thumb${i === idx ? ' is-active' : ''}`;
            btn.setAttribute('aria-label', `${ctrl.appName} 画像 ${i + 1}枚目を表示`);
            const img = document.createElement('img');
            img.src = item.src;
            img.alt = '';
            img.loading = 'lazy';
            btn.appendChild(img);
            btn.addEventListener('click', () => {
              sfx.tick();
              activeLightboxIndex = i;
              if (activeLightboxKey) setGalleryIndex(activeLightboxKey, i, false);
              renderLightbox();
            });
            lightboxThumbs.appendChild(btn);
          });
        }
      }

      if (activeLightboxKey) {
        setGalleryIndex(activeLightboxKey, idx, false);
      }
    }

    function openLightbox(key, index, trigger) {
      if (!lightbox) return;
      const ctrl = galleryControllers.get(key);
      if (!ctrl) return;

      activeCustomSession = null;
      activeLightboxKey = key;
      activeLightboxIndex = index;
      lightboxTriggerEl = trigger || null;
      renderLightbox();

      lightbox.hidden = false;
      document.body.style.overflow = 'hidden';
      sfx.click();
      markDecoded(key, 'apps', galleryVinoComments[key]);
      if (lightboxClose) lightboxClose.focus();
    }

    openCustomLightbox = function ({ title, sub, shots, startIndex = 0, trigger = null }) {
      if (!lightbox || !Array.isArray(shots) || !shots.length) return;
      activeLightboxKey = null;
      activeCustomSession = {
        appName: title || '',
        appSub: sub || '',
        shots,
      };
      activeLightboxIndex = startIndex;
      lightboxTriggerEl = trigger;
      renderLightbox();

      lightbox.hidden = false;
      document.body.style.overflow = 'hidden';
      sfx.click();
      if (lightboxClose) lightboxClose.focus();
    };

    function closeLightbox() {
      if (!lightbox || lightbox.hidden) return;
      lightbox.hidden = true;
      lightbox.classList.remove('is-single');
      activeLightboxKey = null;
      activeCustomSession = null;
      if (!drawer || !drawer.classList.contains('is-open')) {
        document.body.style.overflow = '';
      }
      if (lightboxTriggerEl && typeof lightboxTriggerEl.focus === 'function') {
        lightboxTriggerEl.focus();
      }
    }

    function stepLightbox(delta) {
      if (!activeLightboxKey && !activeCustomSession) return;
      const ctrl = activeCustomSession || galleryControllers.get(activeLightboxKey);
      if (!ctrl || ctrl.shots.length <= 1) return;
      sfx.tick();
      activeLightboxIndex += delta;
      renderLightbox();
    }

    // Bind standalone image preview buttons (CheerCountStudio dev screen, Book 3–6 WIP posters)
    document.querySelectorAll('[data-preview-src]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const src = btn.getAttribute('data-preview-src');
        if (!src || !openCustomLightbox) return;
        const img = btn.querySelector('img');
        openCustomLightbox({
          title: btn.getAttribute('data-preview-title') || '',
          sub: btn.getAttribute('data-preview-sub') || '',
          shots: [
            {
              src,
              alt: img ? img.getAttribute('alt') || '' : '',
              caption: btn.getAttribute('data-preview-caption') || '',
            },
          ],
          startIndex: 0,
          trigger: btn,
        });
      });
    });

    galleries.forEach((galleryEl) => {
      const key = galleryEl.getAttribute('data-gallery');
      if (!key) return;

      const appName = galleryEl.getAttribute('data-app-name') || '';
      const appSub = galleryEl.getAttribute('data-app-sub') || '';
      const stripEl = galleryEl.querySelector('[data-gallery-strip]');
      const counterEl = galleryEl.querySelector('[data-gallery-counter]');
      const prevBtn = galleryEl.querySelector('[data-gallery-prev]');
      const nextBtn = galleryEl.querySelector('[data-gallery-next]');
      const openBtn = galleryEl.querySelector('[data-gallery-open]');
      const cards = Array.from(galleryEl.querySelectorAll('.shot-card'));

      const shots = cards.map((card) => {
        const img = card.querySelector('img');
        return {
          src: card.getAttribute('data-shot-src') || (img ? img.getAttribute('src') : '') || '',
          alt: img ? img.getAttribute('alt') || '' : '',
          caption: card.getAttribute('data-shot-caption') || '',
        };
      });

      const controller = {
        key,
        appName,
        appSub,
        stripEl,
        counterEl,
        cards,
        shots,
        index: 0,
      };
      galleryControllers.set(key, controller);

      cards.forEach((card, idx) => {
        card.addEventListener('click', () => {
          setGalleryIndex(key, idx, false);
          openLightbox(key, idx, card);
        });
      });

      if (prevBtn) {
        prevBtn.addEventListener('click', () => {
          sfx.tick();
          setGalleryIndex(key, controller.index - 1, true);
          markDecoded(key, 'apps', galleryVinoComments[key]);
        });
      }

      if (nextBtn) {
        nextBtn.addEventListener('click', () => {
          sfx.tick();
          setGalleryIndex(key, controller.index + 1, true);
          markDecoded(key, 'apps', galleryVinoComments[key]);
        });
      }

      if (openBtn) {
        openBtn.addEventListener('click', () => {
          openLightbox(key, controller.index, openBtn);
        });
      }
    });

    if (lightboxClose) {
      lightboxClose.addEventListener('click', () => {
        sfx.click();
        closeLightbox();
      });
    }
    if (lightboxBackdrop) {
      lightboxBackdrop.addEventListener('click', closeLightbox);
    }
    if (lightboxPrev) {
      lightboxPrev.addEventListener('click', () => stepLightbox(-1));
    }
    if (lightboxNext) {
      lightboxNext.addEventListener('click', () => stepLightbox(1));
    }

    // Keyboard & touch-swipe support for Lightbox image viewing
    document.addEventListener('keydown', (e) => {
      if (!lightbox || lightbox.hidden) return;
      if (e.key === 'Escape') {
        closeLightbox();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepLightbox(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepLightbox(1);
      }
    });

    if (lightbox) {
      let touchStartX = 0;
      lightbox.addEventListener('touchstart', (e) => {
        if (e.changedTouches && e.changedTouches.length) {
          touchStartX = e.changedTouches[0].clientX;
        }
      }, { passive: true });
      lightbox.addEventListener('touchend', (e) => {
        if (!e.changedTouches || !e.changedTouches.length) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        if (Math.abs(dx) > 44) {
          stepLightbox(dx < 0 ? 1 : -1);
        }
      }, { passive: true });
    }
  })();

  /* ------------------------------------------------------------------------
     SPECIMEN 05: ACT 03 TWO BOOKS DIAGNOSTIC, MARGIN PEEKS & 3D TILT
  ------------------------------------------------------------------------ */
  const routeBtns = document.querySelectorAll('.route-btn');
  const bookCards = document.querySelectorAll('.book-card');
  const routeVerdict = document.getElementById('routeVerdict');

  const routeCopy = {
    both: '2冊を並べて表示中。物語アプローチと子育て×PdMアプローチ、気になる方から開いてみてほしい。',
    spy: 'おすすめ：『魔王軍のスパイですが、転生PdMのプロダクト・ビジョンに毒されて、人類を救うプロダクトをリリースしそうです』— 秘書ヴィノが登場する物語でPdMを体感できる一冊（Kindle ¥800 / Unlimited対象）。',
    parenting: 'おすすめ：『子育ては最強のプロダクトマネジメントである』— 「どんぐりカウンター」や「子供にご飯を食べさせるための時計」の裏側にある、日常とPdMの交差点を読む一冊（Kindle ¥800 / Unlimited対象）。',
  };

  routeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-route') || 'both';
      routeBtns.forEach((b) => b.classList.toggle('is-active', b === btn));

      bookCards.forEach((card) => {
        const bookType = card.getAttribute('data-book');
        if (mode === 'both') {
          card.classList.remove('is-featured', 'is-dimmed');
        } else {
          const match = bookType === mode;
          card.classList.toggle('is-featured', match);
          card.classList.toggle('is-dimmed', !match);
        }
      });

      if (routeVerdict) routeVerdict.textContent = routeCopy[mode] || routeCopy.both;
      sfx.click();
      markDecoded(
        'books',
        'books',
        mode === 'spy'
          ? 'おお、私の登場する『魔王軍のスパイ』ルートを選んだか！ 読み分けガイド記事も併せて確認してくれ。'
          : mode === 'parenting'
            ? '『子育ては最強のプロダクトマネジメントである』ルートか。ACT 02のアプリ群と一本の線で繋がるぞ。'
            : '2冊を並べて比較モード。迷ったら公式の「書籍の読み分けガイド記事」も頼りになる。'
      );
    });
  });

  // Margin note peek toggles
  document.querySelectorAll('.peek-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-peek');
      const panel = document.getElementById(`peek-${key}`);
      if (!panel) return;
      const opening = panel.hidden;
      panel.hidden = !opening;
      btn.setAttribute('aria-expanded', String(opening));
      const icon = btn.querySelector('.peek-btn__icon');
      if (icon) icon.textContent = opening ? '−' : '+';
      sfx.click();
      markDecoded('books', 'books', '欄外メモを開封。書籍の読み分けガイド記事も忘れずにチェックしてくれ。');
    });
  });

  // Subtle 3D book jacket tilt on non-touch desktop
  if (!isTouchDevice && !prefersReducedMotion) {
    document.querySelectorAll('[data-tilt]').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const rect = el.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        el.style.setProperty('--rx', `${(-py * 8).toFixed(2)}deg`);
        el.style.setProperty('--ry', `${(px * 12).toFixed(2)}deg`);
      });
      el.addEventListener('pointerleave', () => {
        el.style.setProperty('--rx', '0deg');
        el.style.setProperty('--ry', '-3deg');
      });
    });
  }

  // Book 1 dual-cover toggle (Current cover <-> Amazon registered cover with obi)
  const book1CoverToggle = document.getElementById('book1CoverToggle');
  const book1CoverHint = document.getElementById('book1CoverHint');
  if (book1CoverToggle) {
    let isAmazonCover = false;
    let swapTimer = null;
    const coverPills = book1CoverToggle.querySelectorAll('[data-cover-pill]');

    const syncBook1Cover = (animate = false) => {
      book1CoverToggle.classList.toggle('is-amazon', isAmazonCover);
      book1CoverToggle.setAttribute('aria-pressed', String(isAmazonCover));
      book1CoverToggle.setAttribute(
        'aria-label',
        isAmazonCover
          ? '表紙を切り替え（現在：Amazon登録表紙／タップで現在の表紙へ戻る）'
          : '表紙を切り替え（現在：現在の表紙／タップでAmazon登録表紙を表示）'
      );

      coverPills.forEach((pill) => {
        const type = pill.getAttribute('data-cover-pill');
        pill.classList.toggle('is-active', isAmazonCover ? type === 'amazon' : type === 'current');
      });

      if (book1CoverHint) {
        book1CoverHint.textContent = isAmazonCover
          ? 'タップで 現在の表紙 へ戻す ⇄'
          : '表紙タップで Amazon登録表紙 へ切替 ⇄';
      }

      if (animate && !prefersReducedMotion) {
        book1CoverToggle.classList.remove('is-swapping');
        void book1CoverToggle.offsetWidth;
        book1CoverToggle.classList.add('is-swapping');
        window.clearTimeout(swapTimer);
        swapTimer = window.setTimeout(() => {
          book1CoverToggle.classList.remove('is-swapping');
        }, 420);
      }
    };

    syncBook1Cover(false);

    book1CoverToggle.addEventListener('click', () => {
      isAmazonCover = !isAmazonCover;
      syncBook1Cover(true);
      sfx.click();
      markDecoded(
        'books',
        'books',
        isAmazonCover
          ? '帯付きのAmazon登録表紙に切り替えたぞ！ もう一度タップすると現在の表紙に戻る。'
          : '現在の表紙に戻した。購入・試し読みは下のAmazonボタンからどうぞ。'
      );
    });
  }

  document.querySelectorAll('[data-book-link]').forEach((link) => {
    link.addEventListener('click', () => {
      const bookKey = link.getAttribute('data-book-link');
      markDecoded(
        'books',
        'books',
        bookKey === 'spy'
          ? '『魔王軍のスパイ』のAmazon商品ページへ移動。読み分けガイドでは第1話試し読みも公開中だ。'
          : '『子育ては最強のプロダクトマネジメントである』のAmazon商品ページへ移動。読み分けガイドも参考にどうぞ。'
      );
    });
  });

  /* ------------------------------------------------------------------------
     SPECIMEN 06: ACT 04 SIGNAL LAB TUNER, OSCILLOSCOPE, GEARS & ZENN RACK
  ------------------------------------------------------------------------ */
  let currentChannel = 'all';

  const channelMeta = {
    all: { label: 'FREQ // ALL SIGNALS LOCKED', color: '#D8FF00', freq: 0.045, mode: 'composite' },
    youtube: { label: 'CH.01 // 仕組み研究所 (VIDEO 43)', color: '#FF3B1D', freq: 0.075, mode: 'saw' },
    zenn: { label: 'CH.02 // ZENN TECH & AI (#01–#04)', color: '#5EEAD4', freq: 0.06, mode: 'square' },
    note: { label: 'CH.03 // NOTE PDM SERIAL (WALL 66)', color: '#D8FF00', freq: 0.032, mode: 'sine' },
    x: { label: 'CH.04 // X LIVE SIGNAL', color: '#F2F4F8', freq: 0.1, mode: 'pulse' },
    music: { label: 'LAB // AI MUSIC (4 TRACKS + BGM 4 GENRES)', color: '#5EEAD4', freq: 0.05, mode: 'chord' },
  };

  const tunerTabs = document.querySelectorAll('.tuner-tab');
  const channelCards = document.querySelectorAll('.channel-card');
  const scopeLabel = document.getElementById('scopeLabel');
  let redrawScope = null;

  tunerTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      currentChannel = tab.getAttribute('data-channel') || 'all';
      tunerTabs.forEach((t) => t.classList.toggle('is-active', t === tab));

      channelCards.forEach((card) => {
        const ch = card.getAttribute('data-ch');
        if (currentChannel === 'all') {
          card.classList.remove('is-highlighted', 'is-muted');
        } else {
          const match = ch === currentChannel;
          card.classList.toggle('is-highlighted', match);
          card.classList.toggle('is-muted', !match);
        }
      });

      const cfg = channelMeta[currentChannel] || channelMeta.all;
      if (scopeLabel) scopeLabel.textContent = cfg.label;
      if (prefersReducedMotion && typeof redrawScope === 'function') redrawScope();
      sfx.click();
      markDecoded('lab', 'lab', `送信局チューナーを [${cfg.label}] に同調。思考のソースコードが丸見えだ。`);
    });
  });

  // Oscilloscope canvas
  (function initScopeCanvas() {
    const canvas = document.getElementById('scopeCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let phase = 0;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    window.addEventListener('resize', () => {
      resize();
      if (prefersReducedMotion) draw();
    }, { passive: true });

    function draw() {
      ctx.clearRect(0, 0, w, h);

      // Center hairline
      ctx.strokeStyle = 'rgba(242, 244, 248, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      const cfg = channelMeta[currentChannel] || channelMeta.all;
      ctx.strokeStyle = cfg.color;
      ctx.lineWidth = 2;
      ctx.beginPath();

      for (let x = 0; x <= w; x += 3) {
        const v = x * cfg.freq + phase;
        let yNorm = 0;
        if (cfg.mode === 'square') {
          yNorm = Math.sin(v) >= 0 ? 0.72 : -0.72;
        } else if (cfg.mode === 'saw') {
          yNorm = ((v % (Math.PI * 2)) / Math.PI) - 1;
        } else if (cfg.mode === 'pulse') {
          yNorm = Math.pow(Math.sin(v), 5);
        } else if (cfg.mode === 'sine') {
          yNorm = Math.sin(v) * 0.85;
        } else if (cfg.mode === 'chord') {
          yNorm = Math.sin(v) * 0.52 + Math.sin(v * 1.5) * 0.28 + Math.sin(v * 2) * 0.18;
        } else {
          yNorm = Math.sin(v) * 0.55 + Math.sin(v * 2.3) * 0.3;
        }
        const y = h / 2 + yNorm * (h * 0.36);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      if (!prefersReducedMotion) {
        phase += 0.12;
        requestAnimationFrame(draw);
      }
    }

    redrawScope = draw;
    draw();
  })();

  // YouTube channel link telemetry
  const youtubeChannelLink = document.getElementById('youtubeChannelLink');
  if (youtubeChannelLink) {
    youtubeChannelLink.addEventListener('click', () => {
      markDecoded(
        'lab',
        'lab',
        `YouTube「仕組み研究所」チャンネルを確認。公開済み${LAB_STATS.youtube.published}本（制作済み${LAB_STATS.youtube.produced}本）の仕組み解説が並ぶ。`
      );
    });
  }

  // Zenn 4-step installment selector synced with the 4 article cards (strictly factual)
  const zennSlots = document.querySelectorAll('.zenn-slot');
  const zennArticleCards = document.querySelectorAll('.media-article-card--zenn[data-zenn-slot]');
  const zennReadout = document.getElementById('zennReadout');
  const zennSlotMeta = {
    1: '2026-11-19｜3層×3経路のエージェント構成：Muse→VM内Codex→Mac内Claude Code',
    2: '2026-11-24｜内部のAIと外部のAI ― Museを中心に、Codex・Claude Code・Suno・Colabまでを束ねる配置の話',
    3: '2026-11-25｜開発だけじゃない ― Museを司令塔に、AIエージェント群へ執筆・健康管理・メルカリ・懸賞まで任せている話',
    4: '2026-12-01｜複数AIレビューの回し方 ― 1つの事実資料を渡し、独立に分析させ、自分の下書きを批判させる',
  };
  zennSlots.forEach((slot) => {
    slot.addEventListener('click', () => {
      const num = slot.getAttribute('data-slot');
      zennSlots.forEach((s) => s.classList.toggle('is-selected', s === slot));
      zennArticleCards.forEach((card) => {
        card.classList.toggle('is-selected', card.getAttribute('data-zenn-slot') === num);
      });
      if (zennReadout) {
        const meta = zennSlotMeta[num];
        zennReadout.textContent = meta
          ? `LOG // 第${num}弾（${meta}）`
          : `LOG // 技術・AI実践記事：第${num}弾スロット選択中（現在、第4弾まで公開中 — 下のカードからZennで閲覧）`;
      }
      sfx.tick();
      markDecoded('lab', 'lab', `Zenn 技術・AI実践ログ（第${num}弾 / 全4弾公開中）を確認。`);
    });
  });

  // Channel media cards & profile card telemetry (note / Zenn / X)
  const labLinkMessages = {
    zenn: 'Zenn の技術・AI実践記事へ移動。構成図付きの実践ログを詳しく見てくれ。',
    note: 'note の連載・代表記事へ移動。PdMの思考と言語化をそのまま辿れるぞ。',
    x: 'X (@nariyuki_PdM) のプロフィールへ移動。ヴィノの平日発信もそこで確認できる。',
  };
  document.querySelectorAll('[data-lab-link]').forEach((link) => {
    link.addEventListener('click', () => {
      const ch = link.getAttribute('data-lab-link');
      markDecoded('lab', 'lab', labLinkMessages[ch] || 'ACT 04 の発信チャンネルを確認。');
    });
  });

  /* ------------------------------------------------------------------------
     EXPANSION B: YOUTUBE 43 THUMBNAIL GALLERY (5 PUBLISHED LINKS + 38 STOCK)
  ------------------------------------------------------------------------ */
  (function initYoutubeThumbGallery() {
    const pubGrid = document.getElementById('ytPublishedGrid');
    const stockGrid = document.getElementById('ytStockGrid');
    const pubGroup = document.getElementById('ytPublishedGroup');
    const stockGroup = document.getElementById('ytStockGroup');
    if (!pubGrid || !stockGrid) return;

    const YT_PUBLISHED = [
      {
        code: 'Ep1',
        file: 'thumb_Ep1.jpg',
        title: 'グリーンランドは、アフリカの14分の1だった',
        url: 'https://youtube.com/shorts/DMuwMJ19rZ8',
      },
      {
        code: 'Ep2',
        file: 'thumb_Ep2.jpg',
        title: '経理部を残業させる『数百円』の正体',
        url: 'https://youtube.com/shorts/cb7t8U6vZAM',
      },
      {
        code: 'Ep3',
        file: 'thumb_Ep3.jpg',
        title: 'ボトルキープは、なぜ客が得をするのか',
        url: 'https://youtube.com/shorts/FZIFPHzZGms',
      },
      {
        code: 'Ep4',
        file: 'thumb_Ep4.jpg',
        title: '単位を1つ間違えて、火星探査機が消えた',
        url: 'https://youtube.com/shorts/h3DUF7yGizs',
      },
      {
        code: 'A03',
        file: 'thumb_A03.jpg',
        title: '太陽の塔は大屋根を突き抜けていた',
        url: 'https://youtube.com/shorts/MjpfgrGGrCE',
      },
    ];

    const YT_STOCK = [
      { code: 'C16', file: 'thumb_C16.jpg', status: 'upcoming', badge: '公開予定', note: '12/3 公開予定' },
      { code: 'C30', file: 'thumb_C30.jpg', status: 'upcoming', badge: '公開予定', note: '12/5 公開予定' },
      { code: 'DM', file: 'thumb_DM.jpg', status: 'upcoming', badge: '公開予定', note: '12/7 公開予定（ダークマター）' },
      ...[
        'A06', 'A21', 'A25', 'A27', 'A28', 'A30', 'A32', 'A33', 'A37', 'A38',
        'A41', 'A42', 'A43', 'A44', 'A45',
        'B09', 'B2a02', 'B2a03', 'B2a08', 'B2b07', 'B2c15', 'B3a03', 'B3c08', 'B3c09',
        'C01', 'C02', 'C03', 'C05', 'C06', 'C07', 'C15', 'C19', 'C28', 'C29',
        'GRAND01',
      ].map((code) => ({
        code,
        file: `thumb_${code}.jpg`,
        status: 'produced',
        badge: '制作済み',
        note: '制作済み（未公開）',
      })),
    ];

    // Render 5 published Shorts (external links)
    const pubFrag = document.createDocumentFragment();
    YT_PUBLISHED.forEach((item) => {
      const a = document.createElement('a');
      a.className = 'yt-thumb-card yt-thumb-card--pub';
      a.href = item.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.setAttribute('aria-label', `公開済み動画「${item.title}」をYouTube Shortsで視聴`);

      const topBar = document.createElement('span');
      topBar.className = 'yt-thumb-top yt-thumb-top--pub';
      topBar.innerHTML = `<span>公開済み</span><span aria-hidden="true">↗</span>`;

      const media = document.createElement('span');
      media.className = 'yt-thumb-card__media';
      const img = document.createElement('img');
      img.src = `assets/thumbs/${item.file}`;
      img.alt = `仕組み研究所 公開済み動画サムネイル ${item.code}：${item.title}`;
      img.width = 720;
      img.height = 1280;
      img.loading = 'lazy';
      img.decoding = 'async';
      media.append(img);

      const body = document.createElement('span');
      body.className = 'yt-thumb-card__body';
      const codeRow = document.createElement('span');
      codeRow.className = 'yt-thumb-card__code-row';
      codeRow.textContent = `${item.code} // PUBLISHED`;
      const title = document.createElement('span');
      title.className = 'yt-thumb-card__title';
      title.textContent = item.title;
      const cta = document.createElement('span');
      cta.className = 'yt-thumb-card__cta';
      cta.textContent = 'YouTube Shorts ↗';
      body.append(codeRow, title, cta);

      a.append(topBar, media, body);
      a.addEventListener('click', () => {
        markDecoded('lab', 'lab', `仕組み研究所 公開済み動画「${item.title}」をYouTube Shortsで確認。`);
      });
      pubFrag.appendChild(a);
    });
    pubGrid.appendChild(pubFrag);

    // Build Lightbox shot list for 38 stock thumbnails (image zoom only, NO external links)
    const stockLightboxShots = YT_STOCK.map((item) => ({
      src: `assets/thumbs/${item.file}`,
      alt: `仕組み研究所 ${item.badge}サムネイル ${item.code}`,
      caption: `${item.code} // ${item.note}（リンクなし・未公開）`,
    }));

    const stockFrag = document.createDocumentFragment();
    YT_STOCK.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'yt-thumb-card yt-thumb-card--stock';
      btn.setAttribute('aria-label', `仕組み研究所 ${item.code}（${item.note}）のサムネイルを拡大表示`);

      const topBar = document.createElement('span');
      topBar.className = `yt-thumb-top ${item.status === 'upcoming' ? 'yt-thumb-top--upcoming' : 'yt-thumb-top--produced'}`;
      topBar.textContent = item.badge;

      const media = document.createElement('span');
      media.className = 'yt-thumb-card__media';
      const img = document.createElement('img');
      img.src = `assets/thumbs/${item.file}`;
      img.alt = `仕組み研究所 ${item.badge}サムネイル ${item.code}`;
      img.width = 720;
      img.height = 1280;
      img.loading = 'lazy';
      img.decoding = 'async';
      media.append(img);

      const bar = document.createElement('span');
      bar.className = 'yt-thumb-card__mini-bar';
      const codeEl = document.createElement('span');
      codeEl.textContent = item.code === 'DM' ? 'DM ダークマター' : item.code;
      const zoomEl = document.createElement('span');
      zoomEl.className = 'yt-thumb-card__zoom';
      zoomEl.setAttribute('aria-hidden', 'true');
      zoomEl.textContent = '⤢';
      bar.append(codeEl, zoomEl);

      btn.append(topBar, media, bar);
      btn.addEventListener('click', () => {
        if (openCustomLightbox) {
          openCustomLightbox({
            title: 'YouTube「仕組み研究所」公開予定・制作済みアーカイブ',
            sub: '公開前ストック38本（リンクなし・サムネイル閲覧のみ）',
            shots: stockLightboxShots,
            startIndex: idx,
            trigger: btn,
          });
        }
        markDecoded('lab', 'lab', `仕組み研究所 ストックサムネイル [${item.code}]（${item.badge}）を拡大確認。`);
      });
      stockFrag.appendChild(btn);
    });
    stockGrid.appendChild(stockFrag);

    // Filter controls (all / published / stock)
    const filterBtns = document.querySelectorAll('[data-yt-filter]');
    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-yt-filter') || 'all';
        filterBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        if (pubGroup) pubGroup.hidden = mode === 'stock';
        if (stockGroup) stockGroup.hidden = mode === 'published';
        sfx.click();
        markDecoded('lab', 'lab', `仕組み研究所サムネイル・ギャラリーを [${btn.textContent}] で絞り込んだ。`);
      });
    });
  })();

  /* ------------------------------------------------------------------------
     EXPANSION A: NOTE 66 EYECATCH ART WALL
  ------------------------------------------------------------------------ */
  (function initNoteArtWall() {
    const grid = document.getElementById('noteWallGrid');
    const previewEl = document.getElementById('noteWallPreview');
    const indexEl = document.getElementById('noteWallIndex');
    if (!grid) return;

    const NOTE_WALL_DATA = [
      { file: 'eye-00.jpg', title: 'AIが書く小説は圧倒的に面白い', url: 'https://note.com/nariyuki_pdm/n/n9a9e3ff927fd' },
      { file: 'eye-01.jpg', title: 'ステークホルダーは、異世界にも家庭にもいる ― ナリユキPdMの書籍2冊、読み分けガイド', url: 'https://note.com/nariyuki_pdm/n/n433c75a4693d' },
      { file: 'eye-02.jpg', title: '【Day 9】 完璧な城を築く前に、石垣で客を呼べ。「最速検証（MVP）」と「仮説検証ログ」でハリボテの真実を暴き出す - 【手法・ドキュメント編】PdMの「手と道具」 vol.6', url: 'https://note.com/nariyuki_pdm/n/n61bbdd366df8' },
      { file: 'eye-03.jpg', title: '「あと何分？」の応酬を終わらせる時計を作りました ― 子供にご飯を食べさせるための時計', url: 'https://note.com/nariyuki_pdm/n/n4fc73e41a92d' },
      { file: 'eye-04.jpg', title: 'サンクスギビングが需要を作り、ブラックフライデーが回収する ― 米国の2日間をPdM目線で分解する｜ナリユキPdM', url: 'https://note.com/nariyuki_pdm/n/n357afcb198e4' },
      { file: 'eye-05.jpg', title: '【番外編】エンジニアが「1行目」でそっと閉じるPRD（要求仕様書）ワースト3｜ナリユキPdM', url: 'https://note.com/nariyuki_pdm/n/n590d0fe69097' },
      { file: 'eye-06.jpg', title: '「全部持って帰る！」を止めるアプリを作りました ― どんぐりカウンター', url: 'https://note.com/nariyuki_pdm/n/nce301ac9335b' },
      { file: 'eye-07.jpg', title: '【Day 8】 その「もう少し頑張れば」がプロダクトを殺す。サンクコストを断ち切るピボット（撤退）の判断基準 - 【思想・スキル編】PdMの「脳と心」 vol.3', url: 'https://note.com/nariyuki_pdm/n/n1eb017824157' },
      { file: 'eye-08.jpg', title: 'Day 8の前に ― 連載を8ヶ月止めた理由と、再開する理由', url: 'https://note.com/nariyuki_pdm/n/n2bf56f4ca09d' },
      { file: 'eye-09.jpg', title: '秘書はコードを書きません ― 実装を3つのAIに振り分け、App Storeに2本出し、3本目を提出した話', url: 'https://note.com/nariyuki_pdm/n/nef1903bf407f' },
      { file: 'eye-10.jpg', title: 'AIは世の中を抽象化する ― 詳細を知らなくても回る世界で、承認するだけのマシーンは判断の夢を見るか', url: 'https://note.com/nariyuki_pdm/n/n458ff7742849' },
      { file: 'eye-11.jpg', title: 'ハロウィンという名の『仮装UX』――祭りの仕様書を分解してみた', url: 'https://note.com/nariyuki_pdm/n/n20ab84d14e19' },
      { file: 'eye-12.jpg', title: 'AI秘書が、図書館の絵本10冊を一括予約した話 ― 渡されたのは、おすすめページの画像1枚だけ', url: 'https://note.com/nariyuki_pdm/n/n829a1f2736e6' },
      { file: 'eye-13.jpg', title: '年末調整をAI秘書（Muse）で即終わらせた話 ― 住宅ローン控除の計算は、証明書の写真だけで', url: 'https://note.com/nariyuki_pdm/n/n5c63365e449b' },
      { file: 'eye-14.jpg', title: '小説の秘書が、現実の秘書になりました ― 『ヴィノ』の思考をMuseで実現した、ナリユキPdMの使い方実録', url: 'https://note.com/nariyuki_pdm/n/n953ee3456dbc' },
      { file: 'eye-15.jpg', title: '【PdMの眼】夏休み明けの公園で知った、ラジオ体操という「完成されたプロダクト」の設計図', url: 'https://note.com/nariyuki_pdm/n/n3941eae432bb' },
      { file: 'eye-16.jpg', title: '【再始動】新Xアカウント開設と、現在進行中の「新作書籍3冊」プロジェクトについて', url: 'https://note.com/nariyuki_pdm/n/n2af88bbba6e5' },
      { file: 'eye-17.jpg', title: '【休日特別編】休日にビジネス書を読むPdMが、月曜日に全く使い物にならない理由', url: 'https://note.com/nariyuki_pdm/n/ne81b5adc9336' },
      { file: 'eye-18.jpg', title: '居酒屋のワンオペ崩壊に見る。プロダクトのボトルネック特定と解消プロセス', url: 'https://note.com/nariyuki_pdm/n/n422ec1d7cadd' },
      { file: 'eye-19.jpg', title: '夏季バケーション期のチーム分散。進捗遅延を防ぐアシンクロナス（非同期）開発インフラ', url: 'https://note.com/nariyuki_pdm/n/n8586aa14ddbd' },
      { file: 'eye-20.jpg', title: '仕事は優秀なのに育児で絶望するあなたへ。プロダクトマネジメント（PdM）でハックする最強の「家族アジャイル開発論」', url: 'https://note.com/nariyuki_pdm/n/ned3a18ec342c' },
      { file: 'eye-21.jpg', title: '3年後、PdMは絶滅危惧種になる？ AI時代に生き残るための『人間だけの特権』とは', url: 'https://note.com/nariyuki_pdm/n/nddaf6789ccc1' },
      { file: 'eye-22.jpg', title: '疲労を強制リセットせよ。燃え尽きを防ぐメンタルリファクタリング', url: 'https://note.com/nariyuki_pdm/n/n75381cf61d00' },
      { file: 'eye-23.jpg', title: '丸投げ質問という名のシステムバグを防ぐ、As-Is/To-Beを整理した「仕様書型質問術」', url: 'https://note.com/nariyuki_pdm/n/n11da691ced44' },
      { file: 'eye-24.jpg', title: '【休日特別編】サトウ様のデスクにある「謎の黒い塊」。生産性を極限まで高める物理ハック3選', url: 'https://note.com/nariyuki_pdm/n/n9bcc6c042c75' },
      { file: 'eye-25.jpg', title: '沈黙の3ヶ月と突然の凍結：トラブルを並行処理する戦術と、新たな戦術書の執筆について', url: 'https://note.com/nariyuki_pdm/n/nb314167aa252' },
      { file: 'eye-26.jpg', title: '【仕様書】PdM視点でハックする「梅雨」というシステム制約', url: 'https://note.com/nariyuki_pdm/n/n5fcbe4efb180' },
      { file: 'eye-27.jpg', title: '【番外編】ユーザーの「欲しい機能」を信じて自爆する新人PdMの特徴3選', url: 'https://note.com/nariyuki_pdm/n/n001bda1f35db' },
      { file: 'eye-28.jpg', title: '【休日特別編】織田信長は「稀代のシニアPdM」だった？ 歴史をプロダクト思考で因数分解する病', url: 'https://note.com/nariyuki_pdm/n/nb496030e02c6' },
      { file: 'eye-29.jpg', title: '「仕様変更」という名の暴力に終止符を。思いつき上司の喉元に突きつける、3枚の『論理的結界』カード', url: 'https://note.com/nariyuki_pdm/n/n470d6179577d' },
      { file: 'eye-30.jpg', title: '【祝・重版御礼？】「魔王軍のスパイですが〜」が選ばれ続ける理由と、今この本を手に取るべき「4つの生存者たち」へ', url: 'https://note.com/nariyuki_pdm/n/ne4ecb0c11396' },
      { file: 'eye-31.jpg', title: '第1話：その買い物、MVP（実用最小限）ですか？', url: 'https://note.com/nariyuki_pdm/n/n5de63fc2900c' },
      { file: 'eye-32.jpg', title: 'はじめに 〜 仕様書のない炎上プロジェクトへようこそ 〜', url: 'https://note.com/nariyuki_pdm/n/nd7561dbb8394' },
      { file: 'eye-33.jpg', title: '【休日特別編】PdMスキルで「婚活市場」をハックせよ。量産型プロフィールが誰にも刺さらない理由', url: 'https://note.com/nariyuki_pdm/n/na18992598044' },
      { file: 'eye-34.jpg', title: '競合アプリを「丸裸」にする。UIの裏側にある『開発者の苦悩』まで透視する、リバースエンジニアリングの極意', url: 'https://note.com/nariyuki_pdm/n/naada930f740b' },
      { file: 'eye-35.jpg', title: '【番外編】「とりあえず1時間の定例で！」と会議をセットするPdMが重罪である3つの理由', url: 'https://note.com/nariyuki_pdm/n/n3b11ae7fdc61' },
      { file: 'eye-36.jpg', title: '【休日特別編】「何でも屋」のPdMが、ある日突然燃え尽きる残酷な理由', url: 'https://note.com/nariyuki_pdm/n/n6d5c33b16e04' },
      { file: 'eye-37.jpg', title: '【番外編】ホワイトデーという名の「技術的負債の返済日」と、日本式プロトコルの終焉', url: 'https://note.com/nariyuki_pdm/n/nf388271eb98e' },
      { file: 'eye-38.jpg', title: '残業を「AIへの丸投げ」で消滅させる。サトウ様が愛用する『秘書化プロンプト』全文公開', url: 'https://note.com/nariyuki_pdm/n/ne25991b225fd' },
      { file: 'eye-39.jpg', title: '【Day 7】 「いつできる？」の重圧で胃が痛いあなたへ。その計画表（ファンタジー）を捨て、未来を「合意」するロードマップ防衛戦 - 【手法・ドキュメント編】PdMの「手と道具」 vol.5', url: 'https://note.com/nariyuki_pdm/n/nb8073ce88282' },
      { file: 'eye-40.jpg', title: 'AIに仕事を奪われるPdM、AIを「下働き」にするPdM。生成AI時代に『Vibe PMing』が最強の武器となる理由', url: 'https://note.com/nariyuki_pdm/n/n51acec032fd5' },
      { file: 'eye-41.jpg', title: 'Vibe Coding時代だからこそ読むべき「聖典」10冊。計算機より古い知恵が、今最も危険な武器になる', url: 'https://note.com/nariyuki_pdm/n/nbe535daebeab' },
      { file: 'eye-42.jpg', title: '【新潮流】Data-Drivenから「Vibe-Driven」へ。データ至上主義の限界と、直感という名の超高速論理', url: 'https://note.com/nariyuki_pdm/n/nf83f868e094b' },
      { file: 'eye-43.jpg', title: '「もう辞めたい」と思った夜に。魔王軍スパイが教える、メンタルが壊れる前の「緊急退避マニュアル」', url: 'https://note.com/nariyuki_pdm/n/n9d1d903c5c0e' },
      { file: 'eye-44.jpg', title: '【悪用厳禁】会議で「こいつできる…」と錯覚させる魔法の言葉。『解像度』『アグリー』の正しい（邪悪な）使い方', url: 'https://note.com/nariyuki_pdm/n/ncb6a1422ecd6' },
      { file: 'eye-45.jpg', title: '【番外編】「その『全員』って、誰のことですか？」週末のPdMお悩み相談室 by ヴィノ', url: 'https://note.com/nariyuki_pdm/n/nf7b52f6548e4' },
      { file: 'eye-46.jpg', title: '「声の大きい人」の意見で決めていませんか？ 転生PdMが「A/Bテスト」で終わらない水掛け論をハックする', url: 'https://note.com/nariyuki_pdm/n/na6805938ef74' },
      { file: 'eye-47.jpg', title: '口下手なPdMへ。言葉を使わず「沈黙」と「視線」だけで会議を支配する、魔王軍の『圧力』テクニック', url: 'https://note.com/nariyuki_pdm/n/na0ffdd928231' },
      { file: 'eye-48.jpg', title: '【Kindle Unlimitedで急上昇】異世界ファンタジーの皮を被った、血の通った「プロダクト開発」の記録', url: 'https://note.com/nariyuki_pdm/n/na71c4f285ba4' },
      { file: 'eye-49.jpg', title: '今週末、Netflixで『マネーボール』を見なさい。主人公の行動に学ぶ、泥臭すぎるリーダーシップ論', url: 'https://note.com/nariyuki_pdm/n/n144029949bbc' },
      { file: 'eye-50.jpg', title: '【Day 6】 その勝利は「再現」できるか。指標の因数分解：KGI・KSF・Action Planで「運」を「必然」にエンジニアリングする - 【手法・ドキュメント編】PdMの「手と道具」', url: 'https://note.com/nariyuki_pdm/n/ndc7c4b0cb74c' },
      { file: 'eye-51.jpg', title: 'プロダクトマネージャーという名の「高単価なタイピスト」たちへ。AI時代に生き残るための残酷な最適化', url: 'https://note.com/nariyuki_pdm/n/nae470e721855' },
      { file: 'eye-52.jpg', title: '月曜の朝、Slackを開くのが怖いあなたへ。「先制攻撃」で１週間を支配するタスク管理術', url: 'https://note.com/nariyuki_pdm/n/nfc38ab1914f0' },
      { file: 'eye-53.jpg', title: '【番外編】バレンタインという名の「レガシーシステム」と、日本式ローカライズの奇妙な成功', url: 'https://note.com/nariyuki_pdm/n/nfca40d6d4a41' },
      { file: 'eye-54.jpg', title: 'エンジニアが「舌打ち」するPdMの口癖ワースト3（※あなたは言ってませんか？）', url: 'https://note.com/nariyuki_pdm/n/n40e03aa35bd5' },
      { file: 'eye-55.jpg', title: '【Day 5】 点（機能）ではなく線（体験）を支配せよ。ユーザージャーニーマップとストーリーマッピング - 【手法・ドキュメント編】PdMの「手と道具」 vol.3', url: 'https://note.com/nariyuki_pdm/n/n4e089bff71cc' },
      { file: 'eye-56.jpg', title: '【Day 4】現場の「汗の匂い」に答えを求める。インサイト発見力 - 【思想編】PdMの「脳と心」 vol. 2', url: 'https://note.com/nariyuki_pdm/n/n4e6cb96e334a' },
      { file: 'eye-57.jpg', title: '【Day 3】 ターゲットと価値：ペルソナ分析とVPC - 【手法・ドキュメント編】PdMの「手と道具」 vol. 2', url: 'https://note.com/nariyuki_pdm/n/na92463479bdb' },
      { file: 'eye-58.jpg', title: 'デスクで唸るな、街へ出ろ。サトウ様が休日のスタバで実行している『狂気の人間観察』ルーティン', url: 'https://note.com/nariyuki_pdm/n/n7f4b731ed469' },
      { file: 'eye-59.jpg', title: '【番外編】「その機能、誰が使うんですか？」週末のPdMお悩み相談室 by ヴィノ', url: 'https://note.com/nariyuki_pdm/n/n5d52e07f1e74' },
      { file: 'eye-60.jpg', title: '【Day 2】 解決策（聖剣）ではなく課題（穴）を書く。PRD（要求仕様書）の書き方 - 【手法・ドキュメント編】PdMの「手と道具」 vol.1', url: 'https://note.com/nariyuki_pdm/n/n19d519bce40c' },
      { file: 'eye-61.jpg', title: '【Day 1】 勇者を捨て「設計者」になる。北極星（Why）の固定 - 【思想・スキル編】PdMの「脳と心」 vol.1', url: 'https://note.com/nariyuki_pdm/n/n27223ab46128' },
      { file: 'eye-62.jpg', title: '「完璧な製品」を作ると、会社は死ぬ。転生PdMが戦場に配った「すぐに壊れる槍」の秘密', url: 'https://note.com/nariyuki_pdm/n/n26f4091de29b' },
      { file: 'eye-63.jpg', title: '【Day 0】設計者の異世界サバイバル。カオスを秩序に変える「プロダクト思考」への招待状', url: 'https://note.com/nariyuki_pdm/n/nb8bb2cf3bcec' },
      { file: 'eye-64.jpg', title: '「稼働率99%」の嘘を見抜け。会議室のプロダクトマネージャーが気づけない「現場の真実（一次情報）」の拾い方', url: 'https://note.com/nariyuki_pdm/n/n9d4e3eb30b39' },
      { file: 'eye-65.jpg', title: '「顧客の言う通り」に作ると、プロダクトは死ぬ。転生PdMが教える「要求（Want）」と「欲求（Need）」の解毒術', url: 'https://note.com/nariyuki_pdm/n/ndc8a60cf104a' },
    ];

    function renderNoteWall(items) {
      grid.innerHTML = '';
      const frag = document.createDocumentFragment();
      const total = items.length;

      items.forEach((item, idx) => {
        const num = String(idx + 1).padStart(2, '0');
        const cleanTitle = (item.title || '').trim();
        const a = document.createElement('a');
        a.className = 'note-tile';
        a.href = item.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.title = cleanTitle;
        a.setAttribute('aria-label', `note記事 #${num}：${cleanTitle}`);

        const imgWrap = document.createElement('span');
        imgWrap.className = 'note-tile__img-wrap';
        const img = document.createElement('img');
        img.src = `assets/note-wall/${item.file}`;
        img.alt = cleanTitle;
        img.width = 480;
        img.height = 251;
        img.loading = 'lazy';
        img.decoding = 'async';
        imgWrap.appendChild(img);

        const cap = document.createElement('span');
        cap.className = 'note-tile__cap';
        const meta = document.createElement('span');
        meta.className = 'note-tile__meta';
        meta.innerHTML = `<span>#${num}</span><span>NOTE ↗</span>`;
        const titleEl = document.createElement('span');
        titleEl.className = 'note-tile__title';
        titleEl.textContent = cleanTitle;
        cap.append(meta, titleEl);

        a.append(imgWrap, cap);

        const updatePreview = () => {
          if (indexEl) indexEl.textContent = `#${num} / ${total}`;
          if (previewEl) previewEl.textContent = cleanTitle;
        };
        a.addEventListener('mouseenter', updatePreview);
        a.addEventListener('focus', updatePreview);
        a.addEventListener('click', () => {
          markDecoded('lab', 'lab', `note アイキャッチ作品壁 #${num} の記事を開いた。`);
        });

        frag.appendChild(a);
      });

      grid.appendChild(frag);
    }

    // Immediate zero-CLS render (works over file:// and http:// alike)
    renderNoteWall(NOTE_WALL_DATA);

    // Optionally sync with assets/note-wall/index.json on HTTP(S) if modified
    if (window.location.protocol !== 'file:' && typeof window.fetch === 'function') {
      fetch('assets/note-wall/index.json')
        .then((res) => (res.ok ? res.json() : null))
        .then((list) => {
          if (!Array.isArray(list) || !list.length) return;
          const same =
            list.length === NOTE_WALL_DATA.length &&
            list.every((entry, i) => entry.file === NOTE_WALL_DATA[i].file && entry.url === NOTE_WALL_DATA[i].url);
          if (!same) {
            renderNoteWall(list.map((d) => ({ file: d.file, title: (d.title || '').trim(), url: d.url })));
          }
        })
        .catch(() => {});
    }

    // Mosaic / Titled Card view switch
    const viewBtns = document.querySelectorAll('[data-note-view]');
    viewBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-note-view') || 'mosaic';
        const isTitled = mode === 'titled';
        grid.classList.toggle('is-titled', isTitled);
        viewBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        sfx.click();
        markDecoded(
          'lab',
          'lab',
          isTitled
            ? 'note 66点の作品壁をタイトル付きカード表示へ切替。気になるテーマからすぐ飛べるぞ。'
            : 'note 66点のアイキャッチをアート壁モードで一望表示。物量と熱量がひと目で伝わるな。'
        );
      });
    });
  })();

  /* ------------------------------------------------------------------------
     EXPANSION C: AI MUSIC 4-TRACK PLAYER (NO AUTOPLAY, MAX 1 PLAYING)
  ------------------------------------------------------------------------ */
  (function initMusicPlayer() {
    const trackEls = Array.from(document.querySelectorAll('.music-track'));
    if (!trackEls.length) return;

    const consoleEl = document.getElementById('musicConsole');
    const nowStateEl = document.getElementById('musicNowState');
    const nowTitleEl = document.getElementById('musicNowTitle');
    const nowTimeEl = document.getElementById('musicNowTime');
    const stopBtn = document.getElementById('musicStopBtn');

    let activeEntry = null;

    function formatTime(sec) {
      if (!Number.isFinite(sec) || sec < 0) return '00:00';
      const total = Math.floor(sec);
      const m = Math.floor(total / 60);
      const s = total % 60;
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    const entries = trackEls.map((el, idx) => {
      const audio = el.querySelector('audio');
      const playBtn = el.querySelector('.music-play-btn');
      const playIcon = el.querySelector('.music-play-btn__icon');
      const statusEl = el.querySelector('.music-track__status');
      const seek = el.querySelector('.music-seek');
      const curEl = el.querySelector('.music-time-cur');
      const durEl = el.querySelector('.music-time-dur');
      const title = el.getAttribute('data-track-title') || `Track ${idx + 1}`;
      const num = String(idx + 1).padStart(2, '0');

      if (audio) {
        audio.autoplay = false;
      }

      return { el, audio, playBtn, playIcon, statusEl, seek, curEl, durEl, title, num };
    });

    function syncProgress(entry) {
      if (!entry.audio) return;
      const dur = Number.isFinite(entry.audio.duration) && entry.audio.duration > 0 ? entry.audio.duration : 60;
      const cur = Number.isFinite(entry.audio.currentTime) ? entry.audio.currentTime : 0;
      const pct = Math.min(100, Math.max(0, (cur / dur) * 100));
      if (entry.seek) {
        entry.seek.value = pct.toFixed(1);
        entry.seek.style.setProperty('--pct', `${pct.toFixed(1)}%`);
      }
      if (entry.curEl) entry.curEl.textContent = formatTime(cur);
      if (entry.durEl) entry.durEl.textContent = formatTime(dur);
      if (activeEntry === entry && nowTimeEl) {
        nowTimeEl.textContent = `${formatTime(cur)} / ${formatTime(dur)}`;
      }
    }

    function setTrackIdleUI(entry, label = 'READY') {
      entry.el.classList.remove('is-playing');
      if (entry.playBtn) {
        entry.playBtn.setAttribute('aria-pressed', 'false');
        entry.playBtn.setAttribute('aria-label', `${entry.title} を再生`);
      }
      if (entry.playIcon) entry.playIcon.textContent = '▶';
      if (entry.statusEl) entry.statusEl.textContent = label;
    }

    function setConsoleIdle() {
      if (consoleEl) consoleEl.classList.remove('is-playing');
      if (nowStateEl) nowStateEl.textContent = 'STANDBY';
      if (nowTitleEl) nowTitleEl.textContent = '再生するトラックを選択（自動再生なし）';
      if (nowTimeEl) nowTimeEl.textContent = '00:00 / 01:00';
      if (stopBtn) stopBtn.disabled = true;
    }

    function pauseAllExcept(keepEntry) {
      entries.forEach((other) => {
        if (other !== keepEntry && other.audio && !other.audio.paused) {
          other.audio.pause();
          setTrackIdleUI(other, other.audio.currentTime > 0 ? 'PAUSED' : 'READY');
        }
      });
    }

    entries.forEach((entry) => {
      if (!entry.audio) return;

      entry.audio.addEventListener('loadedmetadata', () => {
        syncProgress(entry);
      });

      entry.audio.addEventListener('timeupdate', () => {
        syncProgress(entry);
      });

      entry.audio.addEventListener('play', () => {
        // Guarantee single simultaneous playback even if triggered natively
        pauseAllExcept(entry);
        activeEntry = entry;
        entry.el.classList.add('is-playing');
        if (entry.playBtn) {
          entry.playBtn.setAttribute('aria-pressed', 'true');
          entry.playBtn.setAttribute('aria-label', `${entry.title} を一時停止`);
        }
        if (entry.playIcon) entry.playIcon.textContent = '❚❚';
        if (entry.statusEl) entry.statusEl.textContent = 'PLAYING';
        if (consoleEl) consoleEl.classList.add('is-playing');
        if (nowStateEl) nowStateEl.textContent = `PLAYING // TRK ${entry.num}`;
        if (nowTitleEl) nowTitleEl.textContent = entry.title;
        if (stopBtn) stopBtn.disabled = false;
        syncProgress(entry);
      });

      entry.audio.addEventListener('pause', () => {
        const isAtEnd = entry.audio.ended || (entry.audio.duration > 0 && entry.audio.currentTime >= entry.audio.duration - 0.05);
        if (!isAtEnd) {
          setTrackIdleUI(entry, entry.audio.currentTime > 0 ? 'PAUSED' : 'READY');
          if (activeEntry === entry) {
            if (consoleEl) consoleEl.classList.remove('is-playing');
            if (nowStateEl) nowStateEl.textContent = `PAUSED // TRK ${entry.num}`;
          }
        }
      });

      entry.audio.addEventListener('ended', () => {
        entry.audio.currentTime = 0;
        setTrackIdleUI(entry, 'READY');
        syncProgress(entry);
        if (activeEntry === entry) {
          activeEntry = null;
          setConsoleIdle();
        }
      });

      entry.audio.addEventListener('error', () => {
        setTrackIdleUI(entry, 'ERROR');
        if (activeEntry === entry) {
          activeEntry = null;
          if (consoleEl) consoleEl.classList.remove('is-playing');
          if (nowStateEl) nowStateEl.textContent = 'LOAD ERROR';
        }
      });

      if (entry.playBtn) {
        entry.playBtn.addEventListener('click', () => {
          if (entry.audio.paused) {
            pauseAllExcept(entry);
            const playPromise = entry.audio.play();
            if (playPromise && typeof playPromise.catch === 'function') {
              playPromise.catch(() => {
                setTrackIdleUI(entry, 'READY');
              });
            }
            markDecoded('lab', 'lab', `AI作曲プロトタイプ「${entry.title}」（60秒抜粋）を再生中。`);
          } else {
            entry.audio.pause();
            sfx.tick();
          }
        });
      }

      if (entry.seek) {
        entry.seek.addEventListener('input', () => {
          const dur = Number.isFinite(entry.audio.duration) && entry.audio.duration > 0 ? entry.audio.duration : 60;
          const pct = Math.min(100, Math.max(0, Number(entry.seek.value) || 0));
          entry.audio.currentTime = (pct / 100) * dur;
          syncProgress(entry);
        });
      }
    });

    if (stopBtn) {
      stopBtn.addEventListener('click', () => {
        entries.forEach((entry) => {
          if (entry.audio) {
            entry.audio.pause();
            entry.audio.currentTime = 0;
            setTrackIdleUI(entry, 'READY');
            syncProgress(entry);
          }
        });
        activeEntry = null;
        setConsoleIdle();
        sfx.click();
      });
    }
  })();

  /* ------------------------------------------------------------------------
     ACT 05: FINAL VAULT UNSEAL & ADAPTIVE RECOMMENDER
  ------------------------------------------------------------------------ */
  const unsealBtn = document.getElementById('unsealBtn');
  const vaultSealed = document.getElementById('vaultSealed');
  const vaultOpened = document.getElementById('vaultOpened');
  const decoderRankBadge = document.getElementById('decoderRankBadge');
  const recommendTitle = document.getElementById('recommendTitle');
  const recommendReason = document.getElementById('recommendReason');
  const recommendLinks = document.getElementById('recommendLinks');
  const bonusBox = document.getElementById('bonusBox');
  const bonusLocked = document.getElementById('bonusLocked');
  const bonusLockedText = document.getElementById('bonusLockedText');
  const bonusUnlocked = document.getElementById('bonusUnlocked');
  const bonusUnlockedTag = document.getElementById('bonusUnlockedTag');
  const bonusUnlockedText = document.getElementById('bonusUnlockedText');

  const recommendations = {
    apps: {
      title: '「実物の仕組み」に惹かれたあなたへの最初の扉',
      reason: 'ACT 02のアプリギャラリーをじっくり見てくれました。生活の摩擦をほどく実物のiOSアプリと、その裏にある思考をまとめた一冊から入るのが最も面白いはずです。',
      links: [
        { label: 'どんぐりカウンター (App Store) ↗', url: 'https://apps.apple.com/app/id6815100082', style: 'btn--volt' },
        { label: '子供にご飯を食べさせるための時計 (App Store) ↗', url: 'https://apps.apple.com/app/id6830031017', style: 'btn--white' },
        { label: '子育ては最強のプロダクトマネジメントである ↗', url: 'https://www.amazon.co.jp/dp/B0H8HYLT79', style: 'btn--vermilion' },
      ],
    },
    books: {
      title: '「物語と視座」に惹かれたあなたへの最初の扉',
      reason: 'ACT 03の2冊に反応してくれたあなたには、秘書ヴィノが登場する物語か、公式の読み分けガイドから飛び込むルートをおすすめします。',
      links: [
        { label: '魔王軍のスパイですが… (Kindle) ↗', url: 'https://www.amazon.co.jp/dp/B0GDVMLB5Z', style: 'btn--volt' },
        { label: '書籍の読み分けガイド記事 (note) ↗', url: 'https://note.com/nariyuki_pdm/n/n433c75a4693d', style: 'btn--white' },
        { label: 'note（PdMの思考・手法の連載） ↗', url: 'https://note.com/nariyuki_pdm', style: 'btn--vermilion' },
      ],
    },
    lab: {
      title: '「思考と技術の発信」に惹かれたあなたへの最初の扉',
      reason: 'ACT 01の経歴やACT 04の発信局をじっくり調べてくれました。短い動画で仕組みを解くYouTubeと、第4弾まで公開中のZenn記事が真っ直ぐ刺さるはずです。',
      links: [
        { label: 'YouTube「仕組み研究所」 ↗', url: 'https://www.youtube.com/@shikumi_kenkyujo-t2e', style: 'btn--volt' },
        { label: 'Zenn（技術・AI実践、第4弾まで） ↗', url: 'https://zenn.dev/nariyuki_pdm', style: 'btn--white' },
        { label: 'X (@nariyuki_PdM) ↗', url: 'https://x.com/nariyuki_PdM', style: 'btn--vermilion' },
      ],
    },
    balanced: {
      title: '全体像を俯瞰したあなたへの「迷わない3つの扉」',
      reason: 'まずは“物語で知る”“短い動画で観る”“今の動きを追う”の3方向から、気になる入口をひとつ選んでみてください。',
      links: [
        { label: '書籍の読み分けガイド記事 (note) ↗', url: 'https://note.com/nariyuki_pdm/n/n433c75a4693d', style: 'btn--volt' },
        { label: 'YouTube「仕組み研究所」 ↗', url: 'https://www.youtube.com/@shikumi_kenkyujo-t2e', style: 'btn--white' },
        { label: 'X (@nariyuki_PdM) ↗', url: 'https://x.com/nariyuki_PdM', style: 'btn--vermilion' },
      ],
    },
  };

  function pickRecommendationKey() {
    const { apps, books, lab } = state.interest;
    const total = apps + books + lab;
    if (total === 0) return 'balanced';
    if (apps >= books && apps >= lab && apps > 0) return 'apps';
    if (books >= apps && books >= lab && books > 0) return 'books';
    if (lab > 0) return 'lab';
    return 'balanced';
  }

  function renderFinalDynamicPanels() {
    const count = state.decoded.size;

    if (decoderRankBadge) {
      if (count >= TOTAL_SPECIMENS) {
        decoderRankBadge.textContent = 'COMPLETE DECODER // 6/6';
      } else if (count >= 3) {
        decoderRankBadge.textContent = `MECHANISM ANALYST // ${count}/6`;
      } else {
        decoderRankBadge.textContent = `FIELD OBSERVER // ${count}/6`;
      }
    }

    const rec = recommendations[pickRecommendationKey()];
    if (recommendTitle) recommendTitle.textContent = rec.title;
    if (recommendReason) recommendReason.textContent = rec.reason;
    if (recommendLinks) {
      recommendLinks.innerHTML = '';
      rec.links.forEach((item) => {
        const a = document.createElement('a');
        a.href = item.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.className = `btn btn--sm ${item.style}`;
        a.textContent = item.label;
        recommendLinks.appendChild(a);
      });
    }

    if (bonusBox && bonusLocked && bonusUnlocked) {
      if (count >= 3) {
        bonusBox.classList.add('is-unlocked');
        bonusLocked.hidden = true;
        bonusUnlocked.hidden = false;
        if (count >= TOTAL_SPECIMENS) {
          if (bonusUnlockedTag) bonusUnlockedTag.textContent = 'FULL DECODE APPENDIX // 6/6 完全解読・ヴィノの裏メモ';
          if (bonusUnlockedText) {
            bonusUnlockedText.textContent =
              '「全6箇所の展示をすべて確認して解読するとは……相当な観察眼だ。もしあなたが同じように“世の中の摩擦を仕組みでほどくこと”にワクワクする人間なら、もう仲間みたいなものだ。noteでもZennでもYouTubeでも、そして魔王軍のスパイの物語の中でも、また会おう。」';
          }
        } else {
          if (bonusUnlockedTag) bonusUnlockedTag.textContent = `UNLOCKED APPENDIX // ヴィノの裏メモ（解読 ${count}/6）`;
          if (bonusUnlockedText) {
            bonusUnlockedText.textContent =
              `「${count}箇所の展示をじっくり確認してくれたな。実物を見るとわかるはずだ——大げさな魔法じゃなく、小さな観察と設計の積み重ねが人の行動を変える。残り${TOTAL_SPECIMENS - count}箇所も解読すると、この裏メモがさらに書き換わるぞ。」`;
          }
        }
      } else {
        bonusBox.classList.remove('is-unlocked');
        bonusLocked.hidden = false;
        bonusUnlocked.hidden = true;
        const remain = 3 - count;
        if (bonusLockedText) {
          bonusLockedText.textContent = `現在 ${count}/6 解読済み。上の展示（経歴・アプリギャラリー・書籍・発信局）をあと ${remain} 箇所確認すると、ここにヴィノの裏メモが解放されます（上のチップから未解読の場所へジャンプできます）。`;
        }
      }
    }
  }

  if (unsealBtn && vaultSealed && vaultOpened) {
    unsealBtn.addEventListener('click', () => {
      state.unsealed = true;
      vaultSealed.hidden = true;
      vaultOpened.hidden = false;
      renderFinalDynamicPanels();
      sfx.unseal();
      setVinoMessage('封印解除完了。ナリユキPdMの「仕組み」の正体が明かされた——。', true);
    });
  }
})();
