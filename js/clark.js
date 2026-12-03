// Captain Clark: a static (un-rigged) mesh brought to life with a procedural,
// vertex-shader driven skeleton — walk cycle, arm swing, pointing and idle.
import * as THREE from 'three';

const HEIGHT = 1.75; // metres

// The model's local axes: forward = +X, lateral = ±Z, up = +Y, height 1 (y -0.5..0.5).
const VERT_HEAD = /* glsl */ `
uniform float uPhase;   // walk cycle angle
uniform float uWalk;    // 0 = standing, 1 = full stride
uniform float uPoint;   // 0..1 pointing gesture
uniform float uSide;    // which arm points: +1 / -1 (model Z side)
uniform float uTime;
uniform float uWave;    // 0..1 waving gesture

vec3 rotZ(vec3 v, float a){ float c=cos(a), s=sin(a); return vec3(c*v.x - s*v.y, s*v.x + c*v.y, v.z); }
vec3 rotX(vec3 v, float a){ float c=cos(a), s=sin(a); return vec3(v.x, c*v.y - s*v.z, s*v.y + c*v.z); }

void clarkPose(inout vec3 p, inout vec3 n){
  float side = p.z >= 0.0 ? 1.0 : -1.0;
  float az = abs(p.z);

  // ---------- legs ----------
  float legMask = smoothstep(-0.03, -0.13, p.y) * smoothstep(0.0, 0.05, az);
  if (legMask > 0.0) {
    float swing = side * sin(uPhase);
    // knee: the trailing leg bends as it lifts
    float lift = max(0.0, side * cos(uPhase));
    float kneeMask = smoothstep(-0.22, -0.30, p.y) * legMask;
    vec3 knee = vec3(0.0, -0.26, p.z);
    float ka = -0.75 * lift * uWalk * kneeMask;
    p = rotZ(p - knee, ka) + knee; n = rotZ(n, ka);
    vec3 hip = vec3(0.0, -0.05, p.z);
    float ha = 0.42 * swing * uWalk * legMask;
    p = rotZ(p - hip, ha) + hip; n = rotZ(n, ha);
  }

  // ---------- arms ----------
  float thr = mix(0.165, 0.118, smoothstep(0.06, 0.22, p.y));
  float armMask = smoothstep(thr, thr + 0.03, az) * smoothstep(-0.12, -0.04, p.y) * (1.0 - smoothstep(0.36, 0.42, p.y));
  if (armMask > 0.0) {
    vec3 shoulder = vec3(0.0, 0.31, side * 0.125);
    float isPointArm = step(0.0, side * uSide);
    // walk swing (opposite to the leg on the same side)
    float a = -side * sin(uPhase) * 0.5 * uWalk;
    // idle sway
    a += sin(uTime * 1.3 + side) * 0.04 * (1.0 - uWalk);
    // pointing: raise the arm out and forward toward the wall
    float pt = uPoint * isPointArm;
    float lift = -side * (0.7 * pt + uWave * (1.0 - isPointArm) * (1.6 + 0.25 * sin(uTime * 9.0)));
    a += 0.75 * pt;
    vec3 q = p - shoulder; vec3 m = n;
    q = rotX(q, lift * armMask); m = rotX(m, lift * armMask);
    q = rotZ(q, a * armMask);    m = rotZ(m, a * armMask);
    p = q + shoulder; n = m;
  }

  // ---------- breathing ----------
  float chest = smoothstep(0.05, 0.25, p.y) * (1.0 - smoothstep(0.32, 0.4, p.y)) * (1.0 - armMask);
  p.xz *= 1.0 + chest * 0.012 * sin(uTime * 2.2);
  // head bob / nod
  float head = smoothstep(0.32, 0.4, p.y);
  vec3 neck = vec3(0.0, 0.34, 0.0);
  float nod = head * (0.05 * sin(uTime * 1.1) * (1.0 - uWalk) + 0.06 * sin(uPhase * 2.0) * uWalk);
  p = rotZ(p - neck, nod) + neck; n = rotZ(n, nod);
}
`;

