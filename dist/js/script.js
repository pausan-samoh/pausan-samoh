const body = document.body;
const header = document.querySelector("[data-header]");
const menuToggle = document.querySelector(".menu-toggle");
const mobileMenu = document.querySelector(".mobile-menu");
const menuBackdrop = document.querySelector(".menu-backdrop");
const pageContent = document.querySelectorAll("body > :is(.skip-link, main, footer)");
const year = document.querySelector("[data-current-year]");

if (year) year.textContent = new Date().getFullYear();

const playIntro = () => {
  const intro = document.querySelector(".intro");
  const avatar = header?.querySelector(".brand-avatar");
  const animation = intro?.getAnimations().find((item) => item.animationName === "intro-end");
  if (!animation || !avatar) {
    intro?.remove();
    return;
  }

  // Layout offsets give the final position even while the navbar is scaling in.
  const alignAvatar = () => {
    const x = header.offsetLeft + header.clientLeft + avatar.offsetLeft + avatar.offsetWidth / 2;
    const y = header.offsetTop + header.clientTop + avatar.offsetTop + avatar.offsetHeight / 2;
    intro.style.setProperty("--intro-x", (x - intro.clientWidth / 2) + "px");
    intro.style.setProperty("--intro-y", (y - intro.clientHeight / 2) + "px");
  };
  alignAvatar();
  const observer = new ResizeObserver(alignAvatar);
  observer.observe(header);
  window.addEventListener("resize", alignAvatar);

  const finish = () => {
    observer.disconnect();
    window.removeEventListener("resize", alignAvatar);
    intro.remove();
    document.removeEventListener("keydown", finish);
    window.removeEventListener("pointerdown", finish);
  };
  animation.finished.then(finish, finish);
  document.addEventListener("keydown", finish);
  window.addEventListener("pointerdown", finish);
};

playIntro();

const setMenu = (isOpen) => {
  if (!menuToggle || !mobileMenu || isOpen === body.classList.contains("menu-open")) return;
  menuToggle.setAttribute("aria-expanded", String(isOpen));
  menuToggle.setAttribute("aria-label", isOpen ? "ปิดเมนู" : "เปิดเมนู");
  menuToggle.querySelector(".button-sm").textContent = isOpen ? "ปิด" : "เมนู";
  if (!isOpen && mobileMenu.contains(document.activeElement)) menuToggle.focus({ preventScroll: true });
  mobileMenu.setAttribute("aria-hidden", String(!isOpen));
  mobileMenu.classList.toggle("open", isOpen);
  mobileMenu.inert = !isOpen;
  pageContent.forEach((element) => { element.inert = isOpen; });
  if (isOpen) mobileMenu.querySelector(".mobile-menu-content").scrollTop = 0;
  body.classList.toggle("menu-open", isOpen);
};

menuToggle?.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
  setMenu(!isOpen);
});

menuBackdrop?.addEventListener("click", () => setMenu(false));
header?.addEventListener("click", (event) => {
  if (event.target.closest("a")) setMenu(false);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menuToggle?.getAttribute("aria-expanded") === "true") {
    setMenu(false);
    menuToggle.focus();
  }
});

window.matchMedia("(min-width: 961px)").addEventListener("change", (event) => {
  if (event.matches) setMenu(false);
});

const navContact = header?.querySelector("[data-nav-contact]");
const navContactStatus = header?.querySelector("[data-nav-contact-status]");
if (navContact && navigator.clipboard?.writeText) {
  let feedbackTimer;
  navContact.dataset.copyReady = "";
  navContact.addEventListener("click", async (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    event.preventDefault();
    try {
      const email = decodeURIComponent(navContact.pathname);
      await navigator.clipboard.writeText(email);
      navContact.classList.add("is-copied");
      navContactStatus.textContent = "คัดลอกอีเมลแล้ว";
      window.clearTimeout(feedbackTimer);
      feedbackTimer = window.setTimeout(() => {
        navContact.classList.remove("is-copied");
        navContactStatus.textContent = "";
      }, 2100);
    } catch {
      window.location.href = navContact.href;
    }
  });
}

const updateHeader = () => header?.classList.toggle("scrolled", window.scrollY > 24);
updateHeader();
window.addEventListener("scroll", updateHeader, { passive: true });

