(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const root = document.documentElement;
  const plates = $('#plates'), index = $('#index'), strip = $('.strip');
  const viewer = $('#viewer'), screen = $('.screen'), large = $('.screen img');
  const zoom = $('#zoom'), rail = $('.rail');
  const slides = matchMedia('(min-width: 760px) and (min-aspect-ratio: 11/10)');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const prints = Array.from(plates.querySelectorAll('figure'), fig => ({
    fig, link: fig.querySelector('a'), img: fig.querySelector('img'),
    id: fig.id, label: fig.querySelector('figcaption span:last-child').textContent
  }));
  const count = prints.length;
  const num = n => String(n + 1).padStart(2, '0');
  const wrap = n => ((n % count) + count) % count;
  const find = () => prints.findIndex(p => '#' + p.id === location.hash);
  let selected = Math.max(0, find()), overview = false, changing = false;
  let restoreY = 0, touchStart = null, scrollFrame = 0, hovering = -1, hoverTimer;
  let lastWheel = 0, totalWheel = 0, locked = false;
  const label = (i, prefix) => prefix + ' ' + num(i) + ', ' + prints[i].label;
  const isSlide = () => slides.matches && !overview;
  const focus = el => el.focus({preventScroll:true});
  const behaviour = () => still.matches ? 'instant' : 'smooth';
  function remember() {
    // Keep a shareable view without filling the browser's Back history.
    try {
      const hash = selected === 0 ? '' : '#' + prints[selected].id;
      if (location.hash !== hash) history.replaceState(null, '', location.href.split('#')[0] + hash);
    } catch {}
  }
  function paint(n) {
    prints.forEach((p, i) => {
      p.fig.classList.toggle('current', i === n);
      p.fig.inert = isSlide() && i !== n;
      if (i === n) p.thumb.setAttribute('aria-current','true');
      else p.thumb.removeAttribute('aria-current');
    });
    $('.count b').textContent = num(n);
    $('.name').textContent = prints[n].label;
  }
  function forgetPreview() {
    clearTimeout(hoverTimer);
    if (hovering >= 0) { hovering = -1; paint(selected); }
  }
  function change(n, scroll = true, store = true) {
    clearTimeout(hoverTimer);
    hovering = -1;
    const wasFocused = document.activeElement === prints[selected].link;
    selected = wrap(n);
    paint(selected);
    if (viewer.open) loadLarge();
    else if (!overview && !slides.matches && scroll) {
      prints[selected].fig.scrollIntoView({block:'start',behavior:behaviour()});
    } else if (wasFocused && isSlide()) focus(prints[selected].link);
    if (store) remember();
  }
  function mode() {
    root.className = 'enhanced ' + (overview ? 'index' : slides.matches ? 'slides' : 'flow');
    index.setAttribute('aria-expanded', String(overview));
    index.querySelector('span').textContent = overview ? 'Close' : 'Index';
    index.querySelector('use').setAttribute('href', overview ? '#close' : '#blocks');
    prints.forEach((p, i) => {
      p.link.setAttribute('aria-label', label(i, overview ? 'View' : 'Enlarge'));
      p.link.setAttribute('aria-description', p.img.alt);
      if(overview)p.link.setAttribute('role','button'); else p.link.removeAttribute('role');
    });
    paint(selected);
  }
  function toggle(n) {
    if (changing || viewer.open) return;
    forgetPreview();
    const picked = Number.isInteger(n);
    if (!overview) restoreY = scrollY;
    if (picked) { selected = n; remember(); }
    const apply = () => {
      overview = !overview;
      mode();
      if (overview || slides.matches) window.scrollTo(0,0);
      else if (picked) prints[selected].fig.scrollIntoView({block:'start',behavior:'instant'});
      else window.scrollTo(0,restoreY);
      if (picked) focus(prints[selected].link);
      else focus(index);
    };
    if (document.startViewTransition && !still.matches && slides.matches) {
      changing = true;
      const t = document.startViewTransition(apply);
      t.ready.catch(()=>{});
      t.updateCallbackDone.finally(()=>{ changing = false; });
    } else apply();
  }
  prints.forEach((p,i) => {
    const thumb = document.createElement('button');
    thumb.type = 'button';
    thumb.setAttribute('aria-label',label(i,'Show'));
    const picture = p.img.cloneNode(false);
    picture.alt = ''; picture.removeAttribute('fetchpriority');
    thumb.append(picture);
    thumb.addEventListener('click', () => change(i));
    thumb.addEventListener('pointerenter',e => {
      if (e.pointerType !== 'mouse' || !isSlide() || viewer.open) return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => {
        if (isSlide() && !viewer.open && thumb.matches(':hover')) { hovering = i; paint(i); }
      }, 125);
    });
    thumb.addEventListener('pointerleave',()=>clearTimeout(hoverTimer));
    strip.append(thumb); p.thumb = thumb;
    p.link.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (performance.now() < suppressClick) return;
      if (overview) toggle(i);
      else expand(i);
    });
    p.link.addEventListener('keydown',e=>{
      if (e.key === ' ') { e.preventDefault(); p.link.click(); }
    });
  });
  strip.addEventListener('pointerleave', forgetPreview);
  rail.addEventListener('focusin',forgetPreview);
  index.addEventListener('click', () => toggle());
  document.querySelectorAll('[data-move]').forEach(b => b.addEventListener('click',()=>change(selected+Number(b.dataset.move))));
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey) return;
    if (overview) {
      if (e.key === 'Escape') {e.preventDefault();toggle();}
      else if (e.key.startsWith('Arrow')) {
        const active = prints.findIndex(p => p.link === document.activeElement);
        const columns = slides.matches ? 3 : 2;
        const d = {ArrowLeft:-1,ArrowRight:1,ArrowDown:columns,ArrowUp:-columns}[e.key];
        if (!d) return;
        e.preventDefault();
        prints[active < 0 ? selected : wrap(active + d)].link.focus();
      }
      return;
    }
    const map = {ArrowLeft:selected-1,ArrowRight:selected+1};
    if (viewer.open || isSlide()) Object.assign(map, {
      ArrowUp:selected-1,ArrowDown:selected+1,Home:0,End:count-1,PageUp:selected-1,PageDown:selected+1
    });
    if (Object.hasOwn(map,e.key)) {
      e.preventDefault();
      change(map[e.key]);
    } else if (viewer.open && ['+','=','-','0'].includes(e.key)) {
      e.preventDefault();magnify(e.key==='0' ? 1 : scale * (e.key==='-'?1/1.5:1.5));
    }
  });
  // A wheel notch or a continuous trackpad gesture advances a single plate.
  addEventListener('wheel', e => {
    if (e.ctrlKey || e.metaKey || !isSlide() || viewer.open || changing) return;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const now = performance.now();
    if (now-lastWheel > 150 || delta * totalWheel < 0) { locked = false; totalWheel = 0; }
    lastWheel = now;
    if (locked) return;
    totalWheel += delta * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
    if (Math.abs(totalWheel) >= 40) { locked = true; change(selected + Math.sign(totalWheel)); }
  },{passive:true});
  let suppressClick=0;
  plates.addEventListener('pointerdown',e=>{
    if (!isSlide() || e.button !== 0 || !e.isPrimary) { touchStart = null; return; }
    touchStart={x:e.clientX,y:e.clientY,id:e.pointerId};
    if (e.pointerType === 'mouse') e.preventDefault();
  });
  addEventListener('pointercancel',()=>{touchStart=null;});
  addEventListener('pointerup',e=>{
    if (!touchStart || e.pointerId !== touchStart.id) return;
    const dx=e.clientX-touchStart.x, dy=e.clientY-touchStart.y;
    touchStart=null;
    if (Math.abs(dx)>40 && Math.abs(dx)>Math.abs(dy)*1.25) {
      suppressClick=performance.now()+180;change(selected-Math.sign(dx));
    }
  });
  addEventListener('scroll',()=>{
    if (overview || slides.matches || viewer.open || scrollFrame) return;
    scrollFrame=requestAnimationFrame(()=>{
      scrollFrame=0;
      if (overview || slides.matches || viewer.open) return;
      let area=0, best=selected;
      for (const [i,p] of prints.entries()) {
        const r=p.img.getBoundingClientRect();
        const height=Math.min(r.bottom,innerHeight)-Math.max(r.top,$('.mast').offsetHeight);
        if (height>area) { area=height;best=i; }
      }
      if (best!==selected) { selected=best;paint(selected); }
    });
  },{passive:true});
  addEventListener('hashchange',()=>{
    const n = find();
    if (overview) toggle(n < 0 ? 0 : n);
    else change(Math.max(n,0),true,false);
  });

  // In the unobstructed view, the image is fitted first, then zoomed around the pointer.
  let scale=1, px=0, py=0, drag=null, pinch=null, opened=-1;
  const points=new Map();
  const clamp=(v,a,b)=>Math.min(Math.max(a,v),b);
  function draw() {
    const w=screen.clientWidth,h=screen.clientHeight;
    const img=prints[selected].img;
    const aspect=Number(img.getAttribute('width'))/Number(img.getAttribute('height'));
    const xMax=Math.max(0,(Math.min(w,h*aspect)*scale-w)/2);
    const yMax=Math.max(0,(Math.min(h,w/aspect)*scale-h)/2);
    px=clamp(px,-xMax,xMax);py=clamp(py,-yMax,yMax);
    large.style.transform='translate3d('+px+'px,'+py+'px,0) scale('+scale+')';
    screen.classList.toggle('zoomed', scale>1);
    zoom.setAttribute('aria-pressed',String(scale>1));
    zoom.setAttribute('aria-label',scale>1?'Fit image':'Zoom in');
    zoom.querySelector('use').setAttribute('href',scale>1?'#fit':'#expand');
  }
  function magnify(s,x=screen.clientWidth/2,y=screen.clientHeight/2) {
    const next=clamp(s,1,5), factor=next/scale;
    px=px*factor+(x-screen.clientWidth/2)*(1-factor);
    py=py*factor+(y-screen.clientHeight/2)*(1-factor);
    scale=next;draw();
  }
  function resetPointers() {
    drag=null;pinch=null;points.clear();
    screen.classList.remove('dragging');
  }
  function loadLarge() {
    const item=prints[selected];
    resetPointers();scale=1;px=0;py=0;
    large.style.transition='none';
    large.src=item.img.src;large.alt=item.img.alt;draw();
    large.getBoundingClientRect();
    large.style.transition='';
    $('.position').textContent=num(selected)+' / '+String(count).padStart(2,'0');
  }
  function expand(i) {
    if (viewer.open) return;
    opened=i;
    change(i,false);viewer.showModal();loadLarge();
  }
  $('.exit').addEventListener('click',()=>viewer.close());
  // A fast swipe can suppress the next synthetic mouse click in Chromium.
  // Finish a one-finger tap on a viewer control during its native touch event.
  let tapped = null;
  viewer.addEventListener('touchstart', e => {
    tapped = e.touches.length===1 ? e.target.closest('button') : null;
  }, {passive:true});
  viewer.addEventListener('touchcancel', () => { tapped=null; });
  viewer.addEventListener('touchend', e => {
    const button=tapped;
    tapped=null;
    if (!button || !viewer.open || !e.cancelable || e.touches.length || e.changedTouches.length!==1) return;
    const {clientX:x,clientY:y}=e.changedTouches[0], r=button.getBoundingClientRect();
    if (x<r.left || x>r.right || y<r.top || y>r.bottom) return;
    e.preventDefault();
    button.click();
  }, {passive:false});
  viewer.addEventListener('close',()=>{
    resetPointers();
    if (!slides.matches && opened!==selected) prints[selected].fig.scrollIntoView({block:'start',behavior:'instant'});
    focus(prints[selected].link);
    large.removeAttribute('src');
    opened=-1;
  });
  zoom.addEventListener('click',()=>magnify(scale>1?1:2));
  screen.addEventListener('wheel',e=>{
    if (e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    magnify(scale*Math.exp(-clamp(e.deltaY*(e.deltaMode===1?16:1),-120,120)*.003),e.clientX,e.clientY);
  },{passive:false});
  function pair() {
    const [a,b]=Array.from(points.values());
    return {length:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),x:(a.x+b.x)*.5,y:(a.y+b.y)*.5};
  }
  screen.addEventListener('pointerdown',e=>{
    if (e.button!==0) return;
    screen.setPointerCapture(e.pointerId);
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if (points.size===2) {pinch=pair();drag=null;}
    else if (points.size===1) drag={x:e.clientX,y:e.clientY,px,py,id:e.pointerId};
  });
  screen.addEventListener('pointermove',e=>{
    if (!points.has(e.pointerId)) return;
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if (pinch && points.size===2) {
      const next=pair();
      screen.classList.add('dragging');
      px+=next.x-pinch.x;py+=next.y-pinch.y;
      magnify(scale*next.length/pinch.length,next.x,next.y);
      pinch=next;
    } else if (drag && drag.id===e.pointerId && scale>1) {
      screen.classList.add('dragging');
      px=drag.px+e.clientX-drag.x;py=drag.py+e.clientY-drag.y;draw();
    }
  });
  screen.addEventListener('pointerup',e=>{
    points.delete(e.pointerId);
    if (points.size<2) pinch=null;
    if (points.size) return;
    const d=drag;resetPointers();
    if (!d || d.id!==e.pointerId) return;
    const x=e.clientX-d.x,y=e.clientY-d.y;
    if (Math.hypot(x,y)<7) magnify(scale>1?1:2.25,e.clientX,e.clientY);
    else if (scale===1 && Math.abs(x)>Math.max(40,Math.abs(y))) change(selected-Math.sign(x));
    else if (scale===1 && y>85 && y>Math.abs(x)*1.3) viewer.close();
  });
  screen.addEventListener('pointercancel',resetPointers);
  addEventListener('resize',()=>{if(viewer.open) draw();});
  slides.addEventListener('change',()=>{
    forgetPreview();mode();
    if (overview) return;
    if (slides.matches) window.scrollTo(0,0);
    else prints[selected].fig.scrollIntoView({block:'start'});
  });
  mode();
  if (!slides.matches && find()>=0) requestAnimationFrame(()=>prints[selected].fig.scrollIntoView({block:'start'}));
})();

