/**
 * ナリユキPdM — Portfolio / Creative Edition
 * Zero-dependency scroll choreography & interactive modules
 */
(() => {
  'use strict';

  /* ========================================================================
     1. Updatable Canonical Stats (single source of truth)
     ======================================================================== */
  const LAB_STATS = {
    published: 5,
    produced: 37,
    asOf: '2026.12.02時点',
  };

  const NOTE_STATS = {
    count: 80,
    asOf: '2026.12.02時点',
  };

  const X_STATS = {
    following: 34,
    followers: 9,
    posts: 116,
  };

  function hydrateStats() {
    const labPub = document.getElementById('labPublished');
    const labProd = document.getElementById('labProduced');
    const labAsOf = document.getElementById('labAsOf');
    if (labPub) labPub.textContent = String(LAB_STATS.published);
    if (labProd) labProd.textContent = String(LAB_STATS.produced);
    if (labAsOf) labAsOf.textContent = LAB_STATS.asOf;

    document.querySelectorAll('[data-stat="noteCount"]').forEach((el) => {
      el.textContent = String(NOTE_STATS.count);
    });
    document.querySelectorAll('[data-stat="noteAsOf"]').forEach((el) => {
      el.textContent = NOTE_STATS.asOf;
    });
    document.querySelectorAll('[data-stat="xFollowing"]').forEach((el) => {
      el.textContent = String(X_STATS.following);
    });
    document.querySelectorAll('[data-stat="xFollowers"]').forEach((el) => {
      el.textContent = String(X_STATS.followers);
    });
    document.querySelectorAll('[data-stat="xPosts"]').forEach((el) => {
      el.textContent = String(X_STATS.posts);
    });
  }

  /* ========================================================================
     2. Motion & Viewport Helpers
     ======================================================================== */
  const reducedMotionMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const desktopMQ = window.matchMedia('(min-width: 961px)');

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  function isMotionEnabled() {
    return !reducedMotionMQ.matches;
  }

  function isDesktopStage() {
    return desktopMQ.matches && isMotionEnabled();
  }

  function syncMotionClass() {
    document.documentElement.classList.toggle('js-motion', isMotionEnabled());
  }

  /* ========================================================================
     3. Interactive Modules (always active, desktop + mobile + reduced-motion)
     ======================================================================== */

  // 3A. App Screenshot Thumbnail Switcher
  function initAppGalleries() {
    document.querySelectorAll('[data-gallery]').forEach((gallery) => {
      const appId = gallery.dataset.gallery;
      const mainImg = gallery.querySelector('.gallery-main-img');
      const thumbs = gallery.querySelectorAll('.gallery-thumb');
      const counter = document.querySelector(`[data-shot-counter="${appId}"]`);
      if (!mainImg || !thumbs.length) return;

      thumbs.forEach((thumb) => {
        thumb.addEventListener('click', () => {
          const src = thumb.dataset.shotSrc;
          const alt = thumb.dataset.shotAlt || '';
          const idx = Number(thumb.dataset.shotIdx || 0);

          if (src) {
            mainImg.src = src;
            mainImg.alt = alt;
          }

          thumbs.forEach((t) => {
            const active = t === thumb;
            t.classList.toggle('is-active', active);
            t.setAttribute('aria-pressed', active ? 'true' : 'false');
          });

          if (counter) {
            counter.textContent = `SHOT 0${idx + 1} / 0${thumbs.length}`;
          }
        });
      });
    });
  }

  // 3B. Book 1 Interactive Cover-Peek Toggle
  function initBookCoverToggle() {
    const deck = document.getElementById('book1Deck');
    const hintText = document.getElementById('book1HintText');
    if (!deck) return;

    deck.addEventListener('click', () => {
      const isAmazon = deck.classList.toggle('is-amazon');
      deck.setAttribute('aria-pressed', isAmazon ? 'true' : 'false');
      deck.setAttribute(
        'aria-label',
        isAmazon
          ? '表紙を切り替える（現在：Amazon登録表紙、タップでオリジナル表紙へ戻る）'
          : '表紙を切り替える（現在：オリジナル表紙、タップでAmazon登録表紙へ）'
      );
      if (hintText) {
        hintText.textContent = isAmazon
          ? 'Amazon登録表紙（帯付き）を表示中 — タップで戻る'
          : '表紙をタップでAmazon登録表紙（帯付き）へ切替';
      }
    });
  }

  // 3C. Native <dialog> Lightbox for App Shots & Zenn Diagrams
  function initLightbox() {
    const dialog = document.getElementById('imageLightbox');
    const img = document.getElementById('lightboxImg');
    const caption = document.getElementById('lightboxCaption');
    const closeBtn = document.getElementById('lightboxClose');
    if (!dialog || !img || typeof dialog.showModal !== 'function') return;

    function openLightbox(src, alt) {
      if (!src) return;
      img.src = src;
      img.alt = alt || '';
      if (caption) caption.textContent = alt || '';
      dialog.showModal();
    }

    document.querySelectorAll('[data-lightbox-trigger]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const innerImg = btn.querySelector('img');
        if (innerImg) openLightbox(innerImg.getAttribute('src'), innerImg.alt);
      });
    });

    document.querySelectorAll('[data-lightbox-src]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openLightbox(btn.dataset.lightboxSrc, btn.dataset.lightboxAlt || '');
      });
    });

    if (closeBtn) {
      closeBtn.addEventListener('click', () => dialog.close());
    }

    // Light dismiss on backdrop click
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close();
    });
  }

  // 3D. Sound Deck — 4 AI Composition Studies (zero autoplay, strictly 1 track at a time)
  function initSoundDeck() {
    const deck = document.getElementById('soundDeck');
    if (!deck) return;

    const trackEls = Array.from(deck.querySelectorAll('.sound-track'));
    const tracks = trackEls
      .map((el, idx) => ({
        idx,
        el,
        title: el.dataset.trackTitle || `Track 0${idx + 1}`,
        btn: el.querySelector('.sound-track__btn'),
        durEl: el.querySelector('.sound-track__dur'),
        fillEl: el.querySelector('.sound-track__progress-fill'),
        audio: el.querySelector('.sound-track__audio'),
      }))
      .filter((t) => t.audio && t.btn);

    if (!tracks.length) return;

    document.documentElement.classList.add('js-audio');

    const stateText = document.getElementById('soundStateText');
    const activeIdxEl = document.getElementById('soundActiveIdx');
    const activeTitleEl = document.getElementById('soundActiveTitle');
    const seekEl = document.getElementById('soundSeek');
    const curTimeEl = document.getElementById('soundCurrentTime');
    const durTimeEl = document.getElementById('soundDuration');
    const mainPlayBtn = document.getElementById('soundMainPlayBtn');
    const mainPlayLabel = document.getElementById('soundMainPlayLabel');
    const prevBtn = document.getElementById('soundPrevBtn');
    const nextBtn = document.getElementById('soundNextBtn');

    let selectedIdx = 0;
    let isScrubbing = false;

    function formatTime(sec) {
      if (!Number.isFinite(sec) || sec < 0) return '00:00';
      const total = Math.floor(sec);
      const m = Math.floor(total / 60);
      const s = total % 60;
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    function getTrackDuration(track) {
      return Number.isFinite(track.audio.duration) && track.audio.duration > 0
        ? track.audio.duration
        : 60;
    }

    function stopOtherTracks(exceptIdx) {
      tracks.forEach((t) => {
        if (t.idx === exceptIdx) return;
        if (!t.audio.paused) {
          t.audio.pause();
        }
        if (t.audio.currentTime !== 0) {
          t.audio.currentTime = 0;
        }
        if (t.fillEl) {
          t.fillEl.style.transform = 'scaleX(0)';
        }
      });
    }

    function syncUI() {
      const active = tracks[selectedIdx];
      const playing = !active.audio.paused && !active.audio.ended;
      const dur = getTrackDuration(active);
      const cur = active.audio.currentTime || 0;
      const ratio = clamp01(dur > 0 ? cur / dur : 0);

      deck.classList.toggle('is-playing', playing);

      if (stateText) {
        stateText.textContent = playing ? 'PLAYING' : cur > 0 ? 'PAUSED' : 'STANDBY';
      }
      if (activeIdxEl) {
        activeIdxEl.textContent = `TRACK 0${selectedIdx + 1} / 0${tracks.length}`;
      }
      if (activeTitleEl) {
        activeTitleEl.textContent = active.title;
      }
      if (curTimeEl) {
        curTimeEl.textContent = formatTime(cur);
      }
      if (durTimeEl) {
        durTimeEl.textContent = formatTime(dur);
      }
      if (seekEl && !isScrubbing) {
        const pct = (ratio * 100).toFixed(2);
        seekEl.value = String(Math.round(ratio * 1000));
        seekEl.style.setProperty('--seek-pct', `${pct}%`);
      }
      if (mainPlayBtn) {
        mainPlayBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
        mainPlayBtn.setAttribute(
          'aria-label',
          playing ? `${active.title} を一時停止` : `${active.title} を再生`
        );
      }
      if (mainPlayLabel) {
        mainPlayLabel.textContent = playing ? '一時停止' : '再生';
      }

      tracks.forEach((t) => {
        const isSel = t.idx === selectedIdx;
        const isRowPlaying = isSel && playing;
        t.el.classList.toggle('is-selected', isSel);
        t.el.classList.toggle('is-playing', isRowPlaying);
        t.btn.setAttribute('aria-pressed', isRowPlaying ? 'true' : 'false');
        t.btn.setAttribute(
          'aria-label',
          isRowPlaying
            ? `0${t.idx + 1} ${t.title} を一時停止`
            : `0${t.idx + 1} ${t.title} を再生`
        );
        if (t.fillEl) {
          t.fillEl.style.transform = `scaleX(${isSel ? ratio.toFixed(4) : '0'})`;
        }
      });
    }

    function playTrack(idx) {
      const target = tracks[idx];
      if (!target) return;
      selectedIdx = idx;
      stopOtherTracks(idx);
      const playPromise = target.audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          syncUI();
        });
      }
      syncUI();
    }

    function toggleTrack(idx) {
      const target = tracks[idx];
      if (!target) return;
      if (idx === selectedIdx && !target.audio.paused) {
        target.audio.pause();
        syncUI();
      } else {
        playTrack(idx);
      }
    }

    function stepTrack(delta) {
      const wasPlaying = !tracks[selectedIdx].audio.paused;
      const nextIdx = (selectedIdx + delta + tracks.length) % tracks.length;
      stopOtherTracks(nextIdx);
      selectedIdx = nextIdx;
      if (wasPlaying) {
        playTrack(nextIdx);
      } else {
        tracks[nextIdx].audio.currentTime = 0;
        syncUI();
      }
    }

    tracks.forEach((t) => {
      t.btn.addEventListener('click', () => toggleTrack(t.idx));

      // Safety net: guarantee single-track playback even if audio is triggered externally
      t.audio.addEventListener('play', () => {
        selectedIdx = t.idx;
        stopOtherTracks(t.idx);
        syncUI();
      });

      t.audio.addEventListener('pause', () => {
        if (t.idx === selectedIdx) syncUI();
      });

      t.audio.addEventListener('timeupdate', () => {
        if (t.idx === selectedIdx) syncUI();
      });

      t.audio.addEventListener('loadedmetadata', () => {
        if (t.durEl && Number.isFinite(t.audio.duration)) {
          t.durEl.textContent = formatTime(t.audio.duration);
        }
        if (t.idx === selectedIdx) syncUI();
      });

      t.audio.addEventListener('ended', () => {
        t.audio.currentTime = 0;
        if (t.idx === selectedIdx) syncUI();
      });
    });

    if (mainPlayBtn) {
      mainPlayBtn.addEventListener('click', () => toggleTrack(selectedIdx));
    }
    if (prevBtn) {
      prevBtn.addEventListener('click', () => stepTrack(-1));
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => stepTrack(1));
    }

    if (seekEl) {
      seekEl.addEventListener('pointerdown', () => {
        isScrubbing = true;
      });
      seekEl.addEventListener('pointerup', () => {
        isScrubbing = false;
      });
      seekEl.addEventListener('input', () => {
        const active = tracks[selectedIdx];
        const ratio = clamp01(Number(seekEl.value) / 1000);
        const dur = getTrackDuration(active);
        seekEl.style.setProperty('--seek-pct', `${(ratio * 100).toFixed(2)}%`);
        if (curTimeEl) curTimeEl.textContent = formatTime(ratio * dur);
        if (Number.isFinite(active.audio.duration) && active.audio.duration > 0) {
          active.audio.currentTime = ratio * active.audio.duration;
        }
      });
      seekEl.addEventListener('change', () => {
        isScrubbing = false;
        syncUI();
      });
    }

    syncUI();
  }

  // 3E. Shikumi Lab 43-Thumbnail Archive Filter
  function initLabArchiveFilter() {
    const archive = document.getElementById('labArchive');
    if (!archive) return;

    const filterBtns = Array.from(archive.querySelectorAll('[data-lab-filter]'));
    const pubGroup = archive.querySelector('[data-lab-group="published"]');
    const upcGroup = archive.querySelector('[data-lab-group="upcoming"]');
    if (!filterBtns.length) return;

    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.labFilter || 'all';
        filterBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });

        if (pubGroup) {
          pubGroup.classList.toggle('is-hidden', mode === 'upcoming');
        }
        if (upcGroup) {
          upcGroup.classList.toggle('is-hidden', mode === 'published');
        }
        requestTick();
      });
    });
  }

  // 3F. Note Eyecatch 66-Plate Art Wall Curatorial Readout
  function initNoteWall() {
    const grid = document.getElementById('noteWallGrid');
    const idxEl = document.getElementById('noteWallIndex');
    const readoutEl = document.getElementById('noteWallReadout');
    if (!grid || !idxEl || !readoutEl) return;

    const defaultIdx = idxEl.textContent || 'PLATES 01 — 66';
    const defaultReadout = readoutEl.textContent || '';

    function showTileInfo(tile) {
      if (!tile) return;
      const num = tile.dataset.plateNum || '';
      const title = tile.dataset.plateTitle || '';
      if (num) idxEl.textContent = `PLATE ${num} / 66`;
      if (title) readoutEl.textContent = title;
    }

    function resetInfo() {
      idxEl.textContent = defaultIdx;
      readoutEl.textContent = defaultReadout;
    }

    grid.addEventListener('mouseover', (e) => {
      const tile = e.target.closest('.note-wall__tile');
      if (tile) showTileInfo(tile);
    });

    grid.addEventListener('focusin', (e) => {
      const tile = e.target.closest('.note-wall__tile');
      if (tile) showTileInfo(tile);
    });

    grid.addEventListener('mouseleave', resetInfo);
    grid.addEventListener('focusout', (e) => {
      if (!grid.contains(e.relatedTarget)) resetInfo();
    });
  }

  /* ========================================================================
     4. Scroll Choreography Engine (single coalesced rAF loop)
     ======================================================================== */
  const progressBar = document.getElementById('scrollProgressBar');
  const headerSceneNum = document.getElementById('headerSceneNum');
  const headerSceneLabel = document.getElementById('headerSceneLabel');
  const scenes = Array.from(document.querySelectorAll('.scene[data-theme]'));
  const navLinks = Array.from(document.querySelectorAll('.site-nav a[data-nav]'));
  const railLinks = Array.from(document.querySelectorAll('.scene-rail a[data-rail]'));

  // Scene 01 Prologue Parallax
  const prologueSection = document.getElementById('prologue');
  const parallaxRows = Array.from(document.querySelectorAll('[data-parallax]'));

  // Scene 02 Trajectory Sticky Monitor
  const trajectoryLayout = document.getElementById('trajectoryLayout');
  const careerItems = Array.from(document.querySelectorAll('.career-item'));
  const careerStepIndex = document.getElementById('careerStepIndex');
  const careerStepPeriod = document.getElementById('careerStepPeriod');
  const careerBigFigure = document.getElementById('careerBigFigure');
  const careerBigSub = document.getElementById('careerBigSub');
  const careerProgressFill = document.getElementById('careerProgressFill');
  let activeCareerIdx = 0;

  // Scene 03 Products Aperture & Sticky 3-Act Stage
  const productsAperture = document.getElementById('productsAperture');
  const productsStageWrap = document.getElementById('productsStageWrap');
  const productsSticky = document.getElementById('productsSticky');
  const productActs = Array.from(document.querySelectorAll('.product-act'));
  const appTabs = Array.from(document.querySelectorAll('.app-tab'));
  const productsProgressBar = document.getElementById('productsProgressBar');
  let activeAppIdx = 0;

  // Scene 04 Books Parallax
  const bookParallaxEls = Array.from(document.querySelectorAll('[data-book-parallax]'));

  // Scene 05A Screening Room Scale
  const labScreenCol = document.getElementById('labScreenCol');

  // Scene 05B Note Horizontal Gallery
  const noteScrollSpace = document.getElementById('noteScrollSpace');
  const noteViewport = document.getElementById('noteViewport');
  const noteTrack = document.getElementById('noteTrack');
  const noteProgressFill = document.getElementById('noteProgressFill');
  const noteProgressText = document.getElementById('noteProgressText');
  let noteMaxShift = 0;

  function setActiveCareer(idx) {
    if (idx === activeCareerIdx || !careerItems[idx]) return;
    activeCareerIdx = idx;

    careerItems.forEach((item, i) => {
      item.classList.toggle('is-active', i === idx);
    });

    const target = careerItems[idx];
    const period = target.dataset.period || '';
    const figure = target.dataset.figure || '';
    const sub = target.dataset.sub || '';

    if (careerStepIndex) {
      careerStepIndex.textContent = `PHASE 0${idx + 1} / 0${careerItems.length}`;
    }
    if (careerStepPeriod) {
      careerStepPeriod.textContent = period;
    }

    if (careerBigFigure && careerBigSub) {
      careerBigFigure.textContent = figure;
      careerBigSub.textContent = sub;
      if (isMotionEnabled()) {
        careerBigFigure.classList.remove('is-entering');
        void careerBigFigure.offsetWidth;
        careerBigFigure.classList.add('is-entering');
      }
    }
  }

  function setActiveApp(idx) {
    if (idx === activeAppIdx || !productActs[idx]) return;
    activeAppIdx = idx;

    if (productsSticky) {
      productsSticky.dataset.activeApp = String(idx);
    }
    productActs.forEach((act, i) => {
      act.classList.toggle('is-active', i === idx);
    });
    appTabs.forEach((tab, i) => {
      const active = i === idx;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  function initAppTabClicks() {
    appTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const idx = Number(tab.dataset.appTarget || 0);
        if (isDesktopStage() && productsStageWrap) {
          const wrapTop = productsStageWrap.getBoundingClientRect().top + window.scrollY;
          const scrollable = Math.max(1, productsStageWrap.offsetHeight - window.innerHeight);
          // Land cleanly in the middle of each app's vertical band (0.08, 0.50, 0.90)
          const anchors = [0.06, 0.5, 0.92];
          const targetY = wrapTop + scrollable * (anchors[idx] ?? 0);
          window.scrollTo({ top: targetY, behavior: 'smooth' });
        } else if (productActs[idx]) {
          setActiveApp(idx);
          const y = productActs[idx].getBoundingClientRect().top + window.scrollY - 84;
          window.scrollTo({ top: y, behavior: isMotionEnabled() ? 'smooth' : 'auto' });
        }
      });
    });
  }

  function measureNoteGallery() {
    if (!noteScrollSpace || !noteViewport || !noteTrack) return;

    if (!isDesktopStage()) {
      noteMaxShift = 0;
      noteScrollSpace.style.height = '';
      noteTrack.style.transform = '';
      return;
    }

    noteMaxShift = Math.max(0, noteTrack.scrollWidth - noteViewport.clientWidth);
    // Keep vertical travel proportional to horizontal distance for natural 1:1 feel
    const travelPx = Math.round(noteMaxShift * 1.05);
    noteScrollSpace.style.height = `${window.innerHeight + travelPx}px`;
  }

  function updateScenePolarityAndNav(vh) {
    const probeY = vh * 0.36;
    let current = scenes[0];

    for (let i = 0; i < scenes.length; i += 1) {
      const rect = scenes[i].getBoundingClientRect();
      if (rect.top <= probeY && rect.bottom >= probeY) {
        current = scenes[i];
        break;
      }
      if (rect.top <= probeY) {
        current = scenes[i];
      }
    }

    if (!current) return;

    const theme = current.dataset.theme || 'dark';
    if (document.body.dataset.sceneTheme !== theme) {
      document.body.dataset.sceneTheme = theme;
    }

    const num = current.dataset.num || '01';
    const label = current.dataset.label || 'PROLOGUE';
    if (headerSceneNum && headerSceneNum.textContent !== num) {
      headerSceneNum.textContent = num;
    }
    if (headerSceneLabel && headerSceneLabel.textContent !== label) {
      headerSceneLabel.textContent = label;
    }

    const activeSceneKey = current.dataset.scene || 'prologue';
    navLinks.forEach((link) => {
      const match =
        link.dataset.nav === activeSceneKey ||
        (link.dataset.nav === 'dispatches' && activeSceneKey === 'note-stage');
      link.classList.toggle('is-active', match);
    });

    railLinks.forEach((link) => {
      link.classList.toggle('is-active', link.dataset.rail === activeSceneKey);
    });
  }

  function updateScrollChoreography() {
    const vh = window.innerHeight || 800;
    const scrollY = window.scrollY;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
    const globalP = clamp01(scrollY / maxScroll);

    // 1. Global top hairline progress
    if (progressBar) {
      progressBar.style.transform = `scaleX(${globalP.toFixed(4)})`;
    }

    // 2. Active scene theme polarity & chrome indicators
    updateScenePolarityAndNav(vh);

    if (!isMotionEnabled()) return;

    // 3. Scene 01 Prologue Display Parallax (desktop & gentle on mobile)
    if (prologueSection && parallaxRows.length) {
      const pRect = prologueSection.getBoundingClientRect();
      if (pRect.bottom > 0 && pRect.top < vh) {
        const p = clamp01(-pRect.top / Math.max(1, pRect.height));
        const maxShift = desktopMQ.matches ? 72 : 22;
        parallaxRows.forEach((row) => {
          const factor = Number(row.dataset.parallax || 0);
          const dx = p * maxShift * Math.sign(factor) * (Math.abs(factor) * 8);
          row.style.transform = `translate3d(${dx.toFixed(1)}px, 0, 0)`;
        });
      }
    }

    // 4. Scene 02 Trajectory Active Phase & Progress Fill
    if (trajectoryLayout && careerItems.length) {
      const tRect = trajectoryLayout.getBoundingClientRect();
      if (tRect.top < vh && tRect.bottom > 0) {
        const targetY = vh * 0.44;
        let closestIdx = 0;
        let closestDist = Infinity;

        careerItems.forEach((item, idx) => {
          const r = item.getBoundingClientRect();
          const center = r.top + r.height * 0.35;
          const dist = Math.abs(center - targetY);
          if (dist < closestDist) {
            closestDist = dist;
            closestIdx = idx;
          }
        });
        setActiveCareer(closestIdx);

        if (careerProgressFill) {
          const p = clamp01((vh * 0.5 - tRect.top) / Math.max(1, tRect.height - vh * 0.2));
          const minFill = 1 / careerItems.length;
          const fill = minFill + p * (1 - minFill);
          careerProgressFill.style.transform = `scaleX(${fill.toFixed(4)})`;
        }
      }
    }

    // 5. Scene 03 Products Aperture Clip & Sticky 3-Act Switcher (Desktop)
    if (desktopMQ.matches && productsAperture && productsStageWrap) {
      const apRect = productsAperture.getBoundingClientRect();
      // Open clip-path aperture smoothly from 4.5% inset to full-bleed 0% as section enters
      const entryP = clamp01((vh * 0.88 - apRect.top) / (vh * 0.72));
      const insetPct = (1 - entryP) * 4.5;
      const radiusPx = (1 - entryP) * 20;
      productsAperture.style.setProperty('--aperture-inset', `${insetPct.toFixed(2)}%`);
      productsAperture.style.setProperty('--aperture-radius', `${radiusPx.toFixed(1)}px`);

      // Sticky 3-Act progress
      const wrapRect = productsStageWrap.getBoundingClientRect();
      const scrollable = Math.max(1, wrapRect.height - vh);
      const stageP = clamp01(-wrapRect.top / scrollable);

      if (productsProgressBar) {
        const barFill = Math.max(0.08, stageP);
        productsProgressBar.style.transform = `scaleX(${barFill.toFixed(4)})`;
      }

      const nextAppIdx = stageP < 0.34 ? 0 : stageP < 0.68 ? 1 : 2;
      setActiveApp(nextAppIdx);
    }

    // 6. Scene 04 Books Subtle Depth Parallax (Desktop)
    if (desktopMQ.matches && bookParallaxEls.length) {
      bookParallaxEls.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.top < vh && r.bottom > 0) {
          const range = Number(el.dataset.bookParallax || 16);
          const centerNorm = (r.top + r.height * 0.5 - vh * 0.5) / vh; // -0.5 .. +0.5
          const dy = centerNorm * range;
          el.style.transform = `translate3d(0, ${dy.toFixed(1)}px, 0)`;
        }
      });
    }

    // 7. Scene 05A Screening Room Scale-In (Desktop)
    if (desktopMQ.matches && labScreenCol) {
      const lRect = labScreenCol.getBoundingClientRect();
      if (lRect.top < vh && lRect.bottom > 0) {
        const p = clamp01((vh - lRect.top) / (vh * 0.72));
        const scale = 0.94 + p * 0.06;
        labScreenCol.style.transform = `scale(${scale.toFixed(4)})`;
      }
    }

    // 8. Scene 05B Note Sticky Horizontal Track (Desktop)
    if (isDesktopStage() && noteScrollSpace && noteTrack && noteMaxShift > 0) {
      const nRect = noteScrollSpace.getBoundingClientRect();
      const scrollable = Math.max(1, nRect.height - vh);
      const p = clamp01(-nRect.top / scrollable);
      const tx = -p * noteMaxShift;
      noteTrack.style.transform = `translate3d(${tx.toFixed(1)}px, 0, 0)`;

      if (noteProgressFill) {
        const fill = 0.25 + p * 0.75;
        noteProgressFill.style.transform = `scaleX(${fill.toFixed(4)})`;
      }
      if (noteProgressText) {
        const cardNum = Math.min(4, Math.floor(p * 3.99) + 1);
        noteProgressText.textContent = `0${cardNum} — 04`;
      }
    }
  }

  let rafPending = false;
  function requestTick() {
    if (rafPending) return;
    rafPending = true;
    window.requestAnimationFrame(() => {
      rafPending = false;
      updateScrollChoreography();
    });
  }

  /* ========================================================================
     5. Reveal Observer
     ======================================================================== */
  function initReveals() {
    const targets = document.querySelectorAll('[data-reveal]');
    if (!targets.length) return;

    if (!isMotionEnabled() || !('IntersectionObserver' in window)) {
      targets.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.04 }
    );

    targets.forEach((el) => observer.observe(el));
  }

  /* ========================================================================
     6. Boot
     ======================================================================== */
  function init() {
    hydrateStats();
    syncMotionClass();
    initAppGalleries();
    initBookCoverToggle();
    initLightbox();
    initSoundDeck();
    initLabArchiveFilter();
    initNoteWall();
    initAppTabClicks();
    initReveals();

    measureNoteGallery();
    updateScrollChoreography();

    window.addEventListener('scroll', requestTick, { passive: true });
    window.addEventListener('resize', () => {
      measureNoteGallery();
      requestTick();
    }, { passive: true });

    if ('ResizeObserver' in window && noteTrack) {
      const ro = new ResizeObserver(() => {
        measureNoteGallery();
        requestTick();
      });
      ro.observe(noteTrack);
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        measureNoteGallery();
        requestTick();
      });
    }

    const handlePrefChange = () => {
      syncMotionClass();
      measureNoteGallery();
      if (!isMotionEnabled()) {
        document.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('is-visible'));
        parallaxRows.forEach((el) => { el.style.transform = ''; });
        bookParallaxEls.forEach((el) => { el.style.transform = ''; });
        if (labScreenCol) labScreenCol.style.transform = '';
      }
      requestTick();
    };

    if (typeof reducedMotionMQ.addEventListener === 'function') {
      reducedMotionMQ.addEventListener('change', handlePrefChange);
      desktopMQ.addEventListener('change', handlePrefChange);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
