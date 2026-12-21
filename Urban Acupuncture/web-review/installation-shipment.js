// All six member passes share the origin and orthographic camera of the folded pavilion.
window.createInstallationShipment = function (camera, { group, picture, modelPath, element, opacity, transform, move, model }) {
  const layer = group(camera, "shipment");
  const racks = group(layer, "freight-skids");
  const members = group(layer, "freight-members");
  const fittings = group(layer, "freight-restraints");
  const rigging = group(layer, "freight-slings");
  const clamp = x => Math.max(0, Math.min(1, x));
  const mix = (a, b, t) => a + (b - a) * t;
  function ease(time, a, b) {
    const t = clamp((time - a) / (b - a));
    return t * t * (3 - 2 * t);
  }
  function path(parent, d, fill, stroke, width = .8) {
    return element(parent, "path", { d, fill, stroke, "stroke-width": width, "stroke-linejoin": "round" });
  }
  function sling(name) {
    const root = group(rigging, name);
    const rope = path(root, "", "none", "#4b5049", 1.15);
    const ferrule = element(root, "circle", { r: 2.0, fill: "#ad9869", stroke: "#575548", "stroke-width": .7 });
    return (alpha, ax, ay, bx, by, lift) => {
      opacity(root, alpha);
      if (alpha <= 0) return;
      const x = (ax + bx) / 2, y = Math.min(ay, by) - lift;
      rope.setAttribute("d", `M${x} -320V${y} M${ax} ${ay} L${x} ${y} L${bx} ${by}`);
      ferrule.setAttribute("cx", x); ferrule.setAttribute("cy", y);
    };
  }
  const pallets = [
    { id: "spine-cradle", bay: 486, x: 414, y: 739, width: 216, start: 21.6, end: 23.9, release: 30.1, clear: 32.7 },
    { id: "north-arm-stillage", bay: 704, x: 262, y: 743, width: 113, start: 19.65, end: 21.6, release: 33.0, clear: 35.0 },
    { id: "south-arm-stillage", bay: 848, x: 745, y: 752, width: 109, start: 17.7, end: 19.65, release: 34.7, clear: 36.45 }
  ];
  pallets.forEach((rack, i) => {
    const draw = rack.node = group(racks, rack.id);
    const restraint = rack.restraint = group(fittings, rack.id + "-bands");
    rack.hoist = sling(rack.id + "-sling");
    const w = rack.width / 2, post = i === 0 ? 74 : 67;
    // Weathered skids, steel uprights, lifting eyes and soft timber bearing blocks.
    path(draw, `M${-w} -9 h${2*w-5} l5 -3 H${-w+5}Z`, "#b29a77", "#766750");
    path(draw, `M${-w} -9 h${2*w} v5 H${-w}Z`, "#898476", "#55564c");
    for (const sign of [-1, 1]) {
      const x = sign * (w - 12);
      path(draw, `M${x-7} -5h14v5h-14z`, "#927b5c", "#615b50");
      path(draw, `M${x-8} -10v-5l4 -4 5 5 5 -5 4 4v5z`, "#a28b68", "#756851");
      path(draw, `M${x} -11v-${post-11}h2v${post-11}z`, "#797d70", "#585e52", .6);
      if (i === 0) {
        const saddle = sign * (w - 24);
        path(draw, `M${x+1} -72H${saddle}v2H${x+1}z M${x+1} -63 L${saddle} -71`, "#7a8072", "#51594f", 1);
        path(draw, `M${saddle-6} -72v-5.4h12v5.4z`, "#ae9571", "#736750", .65);
      }
      element(draw, "circle", { cx: x+1, cy: -post, r: 1.55, fill: "#b0b29b", stroke: "#5f6357", "stroke-width": .8 });
      const bandX = sign * w * .54;
      path(restraint, `M${bandX-1} -9 l-1 -${post-10} 2 -.7 1 ${post-9}Z`, "#b49a57", "#82713e", .45);
      path(restraint, `M${bandX-1.7} -21h3.4v4.4h-3.4z`, "#8c9082", "#464b40", .5);
    }
  });
  // On the arm stillages a short shelf carries timber deck packs above the folded chords.
  const boardPacks = [1,2].map((rackIndex) => {
    const g = group(fittings, "deck-pack-" + rackIndex);
    for (let n = 0; n < 3; n++) {
      const x = -47 + (n % 2) * 2, y = -71 - n * 3;
      path(g, `M${x} ${y}h92l4 -2h-92z`, "#b8a487", "#93816a", .45);
      path(g, `M${x} ${y}h92v2.5h-92z`, "#9d8669", "#776c5a", .4);
    }
    for (const x of [-28, 28]) path(g, `M${x} -69v-10l4 -1h1l-3 2v9z`, "#787d6d", "#525748", .5);
    return g;
  });
  const specs = [
    { id: "tower", centre: [360,326], rack: 0, dx: 0, dy: -44, scale: .363 },
    { id: "mast", centre: [360,326], rack: 0, dx: -3, dy: -82, scale: .363 },
    { id: "ne", centre: [414,178], rack: 1, dx: -2, dy: -45, scale: .331 },
    { id: "nw", centre: [299,179], rack: 1, dx: 4, dy: -34, scale: .331 },
    { id: "se", centre: [431,195], rack: 2, dx: -2, dy: -44, scale: .331 },
    { id: "sw", centre: [302,195], rack: 2, dx: 4, dy: -34, scale: .331 }
  ];
  for (const item of specs) {
    item.node = group(members, "shipped-" + item.id);
    item.node.setAttribute("data-part", item.id);
    picture(item.node, modelPath("ship-" + item.id + ".webp"), 0, 0, model.width, model.height);
  }
  const spineLine = sling("spine-erection");
  const timberLine = sling("mast-insertion");
  const armsLines = [sling("north-arm-lift"), sling("south-arm-lift")];

  return function drawShipment(time, { boxX, boxY, truckScale, siteX, siteY, modelScale }) {
    const visible = time >= 15.55 && time < 36.9;
    opacity(layer, visible ? 1 : 0);
    if (!visible) return;
    const loads = pallets.map(rack => {
      const travel = ease(time, rack.start, rack.end);
      const x = mix(boxX + rack.bay * truckScale, rack.x, travel);
      const y = mix(boxY + 310 * truckScale, rack.y, travel) - Math.sin(travel * Math.PI) * 25;
      const clear = ease(time, rack.clear, Math.min(36.9, rack.clear + 1.1));
      transform(rack.node, move(x - 36 * clear, y));
      transform(rack.restraint, move(x,y));
      opacity(rack.node, 1 - clear);
      opacity(rack.restraint, 1 - ease(time, rack.end + .05, Math.min(rack.end+.6,rack.release)));
      const eye = rack.width / 2 - 11, eyeY = y - (rack === pallets[0] ? 74 : 67);
      const rig = ease(time,rack.start-.28,rack.start+.03) * (1-ease(time,rack.end-.06,rack.end+.2));
      rack.hoist(rig, x-eye,eyeY,x+eye,eyeY,30);
      return {x,y};
    });
    boardPacks.forEach((pack, n) => {
      const {x,y} = loads[n+1];
      const pull = ease(time, 26.9+n*.55, 28.7+n*.65);
      transform(pack, move(mix(x,siteX+(n?56:-54),pull), mix(y,siteY+53,pull)-29*Math.sin(Math.PI*pull)));
      opacity(pack, 1-ease(pull,.36,.90));
    });
    const deckCentre = model.anchors.ground;
    const erect = ease(time,30.05,32.6);
    const seat = ease(time,32.45,32.95);
    const spineScale = mix(.363,modelScale,erect);
    const heelX = mix(loads[0].x + (model.anchors.heel[1]-326)*.363,siteX,erect);
    const heelY = mix(loads[0].y-44,siteY+(model.anchors.heel[1]-deckCentre[1])*modelScale-16,erect)
      - 33*Math.sin(Math.PI*erect) + 16*seat;
    const angle = (-90 + 90*erect)*Math.PI/180;
    const axial = (326-model.anchors.heel[1])*spineScale;
    const spineX = heelX - Math.sin(angle)*axial, spineY=heelY+Math.cos(angle)*axial;
    const groundRack = loads[0];
    const slideOut = ease(time,26.45,28.0), align = ease(time,27.95,28.65), insert = ease(time,28.65,30.04);
    const looseX = mix(groundRack.x-3,groundRack.x+203,slideOut);
    const looseY = mix(groundRack.y-82,groundRack.y-44,align) - 14*Math.sin(Math.PI*slideOut);
    const roots = [];
    for (const item of specs) {
      const load=loads[item.rack];
      let x,y,scale,rotation;
      if (item.rack === 0) {
        x=spineX; y=spineY; scale=spineScale; rotation=erect*90-90;
        if (item.id==="mast" && time<30.05) {
          x=mix(looseX,groundRack.x,insert); y=looseY;
        }
      } else {
        const north=item.rack===1;
        const t=ease(time,north?32.95:34.55,north?35.0:36.75);
        const dx=item.centre[0]-deckCentre[0], dy=item.centre[1]-deckCentre[1];
        const tx=siteX+dx*modelScale, ty=siteY+dy*modelScale;
        x=mix(load.x+item.dx,tx,t);
        y=mix(load.y+item.dy,ty,t)-55*Math.sin(Math.PI*t);
        scale=mix(item.scale,modelScale,t); rotation=-90+90*t;
        if (!roots[item.rack]) roots[item.rack]=[];
        roots[item.rack].push([x,y]);
      }
      transform(item.node,`${move(x,y)} rotate(${rotation}) scale(${scale}) ${move(-item.centre[0],-item.centre[1])}`);
    }
    const timberT=ease(time,26.33,26.5)*(1-ease(time,29.9,30.12));
    timberLine(timberT,mix(looseX,groundRack.x,insert)-68,looseY-4,mix(looseX,groundRack.x,insert)+68,looseY-4,35);
    const along=(d)=>[spineX-Math.sin(angle)*d,spineY+Math.cos(angle)*d];
    const a=along(-169*spineScale),b=along(144*spineScale);
    spineLine(ease(time,29.94,30.14)*(1-ease(time,32.72,33.0)),a[0],a[1],b[0],b[1],51);
    armsLines.forEach((rig,n)=>{
      const [a,b]=roots[n+1];
      const reach=ease(time,n?34.42:32.83,n?34.63:33.04)*(1-ease(time,n?36.6:34.87,n?36.85:35.07));
      rig(reach,a[0]-21,a[1]-9,b[0]+21,b[1]-9,39);
    });
  };
};
