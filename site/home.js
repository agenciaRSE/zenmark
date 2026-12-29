// Keep the comparison readable without JS. Trace the four routes once on entry.
(() => {
  const menu = document.getElementById('navigation');
  menu.addEventListener('click', event => {
    if (event.target.closest('a')) menu.hidePopover?.();
  });

  // Let iOS Safari apply the control's :active style on touch.
  document.addEventListener('touchstart', () => {}, { passive: true });

  const ledger = document.querySelector('.ledger');
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const threshold = 0.35;
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < threshold) return;
    ledger.classList.add('is-visible');
    observer.disconnect();
    // Let subsequent row hovers replay a single route, even after a resize.
    const pulses = ledger.getAnimations({ subtree: true });
    Promise.allSettled(pulses.map(pulse => pulse.finished))
      .then(() => ledger.classList.remove('is-visible'));
  }, { threshold });
  observer.observe(ledger);
})();
