/**
 * ナリユキPdM ポートフォリオ（真面目版）
 * 役割：
 * 1. 更新頻度の高い公開数値（YouTube本数 / note記事数 / X統計）を定数管理
 * 2. 第1作書籍の表紙2種切替（Amazon登録表紙 / イラスト版表紙）
 * 3. アプリ実スクリーンショットの拡大閲覧（ネイティブ <dialog>）
 * 4. モバイルナビ開閉と現在地ハイライト（動きは最小限）
 */

"use strict";

/* 公開統計の単一データソース（数値更新時はここを差し替え） */
const LAB_STATS = Object.freeze({
  published: 5,
  produced: 37,
  asOf: "2026.12.02",
});

const SITE_STATS = Object.freeze({
  asOf: "2026.12.02",
  noteArticles: 80,
  xFollowing: 34,
  xFollowers: 9,
  xPosts: 116,
});

/* アプリ登録スクリーンショット定義（拡大ライトボックス用） */
const SCREENSHOT_GROUPS = Object.freeze({
  donguri: {
    title: "どんぐりカウンター",
    items: [
      { src: "assets/shots/donguri-1.jpg", alt: "どんぐりカウンター App Store スクリーンショット 1" },
      { src: "assets/shots/donguri-2.jpg", alt: "どんぐりカウンター App Store スクリーンショット 2" },
      { src: "assets/shots/donguri-3.jpg", alt: "どんぐりカウンター App Store スクリーンショット 3" },
      { src: "assets/shots/donguri-4.jpg", alt: "どんぐりカウンター App Store スクリーンショット 4" },
    ],
  },
  tokei: {
    title: "子供にご飯を食べさせるための時計",
    items: [
      { src: "assets/shots/tokei-1.jpg", alt: "子供にご飯を食べさせるための時計 App Store スクリーンショット 1" },
      { src: "assets/shots/tokei-2.jpg", alt: "子供にご飯を食べさせるための時計 App Store スクリーンショット 2" },
      { src: "assets/shots/tokei-3.jpg", alt: "子供にご飯を食べさせるための時計 App Store スクリーンショット 3" },
      { src: "assets/shots/tokei-4.jpg", alt: "子供にご飯を食べさせるための時計 App Store スクリーンショット 4" },
    ],
  },
  yorukoe: {
    title: "よるこえ",
    items: [
      { src: "assets/shots/yorukoe-1.jpg", alt: "よるこえ App Store スクリーンショット 1" },
      { src: "assets/shots/yorukoe-2.jpg", alt: "よるこえ App Store スクリーンショット 2" },
      { src: "assets/shots/yorukoe-3.jpg", alt: "よるこえ App Store スクリーンショット 3" },
      { src: "assets/shots/yorukoe-4.jpg", alt: "よるこえ App Store スクリーンショット 4" },
    ],
  },
});

function syncStats() {
  const map = {
    asOf: SITE_STATS.asOf,
    noteArticles: SITE_STATS.noteArticles,
    xFollowing: SITE_STATS.xFollowing,
    xFollowers: SITE_STATS.xFollowers,
    xPosts: SITE_STATS.xPosts,
    labPublished: LAB_STATS.published,
    labProduced: LAB_STATS.produced,
    labAsOf: LAB_STATS.asOf,
  };

  document.querySelectorAll("[data-stat]").forEach((el) => {
    const key = el.getAttribute("data-stat");
    if (key && Object.prototype.hasOwnProperty.call(map, key)) {
      el.textContent = String(map[key]);
    }
  });
}

function initMobileNav() {
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("primary-nav");
  if (!toggle || !nav) return;

  const label = toggle.querySelector(".nav-toggle-label");

  const setOpen = (open) => {
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "メニューを閉じる" : "メニューを開く");
    if (label) label.textContent = open ? "閉じる" : "メニュー";
  };

  toggle.addEventListener("click", () => {
    const isOpen = toggle.getAttribute("aria-expanded") === "true";
    setOpen(!isOpen);
  });

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
      setOpen(false);
      toggle.focus();
    }
  });
}

