document.documentElement.classList.add('js');

const header = document.querySelector('.site-header');
let isHeaderScrolled = false;
const onScroll = () => {
  const y = window.scrollY;
  // Hysteresis gap prevents rapid toggling / vibration around the scroll threshold
  if (!isHeaderScrolled && y > 64) {
    isHeaderScrolled = true;
    header.classList.add('is-scrolled');
  } else if (isHeaderScrolled && y < 20) {
    isHeaderScrolled = false;
    header.classList.remove('is-scrolled');
  }
};
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

const revealItems = document.querySelectorAll('[data-reveal]');
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px -4% 0px', threshold: 0.05 });
  revealItems.forEach((item) => observer.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add('is-visible'));
}

const triggers = Array.from(document.querySelectorAll('.artwork-trigger'));
const lightbox = document.getElementById('lightbox');
if (lightbox && triggers.length && typeof lightbox.showModal === 'function') {
  const lbImg = document.getElementById('lightbox-img');
  const lbTitle = document.getElementById('lightbox-title');
  const lbKicker = document.getElementById('lightbox-kicker');
  const lbCounter = document.getElementById('lightbox-counter');
  const lbClose = document.getElementById('lightbox-close');
  const lbPrev = document.getElementById('lightbox-prev');
  const lbNext = document.getElementById('lightbox-next');
  let activeIndex = 0;
  let lastTrigger = null;
  let touchStartX = null;

  const renderSlide = (index) => {
    activeIndex = (index + triggers.length) % triggers.length;
    const trigger = triggers[activeIndex];
    const img = trigger.querySelector('img');
    lbImg.style.animation = 'none';
    lbImg.offsetHeight;
    lbImg.style.animation = '';
    lbImg.src = img.currentSrc || img.src;
    lbImg.alt = img.alt;
    lbTitle.textContent = trigger.dataset.title || '';
    lbKicker.textContent = trigger.dataset.kicker || '';
    lbCounter.textContent = `${activeIndex + 1} / ${triggers.length}`;
  };

  const openLightbox = (index, trigger) => {
    lastTrigger = trigger;
    renderSlide(index);
    lightbox.showModal();
  };

  triggers.forEach((trigger, index) => {
    trigger.addEventListener('click', () => openLightbox(index, trigger));
  });

  lbClose.addEventListener('click', () => lightbox.close());
  lbPrev.addEventListener('click', () => renderSlide(activeIndex - 1));
  lbNext.addEventListener('click', () => renderSlide(activeIndex + 1));

  lightbox.addEventListener('click', (event) => {
    if (event.target === lightbox || event.target.classList.contains('lightbox-shell') || event.target.classList.contains('lightbox-stage')) {
      lightbox.close();
    }
  });

  lightbox.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') renderSlide(activeIndex - 1);
    else if (event.key === 'ArrowRight') renderSlide(activeIndex + 1);
  });

  lightbox.addEventListener('touchstart', (event) => {
    touchStartX = event.changedTouches[0]?.clientX ?? null;
  }, { passive: true });

  lightbox.addEventListener('touchend', (event) => {
    if (touchStartX === null) return;
    const deltaX = (event.changedTouches[0]?.clientX ?? touchStartX) - touchStartX;
    if (Math.abs(deltaX) > 48) renderSlide(activeIndex + (deltaX < 0 ? 1 : -1));
    touchStartX = null;
  }, { passive: true });

  lightbox.addEventListener('close', () => {
    if (lastTrigger) lastTrigger.focus();
  });
}

