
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
    'Website Redesign & Care': 'Website Redesign & Care'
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
  // 9b. CONTACT FORM — email / WhatsApp hand-off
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
    function formDetails() {
      const lines = [
        'Hello Code Sketcherz, I would like to discuss a project.',
        '',
        '*Name:* ' + els.name.value.trim(),
        '*Email:* ' + els.email.value.trim(),
        '*Mobile:* ' + (els.mobile.value.trim() || 'Not provided'),
        '*Project Type:* ' + els.project.value
      ];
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
        const subject = 'New Project Enquiry — Code Sketcherz';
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
          hasNavigatedFromHero = true;
          goToSection('services', { historyMode: 'push' });
        });
      });
      return;
    }

    const RENDER_SCALE = 2;
    const PAD_BASE = 36;
    const REST_SCALE = 0.88;
    const LIFT_SCALE = 1.14;
    const DRAG_TILT_SENSITIVITY = 2.2;
    const maxTilt = 26;
    const DRAG_TILT_SMOOTHING = 0.08;
    const ANIM_SPEED = 1.65;
    const ELEVATION_INTERNAL_MAX = 0.3;
    const SHEEN_TILT_SHIFT = 0.05;
    const SHEEN_TILT_DEADZONE = 0.035;

    const VERT_SRC = [
      'attribute vec2 aPos;',
      'uniform float uPeel;',
      'uniform float uLift;',
      'uniform float uPeelAngle;',
      'uniform float uPasting;',
      'uniform vec2 uScale;',
      'uniform float uElevation;',
      'uniform vec2 uGrabUV;',
      'uniform float uHeld;',
      'uniform vec2 uAirDrag;',
      'uniform float uTime;',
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
      '  float curveAmount = uPasting > 0.5 ? 0.09 : 0.12;',
      '  float t = clamp((peelLine - proj) / rampWidth, 0.0, 1.0);',
      '  float smoothT = t * t * (3.0 - 2.0 * t);',
      '  float crease = sin(smoothT * 3.14159265);',
      '  vec2 p = center * 2.0;',
      '  p -= dir * (crease * curveAmount * 0.85);',
      '  p.y += crease * curveAmount * 0.7 + (smoothT * 0.04 + uElevation * 0.12) * uLift;',
      '  if (uHeld > 0.0) {',
      '    float distFromGrab = clamp(length(aUV - uGrabUV) / 1.414, 0.0, 1.0);',
      '    float loose = pow(distFromGrab, 1.25) * uHeld;',
      '    p.y -= loose * 0.18;',
      '    p.x += (uGrabUV.x - aUV.x) * loose * 0.06;',
      '    p.x -= uAirDrag.x * loose * 0.22;',
      '    p.y += uAirDrag.y * loose * 0.22;',
      '    float wave = sin(uTime * 7.5 + aUV.x * 4.0 + aUV.y * 4.0) * loose * (0.01 + clamp(length(uAirDrag), 0.0, 1.0) * 0.05);',
      '    p.x += wave;',
      '    p.y += wave * 0.5;',
      '  }',
      '  p *= (1.0 + 0.15 * uElevation);',
      '  vHi = crease * (uPasting > 0.5 ? 0.45 : 0.85);',
      '  vSh = pow(crease, 1.5) * (uPasting > 0.5 ? 0.18 : 0.35);',
      '  gl_Position = vec4(p * uScale, 0.0, 1.0);',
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
      '  float hiW = clamp(vHi, 0.0, 1.0) * 0.32;',
      '  vec3 color = tex.rgb;',
      '  color *= (1.0 - clamp(vSh, 0.0, 0.65));',
      '  color += uSheenColor * (sheen * 0.5 + hiW);',
      '  gl_FragColor = vec4(clamp(color, 0.0, 1.0), tex.a);',
      '}'
    ].join('\n');

    const SEGMENTS = 32;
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

    let topZ = 1000;
    const stickerStates = [];

    function resizeSticker(state) {
      if (!state.gl) return false;
      const artW = state.art.clientWidth;
      const artH = state.art.clientHeight;
      if (!artW || !artH) return false;

      const maxDim = Math.max(artW, artH);
      const pad = Math.round(PAD_BASE + maxDim * 0.45);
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
      const shadowT = smoothstep01(Math.max(state.lift, state.peel));
      const elevation = s * ELEVATION_INTERNAL_MAX;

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
      gl.uniform2f(
        state.u.uScale,
        state.baseScale[0] * state.displayScale,
        state.baseScale[1] * state.displayScale
      );
      gl.uniform1f(state.u.uElevation, elevation);
      gl.uniform2f(state.u.uGrabUV, state.grabUV[0], state.grabUV[1]);
      gl.uniform1f(state.u.uHeld, state.uHeld);
      gl.uniform2f(state.u.uAirDrag, state.airX, state.airY);
      gl.uniform1f(state.u.uTime, state.elapsedTime);
      gl.uniform2f(state.u.uTilt, state.dragTiltY, state.dragTiltX);
      gl.uniform1f(state.u.uSheenStrength, 0.30);
      gl.uniform1f(state.u.uSheenTiltShift, SHEEN_TILT_SHIFT);
      gl.uniform1f(state.u.uSheenTiltDeadzone, SHEEN_TILT_DEADZONE);
      gl.uniform1f(state.u.uMaxTiltDeg, maxTilt);
      gl.uniform3f(state.u.uSheenColor, 1.0, 1.0, 1.0);

      gl.drawElements(gl.TRIANGLES, meshIndices.length, gl.UNSIGNED_SHORT, 0);

      const shY = 2 + 20 * shadowT;
      const shBlur = 5 + 25 * shadowT;
      const shAlpha = 0.22 + 0.14 * shadowT;
      state.canvas.style.filter =
        'drop-shadow(0px ' +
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

      const targetHeld = state.held ? 1.0 : 0.0;
      const heldLerp = state.held ? 0.18 : 0.11;
      state.uHeld += (targetHeld - state.uHeld) * heldLerp;

      const targetScale = state.held ? LIFT_SCALE : REST_SCALE;
      state.displayScale += (targetScale - state.displayScale) * 0.22;

      // Damped spring-pendulum air drag so loose corners lag behind and gently swing on stop
      state.airVelX = (state.airVelX + (state.velX - state.airX) * 0.22) * 0.72;
      state.airVelY = (state.airVelY + (state.velY - state.airY) * 0.22) * 0.72;
      state.airX += state.airVelX;
      state.airY += state.airVelY;

      const targetSwing = state.held ? clamp(-state.rawVx * 0.65, -22, 22) : 0;
      state.swingVel = (state.swingVel + (targetSwing - state.swingAngle) * 0.18) * 0.74;
      state.swingAngle += state.swingVel;

      if (state.held) {
        if (state.peeling) {
          state.peel = Math.min(1, state.peel + dt * ANIM_SPEED);
          state.lift = Math.min(1, state.lift + dt * ANIM_SPEED);
          if (state.peel >= 1) {
            state.peeling = false;
          }
        }
        state.dragTiltX += (state.targetTiltX - state.dragTiltX) * DRAG_TILT_SMOOTHING;
        state.dragTiltY += (state.targetTiltY - state.dragTiltY) * DRAG_TILT_SMOOTHING;
        state.targetTiltX *= 0.90;
        state.targetTiltY *= 0.90;
        state.velX *= 0.86;
        state.velY *= 0.86;
        state.rawVx *= 0.86;
      } else if (state.sticking) {
        state.peel = Math.max(0, state.peel - dt * ANIM_SPEED);
        state.lift = Math.max(0, state.lift - dt * ANIM_SPEED);
        state.dragTiltX *= 0.88;
        state.dragTiltY *= 0.88;
        if (state.peel <= 0.01 && state.lift <= 0.01) {
          state.peel = 0;
          state.lift = 0;
          state.sticking = false;
          state.pasting = 0;
          state.card.classList.remove('is-settling');
        }
      } else {
        state.dragTiltX *= 0.88;
        state.dragTiltY *= 0.88;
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

      const settled =
        !state.held &&
        !state.sticking &&
        state.peel <= 0.001 &&
        state.lift <= 0.001 &&
        state.uHeld <= 0.005 &&
        Math.abs(state.displayScale - REST_SCALE) < 0.002 &&
        Math.abs(state.airX) < 0.005 &&
        Math.abs(state.airY) < 0.005 &&
        Math.abs(state.airVelX) < 0.004 &&
        Math.abs(state.airVelY) < 0.004 &&
        Math.abs(state.swingAngle) < 0.05 &&
        Math.abs(state.swingVel) < 0.04 &&
        Math.abs(state.dragTiltX) < 0.05 &&
        Math.abs(state.dragTiltY) < 0.05;

      if (settled) {
        state.peel = 0;
        state.lift = 0;
        state.uHeld = 0;
        state.displayScale = REST_SCALE;
        state.velX = 0;
        state.velY = 0;
        state.rawVx = 0;
        state.airX = 0;
        state.airY = 0;
        state.airVelX = 0;
        state.airVelY = 0;
        state.swingAngle = 0;
        state.swingVel = 0;
        state.dragTiltX = 0;
        state.dragTiltY = 0;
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
      state.displayScale = REST_SCALE;
      state.velX = 0;
      state.velY = 0;
      state.rawVx = 0;
      state.airX = 0;
      state.airY = 0;
      state.airVelX = 0;
      state.airVelY = 0;
      state.swingAngle = 0;
      state.swingVel = 0;
      state.dragTiltX = 0;
      state.dragTiltY = 0;
      state.targetTiltX = 0;
      state.targetTiltY = 0;
      state.held = false;
      state.peeling = false;
      state.sticking = false;
      state.pasting = 0;
      state.card.classList.remove('is-dragging', 'is-settling');
      state.inner.style.transform = '';
      drawSticker(state);
    }

    function attachFallbackClick(card) {
      card.addEventListener('click', event => {
        event.preventDefault();
        hasNavigatedFromHero = true;
        goToSection('services', { historyMode: 'push' });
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
          uScale: gl.getUniformLocation(program, 'uScale'),
          uElevation: gl.getUniformLocation(program, 'uElevation'),
          uGrabUV: gl.getUniformLocation(program, 'uGrabUV'),
          uHeld: gl.getUniformLocation(program, 'uHeld'),
          uAirDrag: gl.getUniformLocation(program, 'uAirDrag'),
          uTime: gl.getUniformLocation(program, 'uTime'),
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
        peeling: false,
        sticking: false,
        grabUV: [0.5, 0.5],
        uHeld: 0,
        velX: 0,
        velY: 0,
        rawVx: 0,
        airX: 0,
        airY: 0,
        airVelX: 0,
        airVelY: 0,
        swingAngle: 0,
        swingVel: 0,
        lastVelX: 0,
        lastVelY: 0,
        elapsedTime: 0,
        dragTiltX: 0,
        dragTiltY: 0,
        targetTiltX: 0,
        targetTiltY: 0,
        dragOrigX: 0,
        dragOrigY: 0,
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

      card.addEventListener('pointerdown', event => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        event.preventDefault();

        state.pointerId = event.pointerId;
        try {
          card.setPointerCapture(event.pointerId);
        } catch (e) {}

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
        card.style.right = 'auto';
        card.style.bottom = 'auto';
        card.style.left = origX + 'px';
        card.style.top = origY + 'px';
        card.classList.add('is-placed');

        state.dragOrigX = origX;
        state.dragOrigY = origY;

        const rect = inner.getBoundingClientRect();
        const ox = event.clientX - rect.left;
        const oy = event.clientY - rect.top;
        inner.style.transformOrigin = ox + 'px ' + oy + 'px';

        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = event.clientX - cx;
        const dy = event.clientY - cy;
        state.grabDx = Math.abs(dx) + Math.abs(dy) > 0.5 ? dx : 1;
        state.grabDy = Math.abs(dx) + Math.abs(dy) > 0.5 ? dy : 1;
        state.peelAngle = Math.atan2(state.grabDy, state.grabDx);

        const artRect = art.getBoundingClientRect();
        state.grabUV[0] = clamp((event.clientX - artRect.left) / Math.max(1, artRect.width), 0, 1);
        state.grabUV[1] = clamp(1.0 - (event.clientY - artRect.top) / Math.max(1, artRect.height), 0, 1);

        topZ = Math.max(topZ + 1, 1000);
        card.style.zIndex = String(topZ);
        card.classList.remove('is-settling');
        card.classList.add('is-dragging');
        document.body.classList.add('is-dragging-sticker');

        state.peel = 0.12;
        state.lift = 0.18;
        state.uHeld = 0.25;
        state.velX = 0;
        state.velY = 0;
        state.rawVx = 0;
        state.airX = 0;
        state.airY = 0;
        state.airVelX = 0;
        state.airVelY = 0;
        state.swingAngle = 0;
        state.swingVel = 0;
        state.lastVelX = 0;
        state.lastVelY = 0;
        state.pasting = 0;
        state.held = true;
        state.peeling = true;
        state.sticking = false;
        state.dragTiltX = 0;
        state.dragTiltY = 0;
        state.targetTiltX = 0;
        state.targetTiltY = 0;

        state.dragStartX = event.clientX;
        state.dragStartY = event.clientY;
        state.lastMoveX = event.clientX;
        state.lastMoveY = event.clientY;
        state.lastMoveTime = performance.now();
        state.dragDist = 0;

        drawSticker(state);
        ensureLoop(state);
      });

      card.addEventListener('pointermove', event => {
        if (!state.held || event.pointerId !== state.pointerId) return;

        const moveDx = event.clientX - state.dragStartX;
        const moveDy = event.clientY - state.dragStartY;
        state.dragDist = Math.hypot(moveDx, moveDy);

        card.style.left = (state.dragOrigX + moveDx) + 'px';
        card.style.top = (state.dragOrigY + moveDy) + 'px';

        const now = performance.now();
        const dt = Math.max(4, now - state.lastMoveTime);
        state.lastMoveTime = now;

        const vx = ((event.clientX - state.lastMoveX) / dt) * 16;
        const vy = ((event.clientY - state.lastMoveY) / dt) * 16;
        state.lastMoveX = event.clientX;
        state.lastMoveY = event.clientY;

        state.velX = clamp(vx / 18, -1, 1);
        state.velY = clamp(vy / 18, -1, 1);
        state.rawVx = vx;
        state.lastVelX = vx;
        state.lastVelY = vy;
        state.targetTiltY = clamp(vx * DRAG_TILT_SENSITIVITY, -maxTilt, maxTilt);
        state.targetTiltX = clamp(-vy * DRAG_TILT_SENSITIVITY, -maxTilt, maxTilt);
      });

      function onPointerRelease(event) {
        if (!state.held || event.pointerId !== state.pointerId) return;

        try {
          card.releasePointerCapture(event.pointerId);
        } catch (e) {}

        state.held = false;
        state.pointerId = null;
        state.velX = 0;
        state.velY = 0;
        state.rawVx = 0;
        card.classList.remove('is-dragging');
        document.body.classList.remove('is-dragging-sticker');

        state.dragDist = Math.hypot(
          event.clientX - state.dragStartX,
          event.clientY - state.dragStartY
        );

        state.suppressClick = true;
        setTimeout(() => {
          state.suppressClick = false;
        }, 60);

        if (event.type === 'pointerup' && state.dragDist < 6) {
          resetTapImmediate(state);
          hasNavigatedFromHero = true;
          goToSection('services', { historyMode: 'push' });
          return;
        }

        const recentlyMoved = performance.now() - state.lastMoveTime < 140;
        const dirX = recentlyMoved && Math.abs(state.lastVelX) > 0.25 ? state.lastVelX : state.grabDx;
        const dirY = recentlyMoved && Math.abs(state.lastVelY) > 0.25 ? state.lastVelY : state.grabDy;
        state.peelAngle = Math.atan2(-dirY, -dirX);
        if (state.peel >= 0.95) {
          state.peel = 1;
        }
        state.peeling = false;
        state.sticking = true;
        state.pasting = 1.0;
        card.classList.add('is-settling');
        ensureLoop(state);
      }

      card.addEventListener('pointerup', onPointerRelease);
      card.addEventListener('pointercancel', onPointerRelease);

      card.addEventListener('click', event => {
        if (state.suppressClick) {
          event.preventDefault();
          event.stopPropagation();
          state.suppressClick = false;
          return;
        }
        event.preventDefault();
        hasNavigatedFromHero = true;
        goToSection('services', { historyMode: 'push' });
      });

      stickerStates.push(state);
    });

    function resizeAllStickers() {
      stickerStates.forEach(state => {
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

    const collageEl = document.querySelector('.marketplace-collage');
    if (collageEl && typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(() => {
        requestAnimationFrame(resizeAllStickers);
      });
      ro.observe(collageEl);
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
