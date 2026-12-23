/* Ahnaf Shahriar — Four Rooms, One Desk
   Theme toggle, smooth scroll, reveals, work preview, matte 3D corridor. */

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Theme toggle ---------- */
const root = document.documentElement;
const toggle = document.getElementById('themeToggle');
const toggleLabel = document.getElementById('themeToggleLabel');

function syncToggle() {
  const light = root.dataset.theme === 'light';
  toggle.setAttribute('aria-pressed', String(light));
  toggle.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
  toggleLabel.textContent = light ? 'Dark' : 'Light';
}
syncToggle();

toggle.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
  try { localStorage.setItem('ahnaf-theme', root.dataset.theme); } catch (e) {}
  syncToggle();
  window.dispatchEvent(new CustomEvent('themechange', { detail: root.dataset.theme }));
});

/* ---------- Smooth scroll (Lenis) + GSAP reveals ---------- */
let lenis = null;
if (!reducedMotion && window.Lenis && window.gsap) {
  lenis = new Lenis({ duration: 1.15, smoothWheel: true });
  lenis.on('scroll', () => window.ScrollTrigger && ScrollTrigger.update());
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

// Anchor links go through Lenis when present so the corridor stays smooth.
document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener('click', (event) => {
    const target = document.querySelector(link.getAttribute('href'));
    if (!target) return;
    event.preventDefault();
    if (lenis) lenis.scrollTo(target, { offset: -64 });
    else target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    target.setAttribute('tabindex', '-1');
  });
});

if (!reducedMotion && window.gsap && window.ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  gsap.utils.toArray('.reveal').forEach((el) => {
    gsap.fromTo(el,
      { y: 34, opacity: 0 },
      {
        y: 0, opacity: 1, duration: 0.95, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 95%', once: true }
      });
  });
}

/* ---------- Work index preview ---------- */
const previewTitle = document.getElementById('previewTitle');
const previewNote = document.getElementById('previewNote');
const previewInner = document.querySelector('.work-preview-inner');

document.querySelectorAll('.work-row').forEach((row) => {
  const show = () => {
    if (!previewTitle || previewTitle.textContent === row.dataset.previewTitle) return;
    previewTitle.textContent = row.dataset.previewTitle;
    previewNote.textContent = row.dataset.previewNote;
    previewInner.classList.remove('swap');
    void previewInner.offsetWidth; // restart the small fade
    previewInner.classList.add('swap');
  };
  row.addEventListener('mouseenter', show);
  row.addEventListener('focus', show);
});

