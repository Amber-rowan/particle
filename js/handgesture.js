class HandGesture {
  constructor(onUpdate) {
    this.onUpdate = onUpdate;
    this.openness = 0.5;
    this.handX = 0;
    this.handY = 0;
    this.smoothHandX = 0;
    this.smoothHandY = 0;
    this.handDetected = false;
    this.ready = false;
    this.error = null;
    this.fingerCount = 0;
    this.displayFingerCount = 0;
    this.spinMode = false;
    this._fingerHistory = [];
    this._debug = { avg: 0, handSize: 0 };
    this._init();
  }

  _init() {
    this.video = document.getElementById('webcam');
    if (!this.video) {
      this.video = document.createElement('video');
      this.video.id = 'webcam';
      this.video.setAttribute('playsinline', '');
      this.video.style.display = 'none';
      document.body.appendChild(this.video);
    }
    this._setupMediaPipe();
  }

  _setupMediaPipe() {
    try {
      const hands = new Hands({
        locateFile: (file) =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
      });

      hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 1,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5
      });

      hands.onResults((results) => this._onResults(results));

      const camera = new Camera(this.video, {
        onFrame: async () => {
          try { await hands.send({ image: this.video }); } catch (e) {}
        },
        width: 640,
        height: 480
      });

      camera.start()
        .then(() => { this.ready = true; })
        .catch((err) => {
          this.error = 'Camera access denied. Please allow camera permissions.';
          this.ready = true;
          console.error('Camera error:', err);
          if (this.onUpdate) this.onUpdate(0.5, false, this.error, 0, 0, 0, false);
        });
    } catch (err) {
      this.error = 'Hand tracking initialization failed.';
      this.ready = true;
      console.error('MediaPipe error:', err);
    }
  }

  _onResults(results) {
    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
      this.handDetected = true;
      const lm = results.multiHandLandmarks[0];
      this._calcOpenness(lm);
      this._calcCenter(lm);
      this._countFingers(lm);
    } else {
      this.handDetected = false;
      this._fingerHistory = [];
      this.displayFingerCount = 0;
      this.spinMode = false;
    }
    if (this.onUpdate) {
      this.onUpdate(this.openness, this.handDetected, null, this.smoothHandX, this.smoothHandY, this.displayFingerCount, this.spinMode, this._debug);
    }
  }

  _calcOpenness(landmarks) {
    const wrist = landmarks[0];
    const palm = landmarks[9];
    const tips = [
      landmarks[4], landmarks[8],
      landmarks[12], landmarks[16], landmarks[20]
    ];
    const handSize = this._dist(wrist, landmarks[5]) || 0.1;
    let total = 0;
    for (const tip of tips) {
      total += this._dist(palm, tip);
    }
    const avg = total / tips.length / handSize;
    this._debug.avg = avg;
    this._debug.handSize = handSize;

    const raw = Math.max(0, Math.min(1, avg * 1.5));
    this.openness += (raw - this.openness) * 0.3;
  }

  _calcCenter(landmarks) {
    let cx = 0, cy = 0;
    for (const lm of landmarks) {
      cx += lm.x;
      cy += lm.y;
    }
    cx /= landmarks.length;
    cy /= landmarks.length;
    this.handX = (cx - 0.5) * 2;
    this.handY = (0.5 - cy) * 2;
    this.smoothHandX += (this.handX - this.smoothHandX) * 0.15;
    this.smoothHandY += (this.handY - this.smoothHandY) * 0.15;
  }

  _countFingers(landmarks) {
    const fingers = [
      [4, 3, 2],
      [8, 6, 5],
      [12, 10, 9],
      [16, 14, 13],
      [20, 18, 17]
    ];
    let count = 0;
    for (const [tip, pip, mcp] of fingers) {
      const dTipPip = this._dist(landmarks[tip], landmarks[pip]);
      const dPipMcp = this._dist(landmarks[pip], landmarks[mcp]);
      if (dTipPip > dPipMcp * 0.8) count++;
    }
    const raw = Math.max(0, Math.min(5, count));

    this._fingerHistory.push(raw);
    if (this._fingerHistory.length > 5) this._fingerHistory.shift();
    const counts = {};
    let maxCount = 0;
    let mode = raw;
    for (const v of this._fingerHistory) {
      counts[v] = (counts[v] || 0) + 1;
      if (counts[v] > maxCount) {
        maxCount = counts[v];
        mode = v;
      }
    }
    this.displayFingerCount = mode;
    this.spinMode = this.displayFingerCount === 1;
  }

  _dist(a, b) {
    const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }
}
