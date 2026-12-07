export function createScrollEffects(app) {
  let firstFrame;
  let observer;
  let removeScroll;
  function startEffects(preserveScroll = false) {
    if (!preserveScroll) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    cancelAnimationFrame(firstFrame);
    firstFrame = requestAnimationFrame(setupScrollEffects);
  }

  function setupScrollEffects() {
    const elements = app.querySelectorAll('.reveal, .word-reveal');
    if (!('IntersectionObserver' in window)) {
      elements.forEach(el => el.classList.add('in-view'));
      return;
    }
    observer?.disconnect();
    observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: .16, rootMargin: '0px 0px -7% 0px' });
    elements.forEach(el => observer.observe(el));
    const syncScroll = () => {
      document.documentElement.style.setProperty('--scroll-shift', `${window.scrollY * .08}px`);
      app.querySelector('.topbar')?.classList.toggle('scrolled', window.scrollY > 18);
    };

    removeScroll?.();
    window.addEventListener('scroll', syncScroll, { passive: true });
    removeScroll = () => window.removeEventListener('scroll', syncScroll);
    syncScroll();
  }

  function dispose() {
    cancelAnimationFrame(firstFrame);
    observer?.disconnect();
    removeScroll?.();
    document.documentElement.style.removeProperty('--scroll-shift');
  }

  return { start: startEffects, dispose };
}
