/**
 * Novi animation controller for Three.js + GLTFLoader.
 *
 * Usage:
 *   const gltf = await new GLTFLoader().loadAsync('/assets/Novi_Animation_Refit_Final.glb');
 *   const novi = new NoviAnimationController({ THREE, scene, gltf });
 *   novi.play('Walking');
 *   // In the render loop:
 *   novi.update(deltaSeconds);
 *
 * This controller separates the armature root-position track from the pose tracks.
 * That allows root motion to be accumulated on a parent group when a locomotion
 * clip loops, preventing the character from snapping back at each loop boundary.
 */

const ROOT_NODE_NAME = 'SmartRigArmature';

export class NoviAnimationController {
  constructor({ THREE, scene, gltf, fadeSeconds = 0.22, inPlace = false }) {
    if (!THREE || !scene || !gltf?.scene || !Array.isArray(gltf.animations)) {
      throw new TypeError('NoviAnimationController requires THREE, scene and a loaded GLTF object.');
    }

    this.THREE = THREE;
    this.scene = scene;
    this.gltf = gltf;
    this.fadeSeconds = fadeSeconds;
    this.inPlace = inPlace;
    this.motionRoot = new THREE.Group();
    this.motionRoot.name = 'NoviMotionRoot';
    this.motionRoot.add(gltf.scene);
    scene.add(this.motionRoot);

    this.armature = gltf.scene.getObjectByName(ROOT_NODE_NAME);
    if (!this.armature) {
      scene.remove(this.motionRoot);
      throw new Error(`Novi GLB is missing the expected root node: ${ROOT_NODE_NAME}`);
    }

    this.mixer = new THREE.AnimationMixer(gltf.scene);
    this.slots = new Map();
    this.activeName = null;
    this.activeAction = null;
    this.rootBase = this.armature.position.clone();

    this._prepareClips(gltf.animations);
    this._onLoop = this._onLoop.bind(this);
    this._onFinished = this._onFinished.bind(this);
    this.mixer.addEventListener('loop', this._onLoop);
    this.mixer.addEventListener('finished', this._onFinished);

    this.play('Idle', { fadeSeconds: 0 });
  }

  _prepareClips(sourceClips) {
    const THREE = this.THREE;
    const config = {
      Idle: { loop: true, rootMotion: false },
      Walking: { loop: true, rootMotion: true },
      Casual_Walk: { loop: true, rootMotion: true },
      Running: { loop: true, rootMotion: true },
      Run_03: { loop: true, rootMotion: true },
      Agree_Gesture: { loop: false, rootMotion: false },
      All_Night_Dance: { loop: false, rootMotion: false },
      You_Groove: { loop: false, rootMotion: false }
    };

    for (const name of Object.keys(config)) {
      const source = sourceClips.find((clip) => clip.name === name);
      if (!source) continue;

      const rootTrack = (config[name].rootMotion || this.inPlace)
        ? source.tracks.find((track) => track.name.endsWith(`${ROOT_NODE_NAME}.position`))
        : null;
      const bodyTracks = source.tracks
        .filter((track) => track !== rootTrack)
        .map((track) => track.clone());
      const bodyClip = new THREE.AnimationClip(
        source.name,
        source.duration,
        bodyTracks,
        source.blendMode
      );
      const action = this.mixer.clipAction(bodyClip);

      let rootStart = new THREE.Vector3();
      let rootEnd = new THREE.Vector3();
      let rootInterpolant = null;
      if (rootTrack) {
        rootInterpolant = rootTrack.createInterpolant();
        const first = rootInterpolant.evaluate(0);
        rootStart.set(first[0], first[1], first[2]);
        const lastTime = rootTrack.times[rootTrack.times.length - 1];
        const last = rootInterpolant.evaluate(lastTime);
        rootEnd.set(last[0], last[1], last[2]);
      }

      this.slots.set(name, {
        action,
        duration: source.duration,
        loop: config[name].loop,
        rootInterpolant,
        rootStart,
        rootDelta: rootEnd.sub(rootStart)
      });
    }
  }

  play(name, options = {}) {
    const slot = this.slots.get(name);
    if (!slot) {
      console.warn(`[Novi] Animation not available: ${name}`);
      return false;
    }

    const THREE = this.THREE;
    const fadeSeconds = options.fadeSeconds ?? this.fadeSeconds;
    const previous = this.activeAction;

    // Preserve the current root position as the new base when changing clips.
    // The new clip's root curve is evaluated relative to its own first key.
    if (this.inPlace) { this.motionRoot.position.set(0,0,0); this.armature.position.copy(this.rootBase); }
    else this.rootBase.copy(this.armature.position);

    const next = slot.action;
    next.reset();
    next.enabled = true;
    next.setEffectiveTimeScale(1);
    next.setEffectiveWeight(1);
    next.setLoop(slot.loop ? THREE.LoopRepeat : THREE.LoopOnce, slot.loop ? Infinity : 1);
    next.clampWhenFinished = !slot.loop;

    if (previous && previous !== next && fadeSeconds > 0) {
      previous.crossFadeTo(next, fadeSeconds, false);
    } else if (previous && previous !== next) {
      previous.stop();
      next.fadeIn(0);
    }

    next.play();
    this.activeName = name;
    this.activeAction = next;
    this._applyRootCurve(0);
    return true;
  }

  _applyRootCurve(time) {
    if(this.inPlace){this.armature.position.copy(this.rootBase);this.motionRoot.position.set(0,0,0);return;}
    const slot = this.slots.get(this.activeName);
    if (!slot?.rootInterpolant) return;

    const clampedTime = Math.max(0, Math.min(time, slot.duration));
    const value = slot.rootInterpolant.evaluate(clampedTime);
    this.armature.position.set(
      this.rootBase.x + (this.inPlace ? 0 : value[0] - slot.rootStart.x),
      this.rootBase.y + (this.inPlace ? 0 : value[1] - slot.rootStart.y),
      this.rootBase.z + (this.inPlace ? 0 : value[2] - slot.rootStart.z)
    );
  }

  _onLoop(event) {
    if (this.inPlace || event.action !== this.activeAction) return;
    const slot = this.slots.get(this.activeName);
    if (!slot?.loop || !slot.rootInterpolant) return;

    const loops = Math.max(1, Math.abs(event.loopDelta || 1));
    const delta = slot.rootDelta.clone().multiplyScalar(loops);
    delta.multiply(this.gltf.scene.scale);
    delta.applyQuaternion(this.gltf.scene.quaternion);
    delta.applyQuaternion(this.motionRoot.quaternion);
    this.motionRoot.position.add(delta);
  }

  _onFinished(event) {
    if (event.action !== this.activeAction) return;
    const finishedName = this.activeName;
    const slot = this.slots.get(finishedName);
    if (slot) this._applyRootCurve(slot.duration);

    if (finishedName !== 'Idle' && this.slots.has('Idle')) {
      this.play('Idle');
    }
  }

  update(deltaSeconds) {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) return;
    this.mixer.update(deltaSeconds);
    if (this.activeAction) this._applyRootCurve(this.activeAction.time);
  }

  getAvailableAnimations() {
    return [...this.slots.keys()];
  }

  dispose({ removeFromScene = true } = {}) {
    this.mixer.removeEventListener('loop', this._onLoop);
    this.mixer.removeEventListener('finished', this._onFinished);
    this.mixer.stopAllAction();
    if (removeFromScene) this.scene.remove(this.motionRoot);
    this.motionRoot.clear();
    this.slots.clear();
    this.activeAction = null;
    this.activeName = null;
  }
}
