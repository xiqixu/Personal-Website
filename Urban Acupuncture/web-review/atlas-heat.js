// Cache the dots by tile so a ripple only repaints its local neighbourhood.
window.createAtlasHeat = function(canvas){
  const c=canvas.getContext('2d'), shades=32, levels=12;
  const ramp=[[239,191,21],[247,178,24],[246,151,24],[237,119,16],[223,112,18]];
  const stride=3*levels+1; // trough, resting colour, crest, then filter highlight
  const mix=(a,b,t)=>a.map((v,j)=>Math.round(v+(b[j]-v)*t));
  let tiles, candidates, palette, dpr, block, x0,y0,columns,flash=null;
  let dirty=new Set(),auto=null,last=0,aim=null;
  function prepare(p,x,y,ratio,w,h,walk){
    dpr=ratio;
    const flashRadius=Math.min(38,Math.max(18,p*5.5));
    block=Math.max(1,Math.round(42/p))*p;
    x0=x-p*.5;y0=y-p*.5;
    columns=Math.ceil((w-x0)/block)+2;
    dirty.clear();tiles=new Map();candidates=[];aim=null;auto=null;
    c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height);
    c.setTransform(dpr,0,0,dpr,0,0);
    palette=[];
    for(let i=0;i<shades;i++){
      const t=i/(shades-1),v=t*4,idx=Math.min(3,Math.floor(v));
      const hue=mix(ramp[idx],ramp[idx+1],v-idx);
      const alpha=(walk ? .54 : 1)*Math.min(1,.70+.32*t);
      for(let n=-levels;n<=levels;n++){
        const k=n/levels;
        const rgb=k<=0?hue:mix(hue,[136,62,4],k*.89);
        // Keep the hottest few samples readable through the trough, so
        // a place doesn't vanish just as someone is about to click it.
        const fade=t>.93 ? .43 : 1;
        const opacity=k<=0?alpha*(1+k*fade):alpha+(1-alpha)*k;
        palette.push('rgba('+rgb.join(',')+','+opacity.toFixed(3)+')');
      }
      for(let n=1;n<=levels;n++){
        const k=n/levels;
        const rgb=mix(hue,[255,232,57],k);
        palette.push('rgba('+rgb.join(',')+','+(alpha+(1-alpha)*k).toFixed(3)+')');
      }
    }
    return (x,y,t,distance,dx,dy)=>{
      // Expand the range occupied by ordinary streets. At close scales
      // reserve the largest circles for the strongest stretches.
      const range=.34+.13*Math.min(1,Math.max(0,(p-4)/6));
      const z=Math.min(1,Math.max(0,(t-.09)/range));
      const size=z*z*(3-2*z);
      const maxRadius=p*.5-Math.max(.24,p*.035);
      const minRadius=Math.max(.36,p*.093);
      const radius=minRadius+(maxRadius-minRadius)*size;
      // Pull smaller samples toward local walkway ridges. The circle stays
      // within its original grid cell and cannot collide with its neighbours.
      const room=Math.min(p*.31,maxRadius-radius);
      x+=room*dx/(.10+Math.abs(dx));
      y+=room*dy/(.10+Math.abs(dy));
      const col=Math.floor((x-x0)/block),row=Math.floor((y-y0)/block);
      const key=row*columns+col;
      let tile=tiles.get(key);
      if(!tile){tile={x:x0+col*block,y:y0+row*block,points:[]};tiles.set(key,tile)}
      // At low display resolutions a rounded tile boundary can bisect
      // the edge of a large dot. Keep its ink inside the cleared pixels.
      const inset=(v,edge)=>Math.min(v-Math.round(edge*dpr)/dpr,Math.round((edge+block)*dpr)/dpr-v);
      const dot={x,y,tone:Math.floor(t*(shades-1))*stride+levels,
        radius:Math.max(0,Math.min(radius,inset(x,tile.x),inset(y,tile.y))),u:distance/flashRadius};
      if(dot.u<1)tile.hot=true;
      tile.points.push(dot);
      // Avoid starting a wave in the invisible fringe of the faded map.
      if(x>=0&&y>h*.07&&x<w*.95&&y<h*.92)candidates.push(dot);
    };
  }
  function paint(list,mod){
    const buckets=new Map();
    for(const tile of list){
      // Clear on device-pixel boundaries even at fractional display scaling.
      const a=Math.round(tile.x*dpr),b=Math.round(tile.y*dpr);
      c.clearRect(a/dpr,b/dpr,(Math.round((tile.x+block)*dpr)-a)/dpr,(Math.round((tile.y+block)*dpr)-b)/dpr);
      for(const dot of tile.points){
        const k=dot.tone+(mod?Math.round(mod(dot)*levels):0);
        if(!buckets.has(k))buckets.set(k,[]);
        buckets.get(k).push(dot);
      }
    }
    for(const [k,points] of buckets){
      c.fillStyle=palette[k];c.beginPath();
      for(const {x,y,radius} of points){
        c.moveTo(x+radius,y);c.arc(x,y,radius,0,Math.PI*2);
      }
      c.fill();
    }
  }
  function stop(){
    if(dirty.size)paint(dirty);
    dirty.clear();auto=null;aim=null;last=0;flash=null;
  }
  function blink(){
    stop();
    flash=performance.now();
  }
  function step(now,pointer){
    if(!candidates?.length)return false;
    if(last&&now-last<27)return true;
    const dt=now-last;last=now;
    // There is just one automatic emitter. It is always an actual grid
    // sample. Keep the three-second clock independent of pointer events.
    const elapsed=flash===null?Infinity:now-flash;
    if(elapsed>=3000&&(!auto||now-auto.time>=3000)){
      flash=null;
      let index=Math.floor(Math.random()*candidates.length);
      if(auto?.index===index)index=(index+1)%candidates.length;
      auto={...candidates[index],index,time:auto?now-(now-auto.time)%3000:now};
    }
    const age=auto?now-auto.time:Infinity;
    const gain=pointer?Math.min(1,Math.max(0,(3100-now+pointer.t)/830)):0;
    if(gain){
      if(!aim)aim={...pointer,time:now};
      const inertia=1-Math.exp(-dt/54);
      aim.x+=(pointer.x-aim.x)*inertia;aim.y+=(pointer.y-aim.y)*inertia;
    }else aim=null;
    const next=new Set();
    function touch(p,r){
      for(let y=Math.floor((p.y-y0-r)/block);y<=Math.floor((p.y-y0+r)/block);y++){
        for(let x=Math.floor((p.x-x0-r)/block);x<=Math.floor((p.x-x0+r)/block);x++){
          const tile=tiles.get(y*columns+x);
          if(tile)next.add(tile);
        }
      }
    }
    const reach=53,mouse=108*.7;
    const flashing=elapsed<1110;
    if(flashing)for(const tile of tiles.values())if(tile.hot)next.add(tile);
    if(age<2600)touch(auto,reach);
    if(aim)touch(aim,mouse);
    function mod(dot){
      // A single outward crest from the nearest matching site. Overlapping
      // catchments share one pulse instead of blinking twice.
      if(flashing&&dot.u<1){
        const phase=(elapsed-310*dot.u)/800;
        if(phase<=0||phase>=1)return 0;
        const strength=Math.sin(Math.PI*phase)**2*Math.min(1,2.4*(1-dot.u));
        return Math.round(strength*levels)?1+strength:0;
      }
      // Mouse crest and trough alternate between burnt amber and nearly
      // transparent. Nothing is painted between dots or over map labels.
      if(aim){
        const d=Math.hypot(dot.x-aim.x,dot.y-aim.y);
        if(d<mouse){
          const t=Math.cos(2*Math.PI*(d/(66*.7)-(now-aim.time)/2900));
          return gain*Math.min(1,(mouse-d)/(35*.7))*Math.tanh(2.7*t);
        }
      }
      if(!auto)return 0;
      const d=Math.hypot(dot.x-auto.x,dot.y-auto.y);
      if(d>=reach||age>2600)return 0;
      // A single crest followed by a trough, with a quiet tail before
      // the next origin. Both propagate radially; no point relocates.
      const phase=d-(age*.039-12);
      if(phase>15||phase< -35)return 0;
      const wave=phase>=-10?Math.sin(Math.PI*(phase+10)/25):-Math.sin(Math.PI*(phase+35)/25);
      return .94*wave*Math.min(1,(reach-d)/18);
    }
    const affected=new Set([...dirty,...next]);
    if(affected.size)paint(affected,mod);
    dirty=next;
    return true;
  }
  return {prepare,draw:()=>paint(tiles.values()),step,stop,blink};
};
