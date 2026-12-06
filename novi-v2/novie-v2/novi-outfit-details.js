// Garment details sit in model bind space and follow the nearest rig joint.
export function addOutfitDetails(THREE, scene, outfit) {
  const neck = scene.getObjectByName('neck');
  const chest = scene.getObjectByName('chest');

  function piece(joint, geometry, color, position, rotationX = 0, scale) {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: .94 }));
    mesh.position.set(...position);
    mesh.rotation.x = rotationX;
    if (scale) mesh.scale.set(...scale);
    scene.add(mesh);
    scene.updateMatrixWorld(true);
    joint.attach(mesh);
    return mesh;
  }

  if (outfit === 'winter') {
    piece(neck, new THREE.TorusGeometry(.051, .015, 10, 32), 0xa15136,
      [0, .617, .019], Math.PI / 2, [1.05, .93, .88]);
    const scarf = piece(chest, new THREE.CapsuleGeometry(.017, .055, 5, 10), 0xa15136,
      [.038, .579, .077], -.30, [1, 1, .30]);
    scarf.rotateZ(-.13);
  }
  if (outfit === 'monsoon') {
    // A folded hood with an open center, worn down against the rear collar.
    piece(chest, new THREE.TorusGeometry(.056, .016, 10, 36, Math.PI * 1.55), 0xbc861c,
      [0, .584, -.054], .34, [1.20, .82, .70]).rotateZ(Math.PI * .73);
  }
  if (outfit === 'autumn') {
    for (const x of [-.010, .010]) {
      piece(chest, new THREE.CapsuleGeometry(.006, .092, 4, 8), 0x875338,
        [x, .511, .090], .12, [1, 1, .45]);
    }
    for (const y of [.484, .517, .550]) {
      piece(chest, new THREE.SphereGeometry(.006, 10, 8), 0x573a2b,
        [.012, y, .094], 0, [1, 1, .42]);
    }
  }
}
