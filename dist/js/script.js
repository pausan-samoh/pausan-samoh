const body = document.body;
const header = document.querySelector("[data-header]");
const menuToggle = document.querySelector(".menu-toggle");
const mobileMenu = document.querySelector(".mobile-menu");
const year = document.querySelector("[data-current-year]");
const intro = document.querySelector("[data-intro]");
const introImage = document.querySelector("[data-intro-image]");
const introSkip = document.querySelector("[data-intro-skip]");

if (year) year.textContent = new Date().getFullYear();

const wait = (duration) => new Promise((resolve) => window.setTimeout(resolve, duration));

let introStopped = false;
let introFinished = false;

const finishIntro = () => {
  if (introFinished) return;
  introStopped = true;
  introFinished = true;
  window.removeEventListener("resize", setIntroMetrics);
  intro?.classList.add("complete");
  body.classList.remove("intro-running");
  window.setTimeout(() => intro?.remove(), 520);
};

const setIntroMetrics = () => {
  if (!intro) return;
  intro.style.setProperty("--intro-exit-x", `${-(window.innerWidth / 2 + 48)}px`);
};

introSkip?.addEventListener("click", () => {
  if (introStopped) return;
  introStopped = true;
  intro?.classList.add("closing");
  window.setTimeout(finishIntro, 850);
});

const playIntro = async () => {
  if (!intro || !introImage) {
    intro?.remove();
    return;
  }

  body.classList.add("intro-running");
  setIntroMetrics();
  window.addEventListener("resize", setIntroMetrics, { passive: true });

  try {
    await Promise.race([introImage.decode(), wait(2500)]);
  } catch {
    await wait(200);
  }

  if (introStopped) return;
  intro.classList.add("ready");
  await wait(700);
  if (introStopped) return;
  intro.classList.add("shrink");
  await wait(1700);
  if (introStopped) return;
  setIntroMetrics();
  intro.classList.add("exit");
  await wait(1400);
  if (introStopped) return;
  intro.classList.add("closing");
  await wait(850);
  finishIntro();
};

playIntro();

const setMenu = (isOpen) => {
  menuToggle?.setAttribute("aria-expanded", String(isOpen));
  menuToggle?.setAttribute("aria-label", isOpen ? "ปิดเมนู" : "เปิดเมนู");
  mobileMenu?.setAttribute("aria-hidden", String(!isOpen));
  mobileMenu?.classList.toggle("open", isOpen);
  if (mobileMenu) mobileMenu.inert = !isOpen;
  body.classList.toggle("menu-open", isOpen);
};

menuToggle?.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
  setMenu(!isOpen);
});

mobileMenu?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => setMenu(false));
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
    if (!badgeInView || drag || swingFrame !== undefined || idleFrame !== undefined) return;

    const started = performance.now();
    const sway = (now) => {
      const elapsed = now - started;
      const reduced = reduceBadgeMotion.matches;
      const cycle = reduced ? 8400 : 6400;
      const amplitude = reduced ? 8 : 16;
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
    if (badgeInView) {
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

const desktopPointer = window.matchMedia("(hover: hover) and (pointer: fine)");
document.querySelectorAll(".proof-grid > div").forEach((card) => {
  card.addEventListener("pointermove", (event) => {
    if (!desktopPointer.matches || event.pointerType !== "mouse") return;

    const { left, top } = card.getBoundingClientRect();
    card.style.setProperty("--glass-x", `${event.clientX - left - card.clientLeft}px`);
    card.style.setProperty("--glass-y", `${event.clientY - top - card.clientTop}px`);
    card.classList.add("glass-hover");
  }, { passive: true });

  const restoreCorner = () => card.classList.remove("glass-hover");
  card.addEventListener("pointerleave", restoreCorner);
  card.addEventListener("pointercancel", restoreCorner);
});

const rainCanvas = document.querySelector("[data-about-rain]");

if (rainCanvas) {
  const desktopRain = window.matchMedia("(min-width: 961px) and (hover: hover) and (pointer: fine)");
  const reducedRainMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const wind = 0.055;
  let rainContext;
  let groups = [];
  let width = 0;
  let height = 0;
  let visible = !("IntersectionObserver" in window);
  let frame;
  let previousTime;

  const randomX = () => Math.random() * (width + height * wind) - height * wind;

  const drawRain = (seconds = 0) => {
    rainContext.clearRect(0, 0, width, height);
    for (const { drops, color, radius } of groups) {
      rainContext.beginPath();
      rainContext.fillStyle = color;
      for (const drop of drops) {
        drop.y += drop.speed * seconds;
        if (drop.y - drop.length > height) {
          drop.x = randomX();
          drop.y = -Math.random() * 64;
        }
        const x = drop.x + drop.y * wind;
        const y = drop.y;
        const tipX = x - drop.length * wind;
        const tipY = y - drop.length;
        rainContext.moveTo(tipX, tipY);
        rainContext.quadraticCurveTo(x + radius, y - drop.length * 0.32, x + radius, y);
        rainContext.quadraticCurveTo(x, y + radius * 2, x - radius, y);
        rainContext.quadraticCurveTo(x - radius, y - drop.length * 0.32, tipX, tipY);
      }
      rainContext.fill();
    }
  };

  const animateRain = (now) => {
    const seconds = previousTime === undefined ? 0 : Math.min((now - previousTime) / 1000, 0.05);
    previousTime = now;
    drawRain(seconds);
    frame = window.requestAnimationFrame(animateRain);
  };

  const syncRain = () => {
    window.cancelAnimationFrame(frame);
    previousTime = undefined;
    if (!desktopRain.matches || !visible || document.hidden) return;

    const nextWidth = rainCanvas.clientWidth;
    const nextHeight = rainCanvas.clientHeight;
    if (!nextWidth || !nextHeight) return;

    rainContext ??= rainCanvas.getContext("2d");
    if (!rainContext) return;

    if (width !== nextWidth || height !== nextHeight) {
      width = nextWidth;
      height = nextHeight;
      rainCanvas.width = width;
      rainCanvas.height = height;
      const count = Math.min(64, Math.round(width / 20));
      groups = [
        { count, color: "rgba(78, 139, 162, 0.36)", radius: 0.8, speed: 190, length: 10 },
        { count: Math.ceil(count / 2), color: "rgba(62, 139, 173, 0.56)", radius: 1.45, speed: 285, length: 18 },
      ].map((layer) => ({
        color: layer.color,
        radius: layer.radius,
        drops: Array.from({ length: layer.count }, () => ({
          x: randomX(),
          y: Math.random() * height,
          speed: layer.speed + Math.random() * 78,
          length: layer.length + Math.random() * 6,
        })),
      }));
    }

    drawRain();
    if (!reducedRainMotion.matches) frame = window.requestAnimationFrame(animateRain);
  };

  if ("IntersectionObserver" in window) {
    const rainObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncRain();
    });
    rainObserver.observe(rainCanvas);
  }

  if ("ResizeObserver" in window) {
    new ResizeObserver(syncRain).observe(rainCanvas);
  }
  window.addEventListener("resize", syncRain, { passive: true });
  document.addEventListener("visibilitychange", syncRain);
  desktopRain.addEventListener("change", syncRain);
  reducedRainMotion.addEventListener("change", syncRain);
  syncRain();
}

