import { addOutfitDetails } from './novi-outfit-details.js';

const expressions = {
  smile: 'happy', laugh: 'laughing', angry: 'annoyed',
  thinking: 'thinking', curious: 'curious', surprised: 'surprised',
  sad: 'sad', sleepy: 'sleepy'
};
const vowels = { a: 'AA', e: 'EE', i: 'EE', o: 'OH', u: 'OU', m: 'MBP', b: 'MBP', p: 'MBP', f: 'FV', v: 'FV' };

export function createMascotRig(THREE, { scene, animations }, outfit = 'classic', { authoredMotion = false, angryFaceMap } = {}) {
  addOutfitDetails(THREE, scene, outfit);
  const bounds = new THREE.Box3().setFromObject(scene, true);
  const size = bounds.getSize(new THREE.Vector3());
  if (!Number.isFinite(size.y) || size.y <= 0) throw Error('Invalid Novi model bounds');
  const scale = 2 / size.y;
  const motionRoot = new THREE.Group();
  const framing = new THREE.Group();
  framing.scale.setScalar(scale);
  const framingOrigin = bounds.getCenter(new THREE.Vector3()).multiplyScalar(-scale);
  framing.position.copy(framingOrigin);
  framing.add(scene);
  const poseHeading = new THREE.Group();
  poseHeading.add(framing);
  motionRoot.add(poseHeading);
  const hips = scene.getObjectByName('hips');
  const spine = scene.getObjectByName('spine');
  const chest = scene.getObjectByName('chest');
  const head = scene.getObjectByName('head');
  const legs = ['L', 'R'].map(side => ({
    thigh: scene.getObjectByName('thigh' + side),
    shin: scene.getObjectByName('shin' + side)
  }));
  const arms = ['L', 'R'].map(side => ({
    upper: scene.getObjectByName('arm' + side),
    forearm: scene.getObjectByName('forearm' + side),
    wrist: scene.getObjectByName('hand' + side)
  }));
  const adjustedJoints = [
    hips, spine, chest, head, ...legs.flatMap(({ thigh, shin }) => [thigh, shin]),
    ...arms.flatMap(({ upper, forearm }) => [upper, forearm]), ...arms.map(({ wrist }) => wrist)
  ].map(joint => ({
    joint, position: new THREE.Vector3(), rotation: new THREE.Quaternion()
  }));
  let poseAdjusted = false;
  function restoreBasePose() {
    if (!poseAdjusted) return;
    for (const { joint, position, rotation } of adjustedJoints) {
      joint.position.copy(position);
      joint.quaternion.copy(rotation);
    }
    poseAdjusted = false;
  }
  const poseAxis = new THREE.Vector3();
  const parentRotation = new THREE.Quaternion();
  const worldAxis = new THREE.Quaternion();
  const bend = new THREE.Quaternion();
  const seat = new THREE.Group();
  const desk = new THREE.Group();
  poseHeading.add(seat, desk);
  function block(parent, color, size, position) {
    const part = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial({ color, roughness: .9 }));
    part.position.set(...position);
    parent.add(part);
    return part;
  }
  const cushion = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12),
    new THREE.MeshStandardMaterial({ color: 0xb48662, roughness: 1 }));
  cushion.scale.set(.39,.105,.33);
  cushion.position.set(0,-.71,-.06);
  seat.add(cushion);
  block(seat, 0x79543d, [.62,.14,.57], [0,-.84,-.07]);
  block(desk, 0x74503b, [.92,.075,.43], [0,-.29,.42]);
  for (const x of [-.39,.39]) block(desk, 0x594032, [.065,.68,.065], [x,-.65,.53]);
  block(desk, 0x29282b, [.38,.022,.26], [0,-.235,.43]);
  block(desk, 0x544d4b, [.38,.22,.026], [0,-.115,.55]).rotation.x = .13;
  const pillow = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12),
    new THREE.MeshStandardMaterial({ color: 0xd0a783, roughness: 1 }));
  pillow.scale.set(.32, .10, .27);
  pillow.position.set(-.075, -.90, -.89);
  pillow.visible = false;
  poseHeading.add(pillow);
  seat.visible = desk.visible = false;
  function turnJoint(joint, angle, x = 1, y = 0, z = 0) {
    poseHeading.getWorldQuaternion(worldAxis);
    poseAxis.set(x,y,z).applyQuaternion(worldAxis);
    joint.parent.getWorldQuaternion(parentRotation).invert();
    poseAxis.applyQuaternion(parentRotation);
    joint.quaternion.premultiply(bend.setFromAxisAngle(poseAxis, angle));
  }
  function saveBasePose() {
    for (const { joint, position, rotation } of adjustedJoints) {
      position.copy(joint.position);
      rotation.copy(joint.quaternion);
    }
    poseAdjusted = true;
  }
  function seatBody(influence) {
    hips.position.y -= .104 * influence;
    for (const { thigh, shin } of legs) {
      turnJoint(thigh, -1.37 * influence);
      turnJoint(shin, 1.37 * influence);
    }
  }
  const target = new THREE.Vector3();
  const origin = new THREE.Vector3();
  const from = new THREE.Vector3();
  const toward = new THREE.Vector3();
  const localTurn = new THREE.Quaternion();
  function aimJoint(joint, end, goal, strength) {
    joint.getWorldPosition(origin);
    end.getWorldPosition(from).sub(origin).normalize();
    toward.copy(goal).sub(origin).normalize();
    joint.parent.getWorldQuaternion(parentRotation);
    bend.setFromUnitVectors(from, toward);
    localTurn.copy(parentRotation).invert().multiply(bend).multiply(parentRotation);
    bend.identity().slerp(localTurn, strength);
    joint.quaternion.premultiply(bend);
  }
  function reachWrist({ upper, forearm, wrist }, strength) {
    for (let pass = 0; pass < 3; pass++) {
      aimJoint(forearm, wrist, target, strength);
      aimJoint(upper, wrist, target, strength);
    }
  }
  function typeAtDesk(time, influence) {
    for (const [index, { upper, forearm, wrist }] of arms.entries()) {
      const lift = Math.max(0, Math.sin(time * 17 + index * Math.PI));
      poseHeading.localToWorld(target.set(index ? -.10 : .10, -.19 + lift * .024, .34));
      reachWrist({ upper, forearm, wrist }, .68 * influence);
    }
  }
  function softenPose(name, time, phase, influence) {
    if (name === 'idle' || name === 'relax') {
      const breath = Math.sin(time * 2.05);
      turnJoint(chest, breath * .022);
      turnJoint(spine, Math.sin(time * 1.1) * .022, 0, 0, 1);
      turnJoint(head, Math.sin(time * .85) * .035, 0, 0, 1);
    }
    if (name === 'relax') {
      for (const [index, arm] of arms.entries()) {
        poseHeading.localToWorld(target.set(index ? -.18 : .18, -.48, .24));
        reachWrist(arm, .42 * influence);
      }
    }
    if (name === 'run') turnJoint(chest, .11);
    if (name === 'dance') turnJoint(chest, Math.sin(phase * Math.PI * 8) * .055, 0, 0, 1);
    if (name === 'sleep') {
      for (const { thigh, shin } of legs) {
        turnJoint(thigh, -.36 * influence);
        turnJoint(shin, .68 * influence);
      }
      for (const [index, arm] of arms.entries()) {
        poseHeading.localToWorld(target.set(index ? -.06 : .10, -.55, index ? -.34 : -.43));
        reachWrist(arm, .58 * influence);
      }
      turnJoint(chest, Math.sin(time * 1.9) * .035);
    }
  }
  const sleepPivot = new THREE.Vector3();
  const rotatedPivot = new THREE.Vector3();
  function rollSleepingPose(influence) {
    framing.worldToLocal(hips.getWorldPosition(sleepPivot));
    framing.rotation.z = .90 * influence;
    rotatedPivot.copy(sleepPivot).applyQuaternion(framing.quaternion);
    framing.position.copy(framingOrigin).addScaledVector(sleepPivot, scale).addScaledVector(rotatedPivot, -scale);
    framing.position.y += .02 * influence;
  }
  const mixer = new THREE.AnimationMixer(scene);
  const slots = new Map();
  const faces = [];
  scene.traverse(node => {
    if (node.morphTargetDictionary) faces.push(node);
    if (node.isSkinnedMesh && !authoredMotion) {
      for (const material of [].concat(node.material)) {
        material.normalScale?.multiplyScalar(.72);
        material.metalness = 0;
      }
    }
  });
  const hipTrackName = hips.name + '.position';
  for (const clip of animations) {
    if (clip.name === 'face_blink') continue;
    let playback = clip;
    if (clip.name === 'walk' || clip.name === 'run') {
      const hipTrack = clip.tracks.find(track => track.name === hipTrackName);
      const motionEnd = hipTrack?.times.at(-1);
      if (motionEnd > 0 && motionEnd < clip.duration) {
        // Constant prop visibility keys can extend past the authored gait cycle.
        playback = clip.clone();
        playback.duration = motionEnd;
      }
    }
    slots.set(clip.name, { duration: playback.duration, action: mixer.clipAction(playback) });
  }
  const faceMaterials = new Map();
  const outfitMaps = new Set();
  if (angryFaceMap) {
    for (const face of faces) {
      for (const material of [].concat(face.material)) {
        faceMaterials.set(material, material.map);
        if (material.map) outfitMaps.add(material.map);
      }
    }
  }
  let active, activeName = 'idle', reaction, reactionAt = 0, text = '', speechAt = 0, speechIndex = 0;
  let time = 0, poseStartedAt = 0, headingAtStart = 0, headingGoal = 0, blinkAt = 2 + Math.random() * 3;
  const faceLevels = new Map();
  const faceNames = new Set([...Object.values(expressions), 'sleeping']);
  const blinkValue = (now, offset) => {
    const phase = (now - blinkAt - offset) / .17;
    return phase > 0 && phase < 1 ? Math.sin(Math.PI * phase) : 0;
  };
  function weight(name, value) {
    for (const face of faces) {
      const index = face.morphTargetDictionary[name];
      if (index !== undefined) face.morphTargetInfluences[index] = value;
    }
  }
  return {
    motionRoot, slots,
    play(name, once = false) {
      restoreBasePose();
      const next = slots.get(name)?.action;
      if (!next) return false;
      next.reset().setEffectiveWeight(1).setEffectiveTimeScale(1);
      next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
      next.clampWhenFinished = once;
      if (active && active !== next) active.crossFadeTo(next, .18, false);
      seat.visible = !authoredMotion && (name === 'relax' || name === 'work');
      desk.visible = !authoredMotion && name === 'work';
      activeName = name;
      poseStartedAt = time;
      headingAtStart = poseHeading.rotation.y;
      headingGoal = !authoredMotion && name === 'sleep' ? Math.PI * .43 : 0;
      framing.rotation.z = 0;
      framing.position.copy(framingOrigin);
      pillow.visible = !authoredMotion && name === 'sleep';
      next.play();
      active = next;
      return true;
    },
    setOutfitMap(map) {
      outfitMaps.add(map);
      for (const material of faceMaterials.keys()) {
        faceMaterials.set(material, map);
        if (reaction !== 'annoyed') material.map = map;
      }
    },
    express(type) {
      for (const [material, originalMap] of faceMaterials) {
        material.map = type === 'angry' ? angryFaceMap : originalMap;
      }
      reaction = expressions[type];
      reactionAt = time;
    },
    speech(detail) {
      if (!detail || detail.text) text = detail?.text || '';
      speechIndex = detail?.index || 0;
      speechAt = time;
    },
    update(delta) {
      time += delta;
      restoreBasePose();
      mixer.update(delta);
      framing.rotation.z = 0;
      framing.position.copy(framingOrigin);
      saveBasePose();
      const progress = Math.min(1, (time - poseStartedAt) / .18);
      const influence = progress * progress * (3 - 2 * progress);
      poseHeading.rotation.y = THREE.MathUtils.lerp(headingAtStart, headingGoal, influence);
      if (seat.visible) seatBody(influence);
      if (desk.visible) typeAtDesk(time, influence);
      if (!authoredMotion) softenPose(activeName, time, active ? active.time / active.getClip().duration : 0, influence);
      const sleeping = activeName === 'sleep';
      const age = time - reactionAt;
      if (reaction === 'laughing' && !sleeping) {
        turnJoint(chest, Math.sin(age * 19) * .045 * Math.exp(-age * 1.7));
        turnJoint(head, -.08 * Math.exp(-age * 1.9));
      }
      if (reaction === 'annoyed' && !sleeping) {
        turnJoint(head, Math.sin(age * 17) * .12 * Math.exp(-age * 1.8), 0, 1, 0);
      }
      if (reaction === 'sleepy' && sleeping) turnJoint(head, -.055 * Math.exp(-age * 1.4));
      if (!sleeping && (reaction === 'thinking' || reaction === 'curious')) {
        turnJoint(head, (reaction === 'curious' ? .12 : -.09) * (1 - Math.exp(-age * 5)), 0, 0, 1);
      }
      if (reaction === 'sad' && !sleeping) turnJoint(head, .13 * (1 - Math.exp(-age * 5)));
      if (sleeping && !authoredMotion) rollSleepingPose(influence);
      const faceTarget = reaction || (sleeping ? 'sleeping' : activeName === 'relax' ? 'happy' : null);
      for (const name of faceNames) {
        const level = faceLevels.get(name) || 0;
        const strength = name === faceTarget ? (reaction || sleeping ? 1 : .19) : 0;
        const value = level + (strength - level) * (1 - Math.exp(-delta * 20));
        faceLevels.set(name, value);
        weight('expression_' + name, value);
      }
      const browLeft = (faceLevels.get('surprised') || 0) * .43 + (faceLevels.get('curious') || 0) * .34;
      const browRight = (faceLevels.get('surprised') || 0) * .43 + (faceLevels.get('thinking') || 0) * .31;
      weight('brow_raise_L', browLeft);
      weight('brow_raise_R', browRight);
      weight('brow_lower', (faceLevels.get('annoyed') || 0) * .42 + (faceLevels.get('sad') || 0) * .15);
      const closed = sleeping ? (faceLevels.get('sleeping') || 0) * .72 : 0;
      weight('blink_L', sleeping ? closed : blinkValue(time, 0));
      weight('blink_R', sleeping ? closed : blinkValue(time, .018));
      if (time > blinkAt + .19) blinkAt = time + 2.5 + Math.random() * 3;
      const offset = Math.floor((time - speechAt) * 11);
      const viseme = vowels[text[speechIndex + offset]?.toLowerCase()];
      for (const name of ['AA', 'EE', 'OH', 'OU', 'MBP', 'FV']) {
        weight('viseme_' + name, name === viseme ? .55 : 0);
      }
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      const resources = new Set();
      if (angryFaceMap) resources.add(angryFaceMap);
      for (const map of outfitMaps) resources.add(map);
      motionRoot.traverse(node => {
        if (node.geometry) resources.add(node.geometry);
        if (node.skeleton) resources.add(node.skeleton);
        for (const material of [].concat(node.material || [])) {
          resources.add(material);
          for (const value of Object.values(material)) if (value?.isTexture) resources.add(value);
        }
      });
      for (const resource of resources) resource.dispose();
      motionRoot.removeFromParent();
    }
  };
}
