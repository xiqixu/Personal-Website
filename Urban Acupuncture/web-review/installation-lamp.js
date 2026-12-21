// Coordinates are in the 1200 × 1800 street photograph. Keep the lamp and its
// throw in that space so both follow the camera and the moving collage.
window.createInstallationLamp = function ({ svg, town, defs, element, reduced }) {
  const source = { x: 861, y: 412 };
  const rest = { x: 963, y: 1688 };
  const drawing = element(town, "g", {
    "data-layer": "street-lamp-light", "pointer-events": "none", "aria-hidden": "true"
  });
  const street = town.querySelector('[data-layer="cutouts"]');
  function gradient(type, id, attributes, stops) {
    const paint = element(defs, type, { id, ...attributes });
    for (const [offset, color, opacity] of stops) {
      element(paint, "stop", { offset, "stop-color": color, "stop-opacity": opacity });
    }
    return "url(#" + id + ")";
  }
  const shaftColor = gradient("linearGradient", "street-lamp-shaft", {
    x1: "0%", y1: "0%", x2: "0%", y2: "100%"
  }, [
    [0, "#fff4ab", .64], [.15, "#ffeeb7", .38], [.58, "#ffebaf", .24],
    [.93, "#ffe39e", .19], [1, "#ffe8a8", .045]
  ]);
  const groundColor = gradient("radialGradient", "street-lamp-ground", {}, [
    [0, "#fff3bb", .75], [.53, "#ffe49d", .50], [.85, "#fbe39c", .16], [1, "#ffe7aa", 0]
  ]);
  const haloColor = gradient("radialGradient", "street-lamp-halo", {}, [
    [0, "#fff6b8", .8], [.25, "#ffeaa7", .52], [.65, "#ffe3a0", .16], [1, "#ffe6a8", 0]
  ]);
  const feather = element(defs, "filter", {
    id: "street-lamp-penumbra", x: "-15%", y: "-6%", width: "130%", height: "112%"
  });
  element(feather, "feGaussianBlur", { stdDeviation: 7 });
  const beam = element(drawing, "g", { "data-layer": "lamp-beam" });
  const shaft = element(beam, "path", { fill: shaftColor, filter: "url(#street-lamp-penumbra)" });
  const pool = element(drawing, "g", { "data-layer": "lamp-pool" });
  const spill = element(pool, "ellipse", { fill: groundColor });
  element(drawing, "ellipse", { cx: source.x, cy: source.y + 6, rx: 74, ry: 49, fill: haloColor });
  // Match the shallow underside of the existing lamp head in the photograph.
  element(drawing, "path", {
    d: "M838 409 Q854 413 889 410 Q875 416 851 415 Q842 414 838 409Z", fill: "#fff3b9"
  });
  const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
  let x = rest.x, y = rest.y, goalX = x, goalY = y, vx = 0, vy = 0;
  let frame = 0, previousTime = 0, interactive = false, lastLevel = -1;

  function aim() {
    const depth = y - source.y;
    const width = depth * .225;
    shaft.setAttribute("d", `M${source.x - 13} ${source.y} L${source.x + 14} ${source.y}
      L${x + width} ${y - 6} Q${x} ${y + 28} ${x - width} ${y + 1}Z`);
    pool.setAttribute("transform", `translate(${x} ${y}) rotate(-3)`);
    spill.setAttribute("rx", width * 1.08);
    spill.setAttribute("ry", 37 * depth / (rest.y - source.y));
  }
  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = 0;
    vx = vy = 0;
    x = goalX = rest.x;
    y = goalY = rest.y;
    aim();
  }
  function swing(now) {
    const dt = Math.min(.033, (now - previousTime) / 1000);
    previousTime = now;
    // A short, damped swing catches a change of direction, then settles.
    vx += ((goalX - x) * 47 - vx * 9.8) * dt;
    vy += ((goalY - y) * 47 - vy * 9.8) * dt;
    x += vx * dt;
    y += vy * dt;
    if (Math.hypot(goalX - x, goalY - y) < .4 && Math.hypot(vx, vy) < 1.5) {
      x = goalX; y = goalY; vx = vy = 0; frame = 0;
    } else {
      frame = requestAnimationFrame(swing);
    }
    aim();
  }
  function target(px, py) {
    if (px === goalX && py === goalY) return;
    goalX = px;
    goalY = py;
    if (!frame) {
      previousTime = performance.now();
      frame = requestAnimationFrame(swing);
    }
  }
  function follow(event) {
    if (!interactive || reduced.matches || document.hidden || !event.isPrimary) return;
    const matrix = town.getScreenCTM();
    if (!matrix || !matrix.a || !matrix.d) return;
    const pointer = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const drop = pointer.y - source.y, reach = 92 + Math.max(0, drop) * .61;
    if (drop < 28 || pointer.y > 1900 || Math.abs(pointer.x - source.x) > reach) {
      target(rest.x, rest.y);
      return;
    }
    // Project the cursor direction onto the street. The landing remains on the
    // ground plane even when the pointer crosses a higher window or the pier.
    const groundY = clamp(1490 + (pointer.y - 680) * .26, 1470, 1790);
    const groundX = source.x + (pointer.x - source.x) / drop * (groundY - source.y);
    target(clamp(groundX, 324, 1430), groundY);
  }
  svg.addEventListener("pointermove", follow, { passive: true });
  svg.addEventListener("pointerdown", follow, { passive: true });
  function returnToStreet() { if (interactive) target(rest.x, rest.y); }
  svg.addEventListener("pointerleave", returnToStreet);
  svg.addEventListener("pointercancel", returnToStreet);
  svg.addEventListener("pointerup", e => { if (e.pointerType === "touch") returnToStreet(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) reset(); });
  new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) reset(); }).observe(svg);
  aim();
  drawing.setAttribute("opacity", 0);
  return function drawLamp(level, finished) {
    if (lastLevel !== level) {
      drawing.setAttribute("opacity", level);
      // Darken only photographic surfaces; removed sky and margins retain the paper colour.
      street.style.filter = level ? `brightness(${1 - level * .21})` : "";
      lastLevel = level;
    }
    const enabled = finished && level > 0 && !reduced.matches;
    if (interactive !== enabled) reset();
    interactive = enabled;
  };
};