const revealItems = document.querySelectorAll(".reveal, .reveal-group");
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
  let activeSection;
  let navFrame;

  const updateActiveSection = () => {
    navFrame = undefined;
    const scrollPadding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const current = navSections.find((section) => section.getBoundingClientRect().top <= scrollPadding + 24)
      ?? navSections[navSections.length - 1];
    if (current === activeSection) return;

    activeSection = current;
    navLinks.forEach((link) => {
      if (link.hash === `#${current.id}`) link.setAttribute("aria-current", "location");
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
  const desktopPreview = window.matchMedia("(min-width: 721px) and (hover: hover) and (pointer: fine)");
  let closePreview;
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
    const duration = reducedMotion.matches ? 330 : 500;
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

  document.querySelectorAll(".project-card").forEach((card) => {
    const title = card.querySelector(".project-copy h3").textContent.trim();
    const category = card.querySelector(".project-meta .caption-4").textContent.trim();
    const summary = card.querySelector(".project-copy p").textContent.trim();
    const description = card.querySelector(".project-hover-copy .body-6").textContent.trim();
    const preview = card.querySelector(".project-hover-detail");
    const cover = preview.querySelector("figure");
    const additional = card.querySelector("[data-review-images]");
    const projectLink = card.querySelector(":scope > .project-link");
    const actions = document.createElement("div");
    const button = document.createElement("button");
    actions.className = "project-card-actions";
    button.className = "project-review-button project-review-trigger button-sm";
    button.type = "button";
    button.textContent = "ดูรีวิว";
    button.setAttribute("aria-label", `ดูรีวิว ${title}`);
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-controls", projectReview.id);
    actions.append(button);
    if (projectLink) actions.append(projectLink);
    card.insertBefore(actions, preview);
    card.querySelector(".project-status")?.remove();
    card.removeAttribute("tabindex");
    card.classList.add("project-card--review");
    preview.hidden = true;
    preview.inert = true;
    preview.setAttribute("aria-hidden", "true");

    const hidePreview = () => {
      preview.hidden = true;
      if (closePreview === hidePreview) closePreview = undefined;
    };

    const showPreview = () => {
      if (!desktopPreview.matches || projectReview.open || closePreview === hidePreview) return;

      closePreview?.();
      closePreview = hidePreview;
      preview.hidden = false;
      const cardBounds = card.getBoundingClientRect();
      const spaceAbove = cardBounds.top - (header?.getBoundingClientRect().bottom ?? 0);
      const spaceBelow = window.innerHeight - cardBounds.bottom;
      preview.classList.toggle("is-preview-below", spaceAbove < preview.offsetHeight + 12 && spaceBelow > spaceAbove);
    };

    card.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "mouse") showPreview();
    });
    card.addEventListener("pointerleave", () => {
      if (!card.querySelector(":focus-visible")) hidePreview();
    });
    card.addEventListener("focusin", (event) => {
      if (event.target.matches(":focus-visible")) showPreview();
    });
    card.addEventListener("focusout", (event) => {
      if (!card.contains(event.relatedTarget) && !card.matches(":hover")) hidePreview();
    });

    button.addEventListener("click", () => {
      closePreview?.();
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
      gallery.scrollLeft = 0;
      updateGallery();
      galleryObserver?.observe(gallery);
    });
  });

  desktopPreview.addEventListener("change", () => closePreview?.());
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closePreview?.();
  });
}

const tagline = document.querySelector("[data-tagline]");

if (tagline) {
  const words = tagline.textContent.trim().split(/\s+/);
  tagline.textContent = "";

  words.forEach((word, index) => {
    const span = document.createElement("span");
    span.className = "tagline-word";
    span.textContent = word;
    tagline.append(span);
    if (index < words.length - 1) tagline.append(" ");
  });

  const wordElements = tagline.querySelectorAll(".tagline-word");
  if (!("IntersectionObserver" in window)) {
    wordElements.forEach((word) => word.classList.add("active"));
  } else {
    const wordObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("active");
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -32%", threshold: 0.9 }
    );
    wordElements.forEach((word) => wordObserver.observe(word));
  }
}
