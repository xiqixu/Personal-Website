(() => {
  const canvas = document.querySelector('.dw-flow');
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;

  const stage = canvas.parentElement;
  const toggles = document.querySelectorAll('[data-motion]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const glyphs = '.-:+=1*%#@';
  const atlas = document.createElement('canvas');
  const ink = atlas.getContext('2d');
  let rows, columns, cellWidth, cellHeight, weight;
  let visible = false, paused = false, timer = 0, time = 0;

  function layout() {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const scale = Math.min(devicePixelRatio || 1, 2, 2200 / box.width);
    canvas.width = Math.round(box.width * scale);
    canvas.height = Math.round(box.height * scale);
    cellWidth = Math.max(6, Math.round(6 * scale));
    cellHeight = Math.max(11, Math.round(11 * scale));
    columns = Math.ceil(canvas.width / cellWidth);
    rows = Math.ceil(canvas.height / cellHeight);

    // Rasterize the alphabet once so the flow stays sharp on a fixed grid.
    atlas.width = cellWidth * glyphs.length;
    atlas.height = cellHeight;
    ink.fillStyle = '#494a43';
    ink.font = cellHeight * .9 + 'px Consolas, monospace';
    [...glyphs].forEach((symbol, i) => ink.fillText(symbol, i * cellWidth, cellHeight * .8));

    // Gently thin the texture behind the live text and apartment walls.
    const regions = [...stage.querySelectorAll('.dw-copy, .dw-plate, .dw-bridge, .dw-foot')]
      .map(el => ({box:el.getBoundingClientRect(), floor:el.matches('.dw-plate') ? .035 : .20}));
    weight = new Float32Array(rows * columns);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        const px = box.left + x * cellWidth / scale, py = box.top + y * cellHeight / scale;
        let strength = 1;
        for (const {box:r, floor} of regions) {
          const distance = Math.max(r.left - px, px - r.right, r.top - py, py - r.bottom);
          strength = Math.min(strength, Math.max(floor, (floor < .1 ? .12 : .5) + distance / 90));
        }
        weight[y * columns + x] = strength;
      }
    }
    paint();
  }

  function paint() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < rows; y++) {
      const v = y / rows;
      const centre = .53 + .18 * Math.cos(5 * v + .5 * Math.sin(time));
      for (let x = 0; x < columns; x++) {
        const u = x / columns;
        const envelope = 1 - Math.abs(u - centre) / .38;
        if (envelope <= 0) continue;
        const warp = 2.1 * Math.sin(u * 13 + v * 7 + time) + Math.sin(v * 16 - time);
        const wave = Math.sin((u - centre) * 25 + warp + time);
        const grain = Math.sin(x * 1.73 + y * 4.91 + Math.sin(y + time));
        const ripple = Math.cos(u * 95 - v * 28 + 2 * time + warp);
        const level = envelope - .94 * Math.abs(wave) + .18 * ripple + .11 * grain;
        if (level < .11) continue;
        const index = Math.min(glyphs.length - 1, Math.floor(level * 8));
        ctx.globalAlpha = weight[y * columns + x] * Math.min(.46, (level - .1) * .83);
        ctx.drawImage(atlas, index * cellWidth, 0, cellWidth, cellHeight,
          x * cellWidth, y * cellHeight, cellWidth, cellHeight);
      }
    }
  }
  function tick() {
    time += .027;
    paint();
    timer = setTimeout(tick, 83);
  }
  function sync() {
    clearTimeout(timer);
    toggles.forEach(button => {
      button.hidden = reduced.matches;
      button.textContent = (paused ? 'Resume' : 'Pause') + ' background motion';
    });
    document.documentElement.classList.toggle('motion-paused', paused || reduced.matches || document.hidden);
    if (visible && !paused && !document.hidden && !reduced.matches) tick();
  }
  toggles.forEach(button => button.addEventListener('click', () => {
    paused = !paused;
    sync();
  }));
  reduced.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  new ResizeObserver(layout).observe(stage);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(stage);
  document.fonts.ready.then(layout);
  sync();
})();
