class UIController {
  constructor(particleSystem) {
    this.particleSystem = particleSystem;
    this._initPatternButtons();
    this._initColorPickers();
    this._initFullscreen();
    this._initSizeSlider();
    this._showParticleCount();
    this._updateColorBState();
    this._updateDispersionLabel();
  }

  _initPatternButtons() {
    const buttons = document.querySelectorAll('.pattern-btn');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        buttons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.particleSystem.setPattern(btn.dataset.pattern);
        this._updateColorBState();
      });
    });
  }

  _initColorPickers() {
    const inputA = document.getElementById('color-picker-a');
    const inputB = document.getElementById('color-picker-b');

    inputA.addEventListener('input', () => {
      this.particleSystem.setColorA(inputA.value);
    });

    inputB.addEventListener('input', () => {
      this.particleSystem.setColorB(inputB.value);
    });
  }

  _initFullscreen() {
    const btn = document.getElementById('fullscreen-btn');
    btn.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else {
        document.exitFullscreen().catch(() => {});
      }
    });
  }

  _showParticleCount() {
    const el = document.getElementById('particle-count');
    if (el) {
      el.textContent = `${this.particleSystem.count.toLocaleString()} pts`;
    }
  }

  _initSizeSlider() {
    const slider = document.getElementById('size-slider');
    if (!slider) return;
    slider.addEventListener('input', () => {
      const val = parseFloat(slider.value);
      this.particleSystem.setParticleSize(val);
      document.getElementById('size-value').textContent = val.toFixed(3);
    });
  }

  _updateDispersionLabel() {
    const el = document.getElementById('dispersion-mode');
    if (el) {
      el.textContent = '\u2014';
    }
  }

  updateDispersionMode(mode, amount) {
    const el = document.getElementById('dispersion-mode');
    if (el) {
      el.textContent = `${mode} ${Math.round(amount * 100)}%`;
    }
  }

  _updateColorBState() {
    const wrapper = document.querySelector('.color-b-wrapper');
    if (!wrapper) return;
    if (this.particleSystem.dualColor()) {
      wrapper.classList.remove('disabled');
    } else {
      wrapper.classList.add('disabled');
    }
  }

  updateGesture(openness, detected, error, fingerCount, spinMode, debug) {
    const el = document.getElementById('gesture-indicator');
    const errEl = document.getElementById('camera-error');
    if (!el) return;

    if (error) {
      el.textContent = error;
      el.className = 'not-detected';
      if (errEl) {
        errEl.textContent = error;
        errEl.classList.add('visible');
      }
      return;
    }

    if (errEl) errEl.classList.remove('visible');

    if (detected) {
      const pct = Math.round(openness * 100);
      const mode = spinMode ? ' \u21BB' : '';
      const avg = debug ? debug.avg.toFixed(3) : '?';
      const hs = debug ? debug.handSize.toFixed(3) : '?';
      el.textContent = `${pct}% \u2022 ${fingerCount}fg \u2022 a:${avg} hs:${hs}${mode}`;
      el.className = 'detected';
    } else {
      el.textContent = 'No hand detected';
      el.className = 'not-detected';
    }
  }
}