const portraitHanger = document.querySelector("[data-portrait-hanger]");
if (portraitHanger && header) {
  const badge = portraitHanger.querySelector("[data-portrait-badge]");
  const handle = portraitHanger.querySelector("[data-portrait-handle]");
  const anchor = header.querySelector("[data-portrait-anchor]");
  const desktopBadge = window.matchMedia("(min-width: 961px) and (hover: hover) and (pointer: fine)");
  const reduceBadgeMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const attach = { x: 0, y: 0 };
  const position = { x: 0, y: 0 };
  let strapLength = 1;
  let pivot = { x: 0, y: 0 };
  let drag;
  let swingFrame;
  let layoutFrame;
  let idleFrame;
  let badgeInView = false;

  const paintBadge = (x, y, angle) => {
    const dx = attach.x + x - pivot.x;
    const dy = attach.y + y - pivot.y;
    position.x = x;
    position.y = y;
    portraitHanger.style.setProperty("--badge-x", x + "px");
    portraitHanger.style.setProperty("--badge-y", y + "px");
    portraitHanger.style.setProperty("--badge-angle", angle + "rad");
    portraitHanger.style.setProperty("--cord-left", pivot.x + "px");
    portraitHanger.style.setProperty("--cord-top", pivot.y + "px");
    portraitHanger.style.setProperty("--cord-angle", -Math.atan2(dx, dy) + "rad");
    portraitHanger.style.setProperty("--cord-stretch", Math.hypot(dx, dy) / strapLength);
    const cordVisible = dy > 8 || portraitHanger.matches(".is-dragging, .is-swinging");
    portraitHanger.toggleAttribute("data-cord-visible", cordVisible);
    header.classList.toggle("is-hanging", cordVisible);
  };

  const badgeTilt = (x, y) => clamp(-Math.atan2(x, Math.max(attach.y - pivot.y + y, 32)) * 0.55, -0.58, 0.58);

  const stopIdleSway = () => {
    window.cancelAnimationFrame(idleFrame);
    idleFrame = undefined;
  };

  const startIdleSway = () => {
    if (reduceBadgeMotion.matches || !badgeInView || drag || swingFrame !== undefined || idleFrame !== undefined) return;

    const started = performance.now();
    const sway = (now) => {
      const elapsed = now - started;
      const cycle = 6400;
      const amplitude = 6;
      const easeIn = Math.min(elapsed / 1100, 1);
      const x = amplitude * Math.sin(elapsed * 2 * Math.PI / cycle) * easeIn;
      const y = -(x * x) / (2 * Math.max(attach.y - pivot.y, 32));
      paintBadge(x, y, badgeTilt(x, y));
      idleFrame = window.requestAnimationFrame(sway);
    };
    idleFrame = window.requestAnimationFrame(sway);
  };

  const measureCord = () => {
    layoutFrame = undefined;
    if (!desktopBadge.matches) return;

    const bounds = portraitHanger.getBoundingClientRect();
    const styles = getComputedStyle(portraitHanger);
    const headerBounds = header.getBoundingClientRect();
    attach.x = bounds.width * Number.parseFloat(styles.getPropertyValue("--strap-attach-x")) / 100;
    attach.y = Number.parseFloat(styles.getPropertyValue("--strap-attach-y"));
    strapLength = Number.parseFloat(styles.getPropertyValue("--strap-length"));
    pivot = {
      x: headerBounds.right - Number.parseFloat(getComputedStyle(anchor).right) - bounds.left,
      y: headerBounds.bottom + 6 - bounds.top,
    };
    paintBadge(position.x, position.y, badgeTilt(position.x, position.y));
    badgeInView = bounds.bottom > headerBounds.bottom && bounds.top < window.innerHeight;
    if (badgeInView && !reduceBadgeMotion.matches) {
      startIdleSway();
    } else if (idleFrame !== undefined) {
      stopIdleSway();
      paintBadge(0, 0, 0);
    }
  };

  const queueMeasure = () => {
    if (layoutFrame === undefined && desktopBadge.matches) {
      layoutFrame = window.requestAnimationFrame(measureCord);
    }
  };

  const settleBadge = (velocityX, velocityY) => {
    stopIdleSway();
    window.cancelAnimationFrame(swingFrame);
    const restX = attach.x - pivot.x;
    const restY = attach.y - pivot.y;
    const length = Math.max(Math.hypot(restX, restY), 32);
    const restAngle = Math.atan2(restX, restY);
    const reach = Math.max(Math.hypot(restX + position.x, restY + position.y), 16);
    let angle = Math.atan2(restX + position.x, restY + position.y);
    angle = restAngle + Math.atan2(Math.sin(angle - restAngle), Math.cos(angle - restAngle));
    let extension = reach - length;
    let angularVelocity = clamp((velocityX * Math.cos(angle) - velocityY * Math.sin(angle)) / reach, -5, 5);
    let radialVelocity = velocityX * Math.sin(angle) + velocityY * Math.cos(angle);
    const started = performance.now();
    let previousTime = started;
    portraitHanger.classList.add("is-swinging");

    const swing = (now) => {
      if (!desktopBadge.matches) return;

      // Resolve gravity along the arc, and tension along the elastic cord.
      const delta = Math.min((now - previousTime) / 1000, 0.032);
      previousTime = now;
      const steps = 4;
      const step = delta / steps;
      const damping = reduceBadgeMotion.matches ? 3.8 : 2.6;
      for (let i = 0; i < steps; i += 1) {
        angularVelocity += (-10000 / length * Math.sin(angle - restAngle) - damping * angularVelocity) * step;
        radialVelocity += (-125 * extension - 13 * radialVelocity) * step;
        angle += angularVelocity * step;
        extension += radialVelocity * step;
      }

      const settled = Math.abs(angle - restAngle) < 0.004 && Math.abs(angularVelocity) < 0.025
        && Math.abs(extension) < 0.5 && Math.abs(radialVelocity) < 3;
      if (settled || now - started > 5500) {
        swingFrame = undefined;
        portraitHanger.classList.remove("is-swinging");
        paintBadge(0, 0, 0);
        startIdleSway();
        return;
      }

      const radius = Math.max(length + extension, 10);
      const x = radius * Math.sin(angle) - restX;
      const y = radius * Math.cos(angle) - restY;
      paintBadge(x, y, badgeTilt(x, y));
      swingFrame = window.requestAnimationFrame(swing);
    };
    swingFrame = window.requestAnimationFrame(swing);
  };

  badge.addEventListener("pointerdown", (event) => {
    if (!desktopBadge.matches || drag || event.pointerType !== "mouse" || !event.isPrimary || event.button !== 0) return;

    stopIdleSway();
    window.cancelAnimationFrame(swingFrame);
    swingFrame = undefined;
    portraitHanger.classList.remove("is-swinging");
    drag = {
      id: event.pointerId,
      pointerX: event.clientX - position.x,
      pointerY: event.clientY - position.y,
      velocityX: 0,
      velocityY: 0,
      time: event.timeStamp,
    };
    event.target.setPointerCapture(event.pointerId);
    portraitHanger.classList.add("is-dragging");
  });

  badge.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;

    const x = clamp(event.clientX, 0, document.documentElement.clientWidth) - drag.pointerX;
    const y = clamp(event.clientY, 0, window.innerHeight) - drag.pointerY;
    const elapsed = Math.max((event.timeStamp - drag.time) / 1000, 0.008);
    drag.velocityX = drag.velocityX * 0.45 + clamp((x - position.x) / elapsed, -850, 850) * 0.55;
    drag.velocityY = drag.velocityY * 0.45 + clamp((y - position.y) / elapsed, -600, 600) * 0.55;
    drag.time = event.timeStamp;
    paintBadge(x, y, badgeTilt(x, y));
  });

  const releaseBadge = (event) => {
    if (drag?.id !== event.pointerId) return;

    const moving = event.type === "pointerup" && event.timeStamp - drag.time < 85;
    const { velocityX, velocityY } = drag;
    drag = undefined;
    settleBadge(moving ? velocityX : 0, moving ? velocityY : 0);
    portraitHanger.classList.remove("is-dragging");
  };

  badge.addEventListener("pointerup", releaseBadge);
  badge.addEventListener("pointercancel", releaseBadge);
  badge.addEventListener("lostpointercapture", releaseBadge);

  handle.addEventListener("click", (event) => {
    if (desktopBadge.matches && !event.detail) settleBadge(-250, 0);
  });

  const configureBadge = () => {
    const enabled = desktopBadge.matches;
    portraitHanger.toggleAttribute("data-draggable", enabled);
    handle.hidden = !enabled;
    if (enabled) {
      queueMeasure();
      return;
    }

    window.cancelAnimationFrame(swingFrame);
    swingFrame = undefined;
    stopIdleSway();
    badgeInView = false;
    drag = undefined;
    portraitHanger.classList.remove("is-dragging", "is-swinging");
    paintBadge(0, 0, 0);
    portraitHanger.removeAttribute("data-cord-visible");
    header.classList.remove("is-hanging");
  };

  desktopBadge.addEventListener("change", configureBadge);
  reduceBadgeMotion.addEventListener("change", queueMeasure);
  window.addEventListener("scroll", queueMeasure, { passive: true });
  window.addEventListener("resize", queueMeasure, { passive: true });
  header.addEventListener("animationend", queueMeasure);
  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(queueMeasure);
    observer.observe(portraitHanger);
    observer.observe(header);
  }
  configureBadge();
}

