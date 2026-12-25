document.documentElement.classList.add('js');

const header = document.querySelector('.site-header');
const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 40);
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
    img.loading = 'lazy';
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

  fetch('data/instagram.json')
    .then((res) => (res.ok ? res.json() : []))
    .then((posts) => {
      if (!Array.isArray(posts)) return;
      const valid = posts.filter((p) => p && p.image && p.permalink);
      if (!valid.length) return;

      const primary = document.createElement('div');
      primary.className = 'insta-group';
      valid.forEach((post) => primary.appendChild(buildCard(post, false)));

      // Duplicate track for seamless infinite marquee drift
      const clone = document.createElement('div');
      clone.className = 'insta-group';
      clone.setAttribute('aria-hidden', 'true');
      valid.forEach((post) => clone.appendChild(buildCard(post, true)));

      instaTrack.appendChild(primary);
      instaTrack.appendChild(clone);
      instaTrack.style.setProperty('--insta-duration', `${Math.max(30, valid.length * 5.5)}s`);

      // Pause gently while a visitor touches the filmstrip on mobile
      instaMarquee.addEventListener('touchstart', () => instaMarquee.classList.add('is-paused'), { passive: true });
      instaMarquee.addEventListener('touchend', () => setTimeout(() => instaMarquee.classList.remove('is-paused'), 1200), { passive: true });
      instaMarquee.addEventListener('touchcancel', () => instaMarquee.classList.remove('is-paused'), { passive: true });

      instaSection.hidden = false;
      instaSection.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('is-visible'));
    })
    .catch(() => {});
}
