(() => {
  const reel = document.querySelector('[data-hero-reel]');
  if (!reel) return;

  const track = reel.querySelector('.tt8-strip-track');
  const hero = reel.closest('section') || reel;
  const cards = [...track.querySelectorAll('.tt8-tile')];
  if (cards.length < 2) return;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const hoverPointer = matchMedia('(hover: hover) and (pointer: fine)');
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lift = cards.map(() => 0);
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
  const drift = .18;
  let position = 0;
  let spacing;
  let radius;
  let frame = 0;
  let lastFrame;
  let visible = false;
  let hoveredCard;
  let keyboardFocused = false;
  let velocity = drift;
  let glide;
  let drag;
  let lastScroll = window.scrollY;

  function offsetFromCenter(index) {
    const offset = index - position;
    return offset - Math.round(offset / cards.length) * cards.length;
  }

  function draw() {
    cards.forEach((card, index) => {
      const angle = offsetFromCenter(index) * spacing / radius;
      const amount = Math.abs(angle);
      if (amount >= .94) {
        card.style.visibility = 'hidden';
        return;
      }
      const depth = radius * (1 - Math.cos(angle));
      const x = radius * Math.sin(angle);
      const rise = lift[index];
      const y = -14 * (angle / .593) ** 2 - rise * 8;
      const z = depth + rise * 64;
      const turn = -angle * (1 - rise * .45);
      card.style.visibility = '';
      card.style.opacity = Math.min(1, (.94 - amount) / .14);
      card.style.zIndex = rise > .02 ? '2' : '';
      card.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, ${z.toFixed(2)}px) translate(-50%, -50%) rotateY(${turn.toFixed(4)}rad)`;
    });
  }

  function fit() {
    if (reducedMotion.matches) return;
    const width = reel.clientWidth;
    const gap = Math.min(23, Math.max(12, width * .014));
    spacing = cards[0].offsetWidth + gap;
    radius = Math.max(width * .72, spacing * 2.6);
    track.style.perspective = radius / 1.17 + 'px';
    draw();
  }

  function advance(now) {
    frame = 0;
    const seconds = lastFrame === undefined ? 0 : Math.min(.04, (now - lastFrame) / 1000);
    lastFrame = now;
    const leanStep = 1 - Math.exp(-7 * seconds);
    const liftStep = 1 - Math.exp(-13 * seconds);
    pointer.x += (pointer.targetX - pointer.x) * leanStep;
    pointer.y += (pointer.targetY - pointer.y) * leanStep;
    track.style.perspectiveOrigin = `${(50 + pointer.x * 15).toFixed(2)}% ${(50 + pointer.y * 12).toFixed(2)}%`;
    cards.forEach((card, index) => {
      const target = Number(card === hoveredCard && !drag?.active);
      lift[index] += (target - lift[index]) * liftStep;
      if (Math.abs(target - lift[index]) < .004) lift[index] = target;
    });
    if (glide) {
      const progress = Math.min(1, (now - glide.start) / glide.duration);
      position = glide.from + (glide.to - glide.from) * (1 - (1 - progress) ** 3);
      if (progress === 1) glide = undefined;
    } else if (!drag?.active) {
      const target = keyboardFocused ? 0 : drift * (hoveredCard ? .12 : 1);
      velocity = target + (velocity - target) * Math.exp(-3 * seconds);
      position += velocity * seconds;
    }
    draw();
    sync();
  }

  function sync() {
    const running = visible && !document.hidden && !reducedMotion.matches;
    if (running && !frame) frame = requestAnimationFrame(advance);
    if (!running) {
      cancelAnimationFrame(frame);
      frame = 0;
      lastFrame = undefined;
    }
  }

  function syncPreference() {
    reel.classList.toggle('is-3d', !reducedMotion.matches);
    if (reducedMotion.matches) {
      resetPointer();
      lift.fill(0);
      glide = drag = undefined;
      velocity = 0;
      reel.classList.remove('is-dragging');
      track.style.perspectiveOrigin = '';
      for (const card of cards) {
        card.style.transform = '';
        card.style.opacity = '';
        card.style.visibility = '';
        card.style.zIndex = '';
      }
    } else {
      fit();
    }
    sync();
  }

  function resetPointer() {
    pointer.targetX = pointer.targetY = 0;
    hoveredCard = undefined;
  }

  function canLean(event) {
    return event.pointerType === 'mouse' && hoverPointer.matches && !reducedMotion.matches;
  }

  hero.addEventListener('pointermove', (event) => {
    if (!canLean(event)) return;
    const bounds = hero.getBoundingClientRect();
    pointer.targetX = clamp((event.clientX - bounds.left) * 2 / bounds.width - 1, -1, 1);
    pointer.targetY = clamp((event.clientY - bounds.top) * 2 / Math.min(bounds.height, innerHeight) - 1, -1, 1);
  });
  hero.addEventListener('pointerleave', resetPointer);
  for (const card of cards) {
    card.addEventListener('pointerenter', (event) => {
      if (canLean(event)) hoveredCard = card;
    });
    card.addEventListener('pointerleave', () => {
      if (hoveredCard === card) hoveredCard = undefined;
    });
  }

  function glideTo(to, duration) {
    glide = { from: position, to, start: performance.now(), duration };
    velocity = 0;
  }

  reel.addEventListener('pointerdown', (event) => {
    if (reducedMotion.matches || !event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, velocity: 0, active: false };
  });
  reel.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.active) {
      const x = Math.abs(event.clientX - drag.x);
      if (x < 6 || x < Math.abs(event.clientY - drag.y)) return;
      drag.active = true;
      glide = undefined;
      hoveredCard = undefined;
      reel.setPointerCapture(event.pointerId);
      reel.classList.add('is-dragging');
    }
    const delta = (drag.x - event.clientX) / spacing;
    const seconds = Math.max(.001, (event.timeStamp - drag.time) / 1000);
    position += delta;
    drag.velocity = drag.velocity * .7 + delta / seconds * .3;
    drag.x = event.clientX;
    drag.time = event.timeStamp;
    draw();
  });
  function endDrag(event) {
    if (drag?.id !== event.pointerId) return;
    if (drag.active) {
      const fling = event.type === 'pointerup' && event.timeStamp - drag.time <= 90 ? drag.velocity : 0;
      velocity = clamp(fling, -2600 / spacing, 2600 / spacing);
      reel.classList.remove('is-dragging');
    } else if (event.type === 'pointerup' && event.target instanceof Element) {
      const index = cards.indexOf(event.target.closest('.tt8-tile'));
      if (index !== -1) {
        const offset = offsetFromCenter(index);
        if (Math.abs(offset * spacing) > 6) glideTo(position + offset, 520);
      }
    }
    drag = undefined;
  }
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  reel.addEventListener('lostpointercapture', endDrag);
  reel.addEventListener('dragstart', (event) => event.preventDefault());

  reel.addEventListener('focus', () => { keyboardFocused = reel.matches(':focus-visible'); });
  reel.addEventListener('blur', () => { keyboardFocused = false; });
  reel.addEventListener('keydown', (event) => {
    if (reducedMotion.matches || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    keyboardFocused = true;
    glideTo((glide?.to ?? position) + (event.key === 'ArrowRight' ? 1 : -1), 280);
  });

  window.addEventListener('scroll', () => {
    const delta = window.scrollY - lastScroll;
    lastScroll = window.scrollY;
    if (!visible || reducedMotion.matches || drag?.active || glide) return;
    velocity = clamp(velocity + delta * 1.5 / spacing, -720 / spacing, 720 / spacing);
  }, { passive: true });

  new ResizeObserver(fit).observe(reel);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(reel);
  reducedMotion.addEventListener('change', syncPreference);
  hoverPointer.addEventListener('change', resetPointer);
  document.addEventListener('visibilitychange', sync);
  syncPreference();
})();
