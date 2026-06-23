const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

const progressBar = $('.scroll-progress span');
const scrollFloaters = $$('.scroll-float');
let latestScrollY = scrollY;
let tickingScrollMotion = false;

function updateScrollMotion() {
  const maxScroll = Math.max(document.documentElement.scrollHeight - innerHeight, 1);
  if (progressBar) progressBar.style.width = `${(latestScrollY / maxScroll) * 100}%`;
  scrollFloaters.forEach(el => {
    const speed = Number(el.dataset.speed || 0);
    const rect = el.getBoundingClientRect();
    const centerOffset = rect.top + rect.height / 2 - innerHeight / 2;
    el.style.setProperty('--scroll-y', `${centerOffset * speed}px`);
  });
  tickingScrollMotion = false;
}

function requestScrollMotion() {
  latestScrollY = scrollY;
  if (tickingScrollMotion) return;
  tickingScrollMotion = true;
  requestAnimationFrame(updateScrollMotion);
}
updateScrollMotion();
requestScrollMotion();
window.addEventListener('load', updateScrollMotion);
window.addEventListener('resize', requestScrollMotion);
window.addEventListener('scroll', requestScrollMotion, {passive:true});

// Cinematic loader
const loader = $('.loader');
const loaderBar = $('.loader__track span');
const loaderCount = $('.loader__meta strong');
requestAnimationFrame(() => {
  loaderBar.style.width = '100%';
  loaderBar.style.transition = 'width .45s cubic-bezier(.2,.8,.2,1)';
  loaderCount.textContent = '100';
  setTimeout(() => loader.classList.add('done'), 520);
});

// Custom cursor and magnetic interactive elements
const dot = $('.cursor--dot');
const ring = $('.cursor--ring');
let mouseX = innerWidth / 2, mouseY = innerHeight / 2, ringX = mouseX, ringY = mouseY;
window.addEventListener('mousemove', (event) => {
  mouseX = event.clientX;
  mouseY = event.clientY;
  dot.style.transform = `translate(${mouseX}px, ${mouseY}px) translate(-50%, -50%)`;
});
function moveCursor() {
  ringX += (mouseX - ringX) * .14;
  ringY += (mouseY - ringY) * .14;
  ring.style.transform = `translate(${ringX}px, ${ringY}px) translate(-50%, -50%)`;
  requestAnimationFrame(moveCursor);
}
if (matchMedia('(pointer: fine)').matches && innerWidth > 900) moveCursor();
$$('a, button, input, textarea, select').forEach(el => {
  el.addEventListener('mouseenter', () => ring.classList.add('active'));
  el.addEventListener('mouseleave', () => ring.classList.remove('active'));
});
if (matchMedia('(pointer: fine)').matches && innerWidth > 900) $$('.magnetic').forEach(el => {
  el.addEventListener('mousemove', e => {
    const rect = el.getBoundingClientRect();
    el.style.transform = `translate(${(e.clientX - rect.left - rect.width / 2) * .16}px, ${(e.clientY - rect.top - rect.height / 2) * .16}px)`;
  });
  el.addEventListener('mouseleave', () => el.style.transform = 'translate(0,0)');
});

// External Three.js scene: dimensional metal sculpture, orbit rings, and particles.
const canvas = $('#particles');
async function createThreeScene() {
  try {
    const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js');
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, .1, 100);
    camera.position.set(0, 0, 8);
    const renderer = new THREE.WebGLRenderer({canvas, alpha: true, antialias: innerWidth > 900, powerPreference: 'high-performance'});
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.15));
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const sculpture = new THREE.Group();
    sculpture.position.x = innerWidth > 760 ? 2.9 : .25;
    sculpture.scale.setScalar(innerWidth > 760 ? .9 : .62);
    scene.add(sculpture);
    const wine = new THREE.MeshStandardMaterial({
      color: 0x6e1732, metalness: .62, roughness: .24,
      emissive: 0x21040c, emissiveIntensity: .16
    });
    const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(1.28, .38, 84, 14, 2, 3), wine);
    sculpture.add(knot);

    const ringMaterial = new THREE.MeshStandardMaterial({color: 0x1f5f7a, metalness: .78, roughness: .25});
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(2.15, .025, 6, 72), ringMaterial);
    const ringB = ringA.clone();
    ringA.rotation.x = 1.15; ringA.rotation.z = .3;
    ringB.rotation.y = 1.15; ringB.rotation.z = -.6;
    sculpture.add(ringA, ringB);

    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.5, 1), new THREE.MeshStandardMaterial({
      color: 0xf6eee8, metalness: .2, roughness: .18
    }));
    sculpture.add(core);

    const particleGeometry = new THREE.BufferGeometry();
    const particleCount = innerWidth < 700 ? 24 : 55;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < positions.length; i += 3) {
      positions[i] = (Math.random() - .5) * 11;
      positions[i + 1] = (Math.random() - .5) * 7;
      positions[i + 2] = (Math.random() - .5) * 5;
    }
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const points = new THREE.Points(particleGeometry, new THREE.PointsMaterial({color: 0x1f5f7a, size: .025, transparent: true, opacity: .5}));
    scene.add(points);

    scene.add(new THREE.HemisphereLight(0xfff8f1, 0x3d0716, 2.4));
    const key = new THREE.PointLight(0xffdfd6, 34, 18); key.position.set(4, 3, 5); scene.add(key);
    const rim = new THREE.PointLight(0x1f5f7a, 42, 16); rim.position.set(-4, -2, 3); scene.add(rim);

    function resizeThree() {
      const rect = canvas.getBoundingClientRect();
      renderer.setSize(rect.width, rect.height, false);
      camera.aspect = rect.width / Math.max(rect.height, 1);
      camera.updateProjectionMatrix();
    }
    resizeThree(); window.addEventListener('resize', resizeThree);
    const clock = new THREE.Clock();
    let sceneVisible = true;
    let animationFrame = 0;
    function renderThree() {
      if (!sceneVisible || document.hidden) return;
      const time = clock.getElapsedTime();
      sculpture.rotation.y += ((mouseX / innerWidth - .5) * .7 - sculpture.rotation.y) * .035;
      sculpture.rotation.x += ((mouseY / innerHeight - .5) * .35 - sculpture.rotation.x) * .035;
      sculpture.position.y = Math.sin(time * .8) * .13;
      knot.rotation.z = time * .12; ringA.rotation.z += .002; ringB.rotation.x -= .0015;
      points.rotation.y = time * .018;
      renderer.render(scene, camera);
      animationFrame = requestAnimationFrame(renderThree);
    }
    const sceneObserver = new IntersectionObserver(([entry]) => {
      sceneVisible = entry.isIntersecting;
      if (sceneVisible && !animationFrame) {
        clock.start();
        renderThree();
      } else if (!sceneVisible) {
        cancelAnimationFrame(animationFrame);
        animationFrame = 0;
      }
    }, {rootMargin: '80px'});
    sceneObserver.observe($('.hero'));
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && sceneVisible && !animationFrame) renderThree();
      if (document.hidden) { cancelAnimationFrame(animationFrame); animationFrame = 0; }
    });
    renderThree();
  } catch (error) {
    canvas.classList.add('three-fallback');
    console.warn('Three.js scene unavailable; showing the CSS fallback.', error);
  }
}
createThreeScene();