// Auto-populated Instagram rolling filmstrip (stays hidden until data/instagram.json has posts)
const instaSection = document.getElementById('instagram');
const instaMarquee = document.getElementById('insta-marquee');
const instaTrack = document.getElementById('insta-track');
if (instaSection && instaMarquee && instaTrack) {
  const buildCard = (post, isClone) => {
    const link = document.createElement('a');
    link.className = 'insta-card';
    link.href = post.permalink;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    if (isClone) link.tabIndex = -1;

    const img = document.createElement('img');
    img.src = post.image;
    img.alt = isClone ? '' : (post.caption || 'AnanyaKriti Instagram post');
    // Load eagerly (all thumbnails combined are ~280 KB) so scrolling never flashes blank boxes
    img.loading = 'eager';
    img.decoding = 'async';
    img.draggable = false;
    link.appendChild(img);

    if (String(post.media_type || '').toUpperCase() === 'VIDEO') {
      const badge = document.createElement('span');
      badge.className = 'insta-badge';
      if (!isClone) badge.setAttribute('aria-label', 'Video post');
      badge.textContent = '▶';
      link.appendChild(badge);
    }

    if (post.caption) {
      const overlay = document.createElement('div');
      overlay.className = 'insta-overlay';
      const cap = document.createElement('span');
      cap.textContent = post.caption;
      overlay.appendChild(cap);
      link.appendChild(overlay);
    }
    return link;
  };

  fetch('data/instagram.json', { cache: 'no-cache' })
    .then((res) => (res.ok ? res.json() : []))
    .then((posts) => {
      if (!Array.isArray(posts)) return;
      const valid = posts.filter((p) => p && p.image && p.permalink);
      if (!valid.length) return;

      const primary = document.createElement('div');
      primary.className = 'insta-group';
      valid.forEach((post) => primary.appendChild(buildCard(post, false)));
      instaTrack.appendChild(primary);

      const addClone = () => {
        const clone = document.createElement('div');
        clone.className = 'insta-group';
        clone.setAttribute('aria-hidden', 'true');
        valid.forEach((post) => clone.appendChild(buildCard(post, true)));
        instaTrack.appendChild(clone);
      };

      // Always keep at least 2 groups, and add extra clones on wide screens / few posts
      // so the right edge never runs out of cards or stops at maxScrollLeft
      const ensureEnoughClones = () => {
        const singleW = primary.getBoundingClientRect().width;
        if (singleW <= 0) return;
        const targetTotal = Math.max(singleW * 2, instaMarquee.clientWidth + singleW * 2);
        const neededGroups = Math.max(2, Math.ceil(targetTotal / singleW));
        while (instaTrack.children.length < neededGroups) {
          addClone();
        }
      };

      instaSection.hidden = false;
      instaSection.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('is-visible'));
      ensureEnoughClones();
      window.addEventListener('resize', ensureEnoughClones, { passive: true });

      const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let isHovered = false;
      let isHolding = false;
      let isDragging = false;
      let dragMoved = false;
      let dragStartX = 0;
      let dragStartScroll = 0;
      let heldCard = null;
      let resumeTimer = null;
      let pausedUntil = 0;
      let lastTime = 0;
      let pos = 0;
      let programmaticScroll = false;
      const SPEED_PX_PER_SEC = 38;

      const getLoopWidth = () => primary.getBoundingClientRect().width;
      const normalize = (value, w) => (w > 0 ? ((value % w) + w) % w : 0);
      const pauseTemporarily = (ms = 1600) => {
        pausedUntil = Math.max(pausedUntil, performance.now() + ms);
        if (resumeTimer) clearTimeout(resumeTimer);
        resumeTimer = setTimeout(() => {
          pos = instaMarquee.scrollLeft;
          lastTime = 0;
        }, ms);
      };
      const clearHeld = () => {
        isHolding = false;
        if (heldCard) {
          heldCard.classList.remove('is-held');
          heldCard = null;
        }
      };

      // Hover pauses gently on desktop so visitors can watch/read a card
      instaMarquee.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse') isHovered = true;
      });
      instaMarquee.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'mouse') {
          isHovered = false;
          if (isDragging) {
            isDragging = false;
            instaMarquee.classList.remove('is-dragging');
            pauseTemporarily(1200);
          }
        }
      });

      // Mouse drag to scrub fast across the filmstrip
      instaMarquee.addEventListener('pointerdown', (e) => {
        const card = e.target.closest('.insta-card');
        if (e.pointerType === 'mouse' && e.button === 0) {
          isDragging = true;
          dragMoved = false;
          dragStartX = e.clientX;
          const w = getLoopWidth();
          dragStartScroll = normalize(instaMarquee.scrollLeft, w);
          instaMarquee.scrollLeft = dragStartScroll;
          pos = dragStartScroll;
          instaMarquee.classList.add('is-dragging');
        } else if (e.pointerType !== 'mouse') {
          // Touch hold pauses immediately and reveals caption cleanly
          isHolding = true;
          if (card) {
            heldCard = card;
            heldCard.classList.add('is-held');
          }
          pauseTemporarily(1500);
        }
      });

      window.addEventListener('pointermove', (e) => {
        if (!isDragging) return;
        const dx = e.clientX - dragStartX;
        if (Math.abs(dx) > 6) dragMoved = true;
        const w = getLoopWidth();
        let next = dragStartScroll - dx;
        if (w > 0) {
          next = normalize(next, w);
          dragStartScroll = next + dx;
        }
        programmaticScroll = true;
        instaMarquee.scrollLeft = next;
        pos = next;
        programmaticScroll = false;
      });

      const endPointer = () => {
        if (isDragging) {
          isDragging = false;
          instaMarquee.classList.remove('is-dragging');
          pauseTemporarily(1400);
        }
        if (isHolding) {
          clearHeld();
          pauseTemporarily(1500);
        }
      };
      window.addEventListener('pointerup', endPointer);
      window.addEventListener('pointercancel', endPointer);

      // Prevent opening Instagram when the user just finished dragging the strip
      instaMarquee.addEventListener('click', (e) => {
        if (dragMoved) {
          e.preventDefault();
          e.stopPropagation();
          dragMoved = false;
        }
      }, true);

      // Trackpad / wheel / touch swipe wraps seamlessly in both directions and pauses briefly
      instaMarquee.addEventListener('wheel', () => pauseTemporarily(1600), { passive: true });
      instaMarquee.addEventListener('scroll', () => {
        if (programmaticScroll) return;
        const w = getLoopWidth();
        if (w <= 0) return;
        const cur = instaMarquee.scrollLeft;
        const wrapped = normalize(cur, w);
        if (Math.abs(cur - wrapped) > 0.5) {
          programmaticScroll = true;
          instaMarquee.scrollLeft = wrapped;
          programmaticScroll = false;
        }
        pos = wrapped;
      }, { passive: true });

      // Clear any lingering focus/hold state when returning from Instagram (fixes dark-box flash)
      const resetInteraction = () => {
        clearHeld();
        isHovered = false;
        isDragging = false;
        dragMoved = false;
        instaMarquee.classList.remove('is-dragging');
        if (document.activeElement && instaMarquee.contains(document.activeElement)) {
          document.activeElement.blur();
        }
        lastTime = 0;
      };
      window.addEventListener('pageshow', resetInteraction);
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) resetInteraction();
      });

      if (!prefersReduced) {
        const tick = (now) => {
          if (!lastTime) lastTime = now;
          const dt = Math.min(0.05, (now - lastTime) / 1000);
          lastTime = now;
          const focusPaused = instaMarquee.contains(document.activeElement);
          if (!document.hidden && !isHovered && !isHolding && !isDragging && !focusPaused && now >= pausedUntil) {
            const w = getLoopWidth();
            if (w > 0) {
              ensureEnoughClones();
              pos = normalize(pos + SPEED_PX_PER_SEC * dt, w);
              programmaticScroll = true;
              instaMarquee.scrollLeft = pos;
              programmaticScroll = false;
            }
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }
    })
    .catch(() => {});
}

