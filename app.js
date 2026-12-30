/* Ahnaf Shahriar — Four Rooms, One Desk
   Theme toggle, smooth scroll, reveals, work preview, matte 3D corridor. */

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Theme toggle ---------- */
const root = document.documentElement;
const toggle = document.getElementById('themeToggle');

function syncToggle() {
  const light = root.dataset.theme === 'light';
  toggle.setAttribute('aria-pressed', String(light));
  toggle.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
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
  gsap.utils.toArray('.reveal').forEach((el, i) => {
    const mode = i % 4;
    const from = mode === 0 ? { x: -56, opacity: 0 }
      : mode === 1 ? { x: 56, opacity: 0 }
      : mode === 2 ? { y: 52, opacity: 0, scale: 0.97 }
      : { y: -34, opacity: 0 };
    gsap.fromTo(el, from,
      {
        x: 0, y: 0, scale: 1, opacity: 1, duration: 1.05, ease: 'back.out(1.35)',
        scrollTrigger: { trigger: el, start: 'top 94%', once: true }
      });
  });
  // Header name entrance
  gsap.fromTo('.wordmark-text strong',
    { x: -26, opacity: 0, letterSpacing: '0.32em' },
    { x: 0, opacity: 1, letterSpacing: '0.14em', duration: 1.15, ease: 'back.out(1.6)', delay: 0.15 });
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

/* ---------- Walk the Four Rooms (Three.js, matte, scroll-driven) ----------
   Fixed canvas behind the content. Scrolling dollies the camera down a
   corridor of arch frames: entrance → Study → Studio → Lab → Shop → door.
   All geometry is code-built; every material is roughness 1, metalness 0. */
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
  const isMobile = window.innerWidth < 760;
  const sway = isMobile ? 0 : 1; // mobile: straight dolly, no x-sway

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);

  /* Theme-aware matte palette, keyed by role so a theme flip recolours all. */
  const palettes = {
    dark: {
      fog: 0x23261f, archA: 0x282a25, archB: 0x71685a, archC: 0xa59a86,
      clay: 0xa65f43, green: 0x2e4238, bone: 0xa59a86, plum: 0x3a2b4d,
      gold: 0x71685a, floor: 0x2b2e28, dust: 0xd8cfbc
    },
    light: {
      fog: 0xe9e3d7, archA: 0xcabfa8, archB: 0xb7a88d, archC: 0xd8cfbc,
      clay: 0xa85b38, green: 0x46594c, bone: 0xf0e9da, plum: 0x4a365e,
      gold: 0xc79a45, floor: 0xded4c2, dust: 0x8a7a5f
    }
  };
  const themeName = () => (root.dataset.theme === 'light' ? 'light' : 'dark');
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = grainCanvas.height = 256;
  const gctx = grainCanvas.getContext('2d');
  gctx.fillStyle = '#808080'; gctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    const v = 96 + Math.random() * 64;
    gctx.fillStyle = `rgb(${v},${v},${v})`;
    gctx.fillRect(Math.random() * 256, Math.random() * 256, 1.4, 1.4);
  }
  const grain = new THREE.CanvasTexture(grainCanvas);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.repeat.set(3, 3);
  const mats = {};
  Object.keys(palettes.dark).forEach((role) => {
    if (role === 'fog' || role === 'dust') return;
    mats[role] = new THREE.MeshStandardMaterial({
      color: palettes[themeName()][role], roughness: 1, metalness: 0, bumpMap: grain, bumpScale: 0.6
    });
  });
  scene.fog = new THREE.Fog(palettes[themeName()].fog, 16, 46);

  /* Soft daylight: hemisphere wash + one directional sun. No speculars. */
  const hemi = new THREE.HemisphereLight(0xf5f1e8, 0x2a2723, isMobile ? 1.55 : 1.2);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0dd, 2.05);
  sun.position.set(-9, 13, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -16; sun.shadow.camera.right = 16;
  sun.shadow.camera.top = 16; sun.shadow.camera.bottom = -16;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 60;
  sun.target.position.set(0, 0, -16);
  scene.add(sun, sun.target);

  const world = new THREE.Group();       // everything that tilts with the mouse
  scene.add(world);
  const camRig = new THREE.Group();      // camera parent for mouse tilt
  camRig.add(camera);
  scene.add(camRig);

  /* Shared geometry */
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const sphereGeo = new THREE.SphereGeometry(0.32, 24, 18);
  function archGeometry(width, height, thickness, depth) {
    const r = width / 2, straight = height - r;
    const shape = new THREE.Shape();
    shape.moveTo(-r, 0); shape.lineTo(-r, straight);
    shape.absarc(0, straight, r, Math.PI, 0, true);
    shape.lineTo(r, 0); shape.lineTo(-r, 0);
    const ir = r - thickness;
    const hole = new THREE.Path();
    hole.moveTo(-ir, 0); hole.lineTo(-ir, straight);
    hole.absarc(0, straight, ir, Math.PI, 0, true);
    hole.lineTo(ir, 0); hole.lineTo(-ir, 0);
    shape.holes.push(hole);
    return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 40 });
  }
  const archGeo = archGeometry(6.6, 8.6, 0.75, 0.55);
  const halfArchGeo = archGeometry(11, 13.5, 1.1, 0.7);

  function addMesh(geo, mat, x, y, z, parent = world) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  /* Corridor: entrance + four rooms + final door, spaced along -Z. */
  const roomZ = { entrance: 7, study: -1, studio: -10, lab: -19, shop: -28, door: -38 };
  const archMats = [mats.archA, mats.clay, mats.archB, mats.green, mats.archC, mats.clay];
  Object.values(roomZ).slice(1).forEach((z, i) => {
    addMesh(archGeo, archMats[i + 1], 0, -3.4, z);
  });

  /* Hero: one monumental matte arch sculpture on the right, quiet left
     negative space behind the name. Secondary forms: terracotta monolith,
     low sandstone slab, dark gallery back wall. */
  const heroArchGeo = archGeometry(9.5, 13, 1.35, 1.15);
  const heroArch = addMesh(heroArchGeo, mats.archB, isMobile ? 2.6 : 4.6, -4.4, 3.5);
  heroArch.rotation.y = -0.16;
  const monolith = addMesh(boxGeo, mats.clay, isMobile ? 5.4 : 8.6, -0.6, -1.5);
  monolith.scale.set(1.15, 7.6, 1.15); monolith.rotation.y = 0.32;
  const slab = addMesh(boxGeo, mats.archC, isMobile ? -5.2 : -8.4, -3.1, 0.5);
  slab.scale.set(3.4, 1.5, 0.9); slab.rotation.y = 0.2;
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), mats.archA);
  backWall.position.set(0, 6, -46); backWall.receiveShadow = true;
  world.add(backWall);

  /* Stepped plinth running the length of the corridor + floor. */
  const plinth = [
    [8.6, 0.5, 58, -3.75, mats.archA],
    [7.4, 0.45, 58, -3.32, mats.archB],
    [6.2, 0.4, 58, -2.95, mats.archC]
  ];
  plinth.forEach(([w, h, d, y, mat]) => {
    const step = addMesh(boxGeo, mat, 0, y, -15);
    step.scale.set(w, h, d);
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 110), mats.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -4.02, -15);
  floor.receiveShadow = true;
  world.add(floor);

  /* --- Room props (simple matte primitives, beside the walkway) --- */
  const animated = { posters: [], orbiters: null, bag: null, books: [] };

  // Study: desk block + leaning book slabs, bottle green.
  const study = new THREE.Group(); study.position.set(-3.9, -2.75, roomZ.study - 2.5); study.scale.setScalar(0.85); world.add(study);
  const desk = addMesh(boxGeo, mats.green, 0, 0.55, 0, study); desk.scale.set(2.4, 1.1, 1.1);
  const deskTop = addMesh(boxGeo, mats.bone, 0, 1.16, 0, study); deskTop.scale.set(2.6, 0.12, 1.3);
  const bookMats = [mats.clay, mats.green, mats.bone, mats.plum];
  const bookCount = isMobile ? 3 : 5;
  for (let i = 0; i < bookCount; i++) {
    const book = addMesh(boxGeo, bookMats[i % bookMats.length], -0.85 + i * 0.34, 1.62, 0, study);
    book.scale.set(0.26, 0.85 - (i % 3) * 0.1, 0.62);
    book.rotation.z = i === bookCount - 1 ? -0.22 : 0;
    animated.books.push(book);
  }

  // Studio: two poster planes that rotate toward the camera on scroll.
  const posterGeo = new THREE.BoxGeometry(1.7, 2.3, 0.08);
  (isMobile ? [[4.6, roomZ.studio - 1.5, mats.clay]] : [[3.9, roomZ.studio - 1.5, mats.clay], [-3.9, roomZ.studio - 5, mats.bone]]).forEach(([x, z, mat]) => {
    const poster = addMesh(posterGeo, mat, x, -0.7, z);
    poster.userData.side = Math.sign(x);
    animated.posters.push(poster);
    const easel = addMesh(boxGeo, mats.archA, x, -2.35, z);
    easel.scale.set(0.14, 1.3, 0.14);
  });

  // Lab: three spheres orbiting a central block, angle scrubbed by scroll.
  const lab = new THREE.Group(); lab.position.set(3.8, -1.15, roomZ.lab - 2.5); lab.scale.setScalar(0.85); world.add(lab);
  const core = addMesh(boxGeo, mats.green, 0, 0, 0, lab); core.scale.set(1.05, 1.05, 1.05);
  core.rotation.set(0.4, 0.6, 0.15);
  const orbit = new THREE.Group(); lab.add(orbit);
  [mats.clay, mats.bone, mats.gold].forEach((mat, i) => {
    const a = (i / 3) * Math.PI * 2;
    addMesh(sphereGeo, mat, Math.cos(a) * 1.55, Math.sin(a * 2) * 0.35, Math.sin(a) * 1.55, orbit);
  });
  const labStand = addMesh(boxGeo, mats.archA, 0, -1.25, 0, lab); labStand.scale.set(0.16, 1.5, 0.16);
  animated.orbiters = orbit; animated.core = core;

  // Shop: bag silhouette (box + torus handle) on a small plinth, clay + plum.
  const shop = new THREE.Group(); shop.position.set(-3.8, -2.75, roomZ.shop - 2.5); shop.scale.setScalar(0.9); world.add(shop);
  const shopPlinth = addMesh(boxGeo, mats.plum, 0, 0.4, 0, shop); shopPlinth.scale.set(1.9, 0.8, 1.5);
  const bag = new THREE.Group(); bag.position.y = 0.8; shop.add(bag);
  const bagBody = addMesh(boxGeo, mats.clay, 0, 0.75, 0, bag); bagBody.scale.set(1.25, 1.5, 0.55);
  const handle = addMesh(new THREE.TorusGeometry(0.42, 0.07, 12, 28, Math.PI), mats.gold, 0, 1.5, 0, bag);
  handle.rotation.z = 0;
  animated.bag = bag;

  // Final door: a bone slab glowing matte inside the last arch.
  const doorSlab = addMesh(boxGeo, mats.bone, 0, -0.4, roomZ.door - 1.6);
  doorSlab.scale.set(2.5, 4.7, 0.3);

  /* Faint dust, opacity follows scroll velocity (desktop only). */
  let dust = null, dustMat = null;
  if (!isMobile) {
    const count = 320;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 11;
      pos[i * 3 + 1] = -3 + Math.random() * 8;
      pos[i * 3 + 2] = 12 - Math.random() * 54;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    dustMat = new THREE.PointsMaterial({
      color: palettes[themeName()].dust, size: 0.055, transparent: true, opacity: 0, depthWrite: false
    });
    dust = new THREE.Points(dustGeo, dustMat);
    world.add(dust);
  }

  /* Camera journey: gentle S-curve down the corridor, lookAt ahead. */
  const camCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(isMobile ? -0.6 : -2.4, 1.9, isMobile ? 15.5 : 19.5),
    new THREE.Vector3(-0.7 * sway, 1.6, 9),
    new THREE.Vector3(0.9 * sway, 1.5, 0),
    new THREE.Vector3(-0.9 * sway, 1.6, -9),
    new THREE.Vector3(0.8 * sway, 1.5, -18),
    new THREE.Vector3(-0.7 * sway, 1.6, -27),
    new THREE.Vector3(0, 1.7, -29.5)
  ]);
  const lookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(isMobile ? 0.8 : 2.0, 0.7, -4),
    new THREE.Vector3(0.5 * sway, 0.4, -8),
    new THREE.Vector3(-0.6 * sway, 0.3, -13),
    new THREE.Vector3(0.7 * sway, 0.4, -22),
    new THREE.Vector3(-0.6 * sway, 0.4, -31),
    new THREE.Vector3(0.4 * sway, 0.5, -38),
    new THREE.Vector3(0, 0.6, -40)
  ]);

  /* Journey state, scrubbed by ScrollTrigger segments per section. */
  const journey = { pos: 0, fade: 1, fov: 42 };
  const readFade = window.innerWidth <= 760 ? 0.3 : 0.04; // phone: keep 3D movement visible behind text
  let scrollVelocity = 0;

  if (!reducedMotion && window.gsap && window.ScrollTrigger) {
    /* One master scrubbed timeline across the whole page. Segment weights
       approximate section lengths, so the camera reaches each room as its
       section arrives: hero→entrance, about→Study, rooms→Studio/Lab/Shop,
       work→fade back, long drift, contact→final door. */
    gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 0.7,
        onUpdate: (self) => { scrollVelocity = Math.min(1, Math.abs(self.getVelocity()) / 2600); }
      }
    })
      .to(journey, { pos: 0.16, fov: 50, duration: 0.85 })            // hero: approach entrance
      .to(journey, { pos: 0.34, fov: 46, duration: 1.05 })          // about: through Study
      .to(journey, { pos: 0.64, fov: 52, duration: 0.9 })          // rooms: Studio, Lab, Shop
      .to(journey, { pos: 0.76, fade: readFade, fov: 44, duration: 0.4 }) // work: fade for reading
      .to(journey, { pos: 0.9, duration: 4.5 })                    // experience → achievements drift
      .to(journey, { pos: 1, fade: 0.35, fov: 42, duration: 1 });  // contact: final door
  } else if (!reducedMotion) {
    // No GSAP: plain scroll fraction still walks the corridor.
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      journey.pos = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      journey.fade = journey.pos > 0.42 && journey.pos < 0.88 ? readFade : 0.6;
      journey.fov = 42 + Math.sin(journey.pos * Math.PI) * 8;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* Mouse tilt on the camera rig, lerped and small. */
  let targetTiltX = 0, targetTiltY = 0, tiltX = 0, tiltY = 0;
  if (!reducedMotion && window.matchMedia('(pointer: fine)').matches) {
    window.addEventListener('pointermove', (event) => {
      targetTiltY = (event.clientX / window.innerWidth - 0.5) * 0.07;
      targetTiltX = (event.clientY / window.innerHeight - 0.5) * 0.04;
    }, { passive: true });
  }

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    dirty = true;
  }

  /* Recolour everything when the theme flips. */
  window.addEventListener('themechange', () => {
    const p = palettes[themeName()];
    Object.keys(mats).forEach((role) => mats[role].color.setHex(p[role]));
    scene.fog.color.setHex(p.fog);
    if (dustMat) dustMat.color.setHex(p.dust);
    dirty = true;
  });

  const camPos = new THREE.Vector3(), lookPos = new THREE.Vector3();
  let dirty = true, lastKey = '';

  function render() {
    const p = journey.pos;
    camCurve.getPoint(p, camPos);
    lookCurve.getPoint(p, lookPos);
    camera.position.copy(camPos);
    camera.lookAt(lookPos);
    if (Math.abs(camera.fov - (journey.fov + (isMobile ? 14 : 0))) > 0.01) {
      camera.fov = journey.fov + (isMobile ? 14 : 0);
      camera.updateProjectionMatrix();
    }

    /* Props react to journey progress, not wall-clock time. */
    const local = (a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
    animated.posters.forEach((poster) => {
      const t = local(0.3, 0.52);
      poster.rotation.y = poster.userData.side * (0.85 - t * 0.85);
    });
    if (animated.orbiters) {
      animated.orbiters.rotation.y = p * Math.PI * 5;
      animated.orbiters.rotation.x = Math.sin(p * Math.PI * 3) * 0.35;
      animated.core.rotation.y = 0.6 + p * Math.PI * 2;
    }
    if (animated.bag) {
      animated.bag.rotation.y = -0.5 + local(0.5, 0.72) * 1.1;
      animated.bag.position.y = 0.8 + Math.sin(local(0.5, 0.72) * Math.PI) * 0.22;
    }
    animated.books.forEach((book, i) => {
      book.position.y = 1.62 + Math.sin(local(0.1, 0.34) * Math.PI + i * 0.5) * 0.05;
    });

    stage.style.opacity = String(journey.fade);
    if (dustMat) dustMat.opacity = Math.min(0.3, scrollVelocity * 0.3);

    renderer.render(scene, camera);
  }

  function tick() {
    tiltX += (targetTiltX - tiltX) * 0.05;
    tiltY += (targetTiltY - tiltY) * 0.05;
    camRig.rotation.y = tiltY;
    camRig.rotation.x = tiltX;
    scrollVelocity *= 0.92; // dust settles after scrolling stops

    // Skip frames when nothing visible has changed.
    const key = [journey.pos, journey.fade, journey.fov, tiltX, tiltY, scrollVelocity]
      .map((v) => v.toFixed(4)).join('|');
    if (!dirty && key === lastKey) return;
    lastKey = key; dirty = false;
    render();
  }

  resize();
  window.addEventListener('resize', resize);
  stage.classList.add('scene-ready');

  if (reducedMotion) {
    render(); // one calm vista frame; theme/resize re-render via dirty flag
    window.addEventListener('themechange', render);
    window.addEventListener('resize', render);
  } else if (window.gsap) {
    gsap.ticker.add(tick);
    // Performance review: pause the 3D ticker while the tab is hidden.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) gsap.ticker.remove(tick);
      else { dirty = true; gsap.ticker.add(tick); }
    });
  } else {
    (function loop() { requestAnimationFrame(loop); tick(); })();
  }
}

initScene();

// Header condenses slightly after scrolling.
(() => {
  const header = document.querySelector('.site-header');
  if (!header) return;
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 40);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();

/* Room index active state */
(function(){
  const links=[...document.querySelectorAll('.room-index a[data-room]')];
  const cards=[...document.querySelectorAll('[data-room-card]')];
  if(!links.length) return;
  const setActive=name=>links.forEach(l=>{const on=l.dataset.room===name;l.classList.toggle('is-active',on);if(on)l.setAttribute('aria-current','true');else l.removeAttribute('aria-current');});
  links.forEach(l=>l.addEventListener('click',()=>setActive(l.dataset.room)));
  if('IntersectionObserver' in window && cards.length){
    const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)setActive(e.target.dataset.roomCard);}),{rootMargin:'-40% 0px -50% 0px'});
    cards.forEach(c=>io.observe(c));
  }
})();