function initBookCoverSwitcher() {
  const img = document.getElementById("book1-cover-img");
  const buttons = document.querySelectorAll(".cover-switch-btn");
  if (!img || buttons.length === 0) return;

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextSrc = btn.getAttribute("data-cover-src");
      const nextAlt = btn.getAttribute("data-cover-alt");
      if (!nextSrc) return;

      img.src = nextSrc;
      if (nextAlt) img.alt = nextAlt;

      buttons.forEach((other) => {
        const active = other === btn;
        other.classList.toggle("is-active", active);
        other.setAttribute("aria-pressed", String(active));
      });
    });
  });
}

function initScreenshotLightbox() {
  const dialog = document.getElementById("shot-lightbox");
  const img = document.getElementById("lightbox-img");
  const caption = document.getElementById("lightbox-caption");
  const counter = document.getElementById("lightbox-counter");
  const prevBtn = document.getElementById("lightbox-prev");
  const nextBtn = document.getElementById("lightbox-next");
  const closeBtn = document.getElementById("lightbox-close");

  if (!dialog || !img || !caption || !counter || !prevBtn || !nextBtn || !closeBtn) return;

  let activeGroupKey = null;
  let activeIndex = 0;

  const render = () => {
    const group = activeGroupKey ? SCREENSHOT_GROUPS[activeGroupKey] : null;
    if (!group) return;
    const item = group.items[activeIndex];
    if (!item) return;

    img.src = item.src;
    img.alt = item.alt;
    caption.textContent = group.title;
    counter.textContent = `${activeIndex + 1} / ${group.items.length}`;
  };

  const step = (delta) => {
    const group = activeGroupKey ? SCREENSHOT_GROUPS[activeGroupKey] : null;
    if (!group) return;
    const total = group.items.length;
    activeIndex = (activeIndex + delta + total) % total;
    render();
  };

  document.querySelectorAll("[data-lightbox-group]").forEach((trigger) => {
    trigger.addEventListener("click", () => {
      const groupKey = trigger.getAttribute("data-lightbox-group");
      const index = Number(trigger.getAttribute("data-lightbox-index") || "0");
      if (!groupKey || !SCREENSHOT_GROUPS[groupKey]) return;

      activeGroupKey = groupKey;
      activeIndex = Number.isNaN(index) ? 0 : index;
      render();
      if (typeof dialog.showModal === "function") {
        dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
    });
  });

  prevBtn.addEventListener("click", () => step(-1));
  nextBtn.addEventListener("click", () => step(1));
  closeBtn.addEventListener("click", () => dialog.close());

  /* Backdrop click fallback for browsers without native closedby="any" */
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) {
      dialog.close();
    }
  });

  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
    }
  });
}

function initActiveSectionTracking() {
  if (typeof IntersectionObserver !== "function") return;

  const navLinks = Array.from(document.querySelectorAll('.nav-list a[href^="#"]'));
  const targets = navLinks
    .map((link) => {
      const id = link.getAttribute("href").slice(1);
      const section = document.getElementById(id);
      return section ? { link, section } : null;
    })
    .filter(Boolean);

  if (targets.length === 0) return;

  const setCurrent = (id) => {
    targets.forEach(({ link, section }) => {
      const isMatch = section.id === id;
      link.classList.toggle("is-current", isMatch);
      if (isMatch) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  };

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible.length > 0) {
        setCurrent(visible[0].target.id);
      }
    },
    { rootMargin: "-20% 0px -65% 0px", threshold: 0 }
  );

  targets.forEach(({ section }) => observer.observe(section));
}

document.addEventListener("DOMContentLoaded", () => {
  syncStats();
  initMobileNav();
  initBookCoverSwitcher();
  initScreenshotLightbox();
  initActiveSectionTracking();
});
