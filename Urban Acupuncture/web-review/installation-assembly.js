// The six Cycles passes use the same orthographic camera and origin as the
// assembled terrace. Each pass contains only the members being installed.
window.createInstallationAssembly = function (base, { group, picture, modelPath, model, move, opacity, transform }) {
  const layers = group(base.parentNode, "deck-assembly");
  base.before(layers);
  const lifts = [
    { name: "footings", start: 0, end: .18, x: 0, y: -22 },
    { name: "joists", start: .13, end: .41, x: 0, y: -70 },
    { name: "west-boards", start: .35, end: .59, x: -40, y: -49 },
    { name: "centre-boards", start: .48, end: .71, x: 0, y: -46 },
    { name: "east-boards", start: .61, end: .83, x: 40, y: -48 },
    { name: "edge-and-access-cover", start: .78, end: .97, x: 0, y: -22 }
  ].map((lift, i) => {
    const member = group(layers, lift.name);
    picture(member, modelPath("build-deck-" + i + ".webp"), 0, 0, model.width, model.height);
    return { ...lift, member };
  });
  return function drawDeck(progress, visible) {
    const assembling = visible && progress > 0 && progress < 1;
    opacity(layers, assembling ? 1 : 0);
    opacity(base, visible && progress >= 1 ? 1 : 0);
    if (!assembling) return;
    transform(layers, base.getAttribute("transform"));
    for (const { member, start, end, x, y } of lifts) {
      const t = Math.max(0, Math.min(1, (progress - start) / (end - start)));
      const remaining = 1 - t * t * (3 - 2 * t);
      transform(member, move(x * remaining, y * remaining));
      opacity(member, Math.min(1, t * 5));
    }
  };
};
