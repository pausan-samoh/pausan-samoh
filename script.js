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
  const pageReady =
    document.readyState === "complete"
      ? Promise.resolve()
      : new Promise((resolve) => window.addEventListener("load", resolve, { once: true }));

  try {
    await Promise.race([
      Promise.all([pageReady, document.fonts?.ready, introImage.decode()]),
      wait(2500),
    ]);
  } catch {
    await wait(200);
  }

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

const updateHeader = () => header?.classList.toggle("scrolled", window.scrollY > 24);
updateHeader();
window.addEventListener("scroll", updateHeader, { passive: true });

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
    { rootMargin: "0px 0px -12%", threshold: 0.15 }
  );
  revealItems.forEach((item) => revealObserver.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add("visible"));
}

const navLinks = [...document.querySelectorAll(".desktop-nav a")];
const sections = navLinks
  .map((link) => document.querySelector(link.getAttribute("href")))
  .filter(Boolean);

if ("IntersectionObserver" in window) {
  const sectionObserver = new IntersectionObserver(
    (entries) => {
      const current = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!current) return;

      navLinks.forEach((link) => {
        const isCurrent = link.getAttribute("href") === `#${current.target.id}`;
        link.classList.toggle("active", isCurrent);
        if (isCurrent) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      });
    },
    { rootMargin: "-28% 0px -58%", threshold: [0.08, 0.25, 0.5] }
  );
  sections.forEach((section) => sectionObserver.observe(section));
}

const projectReview = document.querySelector("#project-review");

if (projectReview?.showModal) {
  const gallery = projectReview.querySelector("[data-review-gallery]");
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
  let trigger;
  let activeSlide;
  let activeVideo;
  let hasVideos;
  let galleryVisible;
  let playing;
  let advanceTimer;
  let settleTimer;
  let pressedBackdrop = false;

  const currentSlide = () => Math.round(gallery.scrollLeft / (gallery.clientWidth || 1));

  const pauseSlide = () => {
    window.clearTimeout(advanceTimer);
    activeVideo?.pause();
  };

  const moveSlide = (direction, wrap = false) => {
    const total = gallery.childElementCount;
    if (!projectReview.open || total < 2) return;

    const target = currentSlide() + direction;
    const pastEdge = target < 0 || target >= total;
    if (pastEdge && !wrap) return;

    pauseSlide();
    gallery.scrollTo({
      left: ((target + total) % total) * gallery.clientWidth,
      behavior: pastEdge || reducedMotion.matches ? "instant" : "smooth",
    });
  };

  const canPlay = () => projectReview.open && playing && galleryVisible && settleTimer === undefined;

  const scheduleAdvance = () => {
    window.clearTimeout(advanceTimer);
    if (!controls.hidden) advanceTimer = window.setTimeout(() => moveSlide(1, true), 5000);
  };

  const playSlide = () => {
    if (!canPlay() || !activeSlide) return;

    const video = activeVideo;
    if (!video) {
      scheduleAdvance();
    } else if (video.ended) {
      moveSlide(1, true);
    } else {
      video.play().catch(() => {
        if (canPlay() && video === activeVideo) scheduleAdvance();
      });
    }
  };

  const updateGallery = () => {
    const index = currentSlide();
    const slide = gallery.children[index];
    if (slide && slide !== activeSlide) {
      activeSlide?.classList.remove("is-current");
      slide.classList.add("is-current");
      activeSlide = slide;
      activeVideo = slide.querySelector("video");
      if (activeVideo) activeVideo.currentTime = 0;

      const total = gallery.childElementCount;
      count.textContent = `${hasVideos ? "สื่อ" : "ภาพ"} ${index + 1} / ${total}`;
      previous.setAttribute("aria-disabled", String(index === 0));
      next.setAttribute("aria-disabled", String(index === total - 1));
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
    if (!projectReview.open) return;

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
    preview.inert = true;
    preview.setAttribute("aria-hidden", "true");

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
      controls.hidden = gallery.childElementCount < 2;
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
