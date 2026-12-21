// North-west light on the same height field used for the site notes.
// The shadow offset on the buildings is a graphic convention, not height data.
window.createAtlasRelief = function(grid, geo, edges, paths) {
  const [x0,y0,x1,y1]=geo.bounds, [ox,oy]=geo.origin, [dx,dy]=geo.step;
  const {width:cols,height:rows}=grid;
  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  let terrain;

  function hillshade(){
    const canvas=document.createElement('canvas');
    canvas.width=cols; canvas.height=rows;
    const ctx=canvas.getContext('2d'), image=ctx.createImageData(cols,rows);
    // Suppress isolated high points and grid noise before taking derivatives.
    const z=Float32Array.from(grid.data,v=>v??0), temp=new Float32Array(z.length);
    function smooth(src,dst,step,len){
      for(let i=0;i<src.length;i++){
        const pos=Math.floor(i/step)%len;
        const at=n=>src[i+clamp(n,-pos,len-1-pos)*step];
        dst[i]=(at(-2)+4*at(-1)+6*src[i]+4*at(1)+at(2))/16;
      }
    }
    for(let i=0;i<2;i++){smooth(z,temp,1,cols);smooth(temp,z,cols,rows)}
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
      const i=y*cols+x, o=i*4;
      const gx=(z[x===cols-1?i:i+1]-z[x?i-1:i])/(2*dx*geo.metresPerUnit);
      const gy=(z[y===rows-1?i:i+cols]-z[y?i-cols:i])/(2*dy*geo.metresPerUnit);
      const rise=clamp((z[i]-14)/145,0,1);
      const slope=gx*gx+gy*gy;
      const light=clamp((gx*.84+gy*.54-slope*.43)/Math.sqrt(1+slope),-.74,.48);
      const shade=light*(24+60*rise);
      image.data[o]=242-40*rise+shade;
      image.data[o+1]=241-33*rise+shade*.93;
      image.data[o+2]=234-39*rise+shade*.82;
      image.data[o+3]=255;
    }
    ctx.putImageData(image,0,0);
    return canvas;
  }

  // Omit the straight edges introduced when clipping the OSM polygons to
  // the study area. The engraved water lines should follow only real shores.
  const shore=new Path2D();
  for(const sub of geo.water.split('M').slice(1)){
    const pts=sub.replace(/Z$/,'').trim().split(/\s+/).map(p=>p.split(',').map(Number));
    if(pts.length<3)continue;
    shore.moveTo(...pts[0]);
    for(let j=1;j<=pts.length;j++){
      const a=pts[j-1], b=pts[j%pts.length];
      const cut=geo.bounds.some((v,k)=>Math.abs(a[k%2]-v)<1&&Math.abs(b[k%2]-v)<1);
      if(cut)shore.moveTo(...b);
      else shore.lineTo(...b);
    }
  }

  return function paint(c,scale){
    const pen=(px)=>px/scale;
    const stroke=(path,color,width)=>{c.strokeStyle=color;c.lineWidth=width;c.stroke(path)};
    const fill=(path,color)=>{c.fillStyle=color;c.fill(path,'evenodd')};
    c.save();
    c.lineJoin=c.lineCap='round';
    c.beginPath(); c.rect(x0,y0,x1-x0,y1-y0); c.clip();
    c.imageSmoothingEnabled=true;
    terrain??=hillshade();
    c.drawImage(terrain,ox-dx/2,oy-dy/2,cols*dx,rows*dy);
    fill(edges.green,'rgba(142,161,130,.17)');
    stroke(edges.contour,'rgba(86,102,83,.38)',pen(.55));
    stroke(edges.index,'rgba(71,85,71,.48)',pen(.86));

    const water='#cbd9da';
    fill(edges.water,water);
    c.save();c.clip(edges.water,'evenodd');
    for(const [radius,color] of [[49,'#b4c7c9'],[31,'#aebfc2'],[18,'#a6babd'],[8,'#9bb2b6']]){
      stroke(shore,color,2*radius);
      stroke(shore,water,Math.max(1,2*(radius-pen(.68))));
    }
    c.restore();
    stroke(shore,'#839b9e',pen(.87));

    // Outline both sides of the roads in the detail view. The warm negative
    // space between blocks leaves the walking route easy to distinguish.
    const street=Math.max(5.4,pen(.75));
    stroke(edges.roads,'#c5c5bb',street+pen(1));
    stroke(edges.roads,'#fffcf3',street);
    c.save();
    const offset=Math.min(4.9,pen(4.6));
    c.translate(offset,offset*.8);
    fill(edges.blocks,'rgba(82,87,82,.29)');
    c.restore();
    fill(edges.blocks,'#dddcd4');
    stroke(edges.blocks,'#868880',pen(clamp(.35+scale*.38,.45,.84)));
    stroke(paths,'rgba(99,102,92,.41)',pen(clamp(.36+scale*.10,.38,.68)));

    // Dissolve the surveyed extents if exposed by panning or wide layouts.
    c.globalCompositeOperation='destination-in';
    for(const end of [[x1,y0],[x0,y1]]){
      const fade=c.createLinearGradient(x0,y0,...end);
      for(const [at,col] of [[0,'transparent'],[.042,'#000'],[.958,'#000'],[1,'transparent']])
        fade.addColorStop(at,col);
      c.fillStyle=fade;c.fillRect(x0,y0,x1-x0,y1-y0);
    }
    c.restore();
  };
};
