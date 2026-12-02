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
  (function initAppGalleries() {
    const galleries = document.querySelectorAll('.shot-gallery[data-gallery]');
    if (!galleries.length) return;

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
      if (!lightbox || !activeLightboxKey) return;
      const ctrl = galleryControllers.get(activeLightboxKey);
      if (!ctrl || !ctrl.shots.length) return;

      const total = ctrl.shots.length;
      const idx = ((activeLightboxIndex % total) + total) % total;
      activeLightboxIndex = idx;
      const shot = ctrl.shots[idx];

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
        ctrl.shots.forEach((item, i) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `lightbox__thumb${i === idx ? ' is-active' : ''}`;
          btn.setAttribute('aria-label', `${ctrl.appName} スクリーンショット ${i + 1}枚目を表示`);
          const img = document.createElement('img');
          img.src = item.src;
          img.alt = '';
          btn.appendChild(img);
          btn.addEventListener('click', () => {
            sfx.tick();
            activeLightboxIndex = i;
            setGalleryIndex(activeLightboxKey, i, false);
            renderLightbox();
          });
          lightboxThumbs.appendChild(btn);
        });
      }

      setGalleryIndex(activeLightboxKey, idx, false);
    }

    function openLightbox(key, index, trigger) {
      if (!lightbox) return;
      const ctrl = galleryControllers.get(key);
      if (!ctrl) return;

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

    function closeLightbox() {
      if (!lightbox || lightbox.hidden) return;
      lightbox.hidden = true;
      activeLightboxKey = null;
      if (!drawer || !drawer.classList.contains('is-open')) {
        document.body.style.overflow = '';
      }
      if (lightboxTriggerEl && typeof lightboxTriggerEl.focus === 'function') {
        lightboxTriggerEl.focus();
      }
    }

    function stepLightbox(delta) {
      if (!activeLightboxKey) return;
      sfx.tick();
      activeLightboxIndex += delta;
      renderLightbox();
    }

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
    youtube: { label: 'CH.01 // 仕組み研究所 (VIDEO)', color: '#FF3B1D', freq: 0.075, mode: 'saw' },
    zenn: { label: 'CH.02 // ZENN TECH & AI (#01–#04)', color: '#5EEAD4', freq: 0.06, mode: 'square' },
    note: { label: 'CH.03 // NOTE PDM SERIAL', color: '#D8FF00', freq: 0.032, mode: 'sine' },
    x: { label: 'CH.04 // X LIVE SIGNAL', color: '#F2F4F8', freq: 0.1, mode: 'pulse' },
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
