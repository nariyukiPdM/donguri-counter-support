/* ==========================================================================
   SHIKUMI FILE // ナリユキPdM 仕組み解剖図鑑 — Interactive Engine
   Vanilla JS, zero dependencies, Web Audio API micro-SFX (OFF by default).
========================================================================== */

(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouchDevice = window.matchMedia('(hover: none) and (pointer: coarse)').matches;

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
    acornPop(step) {
      const notes = [330, 370, 415, 440, 494, 554, 587, 659];
      const base = notes[step % notes.length];
      playTone({ freq: base, endFreq: base * 1.18, duration: 0.09, type: 'triangle', gain: 0.06 });
    },
    acornReturn() {
      playTone({ freq: 440, duration: 0.1, type: 'triangle', gain: 0.06, delay: 0 });
      playTone({ freq: 554.37, duration: 0.1, type: 'triangle', gain: 0.06, delay: 0.07 });
      playTone({ freq: 659.25, duration: 0.16, type: 'triangle', gain: 0.07, delay: 0.14 });
    },
    tick() {
      playTone({ freq: 980, endFreq: 420, duration: 0.025, type: 'sine', gain: 0.03 });
    },
    nightChime() {
      const pentatonic = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
      const root = pentatonic[Math.floor(Math.random() * pentatonic.length)];
      playTone({ freq: root, duration: 0.55, type: 'sine', gain: 0.045 });
      playTone({ freq: root * 1.5, duration: 0.65, type: 'sine', gain: 0.028, delay: 0.06 });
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
        sfx.acornReturn();
        setVinoMessage('音響フィードバック ON。装置のクリック音や波紋の響きが有効になった。', true);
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
      body: '2009年に大阪大学大学院 情報科学研究科を修了後、大手システムインテグレータのR&Dへ。技術の検証で終わらせず、プロトタイプから事業化・売上貢献まで一貫してリードする原型をこの現場で築いた。',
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
      vino: 'ヴィノの所見：「これで4層すべて繋がったな。数億円規模のR&Dや海外基盤、数百万規模B2Bを背負ってきた男がなぜどんぐりや時計まで作るのか——次の展示室で実物を触って確かめよう。」',
      hud: '地層04確認：数百万規模B2Bの現役PdM。次のACT 02で動く証拠品（3つのアプリ）を検証しよう。',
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
     SPECIMEN 02: どんぐりカウンター PLAYABLE DEMO
  ------------------------------------------------------------------------ */
  (function initAcornDemo() {
    const pickBtn = document.getElementById('acornPickBtn');
    const returnBtn = document.getElementById('acornReturnBtn');
    const tray = document.getElementById('acornTray');
    const placeholder = document.getElementById('acornPlaceholder');
    const countEl = document.getElementById('acornCount');
    const returnedEl = document.getElementById('acornReturned');
    const statusEl = document.getElementById('acornStatus');

    if (!pickBtn || !returnBtn || !tray) return;

    let picked = 0;
    let returnedTotal = 0;
    const MAX_VISIBLE_ICONS = 24;
    const acornColors = ['#FF3B1D', '#1326FF', '#0B0D17', '#D97706'];

    function pad2(n) {
      return String(n).padStart(2, '0');
    }

    function createAcornEl(index) {
      const wrap = document.createElement('span');
      wrap.className = 'acorn-item';
      const rot = Math.round((Math.random() - 0.5) * 28);
      wrap.style.setProperty('--rot', `${rot}deg`);
      const bodyColor = acornColors[index % acornColors.length];
      wrap.innerHTML = `
        <svg viewBox="0 0 32 36" width="32" height="36" aria-hidden="true">
          <path d="M16 2 C16 2 18 4 17 7" stroke="#0B0D17" stroke-width="2.5" stroke-linecap="round" fill="none"/>
          <path d="M5 13 C5 8 10 6 16 6 C22 6 27 8 27 13 Z" fill="#0B0D17"/>
          <line x1="7" y1="11" x2="25" y2="11" stroke="#D8FF00" stroke-width="1.5"/>
          <path d="M7 13 H25 C25 24 21 31 16 33 C11 31 7 24 7 13 Z" fill="${bodyColor}" stroke="#0B0D17" stroke-width="2"/>
          <circle cx="13" cy="19" r="2" fill="#F2F4F8" opacity="0.7"/>
        </svg>
      `;
      return wrap;
    }

    pickBtn.addEventListener('click', () => {
      picked += 1;
      if (placeholder) placeholder.hidden = true;
      if (countEl) countEl.textContent = pad2(picked);
      returnBtn.disabled = false;

      if (picked <= MAX_VISIBLE_ICONS) {
        tray.appendChild(createAcornEl(picked));
      } else {
        let extraBadge = tray.querySelector('.acorn-overflow');
        if (!extraBadge) {
          extraBadge = document.createElement('span');
          extraBadge.className = 'toy-badge acorn-overflow';
          tray.appendChild(extraBadge);
        }
        extraBadge.textContent = `+${picked - MAX_VISIBLE_ICONS} MORE`;
      }

      if (statusEl) {
        statusEl.textContent = picked === 1
          ? '1個拾った！もっと拾うか「元の場所へ戻す」を押そう'
          : `${picked}個カウント中——満足したら元の場所へ戻そう`;
      }

      sfx.acornPop(picked);

      if (picked >= 3 && !state.decoded.has('acorn')) {
        markDecoded('acorn', 'apps', 'どんぐりカウンター作動中。次は「元の場所へ戻す」を押してみてくれ！');
      }
    });

    returnBtn.addEventListener('click', () => {
      if (picked === 0) return;
      const batch = picked;
      returnedTotal += batch;
      picked = 0;

      const items = tray.querySelectorAll('.acorn-item');
      items.forEach((el, idx) => {
        el.style.animationDelay = `${Math.min(idx * 22, 220)}ms`;
        el.classList.add('is-returning');
      });

      returnBtn.disabled = true;
      if (countEl) countEl.textContent = '00';
      if (returnedEl) returnedEl.textContent = pad2(returnedTotal);
      if (statusEl) statusEl.textContent = `${batch}個を記録して元の場所へ戻しました ✓`;

      sfx.acornReturn();
      markDecoded(
        'acorn',
        'apps',
        `「ダメ」と禁止せず、数えて記録して元の場所へ戻す——${batch}個のどんぐりが森へ還った。見事な仕組みだ！`
      );

      window.setTimeout(() => {
        tray.querySelectorAll('.acorn-item, .acorn-overflow').forEach((el) => el.remove());
        if (placeholder && picked === 0) {
          placeholder.hidden = false;
          placeholder.textContent = `記録済（累計 ${returnedTotal}個を返還）— また拾ってみよう`;
        }
      }, prefersReducedMotion ? 20 : 480);
    });
  })();

  /* ------------------------------------------------------------------------
     SPECIMEN 03: 子供にご飯を食べさせるための時計 VISUAL REMAINING-TIME VOLUME DEMO
  ------------------------------------------------------------------------ */
  (function initClockDemo() {
    const stage = document.getElementById('tokeiStage');
    const svg = document.getElementById('tokeiSvg');
    const ticksGroup = document.getElementById('tokeiTicks');
    const wedge = document.getElementById('tokeiWedge');
    const hand = document.getElementById('tokeiHand');
    const handle = document.getElementById('tokeiHandle');
    const minText = document.getElementById('tokeiMinText');
    const subText = document.getElementById('tokeiSubText');
    const digitalValEl = document.getElementById('tokeiDigitalVal');
    const feelValEl = document.getElementById('tokeiFeelVal');
    const feelFillEl = document.getElementById('tokeiFeelFill');
    const feelHintEl = document.getElementById('tokeiFeelHint');
    const statusEl = document.getElementById('tokeiStatus');
    const modeBtns = document.querySelectorAll('.tokei-mode-btn');
    const presetBtns = document.querySelectorAll('.preset-btn');
    const playBtn = document.getElementById('tokeiPlayBtn');

    if (!svg || !ticksGroup || !wedge || !handle) return;

    const CX = 120;
    const CY = 120;
    const R = 94;
    const HAND_R = 82;

    // Build 60 crisp watch ticks
    for (let i = 0; i < 60; i++) {
      const isMajor = i % 5 === 0;
      const rad = ((i * 6) - 90) * (Math.PI / 180);
      const inner = isMajor ? 95 : 100;
      const outer = 105;
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', (CX + Math.cos(rad) * inner).toFixed(1));
      line.setAttribute('y1', (CY + Math.sin(rad) * inner).toFixed(1));
      line.setAttribute('x2', (CX + Math.cos(rad) * outer).toFixed(1));
      line.setAttribute('y2', (CY + Math.sin(rad) * outer).toFixed(1));
      line.setAttribute('stroke', '#0B0D17');
      line.setAttribute('stroke-width', isMajor ? '2.5' : '1');
      ticksGroup.appendChild(line);
    }

    let minutes = 20;
    let viewMode = 'volume'; // 'volume' | 'digital'
    let isPlaying = false;
    let timerId = null;

    function formatDigital(mins) {
      const totalSec = Math.max(0, Math.round(mins * 60));
      const mm = Math.floor(totalSec / 60);
      const ss = totalSec % 60;
      return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
    }

    function describeVolume(mins) {
      if (mins <= 0.05) return 'ゼロ（おわり）';
      if (mins <= 5) return 'あとほんの少し';
      if (mins <= 12) return 'もうすぐおわり';
      if (mins <= 17) return 'だいたい 1/4';
      if (mins <= 24) return 'だいたい 1/3';
      if (mins <= 36) return '半分くらい';
      if (mins <= 48) return 'まだたっぷりある';
      return 'ほぼ満タン';
    }

    function setViewMode(nextMode, announce = false) {
      viewMode = nextMode === 'digital' ? 'digital' : 'volume';
      if (stage) {
        stage.classList.toggle('is-compare-digital', viewMode === 'digital');
      }
      modeBtns.forEach((btn) => {
        const active = btn.getAttribute('data-tokei-mode') === viewMode;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
      renderClock(minutes);

      if (announce) {
        sfx.click();
        if (viewMode === 'digital') {
          if (statusEl) statusEl.textContent = '比較中：数字と針だけ — 読めても「あとどれくらいか」の量感が湧きにくい';
          markDecoded(
            'tokei',
            'apps',
            '数字と針だけにして比較中。親が「あと何分で食べるの？」と聞いても、数字だけでは子どもに残り時間の量感が伝わらない。'
          );
        } else {
          if (statusEl) statusEl.textContent = `量感表示 — 赤い面積の広さで「${describeVolume(minutes)}」が直感で分かる`;
          markDecoded(
            'tokei',
            'apps',
            '「子供にご飯を食べさせるための時計」の量感表示へ切替。見えない残り時間を色の“かたまり”に置き換えると、子どもが一目で把握できる。'
          );
        }
      }
    }

    function renderClock(mins) {
      const clamped = Math.max(0, Math.min(60, mins));
      minutes = clamped;
      const displayMin = Math.ceil(clamped);
      const digitalStr = formatDigital(clamped);

      if (digitalValEl) digitalValEl.textContent = digitalStr;
      if (feelFillEl) feelFillEl.style.width = `${((clamped / 60) * 100).toFixed(1)}%`;

      if (viewMode === 'digital') {
        if (minText) minText.textContent = digitalStr;
        if (subText) subText.textContent = '数字のみ';
        if (feelValEl) feelValEl.textContent = '量感が見えない状態';
        if (feelHintEl) feelHintEl.textContent = '「量感で見える化」に戻して比較';
      } else {
        if (minText) minText.textContent = `${displayMin}分`;
        if (subText) subText.textContent = clamped <= 0.05 ? 'おわり' : '量感表示';
        if (feelValEl) feelValEl.textContent = describeVolume(clamped);
        if (feelHintEl) {
          feelHintEl.textContent = clamped <= 0.05
            ? '色が消えて「おわり」が直感で分かる'
            : '色の広さで一目で直感把握';
        }
      }
      svg.setAttribute('aria-valuenow', String(displayMin));

      if (clamped <= 0.05) {
        wedge.setAttribute('d', '');
        handle.setAttribute('cx', String(CX));
        handle.setAttribute('cy', String(CY - R));
        if (hand) {
          hand.setAttribute('x2', String(CX));
          hand.setAttribute('y2', String(CY - HAND_R));
        }
      } else if (clamped >= 59.95) {
        wedge.setAttribute(
          'd',
          `M ${CX} ${CY - R} A ${R} ${R} 0 1 1 ${CX - 0.1} ${CY - R} Z`
        );
        handle.setAttribute('cx', String(CX));
        handle.setAttribute('cy', String(CY - R));
        if (hand) {
          hand.setAttribute('x2', String(CX));
          hand.setAttribute('y2', String(CY - HAND_R));
        }
      } else {
        const angleDeg = (clamped / 60) * 360;
        const rad = (angleDeg - 90) * (Math.PI / 180);
        const endX = CX + Math.cos(rad) * R;
        const endY = CY + Math.sin(rad) * R;
        const largeArc = angleDeg > 180 ? 1 : 0;
        const d = `M ${CX} ${CY} L ${CX} ${CY - R} A ${R} ${R} 0 ${largeArc} 1 ${endX.toFixed(2)} ${endY.toFixed(2)} Z`;
        wedge.setAttribute('d', d);
        handle.setAttribute('cx', endX.toFixed(2));
        handle.setAttribute('cy', endY.toFixed(2));
        if (hand) {
          hand.setAttribute('x2', (CX + Math.cos(rad) * HAND_R).toFixed(2));
          hand.setAttribute('y2', (CY + Math.sin(rad) * HAND_R).toFixed(2));
        }
      }

      presetBtns.forEach((b) => {
        b.classList.toggle('is-active', Number(b.getAttribute('data-min')) === displayMin);
      });
    }

    function stopDemo() {
      isPlaying = false;
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
      if (playBtn) {
        playBtn.setAttribute('aria-pressed', 'false');
        playBtn.textContent = '▶ 早送りで「残りの量感」が減る様子を見る';
      }
    }

    function updateFromPointer(clientX, clientY) {
      const rect = svg.getBoundingClientRect();
      const x = clientX - (rect.left + rect.width / 2);
      const y = clientY - (rect.top + rect.height / 2);
      let deg = (Math.atan2(y, x) * 180) / Math.PI + 90;
      if (deg < 0) deg += 360;
      const newMin = Math.max(1, Math.min(60, Math.round((deg / 360) * 60) || 60));
      if (newMin !== Math.round(minutes)) {
        sfx.tick();
      }
      renderClock(newMin);
      if (statusEl) {
        statusEl.textContent = viewMode === 'digital'
          ? `比較中（${String(newMin).padStart(2, '0')}:00）— 針と数字だけでは残りの量感が伝わりにくい`
          : `残り ${newMin}分（${describeVolume(newMin)}）— 赤い面積の広さで直感的に分かる`;
      }
      markDecoded(
        'tokei',
        'apps',
        'なるほど！時計の数字が読めても「あとどれくらいか」の量感は掴めない。面積で見える化すれば子どもにも直感で伝わるな。'
      );
    }

    modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.getAttribute('data-tokei-mode') || 'volume';
        if (nextMode === viewMode) return;
        setViewMode(nextMode, true);
      });
    });

    let dragging = false;
    svg.addEventListener('pointerdown', (e) => {
      stopDemo();
      dragging = true;
      if (svg.setPointerCapture) svg.setPointerCapture(e.pointerId);
      updateFromPointer(e.clientX, e.clientY);
    });

    svg.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      updateFromPointer(e.clientX, e.clientY);
    });

    const endDrag = () => { dragging = false; };
    svg.addEventListener('pointerup', endDrag);
    svg.addEventListener('pointercancel', endDrag);

    svg.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        stopDemo();
        renderClock(Math.min(60, Math.round(minutes) + 1));
        sfx.tick();
        markDecoded('tokei', 'apps', '文字盤を調整。数字や針ではなく量感で見せると、残り時間が直感で掴めるな。');
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        stopDemo();
        renderClock(Math.max(1, Math.round(minutes) - 1));
        sfx.tick();
        markDecoded('tokei', 'apps', '文字盤を調整。数字や針ではなく量感で見せると、残り時間が直感で掴めるな。');
      }
    });

    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        stopDemo();
        const m = Number(btn.getAttribute('data-min')) || 15;
        renderClock(m);
        sfx.click();
        if (statusEl) {
          statusEl.textContent = viewMode === 'digital'
            ? `比較中：${String(m).padStart(2, '0')}:00 — 「量感で見える化」に切り替えて違いを確認しよう`
            : `${m}分にセット — 数字「${String(m).padStart(2, '0')}:00」と赤い面積の量感を比べてみよう`;
        }
        markDecoded(
          'tokei',
          'apps',
          `「子供にご飯を食べさせるための時計」を ${m}分 にセット。「${String(m).padStart(2, '0')}:00」という数字だけでは掴めない残り時間が、赤い面積なら直感で分かる。`
        );
      });
    });

    if (playBtn) {
      playBtn.addEventListener('click', () => {
        if (isPlaying) {
          stopDemo();
          sfx.click();
          return;
        }
        if (viewMode === 'digital') {
          setViewMode('volume', false);
        }
        if (minutes <= 1) renderClock(15);
        isPlaying = true;
        playBtn.setAttribute('aria-pressed', 'true');
        playBtn.textContent = '■ 早送りデモを止める';
        if (statusEl) statusEl.textContent = '早送り再生中… 見えない残り時間が「減っていく量」として見える';
        markDecoded(
          'tokei',
          'apps',
          '「子供にご飯を食べさせるための時計」の早送り検証を開始。数字のカウントダウンではなく、残り時間の量感が減っていくから子どもにも直感で伝わる。'
        );

        timerId = window.setInterval(() => {
          if (minutes <= 0.3) {
            renderClock(0);
            stopDemo();
            sfx.acornReturn();
            if (statusEl) statusEl.textContent = '残り量ゼロ（0分）！色が消えて「おわり」が直感で分かる ✓';
            return;
          }
          renderClock(minutes - 0.35);
          if (Math.floor(minutes * 3) % 3 === 0) sfx.tick();
        }, 120);
      });
    }

    renderClock(20);
  })();

  /* ------------------------------------------------------------------------
     SPECIMEN 04: よるこえ NOCTURNAL ACOUSTIC WAVE CANVAS
  ------------------------------------------------------------------------ */
  (function initYorukoeDemo() {
    const canvas = document.getElementById('yorukoeCanvas');
    const pulseBtn = document.getElementById('yorukoePulseBtn');
    const statusEl = document.getElementById('yorukoeStatus');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let t = 0;
    const ripples = [];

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

    function spawnRipple(x, y, fromUser) {
      ripples.push({ x, y, r: 6, maxR: Math.max(w, h) * 0.55, alpha: 0.9 });
      if (ripples.length > 10) ripples.shift();

      if (fromUser) {
        sfx.nightChime();
        if (statusEl) statusEl.textContent = '静かな波紋が広がっています…';
        markDecoded(
          'yorukoe',
          'apps',
          '昼間の公園や時間のやりとりから一転して、この静けさ……。耳元に寄り添う「よるこえ」、振れ幅が深いな。'
        );
        if (prefersReducedMotion) draw();
      }
    }

    canvas.addEventListener('pointerdown', (e) => {
      const rect = canvas.getBoundingClientRect();
      spawnRipple(e.clientX - rect.left, e.clientY - rect.top, true);
    });

    if (pulseBtn) {
      pulseBtn.addEventListener('click', () => {
        spawnRipple(w * (0.35 + Math.random() * 0.3), h * (0.35 + Math.random() * 0.3), true);
      });
    }

    function draw() {
      ctx.clearRect(0, 0, w, h);

      // Gentle breathing ambient aura
      const breath = 0.5 + 0.5 * Math.sin(t * 0.025);
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 8, w * 0.5, h * 0.5, Math.max(w, h) * 0.55);
      grad.addColorStop(0, `rgba(94, 234, 212, ${(0.08 + breath * 0.08).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(7, 11, 24, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // 3 silky acoustic waves
      const energy = ripples.reduce((acc, rp) => acc + rp.alpha, 0);
      const waveConfigs = [
        { amp: 14 + energy * 10, freq: 0.014, speed: 0.026, color: 'rgba(94, 234, 212, 0.78)', lw: 2 },
        { amp: 10 + energy * 7, freq: 0.022, speed: -0.019, color: 'rgba(216, 255, 0, 0.32)', lw: 1.4 },
        { amp: 18 + energy * 6, freq: 0.009, speed: 0.014, color: 'rgba(242, 244, 248, 0.25)', lw: 1.2 },
      ];

      waveConfigs.forEach((wc, idx) => {
        ctx.beginPath();
        ctx.strokeStyle = wc.color;
        ctx.lineWidth = wc.lw;
        for (let x = 0; x <= w; x += 6) {
          const env = Math.sin((x / Math.max(1, w)) * Math.PI);
          const y =
            h * 0.5 +
            Math.sin(x * wc.freq + t * wc.speed + idx * 1.4) * wc.amp * env;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      });

      // Expanding ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        ctx.beginPath();
        ctx.strokeStyle = `rgba(94, 234, 212, ${rp.alpha.toFixed(3)})`;
        ctx.lineWidth = 1.8;
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();

        rp.r += 2.2;
        rp.alpha *= 0.968;
        if (rp.alpha < 0.02 || rp.r > rp.maxR) {
          ripples.splice(i, 1);
        }
      }

      if (!prefersReducedMotion) {
        t += 1;
        requestAnimationFrame(draw);
      }
    }

    draw();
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
        el.style.setProperty('--rx', `${(-py * 10).toFixed(2)}deg`);
        el.style.setProperty('--ry', `${(px * 14).toFixed(2)}deg`);
      });
      el.addEventListener('pointerleave', () => {
        el.style.setProperty('--rx', '0deg');
        el.style.setProperty('--ry', '-4deg');
      });
    });
  }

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

  // YouTube gear speed control
  const gearStage = document.getElementById('gearStage');
  const speedPills = document.querySelectorAll('.speed-pill');
  speedPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      const spd = pill.getAttribute('data-speed') || 'normal';
      speedPills.forEach((p) => p.classList.toggle('is-active', p === pill));
      if (gearStage) gearStage.setAttribute('data-speed', spd);
      sfx.click();
      markDecoded('lab', 'lab', `仕組み研究所ビジュアライザを [${spd.toUpperCase()}] に切替。短い動画で仕組みを解く拠点だ。`);
    });
  });

  // Zenn 4-step installment selector (strictly factual)
  const zennSlots = document.querySelectorAll('.zenn-slot');
  const zennReadout = document.getElementById('zennReadout');
  zennSlots.forEach((slot) => {
    slot.addEventListener('click', () => {
      const num = slot.getAttribute('data-slot');
      zennSlots.forEach((s) => s.classList.toggle('is-selected', s === slot));
      if (zennReadout) {
        zennReadout.textContent = `LOG // 技術・AI実践記事：第${num}弾スロット選択中（現在、第4弾まで公開中 — 下のボタンからZennで閲覧）`;
      }
      sfx.tick();
      markDecoded('lab', 'lab', `Zenn 技術・AI実践ログ（第${num}弾 / 全4弾公開中）を確認。`);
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
      title: '「動く仕組み」に惹かれたあなたへの最初の扉',
      reason: 'ACT 02のアプリ体験に多く触れてくれました。生活の摩擦をほどく実物のiOSアプリと、その裏にある思考をまとめた一冊から入るのが最も面白いはずです。',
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
              '「全6箇所の仕組みをすべて自分の手で触って検証するとは……相当な観察眼だ。もしあなたが同じように“世の中の摩擦を仕組みでほどくこと”にワクワクする人間なら、もう仲間みたいなものだ。noteでもZennでもYouTubeでも、そして魔王軍のスパイの物語の中でも、また会おう。」';
          }
        } else {
          if (bonusUnlockedTag) bonusUnlockedTag.textContent = `UNLOCKED APPENDIX // ヴィノの裏メモ（解読 ${count}/6）`;
          if (bonusUnlockedText) {
            bonusUnlockedText.textContent =
              `「${count}つの仕組みを自分の手で動かしてくれたな。触ってみるとわかるはずだ——大げさな魔法じゃなく、小さな観察と設計の積み重ねが人の行動を変える。残り${TOTAL_SPECIMENS - count}箇所も解読すると、この裏メモがさらに書き換わるぞ。」`;
          }
        }
      } else {
        bonusBox.classList.remove('is-unlocked');
        bonusLocked.hidden = false;
        bonusUnlocked.hidden = true;
        const remain = 3 - count;
        if (bonusLockedText) {
          bonusLockedText.textContent = `現在 ${count}/6 解読済み。上の展示デモをあと ${remain} 個触ると、ここにヴィノの裏メモが解放されます（上のチップから未解読の場所へジャンプできます）。`;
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