const revealItems = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window) {
  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      });
    },
    { rootMargin: "0px 0px -5%", threshold: 0.08 }
  );
  revealItems.forEach((item) => revealObserver.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add("visible"));
}

const navLinks = document.querySelectorAll(".desktop-nav a, .mobile-menu nav a");
const desktopNav = document.querySelector(".desktop-nav");
const desktopLinks = [...(desktopNav?.querySelectorAll("a") ?? [])];
const navSections = desktopLinks
  .map((link) => document.querySelector(link.getAttribute("href")))
  .filter(Boolean)
  .reverse();

let navDrag;

const syncNavIndicator = (link = desktopNav?.querySelector('[aria-current="location"]')) => {
  if (!link?.offsetWidth || navDrag?.active) return;

  desktopNav.style.setProperty("--nav-indicator-x", `${link.offsetLeft}px`);
  desktopNav.style.setProperty("--nav-indicator-width", `${link.offsetWidth}px`);
  desktopNav.classList.add("has-indicator");
};

if (navSections.length) {
  let activeSection = null;
  let navFrame;

  const updateActiveSection = () => {
    navFrame = undefined;
    const scrollPadding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const current = navSections.find((section) => section.getBoundingClientRect().top <= scrollPadding + 24);
    if (current === activeSection) return;

    activeSection = current;
    navLinks.forEach((link) => {
      const section = current ?? (desktopNav.contains(link) ? navSections[navSections.length - 1] : null);
      if (section && link.hash === `#${section.id}`) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
    syncNavIndicator();
  };

  const queueActiveSection = () => {
    if (navFrame === undefined) navFrame = window.requestAnimationFrame(updateActiveSection);
  };

  queueActiveSection();
  window.addEventListener("scroll", queueActiveSection, { passive: true });
  window.addEventListener("resize", queueActiveSection);
  window.addEventListener("pageshow", queueActiveSection);
}

if (desktopLinks.length) {
  desktopNav.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse" || event.button !== 0 || navDrag) return;
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;

    const current = event.target.closest('a[aria-current="location"]');
    if (!current) return;

    const bounds = desktopNav.getBoundingClientRect();
    const scale = bounds.width / desktopNav.offsetWidth;
    const width = current.offsetWidth;
    const start = (event.clientX - bounds.left) / scale;
    const grip = Math.min(Math.max(start - current.offsetLeft, 0), width);
    navDrag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, grip, width };
  });

  window.addEventListener("pointermove", (event) => {
    if (event.pointerId !== navDrag?.id) return;

    if (!navDrag.active) {
      const distance = Math.hypot(event.clientX - navDrag.startX, event.clientY - navDrag.startY);
      if (distance < 6) return;

      navDrag.active = true;
      desktopNav.setPointerCapture(event.pointerId);
      desktopNav.classList.add("is-dragging");
    }

    const bounds = desktopNav.getBoundingClientRect();
    const navWidth = desktopNav.offsetWidth;
    const pointerX = (event.clientX - bounds.left) * navWidth / bounds.width;
    const x = Math.min(Math.max(pointerX - navDrag.grip, 0), navWidth - navDrag.width);
    navDrag.x = x;
    desktopNav.style.setProperty("--nav-indicator-x", `${x}px`);
  });

  const finishNavDrag = (event) => {
    if (event.pointerId !== navDrag?.id) return;

    let target;
    if (navDrag.active && event.type === "pointerup") {
      const linkUnderPointer = document.elementFromPoint(event.clientX, event.clientY)?.closest("a");
      if (desktopLinks.includes(linkUnderPointer)) {
        target = linkUnderPointer;
      } else {
        const indicatorCenter = navDrag.x + navDrag.width / 2;
        let nearestDistance = Infinity;
        for (const link of desktopLinks) {
          if (!link.offsetWidth) continue;

          const distance = Math.abs(link.offsetLeft + link.offsetWidth / 2 - indicatorCenter);
          if (distance < nearestDistance) {
            target = link;
            nearestDistance = distance;
          }
        }
      }
    }

    navDrag = undefined;
    desktopNav.classList.remove("is-dragging");

    syncNavIndicator(target);
    target?.click();
  };

  window.addEventListener("pointerup", finishNavDrag);
  window.addEventListener("pointercancel", finishNavDrag);
  desktopNav.addEventListener("lostpointercapture", finishNavDrag);
  desktopNav.addEventListener("dragstart", (event) => event.preventDefault());

  if ("ResizeObserver" in window) {
    const navResizeObserver = new ResizeObserver(() => syncNavIndicator());
    desktopLinks.forEach((link) => navResizeObserver.observe(link));
  }
}

