(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const stage = $('stage');
  const plate = stage.querySelector('.plate');
  const targets = $('targets');
  const lights = $('lights');
  const fixtures = new Map();
  const switches = new Uint8Array(6);
  const kinds = {spot:'Spotlight',key:'Softbox',strip:'Strip light',grid:'Grid softbox'};
  let lampFocus = null;
  const poster = $('poster');
  const room = $('room');
  const power = $('power');
  const catalog = $('catalog');
  const project = $('project');
  const about = $('about');
  const touchOpen = $('touch-open');
  const orbitTools = $('orbit-tools');
  const home = $('orbit-home');
  const hint = $('orbit-hint');
  const mobile = matchMedia('(max-aspect-ratio: 1/1)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const two = n => String(n).padStart(2, '0');

  const projects = window.xerionWorks;
  const list = window.studioViews.wide.monitors.map(({id,title}) => ({
    id, title: projects[id].title || title
  }));
  // Keep the five calibrated monitor silhouettes. The thesis has a direct link and an index entry.
  const screenCount = list.length;
  list.push({id:'jiuru',title:projects.jiuru.title});
  const total = two(list.length);
  $('thesis').href = projects.jiuru.link;
  const buttons = new Map();
  const setFromURL = () => {
    // file: pages may change a fragment but cannot push a new query string.
    if (location.protocol==='file:' && /^#(studio|stage)$/.test(location.hash)) return location.hash.slice(1);
    return new URL(location.href).searchParams.get('scene') === 'stage' ? 'stage' : 'studio';
  };
  let activeSet = setFromURL(), touch = null;
  const viewName = tall => activeSet === 'stage' ? (tall ? 'stage-tall' : 'stage') : (tall ? 'narrow' : 'wide');
  const getView = () => window.studioViews[viewName(mobile.matches)];
  let view = getView(), on = true, live = null, hover = null, keyboard = null, chosen = 0, resizePending;
  let size = {}, revision = 0, navigating = false;
  let hand = null, suppressClick = false, still = null, journey = null;
  document.addEventListener('keydown', event => {
    if (event.key === 'Tab' || event.key.startsWith('Arrow')) navigating = true;
  }, true);
  document.addEventListener('pointerdown', e => {
    navigating = false;
    if (touch && !e.target.closest('.target,#touch-open')) reset();
  }, true);

  function current() {
    if(journey)return journey.id;
    return project.open || catalog.open || about.open ? null : (keyboard || touch || hover);
  }
  function select() {
    const key = current();
    const i = list.findIndex(item => item.id === key);
    $('title').textContent = i < 0 ? 'Selected works' : list[i].title;
    $('number').textContent = i < 0 ? '01–' + total : two(i + 1) + ' / ' + total;
    if(lampFocus && i<0){
      const {id,kind}=lampFocus;
      $('number').textContent='L / '+two(id+1);
      $('title').textContent=kinds[kind]+(switches[id]?' — On':' — Off');
    }
    touchOpen.hidden = !!journey || !touch || i < 0;
    touchOpen.onclick = i < 0 ? null : () => enterScreen(i);
    buttons.forEach((button,id) => {
      button.style.zIndex = id === key ? '2000' : button.dataset.depth || '0';
      button.toggleAttribute('data-keyboard', id === keyboard);
      button.toggleAttribute('data-active', id === key);
    });
    live?.select(key);
  }
  function reset() {
    lampFocus = hover = keyboard = touch = null;
    select();
  }
  function enterScreen(index) {
    if(journey)return;
    const id=list[index].id;
    if(!live?.orbit || reduced.matches)return showProject(index);
    if(!projects[id].embed)new Image().src=projects[id].cover;
    const trip={id,index};
    if(!live.orbit.approach(id,()=>{
      if(journey!==trip || trip.returning)return;
      stage.dataset.flight='arrived';
      showProject(index,true);
    }))return;
    journey=trip;
    stage.dataset.flight='in';
    select();
  }
  function retreat() {
    if(!journey || journey.returning)return;
    journey.returning=true;
    stage.dataset.flight='out';
    still={};
    hover=touch=null;
    live.orbit.retreat(()=>{
      journey=null;
      delete stage.dataset.flight;
      select();
      orbitState();
    });
  }
  function showIndex() {
    retreat();
    if (about.open) about.close();
    if (project.open) project.close();
    if (!catalog.open) catalog.showModal();
    reset();
    catalog.scrollTop = 0;
  }
  const glass = $('glass');
  const interference = $('interference');
  const slip = interference.querySelector('canvas');
  function tuneBackground(){
    // Tile a small monochrome texture. Only its position changes during reading.
    if(!interference.style.getPropertyValue('--snow')){
      const tile=document.createElement('canvas');
      tile.width=tile.height=320;
      const ctx=tile.getContext('2d');
      const image=ctx.createImageData(tile.width,tile.height);
      for(let i=0;i<image.data.length;i+=4){
        const value=Math.random()<.5 ? 0 : 255;
        image.data[i]=image.data[i+1]=image.data[i+2]=value;
        image.data[i+3]=Math.random()*68;
      }
      ctx.putImageData(image,0,0);
      interference.style.setProperty('--snow','url('+tile.toDataURL()+')');
    }
    // Capture once, synchronously after the final WebGL paint (or a resize).
    // Thin displaced strips can then move without rendering the 3D set again.
    if(!journey || journey.returning || reduced.matches || size.w<=840 || size.h<=600 || mobile.matches){
      slip.width=0;
      return;
    }
    slip.width=Math.min(1920,size.w);
    slip.height=Math.round(size.h*slip.width/size.w);
    slip.getContext('2d').drawImage($('scene'),0,0,slip.width,slip.height);
  }
  function frameScreen(){
    // Use the actual projected glass, including the camera's final zoom.
    // Portrait phones and short viewports need room for the project controls.
    const rect = journey && !journey.returning && buttons.get(journey.id).getBoundingClientRect();
    const fit = rect && rect.height >= 460 && rect.width >= 760 && rect.top >= 54;
    // The cutout follows the outside of the metal frame, not just the glass.
    if(fit && journey.bezel){
      const [x,y]=journey.bezel;
      interference.style.setProperty('--side',Math.max(0,(size.w-rect.width*x)/2-1)+'px');
      interference.style.setProperty('--cap',Math.max(0,(size.h-rect.height*y)/2-1)+'px');
    }else{
      interference.style.removeProperty('--side');
      interference.style.removeProperty('--cap');
    }
    for(const key of ['left','top','width','height']){
      if(fit) project.style.setProperty('--screen-'+key,rect[key]+'px');
      else project.style.removeProperty('--screen-'+key);
    }
  }
  function projectScreen(data){
    glass.replaceChildren();
    project.toggleAttribute('data-embed', !!data.embed);
    project.setAttribute('aria-labelledby',data.embed?'screen-title':'name');
    if(!data.embed)return;
    frameScreen();
    tuneBackground();
    $('screen-title').textContent=data.title;
    const frame=document.createElement('iframe');
    frame.title=data.title;
    const src=new URL(data.embed,document.baseURI);
    // Supply the reading viewport before the browser resolves #structure.
    // file: frames cannot read the window dimensions of their parent.
    if(data===projects.urban)src.searchParams.set('viewport',innerWidth+'x'+innerHeight);
    frame.src=src.href;
    glass.append(frame);
  }
  window.addEventListener('resize',()=>{
    const frame=glass.firstElementChild;
    if(!frame || list[chosen].id!=='urban')return;
    frame.contentWindow.postMessage({type:'xerion:viewport',width:innerWidth,height:innerHeight},
      location.protocol==='file:'?'*':location.origin);
  });
  window.addEventListener('message',e=>{
    const frame=glass.firstElementChild;
    // Local file frames have opaque origins. Match the exact live window.
    if(!frame || e.source!==frame.contentWindow)return;
    if(location.protocol!=='file:' && e.origin!==location.origin)return;
    if(e.data==='xerion:close' && project.open)project.close();
  });
  function showProject(i,fromScreen=false) {
    if(!fromScreen && stage.dataset.flight==='in')retreat();
    chosen = (i + list.length) % list.length;
    const meta = list[chosen];
    const data = projects[meta.id];
    projectScreen(data);
    $('name').textContent = meta.title;
    $('cover').src = data.cover;
    $('cover').alt = meta.title + ' project cover';
    $('type').textContent = data.category;
    $('brief').textContent = data.brief;
    $('channel').textContent = two(chosen+1) + ' / ' + total;
    const enter = $('enter');
    enter.hidden = !data.link;
    if (data.link) {
      enter.href = data.link;
      enter.textContent = data.action + ' ↗';
    } else {
      enter.removeAttribute('href');
      enter.textContent = '';
    }
    if (catalog.open) catalog.close();
    if (!project.open) {
      project.toggleAttribute('data-arrival',fromScreen);
      project.showModal();
    }
    reset();
    project.scrollTop = 0;
  }
  $('index').onclick = showIndex;
  $('about-me').onclick = () => {
    retreat();
    about.showModal();
    reset();
    about.scrollTop=0;
  };
  about.querySelector('.book').onclick = showIndex;
  project.querySelector('.back').onclick = showIndex;
  for (const nav of project.querySelectorAll('[data-next]')) {
    nav.onclick = () => showProject(chosen + Number(nav.dataset.next));
  }
  for (const dlg of [project,catalog,about]) {
    for(const button of dlg.querySelectorAll('[data-close]'))button.onclick = () => dlg.close();
    dlg.addEventListener('click', event => {
      if (event.target !== dlg) return;
      const rect = dlg.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) dlg.close();
    });
    dlg.addEventListener('close', () => {
      if(dlg===project && !project.open){
        glass.replaceChildren();
        slip.width=0;
      }
      if (!project.open && !catalog.open && !about.open) {
        retreat();
        keyboard = navigating && document.activeElement?.matches('.target:focus-visible') ? document.activeElement.dataset.id : null;
        select();
      }
    });
  }
  project.addEventListener('keydown', ({key}) => {
    if (glass.childElementCount) return;
    if (key === 'ArrowRight') showProject(chosen+1);
    if (key === 'ArrowLeft') showProject(chosen-1);
  });

  list.forEach(({ id, title }, index) => {
    const item = document.createElement('button');
    item.className = 'entry';
    for (const [label, value] of [['id', two(index+1)], ['work', title], ['category', projects[id].category], ['arrow', '↗']]) {
      const span = document.createElement('span');
      span.className = label;
      span.textContent = value;
      item.append(span);
    }
    item.onclick = () => showProject(index);
    $('entries').append(item);
    if(index >= screenCount) return;
    const hit = document.createElement('button');
    hit.type = 'button';
    hit.className = 'target';
    hit.dataset.id = id;
    hit.style.setProperty('--tone', projects[id].tone);
    if(id==='tessera' && projects[id].screen){
      hit.dataset.artwork = '';
      hit.style.setProperty('--artwork','url("'+projects[id].screen+'")');
    }
    let pointer = '';
    hit.addEventListener('pointerdown', e => {pointer = e.pointerType;});
    hit.setAttribute('aria-label',title);
    hit.setAttribute('aria-haspopup','dialog');
    hit.addEventListener('pointerenter', event => {
      if (!hand && !still && !journey && event.pointerType !== 'touch') { hover = id; keyboard = touch = null; select(); }
    });
    hit.addEventListener('pointerleave', () => { if (hover === id) { hover = null; select(); } });
    hit.addEventListener('focus', () => {
      if (navigating && hit.matches(':focus-visible')) { keyboard = id; touch = null; select(); }
    });
    hit.addEventListener('blur', () => { if (keyboard === id) { keyboard = null; select(); } });
    hit.addEventListener('click', e => {
      const tapped = (e.pointerType || pointer) === 'touch' && e.detail !== 0;
      pointer = '';
      if (tapped && touch !== id) {
        hover = keyboard = null;
        touch = id;
        select();
        return;
      }
      enterScreen(index);
    });
    targets.append(hit);
    buttons.set(id,hit);
  });

  function updateStill() {
    const file = on ? 'poster.webp' : 'standby.webp';
    poster.querySelector('source').srcset = './assets/' + viewName(true) + '/' + file;
    poster.querySelector('img').src = './assets/' + viewName(false) + '/' + file;
  }
  power.hidden = false;
  power.onclick = () => {
    on = !on;
    power.setAttribute('aria-pressed', String(on));
    power.querySelector('span').textContent = on ? 'Displays — On' : 'Displays — Off';
    stage.toggleAttribute('data-off',!on);
    if (!live || !stage.classList.contains('live')) updateStill();
    live?.power(on);
  };

  // Use the convex union of the resting and moving silhouettes. A pointer at
  // a tilted corner stays on the same display throughout a turn.
  function hull(points) {
    const sorted = [...points].sort((a,b) => a[0]-b[0] || a[1]-b[1]);
    function chain(arr) {
      const edge = [];
      for (const point of arr) {
        while (edge.length > 1) {
          const a=edge.at(-2), b=edge.at(-1);
          if ((b[0]-a[0])*(point[1]-a[1]) > (b[1]-a[1])*(point[0]-a[0])) break;
          edge.pop();
        }
        edge.push(point);
      }
      return edge.slice(0,-1);
    }
    return chain(sorted).concat(chain(sorted.reverse()));
  }
  function place(id, points, projected) {
    const button = buttons.get(id);
    button.hidden = !!projected && !projected.front;
    if(button.hidden) return;
    if(projected) button.dataset.depth=String(Math.round(1500-100*projected.distance));
    else delete button.dataset.depth;
    button.style.zIndex = button.hasAttribute('data-active') ? '2000' : button.dataset.depth || '0';
    const base = projected?.base || view.monitors.find(s => s.id===id).outline.map(([u,v]) => [
      size.w/2 + (u-.5)*size.plateW, size.h/2 + size.shiftY + (v-.5)*size.plateH
    ]);
    outlineButton(button,points ? hull([...points,...base]) : base);
    if(journey?.id===id && projected?.bezel) journey.bezel=projected.bezel;
    if(journey?.id===id && glass.childElementCount) frameScreen();
  }
  function outlineButton(button,outline) {
    const x = outline.map(p=>p[0]), y = outline.map(p=>p[1]);
    const left = Math.min(...x), top = Math.min(...y);
    Object.assign(button.style,{
      left:left+'px',top:top+'px',
      width:(Math.max(...x)-left)+'px',height:(Math.max(...y)-top)+'px',
      clipPath:'polygon('+outline.map(([u,v]) => (u-left)+'px '+(v-top)+'px').join(',')+')'
    });
  }
  function placeLight(head,points,distance){
    const {id,kind}=head;
    let hit=fixtures.get(id);
    if(!hit){
      hit=document.createElement('button');
      hit.type='button';
      hit.className='fixture';
      hit.dataset.lamp=two(id+1);
      hit.setAttribute('aria-label',kinds[kind]+' '+two(id+1));
      hit.setAttribute('aria-pressed',String(!!switches[id]));
      const describe=()=>{
        if(hand || journey || lampFocus?.id===id)return;
        hover=keyboard=touch=null;
        lampFocus={id,kind};
        select();
      };
      const forget=()=>{
        if(lampFocus?.id===id){lampFocus=null;select();}
      };
      hit.addEventListener('pointerenter',e=>{if(!still && e.pointerType!=='touch')describe();});
      hit.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')describe();});
      hit.addEventListener('pointerleave',forget);
      hit.addEventListener('focus',()=>{if(navigating)describe();});
      hit.addEventListener('blur',forget);
      hit.addEventListener('click',()=>{
        if(!live?.orbit || journey || hit.hidden)return;
        switches[id]^=1;
        hit.setAttribute('aria-pressed',String(!!switches[id]));
        live.refresh();
        select();
      });
      fixtures.set(id,hit);
      lights.append(hit);
    }
    hit.hidden=!points || points.every(([x])=>x<0) || points.every(([x])=>x>size.w)
      || points.every(([,y])=>y<0) || points.every(([,y])=>y>size.h);
    if(hit.hidden){
      if(lampFocus?.id===id){lampFocus=null;select();}
      return;
    }
    hit.style.zIndex=String(Math.round(2000-distance*90));
    // Allow a small touch margin, especially on the two barn-door lights.
    const pad=mobile.matches?6:2;
    const outline=hull(points.flatMap(([x,y])=>[[x-pad,y-pad],[x+pad,y-pad],[x+pad,y+pad],[x-pad,y+pad]]));
    outlineButton(hit,outline);
  }
  function fit() {
    const w=stage.clientWidth, h=stage.clientHeight;
    const ratio=view.dimensions[0]/view.dimensions[1];
    const isB=activeSet==='stage';
    const plateW=mobile.matches
      ? Math.max(w,h,Math.min((isB?1.24:1.29)*h,(isB?2.20:1.99)*w)/view.overscan)*ratio
      : Math.max(w,h*ratio, Math.min((isB?1.70:1.64)*h,1.30*w)/view.overscan);
    const plateH=plateW/ratio;
    // On very wide panels preserve the front edge of the deck and all feet.
    // Screen projection, tap polygons and photographic plate share this shift.
    const shiftY=mobile.matches ? 0 : Math.min(0,h*.462-plateW*view.overscan*(isB?.2624:.2385));
    size={w,h,plateW,plateH,shiftY};
    Object.assign(plate.style,{width:plateW+'px',height:plateH+'px',top:(h/2+shiftY)+'px'});
    for (const screen of view.monitors) place(screen.id);
    live?.resize(size);
    if(glass.childElementCount)tuneBackground();
  }
  // Local files cannot use module imports or fetch GLB/WebGL textures in
  // Chromium. Only file: sessions need the packaged copy of the renderer.
  let filePlayer;
  function loadPlayer() {
    if (location.protocol !== 'file:') return import('./panels.js?v=signal2');
    return filePlayer ??= new Promise((resolve,reject) => {
      // Local files need a data URI for the custom monitor texture.
      const artwork = new Promise(done => {
        if (projects.tessera?.screen !== './tessera/screen.webp') return done();
        const screen = document.createElement('script');
        screen.src = './tessera/offline-screen.js';
        screen.onload = screen.onerror = done;
        document.head.append(screen);
      });
      const script=document.createElement('script');
      script.src='./assets/file-player.js';
      script.onload=()=>artwork.then(()=>resolve(window.xerionFilePlayer));
      script.onerror=()=>reject(new Error('Offline assets unavailable'));
      document.head.append(script);
    });
  }
  async function mount() {
    const request=++revision;
    stopOrbit();
    view=getView();
    stage.dataset.set=activeSet;
    stage.setAttribute('aria-label',activeSet==='stage' ? 'Selected works on the soundstage' : 'Selected works in the studio');
    stage.classList.remove('live');
    live?.dispose();
    live=null;
    reset();
    updateStill();
    fit();
    try {
      const src='./assets/'+view.name+'/room.webp';
      const plateImage=new Image();
      plateImage.src=src;
      const [mod] = await Promise.all([loadPlayer(),plateImage.decode()]);
      if (request!==revision) return;
      room.src=src;
      await room.decode();
      if (request!==revision) return;
      const api=await mod.install($('scene'),view,place,reduced,projects,placeLight,switches);
      if (request!==revision) {api.dispose();return;}
      live=api;
      api.select(current());
      api.power(on);
      api.resize(size);
      stage.classList.add('live');
      stage.classList.toggle('orbit',!!api.orbit);
      lights.hidden=!api.orbit;
      orbitTools.hidden=!api.orbit;
      if(api.orbit) {
        stage.setAttribute('aria-label','Studio. Drag horizontally to orbit, vertically to tilt. Scroll to zoom. Click a lamp to switch it on or off. Press Home to return to the front.');
        orbitState();
      }
    } catch (error) {
      if (request===revision) console.warn('Studio still active.',error);
    }
  }
  window.addEventListener('popstate', () => {
    const next=setFromURL();
    if(next!==activeSet){
      activeSet=next;
      mount();
    }
  });
  $('scene').addEventListener('webglcontextlost',event => {
    event.preventDefault();
    stopOrbit();
    ++revision;
    stage.classList.remove('live');
    updateStill();
    live?.dispose();
    live=null;
    fit();
  });
  $('scene').addEventListener('webglcontextrestored',mount);
  function orbitState(){
    hint.hidden=live.orbit.moved;
    home.hidden=!hint.hidden;
  }
  function release(e){
    if (!hand || (e?.pointerId!=null && e.pointerId!==hand.id)) return;
    const {id,drag,samples}=hand;
    hand=null;
    if(drag){
      // Measure the last part of the stroke only. A pause or reversal
      // before release should take priority over a fast initial sweep.
      const last=samples.at(-1), first=samples[0];
      const idle=(e?.timeStamp??0)-last.time;
      const dt=Math.max(16,last.time-first.time);
      const gain=e?.type==='pointerup' && idle<110 ?
        1000*Math.exp(-Math.max(0,idle-16)/35)/dt : 0;
      live?.orbit?.release((last.x-first.x)*gain,(last.y-first.y)*gain);
      if(live?.orbit)orbitState();
      stage.classList.remove('dragging');
      if(stage.hasPointerCapture(id)) stage.releasePointerCapture(id);
    }
  }
  function stopOrbit(){
    const pending=journey && !journey.returning && !project.open ? journey : null;
    journey=null;
    delete stage.dataset.flight;
    // A device rotation can replace the renderer during the dolly or fade.
    // Finish the same hand-off without reopening an intermediate dialog.
    if(pending)showProject(pending.index);
    if(glass.childElementCount)frameScreen();
    release();
    still=null;
    suppressClick=false;
    orbitTools.hidden=true;
    lights.hidden=true;
    lampFocus=null;
    stage.classList.remove('orbit');
  }
  function suspendHover(e){
    still={x:e?.clientX,y:e?.clientY};
    reset();
    live.look(0,0);
  }
  function returnHome(){
    if(!live?.orbit || journey) return;
    release();
    suspendHover();
    live.orbit.home();
    orbitState();
  }
  home.onclick=returnHome;
  stage.addEventListener('pointerdown',e=>{
    if(!live?.orbit || journey || !e.isPrimary || e.button!==0 || hand) return;
    suppressClick=false;
    live.orbit.brake();
    orbitState();
    hand={id:e.pointerId,x:e.clientX,y:e.clientY,drag:false,samples:[{time:e.timeStamp,x:0,y:0}]};
  },true);
  window.addEventListener('pointermove',e=>{
    if(!hand || hand.id!==e.pointerId) return;
    if(!(e.buttons&1)){release(e);return;}
    const dx=e.clientX-hand.x, dy=e.clientY-hand.y;
    if(!hand.drag){
      if(Math.hypot(dx,dy)<6) return;
      hand.drag=suppressClick=true;
      stage.setPointerCapture(hand.id);
      stage.classList.add('dragging');
      suspendHover(e);
    }
    hand.x=e.clientX;
    hand.y=e.clientY;
    still.x=e.clientX;
    still.y=e.clientY;
    const azimuth=-dx*Math.PI/Math.max(430,size.w*.91);
    const elevation=dy*.39/Math.max(440,size.h);
    const samples=hand.samples, last=samples.at(-1);
    samples.push({time:e.timeStamp,x:last.x+azimuth,y:last.y+elevation});
    while(samples.length>2 && e.timeStamp-samples[0].time>88) samples.shift();
    live.orbit.pan(azimuth,elevation);
    orbitState();
  },true);
  // A touch that starts on a display has implicit capture. Transferring
  // that capture to the stage fires a loss on the *display*, mid-swipe.
  stage.addEventListener('lostpointercapture',e=>{if(e.target===stage)release(e);});
  for(const type of ['pointerup','pointercancel','blur']){
    window.addEventListener(type,release,type!=='blur');
  }
  stage.addEventListener('click',e=>{
    if(suppressClick && e.detail){
      e.preventDefault();
      e.stopPropagation();
      suppressClick=false;
    }
  },true);
  stage.addEventListener('wheel',e=>{
    if(!live?.orbit || journey || hand || e.ctrlKey || e.metaKey || !e.deltaY) return;
    e.preventDefault();
    suspendHover(e);
    const unit=e.deltaMode===1?16:e.deltaMode===2?size.h:1;
    live.orbit.wheel(e.deltaY*unit);
    orbitState();
  },{passive:false});
  document.addEventListener('keydown',e=>{
    if(!live?.orbit || hand || catalog.open || about.open || project.open ||
       e.ctrlKey || e.altKey || e.metaKey || e.target.closest('input,textarea,[contenteditable]')) return;
    if(journey){
      if(e.key==='Escape')retreat();
      return;
    }
    if(e.key==='Home') return returnHome();
    if(e.key!=='ArrowLeft' && e.key!=='ArrowRight') return;
    e.preventDefault();
    suspendHover();
    live.orbit.rotate((e.key==='ArrowRight'?-1:1)*Math.PI/12);
    orbitState();
  });
  stage.addEventListener('pointermove',e => {
    if (hand || journey || e.pointerType === 'touch' || catalog.open || project.open || about.open) return;
    if(still && Math.hypot(e.clientX-still.x,e.clientY-still.y)<2) return;
    // Escape restores DOM focus to the triggering screen. Keep that keyboard
    // position for Tab, but hand the visible selection back on mouse motion.
    navigating = false;
    if (keyboard || touch || still) {
      still=null;
      keyboard = touch = null;
      hover = e.target.closest('.target')?.dataset.id || null;
      select();
    }
    live?.look(2*e.clientX/size.w-1,1-2*(e.clientY-stage.offsetTop)/size.h);
  },{passive:true});
  stage.addEventListener('pointerleave',() => {hover=null;select();live?.look(0,0);});
  document.addEventListener('visibilitychange',()=> { if(document.hidden) {release();reset();} else live?.refresh(); });
  window.addEventListener('resize',() => {
    cancelAnimationFrame(resizePending);
    resizePending=requestAnimationFrame(fit);
  });
  mobile.addEventListener('change', mount);
  reduced.addEventListener('change',() => live?.refresh());
  window.addEventListener('pageshow', event => {
    if(event.persisted){
      reset();
      fit();
    }
  });
  mount();
  const showLinkedWork = () => {
    if (location.hash === '#tessera') showProject(list.findIndex(p=>p.id==='tessera'));
    if (location.hash === '#jiuru') showProject(list.findIndex(p=>p.id==='jiuru'));
    if (location.hash === '#index') showIndex();
  };
  showLinkedWork();
  window.addEventListener('hashchange', showLinkedWork);
  if (window.ResizeObserver) new ResizeObserver(fit).observe(stage);
})();
