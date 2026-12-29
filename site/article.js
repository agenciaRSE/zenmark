// Native details and hash links still work if this enhancement cannot load.
(() => {
  const panel = document.querySelector('.toc details');
  if (!panel) return;
  const links = [...panel.querySelectorAll('a')];
  const headings = links.map(link => document.getElementById(link.hash.slice(1)));
  const compact = matchMedia('(max-width: 960px)');
  const adapt = () => { panel.open = !compact.matches; };
  adapt();
  compact.addEventListener('change', adapt);
  panel.addEventListener('click', event => {
    if (compact.matches && event.target.closest('a')) panel.open = false;
  });

  // One highlight follows the reading position, including after opening an answer.
  let previous, pending = false;
  function refresh() {
    pending = false;
    const edge = Math.min(innerHeight * 0.35, 210);
    const current = links[headings.findLastIndex(heading => heading && heading.getBoundingClientRect().top <= edge)];
    if (previous === current) return;
    previous?.removeAttribute('aria-current');
    current?.setAttribute('aria-current', 'location');
    previous = current;
  }
  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(refresh);
  }
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  document.fonts.ready.then(schedule);
})();
