(() => {
  const section = document.querySelector('.how-tv');
  if (!section) return;

  const stage = section.querySelector('.htv-stage-column');
  const screen = section.querySelector('.htv-screen');
  const steps = Array.from(section.querySelectorAll('.htv-step-key'));
  const scenes = Array.from(screen.querySelectorAll('.htv-scene'));
  const narrow = window.matchMedia('(max-width: 740px)');
  let active = 0;
  let frameRequested = false;

  function syncScreen() {
    frameRequested = false;
    const viewport = window.innerHeight;
    const bounds = section.getBoundingClientRect();
    if (bounds.bottom <= 0 || bounds.top >= viewport) return;

    const readingLine = narrow.matches
      ? Math.max(viewport * .5, stage.getBoundingClientRect().bottom + viewport * .16)
      : viewport * .47;
    let next = 0;
    for (const [index, step] of steps.entries()) {
      if (step.getBoundingClientRect().top <= readingLine) next = index;
    }
    if (next === active) return;
    scenes[active].classList.remove('is-active');
    scenes[next].classList.add('is-active');
    active = next;
  }

  function queueScreenSync() {
    if (frameRequested) return;
    frameRequested = true;
    window.requestAnimationFrame(syncScreen);
  }

  const visibility = new IntersectionObserver(([entry]) => {
    screen.classList.toggle('is-playing', entry.isIntersecting);
    if (entry.isIntersecting) queueScreenSync();
  }, { threshold: .12 });
  visibility.observe(screen);

  window.addEventListener('scroll', queueScreenSync, { passive: true });
  window.addEventListener('resize', queueScreenSync, { passive: true });
  window.addEventListener('pageshow', queueScreenSync);
  document.fonts.ready.then(queueScreenSync);
  queueScreenSync();
})();