// Reveal sections, animate skill meters and counters.
const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('visible');
    entry.target.classList.add('in-view');
    if (entry.target.classList.contains('stats')) animateStats();
    revealObserver.unobserve(entry.target);
  });
}, {threshold: .14});
$$('.reveal').forEach((el, index) => {
  el.style.transitionDelay = `${Math.min(index % 4, 3) * 70}ms`;
  revealObserver.observe(el);
});
$$('.project, .service-card, .quote-grid blockquote').forEach(el => revealObserver.observe(el));
setTimeout(() => {
  $$('.reveal').forEach(el => {
    if (el.getBoundingClientRect().top < innerHeight * .92) el.classList.add('visible', 'in-view');
  });
}, 120);

let statsAnimated = false;
function animateStats() {
  if (statsAnimated) return;
  statsAnimated = true;
  $$('[data-count]').forEach(el => {
    const target = Number(el.dataset.count); const start = performance.now();
    function tick(now) {
      const amount = Math.min((now - start) / 1300, 1);
      el.textContent = Math.floor(target * (1 - Math.pow(1 - amount, 3))) + (el.dataset.suffix || '');
      if (amount < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
}

// Pointer-responsive 3D cards.
if (matchMedia('(pointer: fine)').matches && innerWidth > 900) $$('.tilt').forEach(card => {
  card.addEventListener('mousemove', e => {
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width; const y = (e.clientY - r.top) / r.height;
    card.style.setProperty('--mx', `${x * 100}%`); card.style.setProperty('--my', `${y * 100}%`);
    card.style.transform = `perspective(900px) rotateX(${(y - .5) * -7}deg) rotateY(${(x - .5) * 7}deg)`;
  });
  card.addEventListener('mouseleave', () => card.style.transform = 'perspective(900px) rotateX(0) rotateY(0)');
});

// Hero orbit parallax, active navigation, and timeline progress.
const orbit = $('.hero-orbit');
window.addEventListener('mousemove', e => {
  if (innerWidth > 760) orbit.style.margin = `${(e.clientY / innerHeight - .5) * 18}px ${(e.clientX / innerWidth - .5) * 25}px 0 0`;
});
const sections = $$('main section[id]');
const navLinks = $$('.nav-links a');
const timeline = $('.timeline'); const timelineFill = $('.timeline-line i');
window.addEventListener('scroll', () => {
  let current = 'home';
  sections.forEach(section => { if (scrollY >= section.offsetTop - 220) current = section.id; });
  navLinks.forEach(link => link.classList.toggle('active', link.getAttribute('href') === `#${current}`));
  if (timeline) {
    const rect = timeline.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (innerHeight * .55 - rect.top) / rect.height));
    timelineFill.style.height = `${pct * 100}%`;
  }
}, {passive:true});

// Mobile navigation.
const menuButton = $('.menu-toggle'); const menu = $('.nav-links');
menuButton.addEventListener('click', () => {
  const open = menu.classList.toggle('open'); menuButton.classList.toggle('open', open);
  menuButton.setAttribute('aria-expanded', open); menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
});
navLinks.forEach(link => link.addEventListener('click', () => { menu.classList.remove('open'); menuButton.classList.remove('open'); menuButton.setAttribute('aria-expanded', 'false'); }));

// Local success state for the static contact form.
$('#contactForm').addEventListener('submit', event => {
  event.preventDefault();
  $('.form-success').classList.add('show');
  setTimeout(() => { $('.form-success').classList.remove('show'); event.target.reset(); }, 3500);
});
$('#year').textContent = new Date().getFullYear();
