(() => {
  "use strict";

  const stops = [
    { name: "Sitting-out area", x: 32.5, y: 54.6, file: "seat", unit: 0,
      photo: "Field study photograph of the roofed sitting-out area beside the street.",
      note: "A small shelter offers a seat between changes in street level.",
      placement: "Set a two-seat bench parallel to the pavement and keep the approach to the shelter open." },
    { name: "Green kiosk", x: 29.1, y: 40.2, file: "kiosk", unit: 2,
      photo: "Field study photograph of the green kiosk and its open street frontage.",
      note: "The kiosk’s compact frontage puts a work surface within reach of the pavement.",
      placement: "Turn the handover counter toward the street. Keep the preparation surface and crates on the working side." },
    { name: "Under the footbridge", x: 34.2, y: 18, file: "bridge", unit: 1,
      photo: "Field study photograph looking under the pedestrian bridge.",
      note: "The bridge casts a sheltered strip beside the route at street level.",
      placement: "Align the dining counter with the bridge and place its stools on the sheltered side, clear of passing pedestrians." },
  ];

  const units = [
    { name: "Rest area", title: "A seat on the way home.", note: "Two seats and backrests share one wheeled base. Its adjustable feet meet sockets in the deck when the seats are in use.", feature: "Seat height", value: "450 mm" },
    { name: "Dining bar", title: "Lunch at the counter.", note: "Three freestanding stools line the overhanging counter. A shelf below the worktop keeps the serving surface free.", feature: "Counter height", value: "1,015 mm" },
    { name: "Food preparation", title: "Prepare, then pass it over.", note: "A dry preparation surface sits beside a lower handover counter. Four removable crates fit into the open shelving below.", feature: "Worktop heights", value: "881 / 918 mm" },
  ];

  function number(value) {
    return String(value + 1).padStart(2, "0");
  }

  function arrowKeys(buttons, activate) {
    buttons.forEach((button, i) => button.addEventListener("keydown", (event) => {
      const offsets = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 };
      let next;
      if (event.key in offsets) next = (i + offsets[event.key] + buttons.length) % buttons.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = buttons.length - 1;
      else return;
      event.preventDefault();
      activate(next);
      buttons[next].focus();
    }));
  }

  function mountWalk(root) {
    window.mountAtlas(root, stops, units);
  }

  function mountFunctions(root) {
    root.classList.add("wf-chapter", "wf-units");
    root.innerHTML = `
      <div class="wf-inner">
        <header class="wf-header">
          <h2 class="wf-h2">Functions<span>.</span></h2>
          <p class="wf-intro">Under the open truss, a single 1.60 m base takes three different fittings. Each brings a different use to the same patch of street.</p>
        </header>
        <div class="wf-tabs" role="tablist" aria-label="Pavilion furniture">
          ${units.map((unit, i) => `<button class="wf-tab" type="button" role="tab" id="wf-unit-tab-${i}" aria-selected="${i === 0}" aria-controls="wf-unit-panel">${unit.name}</button>`).join("")}
        </div>
        <div class="wf-unit-layout" id="wf-unit-panel" role="tabpanel" tabindex="0">
          <div class="wf-unit-copy">
            <h3></h3>
            <div class="wf-unit-detail"><p></p><dl><div><dt></dt><dd></dd></div></dl></div>
          </div>
        </div>
      </div>`;
    const tabs = [...root.querySelectorAll(".wf-tab")];
    const panel = root.querySelector(".wf-unit-layout");
    function activate(index) {
      const u = units[index];
      tabs.forEach((b, i) => {
        b.setAttribute("aria-selected", String(i === index));
        b.tabIndex = i === index ? 0 : -1;
      });
      panel.setAttribute("aria-labelledby", tabs[index].id);
      root.querySelector(".wf-unit-copy h3").textContent = u.title;
      root.querySelector(".wf-unit-copy p").textContent = u.note;
      root.querySelector(".wf-unit-copy dt").textContent = u.feature;
      root.querySelector(".wf-unit-copy dd").textContent = u.value;
    }
    tabs.forEach((b, i) => b.addEventListener("click", () => activate(i)));
    arrowKeys(tabs, activate);
    activate(0);
  }

  function mount() {
    const walk = document.getElementById("walk-showcase");
    const functions = document.getElementById("function-showcase");
    if (walk) mountWalk(walk);
    if (functions) mountFunctions(functions);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, { once: true });
  else mount();
})();
