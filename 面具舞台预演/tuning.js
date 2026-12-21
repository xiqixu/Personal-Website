// This table defines the public settings object as well as the local review UI.
const groups = [
  ['舞台光', [
    ['beamPower', '光束强度', 1, 0, 2.5, 0.01],
    ['beamWidth', '光束宽度', 1, 0.35, 2.2, 0.01],
    ['aperture', '顶部聚光半径', 0.085, 0.035, 0.16, 0.001],
    ['haze', '雾中显光', 1, 0, 2, 0.01],
    ['bloom', '高光辉光', 0.07, 0, 0.30, 0.005],
  ]],
  ['旋转速度', [
    ['ringSpeed', '顶灯阵列', 1, -2, 2, 0.05],
    ['floorSpeed', '地灯阵列', 1, -2, 2, 0.05],
  ]],
  ['镜球内壁', [
    ['wallSpeed', '旋转速度', 0.78, -2, 2, 0.01],
    ['wallSaturation', '饱和度', 0.17, 0, 1, 0.01],
    ['wallExposure', '亮度', 1, 0.15, 2, 0.01],
  ]],
  ['面具表面', [
    ['metalRoughness', '银面粗糙度', 0.34, 0.15, 0.64, 0.01],
    ['relief', '方块凸起高度', 1.12, 0.2, 2.4, 0.01],
    ['brushStrength', '刷纹强度', 1, 0, 2, 0.01],
  ]],
];
const fields = groups.flatMap(group => group[1]);
const storageKey = 'xerion.mirror-stage.settings.v1';

function displayNumber(number, step) {
  const decimals = (String(step).split('.')[1] || '').length;
  return number.toFixed(decimals);
}

export function createTuning(onChange) {
  const defaults = Object.fromEntries(fields.map(([key, , value]) => [key, value]));
  const settings = { ...defaults };
  const debug = new URLSearchParams(location.search).get('debug');
  if (debug === null || debug === '0' || debug === 'false') return settings;

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    for (const [key, , , min, max, step] of fields) {
      if (!Number.isFinite(saved?.[key])) continue;
      const steps = Math.round((Math.max(min, Math.min(max, saved[key])) - min) / step);
      settings[key] = Number(displayNumber(Math.min(max, min + steps * step), step));
    }
  } catch { /* The preview also works with storage disabled or cleared. */ }

  const host = document.createElement('aside');
  host.setAttribute('lang', 'zh-CN');
  host.setAttribute('aria-label', '舞台调校');
  host.id = 'stage-tuning';
  host.style.cssText = 'position:fixed;z-index:20;top:max(76px,env(safe-area-inset-top));right:max(14px,env(safe-area-inset-right));';
  const panel = host.attachShadow({mode:'open'});
  panel.innerHTML = `<style>
    :host{font:13px/1.45 system-ui,sans-serif;color:#eeece6;color-scheme:dark;}
    *{box-sizing:border-box}
    details{width:min(270px,calc(100vw - 28px));background:rgba(21,22,23,.97);border:1px solid #585858;border-radius:4px;box-shadow:0 7px 24px #0005;}
    details:not([open]){width:auto}
    summary{display:list-item;cursor:pointer;padding:10px 14px;font-weight:600;letter-spacing:.04em}
    form{margin:0;padding:0 14px 13px;max-height:min(64dvh,590px);overflow:auto;overscroll-behavior:contain}
    fieldset{border:0;border-top:1px solid #404141;margin:6px 0 9px;padding:5px 0 0}
    legend{padding:0 6px 0 0;color:#c5bea8;font-size:11px}
    label{display:grid;grid-template-columns:1fr 7.3em 3.4em;align-items:center;gap:6px;padding:4px 0}
    output{color:#d2d0c9;text-align:right;font:11px/1.4 ui-monospace,monospace;font-variant-numeric:tabular-nums}
    input{width:100%;height:18px;accent-color:#dad6c7;cursor:pointer;min-width:0;margin:0}
    .actions{display:flex;gap:7px;margin-top:10px}
    button{border:1px solid #66645e;background:#292a2b;color:inherit;padding:6px 9px;border-radius:2px;font:inherit;cursor:pointer}
    button:hover{background:#383937}
    :focus-visible{outline:2px solid #efe1aa;outline-offset:2px}
    .feedback{margin:6px 0 0;color:#d0cab5;font-size:11px}
    .feedback:empty{display:none}
    textarea{width:100%;height:7em;margin-top:6px;font:11px/1.4 ui-monospace,monospace}
    @media (max-width:560px){form{max-height:56dvh}summary{padding:8px 11px}}
  </style>
  <details><summary>舞台调校</summary><form><div class="groups"></div>
    <div class="actions"><button type="button" name="reset">恢复默认</button><button type="button" name="copy">复制参数 JSON</button></div>
    <p class="feedback" role="status"></p><textarea aria-label="舞台参数 JSON" readonly hidden></textarea>
  </form></details>`;
  const form = panel.querySelector('form');
  const feedback = form.querySelector('.feedback');
  const exportText = form.querySelector('textarea');
  const rows = new Map();
  panel.querySelector('details').open = window.innerWidth > 760;
  for (const [name, entries] of groups) {
    const fieldset = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = name;
    fieldset.append(legend);
    for (const [key, title, , min, max, step] of entries) {
      const label = document.createElement('label');
      const text = document.createElement('span');
      text.textContent = title;
      const input = document.createElement('input');
      input.type = 'range';
      Object.assign(input, {id: key, name:key, min, max, step, value: settings[key]});
      label.htmlFor = key;
      const output = document.createElement('output');
      output.setAttribute('for', key);
      output.value = displayNumber(settings[key], step);
      rows.set(key, {input, output, step});
      label.append(text, input, output);
      fieldset.append(label);
    }
    form.querySelector('.groups').append(fieldset);
  }
  document.body.append(host);

  function refresh() {
    exportText.hidden = true;
    feedback.textContent = '';
    for (const [key, {input, output, step}] of rows) {
      input.value = settings[key];
      output.value = displayNumber(settings[key], step);
    }
    try { localStorage.setItem(storageKey, JSON.stringify(settings)); } catch { /* Ephemeral session. */ }
    onChange?.(settings);
  }
  form.addEventListener('input', event => {
    const key = event.target.name;
    if (!rows.has(key) || !Number.isFinite(event.target.valueAsNumber)) return;
    settings[key] = event.target.valueAsNumber;
    refresh();
  });
  form.querySelector('[name=reset]').addEventListener('click', () => {
    Object.assign(settings, defaults);
    refresh();
    feedback.textContent = '已恢复默认。';
  });
  form.querySelector('[name=copy]').addEventListener('click', async () => {
    const json = JSON.stringify(settings, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      feedback.textContent = '参数已复制。';
      exportText.hidden = true;
    } catch {
      exportText.value = json;
      exportText.hidden = false;
      exportText.focus();
      exportText.select();
      feedback.textContent = '参数已选中，可直接复制。';
    }
  });
  return settings;
}
