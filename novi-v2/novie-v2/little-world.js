const palettes = {
  summer: { grass: 0x8fc965, leaf: 0x61a653, accent: 0xffd26c },
  monsoon: { grass: 0x69ab75, leaf: 0x347e64, accent: 0x83b3da },
  autumn: { grass: 0xc9a76a, leaf: 0xdf7e45, accent: 0xffaf55 },
  winter: { grass: 0xf0f5ff, leaf: 0xa6c7ca, accent: 0xdaf0ff }
};

const light = {
  morning: [0xfff0d2, 2.15, 1.75, .37],
  afternoon: [0xfff9e8, 2.6, 1.9, .22],
  evening: [0xffbe92, 2.15, 1.65, .94],
  night: [0xb6ceff, 1.30, 1.48, 1.7]
};

export function createLittleWorld(T, scene) {
  const root = new T.Group();
  const stage = new T.Group();
  root.add(stage);
  scene.add(root);

  const surfaces = new Map();
  const material = color => {
    if (!surfaces.has(color)) surfaces.set(color, new T.MeshStandardMaterial({ color, roughness: .87 }));
    return surfaces.get(color);
  };
  const ball = new T.SphereGeometry(1, 14, 10);
  const cube = new T.BoxGeometry();
  const trunk = new T.CylinderGeometry(.72, 1, 1, 8);
  function shape(geometry, surface, position, size, parent = stage) {
    const mesh = new T.Mesh(geometry, typeof surface === 'number' ? material(surface) : surface);
    mesh.position.set(...position);
    mesh.scale.set(...size);
    parent.add(mesh);
    return mesh;
  }
  const grass = new T.MeshStandardMaterial({ roughness: .96 });
  const leaf = new T.MeshStandardMaterial({ roughness: .91 });
  const accents = new T.MeshStandardMaterial({ roughness: .9 });
  const roof = new T.MeshStandardMaterial({ color: 0xcb7674, roughness: .91 });
  const windowLight = new T.MeshStandardMaterial({ color: 0xffe3a3, emissive: 0xffad52, roughness: .52 });
  const soil = new T.LatheGeometry([
    [0, -2.34], [.28, -2.27], [.75, -2.07], [1.22, -1.84],
    [1.67, -1.57], [1.91, -1.26], [1.93, -1.13], [0, -1.13]
  ].map(([r, y]) => new T.Vector2(r, y)), 24);
  shape(soil, 0x94695e, [0, 0, 0], [1, 1, .82]);
  shape(ball, grass, [0, -1.15, 0], [1.98, .20, 1.62]);
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4;
    const radius = 1.29 + (i % 3) * .15;
    const rock = shape(ball, i % 2 ? 0xb08572 : 0x795d66,
      [Math.cos(a) * radius, -1.58 + (i % 3) * .09, Math.sin(a) * radius * .84],
      [.19 + (i % 3) * .07, .19, .15]);
    rock.rotation.z = a;
  }

  // Cottage on the rear left with eaves and a lit doorway.
  const cottage = new T.Group();
  cottage.position.set(-.88, -1.01, -.71);
  cottage.rotation.y = -.22;
  stage.add(cottage);
  shape(cube, 0xffe0b1, [0, .41, 0], [1.04, .82, .81], cottage);
  for (const side of [-1, 1]) {
    const panel = shape(cube, roof, [side * .29, .94, .01], [.70, .095, .99], cottage);
    panel.rotation.z = side * -.55;
  }
  shape(cube, 0xb27970, [.33, 1.03, -.14], [.14, .44, .15], cottage);
  shape(cube, 0x9f7158, [.10, .27, .414], [.24, .54, .07], cottage);
  shape(ball, 0xffd085, [.17, .24, .458], [.026, .026, .018], cottage);
  for (const x of [-.31, .36]) {
    shape(cube, 0xf9f0d5, [x, .51, .42], [.22, .25, .055], cottage);
    shape(cube, windowLight, [x, .51, .453], [.164, .183, .028], cottage);
    shape(cube, 0xfff3db, [x, .51, .473], [.018, .19, .025], cottage);
    shape(cube, 0xfff3db, [x, .51, .473], [.18, .018, .025], cottage);
  }

  const crowns = [];
  for (const [x,z,height] of [[1.19,-.63,.99], [1.49,-.20,.69], [-1.58,.05,.66]]) {
    shape(trunk, 0x94624b, [x, -1.01 + height*.32, z], [.11, height*.64, .10]);
    const crown = new T.Group();
    crown.position.set(x, -1.01 + height*.68, z);
    stage.add(crown);
    crowns.push(crown);
    shape(ball, leaf, [0,.18,0], [.31,height*.43,.29], crown);
    shape(ball, leaf, [-.17,.05,.04], [.22,.25,.23], crown);
    shape(ball, grass, [.15,.24,.04], [.22,.26,.23], crown);
  }
  for (let i=0; i<8; i++) {
    const t = i / 7;
    shape(ball, i % 2 ? 0xd2c5ad : 0xe8d3b4, [-.67 + t*.67,-.976,-.23+t*1.47], [.17,.035,.105]);
  }
  for (const z of [-.68,-.36,-.04,.28]) {
    shape(cube, 0xdab28e, [1.68,-.83,z], [.065,.35,.065]);
  }
  for (const y of [-.79,-.92]) shape(cube, 0xc79976, [1.68,y,-.2], [.052,.055,1.0]);
  for (const [x,z] of [[-1.31,.58],[.97,.85]]) {
    shape(trunk, 0x65505a, [x,-.80,z], [.038,.42,.038]);
    shape(cube, windowLight, [x,-.55,z], [.105,.115,.105]);
    shape(ball, 0x775362, [x,-.481,z], [.08,.034,.08]);
  }
  const flowerBuds = new T.InstancedMesh(ball, accents, 20);
  const sprigs = new T.InstancedMesh(ball, leaf, 20);
  const transform = new T.Object3D();
  for (let i=0; i<20; i++) {
    const angle = i * 2.4;
    const radius = 1.15 + (i % 5) * .125;
    transform.position.set(Math.sin(angle)*radius, -.91, Math.cos(angle)*radius*.75);
    transform.scale.set(.035,.03,.035);
    transform.updateMatrix();
    flowerBuds.setMatrixAt(i,transform.matrix);
    transform.position.y -= .05;
    transform.scale.set(.052,.065,.028);
    transform.updateMatrix();
    sprigs.setMatrixAt(i,transform.matrix);
  }
  stage.add(flowerBuds,sprigs);
  const puddles = new T.Group();
  const ripples = [];
  for (const [x,z] of [[.8,.39],[-1,.64]]) {
    shape(ball, 0x91c8d5,[x,-.956,z],[.24,.018,.16],puddles);
    const ring = shape(new T.TorusGeometry(.115,.007,6,20),0xc4e8ea,[x,-.933,z],[1,1,1],puddles);
    ring.rotation.x = -Math.PI/2;
    ripples.push(ring);
  }
  stage.add(puddles);
  const count = 60;
  const geometry = new T.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const seeds = Array.from({ length: count }, (_,i) => [((i*83)%101)/101,((i*29)%103)/103,((i*61)%107)/107]);
  geometry.setAttribute('position',new T.BufferAttribute(positions,3));
  const drops = new T.PointsMaterial({ size:.05, transparent:true, opacity:.83, depthWrite:false });
  const particles = new T.Points(geometry,drops);
  particles.frustumCulled = false;
  root.add(particles);
  const streakGeometry = new T.BufferGeometry();
  const streakPositions = new Float32Array(count * 6);
  streakGeometry.setAttribute('position', new T.BufferAttribute(streakPositions,3));
  const rain = new T.LineSegments(streakGeometry,new T.LineBasicMaterial({
    color:0xbfe4ff, transparent:true, opacity:.48, depthWrite:false
  }));
  rain.frustumCulled = false;
  root.add(rain);

  const butterflies = [];
  const wing = new T.CircleGeometry(.054,9);
  for (let i=0; i<3; i++) {
    const butterfly = new T.Group();
    const wingMat = new T.MeshBasicMaterial({ color:[0xffd982,0xffb9c3,0xcdb6ff][i], side:T.DoubleSide });
    const left = shape(wing,wingMat,[-.031,0,0],[1,.76,1],butterfly);
    const right = shape(wing,wingMat,[.031,0,0],[1,.76,1],butterfly);
    butterfly.rotation.x = -Math.PI*.38;
    root.add(butterfly);
    butterflies.push({butterfly,left,right});
  }
  const key = new T.DirectionalLight(0xffefd5,2.15);
  key.position.set(3,6,4);
  const fill = new T.HemisphereLight(0xf6f3ff,0xa5888d,1.75);
  scene.add(key,fill);
  const rim = new T.DirectionalLight(0xffffff,.52);
  rim.position.set(-4,1,4);
  scene.add(rim);
  const character = new T.Group();
  character.position.z = .65;
  stage.add(character);
  const shadow = shape(ball,new T.MeshBasicMaterial({color:0x503d53,transparent:true,opacity:.13,depthWrite:false}),[0,-.982,.64],[.43,.013,.27]);
  let season = 'summer';
  function configure(nextSeason, daytime, quality) {
    season = palettes[nextSeason] ? nextSeason : 'summer';
    const p = palettes[season];
    const [color,keyPower,fillPower,glow] = light[daytime] || light.afternoon;
    grass.color.setHex(p.grass);
    leaf.color.setHex(p.leaf);
    accents.color.setHex(p.accent);
    roof.color.setHex(season === 'winter' ? 0xf4eff7 : 0xcb7674);
    windowLight.emissiveIntensity = glow;
    key.color.setHex(color);
    key.intensity = keyPower;
    fill.intensity = fillPower;
    puddles.visible = season === 'monsoon';
    flowerBuds.visible = season !== 'winter';
    drops.color.setHex({summer:0xffdb8f,monsoon:0xabe1ff,autumn:0xff9650,winter:0xffffff}[season]);
    drops.size = season === 'monsoon' ? .032 : .056;
    const density = quality === 'low' ? 16 : quality === 'high' ? 60 : 36;
    geometry.setDrawRange(0,density);
    streakGeometry.setDrawRange(0,density*2);
  }
  function update(time, reduced, auto, delta) {
    stage.position.y = reduced ? 0 : Math.sin(time*1.36)*.045;
    if (auto) root.rotation.y += delta * .19;
    crowns.forEach((c,i) => { c.rotation.z = reduced ? 0 : Math.sin(time*1.8+i)*.055; });
    ripples.forEach((r,i) => r.scale.setScalar(.55 + ((time*.75+i*.5)%1)));
    particles.visible = !reduced && ['autumn','winter'].includes(season);
    rain.visible = !reduced && season === 'monsoon';
    butterflies.forEach(({butterfly,left,right},i) => {
      butterfly.visible = !reduced && season === 'summer';
      const orbit = time*.75 + i*2.12;
      butterfly.position.set(Math.cos(orbit)*1.38, -.46 + Math.sin(time*1.8+i)*.19, Math.sin(orbit)*1.0);
      left.rotation.y = Math.sin(time*16+i)*.74;
      right.rotation.y = -left.rotation.y;
    });
    if (!reduced) {
      for (let i=0; i<count; i++) {
        const [x,y,z] = seeds[i];
        const speed = season === 'monsoon' ? .72 : season === 'summer' ? .095 : .16;
        positions[i*3]=(x-.5)*4.25 + Math.sin(time*1.1+i)*.12;
        positions[i*3+1]=1.9 - ((y+time*speed)%1)*3.3;
        positions[i*3+2]=(z-.5)*3.5;
        if (rain.visible) {
          const offset = i*6;
          streakPositions.set([positions[i*3],positions[i*3+1],positions[i*3+2],
            positions[i*3]+.028,positions[i*3+1]+.18,positions[i*3+2]], offset);
        }
      }
      geometry.attributes.position.needsUpdate = true;
      if (rain.visible) streakGeometry.attributes.position.needsUpdate = true;
    }
  }
  function dispose() {
    const resources = new Set();
    root.traverse(node => {
      if (node.geometry) resources.add(node.geometry);
      if (node.material) resources.add(node.material);
    });
    resources.forEach(resource=>resource.dispose());
    root.removeFromParent();
    scene.remove(key,fill,rim);
  }
  return {root,character,shadow,configure,update,dispose};
}
