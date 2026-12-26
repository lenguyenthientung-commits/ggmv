import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const TURN = Math.PI * 2;
const INTRO = 2400; // ms of fast spin before it settles facing the club

// Dark letters on a gold plate; a long title breaks near its middle
function engrave(year: number, title: string) {
  const plate = document.createElement('canvas');
  plate.width = 1024;
  plate.height = 400;
  const ink = plate.getContext('2d')!;
  ink.fillStyle = '#f0c25e';
  ink.fillRect(0, 0, 1024, 400);
  ink.strokeStyle = ink.fillStyle = '#2b1703';
  ink.lineWidth = 8;
  ink.strokeRect(22, 22, 980, 356);
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  ink.font = '700 58px "Be Vietnam Pro", sans-serif';
  ink.fillText(`PHIM CỦA NĂM ${year}`, 512, 92, 900);
  const mid = title.length / 2;
  const gaps = [...title.matchAll(/ /g)].map((m) => m.index).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
  const lines = title.length > 16 && gaps.length ? [title.slice(0, gaps[0]), title.slice(gaps[0] + 1)] : [title];
  ink.font = `800 ${lines.length > 1 ? 96 : 130}px "Be Vietnam Pro", sans-serif`;
  lines.forEach((line, i) => ink.fillText(line, 512, 245 + (i - (lines.length - 1) / 2) * 112, 920));
  const texture = new THREE.CanvasTexture(plate);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// The film-of-the-year cup. Spins in, then sways so the plate stays readable; drag to turn it.
// Throws when the device has no WebGL. Returns the cleanup.
export function showTrophy(canvas: HTMLCanvasElement, year: number, title: string, still: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture;
  const camera = new THREE.PerspectiveCamera(28, canvas.clientWidth / canvas.clientHeight, 0.1, 40);
  camera.position.set(0, 3.1, 11.2);
  camera.lookAt(0, 2.25, 0);
  const key = new THREE.DirectionalLight(0xffe2b0, 3);
  key.position.set(3, 6, 5);
  const rim = new THREE.DirectionalLight(0xff6a3c, 4);
  rim.position.set(-5, 3, -4);
  scene.add(key, rim);

  const cup = new THREE.Group();
  scene.add(cup);
  const gold = new THREE.MeshStandardMaterial({ color: 0xf2b23a, metalness: 1, roughness: 0.2, side: THREE.DoubleSide });
  const stone = new THREE.MeshStandardMaterial({ color: 0x17120f, metalness: 0.1, roughness: 0.25 });
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, y = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = y;
    cup.add(mesh);
    return mesh;
  };

  // Plinth and its engraved plate
  add(new THREE.CylinderGeometry(1.12, 1.2, 0.16, 64), stone, 0.08);
  add(new THREE.CylinderGeometry(1, 1.04, 0.86, 64), stone, 0.59);
  add(new THREE.CylinderGeometry(1.02, 1.02, 0.07, 64), gold, 1.05);
  const plate = new THREE.MeshStandardMaterial({ map: engrave(year, title), metalness: 0.35, roughness: 0.4 });
  add(new THREE.CylinderGeometry(1.03, 1.06, 0.68, 48, 1, true, -0.82, 1.64), plate, 0.59);

  // Foot, stem and bowl in one turned profile, down the inside again so the bowl is hollow
  const profile = new THREE.SplineCurve([
    [0.8, 1.08], [0.72, 1.18], [0.3, 1.34], [0.15, 1.6], [0.27, 1.76], [0.15, 1.92], [0.38, 2.12],
    [0.84, 2.45], [1.06, 3], [1.13, 3.65], [1.24, 3.86], [1.2, 3.92], [1.07, 3.7], [0.98, 3], [0.7, 2.5], [0, 2.3],
  ].map(([r, y]) => new THREE.Vector2(r, y)));
  add(new THREE.LatheGeometry(profile.getPoints(160).map((p) => p.setX(Math.max(0, p.x))), 96), gold);

  for (const side of [-1, 1]) {
    const path = new THREE.CatmullRomCurve3(
      [[1.05, 3.5], [1.5, 3.72], [1.82, 3.4], [1.62, 2.9], [1.15, 2.62], [0.78, 2.45]].map(([x, y]) => new THREE.Vector3(side * x, y, 0)),
    );
    add(new THREE.TubeGeometry(path, 64, 0.085, 16), gold);
  }

  // Film reel on the front of the bowl
  const reel = new THREE.Shape().absarc(0, 0, 0.52, 0, TURN);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TURN + Math.PI / 2;
    reel.holes.push(new THREE.Path().absarc(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.125, 0, TURN));
  }
  reel.holes.push(new THREE.Path().absarc(0, 0, 0.06, 0, TURN));
  const badge = new THREE.Group();
  badge.add(
    new THREE.Mesh(new THREE.CircleGeometry(0.5, 48), stone),
    new THREE.Mesh(new THREE.ExtrudeGeometry(reel, { depth: 0.05, bevelSize: 0.02, bevelThickness: 0.02, curveSegments: 32 }), gold),
  );
  badge.position.set(0, 3.05, 1.12);
  badge.rotation.x = 0.12;
  cup.add(badge);

  let turned = 0, speed = 0, held = false, lastX = 0;
  const draw = (ms: number) => {
    if (!held) {
      turned += speed;
      speed *= 0.95;
      // Let go, and it drifts back until the plate faces front
      if (Math.abs(speed) < 0.01) turned += (Math.round(turned / TURN) * TURN - turned) * 0.03;
    }
    const left = Math.max(0, 1 - ms / INTRO);
    cup.rotation.y = turned + (still ? -0.3 : 0.45 * Math.sin((ms - INTRO) / 1500) * (1 - left) - 2 * TURN * left ** 3);
    renderer.toneMappingExposure = 1.1 * Math.min(1, ms / 900);
    renderer.render(scene, camera);
  };

  const down = (e: PointerEvent) => { held = true; speed = 0; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => {
    if (!held) return;
    speed = (e.clientX - lastX) * 0.012;
    lastX = e.clientX;
    turned += speed;
    if (still) draw(INTRO);
  };
  const up = () => { held = false; };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('lostpointercapture', up); // also fires after pointerup and pointercancel

  if (still) {
    draw(INTRO);
  } else {
    draw(0); // compile the shaders now, so the stall does not eat the spin
    const start = performance.now();
    renderer.setAnimationLoop((now) => draw(Math.max(0, now - start)));
  }

  return () => {
    renderer.setAnimationLoop(null);
    canvas.removeEventListener('pointerdown', down);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('lostpointercapture', up);
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
