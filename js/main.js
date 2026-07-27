(function () {
  const state = {
    handOpenness: 0.5,
    handDetected: false,
    handX: 0,
    handY: 0,
    fingerCount: 0,
    spinMode: false,
    lastHandTime: 0,
    ready: false
  };

  function mapSpread(openness) {
    return 0.85 + openness * 1.95;
  }

  const DISPERSION_MODES = ['radial', 'vortex', 'wind', 'gravity', 'implode'];

  function getDispersionMode(fingerCount) {
    const idx = Math.max(0, Math.min(4, fingerCount));
    return DISPERSION_MODES[idx];
  }

  function mapDispersionAmount(openness) {
    return Math.max(0, Math.min(1, (openness - 0.35) / 0.45));
  }

  function initScene() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x080818);
    scene.fog = new THREE.FogExp2(0x080818, 0.025);

    const camera = new THREE.PerspectiveCamera(
      60, window.innerWidth / window.innerHeight, 0.1, 100
    );
    camera.position.set(0, 0.5, 8);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    document.getElementById('container').appendChild(renderer.domElement);

    return { scene, camera, renderer };
  }

  function initStars(scene) {
    const count = 2000;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 80;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 80;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 80 - 20;
      const shade = 0.2 + Math.random() * 0.3;
      colors[i * 3] = shade;
      colors[i * 3 + 1] = shade;
      colors[i * 3 + 2] = shade + Math.random() * 0.1;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.06,
      vertexColors: true,
      transparent: true,
      opacity: 0.6,
      sizeAttenuation: true
    });
    const stars = new THREE.Points(geo, mat);
    scene.add(stars);
    return stars;
  }

  const { scene, camera, renderer } = initScene();
  const stars = initStars(scene);
  const particleSystem = new ParticleSystem(scene);
  const ui = new UIController(particleSystem);

  const handGesture = new HandGesture((openness, detected, error, handX, handY, fingerCount, spinMode, debug) => {
    state.handOpenness = openness;
    state.handDetected = detected;
    state.handX = handX;
    state.handY = handY;
    state.fingerCount = fingerCount;
    state.spinMode = spinMode;
    if (detected) state.lastHandTime = performance.now();
    ui.updateGesture(openness, detected, error, fingerCount, spinMode, debug);
  });

  function animate(time) {
    requestAnimationFrame(animate);

    const t = time * 0.001;

    if (state.handDetected) {
      const spread = mapSpread(state.handOpenness);
      particleSystem.setSpread(spread);
      particleSystem.setHandActive(true);
      particleSystem.setHandRotation(-state.handY * 1.0, -state.handX * 2.0);
      particleSystem.setSpinMode(state.spinMode);

      const mode = getDispersionMode(state.fingerCount);
      particleSystem.setDispersionMode(mode);

      const amount = mapDispersionAmount(state.handOpenness);
      particleSystem.setDispersionAmount(amount);

      ui.updateDispersionMode(mode, amount);
    } else if (performance.now() - state.lastHandTime > 2000) {
      particleSystem.setSpread(1.0);
      particleSystem.setHandActive(false);
      particleSystem.setSpinMode(false);
      particleSystem.setDispersionAmount(0);
    }

    particleSystem.update(t);
    stars.rotation.y = t * 0.005;

    renderer.render(scene, camera);
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const loadingEl = document.getElementById('loading-overlay');
  const readyCheck = setInterval(() => {
    if (handGesture.ready) {
      clearInterval(readyCheck);
      loadingEl.classList.add('hidden');
      setTimeout(() => { loadingEl.style.display = 'none'; }, 800);
      state.ready = true;
    }
  }, 200);

  setTimeout(() => {
    if (!state.ready) {
      clearInterval(readyCheck);
      loadingEl.classList.add('hidden');
      setTimeout(() => { loadingEl.style.display = 'none'; }, 800);
      state.ready = true;
    }
  }, 15000);

  animate(0);
})();
