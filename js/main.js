
(() => {
  'use strict';

  // ==========================================
  // 1. SECTION CONFIGURATION
  // ==========================================

  const ids = ['hero', 'about', 'services', 'work', 'testimonial', 'contact'];

  const panels = ids
    .map(id => document.getElementById(id))
    .filter(Boolean);

  const contactForm = document.getElementById('contactForm');

  let currentIndex = -1;
  let hasNavigatedFromHero = false;
  let isTransitioning = false;
  let transitionTimeout = null;
  let pendingCurrent = null;
  let pendingTarget = null;
  let lenis = null;
  let animationFrame = null;

  // ==========================================
  // 2. LENIS SMOOTH SCROLL
  // ==========================================

  function destroyLenis() {
    if (lenis) {
      try {
        lenis.destroy();
      } catch (error) {
        console.warn('Lenis cleanup error:', error);
      }

      lenis = null;
    }
  }

  function initLenis(activePanel) {
    destroyLenis();

    if (typeof Lenis === 'undefined' || !activePanel) {
      return;
    }

    const content =
      activePanel.querySelector('.panel-inner') || activePanel;

    lenis = new Lenis({
      wrapper: activePanel,
      content: content,
      duration: 1.15,
      easing: t =>
        Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      touchMultiplier: 1.5
    });

    if (!animationFrame) {
      animationFrame = requestAnimationFrame(raf);
    }
  }

  function raf(time) {
    if (!lenis) {
      animationFrame = null;
      return;
    }

    lenis.raf(time);
    animationFrame = requestAnimationFrame(raf);
  }

  // ==========================================
  // 3. HEADER AND NAVIGATION SYNCHRONIZATION
  // ==========================================

  // Bottom nav can scroll horizontally on narrow screens: keep the active item in view.
  function centerActiveNavItem() {
    const nav = document.getElementById('primaryNav');
    const active = nav && nav.querySelector('.nav-item.active');
    if (!nav || !active || nav.scrollWidth <= nav.clientWidth + 1) return;
    const left = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
    nav.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }

  function syncUI(index, options = {}) {
    const {
      historyMode = 'replace',
      hash = true
    } = options;

    document.body.classList.toggle(
      'start-here-visible',
      index === 0
    );

    document.querySelectorAll('.nav-item').forEach(item => {
      const isActive = item.dataset.section === ids[index];
      item.classList.toggle('active', isActive);
      if (isActive) {
        item.setAttribute('aria-current', 'page');
      } else {
        item.removeAttribute('aria-current');
      }
    });
    centerActiveNavItem();

    if (hash) {
      const targetHash =
        index === 0 ? '' : '#' + ids[index];

      const newUrl =
        targetHash ||
        location.pathname + location.search;

      if (historyMode === 'push') {
        history.pushState(
          { section: ids[index] },
          '',
          newUrl
        );
      } else {
        history.replaceState(
          { section: ids[index] },
          '',
          newUrl
        );
      }
    }
  }

  // ==========================================
  // IMAGE FAILURE HANDLING
  // Photos fall back once (inline onerror); if that fails too, hide the
  // broken-image glyph so the designed placeholder surface shows instead.
  // ==========================================

  document.addEventListener('error', event => {
    const img = event.target;
    if (!(img instanceof HTMLImageElement) || img.closest('.brand, .footer-cs-badge')) return;
    const hasFallback = img.hasAttribute('onerror');
    if (hasFallback && !img.dataset.failedOnce) {
      img.dataset.failedOnce = '1';
      return;
    }
    img.style.visibility = 'hidden';
  }, true);

  // ==========================================
  // 3B. TRANSPARENT HEADER: SCROLL STATE + INK TONE
  // The header never has a background. While a panel scrolls, we only
  // pick the ink colour that stays readable over whatever is beneath it.
  // ==========================================

  function updateHeaderState() {
    const panel = panels[currentIndex];
    if (!panel) return;

    const probeY = 40;
    let tone = '';

    if (panel.scrollTop > 8) {
      const regions = panel.querySelectorAll('.panel-bottom-block, .section-footer');
      regions.forEach(region => {
        const rect = region.getBoundingClientRect();
        if (rect.top <= probeY && rect.bottom > probeY) {
          // The footer follows the theme (white in light, black in dark), so only
          // the yellow content blocks need the dark ink override.
          if (!region.classList.contains('section-footer') &&
              (region.classList.contains('block-yellow') || region.matches('.panel.work .panel-bottom-block'))) {
            tone = 'ink';
          }
        }
      });
    }

    document.body.classList.toggle('is-scrolled', panel.scrollTop > 8);
    if (tone) {
      document.body.dataset.headerTone = tone;
    } else {
      delete document.body.dataset.headerTone;
    }
  }

  let headerTick = null;
  function onPanelScroll() {
    if (headerTick) return;
    headerTick = requestAnimationFrame(() => {
      headerTick = null;
      updateHeaderState();
    });
  }
  panels.forEach(panel => panel.addEventListener('scroll', onPanelScroll, { passive: true }));
  window.addEventListener('resize', onPanelScroll);

  // ==========================================
  // 4. FINISH SECTION TRANSITION
  // ==========================================

  function finalizeTransition() {
    if (transitionTimeout) {
      clearTimeout(transitionTimeout);
      transitionTimeout = null;
    }

    if (pendingCurrent) {
      pendingCurrent.classList.remove('active');
      pendingCurrent.style.display = 'none';
      pendingCurrent.style.visibility = 'hidden';
      pendingCurrent.style.transition = 'none';
      pendingCurrent.style.transform = '';
      pendingCurrent.style.opacity = '1';
      pendingCurrent.scrollTop = 0;
      pendingCurrent.setAttribute('aria-hidden', 'true');
    }

    if (pendingTarget) {
      pendingTarget.classList.add('active');
      pendingTarget.style.display = 'block';
      pendingTarget.style.visibility = 'visible';
      pendingTarget.style.transition = 'none';
      pendingTarget.style.transform = '';
      pendingTarget.style.opacity = '1';
      pendingTarget.style.zIndex = '2';
      pendingTarget.scrollTop = 0;
      pendingTarget.setAttribute('aria-hidden', 'false');

      initLenis(pendingTarget);
    }

    panels.forEach((panel, index) => {
      if (index !== currentIndex) {
        panel.classList.remove('active');
        panel.style.display = 'none';
        panel.style.visibility = 'hidden';
        panel.style.transition = 'none';
        panel.style.transform = '';
        panel.style.opacity = '1';
        panel.setAttribute('aria-hidden', 'true');
      }
    });

    isTransitioning = false;
    pendingCurrent = null;
    pendingTarget = null;
    updateHeaderState();
  }

  // ==========================================
      // ==========================================
    function initWorkParallaxAndServiceBridge() {
    initServiceToContact();
  }

  // ==========================================
  // SERVICES -> CONTACT (pre-selects Project Type)
  // The six service names match the <select name="project"> option labels
  // exactly; SERVICE_TO_PROJECT keeps the mapping explicit and falls back to a
  // whitespace-normalised label match if a label is ever tweaked.
  // ==========================================
  const SERVICE_TO_PROJECT = {
    'Custom Websites': 'Custom Websites',
    'UI / UX Design': 'UI/UX Design',
    'UI/UX Design': 'UI/UX Design',
    'Business Software': 'Business Software',
    'Brand & Visual Design': 'Brand & Visual Design',
    'Digital Marketing': 'Digital Marketing',
    'Website Redesign & Care': 'Website Redesign & Care',
    'Creative Consulting': 'Other',
    'Other': 'Other'
  };

  function normalizeLabel(text) {
    return String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();
  }

  function selectProjectType(service) {
    const select = contactForm && contactForm.querySelector('select[name="project"]');
    if (!select) return null;

    const wanted = normalizeLabel(SERVICE_TO_PROJECT[service] || service);
    const option = Array.from(select.options).find(opt =>
      normalizeLabel(opt.value || opt.textContent) === wanted ||
      normalizeLabel(opt.textContent) === wanted
    );
    if (!option) return null;

    select.value = option.value;       // real form state, submitted with the form
    option.selected = true;
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
    return select;
  }

  function revealProjectField(select) {
    const panel = panels[ids.indexOf('contact')];
    if (!panel || !select) return;

    const field = select.closest('label') || select;
    const panelRect = panel.getBoundingClientRect();
    const fieldRect = field.getBoundingClientRect();
    const headerClearance = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 72) + 24;
    // Keep the field comfortably in the upper part of the visible area.
    const topOffset = Math.max(headerClearance, panel.clientHeight * 0.3);
    const target = Math.max(0, panel.scrollTop + (fieldRect.top - panelRect.top) - topOffset);

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (lenis && !reduce) {
      lenis.scrollTo(target, { duration: 1.1 });
    } else {
      panel.scrollTo({ top: target, behavior: reduce ? 'auto' : 'smooth' });
    }

    field.classList.remove('is-prefilled');
    void field.offsetWidth;            // restart the highlight animation on repeat clicks
    field.classList.add('is-prefilled');
    setTimeout(() => field.classList.remove('is-prefilled'), 2200);

    try { select.focus({ preventScroll: true }); } catch (e) { select.focus(); }
  }

  function openContactForService(service) {
    const select = selectProjectType(service);   // set first: state is right even if the scroll is interrupted
    hasNavigatedFromHero = true;
    goToSection('contact', { historyMode: 'push' });

    // Wait for the panel slide to finish (and Lenis to re-attach), then scroll to the field.
    const started = Date.now();
    (function waitThenReveal() {
      if (isTransitioning && Date.now() - started < 2000) {
        setTimeout(waitThenReveal, 60);
        return;
      }
      setTimeout(() => revealProjectField(select), 60);
    })();
  }

  function initServiceToContact() {
    document.querySelectorAll('.service-card[data-project]').forEach(card => {
      const service = card.dataset.project;

      card.addEventListener('click', () => openContactForService(service));
      card.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openContactForService(service);
        }
      });
    });
  }

  // ==========================================

  function goToSection(to, options = {}) {
    const {
      historyMode = 'replace',
      hash = true
    } = options;

    const targetIndex =
      typeof to === 'number' ? to : ids.indexOf(to);

    if (
      targetIndex < 0 ||
      targetIndex >= ids.length ||
      !panels[targetIndex]
    ) {
      return;
    }

    if (
      currentIndex === targetIndex &&
      !isTransitioning &&
      panels[targetIndex].classList.contains('active')
    ) {
      return;
    }

    const targetId = ids[targetIndex];
    document.body.classList.remove('is-scrolled');
    delete document.body.dataset.headerTone;

    // First page load
    if (currentIndex === -1) {
      currentIndex = targetIndex;

      panels.forEach((panel, index) => {
        const active = index === targetIndex;

        panel.classList.toggle('active', active);
        panel.style.display = active ? 'block' : 'none';
        panel.style.visibility = active ? 'visible' : 'hidden';
        panel.style.transform = '';
        panel.style.opacity = '1';
        panel.style.transition = '';

        panel.setAttribute('aria-hidden', String(!active));

        if (active) {
          panel.scrollTop = 0;
          initLenis(panel);
        }
      });

      syncUI(targetIndex, { historyMode, hash });
      updateHeaderState();
      return;
    }

    // Complete previous animation before starting another
    if (isTransitioning) {
      finalizeTransition();
    }

    const currentPanel = panels[currentIndex];
    const targetPanel = panels[targetIndex];

    const isForward = targetIndex > currentIndex;

    currentIndex = targetIndex;

    syncUI(targetIndex, { historyMode, hash });

    // Instant transition fallback
    function instantSwitch() {
      destroyLenis();

      panels.forEach((panel, index) => {
        const active = index === targetIndex;

        panel.classList.toggle('active', active);
        panel.style.display = active ? 'block' : 'none';
        panel.style.visibility = active ? 'visible' : 'hidden';
        panel.style.transform = '';
        panel.style.opacity = '1';
        panel.style.transition = '';

        panel.setAttribute('aria-hidden', String(!active));

        if (active) {
          panel.scrollTop = 0;
          initLenis(panel);
        }
      });

      isTransitioning = false;
      pendingCurrent = null;
      pendingTarget = null;
      updateHeaderState();
    }

    if (!currentPanel || !targetPanel) {
      instantSwitch();
      return;
    }

    // Reduced motion accessibility
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      instantSwitch();
      return;
    }

    destroyLenis();

    isTransitioning = true;

    pendingCurrent = currentPanel;
    pendingTarget = targetPanel;

    const targetStart = isForward
      ? 'translateY(100%)'
      : 'translateY(-100%)';

    const currentEnd = isForward
      ? 'translateY(-100%)'
      : 'translateY(100%)';

    // Slide the next full-screen panel into place. Both panels remain opaque,
    // so the deck background is never exposed during navigation.
    targetPanel.classList.remove('active');
    targetPanel.style.display = 'block';
    targetPanel.style.visibility = 'visible';
    targetPanel.style.transition = 'none';
    targetPanel.style.opacity = '1';
    targetPanel.style.transform = isForward
      ? 'translate3d(0, 100%, 0)'
      : 'translate3d(0, -100%, 0)';
    targetPanel.style.zIndex = '3';
    targetPanel.scrollTop = 0;
    targetPanel.setAttribute('aria-hidden', 'false');

    currentPanel.style.display = 'block';
    currentPanel.style.visibility = 'visible';
    currentPanel.style.transition = 'none';
    currentPanel.style.opacity = '1';
    currentPanel.style.transform = 'translate3d(0, 0, 0)';
    currentPanel.style.zIndex = '2';

    void targetPanel.offsetHeight;
    void currentPanel.offsetHeight;

    const slideTransition =
      'transform 0.72s cubic-bezier(0.22, 1, 0.36, 1)';
    targetPanel.style.transition = slideTransition;
    currentPanel.style.transition = slideTransition;

    requestAnimationFrame(() => {
      targetPanel.style.transform = 'translate3d(0, 0, 0)';
      currentPanel.style.transform = isForward
        ? 'translate3d(0, -100%, 0)'
        : 'translate3d(0, 100%, 0)';
    });

    transitionTimeout = setTimeout(() => {
      finalizeTransition();
    }, 760);
  }

  // ==========================================
  // 6. NAVIGATION LINKS
  // ==========================================

  document.querySelectorAll('[data-section]:not(.marketplace-work-btn):not(.market-card)').forEach(element => {
    element.addEventListener('click', event => {
      event.preventDefault();

      const target = element.dataset.section;

      if (!ids.includes(target)) {
        return;
      }

      const targetIndex = ids.indexOf(target);

      // Already on this section (e.g. a footer nav link to the current
      // page): goToSection() would no-op and leave the old scroll position.
      // Reset the panel's own scroll to the top instead.
      if (
        currentIndex === targetIndex &&
        !isTransitioning &&
        panels[targetIndex] &&
        panels[targetIndex].classList.contains('active')
      ) {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (lenis && !reduce) {
          lenis.scrollTo(0, { duration: 0.8 });
        } else {
          panels[targetIndex].scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
        }
        return;
      }

      if (target !== 'hero') {
        hasNavigatedFromHero = true;
      } else {
        hasNavigatedFromHero = false;
      }

      // Save current panel scroll position before pushing new history entry
      if (currentIndex >= 0 && panels[currentIndex]) {
        const currentId = ids[currentIndex];
        const currentState = { sectionId: currentId, scrollTop: panels[currentIndex].scrollTop };
        try {
          history.replaceState(currentState, '', '#' + currentId);
          sessionStorage.setItem('cs_last_scroll_state', JSON.stringify(currentState));
        } catch (e) {}
      }

      goToSection(target, {
        historyMode: 'push'
      });
    });
  });

  // The hero's central EXPLORE CTA has its own explicit route so it always
  // uses the same panel-slide navigation as the header (without duplicate handlers).
  const heroWorkButton = document.querySelector('.marketplace-work-btn');
  if (heroWorkButton) {
    heroWorkButton.setAttribute('type', 'button');
    heroWorkButton.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();

      const aboutIndex = ids.indexOf('about');
      if (aboutIndex < 0) return;

      hasNavigatedFromHero = true;

      // If already on About, simply return to the top instead of replaying
      // a section transition against the same panel.
      if (currentIndex === aboutIndex && panels[aboutIndex].classList.contains('active')) {
        if (lenis) {
          lenis.scrollTo(0, { duration: 0.8 });
        } else {
          panels[aboutIndex].scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }

      goToSection('about', { historyMode: 'push' });
    });
  }

  // ==========================================
  // 7. NEXT SECTION BUTTONS (SCRAMBLE + LETTER PAINT STROKE)
  // ==========================================

  function initNextSectionTriggers() {
    const glyphs = '01#/<>$%_ABCXYZ';
    const buttons = document.querySelectorAll('.cs-next-trigger');
    if (!buttons.length) return;

    buttons.forEach(btn => {
      const codeEl = btn.querySelector('.tech-code-word');
      const wordEl = btn.querySelector('.brush-paint-word');
      if (!codeEl || !wordEl) return;

      // 1. Split Word 2 into individual animated letter spans
      const rawText = wordEl.dataset.paintWord || wordEl.textContent.trim();
      wordEl.innerHTML = rawText
        .split('')
        .map((char, i) => {
          if (char === ' ') return '<span style="display:inline-block;width:5px;">&nbsp;</span>';
          return `<span class="paint-char" style="--paint-delay: ${i * 0.045}s">${char}</span>`;
        })
        .join('');

      const originalCode = codeEl.dataset.text || 'EXPLORE';
      let isRunning = false;
      let loopTimer = null;
      let scrambleTimer = null;

      // 2. Play Sequence: Word 1 Scramble -> Word 2 Letter-by-Letter Paint Stroke
      function playPaintSequence(speedMultiplier = 1) {
        if (isRunning) return;
        isRunning = true;

        // Reset letters
        btn.classList.remove('is-brushing');
        void wordEl.offsetWidth; // Reflow to reset animation

        // Phase 1: Scramble Word 1
        let iteration = 0;
        clearInterval(scrambleTimer);
        const scrambleSpeed = 30 / speedMultiplier;

        scrambleTimer = setInterval(() => {
          codeEl.textContent = originalCode
            .split('')
            .map((_, index) => {
              if (index < iteration) return originalCode[index];
              return glyphs[Math.floor(Math.random() * glyphs.length)];
            })
            .join('');

          if (iteration >= originalCode.length) {
            clearInterval(scrambleTimer);
            codeEl.textContent = originalCode;

            // Phase 2: Paint Word 2 Letter-by-Letter
            const chars = wordEl.querySelectorAll('.paint-char');
            chars.forEach((c, idx) => {
              c.style.setProperty('--paint-delay', `${(idx * 0.045) / speedMultiplier}s`);
            });
            btn.classList.add('is-brushing');

            // Phase 3: Settle & Allow Next Cycle
            const totalSweepTime = (chars.length * 45 + 220) / speedMultiplier + 400;
            setTimeout(() => {
              isRunning = false;
            }, totalSweepTime);
          }
          iteration += 0.55 * speedMultiplier;
        }, scrambleSpeed);
      }

      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduceMotion) {
        wordEl.querySelectorAll('.paint-char').forEach(c => { c.style.clipPath = 'none'; });
      }

      // Automated idle attract loop when visible in viewport (skipped for reduced motion)
      function scheduleNextLoop() {
        if (reduceMotion) return;
        clearTimeout(loopTimer);
        loopTimer = setTimeout(() => {
          if (btn._isInView) {
            playPaintSequence(1);
          }
          scheduleNextLoop();
        }, 2800);
      }

      // Viewport Visibility Observer (Works on desktop & mobile)
      if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            btn._isInView = entry.isIntersecting;
            if (entry.isIntersecting && reduceMotion) return;
            if (entry.isIntersecting) {
              playPaintSequence(1);
              scheduleNextLoop();
            } else {
              clearTimeout(loopTimer);
              clearInterval(scrambleTimer);
              isRunning = false;
            }
          });
        }, { threshold: 0.35 });
        observer.observe(btn);
      } else {
        btn._isInView = true;
        scheduleNextLoop();
      }

      // User Hover / Direct Touch: Accelerate immediately
      btn.addEventListener('mouseenter', () => {
        if (reduceMotion) return;
        clearTimeout(loopTimer);
        playPaintSequence(1.6);
      });

      btn.addEventListener('touchstart', () => {
        if (reduceMotion) return;
        clearTimeout(loopTimer);
        playPaintSequence(1.6);
      }, { passive: true });

      btn.addEventListener('mouseleave', () => {
        scheduleNextLoop();
      });

      // Panel Transition Execution
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const target = btn.dataset.nextTarget;
        if (target && typeof goToSection === 'function') {
          if (!hasNavigatedFromHero && target !== 'hero') {
            hasNavigatedFromHero = true;
          } else if (target === 'hero') {
            hasNavigatedFromHero = false;
          }
          goToSection(target, { historyMode: 'push' });
        }
      });
    });
  }

  // Call on startup
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initNextSectionTriggers);
  } else {
    initNextSectionTriggers();
  }

  // ==========================================
  // 8. BROWSER BACK AND FORWARD
  // ==========================================

  window.addEventListener('popstate', (event) => {
    const hash = location.hash.slice(1);

    const target = ids.includes(hash)
      ? hash
      : 'hero';

    hasNavigatedFromHero = target !== 'hero';

    const savedScrollTop = event.state && typeof event.state.scrollTop === 'number'
      ? event.state.scrollTop
      : 0;

    goToSection(target, {
      hash: false
    });

    if (savedScrollTop > 0) {
      setTimeout(() => {
        const activePanel = panels[ids.indexOf(target)];
        if (activePanel) {
          if (lenis && typeof lenis.scrollTo === 'function') {
            lenis.scrollTo(savedScrollTop, { duration: 0.6 });
          } else {
            activePanel.scrollTo({ top: savedScrollTop, behavior: 'smooth' });
          }
        }
      }, 450);
    }
  });

  // ==========================================
  // 9. KEYBOARD NAVIGATION
  // ==========================================

  document.addEventListener('keydown', event => {
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.target.closest(
        'input, textarea, select, button, [contenteditable="true"]'
      )
    ) {
      return;
    }

    // Right arrow: next section
    if (event.key === 'ArrowRight') {
      event.preventDefault();

      if (currentIndex < ids.length - 1) {
        if (!hasNavigatedFromHero) {
          hasNavigatedFromHero = true;

          goToSection(currentIndex + 1, {
            historyMode: 'push'
          });
        } else {
          goToSection(currentIndex + 1);
        }
      }

      return;
    }

    // Left arrow: previous section
    if (event.key === 'ArrowLeft') {
      event.preventDefault();

      if (currentIndex > 0) {
        goToSection(currentIndex - 1);
      }

      return;
    }

    const panel = panels[currentIndex];

    if (!panel) {
      return;
    }

    // Down arrow / Page Down
    if (
      event.key === 'ArrowDown' ||
      event.key === 'PageDown'
    ) {
      const atBottom =
        Math.ceil(
          panel.scrollTop + panel.clientHeight
        ) >= panel.scrollHeight;

      if (atBottom && currentIndex < ids.length - 1) {
        event.preventDefault();

        if (!hasNavigatedFromHero) {
          hasNavigatedFromHero = true;

          goToSection(currentIndex + 1, {
            historyMode: 'push'
          });
        } else {
          goToSection(currentIndex + 1);
        }
      }

      return;
    }

    // Up arrow / Page Up
    if (
      event.key === 'ArrowUp' ||
      event.key === 'PageUp'
    ) {
      const atTop = panel.scrollTop <= 0;

      if (atTop && currentIndex > 0) {
        event.preventDefault();
        goToSection(currentIndex - 1);
      }
    }
  });

  // ==========================================
  // 9b. CONTACT FORM - email / WhatsApp hand-off
  const WHATSAPP_NUMBER = '918838566183';

  (function initContactForm() {
    if (!contactForm) return;
    const els = {
      name: document.getElementById('contactName'),
      email: document.getElementById('contactEmail'),
      mobile: document.getElementById('contactMobile'),
      project: document.getElementById('contactProject'),
      other: document.getElementById('contactProjectOther'),
      otherWrap: document.getElementById('contactProjectOtherWrap'),
      message: document.getElementById('contactMessage')
    };
    const errorEls = {
      name: document.getElementById('contactNameError'),
      email: document.getElementById('contactEmailError'),
      project: document.getElementById('contactProjectError'),
      other: document.getElementById('contactProjectOtherError'),
      message: document.getElementById('contactMessageError'),
      mobile: document.getElementById('contactMobileError')
    };
    const formNote = document.getElementById('formNote');
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const touched = {};
    const isOtherSelected = () => els.project.value === 'Other';
    function clearError(key) {
      if (!errorEls[key] || !els[key]) return;
      els[key].classList.remove('is-invalid');
      els[key].removeAttribute('aria-invalid');
      errorEls[key].textContent = '';
      errorEls[key].hidden = true;
    }
    function showError(key, message) {
      if (!errorEls[key] || !els[key]) return;
      els[key].classList.add('is-invalid');
      els[key].setAttribute('aria-invalid', 'true');
      errorEls[key].textContent = message;
      errorEls[key].hidden = false;
    }
    function validate(key) {
      const value = (els[key]?.value || '').trim();
      let message = '';
      if (key === 'name' && !value) message = 'Please enter your name.';
      if (key === 'email') message = !value ? 'Please enter your email address.' : (!emailPattern.test(value) ? 'Please enter a valid email address.' : '');
      if (key === 'project' && !value) message = 'Please select a project type.';
      if (key === 'other' && isOtherSelected() && !value) message = 'Please specify your project type.';
      if (key === 'message' && !value) message = 'Please tell us a little about your idea.';
      if (key === 'mobile' && value) {
        const digits = value.replace(/\D/g, '');
        if (digits.length < 7 || digits.length > 15) message = 'Enter a valid mobile number with country code, or leave it empty.';
      }
      message ? showError(key, message) : clearError(key);
      return !message;
    }
    function syncOtherField() {
      const other = isOtherSelected();
      els.otherWrap.hidden = !other;
      els.other.required = other;
      if (!other) { els.other.value = ''; clearError('other'); }
    }
    els.project.addEventListener('change', () => {
      const other = isOtherSelected();
      els.otherWrap.hidden = !other;
      els.other.required = other;
      if (!other) { els.other.value = ''; clearError('other'); }
      touched.project = true;
      validate('project');
    });
    ['name','email','other','message','mobile'].forEach(key => {
      els[key].addEventListener('blur', () => { touched[key] = true; validate(key); });
      els[key].addEventListener('input', () => { if (touched[key]) validate(key); });
    });
    els.message.addEventListener('input', () => {
      delete els.message.dataset.folderPrefill;
    });

    function formDetails() {
      const lines = [
        'Hello Code Sketcherz, I would like to discuss a project.',
        '',
        '*Name:* ' + els.name.value.trim(),
        '*Email:* ' + els.email.value.trim(),
        '*Mobile:* ' + (els.mobile.value.trim() || 'Not provided'),
        '*Project Type:* ' + els.project.value
      ];
      if (selectedHeroServices.length) {
        lines.push('*Selected Services:* ' + selectedHeroServices.map(s => s.label).join(', '));
      }
      if (isOtherSelected()) lines.push('*Custom Project Type:* ' + els.other.value.trim());
      const chip = contactForm.querySelector('.prompt-chip.is-selected');
      if (chip) lines.push('*Starting Point:* ' + chip.textContent.trim());
      lines.push('', '*Project Details:*', els.message.value.trim());
      return lines.join('\n');
    }
    contactForm.addEventListener('submit', event => {
      event.preventDefault();
      const keys = ['name','email','project','other','message','mobile'];
      keys.forEach(key => { touched[key] = true; });
      const invalid = keys.filter(key => !validate(key));
      const method = contactForm.querySelector('input[name="contactMethod"]:checked')?.value;
      if (!method) {
        if (formNote) formNote.textContent = 'Please choose Email or WhatsApp.';
        return;
      }
      if (invalid.length) {
        if (formNote) formNote.textContent = 'Please fix the highlighted fields and try again.';
        els[invalid[0]].focus();
        return;
      }
      const details = formDetails();
      if (method === 'email') {
        const subject = 'New Project Enquiry - Code Sketcherz';
        const mailto = 'mailto:codesketcherz26@gmail.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(details);
        window.location.href = mailto;
        if (formNote) formNote.textContent = 'Your email app is opening with the enquiry prefilled. Please review and send it there.';
      } else {
        const url = 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(details);
        const win = window.open(url, '_blank');
        if (win) { try { win.opener = null; } catch (_) {} }
        if (formNote) formNote.textContent = 'WhatsApp is opening with your message ready. Press Send there to deliver it.';
      }
    });

    // Contact-card WhatsApp link: carry over the typed message when there is one.
    const whatsappLink = document.getElementById('contactWhatsappBtn');
    if (whatsappLink) {
      whatsappLink.addEventListener('click', () => {
        const name = els.name.value.trim();
        const message = els.message.value.trim();
        if (!message) { whatsappLink.setAttribute('href', 'https://wa.me/' + WHATSAPP_NUMBER); return; }
        const text = encodeURIComponent((name ? 'Hi, I\'m ' + name + '. ' : '') + message);
        whatsappLink.setAttribute('href', 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + text);
      });
    }

    const methodInputs = Array.from(contactForm.querySelectorAll('input[name="contactMethod"]'));
    function syncMethodPills() {
      methodInputs.forEach(input => {
        const option = input.closest('.contact-method-option');
        if (!option) return;
        const active = input.checked;
        option.classList.toggle('is-active', active);
        option.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    }
    methodInputs.forEach(input => {
      input.addEventListener('change', syncMethodPills);
    });
    syncMethodPills();

    syncOtherField();
  })();

  // ==========================================
  // 10.5. THEME SYSTEM (LIGHT & DARK MODE)
  // ==========================================

  function initTheme() {
    const toggleBtn = document.getElementById('themeToggle');
    if (!toggleBtn) return;

    const modeIcon = toggleBtn.querySelector('.mode-icon');

    function updateButtonUI(theme) {
      const themeColor = document.querySelector('meta[name="theme-color"]');
      if (themeColor) {
        themeColor.setAttribute('content', theme === 'light' ? '#f7f6f2' : '#171717');
      }
      if (modeIcon) {
        modeIcon.textContent = theme === 'dark' ? '\uD83C\uDF19' : '\u2600';
      }
      toggleBtn.setAttribute('aria-label', 'Switch to ' + (theme === 'dark' ? 'light' : 'dark') + ' mode');
      toggleBtn.setAttribute('title', 'Switch to ' + (theme === 'dark' ? 'light' : 'dark') + ' mode');
    }

    const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    updateButtonUI(currentTheme);

    toggleBtn.addEventListener('click', () => {
      const active = document.documentElement.getAttribute('data-theme') || 'dark';
      const next = active === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try {
        localStorage.setItem('theme', next);
      } catch (err) {
        console.warn('localStorage theme save error:', err);
      }
      updateButtonUI(next);
      updateHeaderState();
    });

    if (window.matchMedia) {
      const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
      const applySystemTheme = (e) => {
        let hasSavedTheme = false;
        try {
          const saved = localStorage.getItem('theme') || localStorage.getItem('cs-theme');
          hasSavedTheme = saved === 'dark' || saved === 'light';
        } catch (err) {
          // Storage can be unavailable in private or restricted browsing modes.
        }
        if (!hasSavedTheme) {
          const sysTheme = e.matches ? 'dark' : 'light';
          document.documentElement.setAttribute('data-theme', sysTheme);
          updateButtonUI(sysTheme);
        }
      };
      if (typeof systemTheme.addEventListener === 'function') {
        systemTheme.addEventListener('change', applySystemTheme);
      } else if (typeof systemTheme.addListener === 'function') {
        systemTheme.addListener(applySystemTheme);
      }
    }
  }

  initTheme();

  // ==========================================
  // 10.6. FOOTER INTERACTION (SMOOTH BACK TO TOP)
  // ==========================================

  function initFooter() {
    document.querySelectorAll('.footer-back-to-top').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const activePanel = document.querySelector('.panel.active');
        if (activePanel) {
          if (typeof lenis !== 'undefined' && lenis) {
            try {
              lenis.scrollTo(0, { duration: 1.2 });
            } catch (err) {
              activePanel.scrollTo({ top: 0, behavior: 'smooth' });
            }
          } else {
            activePanel.scrollTo({ top: 0, behavior: 'smooth' });
          }
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    });
  }

  initFooter();

  // ==========================================
  // 10.65. HERO SERVICE DROP FOLDER -> CONTACT BRIDGE
  // ==========================================

  const selectedHeroServices = [];
  const heroFolderEl = document.getElementById('heroProjectFolder');
  const heroFolderCount = document.getElementById('heroFolderCount');
  const heroFolderStack = document.getElementById('heroFolderStack');
  const heroPocketEmpty = document.getElementById('heroPocketEmpty');
  const heroPocketFilled = document.getElementById('heroPocketFilled');
  const heroPocketStatus = document.getElementById('heroPocketStatus');
  const heroFolderCta = document.getElementById('heroFolderCta');
  const contactAttachedWrap = document.getElementById('contactAttachedServices');
  const contactAttachedChips = document.getElementById('contactAttachedChips');
  const stickerRestoreMap = new Map();
  const stickerPullMap = new Map();
  let folderPulseTimer = null;

  function renderHeroFolderUI() {
    const count = selectedHeroServices.length;
    const hasItems = count > 0;
    if (heroFolderEl) {
      heroFolderEl.classList.toggle('is-has-items', hasItems);
    }
    if (heroFolderCount) {
      heroFolderCount.textContent = String(count);
      heroFolderCount.hidden = !hasItems;
    }
    if (heroPocketEmpty) {
      heroPocketEmpty.hidden = hasItems;
    }
    if (heroPocketFilled) {
      heroPocketFilled.hidden = !hasItems;
    }
    if (heroPocketStatus) {
      heroPocketStatus.textContent = count === 1 ? 'service collected' : 'services collected';
    }
    if (heroFolderStack) {
      heroFolderStack.innerHTML = '';
      heroFolderStack.dataset.count = String(count);
      const validItems = selectedHeroServices.filter(item => Boolean(item.imgSrc));
      const frontLimit = 4;
      const frontItems = validItems.slice(0, frontLimit);
      const backItems = validItems.slice(frontLimit);
      heroFolderStack.dataset.tiered = backItems.length > 0 ? 'true' : 'false';
      heroFolderStack.hidden = !hasItems;

      function buildMiniCard(item, tier, backIndex, backCount) {
        const mini = document.createElement('button');
        mini.type = 'button';
        mini.className = 'hero-folder-mini-card';
        mini.dataset.tier = tier;
        mini.title = 'Drag or tap to pull ' + item.label + ' back to hero';
        mini.setAttribute('aria-label', 'Pull ' + item.label + ' out of folder');
        if (tier === 'back' && backCount > 4 && backIndex > 0) {
          const tighten = Math.min(48, 28 + (backCount - 4) * 5);
          mini.style.marginLeft = -tighten + 'px';
        }
        const thumb = document.createElement('img');
        thumb.src = item.imgSrc;
        thumb.alt = item.label;
        thumb.loading = 'eager';
        thumb.decoding = 'sync';
        thumb.draggable = false;
        mini.appendChild(thumb);

        mini.addEventListener('pointerdown', ev => {
          if (ev.pointerType === 'mouse' && ev.button !== 0) return;
          ev.preventDefault();
          ev.stopPropagation();
          const miniRect = mini.getBoundingClientRect();
          const pullFn = stickerPullMap.get(item.project);
          if (typeof pullFn === 'function') {
            removeHeroService(item.project, { skipRestore: true });
            pullFn(ev, miniRect);
          } else {
            removeHeroService(item.project);
          }
        });
        mini.addEventListener('keydown', ev => {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            ev.stopPropagation();
            removeHeroService(item.project);
          }
        });
        return mini;
      }

      if (backItems.length > 0) {
        const backRow = document.createElement('div');
        backRow.className = 'hero-folder-row hero-folder-row--back';
        backRow.dataset.rowCount = String(Math.min(backItems.length, 4));
        backItems.forEach((item, idx) => {
          backRow.appendChild(buildMiniCard(item, 'back', idx, backItems.length));
        });
        heroFolderStack.appendChild(backRow);
      }

      if (frontItems.length > 0) {
        const frontRow = document.createElement('div');
        frontRow.className = 'hero-folder-row hero-folder-row--front';
        frontRow.dataset.rowCount = String(frontItems.length);
        frontItems.forEach((item, idx) => {
          frontRow.appendChild(buildMiniCard(item, 'front', idx, frontItems.length));
        });
        heroFolderStack.appendChild(frontRow);
      }
    }
    if (contactAttachedWrap && contactAttachedChips) {
      contactAttachedChips.innerHTML = '';
      contactAttachedWrap.hidden = !hasItems;
      selectedHeroServices.forEach(item => {
        const chip = document.createElement('span');
        chip.className = 'contact-attached-chip';
        const text = document.createElement('span');
        text.textContent = item.label;
        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'contact-attached-remove';
        rm.setAttribute('aria-label', 'Remove ' + item.label);
        rm.textContent = '×';
        rm.addEventListener('click', ev => {
          ev.preventDefault();
          ev.stopPropagation();
          removeHeroService(item.project);
        });
        chip.appendChild(text);
        chip.appendChild(rm);
        contactAttachedChips.appendChild(chip);
      });
    }
  }

  function syncFolderPrefillToForm() {
    const messageEl = document.getElementById('contactMessage');
    if (selectedHeroServices.length > 0) {
      selectProjectType(selectedHeroServices[0].project);
      if (messageEl && (!messageEl.value.trim() || messageEl.dataset.folderPrefill === 'true')) {
        messageEl.value = 'Hi Code Sketcherz, I am interested in: ' + selectedHeroServices.map(s => s.label).join(', ') + '.';
        messageEl.dataset.folderPrefill = 'true';
        messageEl.dispatchEvent(new Event('input', { bubbles: true }));
      }
    } else if (messageEl && messageEl.dataset.folderPrefill === 'true') {
      messageEl.value = '';
      delete messageEl.dataset.folderPrefill;
      messageEl.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  function addHeroService(project, label, imgSrc, restoreFn, pullOutFn) {
    const cleanProject = String(project || '').trim();
    const cleanLabel = String(label || (cleanProject === 'Other' ? 'Creative Consulting' : cleanProject)).trim();
    if (!cleanProject && !cleanLabel) return;
    const key = cleanProject || cleanLabel;
    if (typeof restoreFn === 'function') {
      stickerRestoreMap.set(key, restoreFn);
    }
    if (typeof pullOutFn === 'function') {
      stickerPullMap.set(key, pullOutFn);
    }
    if (!selectedHeroServices.some(s => s.project === key)) {
      selectedHeroServices.push({ project: key, label: cleanLabel, imgSrc: imgSrc || '' });
    }
    renderHeroFolderUI();
    syncFolderPrefillToForm();

    if (heroFolderEl) {
      heroFolderEl.classList.remove('is-dropped-pulse');
      void heroFolderEl.offsetWidth;
      heroFolderEl.classList.add('is-dropped-pulse');
      clearTimeout(folderPulseTimer);
      folderPulseTimer = setTimeout(() => {
        heroFolderEl.classList.remove('is-dropped-pulse');
      }, 240);
    }
  }

  function removeHeroService(projectKey, options) {
    const idx = selectedHeroServices.findIndex(s => s.project === projectKey);
    if (idx === -1) return;
    selectedHeroServices.splice(idx, 1);
    const skipRestore = options && options.skipRestore;
    const restoreFn = stickerRestoreMap.get(projectKey);
    stickerRestoreMap.delete(projectKey);
    stickerPullMap.delete(projectKey);
    if (!skipRestore && typeof restoreFn === 'function') {
      restoreFn();
    }
    renderHeroFolderUI();
    syncFolderPrefillToForm();
  }

  function openContactFromHeroFolder() {
    if (selectedHeroServices.length > 0) {
      syncFolderPrefillToForm();
    }
    hasNavigatedFromHero = true;
    goToSection('contact', { historyMode: 'push' });

    const contactPanel = panels[ids.indexOf('contact')];
    const formTarget = document.getElementById('contactForm');
    if (!contactPanel || !formTarget) return;

    const started = Date.now();
    (function waitThenScrollToForm() {
      if (isTransitioning && Date.now() - started < 2000) {
        setTimeout(waitThenScrollToForm, 60);
        return;
      }
      setTimeout(() => {
        const panelRect = contactPanel.getBoundingClientRect();
        const formRect = formTarget.getBoundingClientRect();
        const headerClearance = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 72) + 20;
        const targetTop = Math.max(0, contactPanel.scrollTop + (formRect.top - panelRect.top) - headerClearance);
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (lenis && !reduce) {
          lenis.scrollTo(targetTop, { duration: 1.0 });
        } else {
          contactPanel.scrollTo({ top: targetTop, behavior: reduce ? 'auto' : 'smooth' });
        }
      }, 60);
    })();
  }

  if (heroFolderEl) {
    heroFolderEl.addEventListener('click', event => {
      if (event.target.closest('.hero-folder-mini-card, .hero-folder-cta, .hero-pocket-empty')) return;
      event.preventDefault();
      openContactFromHeroFolder();
    });
  }
  if (heroPocketEmpty) {
    heroPocketEmpty.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      openContactFromHeroFolder();
    });
  }
  if (heroFolderCta) {
    heroFolderCta.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      openContactFromHeroFolder();
    });
  }

  renderHeroFolderUI();

  // ==========================================
  // 10.7. HERO WEBGL PEELABLE STICKERS
  // ==========================================

  function initHeroStickers() {
    const cards = Array.from(document.querySelectorAll('.marketplace-collage .market-card'));
    if (!cards.length) return;

    const reduceMotionQuery = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduceMotionQuery && reduceMotionQuery.matches) {
      cards.forEach(card => {
        card.addEventListener('click', event => {
          event.preventDefault();
          event.stopPropagation();
        });
      });
      return;
    }

    const RENDER_SCALE = 2;
    const PAD_BASE = 72;
    const REST_SCALE = 0.88;
    const HOVER_SCALE = 0.90;
    const LIFT_SCALE = 1.12;
    const MID_FALL_SCALE = 0.96;
    const FALL_DURATION = 0.62;
    const PASTE_DURATION = 0.30;
    const ABSORB_DURATION = 0.24;
    const DRAG_TILT_SENSITIVITY = 0.35;
    const maxTilt = 4;
    const DRAG_TILT_SMOOTHING = 0.1;
    const SWING_MAX = 10;
    const ANIM_SPEED = 3.1;
    const ELEVATION_INTERNAL_MAX = 0.3;
    const SHEEN_TILT_SHIFT = 0.05;
    const SHEEN_TILT_DEADZONE = 0.035;

    const VERT_SRC = [
      'attribute vec2 aPos;',
      'uniform float uPeel;',
      'uniform float uLift;',
      'uniform float uPeelAngle;',
      'uniform float uPasting;',
      'uniform float uHovering;',
      'uniform vec2 uScale;',
      'uniform vec2 uRestScale;',
      'uniform float uPinScale;',
      'uniform float uElevation;',
      'uniform vec2 uGrabUV;',
      'uniform float uHeld;',
      'uniform vec2 uAirDrag;',
      'uniform float uTime;',
      'uniform float uFlutterAmt;',
      'uniform float uCup;',
      'varying vec2 vUv;',
      'varying float vHi;',
      'varying float vSh;',
      'void main() {',
      '  vec2 aUV = aPos;',
      '  vUv = aUV;',
      '  vec2 center = aPos - 0.5;',
      '  vec2 dir = vec2(cos(uPeelAngle), -sin(uPeelAngle));',
      '  float proj = dot(center, -dir) + 0.5;',
      '  float peelLine = -0.3 + uPeel * 2.0;',
      '  float rampWidth = 0.6;',
      '  float curveAmount = uPasting > 0.5 ? 0.16 : (uHovering > 0.5 ? 0.16 : 0.12);',
      '  float t = clamp((peelLine - proj) / rampWidth, 0.0, 1.0);',
      '  float smoothT = t * t * (3.0 - 2.0 * t);',
      '  float crease = sin(smoothT * 3.14159265);',
      '  vec3 p = vec3(center * 2.0, 0.0);',
      '  p.xy -= dir * (crease * curveAmount * 0.85);',
      '  p.y += crease * curveAmount * 0.7 + (smoothT * 0.04 + uElevation * 0.12) * uLift;',
      '  float foldShade = 0.0;',
      '  if (uHeld > 0.0) {',
      '    float dist = clamp(length(aUV - uGrabUV) / 1.414, 0.0, 1.0);',
      '    float thin = smoothstep(0.0, 0.95, dist) * pow(dist, 0.72) * uHeld;',
      '    p.y -= thin * 0.56;',
      '    p.x += (uGrabUV.x - aUV.x) * thin * 0.25;',
      '    float bowZ = sin(dist * 3.14159) * thin * 0.14;',
      '    p.z -= bowZ;',
      '    p.x -= uAirDrag.x * thin * 0.68;',
      '    p.y += uAirDrag.y * thin * 0.50;',
      '    p.z += abs(uAirDrag.x) * thin * 0.12;',
      '    float pleat = sin((aUV.x - uGrabUV.x) * 6.0 - uAirDrag.x * 2.8) * thin * (0.045 + clamp(length(uAirDrag), 0.0, 1.0) * 0.085);',
      '    p.z += pleat;',
      '    foldShade = pleat - bowZ * 0.30;',
      '    float windMag = clamp(length(uAirDrag), 0.0, 1.0);',
      '    float flutter = sin(uTime * 5.2 - dist * 4.5) * thin * (0.006 + windMag * 0.048) * uFlutterAmt;',
      '    p.x += flutter;',
      '    p.y += flutter * 0.30;',
      '  }',
      '  if (uCup > 0.0) {',
      '    vec2 fromCenter = aUV - vec2(0.5);',
      '    float r2 = clamp(dot(fromCenter, fromCenter) * 2.0, 0.0, 1.0);',
      '    p.z += r2 * uCup * 0.24;',
      '    p.xy -= fromCenter * r2 * uCup * 0.14;',
      '    foldShade += r2 * uCup * 0.16;',
      '  }',
      '  vec2 grabP = (uGrabUV - 0.5) * 2.0;',
      '  vec2 pinOrigin = grabP * step(0.5, uPinScale);',
      '  float elevScale = 1.0 + 0.15 * uElevation;',
      '  vec2 scaledXY = pinOrigin * uRestScale + (p.xy - pinOrigin) * (uScale * elevScale);',
      '  float persp = 1.0 / (1.0 - clamp(p.z, -0.5, 0.5) * 0.45);',
      '  vec2 finalXY = pinOrigin * uRestScale + (scaledXY - pinOrigin * uRestScale) * persp;',
      '  vHi = crease * (uPasting > 0.5 ? 0.42 : 0.80) + max(0.0, foldShade) * 1.15;',
      '  vSh = pow(crease, 1.5) * (uPasting > 0.5 ? 0.18 : 0.35) + max(0.0, -foldShade) * 1.35;',
      '  gl_Position = vec4(finalXY, clamp(-p.z * 0.5, -0.8, 0.8), 1.0);',
      '}'
    ].join('\n');

    const FRAG_SRC = [
      'precision mediump float;',
      'uniform sampler2D uTex;',
      'uniform vec2 uTilt;',
      'uniform float uSheenStrength;',
      'uniform float uSheenTiltShift;',
      'uniform float uSheenTiltDeadzone;',
      'uniform float uMaxTiltDeg;',
      'uniform vec3 uSheenColor;',
      'varying vec2 vUv;',
      'varying float vHi;',
      'varying float vSh;',
      'void main() {',
      '  vec4 tex = texture2D(uTex, vUv);',
      '  if (tex.a < 0.004) discard;',
      '  vec2 normTilt = uTilt / max(uMaxTiltDeg, 1.0);',
      '  float tiltMag = length(normTilt);',
      '  float sheenGate = smoothstep(uSheenTiltDeadzone, uSheenTiltDeadzone + 0.12, tiltMag);',
      '  vec2 sheenDir = normalize(vec2(0.75, 0.66));',
      '  float shift = dot(uTilt, sheenDir) * uSheenTiltShift;',
      '  float bandPos = dot(vUv - 0.5, sheenDir) - shift * 0.5;',
      '  float sheenBand = exp(-bandPos * bandPos * 18.0);',
      '  float sheen = sheenBand * uSheenStrength * sheenGate;',
      '  float hiW = clamp(vHi, 0.0, 1.0) * 0.28;',
      '  vec3 color = tex.rgb;',
      '  color *= (1.0 - clamp(vSh, 0.0, 0.65));',
      '  color += uSheenColor * (sheen * 0.5 + hiW);',
      '  gl_FragColor = vec4(clamp(color, 0.0, 1.0), tex.a);',
      '}'
    ].join('\n');

    const SEGMENTS = 40;
    const vertPositions = new Float32Array((SEGMENTS + 1) * (SEGMENTS + 1) * 2);
    let vPtr = 0;
    for (let r = 0; r <= SEGMENTS; r++) {
      for (let c = 0; c <= SEGMENTS; c++) {
        vertPositions[vPtr++] = c / SEGMENTS;
        vertPositions[vPtr++] = r / SEGMENTS;
      }
    }
    const meshIndices = new Uint16Array(SEGMENTS * SEGMENTS * 6);
    let iPtr = 0;
    for (let r = 0; r < SEGMENTS; r++) {
      for (let c = 0; c < SEGMENTS; c++) {
        const i0 = r * (SEGMENTS + 1) + c;
        const i1 = i0 + 1;
        const i2 = i0 + (SEGMENTS + 1);
        const i3 = i2 + 1;
        meshIndices[iPtr++] = i0;
        meshIndices[iPtr++] = i1;
        meshIndices[iPtr++] = i2;
        meshIndices[iPtr++] = i1;
        meshIndices[iPtr++] = i3;
        meshIndices[iPtr++] = i2;
      }
    }

    function compileShader(gl, type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const msg = gl.getShaderInfoLog(shader) || 'Shader compile failed';
        gl.deleteShader(shader);
        throw new Error(msg);
      }
      return shader;
    }

    function createProgram(gl) {
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        const msg = gl.getProgramInfoLog(prog) || 'Program link failed';
        gl.deleteProgram(prog);
        throw new Error(msg);
      }
      return prog;
    }

    function clamp(val, min, max) {
      return Math.max(min, Math.min(max, val));
    }

    function smoothstep01(t) {
      const x = clamp(t, 0, 1);
      return x * x * (3 - 2 * x);
    }

    function boostVelocity(rawPxPerFrame) {
      const scaled = (rawPxPerFrame / 18) * 2.6;
      return Math.sign(scaled) * Math.min(1.0, Math.pow(Math.abs(scaled), 0.72));
    }

    let topZ = 1000;
    const stickerStates = [];

    function getHeroDragBounds(cardEl, parentRect) {
      const heroEl = document.getElementById('hero') || cardEl.offsetParent || document.body;
      const heroInnerEl = heroEl.querySelector('.hero-inner') || heroEl;
      const heroRect = heroEl.getBoundingClientRect();
      const innerRect = heroInnerEl.getBoundingClientRect();
      const cardW = cardEl.offsetWidth || 80;
      const cardH = cardEl.offsetHeight || 88;
      const halfW = cardW * 0.5;
      const halfH = cardH * 0.5;
      const pad = 6;
      const winW = window.innerWidth || heroRect.right;
      const winH = window.innerHeight || heroRect.bottom;

      const viewLeft = Math.max(heroRect.left, innerRect.left, 0);
      const viewRight = Math.min(heroRect.right, innerRect.right, winW);
      const rawTop = Math.max(heroRect.top, innerRect.top, 0);

      const headerH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 0;
      const headerSafeTop = heroRect.top + headerH;

      const footerEl = heroEl.querySelector('.hero-footer');
      const footerTop = footerEl ? footerEl.getBoundingClientRect().top : heroRect.bottom;
      const safeBottom = Math.min(heroRect.bottom, footerTop > heroRect.top ? footerTop : heroRect.bottom, winH);
      const viewTop = headerSafeTop + cardH + pad * 2 < safeBottom ? Math.max(rawTop, headerSafeTop) : rawTop;

      const minCenterX = viewLeft + halfW + pad;
      const maxCenterX = viewRight - halfW - pad;
      const minCenterY = viewTop + halfH + pad;
      const maxCenterY = safeBottom - halfH - pad;

      const minLeft = (maxCenterX >= minCenterX ? minCenterX : (viewLeft + viewRight) * 0.5) - parentRect.left - halfW;
      const maxLeft = (maxCenterX >= minCenterX ? maxCenterX : (viewLeft + viewRight) * 0.5) - parentRect.left - halfW;
      const minTop = (maxCenterY >= minCenterY ? minCenterY : (viewTop + safeBottom) * 0.5) - parentRect.top - halfH;
      const maxTop = (maxCenterY >= minCenterY ? maxCenterY : (viewTop + safeBottom) * 0.5) - parentRect.top - halfH;

      return { viewLeft, viewRight, viewTop, safeBottom, minLeft, maxLeft, minTop, maxTop, halfW, halfH };
    }

    function clampStickerCoords(rawLeft, rawTop, cardEl, parentRect) {
      const b = getHeroDragBounds(cardEl, parentRect);
      const left = clamp(rawLeft, b.minLeft, b.maxLeft);
      const top = clamp(rawTop, b.minTop, b.maxTop);
      return {
        left,
        top,
        bounds: b,
        wasClamped: Math.abs(left - rawLeft) > 0.5 || Math.abs(top - rawTop) > 0.5
      };
    }

    function isOverHeroFolder(clientX, clientY, state) {
      if (!heroFolderEl) return false;
      const fr = heroFolderEl.getBoundingClientRect();
      if (!fr.width || !fr.height) return false;
      const pad = 16;
      const topPad = 24;
      if (
        clientX >= fr.left - pad &&
        clientX <= fr.right + pad &&
        clientY >= fr.top - topPad &&
        clientY <= fr.bottom + pad
      ) {
        return true;
      }
      const sr = state.art.getBoundingClientRect();
      const overlapX = Math.max(0, Math.min(sr.right, fr.right) - Math.max(sr.left, fr.left));
      const overlapY = Math.max(0, Math.min(sr.bottom, fr.bottom) - Math.max(sr.top, fr.top));
      return overlapX > sr.width * 0.24 && overlapY > sr.height * 0.20;
    }

    function resizeSticker(state) {
      if (!state.gl) return false;
      const artW = state.art.clientWidth;
      const artH = state.art.clientHeight;
      if (!artW || !artH) return false;

      const maxDim = Math.max(artW, artH);
      const pad = Math.round(PAD_BASE + maxDim * 0.72);
      const canvasCssW = artW + pad * 2;
      const canvasCssH = artH + pad * 2;
      state.canvas.style.left = -pad + 'px';
      state.canvas.style.top = -pad + 'px';
      state.canvas.style.width = canvasCssW + 'px';
      state.canvas.style.height = canvasCssH + 'px';

      const pxW = Math.round(canvasCssW * RENDER_SCALE);
      const pxH = Math.round(canvasCssH * RENDER_SCALE);
      if (state.canvas.width !== pxW || state.canvas.height !== pxH) {
        state.canvas.width = pxW;
        state.canvas.height = pxH;
      }
      state.gl.viewport(0, 0, pxW, pxH);

      const nw = state.img.naturalWidth || artW;
      const nh = state.img.naturalHeight || artH;
      const imgAspect = nw / nh;
      const artAspect = artW / artH;
      let fitW;
      let fitH;
      if (artAspect > imgAspect) {
        fitH = artH;
        fitW = artH * imgAspect;
      } else {
        fitW = artW;
        fitH = artW / imgAspect;
      }
      const visW = fitW * 1.15;
      const visH = fitH * 1.15;
      state.baseScale[0] = visW / canvasCssW;
      state.baseScale[1] = visH / canvasCssH;
      return true;
    }

    function drawSticker(state) {
      const gl = state.gl;
      if (!gl || !state.texReady) return;
      if (!state.baseScale[0] || !state.baseScale[1]) {
        if (!resizeSticker(state)) return;
      }

      if (state.art.dataset.glReady !== 'true') {
        state.art.dataset.glReady = 'true';
      }

      const s = smoothstep01(state.lift);
      const dragWeight = state.held || state.falling || state.sticking || state.absorbing ? smoothstep01(Math.max(state.lift, state.uHeld, state.cup * 0.45)) : 0;
      const hoverWeight = state.held || state.falling || state.sticking || state.absorbing ? Math.max(smoothstep01(state.peel / 0.45), dragWeight) : smoothstep01(state.peel / 0.45);
      const elevation = s * ELEVATION_INTERNAL_MAX;
      const pinScale = state.held || state.falling || state.sticking || state.absorbing || state.uHeld > 0.01 ? 1.0 : 0.0;
      const isHoverCurl = !state.held && !state.falling && !state.sticking && !state.absorbing && (state.hovered || state.peel > 0.001) ? 1.0 : 0.0;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(state.program);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, state.texture);
      gl.uniform1i(state.u.uTex, 0);
      gl.uniform1f(state.u.uPeel, state.peel);
      gl.uniform1f(state.u.uLift, state.lift);
      gl.uniform1f(state.u.uPeelAngle, state.peelAngle);
      gl.uniform1f(state.u.uPasting, state.pasting);
      gl.uniform1f(state.u.uHovering, isHoverCurl);
      gl.uniform2f(
        state.u.uScale,
        state.baseScale[0] * state.displayScale,
        state.baseScale[1] * state.displayScale
      );
      gl.uniform2f(
        state.u.uRestScale,
        state.baseScale[0] * REST_SCALE,
        state.baseScale[1] * REST_SCALE
      );
      gl.uniform1f(state.u.uPinScale, pinScale);
      gl.uniform1f(state.u.uElevation, elevation);
      gl.uniform2f(state.u.uGrabUV, state.grabUV[0], state.grabUV[1]);
      gl.uniform1f(state.u.uHeld, state.uHeld);
      gl.uniform2f(state.u.uAirDrag, state.airX, state.airY);
      gl.uniform1f(state.u.uTime, state.elapsedTime);
      gl.uniform1f(state.u.uFlutterAmt, state.held ? 1.0 : 0.0);
      gl.uniform1f(state.u.uCup, state.cup);
      gl.uniform2f(state.u.uTilt, state.dragTiltY, state.dragTiltX);
      gl.uniform1f(state.u.uSheenStrength, state.sheenStrength);
      gl.uniform1f(state.u.uSheenTiltShift, SHEEN_TILT_SHIFT);
      gl.uniform1f(state.u.uSheenTiltDeadzone, SHEEN_TILT_DEADZONE);
      gl.uniform1f(state.u.uMaxTiltDeg, maxTilt);
      gl.uniform3f(state.u.uSheenColor, 1.0, 1.0, 1.0);

      gl.drawElements(gl.TRIANGLES, meshIndices.length, gl.UNSIGNED_SHORT, 0);

      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      const restY = isLight ? 3 : 2;
      const hoverY = isLight ? 10 : 9;
      const liftY = isLight ? 28 : 24;
      const restBlur = isLight ? 6 : 5;
      const hoverBlur = isLight ? 18 : 16;
      const liftBlur = isLight ? 38 : 34;
      const restAlpha = isLight ? 0.22 : 0.35;
      const hoverAlpha = isLight ? 0.26 : 0.44;
      const liftAlpha = isLight ? 0.40 : 0.60;

      const hoverOffsetScale = hoverWeight * (1 - dragWeight);
      const fallShadowX = state.falling ? state.fallShadowX : 0;
      const shX = -Math.cos(state.peelAngle) * 3.0 * hoverOffsetScale + fallShadowX;
      const hoverDirY = -Math.sin(state.peelAngle) * 2.0 * hoverOffsetScale;

      const baseY = restY + (hoverY - restY) * hoverWeight;
      const baseBlur = restBlur + (hoverBlur - restBlur) * hoverWeight;
      const baseAlpha = restAlpha + (hoverAlpha - restAlpha) * hoverWeight;

      const shY = baseY + (liftY - baseY) * dragWeight + hoverDirY;
      const shBlur = baseBlur + (liftBlur - baseBlur) * dragWeight;
      const shAlpha = baseAlpha + (liftAlpha - baseAlpha) * dragWeight;
      state.canvas.style.filter =
        'drop-shadow(' +
        shX.toFixed(2) +
        'px ' +
        shY.toFixed(2) +
        'px ' +
        shBlur.toFixed(2) +
        'px rgba(0, 0, 0, ' +
        shAlpha.toFixed(3) +
        '))';
    }

    function stepSticker(state, now) {
      const dt = Math.min(Math.max((now - state.lastFrameTime) / 1000, 0.001), 0.05);
      state.lastFrameTime = now;
      state.elapsedTime += dt;

      if (state.held) {
        state.uHeld += (1.0 - state.uHeld) * 0.24;
        state.cup += (0 - state.cup) * 0.25;
        state.displayScale += (LIFT_SCALE - state.displayScale) * 0.24;
        state.sheenStrength += (0.26 - state.sheenStrength) * 0.22;

        // Responsive air-lag follower so even slow-to-moderate drag clearly bends the tail
        state.airX += (state.velX - state.airX) * 0.28;
        state.airY += (state.velY - state.airY) * 0.28;

        const targetSwing = clamp(-state.rawVx * 0.35, -SWING_MAX, SWING_MAX);
        state.swingAngle += (targetSwing - state.swingAngle) * 0.16;

        if (state.peeling) {
          state.peel = Math.min(1, state.peel + dt * ANIM_SPEED);
          state.lift = Math.min(1, state.lift + dt * ANIM_SPEED);
          if (state.peel >= 1) {
            state.peeling = false;
          }
        }
        state.dragTiltX += (state.targetTiltX - state.dragTiltX) * DRAG_TILT_SMOOTHING;
        state.dragTiltY += (state.targetTiltY - state.dragTiltY) * DRAG_TILT_SMOOTHING;
        state.targetTiltX *= 0.88;
        state.targetTiltY *= 0.88;
        state.velX *= 0.85;
        state.velY *= 0.85;
        state.rawVx *= 0.85;
      } else if (state.absorbing) {
        // Consume dropped sticker smoothly into the folder tray and hide it from hero
        state.absorbProgress = Math.min(1, state.absorbProgress + dt / ABSORB_DURATION);
        const p = state.absorbProgress;
        const easeOut = 1.0 - Math.pow(1.0 - p, 3.0);
        state.uHeld = state.dropStartHeld * (1.0 - easeOut);
        state.cup = 0;
        state.peel = state.dropStartPeel + (0.65 - state.dropStartPeel) * easeOut;
        state.lift = state.dropStartLift * (1.0 - easeOut);
        state.airX *= 0.8;
        state.airY *= 0.8;
        state.swingAngle = state.dropStartSwing * (1.0 - easeOut);
        state.dragTiltX = state.dropStartTiltX * (1.0 - easeOut);
        state.dragTiltY = state.dropStartTiltY * (1.0 - easeOut);
        state.displayScale = state.dropStartScale + (0.24 - state.dropStartScale) * easeOut;

        state.card.style.left = (state.dropStartLeft + (state.absorbLeft - state.dropStartLeft) * easeOut).toFixed(2) + 'px';
        state.card.style.top = (state.dropStartTop + (state.absorbTop - state.dropStartTop) * easeOut).toFixed(2) + 'px';
        state.card.style.opacity = p < 0.3 ? '1' : Math.max(0, 1.0 - (p - 0.3) / 0.7).toFixed(3);

        if (state.absorbProgress >= 1) {
          state.absorbing = false;
          state.absorbProgress = 0;
          state.held = false;
          state.peeling = false;
          state.falling = false;
          state.sticking = false;
          state.uHeld = 0;
          state.peel = 0;
          state.lift = 0;
          state.cup = 0;
          state.displayScale = REST_SCALE;
          state.card.dataset.collected = 'true';
          state.card.classList.add('is-collected');
          state.card.classList.remove('is-dragging', 'is-settling');
          state.card.style.opacity = '';
          state.card.style.pointerEvents = '';
          state.inner.style.transform = '';
          state.rafId = null;
          return;
        }
      } else if (state.falling) {
        // Phase A (~620ms): 2 slow airy glides with concave cup curve (center down, 4 corners up)
        state.fallProgress = Math.min(1, state.fallProgress + dt / FALL_DURATION);
        const t = state.fallProgress;
        const yProgress = Math.pow(t, 1.45);
        const linearEnv = 1.0 - t;
        const glidePhase = t * Math.PI * 2.0;
        const glideWave = Math.sin(glidePhase);
        const swayX = glideWave * 14 * linearEnv;
        const swayRot = glideWave * 10 * linearEnv;
        const cupRamp = smoothstep01(t / 0.25);
        const cupHold = 0.90 + 0.10 * Math.sin(t * Math.PI);

        state.cup = cupRamp * cupHold;
        state.uHeld = state.dropStartHeld * (1.0 - yProgress);
        state.peel = state.dropStartPeel * (1.0 - yProgress);
        state.airX = Math.cos(glidePhase) * linearEnv * 0.40;
        state.airY = 0;
        state.fallShadowX = swayX * 0.22;
        state.swingAngle = state.dropStartSwing * linearEnv + swayRot;
        state.dragTiltX = state.dropStartTiltX * linearEnv;
        state.dragTiltY = state.dropStartTiltY * linearEnv;
        state.sheenStrength += (0.08 - state.sheenStrength) * 0.28;
        state.lift = state.dropStartLift * (1.0 - 0.55 * yProgress);
        state.displayScale = state.dropStartScale + (MID_FALL_SCALE - state.dropStartScale) * yProgress;

        const settleEase = 1.0 - Math.pow(1.0 - t, 3.0);
        const startLeft = typeof state.dropStartLeft === 'number' ? state.dropStartLeft : state.dropLeft;
        const startTop = typeof state.dropStartTop === 'number' ? state.dropStartTop : state.dropTop;
        const baseLeft = startLeft + (state.dropLeft - startLeft) * settleEase;
        const baseTop = startTop + (state.dropTop - startTop) * settleEase;
        const hasBoundsX = typeof state.dropMinLeft === 'number' && typeof state.dropMaxLeft === 'number';
        const hasBoundsY = typeof state.dropMinTop === 'number' && typeof state.dropMaxTop === 'number';
        const clampedFallLeft = hasBoundsX ? clamp(baseLeft + swayX, state.dropMinLeft, state.dropMaxLeft) : (baseLeft + swayX);
        const clampedFallTop = hasBoundsY ? clamp(baseTop, state.dropMinTop, state.dropMaxTop) : baseTop;

        state.card.style.left = clampedFallLeft.toFixed(2) + 'px';
        state.card.style.top = clampedFallTop.toFixed(2) + 'px';

        if (state.fallProgress >= 1) {
          state.falling = false;
          state.uHeld = 0;
          state.peel = 0;
          state.airX = 0;
          state.airY = 0;
          state.fallShadowX = 0;
          state.swingAngle = 0;
          state.dragTiltX = 0;
          state.dragTiltY = 0;
          state.card.style.left = state.dropLeft + 'px';
          state.card.style.top = state.dropTop + 'px';

          // Start Phase B (~300ms): center lands first, then 4 corners flatten out cleanly
          state.sticking = true;
          state.pasteProgress = 0;
          state.pasteStartCup = state.cup;
          state.pasteStartPeel = 0;
          state.pasteStartLift = state.lift;
          state.pasteStartScale = state.displayScale;
          state.pasting = 0;
        }
      } else if (state.sticking) {
        // Phase B (~300ms): cubic ease-out unroll as outer corners flatten onto exact drop spot
        state.pasteProgress = Math.min(1, state.pasteProgress + dt / PASTE_DURATION);
        const easePaste = 1.0 - Math.pow(1.0 - state.pasteProgress, 3.0);
        state.uHeld = 0;
        state.peel = 0;
        state.cup = state.pasteStartCup * (1.0 - easePaste);
        state.airX = 0;
        state.airY = 0;
        state.fallShadowX = 0;
        state.swingAngle = 0;
        state.dragTiltX = 0;
        state.dragTiltY = 0;
        state.sheenStrength = 0.08 + 0.18 * easePaste;
        state.lift = state.pasteStartLift * (1.0 - easePaste);
        state.displayScale = state.pasteStartScale + (REST_SCALE - state.pasteStartScale) * easePaste;

        if (state.pasteProgress >= 1) {
          state.cup = 0;
          state.peel = 0;
          state.lift = 0;
          state.displayScale = REST_SCALE;
          state.sheenStrength = 0.26;
          state.sticking = false;
          state.pasting = 0;
          state.card.classList.remove('is-settling');
        }
      } else if (state.hovered) {
        state.pasting = 0;
        state.sheenStrength += (0.26 - state.sheenStrength) * 0.22;
        state.uHeld += (0 - state.uHeld) * 0.26;
        state.cup *= 0.78;
        state.displayScale += (HOVER_SCALE - state.displayScale) * 0.26;
        state.peel += (0.45 - state.peel) * 0.22;
        state.lift += (0.22 - state.lift) * 0.22;
        state.airX *= 0.78;
        state.airY *= 0.78;
        state.swingAngle *= 0.76;
        state.dragTiltX *= 0.76;
        state.dragTiltY *= 0.76;
      } else {
        state.sheenStrength += (0.26 - state.sheenStrength) * 0.22;
        state.uHeld += (0 - state.uHeld) * 0.26;
        state.cup *= 0.78;
        state.displayScale += (REST_SCALE - state.displayScale) * 0.22;
        state.peel += (0 - state.peel) * 0.22;
        state.lift += (0 - state.lift) * 0.22;
        state.airX *= 0.78;
        state.airY *= 0.78;
        state.swingAngle *= 0.76;
        state.dragTiltX *= 0.76;
        state.dragTiltY *= 0.76;
      }

      state.inner.style.transform =
        'rotateZ(' +
        state.swingAngle.toFixed(2) +
        'deg) rotateX(' +
        state.dragTiltX.toFixed(2) +
        'deg) rotateY(' +
        state.dragTiltY.toFixed(2) +
        'deg)';

      drawSticker(state);

      const targetScale = state.held ? LIFT_SCALE : (state.hovered && !state.falling && !state.sticking && !state.absorbing ? HOVER_SCALE : REST_SCALE);
      const targetPeel = state.hovered && !state.held && !state.falling && !state.sticking && !state.absorbing ? 0.45 : 0;
      const targetLift = state.hovered && !state.held && !state.falling && !state.sticking && !state.absorbing ? 0.22 : 0;
      const settled =
        !state.held &&
        !state.falling &&
        !state.sticking &&
        !state.absorbing &&
        Math.abs(state.peel - targetPeel) <= 0.002 &&
        Math.abs(state.lift - targetLift) <= 0.002 &&
        state.uHeld <= 0.005 &&
        state.cup <= 0.002 &&
        Math.abs(state.displayScale - targetScale) < 0.002 &&
        Math.abs(state.airX) < 0.005 &&
        Math.abs(state.airY) < 0.005 &&
        Math.abs(state.swingAngle) < 0.05 &&
        Math.abs(state.dragTiltX) < 0.05 &&
        Math.abs(state.dragTiltY) < 0.05;

      if (settled) {
        state.peel = targetPeel;
        state.lift = targetLift;
        state.uHeld = 0;
        state.cup = 0;
        state.displayScale = targetScale;
        state.velX = 0;
        state.velY = 0;
        state.rawVx = 0;
        state.airX = 0;
        state.airY = 0;
        state.swingAngle = 0;
        state.dragTiltX = 0;
        state.dragTiltY = 0;
        state.sheenStrength = 0.26;
        state.falling = false;
        state.sticking = false;
        state.peeling = false;
        state.pasting = 0;
        state.card.classList.remove('is-settling');
        state.inner.style.transform = '';
        drawSticker(state);
        state.rafId = null;
        return;
      }

      state.rafId = requestAnimationFrame(nextNow => stepSticker(state, nextNow));
    }

    function ensureLoop(state) {
      if (!state.rafId) {
        state.lastFrameTime = performance.now();
        state.rafId = requestAnimationFrame(now => stepSticker(state, now));
      }
    }

    function resetTapImmediate(state) {
      if (state.rafId) {
        cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }
      state.peel = 0;
      state.lift = 0;
      state.uHeld = 0;
      state.cup = 0;
      state.displayScale = REST_SCALE;
      state.velX = 0;
      state.velY = 0;
      state.rawVx = 0;
      state.airX = 0;
      state.airY = 0;
      state.swingAngle = 0;
      state.dragTiltX = 0;
      state.dragTiltY = 0;
      state.targetTiltX = 0;
      state.targetTiltY = 0;
      state.held = false;
      state.hovered = false;
      state.peeling = false;
      state.falling = false;
      state.fallProgress = 0;
      state.sticking = false;
      state.pasteProgress = 0;
      state.absorbing = false;
      state.absorbProgress = 0;
      state.pulledFromFolder = false;
      state.pasting = 0;
      state.sheenStrength = 0.26;
      state.card.classList.remove('is-dragging', 'is-settling');
      state.card.style.touchAction = '';
      state.card.style.opacity = '';
      state.card.style.pointerEvents = '';
      state.inner.style.transform = '';
      drawSticker(state);
    }

    function attachFallbackClick(card) {
      card.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
      });
    }

    cards.forEach(card => {
      const art = card.querySelector('.market-art');
      const img = art && art.querySelector('img');
      if (!art || !img) {
        attachFallbackClick(card);
        return;
      }

      let inner = card.querySelector('.sticker-inner');
      if (!inner) {
        inner = document.createElement('span');
        inner.className = 'sticker-inner';
        while (card.firstChild) {
          inner.appendChild(card.firstChild);
        }
        card.appendChild(inner);
      }

      const canvas = document.createElement('canvas');
      canvas.className = 'sticker-gl-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      art.appendChild(canvas);

      let gl = null;
      try {
        const opts = { alpha: true, antialias: true, premultipliedAlpha: false };
        gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
      } catch (e) {
        gl = null;
      }

      if (!gl) {
        canvas.remove();
        attachFallbackClick(card);
        return;
      }

      let program;
      try {
        program = createProgram(gl);
      } catch (err) {
        console.warn('Sticker shader error:', err);
        canvas.remove();
        attachFallbackClick(card);
        return;
      }

      gl.useProgram(program);

      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, vertPositions, gl.STATIC_DRAW);

      const aPosLoc = gl.getAttribLocation(program, 'aPos');
      gl.enableVertexAttribArray(aPosLoc);
      gl.vertexAttribPointer(aPosLoc, 2, gl.FLOAT, false, 0, 0);

      const idxBuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, meshIndices, gl.STATIC_DRAW);

      const texture = gl.createTexture();

      const state = {
        card: card,
        inner: inner,
        art: art,
        img: img,
        canvas: canvas,
        gl: gl,
        program: program,
        texture: texture,
        texReady: false,
        scale: [0, 0],
        baseScale: [0, 0],
        displayScale: REST_SCALE,
        u: {
          uTex: gl.getUniformLocation(program, 'uTex'),
          uPeel: gl.getUniformLocation(program, 'uPeel'),
          uLift: gl.getUniformLocation(program, 'uLift'),
          uPeelAngle: gl.getUniformLocation(program, 'uPeelAngle'),
          uPasting: gl.getUniformLocation(program, 'uPasting'),
          uHovering: gl.getUniformLocation(program, 'uHovering'),
          uScale: gl.getUniformLocation(program, 'uScale'),
          uRestScale: gl.getUniformLocation(program, 'uRestScale'),
          uPinScale: gl.getUniformLocation(program, 'uPinScale'),
          uElevation: gl.getUniformLocation(program, 'uElevation'),
          uGrabUV: gl.getUniformLocation(program, 'uGrabUV'),
          uHeld: gl.getUniformLocation(program, 'uHeld'),
          uAirDrag: gl.getUniformLocation(program, 'uAirDrag'),
          uTime: gl.getUniformLocation(program, 'uTime'),
          uFlutterAmt: gl.getUniformLocation(program, 'uFlutterAmt'),
          uCup: gl.getUniformLocation(program, 'uCup'),
          uTilt: gl.getUniformLocation(program, 'uTilt'),
          uSheenStrength: gl.getUniformLocation(program, 'uSheenStrength'),
          uSheenTiltShift: gl.getUniformLocation(program, 'uSheenTiltShift'),
          uSheenTiltDeadzone: gl.getUniformLocation(program, 'uSheenTiltDeadzone'),
          uMaxTiltDeg: gl.getUniformLocation(program, 'uMaxTiltDeg'),
          uSheenColor: gl.getUniformLocation(program, 'uSheenColor')
        },
        peel: 0,
        lift: 0,
        peelAngle: Math.PI * 0.25,
        pasting: 0,
        held: false,
        hovered: false,
        peeling: false,
        falling: false,
        fallProgress: 0,
        sticking: false,
        pasteProgress: 0,
        absorbing: false,
        absorbProgress: 0,
        absorbLeft: 0,
        absorbTop: 0,
        dropStartLeft: 0,
        dropStartTop: 0,
        dropLeft: 0,
        dropTop: 0,
        dropStartHeld: 0,
        dropStartLift: 0,
        dropStartScale: REST_SCALE,
        dropStartSwing: 0,
        dropStartTiltX: 0,
        dropStartTiltY: 0,
        pasteStartPeel: 0,
        pasteStartLift: 0,
        pasteStartScale: REST_SCALE,
        cup: 0,
        dropStartPeel: 0,
        pasteStartCup: 0,
        fallShadowX: 0,
        sheenStrength: 0.26,
        grabUV: [0.5, 0.5],
        uHeld: 0,
        velX: 0,
        velY: 0,
        rawVx: 0,
        airX: 0,
        airY: 0,
        swingAngle: 0,
        lastVelX: 0,
        lastVelY: 0,
        elapsedTime: 0,
        dragTiltX: 0,
        dragTiltY: 0,
        targetTiltX: 0,
        targetTiltY: 0,
        dragOrigX: 0,
        dragOrigY: 0,
        grabOffsetX: 0,
        grabOffsetY: 0,
        dragStartX: 0,
        dragStartY: 0,
        lastMoveX: 0,
        lastMoveY: 0,
        lastMoveTime: 0,
        lastFrameTime: 0,
        grabDx: 1,
        grabDy: 1,
        dragDist: 0,
        pointerId: null,
        suppressClick: false,
        suppressClickTimer: null,
        rafId: null
      };

      function uploadTexture() {
        if (!img.complete || !img.naturalWidth) return;
        try {
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          state.texReady = true;
          resizeSticker(state);
          drawSticker(state);
        } catch (err) {
          console.warn('Sticker texture error:', err);
        }
      }

      if (img.complete && img.naturalWidth > 0) {
        uploadTexture();
      } else {
        img.addEventListener('load', uploadTexture, { once: true });
      }

      function updateHoverCornerAngle(event) {
        const rect = inner.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = event.clientX - cx;
        const dy = event.clientY - cy;
        state.peelAngle = Math.atan2(Math.abs(dy) > 0.5 ? dy : 1, Math.abs(dx) > 0.5 ? dx : 1);
      }

      card.addEventListener('pointerenter', event => {
        if (event.pointerType === 'touch' || state.held || state.falling || state.sticking || state.absorbing) return;
        updateHoverCornerAngle(event);
        state.pasting = 0;
        state.hovered = true;
        ensureLoop(state);
      });

      card.addEventListener('pointerleave', () => {
        if (!state.hovered) return;
        state.hovered = false;
        if (!state.held && !state.falling && !state.sticking && !state.absorbing) {
          ensureLoop(state);
        }
      });

      let windowFallbackActive = false;

      function detachWindowFallback() {
        if (!windowFallbackActive) return;
        windowFallbackActive = false;
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerRelease);
        window.removeEventListener('pointercancel', onPointerRelease);
      }

      function restoreCardToHero(repaint) {
        delete card.dataset.collected;
        card.classList.remove('is-collected', 'is-placed', 'is-dragging', 'is-settling');
        card.style.left = '';
        card.style.top = '';
        card.style.right = '';
        card.style.bottom = '';
        card.style.zIndex = '';
        card.style.touchAction = '';
        card.style.opacity = '';
        card.style.pointerEvents = '';
        resetTapImmediate(state);
        if (repaint) {
          requestAnimationFrame(() => {
            resizeSticker(state);
            drawSticker(state);
          });
        }
      }

      function beginCardDrag(event, origX, origY, options) {
        const fromFolder = Boolean(options && options.pulledFromFolder);
        clearTimeout(state.suppressClickTimer);
        state.suppressClick = false;
        state.hovered = false;
        state.pulledFromFolder = fromFolder;
        state.pointerId = event.pointerId;

        let captured = false;
        try {
          card.setPointerCapture(event.pointerId);
          captured = typeof card.hasPointerCapture !== 'function' || card.hasPointerCapture(event.pointerId);
        } catch (e) {
          captured = false;
        }
        if (!captured && !windowFallbackActive) {
          windowFallbackActive = true;
          window.addEventListener('pointermove', onPointerMove);
          window.addEventListener('pointerup', onPointerRelease);
          window.addEventListener('pointercancel', onPointerRelease);
        }

        card.style.right = 'auto';
        card.style.bottom = 'auto';
        card.style.left = origX + 'px';
        card.style.top = origY + 'px';
        card.classList.add('is-placed');

        state.dragOrigX = origX;
        state.dragOrigY = origY;

        const parentEl = card.offsetParent || card.parentElement || document.body;
        const parentRect = parentEl.getBoundingClientRect();
        state.grabOffsetX = event.clientX - (parentRect.left + origX);
        state.grabOffsetY = event.clientY - (parentRect.top + origY);

        // Inverse-rotate pointer into card-local pixels so transformOrigin and uGrabUV stay 1:1
        const cardCs = getComputedStyle(card);
        const rotDeg = parseFloat(cardCs.getPropertyValue('--rot')) || 0;
        const rotRad = (-rotDeg * Math.PI) / 180;
        const cardCenterX = parentRect.left + origX + inner.offsetWidth / 2;
        const cardCenterY = parentRect.top + origY + inner.offsetHeight / 2;
        const relX = event.clientX - cardCenterX;
        const relY = event.clientY - cardCenterY;
        const localDx = relX * Math.cos(rotRad) - relY * Math.sin(rotRad);
        const localDy = relX * Math.sin(rotRad) + relY * Math.cos(rotRad);
        const ox = inner.offsetWidth / 2 + localDx;
        const oy = inner.offsetHeight / 2 + localDy;
        inner.style.transformOrigin = ox.toFixed(2) + 'px ' + oy.toFixed(2) + 'px';

        const cx = parentRect.left + origX + card.offsetWidth / 2;
        const cy = parentRect.top + origY + card.offsetHeight / 2;
        const dx = event.clientX - cx;
        const dy = event.clientY - cy;
        state.grabDx = Math.abs(dx) + Math.abs(dy) > 0.5 ? dx : 1;
        state.grabDy = Math.abs(dx) + Math.abs(dy) > 0.5 ? dy : 1;
        state.peelAngle = Math.atan2(state.grabDy, state.grabDx);

        const artW = Math.max(1, art.clientWidth);
        const artH = Math.max(1, art.clientHeight);
        const artLocalX = ox - art.offsetLeft;
        const artLocalY = oy - art.offsetTop;
        state.grabUV[0] = clamp(artLocalX / artW, 0, 1);
        state.grabUV[1] = clamp(1.0 - artLocalY / artH, 0, 1);

        topZ = Math.max(topZ + 1, 1000);
        card.style.zIndex = String(topZ);
        card.classList.remove('is-settling');
        card.classList.add('is-dragging');
        card.style.touchAction = 'none';
        document.body.classList.add('is-dragging-sticker');

        state.peel = 0.12;
        state.lift = 0.18;
        state.uHeld = 0.25;
        if (fromFolder) {
          state.displayScale = 0.62;
        }
        state.velX = 0;
        state.velY = 0;
        state.rawVx = 0;
        state.airX = 0;
        state.airY = 0;
        state.swingAngle = 0;
        state.lastVelX = 0;
        state.lastVelY = 0;
        state.pasting = 0;
        state.held = true;
        state.peeling = true;
        state.falling = false;
        state.fallProgress = 0;
        state.sticking = false;
        state.pasteProgress = 0;
        state.absorbing = false;
        state.absorbProgress = 0;
        state.dragTiltX = 0;
        state.dragTiltY = 0;
        state.targetTiltX = 0;
        state.targetTiltY = 0;

        const initBounds = getHeroDragBounds(card, parentRect);
        const initPtrX = clamp(event.clientX, initBounds.viewLeft, initBounds.viewRight);
        const initPtrY = clamp(event.clientY, initBounds.viewTop, initBounds.safeBottom);
        state.dragStartX = initPtrX;
        state.dragStartY = initPtrY;
        state.lastMoveX = initPtrX;
        state.lastMoveY = initPtrY;
        state.lastMoveTime = performance.now();
        state.dragDist = 0;

        drawSticker(state);
        ensureLoop(state);
      }

      function pullOutFromPocket(event, miniRect) {
        delete card.dataset.collected;
        card.classList.remove('is-collected', 'is-dragging', 'is-settling');
        card.classList.add('is-placed');
        card.style.opacity = '';
        card.style.pointerEvents = '';
        card.style.right = 'auto';
        card.style.bottom = 'auto';

        const parentEl = card.offsetParent || card.parentElement || document.body;
        const parentRect = parentEl.getBoundingClientRect();
        const cardW = card.offsetWidth || 100;
        const cardH = card.offsetHeight || 110;
        const centerX = miniRect.left + miniRect.width * 0.5;
        const centerY = miniRect.top + miniRect.height * 0.5;
        const origX = centerX - parentRect.left - cardW * 0.5;
        const origY = centerY - parentRect.top - cardH * 0.5;

        card.style.left = origX + 'px';
        card.style.top = origY + 'px';
        resizeSticker(state);
        beginCardDrag(event, origX, origY, { pulledFromFolder: true });
      }

      card.addEventListener('pointerdown', event => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        if (card.dataset.collected === 'true') return;
        event.preventDefault();
        card.style.touchAction = 'none';

        // Lock current position into pixel left/top and disable floating animation permanently
        let floatY = 0;
        if (!card.classList.contains('is-placed')) {
          const cs = getComputedStyle(card);
          const parts = (cs.translate || '').trim().split(/\s+/);
          if (parts.length >= 2) {
            floatY = parseFloat(parts[1]) || 0;
          }
        }
        const origX = card.offsetLeft;
        const origY = card.offsetTop + floatY;
        beginCardDrag(event, origX, origY, { pulledFromFolder: false });
      });

      function onPointerMove(event) {
        if (state.hovered && !state.held && !state.falling && !state.sticking && !state.absorbing && event.pointerType !== 'touch') {
          updateHoverCornerAngle(event);
          if (!state.rafId) drawSticker(state);
        }
        if (!state.held || event.pointerId !== state.pointerId) return;

        const parentEl = card.offsetParent || card.parentElement || document.body;
        const parentRect = parentEl.getBoundingClientRect();
        const rawLeft = event.clientX - parentRect.left - state.grabOffsetX;
        const rawTop = event.clientY - parentRect.top - state.grabOffsetY;
        const clamped = clampStickerCoords(rawLeft, rawTop, card, parentRect);
        const ptrX = clamp(event.clientX, clamped.bounds.viewLeft, clamped.bounds.viewRight);
        const ptrY = clamp(event.clientY, clamped.bounds.viewTop, clamped.bounds.safeBottom);
        card.style.left = clamped.left.toFixed(2) + 'px';
        card.style.top = clamped.top.toFixed(2) + 'px';

        const moveDx = ptrX - state.dragStartX;
        const moveDy = ptrY - state.dragStartY;
        state.dragDist = Math.hypot(moveDx, moveDy);

        const now = performance.now();
        const dt = Math.max(4, now - state.lastMoveTime);
        state.lastMoveTime = now;

        const vx = ((ptrX - state.lastMoveX) / dt) * 16;
        const vy = ((ptrY - state.lastMoveY) / dt) * 16;
        state.lastMoveX = ptrX;
        state.lastMoveY = ptrY;

        state.velX = boostVelocity(vx);
        state.velY = boostVelocity(vy);
        state.rawVx = vx;
        state.lastVelX = vx;
        state.lastVelY = vy;
        state.targetTiltY = clamp(vx * DRAG_TILT_SENSITIVITY, -maxTilt, maxTilt);
        state.targetTiltX = clamp(-vy * DRAG_TILT_SENSITIVITY, -maxTilt, maxTilt);

        if (heroFolderEl) {
          heroFolderEl.classList.toggle('is-drag-over', state.dragDist >= 6 && isOverHeroFolder(ptrX, ptrY, state));
        }
      }

      card.addEventListener('pointermove', onPointerMove);

      function startDropSequence(releaseDx, releaseDy) {
        const parentEl = card.offsetParent || card.parentElement || document.body;
        const parentRect = parentEl.getBoundingClientRect();
        const b = getHeroDragBounds(card, parentRect);
        state.dropMinLeft = b.minLeft;
        state.dropMaxLeft = b.maxLeft;
        state.dropMinTop = b.minTop;
        state.dropMaxTop = b.maxTop;
        if (typeof state.dropStartLeft !== 'number') state.dropStartLeft = state.dropLeft;
        if (typeof state.dropStartTop !== 'number') state.dropStartTop = state.dropTop;
        state.dropLeft = clamp(state.dropLeft, b.minLeft, b.maxLeft);
        state.dropTop = clamp(state.dropTop, b.minTop, b.maxTop);
        state.peeling = false;
        state.falling = true;
        state.fallProgress = 0;
        state.sticking = false;
        state.pasteProgress = 0;
        state.pasting = 0;
        state.dropStartHeld = Math.max(state.uHeld, 0.35);
        state.dropStartPeel = state.peel;
        state.dropStartLift = Math.max(state.lift, 0.5);
        state.dropStartScale = state.displayScale;
        state.dropStartSwing = state.swingAngle;
        state.dropStartTiltX = state.dragTiltX;
        state.dropStartTiltY = state.dragTiltY;
        state.cup = 0;
        state.fallShadowX = 0;
        state.peel = 1.0;
        state.peelAngle = Math.atan2(releaseDy, releaseDx);
        card.classList.add('is-settling');
        ensureLoop(state);
      }

      function onPointerRelease(event) {
        if (!state.held) return;
        if (event && event.pointerId !== undefined && state.pointerId !== null && event.pointerId !== state.pointerId) {
          return;
        }

        const capturedId = state.pointerId;
        const wasPulledFromFolder = state.pulledFromFolder;
        state.held = false;
        state.pointerId = null;
        state.pulledFromFolder = false;
        detachWindowFallback();

        if (capturedId !== null) {
          try {
            if (typeof card.hasPointerCapture !== 'function' || card.hasPointerCapture(capturedId)) {
              card.releasePointerCapture(capturedId);
            }
          } catch (e) {}
        }

        // Lock and clamp drop coordinates strictly inside active #hero bounds
        const hasValidCoords =
          event &&
          typeof event.clientX === 'number' &&
          typeof event.clientY === 'number' &&
          !((event.type === 'pointercancel' || event.type === 'lostpointercapture') && event.clientX === 0 && event.clientY === 0);
        const rawClientX = hasValidCoords ? event.clientX : state.lastMoveX;
        const rawClientY = hasValidCoords ? event.clientY : state.lastMoveY;
        const parentEl = card.offsetParent || card.parentElement || document.body;
        const parentRect = parentEl.getBoundingClientRect();

        const rawDropLeft = rawClientX - parentRect.left - state.grabOffsetX;
        const rawDropTop = rawClientY - parentRect.top - state.grabOffsetY;
        const clampedDrop = clampStickerCoords(rawDropLeft, rawDropTop, card, parentRect);
        const dropClientX = clamp(rawClientX, clampedDrop.bounds.viewLeft, clampedDrop.bounds.viewRight);
        const dropClientY = clamp(rawClientY, clampedDrop.bounds.viewTop, clampedDrop.bounds.safeBottom);

        state.dropStartLeft = parseFloat(card.style.left);
        state.dropStartTop = parseFloat(card.style.top);
        if (!Number.isFinite(state.dropStartLeft)) state.dropStartLeft = clampedDrop.left;
        if (!Number.isFinite(state.dropStartTop)) state.dropStartTop = clampedDrop.top;
        state.dropMinLeft = clampedDrop.bounds.minLeft;
        state.dropMaxLeft = clampedDrop.bounds.maxLeft;
        state.dropMinTop = clampedDrop.bounds.minTop;
        state.dropMaxTop = clampedDrop.bounds.maxTop;
        state.dropLeft = clampedDrop.left;
        state.dropTop = clampedDrop.top;
        state.dropStartLeft = clamp(state.dropStartLeft, clampedDrop.bounds.minLeft, clampedDrop.bounds.maxLeft);
        state.dropStartTop = clamp(state.dropStartTop, clampedDrop.bounds.minTop, clampedDrop.bounds.maxTop);
        card.style.left = state.dropLeft.toFixed(2) + 'px';
        card.style.top = state.dropTop.toFixed(2) + 'px';
        state.dragDist = Math.hypot(dropClientX - state.dragStartX, dropClientY - state.dragStartY);

        state.velX = 0;
        state.velY = 0;
        state.rawVx = 0;
        card.style.touchAction = '';
        card.classList.remove('is-dragging');
        document.body.classList.remove('is-dragging-sticker');
        if (heroFolderEl) heroFolderEl.classList.remove('is-drag-over');

        state.suppressClick = true;
        clearTimeout(state.suppressClickTimer);
        state.suppressClickTimer = setTimeout(() => {
          state.suppressClick = false;
        }, 320);

        if (event && event.type === 'pointerup' && state.dragDist < 6) {
          if (wasPulledFromFolder) {
            restoreCardToHero(true);
            return;
          }
          resetTapImmediate(state);
          return;
        }

        if (event && (event.type === 'pointercancel' || event.type === 'lostpointercapture' || event.type === 'blur')) {
          startDropSequence(state.grabDx, -Math.abs(state.grabDy || 1) - 10);
          return;
        }

        const droppedOnFolder = Boolean(event && event.type === 'pointerup' && state.dragDist >= 6 && isOverHeroFolder(dropClientX, dropClientY, state));
        if (droppedOnFolder) {
          const projectVal = card.dataset.project || '';
          const captionEl = card.querySelector('.market-caption');
          const labelVal = captionEl ? captionEl.textContent.trim() : (projectVal === 'Other' ? 'Creative Consulting' : projectVal);
          const imgSrc = img.getAttribute('src') || '';

          if (state.rafId) {
            cancelAnimationFrame(state.rafId);
            state.rafId = null;
          }
          state.absorbing = false;
          state.absorbProgress = 0;
          state.peeling = false;
          state.falling = false;
          state.sticking = false;
          state.uHeld = 0;
          state.peel = 0;
          state.lift = 0;
          state.cup = 0;
          state.displayScale = REST_SCALE;
          state.velX = 0;
          state.velY = 0;
          state.rawVx = 0;
          state.airX = 0;
          state.airY = 0;
          state.swingAngle = 0;
          state.dragTiltX = 0;
          state.dragTiltY = 0;
          state.targetTiltX = 0;
          state.targetTiltY = 0;
          state.hovered = false;
          state.pasting = 0;
          state.inner.style.transform = '';
          card.dataset.collected = 'true';
          card.classList.add('is-collected');
          card.classList.remove('is-dragging', 'is-settling');
          card.style.opacity = '';
          card.style.pointerEvents = '';

          addHeroService(
            projectVal,
            labelVal,
            imgSrc,
            () => restoreCardToHero(true),
            pullOutFromPocket
          );
          return;
        }

        const recentlyMoved = performance.now() - state.lastMoveTime < 140;
        const releaseDx = recentlyMoved && Math.abs(state.lastVelX) > 0.25 ? state.lastVelX : state.grabDx;
        const releaseDy = -Math.abs(state.grabDy || 1) - 10;
        startDropSequence(releaseDx, releaseDy);
      }

      card.addEventListener('pointerup', onPointerRelease);
      card.addEventListener('pointercancel', onPointerRelease);
      card.addEventListener('lostpointercapture', onPointerRelease);
      state.forceRelease = onPointerRelease;

      card.addEventListener('click', event => {
        if (state.suppressClick) {
          event.preventDefault();
          event.stopPropagation();
          state.suppressClick = false;
          return;
        }
        event.preventDefault();
        event.stopPropagation();
      });

      stickerStates.push(state);
    });

    function resizeAllStickers() {
      stickerStates.forEach(state => {
        if (state.card.classList.contains('is-placed') && state.card.dataset.collected !== 'true' && !state.held) {
          const parentEl = state.card.offsetParent || state.card.parentElement || document.body;
          const parentRect = parentEl.getBoundingClientRect();
          const curLeft = parseFloat(state.card.style.left);
          const curTop = parseFloat(state.card.style.top);
          if (Number.isFinite(curLeft) && Number.isFinite(curTop)) {
            const c = clampStickerCoords(curLeft, curTop, state.card, parentRect);
            state.dropLeft = c.left;
            state.dropTop = c.top;
            state.dropStartLeft = c.left;
            state.dropStartTop = c.top;
            state.dropMinLeft = c.bounds.minLeft;
            state.dropMaxLeft = c.bounds.maxLeft;
            state.dropMinTop = c.bounds.minTop;
            state.dropMaxTop = c.bounds.maxTop;
            state.card.style.left = c.left.toFixed(2) + 'px';
            state.card.style.top = c.top.toFixed(2) + 'px';
          }
        }
        if (resizeSticker(state) && !state.rafId) {
          drawSticker(state);
        }
      });
    }

    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resizeAllStickers, 180);
    });

    function releaseAllHeldStickers() {
      document.body.classList.remove('is-dragging-sticker');
      stickerStates.forEach(state => {
        if (state.held && typeof state.forceRelease === 'function') {
          state.forceRelease({ type: 'blur' });
        }
      });
    }

    window.addEventListener('blur', releaseAllHeldStickers);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) releaseAllHeldStickers();
    });

    if (typeof MutationObserver === 'function') {
      const themeObs = new MutationObserver(() => {
        stickerStates.forEach(state => {
          if (!state.rafId) drawSticker(state);
        });
      });
      themeObs.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme']
      });
    }

    const collageEl = document.querySelector('.marketplace-collage');
    const heroGridEl = document.querySelector('.hero-grid');
    if ((collageEl || heroGridEl) && typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(() => {
        requestAnimationFrame(resizeAllStickers);
      });
      if (collageEl) ro.observe(collageEl);
      if (heroGridEl) ro.observe(heroGridEl);
    }
  }

  try {
    initHeroStickers();
  } catch (err) {
    console.warn('Hero stickers fallback:', err);
  }

  initWorkParallaxAndServiceBridge();

  // ==========================================
  // 11. INITIAL PAGE LOAD
  // ==========================================

  const initialHash = location.hash.slice(1);
  let savedScrollState = null;
  try {
    savedScrollState = JSON.parse(sessionStorage.getItem('cs_last_scroll_state') || 'null');
  } catch (e) {}

  const startSection = ids.includes(initialHash)
    ? initialHash
    : (savedScrollState && ids.includes(savedScrollState.sectionId) ? savedScrollState.sectionId : 'hero');

  hasNavigatedFromHero = startSection !== 'hero';

  goToSection(startSection, {
    hash: false
  });

  // Restore exact scroll position inside the active panel on refresh
  if (savedScrollState && savedScrollState.sectionId === startSection && typeof savedScrollState.scrollTop === 'number' && savedScrollState.scrollTop > 0) {
    requestAnimationFrame(() => {
      const activePanel = panels[ids.indexOf(startSection)];
      if (activePanel) {
        activePanel.scrollTop = savedScrollState.scrollTop;
        if (lenis && typeof lenis.scrollTo === 'function') {
          lenis.scrollTo(savedScrollState.scrollTop, { immediate: true });
        }
      }
      if (window.ScrollTrigger && typeof window.ScrollTrigger.refresh === 'function') {
        window.ScrollTrigger.refresh();
      }
    });
  }

  // Continuously save current panel scroll position for refresh restoration
  let scrollSaveTimer = null;
  panels.forEach((panel, idx) => {
    panel.addEventListener('scroll', () => {
      if (idx !== currentIndex || isTransitioning) return;
      clearTimeout(scrollSaveTimer);
      scrollSaveTimer = setTimeout(() => {
        const state = { sectionId: ids[currentIndex], scrollTop: panel.scrollTop };
        try {
          sessionStorage.setItem('cs_last_scroll_state', JSON.stringify(state));
        } catch (e) {}
      }, 150);
    }, { passive: true });
  });

  // ==========================================
  // 12. CLEANUP
  // ==========================================

  window.addEventListener('pagehide', () => {
    destroyLenis();

    if (transitionTimeout) {
      clearTimeout(transitionTimeout);
    }

    if (animationFrame) {
      cancelAnimationFrame(animationFrame);
    }
  });

})();


