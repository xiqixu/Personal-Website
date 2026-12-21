// A stationary, gauze-lined carrier hangs under the roof picks. Only the
// underhung annular track and the wide lower lamp rail move around the axis.
export function createTruss(T, radius, railY) {
  const root = new T.Group(), turntable = new T.Group();
  root.name = 'Suspended drum and roof picks';
  turntable.name = 'Underhung rotating lighting rail';
  root.add(turntable);
  const tau = Math.PI*2, up = new T.Vector3(0,1,0);
  const point = (r,y,a) => new T.Vector3(r*Math.cos(a),y,r*Math.sin(a));
  const p = (x,y,z) => new T.Vector3(x,y,z);
  const surface = (color,metalness,roughness) => new T.MeshStandardMaterial({color,metalness,roughness});
  const rolled = surface(0x37393a,.65,.47);
  const steel = surface(0x55595a,.72,.40);
  const sleeve = surface(0x737574,.75,.35);
  const painted = surface(0x242628,.43,.51);
  const rubber = surface(0x202123,.08,.78);
  const emitter = new T.MeshBasicMaterial({color:new T.Color(1.38,1.39,1.37)});
  const tubes = new T.CylinderGeometry(1,1,1,8,1,true), boxes = new T.BoxGeometry(1,1,1);
  const collection = new Map();
  function instance(frame,geo,material,matrix) {
    const key=frame.uuid+geo.uuid+material.uuid;
    if(!collection.has(key))collection.set(key,{frame,geo,material,matrices:[]});
    collection.get(key).matrices.push(matrix);
  }
  function strut(frame,start,end,r,material=steel) {
    const d=end.clone().sub(start), length=d.length();
    const q=new T.Quaternion().setFromUnitVectors(up,d.multiplyScalar(1/length));
    instance(frame,tubes,material,new T.Matrix4().compose(start.clone().lerp(end,.5),q,p(r,length,r)));
  }
  function box(frame,material,position,w,h,d,yaw=0){
    const q=new T.Quaternion().setFromAxisAngle(up,yaw);
    instance(frame,boxes,material,new T.Matrix4().compose(position,q,p(w,h,d)));
  }
  function hoop(frame,r,y,t,material) {
    const mesh=new T.Mesh(new T.TorusGeometry(r,t,8,128),material);
    mesh.rotation.x=Math.PI/2; mesh.position.y=y; frame.add(mesh);
  }
  // Folded sheet rings have a visible underside and return edge in the
  // audience's low-angle view. The centre of the cylinder remains open.
  function fascia(frame,outer,inner,y,h,material) {
    const base=y-h/2, top=y+h/2;
    const profile=[[inner,top],[outer-.012,top],[outer,top-.012],
      [outer,base+.012],[outer-.012,base],[inner,base],[inner,top]];
    // Revolve an outward-facing, closed profile, with normals on each fold.
    const points=profile.reverse().map(([r,yy])=>new T.Vector2(r,yy));
    const mesh=new T.Mesh(new T.LatheGeometry(points,128),material); frame.add(mesh);
    hoop(frame,outer-.005,top-.016,.012,material);
    hoop(frame,outer-.005,base+.016,.012,material);
  }
  const drumR=2.16, crown=railY+2.48, waist=railY+.96;
  const boxTop=railY+.28, roof=railY+3.86;
  fascia(root,drumR+.052,drumR-.095,crown,.186,painted);
  fascia(root,drumR+.089,drumR-.133,waist,.204,rolled);
  for(const [y,tube] of [[waist+.19,.020],[waist+.51,.014],
    [waist+.87,.016],[waist+1.18,.014],[crown-.13,.018]]){
    hoop(root,drumR-.036,y,tube,rolled);
  }
  const battenCount=60;
  for(let i=0;i<battenCount;i++){
    const a=tau*i/battenCount, heavy=i%5===0, r=drumR+(heavy?.003:-.014);
    strut(root,point(r,waist+.06,a),point(r,crown-.06,a),heavy?.024:.0115,heavy?rolled:painted);
    if(heavy){
      for(const y of [waist+.22,waist+.51,waist+.87,waist+1.18,crown-.17]){
        strut(root,point(r,y-.017,a),point(r,y+.017,a),.031,steel);
      }
      // Vertical splice/cleat on each of the twelve rolled fascia sections.
      box(root,rolled,point(drumR+.050,crown,a),.026,.156,.014,Math.PI/2-a);
    }
  }
  // Haze on the far side of black theatrical gauze is visible through the
  // face. Folds gain density toward the tangent; avoid closing the drum.
  const gauzeMat = new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.BackSide,
    vertexShader:`varying vec3 n,eye;varying vec2 st;
      void main(){vec4 wp=modelMatrix*vec4(position,1.);
      n=normalize(mat3(modelMatrix)*normal);eye=cameraPosition-wp.xyz;st=uv;
      gl_Position=projectionMatrix*viewMatrix*wp;}`,
    fragmentShader:`varying vec3 n,eye;varying vec2 st;
      void main(){float tangent=1.-abs(dot(normalize(n),normalize(eye)));
      float pleat=.5+.5*cos(st.x*6.283185*72.);
      float alpha=.46+.19*tangent+.043*pleat;
      gl_FragColor=vec4(.009,.011,.012,alpha); 
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
  });
  const scrim=new T.Mesh(new T.CylinderGeometry(drumR-.07,drumR-.07,crown-waist-.16,128,1,true),gauzeMat);
  scrim.name='Drum scrim'; scrim.position.y=(crown+waist)/2; root.add(scrim);

  // Hooded belt practicals bolted through the stationary waist band. Each
  // pulse of white in the photograph is a discrete rectangular diffuser.
  for(let i=0;i<30;i++){
    const a=tau*(i+.5)/30, yaw=Math.PI/2-a;
    const broad=i%3!==1, width=broad?.148:.059;
    box(root,painted,point(drumR+.098,waist+.009,a),width+.034,.088,.055,yaw);
    box(root,emitter,point(drumR+.129,waist+.009,a),width,.061,.007,yaw);
    if(!broad) box(root,painted,point(drumR+.134,waist+.009,a),width,.009,.004,yaw);
  }
  // Two upstage and downstage roof spans. Shallow cross ties carry the picks
  // so the suspension terminates on geometry even when the view moves up.
  for(const z of [-1.68,1.68]){
    for(const lateral of [-.13,.13]){
      strut(root,p(-12,roof,z+lateral),p(12,roof,z+lateral),.040,painted);
      strut(root,p(-12,roof+.33,z+lateral),p(12,roof+.33,z+lateral),.034,rolled);
      for(let i=0;i<40;i++){
        strut(root,p(-12+.6*i,roof+.33*(i%2),z+lateral),
          p(-12+.6*(i+1),roof+.33*(1-i%2),z+lateral),.018,rolled);
      }
    }
    for(let i=0;i<=40;i++){
      const x=-12+i*.6;
      strut(root,p(x,roof,z-.13),p(x,roof,z+.13),.021,rolled);
    }
  }
  for(const x of [-1.82,0,1.82]){
    strut(root,p(x,roof+.12,-3.7),p(x,roof+.12,3.7),.047,painted);
    strut(root,p(x+.15,roof+.18,-3.7),p(x+.15,roof+.18,3.7),.026,rolled);
  }
  for(let i=0;i<6;i++){
    const a=tau*(i+.5)/6;
    const pick=point(drumR-.07,crown+.10,a);
    const roofPick=p(pick.x,roof,Math.sign(pick.z)*1.68);
    const blockPosition=pick.clone().lerp(roofPick,.72);
    strut(root,pick,blockPosition,.013,steel);
    strut(root,blockPosition,roofPick,.020,rolled);
    box(root,painted,blockPosition,.132,.193,.157,-a);
    box(root,rolled,roofPick,.180,.104,.282);
    for(const side of [-1,1]){
      strut(root,pick.clone().add(p(0,.16,0)),point(drumR,crown+.06,a+side*.078),.013,steel);
    }
  }

  // Bearing races straddle the stationary drum and rotating carrier. The
  // radial lower chords meet the race well inside the wide fixture track.
  hoop(root,drumR-.038,waist-.115,.028,rolled);
  hoop(turntable,drumR-.038,waist-.165,.022,steel);
  const inner=radius-.12, outer=radius+.12;
  for(const r of [inner,outer]){
    hoop(turntable,r,railY,.035,steel);
    hoop(turntable,r,boxTop,.031,steel);
  }
  const bays=48;
  for(let i=0;i<bays;i++){
    const a=tau*i/bays, b=tau*(i+1)/bays;
    for(const r of [inner,outer]){
      strut(turntable,point(r,i%2?boxTop:railY,a),point(r,i%2?railY:boxTop,b),.014,steel);
      if(i%4===0){
        strut(turntable,point(r,railY,a),point(r,boxTop,a),.018,rolled);
        for(const y of [railY,boxTop]){
          strut(turntable,point(r,y,a-.014),point(r,y,a+.014),.041,sleeve);
        }
      }
    }
    if(i%2===0)strut(turntable,point(inner,railY,a),point(outer,railY,a),.014,rolled);
    if(i%4===0){
      strut(turntable,point(inner,boxTop,a),point(outer,boxTop,a),.017,rolled);
      const bearing=point(drumR-.038,waist-.17,a);
      strut(turntable,bearing,point(inner,boxTop,a-.043),.020,rolled);
      strut(turntable,bearing,point(inner,railY+.015,a+.043),.021,steel);
      if(i%8===0){
        // Short flexible loop from the moving carrier to its lamp circuits.
        const start=point(drumR,waist-.19,a+.025), end=point(inner,boxTop,a+.08);
        let prev=start;
        for(let s=1;s<=8;s++){
          const t=s/8,here=start.clone().lerp(end,t);here.y-=.15*4*t*(1-t);
          strut(turntable,prev,here,.009,rubber);prev=here;
        }
      }
    }
  }
  for(const {frame,geo,material,matrices} of collection.values()){
    const mesh=new T.InstancedMesh(geo,material,matrices.length);
    matrices.forEach((m,i)=>mesh.setMatrixAt(i,m)); mesh.instanceMatrix.needsUpdate=true;
    mesh.computeBoundingSphere();frame.add(mesh);
  }
  return {root,turntable};
}
