import * as THREE from 'three';

/**
 * Background scene: a wave field of points that stretches to the horizon,
 * lifting where the mouse points, plus a slow dust field.
 * Mouse = parallax + ripple, scroll = camera glides forward over the field.
 */

const ACCENT = new THREE.Color('#7aa2ff');
const ACCENT_2 = new THREE.Color('#b8f36b');

const floorVertex = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uTravel;
  uniform vec2 uMouse;
  uniform float uMouseStrength;
  varying float vH;
  varying float vDist;
  varying float vNear;
  void main() {
    vec3 p = position;
    // World-space coordinates on the plane, scrolled toward the camera.
    vec2 q = vec2(p.x, p.y + uTravel);
    float h = sin(q.x * 0.35 + uTime * 0.6) * 0.35 + cos(q.y * 0.3 + uTime * 0.45) * 0.35
            + sin((q.x + q.y) * 0.18 - uTime * 0.3) * 0.5;
    float d = distance(p.xy, uMouse);
    float near = exp(-d * d * 0.06) * uMouseStrength;
    h += near * (1.1 + 0.25 * sin(d * 2.2 - uTime * 3.0));
    p.z += h;
    vH = h;
    vNear = near;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vDist = -mv.z;
    gl_PointSize = (2.4 * uPixelRatio) * (12.0 / vDist) * (1.0 + near * 0.6);
    gl_Position = projectionMatrix * mv;
  }
`;

const floorFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uColor2;
  uniform float uDim;
  varying float vH;
  varying float vDist;
  varying float vNear;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    if (dot(c, c) > 0.25) discard;
    float fade = smoothstep(55.0, 6.0, vDist) * smoothstep(1.5, 4.0, vDist);
    vec3 col = mix(uColor * (0.5 + vH * 0.55), uColor2, clamp(vNear * 0.8, 0.0, 1.0));
    gl_FragColor = vec4(col, fade * 0.85 * uDim);
  }
`;

export type SceneHandle = { setMode: (mode: 'home' | 'page') => void };

export function startScene(canvas: HTMLCanvasElement): SceneHandle | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    canvas.remove();
    return null; // no WebGL: the CSS background still looks fine
  }
  // Always animate, even when the OS asks for reduced motion (owner's choice).
  const reduceMotion = false;
  const pixelRatio = Math.min(devicePixelRatio, 1.75);
  renderer.setPixelRatio(pixelRatio);
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 120);

  // Dust
  const dustCount = 1400;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos.set([(Math.random() - 0.5) * 70, Math.random() * 18 - 2, -Math.random() * 60 + 8], i * 3);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({ color: 0x9aa6c8, size: 0.04, transparent: true, opacity: 0.5, depthWrite: false });
  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);

  // Floor
  const floorUniforms = {
    uTime: { value: 0 },
    uTravel: { value: 0 },
    uColor: { value: ACCENT },
    uColor2: { value: ACCENT_2 },
    uPixelRatio: { value: pixelRatio },
    uMouse: { value: new THREE.Vector2(0, 0) },
    uMouseStrength: { value: 0 },
    uDim: { value: 1 },
  };
  const floor = new THREE.Points(
    new THREE.PlaneGeometry(90, 70, 150, 120),
    new THREE.ShaderMaterial({
      uniforms: floorUniforms,
      vertexShader: floorVertex,
      fragmentShader: floorFragment,
      transparent: true,
      depthWrite: false,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -2.6, -22);
  scene.add(floor);

  // Input: project the pointer onto the floor plane for the ripple.
  const pointer = new THREE.Vector2();
  const smoothPointer = new THREE.Vector2();
  let pointerSeen = false;
  addEventListener('pointermove', (e) => {
    pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    pointerSeen = true;
  });
  const raycaster = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 2.6);
  const hit = new THREE.Vector3();
  const mouseOnFloor = new THREE.Vector2();

  let mode: 'home' | 'page' = 'home';
  let modeBlend = 0; // 0 = home, 1 = page
  let scrollSmooth = 0;

  function layout() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', layout);
  layout();

  const clock = new THREE.Clock();
  let running = true;
  document.addEventListener('visibilitychange', () => {
    running = !document.hidden;
    if (running) {
      clock.getDelta();
      requestAnimationFrame(frame);
    }
  });

  function frame() {
    if (!running) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = reduceMotion ? 4 : clock.elapsedTime;
    floorUniforms.uTime.value = time;

    const scrollMax = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    scrollSmooth += (scrollY / scrollMax - scrollSmooth) * Math.min(1, dt * 4);
    smoothPointer.lerp(pointer, Math.min(1, dt * 3));
    modeBlend += ((mode === 'page' ? 1 : 0) - modeBlend) * Math.min(1, dt * 2.5);

    // Glide forward over the field as the page scrolls.
    floorUniforms.uTravel.value = -scrollSmooth * 28 - time * 0.4;
    floorUniforms.uDim.value = 1 - modeBlend * 0.45;
    dustMat.opacity = 0.5 - modeBlend * 0.2;

    camera.position.set(smoothPointer.x * 0.8, 1.2 + smoothPointer.y * 0.35 + modeBlend * 1.5, 8);
    camera.lookAt(smoothPointer.x * 0.3, -0.6 - scrollSmooth * 0.8 - modeBlend * 0.5, -10);
    camera.updateMatrixWorld();

    // Ripple where the pointer meets the floor (in the plane's local x/y).
    if (pointerSeen) {
      raycaster.setFromCamera(pointer, camera);
      if (raycaster.ray.intersectPlane(plane, hit)) {
        floor.worldToLocal(hit);
        mouseOnFloor.set(hit.x, hit.y);
        floorUniforms.uMouse.value.lerp(mouseOnFloor, Math.min(1, dt * 6));
        floorUniforms.uMouseStrength.value += (1 - floorUniforms.uMouseStrength.value) * Math.min(1, dt * 2);
      } else {
        floorUniforms.uMouseStrength.value *= 0.95;
      }
    }

    if (!reduceMotion) {
      dust.rotation.y += dt * 0.008;
      dust.position.y = Math.sin(time * 0.2) * 0.3;
    }

    renderer.render(scene, camera);
    if (!reduceMotion) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  if (reduceMotion) {
    const redraw = () => requestAnimationFrame(frame);
    addEventListener('resize', redraw);
    addEventListener('scroll', redraw, { passive: true });
  }

  return {
    setMode(next) {
      mode = next;
      if (reduceMotion) {
        modeBlend = next === 'page' ? 1 : 0;
        requestAnimationFrame(frame);
      }
    },
  };
}
