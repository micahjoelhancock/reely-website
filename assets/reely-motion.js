(() => {

  const clips = {
    "roxy": "/assets/video/da89e3348e.mp4",
    "body": "/assets/video/ba0fd6f4d0.mp4",
    "roofus": "/assets/video/8ac2206f9a.mp4",
    "monti": "/assets/video/1345d583fe.mp4"
};
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const digits = new Intl.NumberFormat('en-US');
  const fadeIn = 340;
  const holdDuration = 1050;
  const fadeOut = 360;
  const loopEase = 'cubic-bezier(.38, 0, .27, 1)';

  const hoverPointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  document.querySelectorAll('#top.ca-hx, .reely-motion, .ms-stage, .htv-screen').forEach((panel) => {
    const grid = panel.querySelector('.mg-grid');
    const surface = grid ?? panel;
    const hero = panel.id === 'top';
    const glow = document.createElement('div');
    glow.className = 'reely-panel-glow';
    glow.setAttribute('aria-hidden', 'true');
    surface.prepend(glow);

    const target = { x: 0, y: 0 };
    const light = { x: 0, y: 0 };
    const trail = { x: 0, y: 0 };
    let inside = false;
    let strength = 0;
    let frame = 0;
    let radius = 0;

    function renderGlow() {
      frame = 0;
      if (reducedMotion.matches || !hoverPointer.matches) {
        inside = false;
        strength = 0;
        glow.style.setProperty('--glow', '0');
        return;
      }
      light.x += (target.x - light.x) * .3;
      light.y += (target.y - light.y) * .3;
      trail.x += (light.x - trail.x) * .07;
      trail.y += (light.y - trail.y) * .07;
      strength += (Number(inside) - strength) * (inside ? .16 : .09);
      const bounds = glow.getBoundingClientRect();
      if (!bounds.width) return;
      const scale = grid ? glow.offsetWidth / bounds.width : 1;
      glow.style.setProperty('--x', ((light.x - bounds.left) * scale).toFixed(1) + 'px');
      glow.style.setProperty('--y', ((light.y - bounds.top) * scale).toFixed(1) + 'px');
      glow.style.setProperty('--trail-x', ((trail.x - bounds.left) * scale).toFixed(1) + 'px');
      glow.style.setProperty('--trail-y', ((trail.y - bounds.top) * scale).toFixed(1) + 'px');
      glow.style.setProperty('--radius', radius * scale + 'px');
      glow.style.setProperty('--trail-radius', radius * scale * .8 + 'px');
      glow.style.setProperty('--glow', strength < .004 ? '0' : strength.toFixed(3));

      const moving = Math.hypot(target.x - trail.x, target.y - trail.y) > .5;
      if (inside ? grid || moving || strength < .996 : strength >= .004) queueGlow();
    }

    function queueGlow() {
      if (!frame) frame = requestAnimationFrame(renderGlow);
    }

    panel.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse' || !hoverPointer.matches || reducedMotion.matches) return;
      target.x = event.clientX;
      target.y = event.clientY;
      if (!inside && strength < .004) {
        Object.assign(light, target);
        Object.assign(trail, target);
      }
      inside = true;
      radius = hero ? Math.max(100, Math.min(230, panel.clientWidth * .2))
        : Math.max(82, Math.min(182, panel.clientWidth * .3));
      queueGlow();
    });
    panel.addEventListener('pointerleave', () => {
      inside = false;
      if (strength >= .004) queueGlow();
    });
    reducedMotion.addEventListener('change', queueGlow);
    hoverPointer.addEventListener('change', queueGlow);
  });

  document.querySelectorAll('.reely-motion').forEach((card) => {
    const svg = card.querySelector('.scene');
    const content = svg.querySelector('.scene-content');
    const benefit = card.closest('#difference .tt7-sc');
    const videos = [...svg.querySelectorAll('video[data-clip]')];
    const cycleVideos = videos.filter((video) => content.contains(video));
    const counters = [...svg.querySelectorAll('[data-to]')].map((node) => ({
      node,
      from: Number(node.dataset.from),
      to: Number(node.dataset.to),
      delay: Number(node.dataset.delay),
      length: Number(node.dataset.length),
      prefix: node.dataset.prefix,
    }));
    let visible = false;
    let hovered = false;
    let frameId = 0;
    let clock;
    let motionEnd = 0;
    let holding = false;

    function renderNumbers(time) {
      for (const { node, from, to, delay, length, prefix } of counters) {
        const progress = Math.max(0, Math.min(1, (time - delay) / length));
        const eased = progress * progress * (3 - 2 * progress);
        const value = prefix + digits.format(Math.round(from + (to - from) * eased));
        if (node.textContent !== value) node.textContent = value;
      }
    }

    function syncVideos(running) {
      for (const video of videos) {
        const shouldPlay = running && (!holding || !cycleVideos.includes(video));
        if (shouldPlay) {
          if (!video.hasAttribute('src')) video.src = clips[video.dataset.clip];
          if (video.paused) video.play().catch(() => {});
        } else {
          video.pause();
        }
      }
    }

    function advance() {
      const elapsed = Number(clock.currentTime) || 0;
      renderNumbers(elapsed);
      if (elapsed >= motionEnd) {
        holding = true;
        cycleVideos.forEach((video) => video.pause());
        return;
      }
      frameId = requestAnimationFrame(advance);
    }

    function syncActivity() {
      const running = Boolean(clock) && visible && !document.hidden && (!benefit || (hovered && !reducedMotion.matches));
      card.classList.toggle('paused', Boolean(clock) && !running);
      if (clock && clock.playState !== 'finished') {
        if (running) clock.play();
        else clock.pause();
      }
      syncVideos(running);
      cancelAnimationFrame(frameId);
      if (clock && running && !holding && (counters.length || cycleVideos.length)) {
        frameId = requestAnimationFrame(advance);
      }
    }

    function beginCycle() {
      clock?.cancel();
      card.classList.remove('playing', 'paused');
      for (const video of cycleVideos) {
        if (video.readyState) video.currentTime = 0;
      }
      renderNumbers(0);
      holding = false;
      void svg.getBoundingClientRect();
      card.classList.add('playing');
      const motion = svg.getAnimations({ subtree: true });
      motionEnd = Math.max(
        fadeIn,
        ...motion.map((animation) => animation.effect.getComputedTiming().endTime),
        ...counters.map(({ delay, length }) => delay + length),
      );
      const holdEnd = motionEnd + holdDuration;
      const duration = holdEnd + fadeOut;
      const cycle = content.animate([
        { opacity: 0, offset: 0, easing: loopEase },
        { opacity: 1, offset: fadeIn / duration },
        { opacity: 1, offset: holdEnd / duration, easing: loopEase },
        { opacity: 0, offset: 1 },
      ], { duration, fill: 'both' });
      clock = cycle;
      syncActivity();
      cycle.finished.then(() => {
        if (clock === cycle) beginCycle();
      }, () => {});
    }

    function syncBenefit() {
      if (visible && hovered && !reducedMotion.matches && !clock) beginCycle();
      else syncActivity();
    }

    if (benefit) {
      benefit.addEventListener('pointerenter', (event) => {
        if (event.pointerType !== 'mouse') return;
        hovered = true;
        syncBenefit();
      });
      benefit.addEventListener('pointerleave', () => {
        hovered = false;
        syncActivity();
      });
      reducedMotion.addEventListener('change', syncBenefit);
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= .1;
      if (benefit) syncBenefit();
      else if (entry.intersectionRatio >= .38 && !reducedMotion.matches && !clock) beginCycle();
      else syncActivity();
    }, { threshold: [0, .1, .38] });

    observer.observe(svg);
    document.addEventListener('visibilitychange', syncActivity);
  });

})();
