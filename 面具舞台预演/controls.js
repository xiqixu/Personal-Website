(() => {
  const $ = selector => document.querySelector(selector);
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const duration = 8;
  const params = new URLSearchParams(location.search);
  const viewMenu = $('#camera-view');
  const requestedView = params.get('view');
  const hold = params.get('cue') === 'hold';
  let time = motion.matches || hold ? duration : 0;
  let running = !motion.matches && !hold;
  if (Array.from(viewMenu.options).some(option => option.value === requestedView)) viewMenu.value=requestedView;
  let render;
  let previous = 0;
  let frame = 0;
  let lastUI = '';
  const pausedByPage = () => document.hidden || !!$('dialog[open]');

  function draw() {
    const seconds = Math.min(time, duration);
    const stamp = seconds.toFixed(1);
    const view = viewMenu.value;
    const changed = [stamp, running, view].join('-');
    if (lastUI !== changed) {
      lastUI = changed;
      $('#timeline').value = seconds;
      $('#timeline').style.setProperty('--elapsed', (seconds / duration * 100) + '%');
      $('#clock').textContent = stamp + ' s';
      $('#cue').textContent = seconds < 2.2 ? 'Crosslight' : seconds < 6.8 ? 'Converge' : 'Hold · orbit';
      $('#play').toggleAttribute('data-paused', !running);
      $('#play').setAttribute('aria-label', running ? 'Pause motion' : 'Play motion');
      $('#mask-entry').hidden = view !== 'stage' && view !== 'mask';
    }
    if (render) render(time, view);
  }
  function tick(now) {
    frame = 0;
    if (previous) time += (now - previous) / 1000;
    previous = now;
    draw();
    if (running && !pausedByPage()) frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    previous = 0;
    draw();
    if (render && running && !pausedByPage()) frame = requestAnimationFrame(tick);
  }
  window.stagePreview = {
    start(callback) { render = callback; $('.stage').classList.add('ready'); sync(); },
    refresh: draw,
    fallback(message) {
      cancelAnimationFrame(frame); render = null; running = false;
      $('.stage').classList.remove('ready');
      $('footer').hidden = true;
      $('#status').textContent = message;
    }
  };
  $('#play').addEventListener('click', () => { running = !running; sync(); });
  $('#replay').addEventListener('click', () => { time = 0; running = true; viewMenu.value = 'stage'; sync(); });
  $('#timeline').addEventListener('input', event => { time = Number(event.target.value); running = false; sync(); });
  viewMenu.addEventListener('change', sync);
  motion.addEventListener('change', () => { running = !motion.matches; if (!running) time = duration; sync(); });
  document.addEventListener('visibilitychange', sync);
  addEventListener('resize', draw);

  const projects = [
    ['Urban Acupuncture','urban'], ['Dodeca-Lab','dodeca'],
    ['Tessera Nomad','tessera'], ['Yulan Quest','yulan']
  ];
  const covers = '../悬屏工作室/assets/covers/';
  function choose(index) {
    const [name,key] = projects[index];
    $('#cover-image').src = covers + 'cover_' + key + '.jpg';
    $('#cover-image').alt = name + ' project cover';
    $('#project-entry').hidden = index !== 0;
    document.querySelectorAll('.work-list button').forEach((button,id) => button.setAttribute('aria-pressed', String(id === index)));
  }
  projects.forEach(([name], index) => {
    const button = document.createElement('button');
    button.textContent = name;
    button.addEventListener('click', () => choose(index));
    $('.work-list').append(button);
  });
  function openDialog(id) {
    if (id === 'works') choose(0);
    document.getElementById(id).showModal();
    sync();
  }
  document.querySelectorAll('[data-open]').forEach(button => button.addEventListener('click', () => openDialog(button.dataset.open)));
  $('#mask-entry').addEventListener('click', () => openDialog('works'));
  document.querySelectorAll('dialog').forEach(dialog => {
    dialog.querySelector('.close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', sync);
    dialog.addEventListener('click', event => { if (event.target === dialog) {
      const b = dialog.getBoundingClientRect();
      if (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom) dialog.close();
    } });
  });
  draw();
  const unavailable=()=>window.stagePreview.fallback('Still preview · Open the local preview launcher for the live lighting sequence.');
  if (location.protocol === 'file:') {
    const player=document.createElement('script');
    player.src='./assets/file-player.js';
    player.onerror=unavailable;
    document.head.append(player);
  } else {
    import('./main.js').catch(unavailable);
  }
})();
