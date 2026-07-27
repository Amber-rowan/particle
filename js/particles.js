class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.count = 12000;
    this.glowCount = 8000;
    this.pattern = 'sphere';
    this.colorA = new THREE.Color('#4488ff');
    this.colorB = new THREE.Color('#ff4488');
    this.spread = 1.0;
    this.targetSpread = 1.0;
    this.userParticleSize = 0.045;

    this.handActive = false;
    this.handRotX = 0;
    this.handRotY = 0;
    this.rotBlend = 0;

    this.spinMode = false;
    this.spinAngle = 0;

    this.dispersionMode = 'radial';
    this.dispersionAmount = 0;
    this.targetDispersion = 0;
    this.windDir = 0;

    this._init();
  }

  _init() {
    this._createTexture();
    this._createGeometry();
    this._generatePattern();
    this._createPoints();
    this._createGlowLayer();
    this._calcDelays();
    this._generateTargetPositions();
  }

  _createTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const cx = 64, cy = 64;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.98)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.35)');
    g.addColorStop(0.72, 'rgba(255,255,255,0.06)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    this.texture = new THREE.CanvasTexture(canvas);
  }

  _createGeometry() {
    this.positions = new Float32Array(this.count * 3);
    this.basePositions = new Float32Array(this.count * 3);
    this.targetPositions = new Float32Array(this.count * 3);
    this.colors = new Float32Array(this.count * 3);
    this.phases = new Float32Array(this.count);
    this.magnitudes = new Float32Array(this.count);
    this.delays = new Float32Array(this.count);
    this.dispersionPhases = new Float32Array(this.count);
    this.groups = new Uint8Array(this.count);

    this.noiseSeed = new Float32Array(this.count * 3);
    this.prevPositions = new Float32Array(this.count * 3);
    this.particleSpeeds = new Float32Array(this.count);

    for (let i = 0; i < this.count; i++) {
      this.phases[i] = Math.random() * Math.PI * 2;
      this.magnitudes[i] = 0.5 + Math.random() * 0.5;
      this.dispersionPhases[i] = 0;
      const i3 = i * 3;
      this.noiseSeed[i3] = Math.random() * 100;
      this.noiseSeed[i3 + 1] = Math.random() * 100;
      this.noiseSeed[i3 + 2] = Math.random() * 100;
      this.prevPositions[i3] = 0;
      this.prevPositions[i3 + 1] = 0;
      this.prevPositions[i3 + 2] = 0;
      this.particleSpeeds[i] = 0;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
  }

  _calcDelays() {
    let maxDist = 0.001;
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      const d = Math.sqrt(
        this.basePositions[i3] ** 2 +
        this.basePositions[i3 + 1] ** 2 +
        this.basePositions[i3 + 2] ** 2
      );
      if (d > maxDist) maxDist = d;
    }
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      const d = Math.sqrt(
        this.basePositions[i3] ** 2 +
        this.basePositions[i3 + 1] ** 2 +
        this.basePositions[i3 + 2] ** 2
      );
      this.delays[i] = Math.max(0, Math.min(0.95, 1 - d / maxDist + (Math.random() - 0.5) * 0.12));
    }
  }

  _generateTargetPositions() {
    const gen = {
      radial: () => this._targetRadial(),
      vortex: () => this._targetVortex(),
      wind: () => this._targetWind(),
      gravity: () => this._targetGravity(),
      implode: () => this._targetImplode()
    };
    (gen[this.dispersionMode] || gen.radial)();
  }

  _targetRadial() {
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      const x = this.basePositions[i3];
      const y = this.basePositions[i3 + 1];
      const z = this.basePositions[i3 + 2];
      const d = Math.sqrt(x * x + y * y + z * z) || 0.001;
      const s = 3 + Math.random() * 3;
      const turbX = (Math.random() - 0.5) * 0.6;
      const turbY = (Math.random() - 0.5) * 0.6;
      const turbZ = (Math.random() - 0.5) * 0.6;
      this.targetPositions[i3] = x + (x / d) * s + (x / d) * turbX * s * 0.3;
      this.targetPositions[i3 + 1] = y + (y / d) * s + (y / d) * turbY * s * 0.3;
      this.targetPositions[i3 + 2] = z + (z / d) * s + (z / d) * turbZ * s * 0.3;
    }
  }

  _targetVortex() {
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      const x = this.basePositions[i3];
      const y = this.basePositions[i3 + 1];
      const z = this.basePositions[i3 + 2];
      const rad = Math.sqrt(x * x + z * z) + 1.5;
      const heightOffset = y * 0.8;
      const ang = Math.atan2(z, x) + 3 + heightOffset * 0.5 + (Math.random() - 0.5) * 0.4;
      const turbR = 0.3 + Math.random() * 0.8;
      const rOut = rad + turbR;
      this.targetPositions[i3] = rOut * Math.cos(ang) + (Math.random() - 0.5) * 0.4;
      this.targetPositions[i3 + 1] = y + (Math.random() - 0.5) * 2.5;
      this.targetPositions[i3 + 2] = rOut * Math.sin(ang) + (Math.random() - 0.5) * 0.4;
    }
  }

  _targetWind() {
    const dx = Math.cos(this.windDir);
    const dz = Math.sin(this.windDir);
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      const s = 4 + Math.random() * 3;
      const turb = (Math.random() - 0.5) * 1.5;
      const up = Math.abs(this.basePositions[i3 + 1]) * 0.3;
      this.targetPositions[i3] = this.basePositions[i3] + dx * s + turb;
      this.targetPositions[i3 + 1] = this.basePositions[i3 + 1] + up + (Math.random() - 0.5) * 1.2;
      this.targetPositions[i3 + 2] = this.basePositions[i3 + 2] + dz * s + turb + (Math.random() - 0.5) * 1.5;
    }
  }

  _targetGravity() {
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      const x = this.basePositions[i3];
      const z = this.basePositions[i3 + 2];
      const rad = Math.sqrt(x * x + z * z) || 0.001;
      const swirl = Math.atan2(z, x) + 0.5;
      const swirlAmt = Math.min(2, 3 / (rad + 0.5));
      const fall = -2 - Math.random() * 4;
      this.targetPositions[i3] = x + Math.cos(swirl) * swirlAmt + (Math.random() - 0.5) * 1.5;
      this.targetPositions[i3 + 1] = this.basePositions[i3 + 1] + fall;
      this.targetPositions[i3 + 2] = z + Math.sin(swirl) * swirlAmt + (Math.random() - 0.5) * 1.5;
    }
  }

  _targetImplode() {
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      const x = this.basePositions[i3];
      const y = this.basePositions[i3 + 1];
      const z = this.basePositions[i3 + 2];
      const d = Math.sqrt(x * x + y * y + z * z) || 0.001;
      const orbitX = (Math.random() - 0.5) * 0.3;
      const orbitZ = (Math.random() - 0.5) * 0.3;
      this.targetPositions[i3] = x * 0.03 + orbitX + (x / d) * 0.1;
      this.targetPositions[i3 + 1] = y * 0.03 + (Math.random() - 0.5) * 0.15;
      this.targetPositions[i3 + 2] = z * 0.03 + orbitZ + (z / d) * 0.1;
    }
  }

  _generatePattern() {
    const gens = {
      sphere: () => this._genSphere(),
      saturn: () => this._genSaturn(),
      galaxy: () => this._genGalaxy(),
      butterfly: () => this._genButterfly(),
      dna: () => this._genDNA(),
      fireworks: () => this._genFireworks(),
      mobius: () => this._genMobius(),
      silhouette: () => this._genSilhouette()
    };
    (gens[this.pattern] || gens.sphere)();
    this._updateColors();
    this._calcDelays();
    this._generateTargetPositions();
  }

  _genSphere() {
    for (let i = 0; i < this.count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 3 + (Math.random() - 0.5) * 0.3;
      const i3 = i * 3;
      this.basePositions[i3] = r * Math.sin(phi) * Math.cos(theta);
      this.basePositions[i3 + 1] = r * Math.cos(phi);
      this.basePositions[i3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      this.groups[i] = 0;
    }
  }

  _genSaturn() {
    const bodyN = Math.floor(this.count * 0.5);
    let idx = 0;
    for (; idx < bodyN; idx++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 1.8 + (Math.random() - 0.5) * 0.25;
      const i3 = idx * 3;
      this.basePositions[i3] = r * Math.sin(phi) * Math.cos(theta);
      this.basePositions[i3 + 1] = r * Math.cos(phi) * 0.85;
      this.basePositions[i3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      this.groups[idx] = 0;
    }
    const tilt = 0.45;
    const inner = 2.6, outer = 4.8;
    for (; idx < this.count; idx++) {
      const angle = Math.random() * Math.PI * 2;
      const rad = inner + Math.random() * (outer - inner);
      const thick = 0.06 + (1 - (rad - inner) / (outer - inner)) * 0.08;
      const i3 = idx * 3;
      const x = rad * Math.cos(angle);
      const y = (Math.random() - 0.5) * thick;
      const z = rad * Math.sin(angle);
      this.basePositions[i3] = x;
      this.basePositions[i3 + 1] = y + z * Math.sin(tilt);
      this.basePositions[i3 + 2] = z * Math.cos(tilt);
      this.groups[idx] = 1;
    }
  }

  _genGalaxy() {
    const arms = 4;
    for (let i = 0; i < this.count; i++) {
      const arm = Math.floor(Math.random() * arms);
      const radius = Math.pow(Math.random(), 0.55) * 5;
      const angle = (arm / arms) * Math.PI * 2 + radius * 1.8;
      const spread = 0.08 + (1 - radius / 5) * 0.4;
      const i3 = i * 3;
      this.basePositions[i3] = Math.cos(angle) * radius + (Math.random() - 0.5) * spread;
      this.basePositions[i3 + 1] = (Math.random() - 0.5) * spread * 0.5;
      this.basePositions[i3 + 2] = Math.sin(angle) * radius + (Math.random() - 0.5) * spread;
      this.groups[i] = 0;
    }
  }

  _genButterfly() {
    for (let i = 0; i < this.count; i++) {
      const t = Math.random() * Math.PI * 2;
      const ec = Math.exp(Math.cos(t));
      const st = Math.sin(t / 12);
      const r = ec - 2 * Math.cos(4 * t) + Math.pow(st, 5);
      const sc = 0.3;
      const x = r * Math.sin(t) * sc;
      const z = r * Math.cos(t) * sc;
      const wingSpread = 0.4 + (1 - Math.abs(z) / 2) * 0.4;
      const y = (Math.random() - 0.5) * wingSpread;
      const i3 = i * 3;
      this.basePositions[i3] = x;
      this.basePositions[i3 + 1] = y;
      this.basePositions[i3 + 2] = z;
      this.groups[i] = x >= 0 ? 0 : 1;
    }
  }

  _genDNA() {
    const height = 7;
    const turns = 4.5;
    for (let i = 0; i < this.count; i++) {
      const t = Math.random() * Math.PI * 2 * turns;
      const strand = Math.random() > 0.5 ? 1 : -1;
      const r = 1.6;
      const i3 = i * 3;
      this.basePositions[i3] = r * Math.cos(t + (strand === 1 ? 0 : Math.PI)) + (Math.random() - 0.5) * 0.12;
      this.basePositions[i3 + 1] = (t / (Math.PI * 2 * turns) - 0.5) * height;
      this.basePositions[i3 + 2] = r * Math.sin(t + (strand === 1 ? 0 : Math.PI)) + (Math.random() - 0.5) * 0.12;
      this.groups[i] = strand === 1 ? 0 : 1;
    }
  }

  _genFireworks() {
    for (let i = 0; i < this.count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 0.3 + Math.pow(Math.random(), 0.45) * 4.7;
      const scatter = 0.03 + (1 - r / 5) * 0.12;
      const i3 = i * 3;
      this.basePositions[i3] = r * Math.sin(phi) * Math.cos(theta) + (Math.random() - 0.5) * scatter;
      this.basePositions[i3 + 1] = r * Math.cos(phi) + (Math.random() - 0.5) * scatter;
      this.basePositions[i3 + 2] = r * Math.sin(phi) * Math.sin(theta) + (Math.random() - 0.5) * scatter;
      this.groups[i] = 0;
    }
  }

  _genMobius() {
    for (let i = 0; i < this.count; i++) {
      const u = Math.random() * Math.PI * 2;
      const v = (Math.random() - 0.5) * 1.0;
      const R = 3;
      const i3 = i * 3;
      this.basePositions[i3] = (R + v * Math.cos(u * 0.5)) * Math.cos(u);
      this.basePositions[i3 + 1] = (R + v * Math.cos(u * 0.5)) * Math.sin(u);
      this.basePositions[i3 + 2] = v * Math.sin(u * 0.5);
      this.groups[i] = 0;
    }
  }

  _genSilhouette() {
    for (let i = 0; i < this.count; i++) {
      let x, y;
      for (let attempt = 0; attempt < 50; attempt++) {
        x = (Math.random() - 0.5) * 2.8;
        y = Math.random() * 3.4 - 1.0;
        if (this._inSilhouette(x, y)) break;
      }
      const i3 = i * 3;
      const sc = 1.2;
      this.basePositions[i3] = x * sc;
      this.basePositions[i3 + 1] = y * sc;
      this.basePositions[i3 + 2] = (Math.random() - 0.5) * 0.35;
      this.groups[i] = 0;
    }
  }

  _inSilhouette(x, y) {
    if (x * x + (y - 1.6) * (y - 1.6) < 0.4) return true;
    if (Math.abs(x) < 0.22 && y > 0.95 && y < 1.35) return true;
    if (x * x / 0.56 + (y - 0.25) * (y - 0.25) / 0.72 < 1) return true;
    if (y > 0.5 && y < 1.1 && Math.abs(x) > 0.5 && Math.abs(x) < 1.3) {
      const armY = (y - 0.5) / 0.6;
      const armWidth = 0.25 + armY * 0.15;
      if (Math.abs(x) > 0.5 + armY * 0.6 - armWidth && Math.abs(x) < 0.5 + armY * 0.6 + armWidth) return true;
    }
    return false;
  }

  _lerpColor(a, b, t) {
    const r = a.r + (b.r - a.r) * t;
    const g = a.g + (b.g - a.g) * t;
    const bl = a.b + (b.b - a.b) * t;
    return { r, g, b: bl };
  }

  _updateColors() {
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      const x = this.basePositions[i3];
      const y = this.basePositions[i3 + 1];
      const z = this.basePositions[i3 + 2];
      const normY = Math.max(-1, Math.min(1, y / 4));
      const rampT = (normY + 1) * 0.5;
      const base = this.groups[i] === 1 ? this.colorB : this.colorA;
      const ramp = this._lerpColor(this.colorA, this.colorB, rampT);
      this.colors[i3] = Math.max(0, Math.min(1, ramp.r + (Math.random() - 0.5) * 0.08));
      this.colors[i3 + 1] = Math.max(0, Math.min(1, ramp.g + (Math.random() - 0.5) * 0.08));
      this.colors[i3 + 2] = Math.max(0, Math.min(1, ramp.b + (Math.random() - 0.5) * 0.08));
    }
    this.geometry.attributes.color.needsUpdate = true;
  }

  _createPoints() {
    const material = new THREE.PointsMaterial({
      size: this.userParticleSize,
      map: this.texture,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      vertexColors: true,
      sizeAttenuation: true,
      opacity: 0.92
    });
    this.points = new THREE.Points(this.geometry, material);
    this.scene.add(this.points);
  }

  _createGlowLayer() {
    this.glowPositions = new Float32Array(this.glowCount * 3);
    this.glowColors = new Float32Array(this.glowCount * 3);
    this.glowPhases = new Float32Array(this.glowCount);
    this.glowNoiseSeed = new Float32Array(this.glowCount * 3);
    this.glowPrevPositions = new Float32Array(this.glowCount * 3);
    this.glowLag = new Float32Array(this.glowCount);

    for (let i = 0; i < this.glowCount; i++) {
      this.glowPhases[i] = Math.random() * Math.PI * 2;
      const i3 = i * 3;
      this.glowNoiseSeed[i3] = Math.random() * 100 + 50;
      this.glowNoiseSeed[i3 + 1] = Math.random() * 100 + 50;
      this.glowNoiseSeed[i3 + 2] = Math.random() * 100 + 50;
      this.glowPrevPositions[i3] = 0;
      this.glowPrevPositions[i3 + 1] = 0;
      this.glowPrevPositions[i3 + 2] = 0;
      this.glowLag[i] = 8 + Math.random() * 10;
    }

    this.glowGeo = new THREE.BufferGeometry();
    this.glowGeo.setAttribute('position', new THREE.BufferAttribute(this.glowPositions, 3));
    this.glowGeo.setAttribute('color', new THREE.BufferAttribute(this.glowColors, 3));

    const mat = new THREE.PointsMaterial({
      size: this.userParticleSize * 0.5,
      map: this.texture,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      vertexColors: true,
      sizeAttenuation: true,
      opacity: 0.25
    });
    this.glowPoints = new THREE.Points(this.glowGeo, mat);
    this.glowPoints.position.z = -0.05;
    this.scene.add(this.glowPoints);
  }

  _noiseDrift(seedX, seedY, seedZ, time) {
    const n1 = Math.sin(seedX * 0.5 + time * 0.3) * 0.4 +
               Math.sin(seedX * 0.13 + time * 0.17) * 0.3 +
               Math.sin(seedX * 0.07 + time * 0.11) * 0.2;
    const n2 = Math.sin(seedY * 0.5 + time * 0.28 + 1.2) * 0.4 +
               Math.sin(seedY * 0.13 + time * 0.19 + 0.8) * 0.3 +
               Math.sin(seedY * 0.07 + time * 0.13 + 2.1) * 0.2;
    const n3 = Math.sin(seedZ * 0.5 + time * 0.32 + 0.5) * 0.4 +
               Math.sin(seedZ * 0.13 + time * 0.15 + 1.7) * 0.3 +
               Math.sin(seedZ * 0.07 + time * 0.12 + 0.3) * 0.2;
    return { x: n1, y: n2, z: n3 };
  }

  _easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  setPattern(pattern) {
    if (pattern === this.pattern) return;
    this.pattern = pattern;
    this._generatePattern();
  }

  setColorA(hex) {
    this.colorA.set(hex);
    this._updateColors();
  }

  setColorB(hex) {
    this.colorB.set(hex);
    this._updateColors();
  }

  setSpread(value) {
    this.targetSpread = Math.max(0.5, Math.min(4, value));
  }

  setDispersionAmount(value) {
    this.targetDispersion = Math.max(0, Math.min(1, value));
  }

  setDispersionMode(mode) {
    if (mode === this.dispersionMode) return;
    this.dispersionMode = mode;
    this._generateTargetPositions();
  }

  setParticleSize(value) {
    this.userParticleSize = Math.max(0.01, Math.min(0.15, value));
  }

  setWindDirection(dir) {
    this.windDir = dir;
    if (this.dispersionMode === 'wind') {
      this._generateTargetPositions();
    }
  }

  setHandActive(active) {
    this.handActive = active;
  }

  setHandRotation(x, y) {
    this.handRotX = x;
    this.handRotY = y;
  }

  setSpinMode(active) {
    this.spinMode = active;
  }

  dualColor() {
    return ['saturn', 'butterfly', 'dna'].includes(this.pattern);
  }

  hasDispersionModes() {
    return true;
  }

  _updateSpeedColors() {
    const c = this.colors;
    const glC = this.glowColors;
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      const speed = this.particleSpeeds[i];
      const heat = Math.min(1, speed * 3);
      c[i3] = Math.min(1, c[i3] + heat * 0.15);
      c[i3 + 1] = Math.max(0, c[i3 + 1] - heat * 0.08);
      c[i3 + 2] = Math.max(0, c[i3 + 2] - heat * 0.05);
    }
    this.geometry.attributes.color.needsUpdate = true;

    for (let i = 0; i < this.glowCount; i++) {
      const i3 = i * 3;
      const avgA = Math.min(1, this.colorA.r + 0.2);
      const avgB = Math.min(1, this.colorA.g + 0.15);
      const avgC = Math.min(1, this.colorA.b + 0.25);
      glC[i3] = avgA + (Math.random() - 0.5) * 0.05;
      glC[i3 + 1] = avgB + (Math.random() - 0.5) * 0.05;
      glC[i3 + 2] = avgC + (Math.random() - 0.5) * 0.05;
    }
    this.glowGeo.attributes.color.needsUpdate = true;
  }

  update(time) {
    this.spread += (this.targetSpread - this.spread) * 0.06;
    this.dispersionAmount += (this.targetDispersion - this.dispersionAmount) * 0.04;

    const breathe = Math.sin(time * 0.3) * 0.04 * (1 + this.spread * 0.2);
    const breatheGlow = Math.sin(time * 0.3 + 0.5) * 0.05;
    const effSpread = this.spread + breathe;

    const pos = this.geometry.attributes.position.array;
    const baseSize = this.userParticleSize;

    for (let i = 0; i < this.count; i++) {
      const rawPhase = (this.dispersionAmount - this.delays[i]) / (1 - Math.max(0.01, this.delays[i]));
      const clamped = Math.max(0, Math.min(1, rawPhase));
      this.dispersionPhases[i] += (clamped - this.dispersionPhases[i]) * 0.08;
      const eased = this._easeInOutCubic(this.dispersionPhases[i]);

      const i3 = i * 3;
      const bx = this.basePositions[i3] * effSpread;
      const by = this.basePositions[i3 + 1] * effSpread;
      const bz = this.basePositions[i3 + 2] * effSpread;

      const tx = this.targetPositions[i3];
      const ty = this.targetPositions[i3 + 1];
      const tz = this.targetPositions[i3 + 2];

      const n = this._noiseDrift(
        this.noiseSeed[i3] + time * 0.5,
        this.noiseSeed[i3 + 1] + time * 0.3,
        this.noiseSeed[i3 + 2] + time * 0.4,
        time
      );
      const driftScale = 0.015 + (1 - eased) * 0.02;
      const ndx = n.x * driftScale;
      const ndy = n.y * driftScale;
      const ndz = n.z * driftScale;

      pos[i3] = bx + (tx - bx) * eased + ndx;
      pos[i3 + 1] = by + (ty - by) * eased + ndy;
      pos[i3 + 2] = bz + (tz - bz) * eased + ndz;

      const dx = pos[i3] - this.prevPositions[i3];
      const dy = pos[i3 + 1] - this.prevPositions[i3 + 1];
      const dz = pos[i3 + 2] - this.prevPositions[i3 + 2];
      this.particleSpeeds[i] = Math.sqrt(dx * dx + dy * dy + dz * dz);
      this.prevPositions[i3] = pos[i3];
      this.prevPositions[i3 + 1] = pos[i3 + 1];
      this.prevPositions[i3 + 2] = pos[i3 + 2];
    }
    this.geometry.attributes.position.needsUpdate = true;

    if (this.spread > 1.0) {
      const t = Math.min(1, (this.spread - 1.0) / 1.5);
      this.points.material.size = baseSize - t * baseSize * 0.35;
    } else {
      this.points.material.size = baseSize;
    }

    const sizePulse = 1 + Math.sin(time * 0.4) * 0.08;
    this.points.material.size *= sizePulse;

    this._updateSpeedColors();

    const glPos = this.glowGeo.attributes.position.array;
    const lagOffset = Math.floor(time * 60) % 3;
    for (let i = 0; i < this.glowCount; i++) {
      const srcIdx = i % this.count;
      const i3 = i * 3;
      const si3 = srcIdx * 3;
      const lag = this.glowLag[i] * 0.016;
      const tLag = Math.max(0, Math.min(1, time - this.glowLag[i] * 0.001));

      const gn = this._noiseDrift(
        this.glowNoiseSeed[i3] + time * 0.2,
        this.glowNoiseSeed[i3 + 1] + time * 0.25,
        this.glowNoiseSeed[i3 + 2] + time * 0.15,
        time * 0.5
      );

      glPos[i3] = pos[si3] + gn.x * 0.04;
      glPos[i3 + 1] = pos[si3 + 1] + gn.y * 0.04;
      glPos[i3 + 2] = pos[si3 + 2] + gn.z * 0.04;
    }
    this.glowGeo.attributes.position.needsUpdate = true;

    const glowSize = baseSize * 0.5 * (1 + breatheGlow);
    this.glowPoints.material.size = glowSize;
    this.glowPoints.material.opacity = 0.2 + breatheGlow * 0.1;

    const autoY = time * 0.04;
    const autoX = Math.sin(time * 0.015) * 0.08;
    const autoZ = Math.sin(time * 0.02) * 0.04;

    if (this.handActive) {
      this.rotBlend = Math.min(1, this.rotBlend + 0.02);
    } else {
      this.rotBlend = Math.max(0, this.rotBlend - 0.02);
    }

    if (this.spinMode) {
      this.spinAngle += 0.025;
    }

    const rotY = autoY * (1 - this.rotBlend) + this.handRotY * this.rotBlend + this.spinAngle;
    const rotX = autoX * (1 - this.rotBlend) + this.handRotX * this.rotBlend;
    const rotZ = autoZ * (1 - this.rotBlend);
    this.points.rotation.y = rotY;
    this.points.rotation.x = rotX;
    this.points.rotation.z = rotZ;
    this.glowPoints.rotation.y = rotY;
    this.glowPoints.rotation.x = rotX;
    this.glowPoints.rotation.z = rotZ;
  }

  dispose() {
    this.scene.remove(this.points);
    this.scene.remove(this.glowPoints);
    this.geometry.dispose();
    this.glowGeo.dispose();
    this.points.material.dispose();
    this.glowPoints.material.dispose();
    this.texture.dispose();
  }
}
