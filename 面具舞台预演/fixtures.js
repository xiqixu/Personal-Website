// A touring beam fixture has three independent frames: its chassis, a
// continuously panning yoke and a head that pitches on the yoke's bearings.
export function createFixtures(T, parent, count) {
  const halfTurn = Math.PI, quarterTurn = halfTurn/2;
  const pivotHeight = .437, lensExit = .201;
  const group = new T.Group();
  group.name = 'Moving-head practicals';
  parent.add(group);
  const surface = (color, metalness, roughness) => new T.MeshStandardMaterial({color,metalness,roughness});
  const cast = surface(0x32353a,.55,.41);
  const polymer = surface(0x24272a,.13,.45);
  const rubber = surface(0x0b0d0e,.11,.60);
  const alloy = surface(0x868b91,.82,.29);
  const gunmetal = surface(0x44494d,.76,.32);
  const display = new T.MeshStandardMaterial({color:0x142328,metalness:.26,roughness:.18,
    emissive:0x39626b,emissiveIntensity:.22});
  const lens = new T.ShaderMaterial({
    vertexShader:`
      varying vec2 disc;
      varying vec3 eye,axis;
      varying float light;
      void main(){
        vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
        disc=position.xz/.096;
        eye=cameraPosition-p.xyz;
        axis=normalize(mat3(modelMatrix*instanceMatrix)*vec3(0,1,0));
        light=instanceColor.r;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 disc; varying vec3 eye,axis; varying float light;
      void main(){
        float r=clamp(length(disc),0.,1.), incidence=max(0.,dot(normalize(eye),axis));
        float edge=1.-smoothstep(.88,1.,r);
        float groove=.5+.5*cos(94.*r);
        float centre=exp(-4.2*r*r);
        float reflected=exp(-pow(abs(disc.x+.36*disc.y+.32)/.105,2.))
                       *exp(-pow(abs(disc.y-.18)/.66,2.));
        vec3 coat=mix(vec3(.018,.037,.050),vec3(.092,.072,.124),r*r);
        vec3 glint=vec3(.30,.44,.55)*reflected+vec3(.06,.085,.10)*groove*r*r;
        float emitter=light*(.32+2.9*pow(incidence,4.))*(.42+.58*centre);
        gl_FragColor=vec4((coat+glint+vec3(.94,.99,1.)*emitter)*(.32+.68*edge),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const frames = {base:new Map(),mount:new Map(),yoke:new Map(),head:new Map()};
  const add = (frame,material,geo,x=0,y=0,z=0,rx=0,ry=0,rz=0) => {
    const transform = new T.Matrix4().compose(new T.Vector3(x,y,z),
      new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(1,1,1));
    geo.applyMatrix4(transform);
    if(!frames[frame].has(material)) frames[frame].set(material,[]);
    frames[frame].get(material).push(geo);
  };
  const block = (w,h,d) => new T.BoxGeometry(w,h,d);
  const cylinder = (radius,height,segments=20) => new T.CylinderGeometry(radius,radius,height,segments);
  const ring = (radius,wire,detail=36) =>
    new T.TorusGeometry(radius,wire,5,detail).rotateX(quarterTurn);
  function bevelPlate(points,depth,bevel) {
    const poly = new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
    poly.closePath();
    return new T.ExtrudeGeometry(poly,{depth,bevelEnabled:true,bevelSize:bevel,
      bevelThickness:bevel,bevelSegments:1,curveSegments:1}).translate(0,0,-depth/2);
  }
  function footPrint(w,d,corner) {
    const x=w/2, z=d/2, c=corner;
    return [[x-c,z],[-x+c,z],[-x,z-c],[-x,-z+c],[-x+c,-z],[x-c,-z],[x,-z+c],[x,z-c]];
  }
  // Fixed deck: impact feet, chamfered case, IO recess, control display,
  // two recessed carry grips and a steel turntable between case and yoke.
  add('base',cast,bevelPlate(footPrint(.438,.322,.049),.085,.010),0,.070,0,quarterTurn);
  add('base',polymer,bevelPlate(footPrint(.420,.305,.048),.021,.008),0,.121,0,quarterTurn);
  for(const side of [-1,1]){
    for(const end of [-1,1]){
      add('base',rubber,block(.092,.031,.071),side*.157,.0155,end*.100);
    }
    add('base',rubber,block(.009,.041,.116),side*.225,.075,0);
    add('base',gunmetal,block(.014,.013,.121),side*.230,.092,0);
    for(const z of [-.062,.062]){
      add('base',gunmetal,block(.015,.028,.012),side*.230,.083,z);
    }
    // Barrel-style power and data sockets on the connector side.
    add('base',gunmetal,cylinder(.017,.008,12),side*.105,.072,-.169,quarterTurn);
    add('base',rubber,cylinder(.011,.009,12),side*.105,.072,-.172,quarterTurn);
  }
  add('base',rubber,block(.198,.046,.005),0,.074,.170);
  add('base',display,block(.085,.025,.004),-.034,.075,.174);
  for(let n=0;n<3;n++) add('base',gunmetal,cylinder(.006,.005,9),.030+n*.018,.075,.174,quarterTurn);
  add('base',rubber,cylinder(.119,.026),0,.146,0);
  add('base',gunmetal,cylinder(.125,.015),0,.164,0);
  add('yoke',cast,bevelPlate(footPrint(.370,.156,.034),.043,.008),0,.195,0,quarterTurn);
  // Pairs of triangulated cast arms flare wider at the motor end; their
  // side relief surrounds a small, coaxial bearing cap, visible from outside.
  const arm=[[-.078,.190],[.076,.190],[.061,.244],[.051,.367],
             [.063,.398],[.060,.454],[.032,.482],[-.034,.480],
             [-.058,.456],[-.064,.408],[-.041,.344],[-.056,.251]];
  const armInset=[[-.045,.213],[.037,.214],[.021,.258],[.021,.370],
                  [-.004,.391],[-.027,.361],[-.022,.287]];
  const sidePlate = (points,depth,bevel) => bevelPlate(points,depth,bevel).rotateY(-quarterTurn);
  for(const side of [-1,1]){
    add('yoke',cast,sidePlate(arm,.037,.007),side*.169,0,0);
    add('yoke',polymer,sidePlate(armInset,.006,.003),side*.192,0,0);
    add('yoke',gunmetal,cylinder(.050,.013,24),side*.195,pivotHeight,0,0,0,quarterTurn);
    add('yoke',rubber,cylinder(.036,.013,24),side*.204,pivotHeight,0,0,0,quarterTurn);
    add('yoke',alloy,cylinder(.009,.012,6),side*.212,pivotHeight,0,0,0,quarterTurn);
    add('yoke',gunmetal,cylinder(.032,.030,16),side*.139,pivotHeight,0,0,0,quarterTurn);
  }
  // A rounded rectangular casting transitions into the circular front optic.
  // Rows specify the axial station, half-width, half-depth, squareness and offset.
  function profiledShell(rows,segments=28) {
    const vertices=[],indices=[];
    for(const [y,w,d,p,z] of rows){
      for(let i=0;i<segments;i++){
        const a=2*Math.PI*i/segments, c=Math.cos(a),s=Math.sin(a);
        vertices.push(w*Math.sign(c)*Math.abs(c)**(2/p),y,z+d*Math.sign(s)*Math.abs(s)**(2/p));
      }
    }
    for(let row=1;row<rows.length;row++)for(let i=0;i<segments;i++){
      const j=(i+1)%segments, a=(row-1)*segments+i,b=(row-1)*segments+j;
      indices.push(a,a+segments,b,b,a+segments,b+segments);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }
  add('head',polymer,profiledShell([
    [-.176,.003,.003,2,-.012],[-.175,.081,.080,3.2,-.012],[-.15,.112,.112,3.1,-.012],
    [-.075,.131,.137,3.4,-.009],[.039,.135,.142,3.0,-.002],
    [.095,.122,.130,2.55,0],[.140,.118,.118,2,0],[.15,.105,.105,2,0]]));
  add('head',rubber,profiledShell([[.086,.125,.134,2.55,-.001],[.091,.124,.133,2.55,-.001]]));
  // The broad covers between the two pitch bearings carry the cooling
  // louvres. Their stepped edges catch grazing light at audience distance.
  for(const face of [-1,1]){
    const z=face>0?.128:-.147;
    add('head',rubber,block(.142,.088,.008),0,-.043,z);
    for(let i=0;i<6;i++){
      const y=-.081+i*.014;
      add('head',gunmetal,block(.124,.006,.009),0,y,z+face*.005,.18*face);
    }
  }
  // Side service covers with a recessed exhaust grille and bolted perimeter.
  const sideCover=[[-.104,-.102],[.078,-.119],[.105,-.086],[.101,.021],[.064,.065],
                   [-.078,.064],[-.108,.024]];
  const grille=[[-.074,-.089],[.057,-.100],[.074,-.083],[.062,-.023],[-.071,-.018]];
  for(const side of [-1,1]){
    add('head',cast,sidePlate(sideCover,.008,.003),side*.132,0,0);
    add('head',rubber,sidePlate(grille,.004,.001),side*.139,0,0);
    for(let i=0;i<5;i++){
      add('head',gunmetal,block(.006,.005,.114),side*.143,-.086+.013*i,-.003,-.095);
    }
    for(const [z,y] of [[-.083,.033],[.078,.008],[-.079,-.1]]){
      add('head',alloy,cylinder(.0045,.005,6),side*.140,y,z,0,0,quarterTurn);
    }
  }
  // Ribbed heat-sink and screened intake at the rear, concentric optical
  // barrel at the front. The protective rim projects beyond the glass edge.
  add('head',rubber,cylinder(.067,.008,24),0,-.178,-.01);
  for(let i=-3;i<=3;i++){
    const x=.016*i;
    add('head',gunmetal,block(.005,.005,2*Math.sqrt(.062**2-x*x)),x,-.184,-.01);
  }
  add('head',gunmetal,cylinder(.120,.037,36),0,.153,0);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    add('head',rubber,block(.011,.019,.005),.120*Math.sin(a),.156,.120*Math.cos(a),0,a);
  }
  add('head',rubber,ring(.113,.009),0,.173,0);
  add('head',gunmetal,ring(.110,.007),0,.183,0);
  add('head',alloy,ring(.102,.0028),0,.186,0);
  const glassFront=new T.LatheGeometry([
    new T.Vector2(0,.199),new T.Vector2(.043,.1975),new T.Vector2(.074,.193),
    new T.Vector2(.092,.185),new T.Vector2(.096,.181)].reverse(),40);
  add('head',lens,glassFront);
  // Hanging units clip onto the two lower truss chords. The feet are
  // retained on inverted cases, as they are on an actual touring fixture.
  for(const radial of [-1,1]){
    add('mount',gunmetal,block(.063,.021,.103),0,-.010,radial*.112);
    add('mount',alloy,new T.TorusGeometry(.035,.009,5,18),0,-.057,radial*.122,0,quarterTurn);
  }
  // Bake the tiny static parts into material batches; pan/tilt only updates
  // three matrices per fixture plus the emission value on the lens batch.
  function merge(parts) {
    const pos=[],normal=[],indices=[];
    for(const geo of parts){
      const offset=pos.length/3, p=geo.attributes.position, n=geo.attributes.normal;
      for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));normal.push(n.getX(i),n.getY(i),n.getZ(i));}
      const index=geo.index;
      for(let i=0;i<(index?index.count:p.count);i++) indices.push(offset+(index?index.getX(i):i));
      geo.dispose();
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));g.setIndex(indices);
    return g;
  }
  const meshes={};
  let lensMesh;
  for(const [name,buckets] of Object.entries(frames)){
    meshes[name]=[];
    for(const [material,parts] of buckets){
      const inst=new T.InstancedMesh(merge(parts),material,name==='mount'?count/2:count);
      inst.name='Moving heads / '+name;
      inst.frustumCulled=false;
      inst.instanceMatrix.setUsage(T.DynamicDrawUsage);
      group.add(inst);meshes[name].push(inst);
      if(material===lens) lensMesh=inst;
    }
  }
  const axis=new T.Vector3(0,1,0), flip=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.PI);
  const q=new T.Quaternion(), pos=new T.Vector3(), right=new T.Vector3(), back=new T.Vector3();
  const rotation=new T.Matrix4(),matrix=new T.Matrix4(), scale=new T.Vector3(1,1,1);
  const light=new T.Color();
  const anchor=new T.Object3D();
  anchor.name='Inspection / floor moving head';
  anchor.userData.opticalAxis=new T.Vector3();
  group.add(anchor);
  function write(meshList,i,origin,orientation) {
    matrix.compose(origin,orientation,scale);
    for(const m of meshList)m.setMatrixAt(i,matrix);
  }
  function place(i,floor,a,mount,pivot,dir,brightness){
    pos.set(pivot.x,mount,pivot.z);
    q.setFromAxisAngle(axis,Math.PI/2-a);
    if(!floor)q.multiply(flip);
    write(meshes.base,i,pos,q);
    if(!floor)write(meshes.mount,i,pos,q);
    right.set(-dir.z,0,dir.x).normalize();
    q.setFromAxisAngle(axis,Math.atan2(-right.z,right.x));
    if(!floor)q.multiply(flip);
    write(meshes.yoke,i,pos,q);
    back.crossVectors(right,dir).normalize();
    rotation.makeBasis(right,dir,back);
    q.setFromRotationMatrix(rotation);
    write(meshes.head,i,pivot,q);
    light.setRGB(brightness,0,0);lensMesh.setColorAt(i,light);
    if(i===count/2+2){
      anchor.position.copy(pivot);anchor.quaternion.copy(q);
      anchor.userData.opticalAxis.copy(dir);
    }
  }
  function flush(){
    for(const list of Object.values(meshes))for(const m of list)m.instanceMatrix.needsUpdate=true;
    lensMesh.instanceColor.needsUpdate=true;
  }
  return {place,flush,anchor,pivotHeight,lensExit};
}
