(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isFinePointer = window.matchMedia('(pointer: fine)').matches;

  /* =========================================================
     1. Navigation: Full-Width -> Pill on Scroll + Active Section
     ========================================================= */
  const navWrapper = document.getElementById('navWrapper');
  const navLinks = Array.from(document.querySelectorAll('.nav-link[data-section]'));
  const observedSections = Array.from(document.querySelectorAll('section[data-observe]'));

  function updateNavScrollState() {
    if (!navWrapper) return;
    if (window.scrollY > 36) {
      navWrapper.classList.add('scrolled');
    } else {
      navWrapper.classList.remove('scrolled');
    }
  }

  function setActiveNav(sectionId) {
    navLinks.forEach((link) => {
      const isMatch = link.dataset.section === sectionId;
      link.classList.toggle('active', isMatch);
      if (isMatch) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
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
        scrollTicking = false;
      });
    },
    { passive: true }
  );

  updateNavScrollState();
  updateActiveSectionFromScroll();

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

    const syncDeckState = (nextIdx, animatePeel = true) => {
      const prevIdx = activeIdx;
      const targetIdx = ((nextIdx % total) + total) % total;
      if (targetIdx === prevIdx && animatePeel) return;

      activeIdx = targetIdx;

      if (exitTimer) {
        clearTimeout(exitTimer);
        exitTimer = null;
      }

      deckCards.forEach((card) => card.classList.remove('is-exiting'));

      if (animatePeel && !prefersReducedMotion) {
        isTransitioning = true;
        const outgoing = deckCards[prevIdx];
        outgoing.classList.add('is-exiting');
        exitTimer = setTimeout(() => {
          outgoing.classList.remove('is-exiting');
          isTransitioning = false;
          exitTimer = null;
        }, 620);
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
      syncDeckState(activeIdx + 1, true);
    };

    const prevCard = () => {
      if (isTransitioning) return;
      syncDeckState(activeIdx - 1, true);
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

    // Click anywhere on the card stage to peel to the next card
    deckStage.addEventListener('click', (e) => {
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
     5. Copy-to-clipboard buttons
     ========================================================= */
  const copyStatus = document.getElementById('copyStatus');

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
    const original = btn.textContent;
    btn.addEventListener('click', async () => {
      const ok = await copyText(btn.dataset.copy);
      btn.textContent = ok ? 'Copied' : 'Copy failed';
      btn.classList.toggle('is-copied', ok);
      if (copyStatus) copyStatus.textContent = ok ? `${btn.dataset.name} copied` : 'Copy failed';
      clearTimeout(btn._timer);
      btn._timer = setTimeout(() => {
        btn.textContent = original;
        btn.classList.remove('is-copied');
      }, 1800);
    });
  });
  /* =========================================================
     6. Count-up numbers (real counts, once, on view)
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
          const t = Math.min((now - start) / 900, 1);
          el.textContent = fmt(Math.round(target * (1 - Math.pow(1 - t, 3))));
          if (t < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    }, { threshold: 0.6 });
    counters.forEach((el) => countObserver.observe(el));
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
})();
