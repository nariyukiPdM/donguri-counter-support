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
      { src: "https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/a5/73/a4/a573a45a-2e3a-a57a-9f96-4981662f4341/panel1.png/392x696bb.jpg", alt: "どんぐりカウンター App Store スクリーンショット 1" },
      { src: "https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/b6/d6/e8/b6d6e89e-9fe8-a171-1518-bf37de4322c4/panel2.png/392x696bb.jpg", alt: "どんぐりカウンター App Store スクリーンショット 2" },
      { src: "https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/1f/12/84/1f1284bc-98e1-de5b-8f74-c92e28bb4aa9/panel3.png/392x696bb.jpg", alt: "どんぐりカウンター App Store スクリーンショット 3" },
      { src: "https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/f4/89/23/f489238f-6a71-3cb2-7333-fd36ce89432c/panel4.png/392x696bb.jpg", alt: "どんぐりカウンター App Store スクリーンショット 4" },
    ],
  },
  tokei: {
    title: "子供にご飯を食べさせるための時計",
    items: [
      { src: "https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/23/26/e0/2326e0e2-ea5b-b953-7d4a-b79aaacba600/panel-01.png/576x768bb.jpg", alt: "子供にご飯を食べさせるための時計 App Store スクリーンショット 1" },
      { src: "https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/3c/14/7b/3c147b44-9696-f11e-77bc-4b81bf59ce04/panel-02.png/576x768bb.jpg", alt: "子供にご飯を食べさせるための時計 App Store スクリーンショット 2" },
      { src: "https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/ac/20/cd/ac20cdcd-5b39-deb5-e983-70a485dd7dcc/panel-03.png/576x768bb.jpg", alt: "子供にご飯を食べさせるための時計 App Store スクリーンショット 3" },
      { src: "https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/b8/9c/0c/b89c0cf4-3160-532b-a934-999ee704fef7/panel-04.png/576x768bb.jpg", alt: "子供にご飯を食べさせるための時計 App Store スクリーンショット 4" },
    ],
  },
  yorukoe: {
    title: "よるこえ",
    items: [
      { src: "https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/e3/d5/52/e3d5523b-4238-ac21-6c4e-fd24a8f5f62a/panel-01.png/392x696bb.jpg", alt: "よるこえ App Store スクリーンショット 1" },
      { src: "https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/66/ed/1e/66ed1ef4-47dd-1bc7-e2a8-24ae215d1e53/panel-02.png/392x696bb.jpg", alt: "よるこえ App Store スクリーンショット 2" },
      { src: "https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/01/02/a7/0102a712-9f98-f7c8-a8b5-832b7fc7fb20/panel-03.png/392x696bb.jpg", alt: "よるこえ App Store スクリーンショット 3" },
      { src: "https://is1-ssl.mzstatic.com/image/thumb/PurpleSource211/v4/e2/87/47/e28747e8-5fd8-ef88-b475-602dd1347356/panel-04.png/392x696bb.jpg", alt: "よるこえ App Store スクリーンショット 4" },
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
