/* Each frame pairs a camera position with the folding roof and its joint projections. */
(() => {
  "use strict";
  const root=document.getElementById("pavilion-orbit");
  if(!root)return;
  const directory=new URL("assets/pavilion-orbit/",document.baseURI);
  // Version the camera sequence with the script so new renders cannot
  // accidentally be mixed with cached frames from the previous study.
  const revision=document.currentScript?.src?new URL(document.currentScript.src).search:"";
  const orbitURL=name=>window.pavilionImages?.[name]??new URL(name+revision,directory).href;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const locations=[
    {key:"corner",name:"Corner joint",text:"At the outer corner, the perimeter chords meet the end of a radial arm. The corner connection holds the square canopy open."},
    {key:"hinge",name:"Midspan hinge",text:"The upper and lower timber chords each turn on a pin at midspan. These paired joints let the edge rise as its two corners draw together."},
    {key:"mast",name:"Mast cap",text:"Below the cap, four steel posts carry the roof down to their own anchored footings beneath the deck."}
  ];
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const pad=i=>String(i+1).padStart(2,"0");
  const story=["Roof plan","Around the frame","At eye level"];
  root.innerHTML=`<div class="po-shell"><div class="po-track"><div class="po-sticky"><div class="po-ribbon" aria-hidden="true"></div><div class="po-work">
    <header class="po-intro"><h2>Inside the<br> pavilion.</h2></header>
    <div class="po-view" role="group" tabindex="0" aria-label="Scroll or use the arrow keys to unfold the pavilion and orbit it. Home shows the folded roof from above. End shows the open canopy at eye level."><div class="po-scene"><span class="po-loading">Loading pavilion view…</span></div><div class="po-markers">${locations.map((n,i)=>`<button class="po-pin" type="button" data-part="${n.key}" aria-label="Inspect ${n.name.toLowerCase()}" hidden>${pad(i)}</button>`).join("")}</div></div>
    </div>
    <div class="po-footer">
      <div class="po-story"><h3 aria-live="polite">${story[0]}</h3></div>
      <a class="po-skip" href="#shade" aria-label="Skip orbit" title="Skip orbit"><svg width="18" height="22" viewBox="0 0 18 22" aria-hidden="true"><path d="M9 2V20M2 13L9 20L16 13" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></a>
    </div></div></div></div>
    <dialog class="po-dialog" aria-labelledby="po-dialog-title"><div class="po-dialog-body"><div class="po-dialog-head"><div class="po-dialog-title"><small class="po-detail-num"></small><h2 id="po-dialog-title"></h2></div><button type="button" class="po-close" aria-label="Return to the camera path">×</button></div>
    <div class="po-detail-nav" aria-label="Choose a structural detail">${locations.map(n=>`<button type="button" class="po-detail-part" data-detail="${n.key}" aria-pressed="false">${n.name}</button>`).join("")}</div>
    <div class="po-detail-view" aria-label="Magnified structural detail"></div><div class="po-dialog-foot"><p></p><div class="po-detail-zoom"><button type="button" class="po-dialog-btn" data-zoom="-1" aria-label="Zoom out of detail">−</button><output></output><button type="button" class="po-dialog-btn" data-zoom="1" aria-label="Zoom into detail">+</button></div></div></div></dialog>`;
  const $=s=>root.querySelector(s), all=s=>[...root.querySelectorAll(s)];
  const track=$(".po-track"),stage=$(".po-sticky"),view=$(".po-view"),scene=$(".po-scene"),dialog=$(".po-dialog");
  const detailView=$(".po-detail-view"), markers=all(".po-pin");
  // Repeat one full structural bay. Rounding the painted period and the
  // animation distance together prevents a fractional jump at the join.
  const ribbon=$(".po-ribbon");
  let bay;
  function fitRibbon(){
    if(!bay?.naturalWidth)return;
    const period=Math.round(ribbon.clientWidth*bay.naturalHeight/bay.naturalWidth);
    ribbon.style.setProperty("--bay",period+"px");
  }
  new ResizeObserver(fitRibbon).observe(ribbon);
  new IntersectionObserver(([entry])=>{
    ribbon.classList.toggle("running",entry.isIntersecting);
    if(!entry.isIntersecting||bay)return;
    bay=new Image();
    bay.onload=()=>{
      fitRibbon();
      ribbon.style.setProperty("--section",'url("'+bay.src+'")');
      ribbon.classList.add("ready");
    };
    bay.src="assets/structure-ribbon.webp";
  },{rootMargin:"180px 0px"}).observe(stage);
  let manifest=null,index=0,displayed=null,detail=null,zoom=1,frameTicket=0,loading=false;
  let beforeDetail=0,lastOpener=null,direction=1,navHeight=68,stickyHeight=0,travel=0,active=false;
  const cache=new Map(), inflight=new Set(), failed=new Set();
  let destination=0;
  const detailImages=new Map();
  function getPoint(frame,name){
    const p=frame?.points?.[name];
    if(frame?.visible?.[name]===false)return null;
    return Array.isArray(p)&&p.length>=2&&p.slice(0,2).every(x=>Number.isFinite(x)&&x>=0&&x<=1)?p:null;
  }
  function nodeAt(name,i){
    if(!manifest)return null;
    for(let d=0;d<manifest.frames.length;d++){
      const candidates=d?[i+d,i-d]:[i];
      for(const candidate of candidates){
        if(getPoint(manifest.frames[candidate],name))return candidate;
      }
    }
    return null;
  }
  function caption(i){
    if(!manifest)return "Top view";
    const t=i/(manifest.frames.length-1);
    if(t===0)return "Top view";
    if(t===1)return "Eye level";
    return "Around "+Math.round(t*180)+"°";
  }
  function fitBox(container){
    const w=container.clientWidth,h=container.clientHeight;
    let magnification=Number(getComputedStyle(container).getPropertyValue("--po-view-scale"))||1;
    const bounds=displayed&&manifest.frames[displayed.i].bounds;
    if(bounds?.length===4){
      const nativeScale=Math.min(w/manifest.width,h/manifest.height);
      const subjectWidth=nativeScale*manifest.width*(bounds[2]-bounds[0]);
      if(subjectWidth>1){
        // Size the visible silhouette, excluding the transparent frame margins.
        const portrait=window.innerWidth<=780&&window.innerHeight>480;
        const targetWidth=w*(portrait ? .95 : .83);
        const target=1+.89*(targetWidth/subjectWidth-1);
        const extent=2*Math.max(.5-bounds[1],bounds[3]-.5);
        const breadth=2*Math.max(.5-bounds[0],bounds[2]-.5);
        const heightLimit=(h-24)/(nativeScale*manifest.height*extent);
        const widthLimit=(w-24)/(nativeScale*manifest.width*breadth);
        magnification=Math.min(target,heightLimit,widthLimit);
      }
    }
    container.style.setProperty("--po-render-scale",magnification);
    const s=Math.min(w/manifest.width,h/manifest.height)*magnification;
    return {w:manifest.width*s,h:manifest.height*s,x:(w-manifest.width*s)/2,y:(h-manifest.height*s)/2};
  }
  function markerLayout(){
    if(!displayed||!manifest)return;
    const frame=manifest.frames[displayed.i],box=fitBox(view);
    // The detail dialog offers all three joints when two projected markers overlap.
    const placed = [];
    const clearance = parseFloat(getComputedStyle(markers[0]).width) + 9;
    markers.forEach(pin=>{
      const p = getPoint(frame, pin.dataset.part);
      if (!p) { pin.hidden = true; return; }
      const x = box.x + box.w * p[0], y = box.y + box.h * p[1];
      pin.hidden = placed.some(point => Math.abs(point.x - x) < clearance && Math.abs(point.y - y) < clearance);
      if (pin.hidden) return;
      placed.push({x, y});
      pin.style.left = x + "px";
      pin.style.top = y + "px";
    });
  }
  function updateStory(frame){
    const t=frame/(manifest.frames.length-1),part=t<.25?0:t<.77?1:2;
    if($(".po-story").dataset.chapter!==String(part)){
      $(".po-story").dataset.chapter=part;$(".po-story h3").textContent=story[part];
    }
  }
  function placeImage(){
    if(!manifest)return;
    // A prefetched image can finish decoding before the requested pose.
    // Never flash a later pose on entry or overshoot the current scroll.
    let selected=cache.get(index);
    if(!selected&&failed.has(index)){
      selected=[...cache.values()].sort((a,b)=>Math.abs(a.i-index)-Math.abs(b.i-index))[0];
    }else if(!selected&&displayed){
      const step=Math.sign(index-displayed.i);
      for(let i=index;i!==displayed.i;i-=step){
        if(cache.has(i)){selected=cache.get(i);break;}
      }
    }
    if(selected&&selected!==displayed){
      selected.used=performance.now();displayed=selected;
      const state=manifest.frames[selected.i].canopy;
      selected.image.alt="Pavilion, canopy "+state+", "+caption(selected.i).toLowerCase();
      scene.replaceChildren(selected.image);view.dataset.frame=selected.i;
      updateStory(selected.i);
      markerLayout();
    }
    if(detail)drawDetail();
  }
  function trimCache(){
    const keep=new Set([index,destination,displayed?.i,detail?.frame]);
    const capacity=matchMedia("(max-width:780px)").matches?9:14;
    while(cache.size>capacity){
      const oldest=[...cache.entries()].filter(([id])=>!keep.has(id)).sort((a,b)=>a[1].used-b[1].used)[0];
      if(!oldest)break;cache.delete(oldest[0]);
    }
  }
  function pending(){
    if(!manifest)return [];
    // Queue the intended pose before in-between poses on a fast wheel flick.
    const order=new Set([destination,index,detail?.frame]);
    if(!reduced.matches){
      for(const step of [1,-1,2,3,-2,4])order.add(index+direction*step);
    }
    return [...order].filter(i=>i>=0&&i<manifest.frames.length&&!cache.has(i)&&!inflight.has(i)&&!failed.has(i));
  }
  function prefetch(){
    const free=4-inflight.size;
    for(const i of pending().slice(0,Math.max(0,free))){
      inflight.add(i);
      const img=new Image();img.decoding="async";
      img.fetchPriority=i===destination||i===index?"high":"auto";
      const done=ok=>{
        inflight.delete(i);
        if(ok){cache.set(i,{image:img,i,used:performance.now()});trimCache();}
        else{failed.add(i);if(!displayed&&!pending().length&&!inflight.size)scene.textContent="The pavilion images could not be loaded.";}
        placeImage();prefetch();
      };
      img.onload=()=>{if(img.decode)img.decode().then(()=>done(true),()=>done(img.naturalWidth>0));else done(true);};
      img.onerror=()=>done(false);
      img.src=orbitURL(manifest.frames[i].material);
    }
  }
  function refresh(){
    placeImage();prefetch();
  }
  function setIndex(value,goal=value){
    destination=clamp(Math.round(goal),0,manifest.frames.length-1);
    const next=clamp(Math.round(value),0,manifest.frames.length-1);
    if(next!==index){direction=Math.sign(next-index);index=next;}
    refresh();
  }
  let lead=0;
  function measure(){
    const nav=document.querySelector(".topbar");
    navHeight=Math.round(nav?.getBoundingClientRect().height||0)+1;
    root.style.setProperty("--po-nav",(navHeight-1)+"px");
    const viewport=window.innerHeight;
    const mobile=matchMedia("(max-width:780px)").matches;
    stickyHeight=Math.min(mobile?890:1080,Math.max(230,viewport-navHeight-(mobile?12:22)));
    // Frame size controls composition. The full reading window controls how
    // far the wheel moves between poses, even when the LCD is much smaller.
    const width=window.studioViewport?.width ?? innerWidth;
    const height=window.studioViewport?.height ?? viewport;
    travel=Math.round(Math.max(width<=780?850:1100,height*1.75));
    if(window.studioViewport){
      // Account for the standalone hash anchor, chapter margin, padding and
      // sticky masthead removed from the monitor. Match its exit distance too.
      const rem=parseFloat(getComputedStyle(document.documentElement).fontSize);
      const margin=Math.round((width<=680?5.3:6.4)*rem);
      const padding=width<=780?15:clamp(width*.03,20,52);
      const bar=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--reader-bar'));
      lead=margin+padding-bar;
      track.style.setProperty('--po-lead',lead+'px');
      root.style.setProperty('--po-end',padding+'px');
    }
    track.style.setProperty("--po-stage",stickyHeight+"px");track.style.setProperty("--po-travel",travel+"px");
    markerLayout();if(detail)drawDetail();scrollFrame();
  }
  // A mouse-wheel notch can cover several poses. Step through the intervening
  // frames, taking the destination from the live scroll on every paint so
  // reversing the wheel never queues the rest of an opening animation.
  let lastStep=0,settleAt=0;
  function scrollFrame(){
    if(frameTicket)return;
    frameTicket=requestAnimationFrame(now=>{
      frameTicket=0;
      if(!manifest||reduced.matches||dialog.open)return;
      const rect=track.getBoundingClientRect();
      const t=clamp((navHeight-rect.top-lead)/travel,0,1);
      const target=Math.round(t*(manifest.frames.length-1));
      if(target!==destination){
        destination=target;
        settleAt=now+175;
        prefetch();
      }
      if(target===index)return;
      const delta=target-index;
      if(!displayed||rect.bottom<navHeight||rect.top>innerHeight||Math.abs(delta)>14||now>=settleAt){
        setIndex(target);
        return;
      }
      if(now-lastStep>=22){
        lastStep=now;
        setIndex(index+Math.sign(delta)*Math.max(1,Math.round(Math.abs(delta)/4)),target);
      }
      if(index!==target)scrollFrame();
    });
  }
  function go(i){
    if(!manifest||dialog.open)return;
    const next=clamp(i,0,manifest.frames.length-1);
    if(!reduced.matches){
      const position=window.scrollY+track.getBoundingClientRect().top-navHeight+lead+travel*next/(manifest.frames.length-1);
      window.scrollTo({top:position,behavior:"instant"});
    }
    setIndex(next);
  }
  function requestDetail(name){
    if(detailImages.has(name))return detailImages.get(name);
    const record={image:new Image(),ready:false};detailImages.set(name,record);
    const img=record.image;img.decoding="async";
    img.onload=async()=>{try{await img.decode();}catch{}record.ready=img.naturalWidth>0;drawDetail();};
    img.onerror=()=>{record.ready=false;};
    img.src=orbitURL("detail-mat-"+name+".webp");
    return record;
  }
  function placeDetailImage(element,source,point,factor,high){
    const cw=detailView.clientWidth,ch=detailView.clientHeight;
    const fit=Math.min(cw/source.naturalWidth,ch/source.naturalHeight);
    const w=source.naturalWidth*fit*factor,h=source.naturalHeight*fit*factor;
    const cx=cw/2+(high?(point[0]-.5)*source.naturalWidth*fit:0);
    const cy=ch/2+(high?(point[1]-.5)*source.naturalHeight*fit:0);
    element.style.width=w+"px";element.style.height=h+"px";element.style.left=(cx-point[0]*w)+"px";element.style.top=(cy-point[1]*h)+"px";
    element.style.transformOrigin=(point[0]*100)+"% "+(point[1]*100)+"%";
    detailView.style.setProperty("--po-cross-x",cx+"px");detailView.style.setProperty("--po-cross-y",cy+"px");
  }
  function drawDetail(){
    if(!detail||!manifest)return;
    const cell=cache.get(detail.frame),point=getPoint(manifest.frames[detail.frame],detail.name);
    const age=performance.now()-detail.started;
    const entry=detailImages.get(detail.name);
    const high=entry?.ready&&(reduced.matches||age>=230);
    const src=high?entry.image:cell?.image;
    if(!src||!point)return;
    let img=detailView.querySelector(".po-current");
    if(!img||img.src!==src.src){
      const previous=img;
      img=src.cloneNode();img.alt="Close view of the "+locations.find(n=>n.key===detail.name).name.toLowerCase();
      img.className="po-current";img.dataset.camera=high?"detail":"orbit";
      if(previous){previous.classList.remove("po-current");previous.setAttribute("aria-hidden","true");}else detailView.replaceChildren();
      detailView.append(img);
      if(!reduced.matches&&img.animate){
        const movement=high?[{opacity:0},{opacity:1}]:[{opacity:.6,transform:"scale(.66)"},{opacity:1,transform:"scale(1)"}];
        const effect=img.animate(movement,{duration:high?230:260,easing:"ease-out"});
        effect.finished.then(()=>previous?.remove(),()=>previous?.remove());
      }else previous?.remove();
    }
    const target=manifest.detail_points?.[detail.name]||[.5,.5];
    placeDetailImage(img,src,high?target:point,high?zoom:zoom*3.1,high);
    $(".po-detail-zoom output").textContent=zoom.toFixed(1)+"×";
    all("[data-zoom]").forEach(b=>b.disabled=Number(b.dataset.zoom)<0?zoom<=1:zoom>=4);
  }
  function openDetail(name,opener){
    if(!manifest||!displayed)return;
    const frame=nodeAt(name,displayed.i);if(frame===null)return;
    const number=locations.findIndex(n=>n.key===name);if(number<0)return;
    const opening=!dialog.open;
    detail={name,frame,started:performance.now()};zoom=1;
    if(opening){beforeDetail=window.scrollY;lastOpener=opener;}
    $(".po-detail-num").textContent=pad(number);
    $("#po-dialog-title").textContent=locations[number].name;$(".po-dialog-foot p").textContent=locations[number].text;
    all(".po-detail-part").forEach(b=>b.setAttribute("aria-pressed",b.dataset.detail===name));
    detailView.textContent="Loading detail…";
    if(opening){dialog.showModal();document.documentElement.classList.add("po-inspecting");$(".po-close").focus({preventScroll:true});}
    requestDetail(name);drawDetail();prefetch();setTimeout(drawDetail,250);
  }
  function changeZoom(delta){
    zoom=clamp(zoom+delta,1,4);drawDetail();
  }
  dialog.addEventListener("close",()=>{
    document.documentElement.classList.remove("po-inspecting");detail=null;
    lastOpener?.focus({preventScroll:true});window.scrollTo({top:beforeDetail,behavior:"instant"});scrollFrame();
  });
  $(".po-close").addEventListener("click",()=>dialog.close());
  dialog.addEventListener("click",ev=>{if(ev.target===dialog){const r=dialog.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)dialog.close();}});
  all("[data-part]").forEach(button=>button.addEventListener("click",()=>openDetail(button.dataset.part,button)));
  all(".po-detail-part").forEach(button=>button.addEventListener("click",()=>openDetail(button.dataset.detail,button)));
  all("[data-zoom]").forEach(button=>button.addEventListener("click",()=>changeZoom(Number(button.dataset.zoom)*.5)));
  detailView.addEventListener("wheel",ev=>{if(!dialog.open||!ev.deltaY)return;ev.preventDefault();changeZoom(-clamp(ev.deltaY,-100,100)*.007);},{passive:false});
  view.addEventListener("keydown",ev=>{
    if(!manifest||ev.target!==view||ev.altKey||ev.ctrlKey||ev.metaKey||ev.shiftKey)return;
    const next={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:manifest.frames.length-1}[ev.key];
    if(!Number.isInteger(next))return;
    ev.preventDefault();
    go(next);
  });
  $(".po-skip").addEventListener("click",ev=>{
    ev.preventDefault();
    const after=document.getElementById("shade")||document.getElementById("site");
    after.tabIndex=-1;after.focus({preventScroll:true});
    const position=window.scrollY+after.getBoundingClientRect().top-navHeight;
    window.scrollTo({top:position,behavior:"instant"});
  });
  function mountManifest(){
    const d=window.pavilionOrbit;
    if(!d||!Array.isArray(d.frames)||d.frames.length<2||!d.width||!d.height||!d.frames.every(f=>typeof f.material==="string"))return false;
    manifest=d;active=true;track.classList.add("po-active");
    if(reduced.matches)index=destination=d.frames.length-1;
    measure();refresh();return true;
  }
  function load(){
    if(loading||active)return;loading=true;
    if(mountManifest())return;
    const tag=document.createElement("script");
    function unavailable(){track.classList.remove("po-active");scene.textContent="The camera sequence is unavailable.";}
    tag.src=orbitURL("manifest.js");tag.onload=()=>{if(!mountManifest())unavailable();};
    tag.onerror=unavailable;document.head.appendChild(tag);
  }
  reduced.addEventListener("change",()=>{
    if(manifest){if(reduced.matches)setIndex(manifest.frames.length-1);measure();}
  });
  window.addEventListener("scroll",scrollFrame,{passive:true});
  window.addEventListener("resize",measure,{passive:true});
  window.addEventListener("studio-resize",measure);
  new ResizeObserver(()=>{markerLayout();if(detail)drawDetail();}).observe(view);
  const observer=new IntersectionObserver(entries=>{if(entries[0].isIntersecting){load();observer.disconnect();}},{rootMargin:"900px 0px"});
  track.classList.add("po-active");measure();
  if(document.documentElement.classList.contains('in-studio'))load();
  else observer.observe(root);
})();
