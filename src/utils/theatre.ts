import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const SCREEN = { width: 8, height: 4.5, y: 3.6 };
const ROOM = { halfWidth: 8, height: 10, depth: 40 };
const SLOPE = 0.18; // the floor climbs toward the back row
const PROJECTOR = new THREE.Vector3(0, 9.4, 38);
const SLICES = 22;

const ease = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

// Pleated velvet; its fixed edge sits at x = 0 so scaling x gathers it to that side
function curtain(side: 1 | -1, material: THREE.Material) {
  const width = SCREEN.width / 2 + 0.5, height = SCREEN.height + 1.2;
  const cloth = new THREE.PlaneGeometry(width, height, 160, 1);
  const at = cloth.attributes.position;
  for (let i = 0; i < at.count; i++) at.setZ(i, 0.13 * Math.sin(at.getX(i) * 17) + 0.05 * Math.sin(at.getX(i) * 41));
  cloth.translate((-side * width) / 2, 0, 0);
  cloth.computeVertexNormals();
  const mesh = new THREE.Mesh(cloth, material);
  mesh.position.set(side * width, SCREEN.y, 0.45);
  return mesh;
}

// The 3D screening room. The film itself stays HTML: `screen` is laid over the silver screen
// and shows through a transparent hole in the canvas, so posters need no CORS.
// Times are ms from now. Throws when the device has no WebGL. Returns the cleanup.
export function openTheatre(canvas: HTMLCanvasElement, screen: HTMLElement, openAt: number, revealAt: number) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 80);

  const matte = (color: number, roughness = 0.95) => new THREE.MeshStandardMaterial({ color, roughness, side: THREE.DoubleSide });
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    return mesh;
  };

  // Shell
  const wall = matte(0x3a1d1a), dark = matte(0x15110f), brass = matte(0xb98a45, 0.4);
  const floor = add(new THREE.PlaneGeometry(ROOM.halfWidth * 2, ROOM.depth * 1.03), matte(0x2a1614), 0, (ROOM.depth * SLOPE) / 2, ROOM.depth / 2);
  floor.rotation.x = -Math.PI / 2 - Math.atan(SLOPE);
  add(new THREE.PlaneGeometry(ROOM.halfWidth * 2, ROOM.height + 6), dark, 0, ROOM.height / 2, -0.1);
  add(new THREE.BoxGeometry(ROOM.halfWidth * 2, 0.7, 2.4), dark, 0, 0.35, 1.2);
  const ceiling = add(new THREE.PlaneGeometry(ROOM.halfWidth * 2, ROOM.depth), dark, 0, ROOM.height + 1, ROOM.depth / 2);
  ceiling.rotation.x = Math.PI / 2;

  // Side walls: panels, pilasters and a glowing sconce on each
  const glow = new THREE.MeshBasicMaterial({ color: 0xffc27a });
  const houseLights: THREE.PointLight[] = [];
  for (const side of [-1, 1]) {
    const panel = add(new THREE.PlaneGeometry(ROOM.depth, ROOM.height + 2), wall, side * ROOM.halfWidth, ROOM.height / 2, ROOM.depth / 2);
    panel.rotation.y = Math.PI / 2;
    for (let z = 3; z < ROOM.depth; z += 4.5) {
      const x = side * (ROOM.halfWidth - 0.15), y = z * SLOPE + 3.4;
      add(new THREE.BoxGeometry(0.3, ROOM.height + 2, 0.7), dark, x, ROOM.height / 2, z);
      add(new THREE.CylinderGeometry(0.16, 0.08, 0.5, 16), glow, x - side * 0.25, y, z);
      add(new THREE.CylinderGeometry(0.09, 0.03, 0.18, 16), brass, x - side * 0.25, y - 0.33, z);
      if (z < 22 && houseLights.length < 8) {
        const lamp = new THREE.PointLight(0xffa860, 0, 9);
        lamp.position.set(x - side * 0.8, y + 0.3, z);
        scene.add(lamp);
        houseLights.push(lamp);
      }
    }
  }

  // Seats, with an aisle down the middle
  const spots: [number, number][] = [];
  for (let z = 4; z < ROOM.depth - 2; z += 1.35) for (let i = 0; i < 8; i++) for (const side of [-1, 1]) spots.push([side * (0.95 + i * 0.8), z]);
  const velvet = matte(0x8c1f22, 0.8);
  const row = (geometry: THREE.BufferGeometry, material: THREE.Material, dx: number, dy: number, dz: number, tilt: number) => {
    const seats = new THREE.InstancedMesh(geometry, material, spots.length);
    const m = new THREE.Matrix4().makeRotationX(tilt);
    spots.forEach(([x, z], i) => seats.setMatrixAt(i, m.setPosition(x + dx, z * SLOPE + dy, z + dz)));
    scene.add(seats);
  };
  row(new RoundedBoxGeometry(0.68, 0.95, 0.18, 4, 0.09), velvet, 0, 0.68, 0, 0.14);
  row(new RoundedBoxGeometry(0.64, 0.18, 0.6, 3, 0.07), velvet, 0, 0.42, -0.36, 0);
  row(new RoundedBoxGeometry(0.1, 0.5, 0.6, 2, 0.04), dark, 0.4, 0.42, -0.3, 0);

  // Frame, curtains, and the hole the HTML film shows through
  for (const side of [-1, 1]) {
    add(new THREE.BoxGeometry(0.12, SCREEN.height + 0.24, 0.12), brass, side * (SCREEN.width / 2 + 0.06), SCREEN.y, 0);
    add(new THREE.BoxGeometry(SCREEN.width + 0.24, 0.12, 0.12), brass, 0, SCREEN.y + side * (SCREEN.height / 2 + 0.06), 0);
  }
  const drape = matte(0x9a1518, 0.7);
  const curtains = ([-1, 1] as const).map((side) => curtain(side, drape));
  scene.add(...curtains);
  add(new THREE.BoxGeometry(SCREEN.width + 2, 0.9, 0.5), drape, 0, SCREEN.y + SCREEN.height / 2 + 0.75, 0.6);
  const hole = add(new THREE.PlaneGeometry(SCREEN.width, SCREEN.height), new THREE.MeshBasicMaterial({ color: 0, opacity: 0, transparent: true, blending: THREE.NoBlending }), 0, SCREEN.y, 0);

  // Projector beam: additive slices of drifting smoke between the booth and the screen
  const smoke = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, power: { value: 0 } },
    vertexShader: `varying vec2 at; varying vec3 world;
      void main() { at = uv * 2.0 - 1.0; vec4 w = modelMatrix * vec4(position, 1.0); world = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float time, power; varying vec2 at; varying vec3 world;
      float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float noise(vec3 p) {
        vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        vec2 o = vec2(0.0, 1.0);
        return mix(mix(mix(hash(i), hash(i + o.yxx), f.x), mix(hash(i + o.xyx), hash(i + o.yyx), f.x), f.y),
                   mix(mix(hash(i + o.xxy), hash(i + o.yxy), f.x), mix(hash(i + o.xyy), hash(i + 1.0), f.x), f.y), f.z);
      }
      void main() {
        vec2 edge = smoothstep(1.0, 0.7, abs(at));
        float s = noise(world * vec3(0.9, 0.9, 0.5) + vec3(time * 0.15, -time * 0.1, time * 0.2));
        gl_FragColor = vec4(1.0, 0.92, 0.76, edge.x * edge.y * s * s * power);
      }`,
  });
  const quad = new THREE.PlaneGeometry(SCREEN.width, SCREEN.height);
  const target = new THREE.Vector3(0, SCREEN.y, 0);
  for (let i = 1; i <= SLICES; i++) {
    const t = i / (SLICES + 1);
    const slice = add(quad, smoke, 0, 0, 0);
    slice.position.lerpVectors(target, PROJECTOR, t);
    slice.scale.setScalar(1 - t);
    slice.renderOrder = 1;
  }

  // Dust that only shows inside the beam
  const motes = Float32Array.from({ length: 500 * 3 });
  for (let i = 0; i < motes.length; i += 3) {
    const t = Math.random() * 0.8;
    motes[i] = (Math.random() - 0.5) * SCREEN.width * (1 - t);
    motes[i + 1] = SCREEN.y + (PROJECTOR.y - SCREEN.y) * t + (Math.random() - 0.5) * SCREEN.height * (1 - t);
    motes[i + 2] = PROJECTOR.z * t;
  }
  const dot = document.createElement('canvas');
  dot.width = dot.height = 32;
  const ink = dot.getContext('2d')!;
  const soft = ink.createRadialGradient(16, 16, 0, 16, 16, 16);
  soft.addColorStop(0, '#fff');
  soft.addColorStop(1, 'transparent');
  ink.fillStyle = soft;
  ink.fillRect(0, 0, 32, 32);
  const dustMaterial = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), color: 0xffeccc, size: 0.05, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(motes, 3)), dustMaterial);
  dust.renderOrder = 1;
  scene.add(dust);

  const ambient = new THREE.AmbientLight(0xffd9b0, 0);
  const bounce = new THREE.PointLight(0xffe9cc, 0, 0, 1.2); // light thrown back by the screen
  bounce.position.set(0, SCREEN.y, 2.5);
  scene.add(ambient, bounce);

  // Best seat: where the silver screen appears exactly as wide as the HTML one
  let seat = 0, view = new THREE.Matrix4();
  const resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    seat = (SCREEN.width * h) / (2 * Math.tan((camera.fov * Math.PI) / 360) * screen.offsetWidth);
    view.set(w / 2, 0, 0, w / 2, 0, -h / 2, 0, h / 2, 0, 0, 1, 0, 0, 0, 0, 1);
  };
  resize();
  window.addEventListener('resize', resize);

  let start = performance.now();
  const projection = new THREE.Matrix4(), local = new THREE.Matrix4();
  const draw = (now: number) => {
    const ms = Math.max(0, now - start), s = ms / 1000;
    const walk = ease(ms / revealAt), house = 1 - ease((ms - 200) / openAt);
    const lit = ease((ms - openAt) / 300) * (ms < revealAt ? 0.55 : 1) * (0.95 + 0.05 * Math.sin(s * 37) * Math.sin(s * 23));

    const z = seat + 9 * (1 - walk) - 0.12 * Math.max(0, s - revealAt / 1000);
    camera.position.set(2.6 * (1 - walk), z * SLOPE + 1.7 + 1.2 * (1 - walk), z);
    camera.lookAt(0, SCREEN.y - 0.25, 0);
    camera.updateMatrixWorld();

    const gather = 1 - 0.86 * ease((ms - openAt + 500) / 1300);
    curtains.forEach((c) => { c.scale.x = gather; });
    ambient.intensity = 0.12 + 0.5 * house;
    houseLights.forEach((lamp) => { lamp.intensity = 0.6 + 14 * house; });
    glow.color.setRGB(1, 0.62, 0.3).multiplyScalar(0.12 + 1.3 * house);
    bounce.intensity = 22 * lit;
    smoke.uniforms.time.value = s;
    smoke.uniforms.power.value = 0.09 * lit;
    dustMaterial.opacity = 0.7 * lit;
    dust.position.set(0.15 * Math.sin(s * 0.4), 0.1 * Math.sin(s * 0.3), 0);

    renderer.render(scene, camera);

    // Same projection for the HTML film: element px -> world -> clip -> viewport px
    const px = SCREEN.width / screen.offsetWidth;
    local.set(px, 0, 0, -SCREEN.width / 2, 0, -px, 0, SCREEN.height / 2, 0, 0, px, 0, 0, 0, 0, 1);
    projection.copy(view).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse).multiply(hole.matrixWorld).multiply(local);
    screen.style.transform = `matrix3d(${projection.elements.map((n) => n.toFixed(8)).join()})`;
  };
  draw(start); // compile the shaders now, so the stall does not eat the opening
  start = performance.now();
  renderer.setAnimationLoop(draw);

  return () => {
    renderer.setAnimationLoop(null);
    window.removeEventListener('resize', resize);
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
