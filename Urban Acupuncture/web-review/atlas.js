// All coordinates are in the author's north-up Illustrator drawing.
window.mountAtlas = (root, stops, units) => {
  'use strict';
  const {atlasBase: art, atlasContext: geo, atlasTerrain: grid, atlasSites: db} = window;
  if (!(art && geo && grid && db && window.atlasFlow)) {
    root.innerHTML='<div class="plain-fallback"><h2>Central &amp; Sheung Wan</h2><p>The map data could not load. Reload this page or open the offline edition.</p></div>';
    return;
  }
  const $ = s => root.querySelector(s), all = s => [...root.querySelectorAll(s)];
  const number = i => String(i+1).padStart(2,'0');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const kinds = {all:'All',rest:'Gardens',market:'Pitches',bridge:'Bridges',first:'First visits'};
  
  const sources = Object.values(db.sources).concat(grid.source);
  const anchors = sources.map(src=>'<a href="'+src.url+'" target="_blank" rel="noreferrer">'+src.label+' ↗</a>').join('');
  root.className='atlas';
  root.innerHTML=`
    <header class="atlas-head">
      <p class="atlas-loc">Hong Kong Island <span>/</span> Central &amp; Western</p>
      <h2 class="wf-h2">Site atlas.</h2>
      <div class="atlas-tabs" aria-label="Map view">
        <button data-mode="sites" aria-pressed="true">Possible sites</button>
        <button data-mode="walk" aria-pressed="false">Field walk</button>
      </div>
      <p class="atlas-deck"></p>
      <button class="as-trace" hidden></button>
      <div class="atlas-filters" aria-label="Filter places">${Object.entries(kinds).map(([k,label])=>'<button data-kind="'+k+'">'+label+'</button>').join('')}</div>
    </header>
    <div class="atlas-map">
      <div class="atlas-stage" aria-label="Interactive map of Central and Sheung Wan">
        <div class="atlas-paper"><canvas class="as-base"></canvas><canvas class="as-heat"></canvas><canvas class="as-ink"></canvas><canvas class="as-wave"></canvas></div>
        <div class="atlas-pins"></div>
      </div>
      <aside class="as-pop" id="site-photo" aria-label="Site photograph" hidden>
        <button type="button" class="ap-x" aria-label="Close place details">×</button>
        <small class="ap-type"></small><h3 class="ap-title"></h3>
        <p class="ap-data"></p>
        <figure><img alt=""><figcaption><span class="ap-caption"></span><a class="ap-by" target="_blank" rel="noreferrer"></a> · <a class="ap-license" target="_blank" rel="noreferrer"></a></figcaption></figure>
        <a class="ap-view" target="_blank" rel="noreferrer">Nearby Street View ↗</a>
      </aside>
      <span class="as-north" aria-label="North is up">N<br>↑</span>
      <div class="as-tools">
        <button data-zoom="1" aria-label="Zoom in">+</button>
        <button data-zoom="-1" aria-label="Zoom out">−</button>
        <button data-zoom="0" aria-label="Reset map view">Fit</button>
        <span class="as-scale"></span>
      </div>
      <div class="as-credits"><a href="https://www.mapbox.com/about/maps/">© Mapbox</a> · <a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">© OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a> · © HKSAR Government</div>
    </div>
    <section class="atlas-body" aria-label="Selected place">
      <div class="as-turn">
        <span class="as-kind"></span><span class="as-index"></span>
        <button data-shift="-1" aria-label="Previous place">←</button>
        <button data-shift="1" aria-label="Next place">→</button>
      </div>
      <div class="as-choose">
        <h3 class="atlas-name"></h3><select class="atlas-select" aria-label="Choose a place"></select>
      </div>
      <div class="as-reading" aria-live="polite">
        <p class="as-data"></p>
        <p class="as-note"></p>
        <a class="wf-use-link" href="#use"></a>
      </div>
      <div class="as-legend"><span class="as-route">Field walk</span>
        <button class="as-relief" aria-pressed="true">Modelled footfall</button>
        <span class="as-key"><i></i><i></i><i></i> Gathering point</span>
      </div>
      <button class="atlas-method">How to read this map ↗</button>
    </section>
    <dialog aria-labelledby="as-guide"><button class="as-dismiss" aria-label="Close map guide">×</button>
      <h3 id="as-guide">Reading the atlas</h3>
      <p>Drag to pan. Use + and − to zoom or double-click a location. Choose a place by name or use the arrows. Click the centre of an orange cluster to see a place. Toggle Modelled footfall to isolate the street plan.</p>
      <h4>Two ways to read the street</h4>
      <p>The yellow line follows the portfolio drawing between Central and Sheung Wan. The three photos locate approximate field observations. Distances to the line are approximate straight-line offsets, rounded to 25 m.</p>
      <p>Possible sites is a selection of 42 places to visit. Gardens include sitting-out areas. A fixed hawker pitch suggests a trading street but does not establish the presence of a green kiosk. A bridge location marks a point on the span. Look for pedestrian space beside it first.</p>
      <h4>Modelled pedestrian attraction</h4>
      <p>Clusters of orange dots mark potential gathering points. Small, golden dots show a weaker pull. Choose a filter to briefly highlight matching places. Closely spaced sites may share a patch. Zoom in or choose a name to separate them. Intensity follows the density of mapped outdoor walkways and proximity to the nearest displayed destination. No pedestrians were counted. Dots do not show crowding, site capacity or access rights.</p>
      <p>The drawing projects enabled outdoor links from the 3D Pedestrian Network onto a 5 m grid. Walkway coverage is smoothed across 30 m and fades away from paths. Buildings and water reduce the field. Proximity to a site amplifies it over roughly 130 m. These illustrative distances are straight-line. Crossings and levels may be disconnected. Ripples change brightness and opacity only. Between selections, one dot starts a ripple every three seconds. The point values stay fixed.</p>
      <h4>Relief within 50 metres</h4>
      <p>First visits highlights sitting-out spaces within 100 m of the walk where local relief is under 10 m. These exploratory cutoffs help plan a short visit to test the rest module. A lower value does not prove a plot is flat or available.</p>
      <p>Local relief in a place note is the difference between the 90th and 10th percentile heights within a 50 m radius. Smoothed contours are drawn every 20 m.</p>
      <p>The 2019 Lands Department 5 m terrain model (HKPD) is sampled here at about 10 m. Its stated height accuracy is ±5 m for 90% of points. It includes bridges, raised roads and vegetation. It cannot resolve the slope of an individual plot or the level below a bridge.</p>
      <h4>Test the footprint on site</h4>
      <p>The level deck needs 7.16 × 7.16 m, plus space to pass. The current base assumes local grading. The cap rises 7.39 m above the deck, about 7.75 m above ground at the mast. Allow extra room to assemble and move the roof. Survey levels, overhead services, drainage, foundations and access. Confirm permission with the site manager.</p>
      <h4>Sources</h4><p>Contains data from the Government of the Hong Kong SAR. ${grid.source.credit} Positions are approximate. The base combines OpenStreetMap footprints with the Lands Department’s outdoor walkways and the project's Illustrator route. Archive photographs via Wikimedia Commons are resized for display. Each retains the linked licence. Context views may show the surrounding street rather than an exact pitch or span. Nearby Google Street View opens online where coverage is available.</p>
      <div class="as-links"><a href="https://data.gov.hk/en-data/dataset/hk-landsd-openmap-3d-pedestrian-network">3D Pedestrian Network · Lands Department ↗</a><a href="https://evolventa.github.io/">Map lettering · Evolventa Regular ↗</a>${anchors}<a href="https://www.landsd.gov.hk/en/spatial-data/open-data/kf_dtm.html" target="_blank" rel="noreferrer">Terrain model specifications ↗</a><a href="https://www.mapbox.com/map-feedback/" target="_blank" rel="noreferrer">Mapbox feedback ↗</a></div>
    </dialog>`;
  const stage=$('.atlas-stage'), base=$('.as-base'), wave=$('.as-wave');
  const paper=base.getContext('2d'), fx=wave.getContext('2d');
  const pool=$('.atlas-pins'), menu=$('.atlas-select');
  const [ox,oy]=geo.origin, [sx,sy]=geo.step, metre=geo.metresPerUnit;
  const pinPos=(lon,lat)=>[ox+(lon-grid.x)/grid.dx*sx,oy+(lat-grid.y)/grid.dy*sy];
  function relief(x,y){
    const u=(x-ox)/sx, v=(y-oy)/sy, z=[];
    for(let j=Math.max(0,Math.floor(v-5));j<=Math.min(grid.height-1,v+5);j++){
      for(let i=Math.max(0,Math.floor(u-5));i<=Math.min(grid.width-1,u+5);i++){
        if(((i-u)*sx*metre)**2+((j-v)*sy*metre)**2>2500)continue;
        const h=grid.data[j*grid.width+i];
        if(h!=null)z.push(h);
      }
    }
    if(z.length<22)return -1;
    z.sort((a,b)=>a-b);
    const d=z[Math.floor(.90*(z.length-1))]-z[Math.floor(.10*(z.length-1))];
    return d<10?0:d<25?1:2;
  }
  const route=document.createElementNS('http://www.w3.org/2000/svg','path');
  route.setAttribute('d',art.route.join(''));
  const length=route.getTotalLength(), samples=[];
  for(let l=0;l<length;l+=8)samples.push(route.getPointAtLength(l));
  samples.push(route.getPointAtLength(length));
  const sites=db.points.map(p=>{
    const [x,y]=pinPos(p.lon,p.lat);
    const offset=Math.min(...samples.map(v=>Math.hypot(v.x-x,v.y-y)))*metre;
    const level=relief(x,y);
    const first=p.kind==='rest'&&offset<=100&&level===0;
    return {...p,x,y,level,first,offset:Math.round(offset/25)*25};
  });
  const photos=stops.map((p,i)=>({...p,kind:'walk',index:i,
    x:p.x*art.width/100,y:p.y*art.height/100,
    src:window.fieldPhotos?.[p.file] ?? ('assets/field-'+p.file+'.webp')}));
  const path = new Path2D(route.getAttribute('d'));

  const edges = {};
  for(const key of ['water','blocks','roads','ways','green','index','contour'])edges[key]=new Path2D(geo[key]);
  const [xmin,ymin,xmax,ymax]=geo.bounds;
  const flow=window.atlasFlow, paths=new Path2D(flow.d);
  const density=Uint8Array.from(atob(flow.density),s=>s.charCodeAt(0));
  const fields=new Map();
  function attraction(k){
    // Distances to the closest displayed site, on the same 5 m grid as
    // the outdoor network. Only compute a neighbourhood around each site.
    if(fields.has(k))return fields.get(k);
    const near=new Float32Array(density.length);near.fill(Infinity);
    const {width:fw,height:fh,step}=flow;
    for(const p of sites.filter(o=>k==='all'||o.kind===k||(k==='first'&&o.first))){
      const u=(p.x-xmin)/step,v=(p.y-ymin)/step;
      for(let j=Math.max(0,Math.ceil(v-62));j<Math.min(fh,v+62);j++){
        for(let i=Math.max(0,Math.ceil(u-62));i<Math.min(fw,u+62);i++){
          const d2=25*((i-u)**2+(j-v)**2),n=i+j*fw;
          if(d2<near[n])near[n]=d2;
        }
      }
    }
    fields.set(k,near);return near;
  }
  const heat=$('.as-heat'), ink=heat.getContext('2d'), artCanvas=$('.as-ink'), lettering=artCanvas.getContext('2d');
  const waves=window.createAtlasHeat(heat);
  const paintLand=window.createAtlasRelief(grid,geo,edges,paths);
  let hitRadius=13;
  function footfall(){
    ink.setTransform(dpr,0,0,dpr,0,0);
    ink.clearRect(0,0,w,h);
    if(!showDots){waves.stop();ink.clearRect(0,0,w,h);return}
    const walk=mode==='walk',near=attraction(walk?'all':kind);
    const {width:fw,height:fh,step}=flow;
    const stride=w<520?Math.max(1,Math.round(3/(step*scale))):Math.max(1,Math.round(4.7/(step*scale)));
    const pitch=step*scale*stride;
    const [a,b]=project(xmin,ymin);
    const push=waves.prepare(pitch,a,b,dpr,w,h,walk);
    // Bound the illustrated core on screen. It remains a patch of
    // separate grid samples even in the district view.
    const core=Math.max(1.95*pitch,21*scale/metre);
    hitRadius=Math.max(14,core*1.35);
    const i0=Math.max(0,Math.floor(-a/pitch)-1),j0=Math.max(0,Math.floor(-b/pitch)-1);
    for(let j=j0;j*stride<fh&&b+j*pitch<h+3;j++){
      for(let i=i0;i*stride<fw&&a+i*pitch<w+3;i++){
        const n=j*stride*fw+i*stride,d2=near[n],densityHere=density[n]/255;
        const distancePx=Math.sqrt(d2)*scale/metre;
        const draw=densityHere*(.24+.32*Math.exp(-d2/17000));
        const pull=Math.exp(-(distancePx**2)/(core**2));
        const value=draw+(1-draw)*Math.min(1,1.14*pull);
        if(value<.068)continue;
        // Slightly tighten the spacing toward denser walkways without
        // adding samples or changing the distances used for the analysis.
        const dx=(density[i*stride+stride<fw?n+stride:n]-density[i?n-stride:n])/255;
        const dy=(density[j*stride+stride<fh?n+stride*fw:n]-density[j?n-stride*fw:n])/255;
        push(a+i*pitch,b+j*pitch,value,distancePx,dx,dy);
      }
    }
    waves.draw();
  }
  let mode='sites',kind='all',places=[],selected,prevSite=sites.find(p=>p.name.startsWith('Cleverly')),prevPhoto=photos[0];
  let showDots=true, w=0,h=0,dpr=1,zoom=1,scale=0,cx,cy,pts=[];
  const project=(x,y)=>[(x-cx)*scale+w/2,(y-cy)*scale+h*.49];
  const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
  const dialog=$('dialog');
  const tip=$('.as-pop');
  const photoTable={...window.atlasPhotos,...window.atlasBridges};
  function dismiss(){tip.hidden=true;selected?.element?.removeAttribute('aria-expanded')}
  function openPhoto(p){
    if(mode==='walk')return;
    const pic=photoTable[p.name], frame=tip.querySelector('figure');
    $('.ap-title').textContent=p.name;
    $('.ap-type').textContent=$('.as-kind').textContent;
    $('.ap-data').textContent=$('.as-data').textContent;
    frame.hidden=!pic;
    if(pic){
      const img=frame.querySelector('img');
      img.src=pic.src;img.alt=pic.caption;
      $('.ap-caption').textContent=pic.caption;
      $('.ap-by').textContent=pic.author;$('.ap-by').href=pic.url;
      $('.ap-by').title=pic.title||pic.caption;
      $('.ap-license').textContent=pic.license;$('.ap-license').href=pic.licenseUrl||pic.url;
    }
    $('.ap-view').href='https://www.google.com/maps/@?api=1&map_action=pano&viewpoint='+p.lat+','+p.lon;
    tip.hidden=false;
    p.element.setAttribute('aria-expanded','true');
    pinTip();
  }
  function pinTip(){
    if(tip.hidden)return;
    const [x,y]=project(selected.x,selected.y),r=stage.getBoundingClientRect();
    if(x<0||y<0||x>w||y>h){dismiss();return}
    const ww=tip.offsetWidth,hh=tip.offsetHeight,gap=w<600?9:13;
    const top=Math.max(-r.top+(document.querySelector('.topbar')?.offsetHeight||60)+6,5);
    const bottom=Math.min(innerHeight-r.top-5,h+(w<600?32:-6));
    let a=x+gap,b=y-hh/2;
    if(a+ww>w-5)a=x-gap-ww;
    if(a<5){
      a=clamp(x-ww/2,6,w-ww-6);
      b=y-top>bottom-y ? y-gap-hh : y+gap;
    }
    tip.style.left=a+'px';tip.style.top=Math.max(5,clamp(b,Math.min(top,bottom-hh),bottom-hh))+'px';
  }
  $('.ap-x').onclick=dismiss;
  document.addEventListener('pointerdown',e=>{if(!tip.contains(e.target))dismiss()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')dismiss()});
  new ResizeObserver(pinTip).observe(tip);
  function overview(redraw=true){
    zoom=1;cx=mode==='walk'?1035:632;cy=mode==='walk'?535:711;
    if(mode==='sites'&&kind==='first'){cx=645;cy=581}
    if(redraw)render();
  }
  function fit(){
    if(mode==='sites'&&kind==='first')return Math.min(w/1040,h/840);
    return mode==='walk'? Math.min(w/1520,h/1005):Math.min(w/2360,h/1585);
  }
  function resize(){
    const r=stage.getBoundingClientRect();
    w=r.width;h=r.height;dpr=Math.min(devicePixelRatio,2.5);
    for(const node of [base,heat,artCanvas,wave]){
      node.width=Math.round(w*dpr);node.height=Math.round(h*dpr);
    }
    render();
  }
  function render(){
    if(!w||!h)return;
    scale=fit()*zoom;
    const [ax,ay]=project(0,0);
    stage.classList.toggle('as-detail',zoom>1);
    let c=paper;
    c.setTransform(dpr,0,0,dpr,0,0);
    c.clearRect(0,0,w,h);
    c.translate(ax,ay);c.scale(scale,scale);
    c.lineJoin='round';c.lineCap='round';
    function draw(o,col,stroke){
      if(stroke){c.strokeStyle=col;c.lineWidth=stroke;c.stroke(o)}
      else{c.fillStyle=col;c.fill(o,'evenodd')}
    }
    paintLand(c,scale);
    footfall();
    c=lettering;
    c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
    c.translate(ax,ay);c.scale(scale,scale);
    c.lineJoin=c.lineCap='round';
    const thick=clamp((mode==='walk'?9:6)*scale,mode==='walk'?2.4:1.85,5);
    draw(path,'#fffceb',(thick+2.85)/scale);draw(path,'#634923',(thick+1.35)/scale);
    draw(path,'#ffe12f',thick/scale);
    c.setTransform(dpr,0,0,dpr,0,0);
    pts=[];
    // Where there is little room, offset markers and draw a leader to
    // the unmodified coordinate. The index remains available at all zooms.
    const walk=mode==='walk', crowded=w<610;
    const radius=walk?(crowded?19:32):hitRadius;
    const sorted=walk?places:places.slice().sort((a,b)=>(b===selected)-(a===selected));
    for(const p of sorted){
      const [x,y]=project(p.x,p.y);
      const b=p.element;
      b.hidden=(!walk&&!showDots)||x<0||x>w-3||y<0||y>h;
      if(b.hidden)continue;
      if(!walk){
        b.style.setProperty('--size',2*radius+'px');
        b.style.left=x+'px';b.style.top=y+'px';pts.push({x,y,r:Math.min(12,radius)});
        continue;
      }
      let px=x,py=y;
      if(walk){
        const [dx,dy]=[[-.96,1.83],[2.40,-.14],[-1.47,-1.53]][p.index];
        px+=dx*radius;py+=dy*radius;
      }
      px=clamp(px,radius+1,w-radius-1);py=clamp(py,radius+2,h-radius-3);
      let bx=px,by=py;
      const clear=(x,y)=>pts.every(o=>Math.hypot(x-o.x,y-o.y)>radius*2+.7);
      if(!clear(px,py)){
        for(let j=1;j<=500;j++){
          const a=j*2.4, d=radius*.37*Math.sqrt(j);
          bx=clamp(px+d*Math.cos(a),radius+2,w-radius-2);
          by=clamp(py+d*Math.sin(a),radius+2,h-radius-2);
          if(clear(bx,by))break;
        }
      }
      pts.push({x:bx,y:by,r:radius});
      b.style.left=bx+'px';b.style.top=by+'px';
      if(Math.hypot(x-bx,y-by)>6){
        c.strokeStyle='#34372d';c.lineWidth=1;c.beginPath();c.moveTo(x,y);c.lineTo(bx,by);c.stroke();
        c.beginPath();c.arc(x,y,walk?4:1.7,0,2*Math.PI);c.fillStyle=walk?'#ffd223':'#272820';c.fill();c.stroke();
      }
    }
    // Typeset labels in screen space to keep them readable as the view changes.
    const labels=[];
    c.letterSpacing='.25px';
    function letter(text,x,y){
      c.fillStyle='#000';
      c.fillText(text,x,y);
    }
    function label(x,y,text,shifts,muted=false){
      c.font='400 '+(crowded?10:11)+'px AtlasLabels,Arial,sans-serif';
      c.textAlign='center';c.textBaseline='middle';
      const size=c.measureText(text).width*.5+2;
      for(const [dx,dy] of shifts){
        const xx=x+dx,yy=y+dy;
        if(xx-size<5||xx+size>w*.96||yy<h*.085||yy>h*.91)continue;
        if(pts.some(o=>Math.abs(o.x-xx)<size+o.r&&Math.abs(o.y-yy)<7+o.r))continue;
        if(labels.some(o=>Math.abs(o.x-xx)<size+o.size&&Math.abs(o.y-yy)<18))continue;
        letter(text,xx,yy);
        labels.push({x:xx,y:yy,size});return;
      }
    }
    for(const [v,name] of [[samples[0],'Shun Tak Centre'],[samples[samples.length-1],'Central piers']]){
      const [x,y]=project(v.x,v.y);
      c.beginPath();c.arc(x,y,crowded?2.8:4.5,0,Math.PI*2);c.fillStyle='#e1b723';c.fill();
      label(x,y,name,[[20,-16],[40,-25],[15,-35],[-32,-18],[-30,15]]);
    }
    for(const [x,y,name] of [[1130,-42,'VICTORIA HARBOUR'],[134,392,'SHEUNG WAN'],[1305,921,'CENTRAL'],[354,1255,'MID-LEVELS']]){
      label(...project(x,y),name,[[0,0],[0,18],[0,-20]],true);
    }
    if(kind==='first'&&!walk){
      for(const p of places)label(...project(p.x,p.y),p.name.replace(' Sitting-out Area',''),[[0,-24],[0,24],[-25,25],[28,-26]]);
    }
    if(scale>.51){
      const drawn=new Set();
      c.font='400 10px AtlasLabels,Arial,sans-serif';
      for(const [span,x,y,degrees,name] of geo.labels){
        if(drawn.has(name))continue;
        const [xx,yy]=project(x,y), a=degrees*Math.PI/180;
        if(xx<0||xx>w||yy<0||yy>h)continue;
        const size=c.measureText(name).width/2+3;
        if(2*size>span*scale)continue;
        const rx=Math.abs(Math.cos(a))*size+8,ry=Math.abs(Math.sin(a))*size+8;
        if(xx-rx<8||xx+rx>w*.92||yy-ry<h*.14||yy+ry>h*.84)continue;
        if(pts.some(o=>Math.abs(o.x-xx)<rx+o.r&&Math.abs(o.y-yy)<ry+o.r))continue;
        if(labels.some(o=>Math.abs(o.x-xx)<o.size+rx+8&&Math.abs(o.y-yy)<(o.ry||8)+ry+8))continue;
        if(samples.some(o=>Math.abs(o.x-x)*scale<rx+6&&Math.abs(o.y-y)*scale<ry+6))continue;
        c.save();c.translate(xx,yy);c.rotate(a);
        letter(name,0,0);c.restore();
        drawn.add(name);labels.push({x:xx,y:yy,size:rx,ry});
        if(drawn.size>=Math.ceil(w/114))break;
      }
    }
    const length=[25,50,100,200,500].reduce((a,v)=>Math.abs(v*scale-72)<Math.abs(a*scale-72)?v:a);
    $('.as-scale').style.width=(length/metre*scale)+'px';
    $('.as-scale').textContent=length+' m';
    $('[data-zoom="-1"]').disabled=zoom<=1;
    $('[data-zoom="1"]').disabled=zoom>=5.5;
    pinTip();drawFx(performance.now());
  }
  let ping, raf, visible=false, trace=null;
  const traceBtn=$('.as-trace');
  function frame(){if(!raf)raf=requestAnimationFrame(now=>{raf=0;drawFx(now)})}
  function stopTrace(){
    trace=null;
    traceBtn.textContent='Trace the walk ↗';
  }
  let tracing=false;
  function drawFx(now){
    if(trace!==null||tracing){
      fx.setTransform(dpr,0,0,dpr,0,0);fx.clearRect(0,0,w,h);
      tracing=trace!==null;
    }
    if(!visible||reduced.matches||dialog.open||document.hidden){waves.stop();return}
    if(trace!==null){
      const t=Math.max(0,(now-trace)/11500);
      if(t>=1)stopTrace();
      else{
        const p=route.getPointAtLength((1-t)*length),[x,y]=project(p.x,p.y);
        fx.beginPath();fx.arc(x,y,6.2,0,Math.PI*2);
        fx.fillStyle='#1f201d';fx.strokeStyle='#fff';fx.lineWidth=2;fx.fill();fx.stroke();frame();
      }
    }
    if(!showDots||document.documentElement.classList.contains('motion-paused')){
      waves.stop();return;
    }
    if(waves.step(now,ping))frame();
  }
  dialog.addEventListener('close',frame);
  document.addEventListener('visibilitychange',frame);
  new MutationObserver(frame).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
  function inspect(p,centre=false,pop=false){
    dismiss();
    selected=p;
    const isWalk=mode==='walk',n=places.indexOf(p);
    if(isWalk)prevPhoto=p;else prevSite=p;
    menu.selectedIndex=n;
    $('.atlas-name').textContent=p.name;
    $('.as-index').textContent=number(n)+' / '+String(places.length).padStart(2,'0');
    $('.as-kind').innerHTML=isWalk?'Field observation':
      ({market:'Hawker pitch',rest:'Sitting-out space',bridge:'Footbridge'})[p.kind];
    const note=$('.as-note'), data=$('.as-data'), link=$('.wf-use-link');
    link.hidden=!isWalk&&kind!=='first';
    if(kind==='first')link.textContent='View rest area module';
    if(isWalk){
      data.textContent=p.note;
      note.textContent=p.placement+(p.index===2?' If headroom is limited, move beside the span.':'');
      link.textContent='View '+units[p.unit].name.toLowerCase()+' module';
    }else{
      const level=['<10 m','10–24 m','≥25 m'][p.level]||'Unknown';
      data.textContent='Relief '+level+'    /    '+(p.offset===0?'Near the walk':'~'+p.offset+' m from walk');
      const advice=p.level===0?'Survey a level patch. ':p.level===1?'Check for a change of level. ':p.level===2?'Look for an existing terrace. ':'';
      note.textContent=advice+(p.kind==='bridge'?
        'The mast rises 7.75 m from the ground. If there is no room above it for assembly, look beside the span.':p.note);
    }
    for(const x of places)x.element.setAttribute('aria-pressed',x===p);
    const [x,y]=project(p.x,p.y);
    if(centre && (zoom>1 || x<25||x>w-30||y<65||y>h-70)){cx=p.x;cy=p.y}
    render();
    if(pop&&!isWalk)openPhoto(p);
  }
  function switchTo(m,k){
    waves.stop();
    dismiss();mode=m;kind=k;root.dataset.view=m;stopTrace();ping=null;
    const walk=m==='walk';
    $('.atlas-filters').hidden=walk;
    traceBtn.hidden=!walk||reduced.matches;
    all('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===m));
    all('[data-kind]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.kind===k));
    $('.atlas-deck').textContent=walk ?
      'The walk links Central’s piers to Shun Tak Centre. Three street observations suggest ways to use the pavilion.' :
      'Where might people gather? The dots model the draw of 42 places along outdoor walkways. Click an orange cluster to see a place.';
    places=walk?photos:sites.filter(p=>k==='all'||p.kind===k||(k==='first'&&p.first));
    if(!walk&&k==='first')$('.atlas-deck').textContent='Start with these three sitting-out areas. Each is within 100 m of the walk, with less than 10 m of local relief.';
    menu.replaceChildren();pool.replaceChildren();
    for(const [i,p] of places.entries()){
      menu.add(new Option(p.name,i));
      const b=document.createElement('button');p.element=b;
      b.className='atlas-pin'+(walk?' photo':'');b.tabIndex=-1;
      b.setAttribute('aria-label',p.name);b.title=p.name;
      if(walk){
        const img=new Image();img.alt=p.photo;img.src=p.src;b.append(img);
        const tag=document.createElement('b');tag.textContent=number(i);b.append(tag);
      }else b.setAttribute('aria-controls','site-photo');
      b.onclick=e=>{
        if(mode==='walk'||!e.detail){inspect(p,false,true);return}
        // Enlarged invisible touch targets may overlap. Pick the closest
        // geographical centre so dense groups never hide another place.
        const [x,y]=loc(e);
        let nearest=p,best=Infinity;
        for(const item of places){
          if(item.element.hidden)continue;
          const [xx,yy]=project(item.x,item.y);
          const d=(x-xx)**2+(y-yy)**2;
          if(d<best){best=d;nearest=item}
        }
        inspect(nearest,false,true);
      };
      pool.append(b);
    }
    const last=walk?prevPhoto:prevSite;
    overview(false); // inspect redraws the new view and the selected place together
    inspect(places.includes(last)?last:places.reduce((a,b)=>a.offset<b.offset?a:b));
  }
  menu.onchange=()=>inspect(places[menu.selectedIndex],true,true);
  all('[data-shift]').forEach(b=>b.onclick=()=>{
    const i=(menu.selectedIndex+Number(b.dataset.shift)+places.length)%places.length;
    inspect(places[i],true,true);
  });
  all('[data-mode]').forEach(b=>b.onclick=()=>switchTo(b.dataset.mode,kind));
  all('[data-kind]').forEach(b=>b.onclick=()=>{
    switchTo('sites',b.dataset.kind);
    if(showDots&&!reduced.matches&&!document.documentElement.classList.contains('motion-paused')){
      // A click just after jumping to this chapter can precede the
      // first IntersectionObserver notification.
      const bounds=stage.getBoundingClientRect();
      visible=bounds.top<innerHeight&&bounds.bottom>0;
      waves.blink();frame();
    }
  });
  $('.wf-use-link').onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
    const tab=document.getElementById('wf-unit-tab-'+(selected.unit??0));
    tab.click();requestAnimationFrame(()=>tab.focus({preventScroll:true}));
  };
  $('.as-relief').onclick=e=>{
    showDots=!showDots;e.currentTarget.setAttribute('aria-pressed',showDots);render();
  };
  $('.atlas-method').onclick=()=>{stopTrace();dialog.showModal()};
  $('.as-dismiss').onclick=()=>dialog.close();
  traceBtn.onclick=()=>{
    if(trace!==null){stopTrace();frame();return}
    overview();trace=performance.now();traceBtn.textContent='Stop trace';frame();
  };
  reduced.addEventListener('change',()=>{traceBtn.hidden=mode!=='walk'||reduced.matches;stopTrace();frame()});
  function magnify(z,x=w/2,y=h*.49){
    stopTrace();
    if(z<=1){overview();return}
    z=Math.min(5.5,z);
    const n=(1/zoom-1/z)/fit();
    cx=clamp(cx+n*(x-w/2),xmin,xmax);cy=clamp(cy+n*(y-h*.49),ymin,ymax);
    zoom=z;render();
  }
  all('[data-zoom]').forEach(b=>b.onclick=()=>{
    const s=Number(b.dataset.zoom);
    if(s===1&&zoom===1){cx=selected.x;cy=selected.y}
    magnify(s?zoom*1.5**s:1);
  });
  let drag;
  const loc=e=>{const r=stage.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
  stage.ondblclick=e=>magnify(zoom*1.5,...loc(e));
  stage.onpointerdown=e=>{
    if(e.button!==0||e.target.closest('button')||!e.isPrimary)return;
    stopTrace();drag={id:e.pointerId,x:e.clientX,y:e.clientY,cx,cy};
    stage.setPointerCapture(e.pointerId);
  };
  stage.onpointermove=e=>{
    if(drag&&drag.id===e.pointerId){
      cx=clamp(drag.cx-(e.clientX-drag.x)/scale,xmin+100,xmax-100);
      cy=clamp(drag.cy-(e.clientY-drag.y)/scale,ymin+100,ymax-100);
      ping=null;render();
    }else if(showDots&&!reduced.matches){
      const [x,y]=loc(e);
      ping={x,y,t:performance.now()};frame();
    }
  };
  stage.onlostpointercapture=()=>{drag=null};
  stage.onpointerleave=()=>{ping=null;frame()};
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(!visible)stopTrace();frame()}).observe(stage);
  switchTo(mode,kind);
  if(location.hash==='#site'&&new URLSearchParams(location.search).get('atlas')==='detail'){
    zoom=5.5;cx=selected.x;cy=selected.y;
  }
  resize();
  new ResizeObserver(resize).observe(stage);
  document.fonts.load('400 11px AtlasLabels').then(render,render);
};