export class Clark {
  constructor(gltf) {
    this.uniforms = {
      uPhase: { value: 0 }, uWalk: { value: 0 }, uPoint: { value: 0 }, uSide: { value: 1 }, uTime: { value: 0 }, uWave: { value: 0 },
    };
    this.root = new THREE.Group();        // world position + heading
    this.body = new THREE.Group();        // bob / lean
    this.root.add(this.body);
    const model = gltf.scene;
    model.scale.setScalar(HEIGHT);
    model.position.y = HEIGHT * 0.5;
    this.body.add(model);

    model.traverse((o) => {
      if (!o.isMesh) return;
      const mat = o.material;
      mat.metalness = 0; mat.roughness = 0.78;
      mat.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, this.uniforms);
        shader.vertexShader = VERT_HEAD + shader.vertexShader
          .replace('#include <beginnormal_vertex>', `
            vec3 objectNormal = vec3( normal );
            vec3 clarkP = position;
            clarkPose(clarkP, objectNormal);
            #ifdef USE_TANGENT
              vec3 objectTangent = vec3( tangent.xyz );
            #endif`)
          .replace('#include <begin_vertex>', 'vec3 transformed = clarkP;');
      };
      mat.customProgramCacheKey = () => 'clark-pose';
      o.frustumCulled = false;
    });

    // Soft contact shadow.
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'); const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, '#888'); grd.addColorStop(1, '#000');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ color: 0x1a1200, alphaMap: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = 0.012;
    this.root.add(this.shadow);

    this.heading = 0;       // world angle the model faces (radians, atan2(dx, dz))
    this.targetHeading = 0;
    this.speed = 0;         // m/s, for stride
    this.walk = 0;          // smoothed walk amount
    this.point = 0; this.pointTarget = 0;
    this.wave = 0; this.waveTarget = 0;
    this.onStep = null;
    this._lastStep = 0;
  }

  get position() { return this.root.position; }
  get headPosition() { return this.root.position.clone().setY(HEIGHT + 0.25); }

  faceTowards(x, z) { this.targetHeading = Math.atan2(x - this.root.position.x, z - this.root.position.z); }

  update(dt, t) {
    const u = this.uniforms;
    u.uTime.value = t;
    const moving = this.speed > 0.05 ? 1 : 0;
    this.walk += (moving - this.walk) * Math.min(1, dt * 6);
    // stride: one full cycle ≈ 1.5 m, faster speeds lengthen it a bit
    const stride = 1.35 + this.speed * 0.12;
    u.uPhase.value += dt * this.speed * (Math.PI * 2) / stride;
    u.uWalk.value = this.walk * Math.min(1.25, 0.65 + this.speed * 0.18);
    // footsteps
    const step = Math.floor(u.uPhase.value / Math.PI);
    if (step !== this._lastStep && this.walk > 0.5) { this._lastStep = step; this.onStep?.(); }

    this.point += (this.pointTarget - this.point) * Math.min(1, dt * 4);
    this.wave += (this.waveTarget - this.wave) * Math.min(1, dt * 5);
    u.uPoint.value = this.point; u.uWave.value = this.wave;

    // turn smoothly
    let d = this.targetHeading - this.heading;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.heading += d * Math.min(1, dt * 7);
    // model forward is +X → heading h (atan2(dx,dz)) means rotation.y = h - π/2
    this.root.rotation.y = this.heading - Math.PI / 2;

    // body bob and lean
    const ph = u.uPhase.value;
    this.body.position.y = Math.abs(Math.sin(ph)) * 0.045 * this.walk + Math.sin(t * 2.2) * 0.004;
    this.body.rotation.z = -0.07 * this.walk * Math.min(1.5, this.speed / 2.5); // lean into the walk
    this.body.rotation.x = Math.sin(ph) * 0.035 * this.walk;                     // hip roll
  }

  // Which arm (model Z side) is on the side of a world point.
  sideToward(x, z) {
    const yaw = this.targetHeading - Math.PI / 2; // use the heading Clark is turning to
    const lz = { x: Math.sin(yaw), z: Math.cos(yaw) }; // model +Z in world
    return (x - this.root.position.x) * lz.x + (z - this.root.position.z) * lz.z >= 0 ? 1 : -1;
  }
}