/* ---------- Matte 3D corridor (Three.js, code-built geometry only) ---------- */
async function initScene() {
  const canvas = document.getElementById('scene');
  if (!canvas) return;

  let THREE;
  try {
    THREE = await import('three');
  } catch (e) {
    canvas.remove(); // CSS arch fallback stays visible
    return;
  }

  const stage = canvas.parentElement;
  stage.classList.add('scene-ready');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 760 ? 1.5 : 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 1.6, 11.5);

  // Soft daylight only — matte surfaces, no specular shine.
  scene.add(new THREE.HemisphereLight(0xf5f1e8, 0x2a2723, 1.15));
  const sun = new THREE.DirectionalLight(0xfff2df, 2.4);
  sun.position.set(5, 8, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -7; sun.shadow.camera.right = 7;
  sun.shadow.camera.top = 7; sun.shadow.camera.bottom = -7;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xd8d2c4, 0.5);
  fill.position.set(-6, 3, 4);
  scene.add(fill);

  const palettes = {
    dark:  [0x3a3733, 0x4a4238, 0x8a4a2e, 0x2e3a33, 0x57504a],
    light: [0xcabfa8, 0xb7a88d, 0xa85b38, 0x5c6b5e, 0xd8cfbc]
  };
  const materials = palettes[root.dataset.theme === 'light' ? 'light' : 'dark'].map(
    (color) => new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0 })
  );

  const group = new THREE.Group();
  scene.add(group);

  // One arch frame: outer arch shape with an inner arch hole, extruded flat.
  function archGeometry(width, height, thickness, depth) {
    const r = width / 2;
    const straight = height - r;
    const shape = new THREE.Shape();
    shape.moveTo(-r, 0);
    shape.lineTo(-r, straight);
    shape.absarc(0, straight, r, Math.PI, 0, true);
    shape.lineTo(r, 0);
    shape.lineTo(-r, 0);

    const ir = r - thickness;
    const hole = new THREE.Path();
    hole.moveTo(-ir, 0);
    hole.lineTo(-ir, straight);
    hole.absarc(0, straight, ir, Math.PI, 0, true);
    hole.lineTo(ir, 0);
    hole.lineTo(-ir, 0);
    shape.holes.push(hole);

    return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 36 });
  }

  // Corridor of five receding arches — the four rooms and the door ahead.
  const arches = [];
  for (let i = 0; i < 5; i++) {
    const scale = 1 - i * 0.13;
    const mesh = new THREE.Mesh(
      archGeometry(4.6 * scale, 6.4 * scale, 0.55 * scale, 0.34),
      materials[i % materials.length]
    );
    mesh.position.set(0, -2.6, -i * 1.55);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.baseZ = mesh.position.z;
    mesh.userData.baseY = mesh.position.y;
    group.add(mesh);
    arches.push(mesh);
  }

  // Stepped plinth the corridor stands on.
  const steps = [[6.4, 0.34, 7.6, -2.78], [5.4, 0.3, 6.4, -2.48], [4.5, 0.28, 5.2, -2.2]];
  steps.forEach(([w, h, d, y], i) => {
    const step = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), materials[(i + 1) % materials.length]);
    step.position.set(0, y, -2.4);
    step.castShadow = true;
    step.receiveShadow = true;
    group.add(step);
  });

  // Ground shadow catcher.
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.ShadowMaterial({ opacity: 0.28 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -2.96;
  ground.receiveShadow = true;
  scene.add(ground);

  group.position.x = window.innerWidth < 760 ? 0.4 : 0.9;
  group.rotation.y = -0.32;

  function resize() {
    const w = stage.clientWidth || 1;
    const h = stage.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  // Recolour the clay when the theme flips.
  window.addEventListener('themechange', (event) => {
    const colors = palettes[event.detail === 'light' ? 'light' : 'dark'];
    materials.forEach((material, i) => material.color.setHex(colors[i % colors.length]));
  });

  // Mouse tilt (desktop only, very slight).
  let targetTiltX = 0, targetTiltY = 0, tiltX = 0, tiltY = 0;
  if (window.matchMedia('(pointer: fine)').matches && !reducedMotion) {
    window.addEventListener('pointermove', (event) => {
      targetTiltY = (event.clientX / window.innerWidth - 0.5) * 0.16;
      targetTiltX = (event.clientY / window.innerHeight - 0.5) * 0.08;
    }, { passive: true });
  }

  // Scroll opens the corridor: arches spread and the camera eases in.
  let scrollProgress = 0;
  if (!reducedMotion && window.gsap && window.ScrollTrigger) {
    gsap.to({ value: 0 }, {
      value: 1, ease: 'none',
      scrollTrigger: {
        trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.6,
        onUpdate: (self) => { scrollProgress = self.progress; }
      }
    });
  }

  // Pause rendering while the hero is off-screen.
  let visible = true;
  new IntersectionObserver((entries) => { visible = entries[0].isIntersecting; })
    .observe(document.querySelector('.hero'));

  const clock = new THREE.Clock();
  function frame() {
    requestAnimationFrame(frame);
    if (!visible && !reducedMotion) return;
    const t = clock.getElapsedTime();

    tiltX += (targetTiltX - tiltX) * 0.045;
    tiltY += (targetTiltY - tiltY) * 0.045;

    group.rotation.y = -0.32 + tiltY + (reducedMotion ? 0 : Math.sin(t * 0.22) * 0.045) + scrollProgress * 0.5;
    group.rotation.x = tiltX + scrollProgress * 0.06;
    group.position.y = reducedMotion ? 0 : Math.sin(t * 0.5) * 0.05;

    arches.forEach((arch, i) => {
      arch.position.z = arch.userData.baseZ - scrollProgress * i * 0.55;
      arch.position.y = arch.userData.baseY + scrollProgress * i * 0.1;
    });
    camera.position.z = 11.5 - scrollProgress * 2.2;
    camera.lookAt(0.4, 0.4, -1.5);

    renderer.render(scene, camera);
    if (reducedMotion) return; // one calm frame is enough
  }
  frame();
}

initScene();
