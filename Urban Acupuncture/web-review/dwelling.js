(() => {
  const chapter = document.querySelector('.dwelling');
  if (!chapter) return;
  const stage = chapter.querySelector('.dw-stage');
  const bar = document.querySelector('.topbar');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const city = stage.querySelector('.dw-city'), flat = stage.querySelector('.dw-flat');
  let queued = false;
  let fromLeft, fromRight, progress, lastTick;
  const clamp = value => Math.max(0, Math.min(1, value));
  function ramp(progress, start, finish) {
    const x = clamp((progress - start) / (finish - start));
    return x * x * (3 - 2 * x);
  }
  // Move the full distance from the viewport edge, while reaching full ink
  // early in the journey. Smooth wheel notches without intercepting scroll.
  function remaining(p, start, end) {
    return Math.pow(1 - clamp((p-start)/(end-start)), 1.55);
  }
  function paint(now) {
    queued = false;
    if (!chapter.classList.contains('dw-motion')) return;
    const travel = chapter.offsetHeight - stage.offsetHeight;
    const target = clamp((bar.offsetHeight - chapter.getBoundingClientRect().top) / Math.max(1, travel));
    if (progress === undefined || Math.abs(progress-target) > .67) progress = target;
    const dt = Math.min(40, now - (lastTick ?? now - 16));
    lastTick = now;
    progress += (target-progress) * (1-Math.exp(-dt/145));
    if (Math.abs(progress-target)<.0006) progress=target;
    else requestPaint();
    const p = progress;
    const values = {
      'major': .60 + .40 * ramp(p, 0, .25),
      'mid': .16 + .84 * ramp(p, .04, .49),
      'secondary': .05 + .95 * ramp(p, .19, .69),
      'small': ramp(p, .29, .87),
      'city': ramp(p,.04,.12), 'flat': ramp(p,.32,.40),
      'left': -fromLeft * remaining(p,.04,.44) + 'px',
      'right': fromRight * remaining(p,.32,.83) + 'px',
      'bridge': ramp(p,.81,.94)
    };
    Object.entries(values).forEach(([key, value]) => stage.style.setProperty('--dw-' + key, value));
  }
  function requestPaint() {
    if (!queued) { queued = true; requestAnimationFrame(paint); }
  }
  function measure() {
    const available = innerHeight - bar.offsetHeight;
    chapter.style.setProperty('--dw-nav', bar.offsetHeight + 'px');
    const viewport = innerWidth > 680 ? window.studioViewport?.height ?? innerHeight : innerHeight;
    chapter.classList.toggle('dw-motion', !reduced.matches && viewport > 570 && stage.offsetHeight <= available + 2);
    // offsetLeft is relative to the positioned spread and excludes transforms.
    const margin = stage.querySelector('.dw-spread').offsetLeft;
    fromLeft = margin + city.offsetLeft + city.offsetWidth + 4;
    fromRight = stage.clientWidth - margin - flat.offsetLeft + 4;
    progress = undefined;
    requestPaint();
  }
  addEventListener('scroll', requestPaint, { passive: true });
  addEventListener('resize', measure, { passive: true });
  addEventListener('studio-resize', measure);
  reduced.addEventListener('change', measure);
  new ResizeObserver(measure).observe(stage);
  document.fonts.ready.then(measure);
  measure();
})();