// Warm gallery dark mode toggle (light remains default for first-time visitors)
const themeToggle = document.getElementById('theme-toggle');
const themeMeta = document.querySelector('meta[name="theme-color"]');
const applyTheme = (theme) => {
  const isDark = theme === 'dark';
  if (isDark) document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');
  if (themeMeta) themeMeta.content = isDark ? '#1a1210' : '#f8f2e7';
  if (themeToggle) {
    const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';
    themeToggle.setAttribute('aria-label', label);
    themeToggle.setAttribute('title', label);
    themeToggle.setAttribute('aria-pressed', String(isDark));
  }
};
if (themeToggle) {
  applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
  themeToggle.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try { localStorage.setItem('ak-theme', next); } catch {}
  });
}

// Date-scheduled seasonal ribbon (tasteful swap of the existing top bar only)
const topNote = document.getElementById('top-note');
if (topNote) {
  const pad = (n) => String(n).padStart(2, '0');
  const inRange = (now, start, end) => {
    const isFull = start.length === 10;
    const key = isFull
      ? `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
      : `${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    return start <= end ? (key >= start && key <= end) : (key >= start || key <= end);
  };
  const forcedSeason = new URLSearchParams(window.location.search).get('season');

  fetch('data/seasons.json')
    .then((res) => (res.ok ? res.json() : []))
    .then((seasons) => {
      if (!Array.isArray(seasons)) return;
      const now = new Date();
      const match = forcedSeason
        ? seasons.find((s) => s && s.id === forcedSeason)
        : seasons.find((s) => s && s.start && s.end && inRange(now, s.start, s.end));
      if (!match) return;
      const left = document.getElementById('top-note-left');
      const sym = document.getElementById('top-note-symbol');
      const right = document.getElementById('top-note-right');
      if (match.bg) topNote.style.setProperty('--banner-bg', match.bg);
      if (match.color) topNote.style.setProperty('--banner-color', match.color);
      if (match.accent) topNote.style.setProperty('--banner-accent', match.accent);
      if (left && match.left) left.textContent = match.left;
      if (sym && match.symbol) sym.textContent = match.symbol;
      if (right && match.right) right.textContent = match.right;
      if (match.id === 'jur-sital' || match.id === 'chhath') {
        if (left) left.setAttribute('lang', 'mai');
      }
    })
    .catch(() => {});
}
