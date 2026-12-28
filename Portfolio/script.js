(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isFinePointer = window.matchMedia('(pointer: fine)').matches;

  /* =========================================================
     1. Navigation: Full-Width -> Pill + Gliding Active Pill + Scroll FX
     ========================================================= */
  const navWrapper = document.getElementById('navWrapper');
  const navLinksWrap = document.getElementById('navLinks');
  const navIndicator = document.getElementById('navIndicator');
  const navLinks = Array.from(document.querySelectorAll('.nav-link[data-section]'));
  const observedSections = Array.from(document.querySelectorAll('section[data-observe]'));
  const heroDeckForScroll = document.getElementById('heroDeck');
  const marqueeVelocity = document.getElementById('marqueeVelocity');

  function moveNavIndicator(activeLink) {
    if (!navLinksWrap || !navIndicator || !activeLink) return;
    const x = activeLink.offsetLeft;
    const w = activeLink.offsetWidth;
    if (!w) return;
    navLinksWrap.classList.add('has-indicator');
    navIndicator.style.width = `${w}px`;
    navIndicator.style.transform = `translate3d(${x}px, 0, 0)`;
    navIndicator.classList.add('is-ready');
  }

  let wasScrolled = null;
  function updateNavScrollState() {
    if (!navWrapper) return;
    const isScrolled = window.scrollY > 36;
    if (isScrolled !== wasScrolled) {
      wasScrolled = isScrolled;
      navWrapper.classList.toggle('scrolled', isScrolled);
      setTimeout(syncIndicator, 220);
    }
  }

  let currentActiveId = '';
  function setActiveNav(sectionId) {
    if (sectionId === currentActiveId) return;
    currentActiveId = sectionId;
    let activeEl = null;
    navLinks.forEach((link) => {
      const isMatch = link.dataset.section === sectionId;
      link.classList.toggle('active', isMatch);
      if (isMatch) {
        link.setAttribute('aria-current', 'page');
        activeEl = link;
      } else {
        link.removeAttribute('aria-current');
      }
    });
    moveNavIndicator(activeEl);
  }

  function updateActiveSectionFromScroll() {
    if (!observedSections.length) return;

    const scrollPos = window.scrollY;
    const viewportMid = scrollPos + window.innerHeight * 0.36;
    const nearBottom = window.innerHeight + scrollPos >= document.documentElement.scrollHeight - 24;

    if (nearBottom) {
      setActiveNav(observedSections[observedSections.length - 1].id);
      return;
    }

    let currentId = observedSections[0].id;
    for (const section of observedSections) {
      if (section.offsetTop <= viewportMid) {
        currentId = section.id;
      }
    }
    setActiveNav(currentId);
  }

  const progressBar = document.getElementById('scrollProgress');
  function updateProgress() {
    if (!progressBar) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progressBar.style.transform = `scaleX(${max > 0 ? Math.min(window.scrollY / max, 1) : 0})`;
  }

  // Scroll-linked hero parallax + marquee velocity skew (sleeps when idle)
  let lastScrollY = window.scrollY;
  let skewResetTimer = null;

  function updateScrollEffects() {
    const sy = window.scrollY;
    if (heroDeckForScroll && !prefersReducedMotion) {
      const offset = Math.max(-36, Math.min(0, -sy * 0.065));
      heroDeckForScroll.style.setProperty('--scroll-y', `${offset.toFixed(1)}px`);
    }

    if (marqueeVelocity && !prefersReducedMotion) {
      const dy = sy - lastScrollY;
      const skew = Math.max(-4, Math.min(4, dy * 0.085));
      marqueeVelocity.style.setProperty('--marquee-skew', `${skew.toFixed(2)}deg`);
      clearTimeout(skewResetTimer);
      skewResetTimer = setTimeout(() => {
        marqueeVelocity.style.setProperty('--marquee-skew', '0deg');
      }, 120);
    }
    lastScrollY = sy;
  }

  let scrollTicking = false;
  window.addEventListener(
    'scroll',
    () => {
      if (scrollTicking) return;
      scrollTicking = true;
      window.requestAnimationFrame(() => {
        updateNavScrollState();
        updateActiveSectionFromScroll();
        updateProgress();
        updateScrollEffects();
        scrollTicking = false;
      });
    },
    { passive: true }
  );

  const syncIndicator = () => {
    const active = navLinks.find((l) => l.classList.contains('active'));
    moveNavIndicator(active);
  };

  window.addEventListener('resize', syncIndicator, { passive: true });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(syncIndicator);
  }

  updateNavScrollState();
  updateActiveSectionFromScroll();
  updateProgress();
  window.requestAnimationFrame(syncIndicator);

  /* =========================================================
     2. Custom Circle Pointer (Cards vs Away From Cards)
     ========================================================= */
  const cursorRing = document.getElementById('cursorRing');
  const cursorDot = document.getElementById('cursorDot');
  const cursorLabel = document.getElementById('cursorLabel');

  if (isFinePointer && cursorRing && cursorDot) {
    document.documentElement.classList.add('has-custom-cursor');

    let mouseX = -100;
    let mouseY = -100;
    let ringX = -100;
    let ringY = -100;
    let rafId = null;

    const setCursorState = (mode, labelText = '') => {
      cursorRing.classList.remove('is-card', 'is-link');
      cursorDot.classList.remove('is-card', 'is-link');

      if (mode === 'card') {
        cursorRing.classList.add('is-card');
        cursorDot.classList.add('is-card');
        if (cursorLabel) cursorLabel.textContent = labelText;
      } else if (mode === 'link') {
        cursorRing.classList.add('is-link');
        cursorDot.classList.add('is-link');
        if (cursorLabel) cursorLabel.textContent = '';
      } else if (cursorLabel) {
        cursorLabel.textContent = '';
      }
    };

    const updateCursorTarget = (target) => {
      if (!(target instanceof Element)) {
        setCursorState('default');
        return;
      }

      const cardEl = target.closest('[data-cursor="card"]');
      const linkEl = target.closest('[data-cursor="link"], a, button');
      const isSeparateLink = linkEl && (!cardEl || (linkEl !== cardEl && cardEl.contains(linkEl)));

      if (isSeparateLink) {
        setCursorState('link');
      } else if (cardEl) {
        setCursorState('card', cardEl.dataset.cursorText || '');
      } else if (linkEl) {
        setCursorState('link');
      } else {
        setCursorState('default');
      }
    };

    const animateRing = () => {
      const ease = prefersReducedMotion ? 1 : 0.2;
      ringX += (mouseX - ringX) * ease;
      ringY += (mouseY - ringY) * ease;

      cursorRing.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
      cursorDot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;

      if (Math.abs(mouseX - ringX) > 0.1 || Math.abs(mouseY - ringY) > 0.1) {
        rafId = window.requestAnimationFrame(animateRing);
      } else {
        rafId = null;
      }
    };

    window.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        mouseX = e.clientX;
        mouseY = e.clientY;

        if (!document.documentElement.classList.contains('cursor-visible')) {
          ringX = mouseX;
          ringY = mouseY;
          document.documentElement.classList.add('cursor-visible');
        }

        updateCursorTarget(e.target);

        if (!rafId) {
          rafId = window.requestAnimationFrame(animateRing);
        }
      },
      { passive: true }
    );

    document.addEventListener('pointerleave', () => {
      document.documentElement.classList.remove('cursor-visible');
      setCursorState('default');
    });
  }

  /* =========================================================
     3. Interactive Hero Layered Deck (Deal-in, Peel-to-Back, Parallax)
     ========================================================= */
  const heroDeck = document.getElementById('heroDeck');
  const deckStage = document.getElementById('deckStage');
  const deckCards = heroDeck ? Array.from(heroDeck.querySelectorAll('.deck-card')) : [];
  const deckTabs = heroDeck ? Array.from(heroDeck.querySelectorAll('.deck-tab[data-deck-go]')) : [];
  const deckNextBtn = document.getElementById('deckNextBtn');

  if (heroDeck && deckStage && deckCards.length > 1) {
    let activeIdx = 0;
    let isTransitioning = false;
    let exitTimer = null;
    const total = deckCards.length;

    const restartProgressBar = (card) => {
      const bar = card.querySelector('.deck-progress span');
      if (!bar) return;
      bar.style.animation = 'none';
      // Trigger reflow so the linear progress bar restarts cleanly from 0
      void bar.offsetWidth;
      bar.style.animation = '';
    };

    const syncDeckState = (nextIdx, animatePeel = true, direction = 1) => {
      const prevIdx = activeIdx;
      const targetIdx = ((nextIdx % total) + total) % total;
      if (targetIdx === prevIdx && animatePeel) return;

      activeIdx = targetIdx;

      if (exitTimer) {
        clearTimeout(exitTimer);
        exitTimer = null;
      }

      deckCards.forEach((card) => card.classList.remove('is-exiting', 'is-exiting-prev'));

      if (animatePeel && !prefersReducedMotion) {
        isTransitioning = true;
        const outgoing = deckCards[prevIdx];
        const exitClass = direction < 0 ? 'is-exiting-prev' : 'is-exiting';
        outgoing.classList.add(exitClass);
        exitTimer = setTimeout(() => {
          outgoing.classList.remove('is-exiting', 'is-exiting-prev');
          isTransitioning = false;
          exitTimer = null;
        }, 600);
      }

      deckCards.forEach((card, idx) => {
        const pos = (idx - activeIdx + total) % total;
        card.dataset.pos = String(pos);
        card.setAttribute('aria-hidden', pos === 0 ? 'false' : 'true');
        if (pos === 0) {
          restartProgressBar(card);
        }
      });

      deckTabs.forEach((tab, idx) => {
        const isCurrent = idx === activeIdx;
        tab.classList.toggle('is-active', isCurrent);
        tab.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
      });
    };

    const nextCard = () => {
      if (isTransitioning) return;
      syncDeckState(activeIdx + 1, true, 1);
    };

    const prevCard = () => {
      if (isTransitioning) return;
      syncDeckState(activeIdx - 1, true, -1);
    };

    // Fan-out entrance animation right after initial paint
    if (prefersReducedMotion) {
      heroDeck.classList.add('is-dealt');
    } else {
      window.requestAnimationFrame(() => {
        window.setTimeout(() => {
          heroDeck.classList.add('is-dealt', 'is-auto');
        }, 120);
      });
    }

    // Keep auto-advance strictly synced with the visible hairline progress bar
    deckStage.addEventListener('animationend', (e) => {
      if (e.animationName === 'deckTimer' && !heroDeck.classList.contains('is-paused')) {
        nextCard();
      }
    });

    // Pause progress timer on hover or focus inside the deck
    const pauseDeck = () => heroDeck.classList.add('is-paused');
    const resumeDeck = () => heroDeck.classList.remove('is-paused');

    heroDeck.addEventListener('pointerenter', pauseDeck);
    heroDeck.addEventListener('pointerleave', () => {
      resumeDeck();
      heroDeck.style.setProperty('--px', '0px');
      heroDeck.style.setProperty('--py', '0px');
    });
    heroDeck.addEventListener('focusin', pauseDeck);
    heroDeck.addEventListener('focusout', (e) => {
      if (!heroDeck.contains(e.relatedTarget)) resumeDeck();
    });

    // Touch / pointer swipe with live drag offset & velocity tilt (mobile-first!)
    let dragStartX = 0;
    let dragStartY = 0;
    let dragStartTime = 0;
    let dragDeltaX = 0;
    let isDragging = false;
    let suppressNextClick = false;

    deckStage.addEventListener('pointerdown', (e) => {
      if (e.target instanceof Element && e.target.closest('a, button')) return;
      if (prefersReducedMotion || isTransitioning) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      isDragging = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragDeltaX = 0;
      dragStartTime = performance.now();
      pauseDeck();
      deckStage.setPointerCapture?.(e.pointerId);
    });

    deckStage.addEventListener('pointermove', (e) => {
      if (!isDragging) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dx) < 12) {
        return;
      }
      dragDeltaX = dx;
      if (Math.abs(dx) > 6) {
        heroDeck.classList.add('is-dragging');
        const rot = Math.max(-12, Math.min(12, dx * 0.08));
        heroDeck.style.setProperty('--drag-x', `${dx.toFixed(1)}px`);
        heroDeck.style.setProperty('--drag-rot', `${rot.toFixed(1)}deg`);
      }
    });

    const endDrag = () => {
      if (!isDragging) return;
      isDragging = false;
      const elapsed = Math.max(1, performance.now() - dragStartTime);
      const velocity = Math.abs(dragDeltaX) / elapsed;
      const swiped = Math.abs(dragDeltaX) > 48 || (Math.abs(dragDeltaX) > 22 && velocity > 0.35);

      heroDeck.classList.remove('is-dragging');
      heroDeck.style.setProperty('--drag-x', '0px');
      heroDeck.style.setProperty('--drag-rot', '0deg');

      if (swiped) {
        suppressNextClick = true;
        if (dragDeltaX < 0) nextCard();
        else prevCard();
        setTimeout(() => { suppressNextClick = false; }, 120);
      }
      if (!heroDeck.matches(':hover')) resumeDeck();
    };

    deckStage.addEventListener('pointerup', endDrag);
    deckStage.addEventListener('pointercancel', endDrag);

    // Click anywhere on the card stage to peel to the next card
    deckStage.addEventListener('click', (e) => {
      if (suppressNextClick) return;
      if (e.target instanceof Element && e.target.closest('a, button')) return;
      nextCard();
    });

    if (deckNextBtn) {
      deckNextBtn.addEventListener('click', nextCard);
    }

    deckTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const target = Number(tab.dataset.deckGo);
        if (!Number.isNaN(target)) syncDeckState(target, true);
      });
    });

    heroDeck.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        nextCard();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prevCard();
      }
    });

    // Subtle multi-plane desk parallax (no 3D tilt or glare)
    if (!prefersReducedMotion && isFinePointer) {
      heroDeck.addEventListener('pointermove', (e) => {
        const rect = deckStage.getBoundingClientRect();
        const normX = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2));
        const normY = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2));
        heroDeck.style.setProperty('--px', `${(normX * 7).toFixed(1)}px`);
        heroDeck.style.setProperty('--py', `${(normY * 5).toFixed(1)}px`);
      }, { passive: true });
    }
  }

  /* =========================================================
     4. 3D Card Tilt (Skills / Projects)
     ========================================================= */
  const tiltCards = Array.from(document.querySelectorAll('[data-tilt]'));
  const tapeCards = Array.from(document.querySelectorAll('[data-tape]'));

  if (!prefersReducedMotion && isFinePointer) {
    tiltCards.forEach((card) => {
      const maxTilt = 12;

      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        const normX = (x / rect.width - 0.5) * 2;
        const normY = (y / rect.height - 0.5) * 2;

        const rotateY = normX * maxTilt;
        const rotateX = -normY * maxTilt;

        card.style.setProperty('--mx', `${x}px`);
        card.style.setProperty('--my', `${y}px`);
        card.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale3d(1.02, 1.02, 1.02)`;
      });

      card.addEventListener('pointerleave', () => {
        card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
      });
    });

    tapeCards.forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        card.style.setProperty('--mx', `${x}px`);
        card.style.setProperty('--my', `${y}px`);
      });
    });
  }

  /* =========================================================
     4. Scroll Reveal Observer
     ========================================================= */
  document.querySelectorAll('.skills-grid, .tape-grid').forEach((grid) => {
    Array.from(grid.children).forEach((el, i) => {
      el.style.transitionDelay = `${(i % 4) * 80}ms`;
    });
  });

  const revealItems = Array.from(document.querySelectorAll('.reveal'));

  if (!prefersReducedMotion && 'IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in-view');
            const el = entry.target;
            setTimeout(() => { el.style.transitionDelay = ''; }, 1400);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );

    revealItems.forEach((el) => revealObserver.observe(el));
  } else {
    revealItems.forEach((el) => el.classList.add('in-view'));
  }
  /* =========================================================
     5. Copy-to-clipboard buttons + Toast + Geometric Micro-Burst
     ========================================================= */
  const copyStatus = document.getElementById('copyStatus');
  const toastEl = document.getElementById('toast');
  const toastMsg = document.getElementById('toastMsg');
  let toastTimer = null;

  function showToast(message) {
    if (!toastEl || !toastMsg) return;
    toastMsg.textContent = message;
    const bar = toastEl.querySelector('.toast-bar');
    if (bar) {
      bar.style.animation = 'none';
      void bar.offsetWidth;
      bar.style.animation = '';
    }
    toastEl.classList.add('is-open');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-open');
    }, 2200);
  }

  function spawnMicroBurst(btn) {
    if (prefersReducedMotion) return;
    const rect = btn.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const colors = ['var(--accent)', 'var(--sage)', 'var(--text-primary)'];
    const count = 8;

    for (let i = 0; i < count; i++) {
      const tick = document.createElement('span');
      tick.className = 'burst-tick';
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const dist = 28 + Math.random() * 24;
      tick.style.left = `${cx}px`;
      tick.style.top = `${cy}px`;
      tick.style.background = colors[i % colors.length];
      tick.style.setProperty('--bx', `${(Math.cos(angle) * dist).toFixed(1)}px`);
      tick.style.setProperty('--by', `${(Math.sin(angle) * dist).toFixed(1)}px`);
      tick.style.setProperty('--br', `${Math.round((Math.random() - 0.5) * 180)}deg`);
      document.body.appendChild(tick);
      setTimeout(() => tick.remove(), 600);
    }
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (err) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      return ok;
    }
  }

  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await copyText(btn.dataset.copy);
      btn.classList.toggle('is-copied', ok);
      if (ok) {
        spawnMicroBurst(btn);
        showToast(`${btn.dataset.name} copied`);
      } else {
        showToast('Copy failed — please copy manually');
      }
      clearTimeout(btn._timer);
      btn._timer = setTimeout(() => {
        btn.classList.remove('is-copied');
      }, 1900);
    });
  });

  /* =========================================================
     6. Count-up numbers (real counts + follow-through pop)
     ========================================================= */
  const counters = Array.from(document.querySelectorAll('[data-count]'));
  if (!prefersReducedMotion && 'IntersectionObserver' in window) {
    const fmt = (n) => String(n).padStart(2, '0');
    counters.forEach((el) => { el.textContent = fmt(0); });
    const countObserver = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        obs.unobserve(entry.target);
        const el = entry.target;
        const target = Number(el.dataset.count);
        const start = performance.now();
        const tick = (now) => {
          const t = Math.min((now - start) / 850, 1);
          el.textContent = fmt(Math.round(target * (1 - Math.pow(1 - t, 3))));
          if (t < 1) {
            requestAnimationFrame(tick);
          } else {
            el.classList.add('is-settled');
          }
        };
        requestAnimationFrame(tick);
      });
    }, { threshold: 0.6 });
    counters.forEach((el) => countObserver.observe(el));
  }

  /* =========================================================
     6b. Subtle Kinetic Hero Letters (desktop fine-pointer only)
     ========================================================= */
  const heroTitle = document.querySelector('.hero-title');
  if (heroTitle && isFinePointer && !prefersReducedMotion) {
    const rawText = heroTitle.textContent.trim();
    heroTitle.setAttribute('aria-label', rawText);
    heroTitle.textContent = '';

    const letters = [];
    rawText.split(' ').forEach((word, wi, arr) => {
      const wordSpan = document.createElement('span');
      wordSpan.className = 'k-word';
      wordSpan.setAttribute('aria-hidden', 'true');
      for (const ch of word) {
        const span = document.createElement('span');
        span.className = 'k-letter';
        span.textContent = ch;
        wordSpan.appendChild(span);
        letters.push(span);
      }
      heroTitle.appendChild(wordSpan);
      if (wi < arr.length - 1) {
        heroTitle.appendChild(document.createTextNode(' '));
      }
    });
    heroTitle.classList.add('is-kinetic');

    heroTitle.addEventListener('pointermove', (e) => {
      const mx = e.clientX;
      const my = e.clientY;
      letters.forEach((el) => {
        const r = el.getBoundingClientRect();
        const dx = mx - (r.left + r.width / 2);
        const dy = my - (r.top + r.height / 2);
        const dist = Math.hypot(dx, dy);
        if (dist < 90) {
          const pull = 1 - dist / 90;
          const tx = (dx * 0.08 * pull).toFixed(1);
          const ty = (-5 * pull).toFixed(1);
          const rot = (dx * 0.09 * pull).toFixed(1);
          el.style.transform = `translate3d(${tx}px, ${ty}px, 0) rotate(${rot}deg)`;
          el.classList.add('is-near');
        } else {
          el.style.transform = '';
          el.classList.remove('is-near');
        }
      });
    }, { passive: true });

    heroTitle.addEventListener('pointerleave', () => {
      letters.forEach((el) => {
        el.style.transform = '';
        el.classList.remove('is-near');
      });
    });
  }

  /* =========================================================
     7. Magnetic primary contact button (only this one)
     ========================================================= */
  const magnet = document.querySelector('.contact-actions .btn-primary');
  if (magnet && !prefersReducedMotion && isFinePointer) {
    window.addEventListener('pointermove', (e) => {
      const r = magnet.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const near = Math.hypot(dx, dy) < 120;
      magnet.style.transform = near ? `translate(${(dx * 0.2).toFixed(1)}px, ${(dy * 0.3).toFixed(1)}px)` : '';
    }, { passive: true });
  }

  /* =========================================================
     8. Seamless Continuous Marquee (Exact Pixel Loop, Any Width)
     ========================================================= */
  const marquee = document.querySelector('.marquee');
  const marqueeTrack = marquee ? marquee.querySelector('.marquee-track') : null;
  const marqueeTemplate = marqueeTrack ? marqueeTrack.querySelector('ul') : null;

  if (marquee && marqueeTrack && marqueeTemplate && !prefersReducedMotion) {
    const baseUl = marqueeTemplate.cloneNode(true);
    let lastCopiesPerHalf = 0;
    let lastHalfWidth = 0;
    let marqueeResizeTimer = null;

    const buildMarquee = () => {
      const containerWidth = marquee.clientWidth;
      if (!containerWidth) return;

      const currentUl = marqueeTrack.querySelector('ul') || baseUl;
      const unitWidth = currentUl.getBoundingClientRect().width;
      if (!unitWidth) return;

      // Ensure each half is strictly wider than the viewport + 1 group so no blank gap can ever appear
      const copiesPerHalf = Math.max(2, Math.ceil((containerWidth + unitWidth) / unitWidth));
      const halfWidth = unitWidth * copiesPerHalf;

      if (copiesPerHalf === lastCopiesPerHalf && Math.abs(halfWidth - lastHalfWidth) < 0.5) {
        return;
      }

      lastCopiesPerHalf = copiesPerHalf;
      lastHalfWidth = halfWidth;

      const totalCopies = copiesPerHalf * 2;
      const frag = document.createDocumentFragment();
      for (let i = 0; i < totalCopies; i++) {
        frag.appendChild(baseUl.cloneNode(true));
      }
      marqueeTrack.innerHTML = '';
      marqueeTrack.appendChild(frag);

      const speedPxPerSec = 52;
      const durationSec = halfWidth / speedPxPerSec;
      marqueeTrack.style.setProperty('--marquee-shift', `-${halfWidth.toFixed(2)}px`);
      marqueeTrack.style.setProperty('--marquee-duration', `${durationSec.toFixed(2)}s`);
    };

    buildMarquee();

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(buildMarquee);
    }

    window.addEventListener('resize', () => {
      clearTimeout(marqueeResizeTimer);
      marqueeResizeTimer = setTimeout(buildMarquee, 180);
    }, { passive: true });
  }
})();