const yearOnePhotos = document.querySelector("[data-year-one-photos]");

if (yearOnePhotos) {
  const gallery = yearOnePhotos.querySelector("#year-one-gallery");
  const slides = [...gallery.children];
  const previous = yearOnePhotos.querySelector("[data-photo-prev]");
  const next = yearOnePhotos.querySelector("[data-photo-next]");
  const count = yearOnePhotos.querySelector("[data-photo-count]");
  const progress = yearOnePhotos.querySelector("[data-photo-progress]");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const duration = 5000;
  const loopCover = slides[0].cloneNode(true);
  loopCover.inert = true;
  loopCover.setAttribute("aria-hidden", "true");
  loopCover.classList.add("project-review-loop-cover");
  gallery.append(loopCover);

  let active = -1;
  let visible = !("IntersectionObserver" in window);
  let remaining = duration;
  let deadline;
  let progressFrame;
  let settleTimer;

  const move = (index, behavior = reducedMotion.matches ? "instant" : "smooth") => {
    gallery.scrollTo({ left: index * gallery.clientWidth, behavior });
  };

  const pauseProgress = () => {
    window.cancelAnimationFrame(progressFrame);
    if (deadline === undefined) return;

    remaining = Math.max(0, deadline - performance.now());
    progress.value = 1 - remaining / duration;
    deadline = undefined;
  };

  const tick = (now) => {
    progress.value = 1 - Math.max(0, deadline - now) / duration;
    if (now < deadline) {
      progressFrame = window.requestAnimationFrame(tick);
      return;
    }

    pauseProgress();
    move(active + 1);
  };

  const syncPlayback = () => {
    if (!visible || document.hidden || gallery.querySelector("a:focus") || settleTimer !== undefined) {
      pauseProgress();
      return;
    }
    if (deadline !== undefined) return;

    deadline = performance.now() + remaining;
    progressFrame = window.requestAnimationFrame(tick);
  };

  const updateSlide = () => {
    const index = Math.round(gallery.scrollLeft / (gallery.clientWidth || 1));
    if (index === slides.length) move(0, "instant");
    const currentIndex = index % slides.length;
    if (currentIndex !== active) {
      pauseProgress();
      active = currentIndex;
      remaining = duration;
      progress.value = 0;
      slides.forEach((slide, position) => {
        const current = position === active;
        slide.classList.toggle("is-current", current);
        slide.querySelector("a").tabIndex = current ? 0 : -1;
      });
      count.textContent = `ภาพ ${active + 1} / ${slides.length}`;
      previous.setAttribute("aria-disabled", String(active === 0));
      next.setAttribute("aria-disabled", String(active === slides.length - 1));
    }
    syncPlayback();
  };

  const step = (direction) => {
    const target = active + direction;
    if (target < 0 || target >= slides.length) return;

    pauseProgress();
    move(target);
  };

  gallery.addEventListener("scroll", () => {
    pauseProgress();
    window.clearTimeout(settleTimer);
    settleTimer = window.setTimeout(() => {
      settleTimer = undefined;
      updateSlide();
    }, 100);
  }, { passive: true });
  previous.addEventListener("click", () => step(-1));
  next.addEventListener("click", () => step(1));
  gallery.addEventListener("focusin", syncPlayback);
  gallery.addEventListener("focusout", (event) => {
    if (!gallery.contains(event.relatedTarget)) window.requestAnimationFrame(syncPlayback);
  });
  yearOnePhotos.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;

    event.preventDefault();
    step(event.key === "ArrowLeft" ? -1 : 1);
  });
  document.addEventListener("visibilitychange", syncPlayback);
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.45;
      syncPlayback();
    }, { threshold: 0.45 });
    observer.observe(gallery);
  }
  yearOnePhotos.querySelector("[data-photo-controls]").hidden = false;
  count.hidden = false;
  progress.hidden = false;
  updateSlide();
}

