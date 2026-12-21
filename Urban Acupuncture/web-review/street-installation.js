(() => {
  const section = document.getElementById("shade");
  if (!section?.classList.contains("installation")) return;

  const svg = section.querySelector(".installation-scene");
  const figure = section.querySelector(".installation-figure");
  const bar = document.querySelector(".topbar");
  const heading = section.querySelector("[data-installation-heading]");
  const caption = section.querySelector("[data-installation-caption]");
  const controls = section.querySelector(".installation-playback");
  const toggle = controls.querySelector('[data-playback="toggle"]');
  const toggleLabel = toggle.querySelector("[data-playback-label]");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const landedAt = 24, deckStart = 25.4, deckReady = 29.95;
  const mastStart = 30, armsStart = 33, frameReady = 36.9, duration = 51.4;
  const cues = [
    [0, "The street", caption.textContent],
    [6.8, "A delivery beneath the flyover", "The lorry brings the timber and steel to a landing at the foot of the ramp. The mast and roof arms travel in separate packs."],
    [10.7, "Lower the container", "The sling lifts the case clear of the lorry. Once the wheels are clear, the case settles onto the street and its side doors open."],
    [17.7, "Unload the parts", "The mast, steel tower and folded arms travel on three cradles. Each cradle comes out through the open side and settles onto the street."],
    [landedAt, "Light on the landing", "With the load set down, the streetlight comes on."],
    [deckStart, "Set out the platform", "Short feet carry the deck above the street. Timber panels sit on the frame around the mast position."],
    [mastStart, "Raise the mast", "The timber mast meets its steel tower on the ground. Together they turn upright and settle at the centre of the deck."],
    [armsStart, "Fit the folded arms", "The folded arm assemblies lift into place around the mast. Their inner ends meet the hinge seats."],
    [37, "Spread the arms", "The four timber arms swing away from the mast. The perimeter hinges straighten as the roof opens."],
    [42.7, "Complete the roof grid", "The inner beams lower into their seats. Cross-pins secure the ends, and diagonal ties brace the open frame."],
    [46.4, "Fit the fabric sails", "The sails span the finished grid. Their edges draw taut, casting shade over the deck."],
    [duration, "Under the streetlight", "Move across the ground beneath the lamp to make its pool of light sway."]
  ];

  const ns = "http://www.w3.org/2000/svg";
  const clip01 = x => Math.max(0, Math.min(1, x));
  const between = (p, a, b) => clip01((p - a) / (b - a));
  function ease(p, a, b) {
    const t = between(p, a, b);
    return t * t * (3 - 2 * t);
  }
  const move = (x, y) => `translate(${x} ${y})`;
  const transform = (el, value) => el.setAttribute("transform", value);
  function opacity(el, value) {
    el.style.opacity = value;
    el.style.visibility = value <= 0 ? "hidden" : "visible";
  }
  function element(parent, tag, attrs = {}) {
    const el = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    parent.append(el);
    return el;
  }
  const asset = path => window.installationAssets?.[path] ?? path;
  function picture(parent, path, x, y, width, height) {
    return element(parent, "image", { x, y, width, height, href: asset(path), preserveAspectRatio: "none" });
  }
  const group = (parent, name) => element(parent, "g", { "data-layer": name });
  const line = (parent, attrs) => element(parent, "line", attrs);
  const truckPath = name => "assets/landing-truck/" + name + ".svg";
  const modelPath = name => "assets/landing-pavilion/" + name;
  const frameName = i => "p-" + String(i).padStart(2, "0") + ".webp";

  function build() {
    const street = window.LandingCollage;
    const model = window.landingPavilion;
    if (!street?.layers?.length || !model?.count) return;
    const defs = element(svg, "defs");
    const washGradient = element(defs, "radialGradient", { id: "street-paper-wash" });
    for (const [at, alpha] of [["0%", .74], ["52%", .54], ["100%", 0]]) {
      element(washGradient, "stop", { offset: at, "stop-color": "#f5f5f1", "stop-opacity": alpha });
    }
    const camera = group(svg, "camera");
    const town = group(camera, "photograph");
    const photoHeight = 690, photoScale = photoHeight / street.height;
    const strings = group(town, "hanging-threads");
    const cutouts = group(town, "cutouts");
    const pieces = street.layers.map((part, index) => {
      const mount = group(cutouts, part.id ?? String(index));
      picture(mount, part.src, part.x, part.y, part.width, part.height);
      const hook = part.hook;
      const thread = line(strings, { x1: hook[0], x2: hook[0], y1: -600, y2: hook[1],
        stroke: "#3b3e38", "stroke-width": 1.9, "stroke-linecap": "round" });
      const eye = element(mount, "circle", { cx: hook[0], cy: hook[1], r: 3.1, fill: "#45453f" });
      return { part, mount, hook, thread, eye };
    });
    const order = [...pieces].sort((a, b) => a.part.order - b.part.order);
    const ink = group(town, "yellow-ink");
    const strokes = [];
    for (const [family, first, last, drawTime] of [
      ["outline", 3.9, 5.4, .72],
      ["hatch", 4.8, 6.32, .33]
    ]) {
      const layer = group(ink, family);
      const paths = street.paths.filter(path => (path.family ?? "outline") === family);
      paths.forEach((path, index) => {
        const start = first + (last - first) * index / Math.max(1, paths.length - 1);
        const el = element(layer, "path", {
          d: path.d, fill: "none", stroke: path.color, "stroke-width": path.width,
          "stroke-opacity": path.opacity, "stroke-linejoin": "round", "stroke-linecap": "round",
          pathLength: 1, "stroke-dasharray": "1 1", visibility: "hidden"
        });
        strokes.push({ el, start, end: start + drawTime, amount: 0 });
      });
    }
    let lastInkTime = -1;
    function drawInk(time) {
      const inkTime = Math.max(3.9, Math.min(6.65, time));
      if (inkTime === lastInkTime) return;
      lastInkTime = inkTime;
      for (const stroke of strokes) {
        const amount = ease(inkTime, stroke.start, stroke.end);
        if (amount === stroke.amount) continue;
        if (!stroke.amount || !amount) stroke.el.setAttribute("visibility", amount ? "visible" : "hidden");
        stroke.el.setAttribute("stroke-dashoffset", 1 - amount);
        stroke.amount = amount;
      }
    }
    const drawLamp = window.createInstallationLamp({ svg, town, defs, element, reduced });
    const datum = group(camera, "street-edge");
    line(datum, { x1: 80, y1: 716, x2: 865, y2: 716, stroke: "#817e70", "stroke-width": .8 });
    const siteX = 585, siteY = 734, modelScale = .55;
    const wash = element(camera, "ellipse", { cx: siteX - 14, cy: 614, rx: 248, ry: 200, fill: "url(#street-paper-wash)" });
    const footprint = element(camera, "path", {
      d: "M416 714 L631 702 753 725 537 752 426 730 411 723Z",
      fill: "#f1ca32"
    });
    // The lorry and its load are drawn in one orthographic coordinate system.
    const ground = 716, truckScale = .78, cargoX = 493;
    const vehicleX = cargoX - 618 * truckScale, vehicleY = ground - 400 * truckScale;
    const groundShadow = element(camera, "ellipse", { cx: 501, cy: ground, rx: 192, ry: 4.4, fill: "#373930" });
    const truck = group(camera, "lorry");
    picture(truck, truckPath("chassis"), 0, 0, 1000, 440);
    const wheels = [108, 252, 318, 750, 815, 880].map(x => ({
      x, el: picture(truck, truckPath("wheel"), x - 32, 338, 64, 64)
    }));
    const base = picture(camera, modelPath(model.base), 0, 0, model.width, model.height);
    const buildDeck = window.createInstallationAssembly(base, { group, picture, modelPath, opacity, transform, move, model });
    const shell = group(camera, "container-frame");
    picture(shell, truckPath("box-interior"), 0, 0, 1000, 440);
    picture(shell, truckPath("box-frame"), 0, 0, 1000, 440);
    const drawShipment = window.createInstallationShipment(camera, { group, picture, modelPath, element, line, opacity, transform, move, model });
    const doors = group(camera, "container-doors");
    const left = picture(doors, truckPath("door-left"), 0, 0, 1000, 440);
    const right = picture(doors, truckPath("door-right"), 0, 0, 1000, 440);
    const hoist = group(camera, "lifting-tackle");
    for (const x of [610, 626]) line(hoist, { x1: x, x2: x, y1: -1350, y2: 1, stroke: "#52564f", "stroke-width": 1.4 });
    picture(hoist, truckPath("sling"), 0, 0, 1000, 440);
    const assembly = group(camera, "pavilion");
    const sequence = picture(assembly, modelPath(model.first), 0, 0, model.width, model.height);
    const openFrame = model.stage.frameFullyOpen;
    const infillSteps = 28;
    const fittedFrame = openFrame + infillSteps;
    const lastFrame = fittedFrame + model.count - 1 - model.stage.infill;
    function frameFile(index) {
      if (index <= openFrame) return frameName(index);
      if (index >= fittedFrame) return frameName(model.stage.infill + index - fittedFrame);
      return "infill-" + String(index - openFrame).padStart(2, "0") + ".webp";
    }
    const cache = new Map();
    let wanted = -1, showing = 0, frameRequest = 0;
    function requestFrame(i) {
      if (cache.has(i)) return cache.get(i);
      const img = new Image();
      img.src = asset(modelPath(frameFile(i)));
      const ready = img.decode().then(() => img).catch(() => { cache.delete(i); return null; });
      cache.set(i, ready);
      if (cache.size > 12) cache.delete(cache.keys().next().value);
      return ready;
    }
    function setFrame(i) {
      if (wanted === i) return;
      const direction = i < wanted ? -1 : 1;
      wanted = i;
      const generation = ++frameRequest;
      if (i !== showing) requestFrame(i).then(img => {
        if (img && generation === frameRequest) {
          sequence.setAttribute("href", img.src);
          showing = i;
        }
      });
      for (let k = 1; k < 4; k++) {
        const next = i + k * direction;
        if (next >= 0 && next <= lastFrame) requestFrame(next);
      }
    }
    const h = model.anchors;
    return time => {
      const close = ease(time, 19, frameReady);
      const deckDetail = ease(time, landedAt, deckStart + 1.5) * (1 - ease(time, deckReady, armsStart));
      const roofDetail = ease(time, 40.7, 43.4) * (1 - ease(time, 47.6, 50.4));
      const roofView = `${move(565 - 44 * roofDetail, 550 - 18 * roofDetail)} scale(${1 + .52 * roofDetail}) ${move(-565, -550)}`;
      const deckView = `${move(546 - 55 * deckDetail, 666)} scale(${1 + .056 * close + .22 * deckDetail}) ${move(-546, -666)}`;
      transform(camera, roofView + " " + deckView);
      transform(town, `${move(207 - 55 * close, 25 + 13 * close)} scale(${photoScale})`);
      opacity(town, 1 - .13 * close);
      drawLamp(ease(time, landedAt + .05, landedAt + 1.05), time >= duration);
      opacity(wash, .93 * ease(time, 18.8, deckStart));
      opacity(footprint, .71 * ease(time, landedAt, deckStart + .8));
      order.forEach(({ part, mount, hook, thread, eye }, i) => {
        const start = i * 2.1 / Math.max(1, order.length - 1);
        const t = between(time, start, start + 1.75);
        const rest = 1 - t;
        const dy = -(part.y + part.height + 125) * rest * rest;
        const sway = (i % 2 ? -1 : 1) * 14 * Math.sin(t * Math.PI * 2) * rest;
        const angle = (i % 2 ? -1 : 1) * Math.sin(Math.PI * t * 2) * rest * 2.6;
        transform(mount, `${move(sway, dy)} rotate(${angle} ${hook[0]} ${hook[1]})`);
        thread.setAttribute("x2", hook[0] + sway);
        thread.setAttribute("y2", hook[1] + dy);
        const cord = (t > 0 ? 1 : 0) * (1 - ease(time, 3.7 + .04 * i, 4.6 + .04 * i));
        opacity(thread, .85 * cord);
        opacity(eye, cord);
      });
      drawInk(time);
      opacity(datum, .65 * ease(time, 4.5, 6.55));
      const arrival = ease(time, 6.8, 10.35);
      const depart = ease(time, 11.8, 14.1);
      const tx = vehicleX + (1 - arrival) * 1040 - depart * 1080;
      transform(truck, `${move(tx, vehicleY)} scale(${truckScale})`);
      const rolling = (tx - vehicleX) / (30 * truckScale) * 180 / Math.PI;
      for (const wheel of wheels) transform(wheel.el, `rotate(${rolling} ${wheel.x} 370)`);
      opacity(truck, time >= 6.8 && depart < 1 ? 1 : 0);

      const pick = ease(time, 10.7, 11.8), lower = ease(time, 13.9, 15.55);
      const boxX = vehicleX + (1 - arrival) * 1040;
      const boxY = vehicleY - 21 * pick + (77 * truckScale + 21) * lower;
      const opening = ease(time, 15.6, 17.65);
      const liftEmpty = ease(time, landedAt + .06, landedAt + 1.18);
      const withdraw = ease(time, landedAt + .70, landedAt + 3.20);
      const shellX = boxX - 880 * withdraw, shellY = boxY - 152 * liftEmpty;
      const caseTransform = `${move(shellX, shellY)} scale(${truckScale})`;
      transform(shell, caseTransform);
      transform(doors, caseTransform);
      const flap = Math.cos(opening * Math.PI * .49);
      transform(left, `translate(312.5 0) scale(${flap} 1) translate(-312.5 0)`);
      transform(right, `translate(924 0) scale(${flap} 1) translate(-924 0)`);
      const caseAlpha = time >= 6.8 && withdraw < 1 ? 1 : 0;
      opacity(shell, caseAlpha); opacity(doors, caseAlpha);
      transform(hoist, `${move(shellX, shellY - (1 - ease(time,9.9,10.7)) * 520)} scale(${truckScale})`);
      opacity(hoist, time >= 9.9 ? caseAlpha : 0);
      transform(groundShadow, move(-880 * withdraw, 0));
      opacity(groundShadow, .16 * arrival * (1 - liftEmpty));

      drawShipment(time, {boxX, boxY, truckScale, siteX, siteY, modelScale});
      const deckTransform = `${move(siteX, siteY)} scale(${modelScale}) ${move(-h.ground[0], -h.ground[1])}`;
      transform(base, deckTransform);
      buildDeck(between(time, deckStart, deckReady), time >= deckStart && time < frameReady);
      transform(assembly, deckTransform);
      opacity(assembly, time >= frameReady ? 1 : 0);
      const frame = openFrame * ease(time,37,42.6)
        + infillSteps * between(time,42.7,46.3)
        + (lastFrame - fittedFrame) * ease(time,46.4,50.3);
      if (time >= deckStart) setFrame(Math.round(frame));
    };
  }

  // The clock runs only while the film is in view. Page position never selects a frame.
  let position = reduced.matches ? duration : 0;
  let paused = reduced.matches, inView = false;
  let startedAt = null, frameId = 0, lastPaint = -Infinity;
  let paintScene, activeCue = -1;

  function paint(time) {
    paintScene(time);
    const cue = cues.findLastIndex(([start]) => start <= time);
    if (activeCue !== cue) {
      activeCue = cue;
      heading.textContent = cues[cue][1];
      caption.textContent = time >= duration && reduced.matches
        ? "The pavilion stands beneath the streetlight, its four arms open over the timber deck."
        : cues[cue][2];
    }
  }
  function showControls() {
    const stopped = paused || position === duration;
    toggleLabel.textContent = stopped ? "Play" : "Pause";
    toggle.toggleAttribute("data-paused", stopped);
  }
  function currentTime(now) {
    return Math.min(duration, position + (startedAt === null ? 0 : (now - startedAt) / 1000));
  }
  function stopClock() {
    position = currentTime(performance.now());
    startedAt = null;
    cancelAnimationFrame(frameId);
  }
  function tick(now) {
    const time = currentTime(now);
    if (now - lastPaint >= 1000 / 30 || time >= duration) {
      paint(time);
      lastPaint = now;
    }
    if (time < duration) frameId = requestAnimationFrame(tick);
    else {
      position = duration;
      startedAt = null;
      showControls();
    }
  }
  function syncPlayback() {
    stopClock();
    if (inView && !document.hidden) {
      if (!paintScene) paintScene = build();
      if (!paintScene) return;
      controls.hidden = false;
      paint(position);
      if (!paused && position < duration) {
        startedAt = performance.now();
        lastPaint = startedAt;
        frameId = requestAnimationFrame(tick);
      }
    }
    showControls();
  }
  function seek(seconds) {
    stopClock();
    position = seconds;
    syncPlayback();
  }
  toggle.addEventListener("click", () => {
    if (position === duration) {
      paused = false;
      seek(0);
    } else {
      paused = !paused;
      syncPlayback();
    }
  });
  controls.querySelector('[data-playback="replay"]').addEventListener("click", () => {
    paused = false;
    seek(0);
  });
  function measure() {
    svg.setAttribute("viewBox", innerWidth <= 700 ? "20 0 805 790" : "0 0 950 800");
    section.style.setProperty("--arrival-nav", bar.offsetHeight + "px");
  }
  const startWhenVisible = .55, pauseBelow = .18;
  new IntersectionObserver(([entry]) => {
    const visible = entry.isIntersecting && entry.intersectionRatio >= (inView ? pauseBelow : startWhenVisible);
    if (visible === inView) return;
    inView = visible;
    syncPlayback();
  }, { threshold: [0, pauseBelow, startWhenVisible] }).observe(figure);
  document.addEventListener("visibilitychange", syncPlayback);
  reduced.addEventListener("change", () => {
    activeCue = -1;
    paused = reduced.matches;
    seek(paused ? duration : 0);
  });
  addEventListener("resize", measure, { passive: true });
  measure();
})();