// ==========================================
// CONTACT STARTER PROMPT CHIPS
// ==========================================
function initContactPromptChips() {
  const chips = document.querySelectorAll('#contact .prompt-chip');
  const messageBox = document.getElementById('contactMessage') || document.querySelector('#contact textarea');
  const projectSelect = document.getElementById('contactProject') || document.querySelector('#contact select');
  if (!chips.length || !messageBox) return;

  const promptTemplates = {
    website: [
      'Hi Code Sketcherz, I am planning a new website for my business. Could you share how your design and development process works, typical timelines, and how we get started?',
      '',
      '(Optional details, feel free to send as is or add below)',
      '1. My business or industry: ',
      '2. Main goal of the website: ',
      '3. Preferred launch timeline: '
    ].join('\n'),
    software: [
      'Hi Code Sketcherz, we are facing a challenge in our everyday workflow and are looking for a custom digital solution to automate or simplify it.',
      '',
      '(Optional details, feel free to send as is or add below)',
      '1. The workflow challenge we are facing: ',
      '2. How we currently handle this task: ',
      '3. Preferred time for a quick discussion: '
    ].join('\n'),
    problem: [
      'Hi Code Sketcherz, we are facing a challenge in our everyday workflow and are looking for a custom digital solution to automate or simplify it.',
      '',
      '(Optional details, feel free to send as is or add below)',
      '1. The workflow challenge we are facing: ',
      '2. How we currently handle this task: ',
      '3. Preferred time for a quick discussion: '
    ].join('\n'),
    brand: [
      'Hi Code Sketcherz, I want to create a clean brand identity and interface design. Could you share how your design process, concepts, and revisions work?',
      '',
      '(Optional details, feel free to send as is or add below)',
      '1. What I am building (Brand / Website / App): ',
      '2. Style or feel I have in mind: ',
      '3. Preferred timeline: '
    ].join('\n'),
    redesign: [
      'Hi Code Sketcherz, I want to upgrade my existing website for better design and mobile performance. Could you share how you handle redesigns smoothly?',
      '',
      '(Optional details, feel free to send as is or add below)',
      '1. Current website link: ',
      '2. Main improvements I want: ',
      '3. Preferred timeline: '
    ].join('\n'),
    guidance: [
      'Hi Code Sketcherz, I have a project idea in mind and would love your guidance on the best approach and next steps before starting.',
      '',
      '(Optional details, feel free to send as is or add below)',
      '1. What I am trying to build or solve: ',
      '2. Where I need clarity (Design / Tech / Scope): ',
      '3. Preferred time to connect: '
    ].join('\n')
  };

  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      chips.forEach((c) => c.classList.remove('is-selected'));
      chip.classList.add('is-selected');

      const projectType = chip.dataset.projectType;
      if (projectSelect && projectType) {
        projectSelect.value = projectType;
        try { projectSelect.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
      }

      const key = chip.dataset.promptKey;
      const filledText = promptTemplates[key] || chip.textContent.trim();
      messageBox.value = filledText;
      try { messageBox.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
      messageBox.focus();

      const firstColonPos = filledText.indexOf(': ') + 2;
      if (firstColonPos > 1) {
        messageBox.setSelectionRange(firstColonPos, firstColonPos);
      } else {
        messageBox.setSelectionRange(filledText.length, filledText.length);
      }
    });
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initContactPromptChips);
} else {
  initContactPromptChips();
}