const projectReview = document.querySelector("#project-review");

if (projectReview?.showModal) {
  const gallery = projectReview.querySelector("[data-review-gallery]");
  const progress = projectReview.querySelector("[data-review-progress]");
  const controls = projectReview.querySelector("[data-review-controls]");
  const previous = projectReview.querySelector("[data-review-prev]");
  const next = projectReview.querySelector("[data-review-next]");
  const playback = projectReview.querySelector("[data-review-playback]");
  const count = projectReview.querySelector("[data-review-count]");
  const liveLink = projectReview.querySelector("[data-review-link]");
  const reviewTitle = projectReview.querySelector("[data-review-title]");
  const reviewCategory = projectReview.querySelector("[data-review-category]");
  const reviewSummary = projectReview.querySelector("[data-review-summary]");
  const reviewDescription = projectReview.querySelector("[data-review-description]");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const imageDuration = 5000;
  let trigger;
  let activeSlide;
  let activeVideo;
  let hasVideos;
  let slideCount;
  let galleryVisible;
  let playing;
  let advanceTimer;
  let progressFrame;
  let imageDeadline;
  let imageTimeLeft = imageDuration;
  let slideFrame;
  let settleTimer;
  let pressedBackdrop = false;

  const currentSlide = () => Math.round(gallery.scrollLeft / (gallery.clientWidth || 1));

  const updateProgress = (now) => {
    if (progress.hidden) return;

    if (imageDeadline !== undefined) {
      progress.value = 1 - Math.max(0, imageDeadline - now) / imageDuration;
    } else if (activeVideo && Number.isFinite(activeVideo.duration) && activeVideo.duration > 0) {
      progress.value = activeVideo.currentTime / activeVideo.duration;
    }
  };

  const pauseSlide = () => {
    const now = performance.now();
    updateProgress(now);
    if (imageDeadline !== undefined) {
      imageTimeLeft = Math.max(0, imageDeadline - now);
      imageDeadline = undefined;
    }
    window.clearTimeout(advanceTimer);
    window.cancelAnimationFrame(progressFrame);
    progressFrame = undefined;
    activeVideo?.pause();
  };

  const moveSlide = (direction, wrap = false) => {
    if (!projectReview.open || slideCount < 2) return;

    const target = currentSlide() + direction;
    const lastAllowedSlide = wrap ? slideCount : slideCount - 1;
    if (target < 0 || target > lastAllowedSlide) return;

    pauseSlide();
    window.clearTimeout(settleTimer);
    settleTimer = undefined;
    window.cancelAnimationFrame(slideFrame);
    gallery.classList.add("is-sliding");

    const from = gallery.scrollLeft;
    const started = performance.now();
    const duration = reducedMotion.matches ? 1 : 500;
    const slide = (now) => {
      const elapsed = Math.min((now - started) / duration, 1);
      const eased = 1 - (1 - elapsed) ** 3;
      gallery.scrollLeft = from + (target * gallery.clientWidth - from) * eased;

      if (elapsed < 1) {
        slideFrame = window.requestAnimationFrame(slide);
        return;
      }

      slideFrame = undefined;
      gallery.classList.remove("is-sliding");
      updateGallery();
    };

    slideFrame = window.requestAnimationFrame(slide);
  };

  const canPlay = () => projectReview.open && playing && galleryVisible
    && settleTimer === undefined && slideFrame === undefined;

  const drawProgress = (now) => {
    updateProgress(now);
    progressFrame = canPlay() ? window.requestAnimationFrame(drawProgress) : undefined;
  };

  const scheduleAdvance = () => {
    if (controls.hidden || imageDeadline !== undefined) return;

    imageDeadline = performance.now() + imageTimeLeft;
    advanceTimer = window.setTimeout(() => moveSlide(1, true), imageTimeLeft);
  };

  const playSlide = () => {
    if (!canPlay() || !activeSlide) return;

    const video = activeVideo;
    if (!video || imageDeadline !== undefined) {
      scheduleAdvance();
    } else if (video.ended) {
      moveSlide(1, true);
    } else {
      video.play().catch(() => {
        if (canPlay() && video === activeVideo) scheduleAdvance();
      });
    }

    if (!progress.hidden && progressFrame === undefined) {
      progressFrame = window.requestAnimationFrame(drawProgress);
    }
  };

  const updateGallery = () => {
    let index = currentSlide();
    if (index === slideCount) {
      gallery.scrollTo({ left: 0, behavior: "instant" });
      index = 0;
    }

    const slide = gallery.children[index];
    if (slide && slide !== activeSlide) {
      activeSlide?.classList.remove("is-current");
      slide.classList.add("is-current");
      activeSlide = slide;
      activeVideo = slide.querySelector("video");
      if (activeVideo) activeVideo.currentTime = 0;
      imageTimeLeft = imageDuration;
      progress.value = 0;

      count.textContent = `${hasVideos ? "สื่อ" : "ภาพ"} ${index + 1} / ${slideCount}`;
      previous.setAttribute("aria-disabled", String(index === 0));
      next.setAttribute("aria-disabled", String(index === slideCount - 1));
    }

    playSlide();
  };

  const galleryObserver = "IntersectionObserver" in window
    ? new IntersectionObserver(([entry]) => {
        galleryVisible = entry.intersectionRatio >= 0.45;
        if (galleryVisible) playSlide();
        else pauseSlide();
      }, { threshold: 0.45 })
    : null;

  const setPlayback = (enabled) => {
    playing = enabled;
    playback.textContent = playing ? "หยุดเล่นอัตโนมัติ" : "เล่นอัตโนมัติ";
    count.setAttribute("aria-live", playing ? "off" : "polite");
    if (playing) playSlide();
    else pauseSlide();
  };

  gallery.addEventListener("scroll", () => {
    if (!projectReview.open || slideFrame !== undefined) return;

    pauseSlide();
    window.clearTimeout(settleTimer);
    settleTimer = window.setTimeout(() => {
      settleTimer = undefined;
      updateGallery();
    }, 100);
  }, { passive: true });
  previous.addEventListener("click", () => moveSlide(-1));
  next.addEventListener("click", () => moveSlide(1));
  playback.addEventListener("click", () => setPlayback(!playing));

  projectReview.addEventListener("keydown", (event) => {
    if (!projectReview.open || controls.hidden || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    moveSlide(event.key === "ArrowLeft" ? -1 : 1);
  });

  const isBackdrop = (event) => {
    if (event.target !== projectReview) return false;
    const { left, right, top, bottom } = projectReview.getBoundingClientRect();
    return event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom;
  };

  projectReview.addEventListener("pointerdown", (event) => {
    pressedBackdrop = isBackdrop(event);
  });
  projectReview.addEventListener("click", (event) => {
    if (pressedBackdrop && isBackdrop(event)) projectReview.close();
    pressedBackdrop = false;
  });

  projectReview.addEventListener("close", () => {
    galleryObserver?.disconnect();
    pauseSlide();
    window.cancelAnimationFrame(slideFrame);
    slideFrame = undefined;
    gallery.classList.remove("is-sliding");
    window.clearTimeout(settleTimer);
    settleTimer = undefined;
    activeSlide = undefined;
    activeVideo = undefined;
    pressedBackdrop = false;
    body.classList.remove("project-review-open");
    trigger?.focus({ preventScroll: true });
  });

  document.querySelectorAll(".project-card").forEach((card, index) => {
    const title = card.querySelector(".project-copy h3").textContent.trim();
    const category = card.querySelector(".project-meta .caption-4").textContent.trim();
    const summary = card.querySelector(".project-copy p").textContent.trim();
    const description = card.querySelector("[data-review-notes]").textContent.trim();
    const cover = card.querySelector(".project-cover");
    const additional = card.querySelector("[data-review-images]");
    const projectLink = card.querySelector(":scope > .project-link");
    const actions = document.createElement("div");
    const button = document.createElement("button");
    actions.className = "project-card-actions";
    button.className = "project-review-trigger action-button button-sm";
    button.type = "button";
    button.textContent = cover.hasAttribute("data-illustration") ? "ดูภาพจำลอง" : "ดูรายละเอียด";
    button.setAttribute("aria-label", `${button.textContent} ${title}`);
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-controls", projectReview.id);
    actions.append(button);
    if (projectLink) actions.append(projectLink);
    card.append(actions);
    // Share the review button with its cover so the card has one keyboard stop.
    button.id = `review-trigger-${index + 1}`;
    const thumbnail = document.createElement("label");
    thumbnail.className = "project-thumbnail";
    thumbnail.htmlFor = button.id;
    thumbnail.append(cover.querySelector("img").cloneNode());
    cover.replaceWith(thumbnail);

    // Keep the featured preview and the full review on the same slide.
    let selectedSlide = 0;
    const views = card.querySelector(".project-views");
    if (views) {
      const slides = [cover, ...additional.content.children];
      slides.forEach((slide, position) => {
        if (!slide.dataset.view) return;
        const image = slide.querySelector("img");
        const option = document.createElement("button");
        option.type = "button";
        const miniature = image.cloneNode();
        miniature.alt = "";
        option.setAttribute("aria-pressed", String(position === selectedSlide));
        option.append(miniature, slide.dataset.view);
        option.addEventListener("click", () => {
          selectedSlide = position;
          thumbnail.replaceChildren(image.cloneNode());
          views.querySelector("[aria-pressed=true]").setAttribute("aria-pressed", "false");
          option.setAttribute("aria-pressed", "true");
        });
        views.append(option);
      });
      views.hidden = false;
    }

    button.addEventListener("click", () => {
      reviewTitle.textContent = title;
      reviewCategory.textContent = category;
      reviewSummary.textContent = summary;
      reviewDescription.textContent = description;
      gallery.replaceChildren(cover.cloneNode(true));
      if (additional) gallery.append(additional.content.cloneNode(true));
      const videos = gallery.querySelectorAll("video");
      hasVideos = videos.length > 0;
      videos.forEach((video) => {
        video.muted = true;
        video.addEventListener("ended", () => {
          if (canPlay() && video === activeVideo) moveSlide(1, true);
        });
      });
      gallery.setAttribute("aria-label", hasVideos ? "ภาพและวิดีโอประกอบผลงาน" : "ภาพประกอบผลงาน");
      slideCount = gallery.childElementCount;
      controls.hidden = slideCount < 2;
      if (!controls.hidden) {
        // Scroll the last slide left into an identical cover before resetting the scroll position.
        const loopCover = cover.cloneNode(true);
        loopCover.classList.add("project-review-loop-cover");
        loopCover.inert = true;
        loopCover.setAttribute("aria-hidden", "true");
        gallery.append(loopCover);
      }
      progress.hidden = controls.hidden;
      gallery.tabIndex = controls.hidden ? -1 : 0;
      liveLink.hidden = !projectLink;
      if (projectLink) liveLink.href = projectLink.href;
      else liveLink.removeAttribute("href");
      trigger = button;
      galleryVisible = !galleryObserver;
      setPlayback(true);
      projectReview.showModal();
      body.classList.add("project-review-open");
      projectReview.scrollTop = 0;
      gallery.scrollLeft = selectedSlide * gallery.clientWidth;
      updateGallery();
      galleryObserver?.observe(gallery);
    });
  });
}

const cursorLabel = document.querySelector(".cursor-label");
if (cursorLabel) {
  const canHover = window.matchMedia("(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)");
  const hideLabel = () => cursorLabel.classList.remove("is-visible");
  const gap = 16;
  let maxX, maxY, height;

  document.querySelectorAll(".project-thumbnail, [data-portrait-badge]").forEach((target) => {
    // Each thumbnail is a label for its review button, including mockups.
    const text = target.control?.textContent ?? "ลากเพื่อแกว่ง";
    target.addEventListener("pointermove", (event) => {
      if (!canHover.matches || event.pointerType !== "mouse" || event.buttons) return;
      if (!cursorLabel.classList.contains("is-visible")) {
        if (target.hasAttribute("data-portrait-badge") && !portraitHanger.hasAttribute("data-draggable")) return;
        cursorLabel.textContent = text;
        height = cursorLabel.offsetHeight;
        maxX = document.documentElement.clientWidth - cursorLabel.offsetWidth - 8;
        maxY = window.innerHeight - height - 8;
        cursorLabel.classList.add("is-visible");
      }
      const x = Math.min(event.clientX + gap, maxX);
      const y = event.clientY + gap > maxY ? event.clientY - gap - height : event.clientY + gap;
      cursorLabel.style.transform = `translate(${x}px, ${y}px)`;
    });
    target.addEventListener("pointerleave", hideLabel);
  });

  canHover.addEventListener("change", hideLabel);
  ["pointerdown", "pointercancel", "keydown", "blur", "resize", "scroll"].forEach((type) => {
    window.addEventListener(type, hideLabel, { passive: true });
  });
}
