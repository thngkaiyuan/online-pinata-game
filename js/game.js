// ==========================================================================
// Piñata Party! — Main Game Controller, Canvas Renderer & Dual-Mode Engine
// ==========================================================================

import { FiestaAudio } from './audio.js?v=4';
import { MotionController } from './motion.js?v=4';
import {
  PINATA_DEFS,
  TOYS,
  pickRandomToy,
  drawPinata,
  drawBatSwing,
  drawMiniStar,
  drawCactusGuard,
  drawToyIcon,
} from './pinatas.js?v=4';
import { PendulumPinata, ParticleSystem, drawCandy } from './physics.js?v=4';
import { loadSave, writeSave } from './storage.js?v=4';

const COMIC_WORDS_NORMAL = ['WHACK!', 'POW!', 'BONK!', 'POP!', 'BOP!', 'ZAP!'];
const COMIC_WORDS_CRIT = ['SUPER!', 'MEGA!', '¡OLÉ!', 'FIESTA!', 'BOOM!', 'CRIT!'];
const SKY_THEMES = ['sunny', 'sunset', 'night'];
const SKY_ICONS = { sunny: '☀️', sunset: '🌅', night: '🌙' };

const PAPEL_COLORS = ['#FF3E8A', '#FFB703', '#00BBF9', '#70E000', '#8338EC', '#FF6B35'];

class PinataPartyGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.save = loadSave();

    this.audio = new FiestaAudio();
    this.audio.musicEnabled = this.save.musicOn;
    this.audio.sfxEnabled = this.save.sfxOn;

    this.motion = new MotionController({
      onShake: (strength, dirX) => this.handleShakeWhack(strength, dirX),
      onStatusChange: (enabled, msg) => this.handleMotionStatus(enabled, msg),
    });

    this.pendulum = new PendulumPinata();
    this.particles = new ParticleSystem();

    // Core State
    this.started = false;
    this.mode = this.save.lastMode || 'little'; // 'little' | 'challenge'
    this.pinataId = this.save.lastPinata || 'donkey';
    this.batId = this.save.lastBat || 'stick';
    this.skyTheme = this.save.skyTheme || 'sunny';

    // Round State
    this.phase = 'hanging'; // 'hanging' | 'frenzy' | 'done'
    this.hp = 100;
    this.maxHp = 100;
    this.damageStage = 0;
    this.roundScore = 0;
    this.roundCandies = 0;
    this.roundStartTime = 0;
    this.bustTime = 0;
    this.frenzyTimer = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.feverCharge = 0; // 0..100
    this.feverActiveTimer = 0;
    this.hasWhackedOnce = false;
    this.candyPopCounter = 0;
    this.roundToy = null;
    this.roundToyIsNew = false;

    // Challenge Bullseye local coordinates on piñata
    this.bullseye = { x: 18, y: -10, radius: 26, pulse: 0 };

    // Challenge Pro Mechanics (anti-multi-finger mash cooldown, progressive levels, orbiting cactus guards)
    this.challengeLevel = Math.max(1, this.save.challengeLevel || 1);
    this.swingCooldown = 0;
    this.stunTimer = 0;
    this.cactusAngle = 0;
    this.cactusDir = 1;
    this.ropeBobOffset = 0;

    // Challenge Candy Frenzy Basket
    this.basketX = 0;

    // Visual Effects
    this.batSwings = [];
    this.swipeTrails = new Map(); // pointerId -> [{x,y,t}]
    this.activePointers = new Map();
    this.shakeTime = 0;
    this.shakeMag = 0;
    this.hitStop = 0;
    this.clouds = [];
    this.stars = [];

    // Layout metrics (updated on resize)
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.anchorX = this.width / 2;
    this.anchorY = 70;
    this.ropeLen = 190;
    this.pinataScale = 1;
    this.floorY = this.height - 80;
    this.pinataPos = { x: this.width / 2, y: this.height * 0.45 };

    this._toastTimer = null;
    this._bannerTimer = null;
    this._littleNextTimer = null;
    this._lastFrame = performance.now();

    this._initBackdropEntities();
    this._bindDom();
    this._bindInputs();
    this._syncUiFromState();
    this.resize();
    this.resetRound(false);

    requestAnimationFrame((t) => this._loop(t));
  }

  _initBackdropEntities() {
    this.clouds = [];
    for (let i = 0; i < 6; i++) {
      this.clouds.push({
        x: Math.random() * 1400,
        y: 75 + Math.random() * 180,
        s: 0.65 + Math.random() * 0.75,
        speed: 8 + Math.random() * 14,
      });
    }
    this.stars = [];
    for (let i = 0; i < 55; i++) {
      this.stars.push({
        rx: Math.random(),
        ry: Math.random() * 0.62,
        r: 1 + Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  _bindDom() {
    this.el = {
      welcomeOverlay: document.getElementById('welcome-overlay'),
      summaryOverlay: document.getElementById('summary-overlay'),
      toyboxOverlay: document.getElementById('toybox-overlay'),

      btnStartLittle: document.getElementById('btn-start-little'),
      btnStartChallenge: document.getElementById('btn-start-challenge'),
      btnModeLittle: document.getElementById('btn-mode-little'),
      btnModeChallenge: document.getElementById('btn-mode-challenge'),

      statLevel: document.getElementById('stat-level'),
      statLevelWrap: document.getElementById('stat-level-wrap'),
      statCandies: document.getElementById('stat-candies'),
      statScore: document.getElementById('stat-score'),
      statScoreWrap: document.getElementById('stat-score-wrap'),
      statTimer: document.getElementById('stat-timer'),
      statTimerWrap: document.getElementById('stat-timer-wrap'),

      meterBar: document.getElementById('meter-bar'),
      hpFill: document.getElementById('hp-fill'),
      hpLabel: document.getElementById('hp-label'),
      feverTrack: document.getElementById('fever-track'),
      feverFill: document.getElementById('fever-fill'),

      btnTheme: document.getElementById('btn-theme'),
      btnMotion: document.getElementById('btn-motion'),
      btnMusic: document.getElementById('btn-music'),
      btnSfx: document.getElementById('btn-sfx'),
      btnToybox: document.getElementById('btn-toybox'),
      toyboxCount: document.getElementById('toybox-count'),

      toast: document.getElementById('toast'),
      bannerAlert: document.getElementById('banner-alert'),
      littleNextWrap: document.getElementById('little-next-wrap'),
      btnLittleNext: document.getElementById('btn-little-next'),

      // Summary
      summaryTag: document.getElementById('summary-tag'),
      summaryHeading: document.getElementById('summary-heading'),
      summaryToyReveal: document.getElementById('summary-toy-reveal'),
      summaryToyCanvas: document.getElementById('summary-toy-canvas'),
      summaryToyBadge: document.getElementById('summary-toy-badge'),
      summaryToyName: document.getElementById('summary-toy-name'),
      sumScore: document.getElementById('sum-score'),
      sumTime: document.getElementById('sum-time'),
      sumCombo: document.getElementById('sum-combo'),
      sumCandies: document.getElementById('sum-candies'),
      sumBestLine: document.getElementById('sum-best-line'),
      btnPlayAgain: document.getElementById('btn-play-again'),
      btnOpenToysFromSum: document.getElementById('btn-open-toys-from-sum'),

      // Toy Box
      toyboxGrid: document.getElementById('toybox-grid'),
      toyboxStats: document.getElementById('toybox-stats'),
      btnCloseToybox: document.getElementById('btn-close-toybox'),
      btnCloseToyboxBottom: document.getElementById('btn-close-toybox-bottom'),
    };

    // Start buttons (synchronously unlock Audio + request iOS Motion inside tap gesture!)
    this.el.btnStartLittle.addEventListener('click', () => this.startGameFromGesture('little'));
    this.el.btnStartChallenge.addEventListener('click', () => this.startGameFromGesture('challenge'));

    // Mode switch pills
    this.el.btnModeLittle.addEventListener('click', () => {
      this._ensureAudio();
      this.audio.playUiTap();
      this.setMode('little');
    });
    this.el.btnModeChallenge.addEventListener('click', () => {
      this._ensureAudio();
      this.audio.playUiTap();
      this.setMode('challenge');
    });

    // Sky theme cycle
    this.el.btnTheme.addEventListener('click', () => {
      this._ensureAudio();
      this.audio.playUiTap();
      const idx = (SKY_THEMES.indexOf(this.skyTheme) + 1) % SKY_THEMES.length;
      this.skyTheme = SKY_THEMES[idx];
      this.save.skyTheme = this.skyTheme;
      writeSave(this.save);
      this.el.btnTheme.textContent = SKY_ICONS[this.skyTheme];
      const names = { sunny: '☀️ Sunny Courtyard', sunset: '🌅 Fiesta Sunset', night: '🌙 Starry Fiesta Night' };
      this.showToast(names[this.skyTheme]);
    });

    // Motion button (must call gesture permission directly!)
    this.el.btnMotion.addEventListener('click', () => {
      this._ensureAudio();
      this.audio.playUiTap();
      this.motion.toggleFromGesture();
    });

    // Music & SFX toggles
    this.el.btnMusic.addEventListener('click', () => {
      this._ensureAudio();
      this.audio.playUiTap();
      const next = !this.audio.musicEnabled;
      this.audio.setMusicEnabled(next);
      this.save.musicOn = next;
      writeSave(this.save);
      this._syncAudioButtons();
      this.showToast(next ? '🎵 Fiesta Music ON' : '🎵 Fiesta Music OFF');
    });

    this.el.btnSfx.addEventListener('click', () => {
      this._ensureAudio();
      const next = !this.audio.sfxEnabled;
      this.audio.setSfxEnabled(next);
      if (next) this.audio.playUiTap();
      this.save.sfxOn = next;
      writeSave(this.save);
      this._syncAudioButtons();
      this.showToast(next ? '🔊 Sound Effects ON' : '🔇 Sound Effects OFF');
    });

    // Toy Box modal
    this.el.btnToybox.addEventListener('click', () => {
      this._ensureAudio();
      this.audio.playUiTap();
      this.openToybox();
    });
    this.el.btnCloseToybox.addEventListener('click', () => {
      this.audio.playUiTap();
      this.el.toyboxOverlay.classList.add('hidden');
    });
    this.el.btnCloseToyboxBottom.addEventListener('click', () => {
      this.audio.playUiTap();
      this.el.toyboxOverlay.classList.add('hidden');
    });
    this.el.toyboxOverlay.addEventListener('click', (e) => {
      if (e.target === this.el.toyboxOverlay) {
        this.el.toyboxOverlay.classList.add('hidden');
      }
    });

    // Little Fiesta next button
    this.el.btnLittleNext.addEventListener('click', () => {
      this._ensureAudio();
      this.audio.playUiTap();
      this.resetRound(true);
    });

    // Summary actions
    this.el.btnPlayAgain.addEventListener('click', () => {
      this._ensureAudio();
      this.audio.playUiTap();
      this.el.summaryOverlay.classList.add('hidden');
      this.resetRound(true);
    });
    this.el.btnOpenToysFromSum.addEventListener('click', () => {
      this.audio.playUiTap();
      this.el.summaryOverlay.classList.add('hidden');
      this.openToybox();
    });

    // Piñata picker buttons
    document.querySelectorAll('[data-pinata]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._ensureAudio();
        this.audio.playUiTap();
        const id = btn.dataset.pinata;
        this.pinataId = id;
        this.save.lastPinata = id;
        writeSave(this.save);
        this._syncPickers();
        if (this.phase !== 'hanging') {
          this.resetRound(true);
        } else {
          this.pendulum.stretchVel -= 180;
          this.pendulum.omega += (Math.random() < 0.5 ? -2 : 2);
          this._updateHudMeters();
          this.showToast(`🎉 ${PINATA_DEFS[id].name}!`);
        }
      });
    });

    // Bat picker buttons
    document.querySelectorAll('[data-bat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._ensureAudio();
        this.audio.playUiTap();
        const id = btn.dataset.bat;
        this.batId = id;
        this.save.lastBat = id;
        writeSave(this.save);
        this._syncPickers();
        const names = {
          stick: '🏏 Classic Fiesta Stick',
          wand: '🪄 Rainbow Sparkle Wand',
          guitar: '🎸 Mariachi Guitar',
          hammer: '🔨 Boing Star Hammer',
        };
        this.showToast(names[id] || id);
      });
    });

    // Resize listener
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 120));
  }

  _bindInputs() {
    // Pointer events give buttery multi-touch on iPad/iPhone AND mouse support on desktop!
    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!this.started) return;
      this._ensureAudio();

      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      this.activePointers.set(e.pointerId, {
        x,
        y,
        lastX: x,
        lastY: y,
        lastT: performance.now(),
        swipedHit: false,
      });
      this.swipeTrails.set(e.pointerId, [{ x, y, t: performance.now() }]);

      this._handleTapAt(x, y, 1.0);
    }, { passive: false });

    this.canvas.addEventListener('pointermove', (e) => {
      const p = this.activePointers.get(e.pointerId);
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      // In Challenge Frenzy, moving mouse/finger also smoothly guides basket
      if (this.phase === 'frenzy' && this.mode === 'challenge' && (p || e.pointerType === 'mouse')) {
        this.basketX += (x - this.basketX) * 0.35;
      }

      if (!p) return;
      e.preventDefault();

      const now = performance.now();
      const dt = Math.max(8, now - p.lastT);
      const dx = x - p.lastX;
      const dy = y - p.lastY;
      const dist = Math.hypot(dx, dy);
      const speed = dist / dt; // px per ms

      // Append trail point
      const trail = this.swipeTrails.get(e.pointerId);
      if (trail) {
        trail.push({ x, y, t: now });
        if (trail.length > 16) trail.shift();
      }

      // Swipe across candies during frenzy/celebration to slice-collect them!
      if (this.particles.candies.length > 0 || this.particles.toys.length > 0) {
        this._collectAt(x, y, 36);
      }

      // Swipe across hanging piñata = POWER SWIPE WHACK!
      if (this.phase === 'hanging' && !p.swipedHit && speed > 0.72) {
        if (this.mode === 'challenge' && this.swingCooldown > 0) return;

        // Check orbiting cactus guard collision first in Challenge Mode!
        if (this.mode === 'challenge' && this._checkCactusHit(x, y)) {
          p.swipedHit = true;
          return;
        }

        const def = PINATA_DEFS[this.pinataId] || PINATA_DEFS.donkey;
        const hitR = def.hitRadius * this.pinataScale * 1.15;
        const dToPinata = Math.hypot(x - this.pinataPos.x, y - this.pinataPos.y);
        if (dToPinata < hitR) {
          p.swipedHit = true;
          const swipePower = Math.min(2.3, 1.15 + speed * 0.55);
          const dirX = dx >= 0 ? 1 : -1;
          this.whackPinata(x, y, dirX, swipePower, true);
        }
      }

      p.lastX = x;
      p.lastY = y;
      p.lastT = now;
    }, { passive: false });

    const endPointer = (e) => {
      this.activePointers.delete(e.pointerId);
      setTimeout(() => this.swipeTrails.delete(e.pointerId), 160);
    };
    this.canvas.addEventListener('pointerup', endPointer);
    this.canvas.addEventListener('pointercancel', endPointer);

    // Prevent iOS Safari gesture pinch zoom inside game stage
    this.canvas.addEventListener('gesturestart', (e) => e.preventDefault());

    // Gold-standard iOS/iPadOS touch recovery: resume Web Audio if a system dialog
    // (like Motion permission) or app switch put AudioContext into 'interrupted' state
    const recoverAudio = () => {
      if (!this.started) return;
      if (!this.audio.ctx || this.audio.ctx.state !== 'running') {
        this._ensureAudio();
      }
    };
    window.addEventListener('touchstart', recoverAudio, { passive: true, capture: true });
    window.addEventListener('touchend', recoverAudio, { passive: true, capture: true });

    // Keyboard support for desktop players
    window.addEventListener('keydown', (e) => {
      if (!this.started) return;
      if (!this.el.toyboxOverlay.classList.contains('hidden')) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (this.phase === 'hanging') {
          const dirX = Math.random() < 0.5 ? 1 : -1;
          this.whackPinata(this.pinataPos.x, this.pinataPos.y, dirX, 1.25, false);
        } else if (this.phase === 'done' && this.mode === 'little') {
          this.resetRound(true);
        }
      }
    });
  }

  _ensureAudio() {
    this.audio.unlock();
    if (this.audio.musicEnabled && !this.audio.isPlayingMusic) {
      this.audio.startMusic();
    }
  }

  startGameFromGesture(chosenMode) {
    // 1. Unlock Web Audio synchronously in gesture!
    this.audio.unlock();
    if (this.audio.musicEnabled) {
      this.audio.startMusic();
    }
    this.audio.playUiTap();

    // 2. Request iOS Motion/Orientation synchronously in gesture!
    //    Re-unlock audio once the iOS system permission sheet closes (dialogs can interrupt WebKit audio)
    this.motion.requestPermissionFromGesture().finally(() => {
      this._ensureAudio();
    });

    // 3. Hide welcome & start mode!
    this.started = true;
    document.body.classList.add('game-active');
    this.el.welcomeOverlay.classList.add('hidden');
    this.setMode(chosenMode, true);
  }

  setMode(newMode, forceReset = false) {
    const changed = this.mode !== newMode;
    this.mode = newMode;
    this.save.lastMode = newMode;
    writeSave(this.save);
    this._syncUiFromState();

    if (changed || forceReset) {
      this.el.summaryOverlay.classList.add('hidden');
      this.resetRound(true);
      this.showToast(
        newMode === 'little'
          ? '🎈 Little Fiesta — Tap, shake & pop candies!'
          : '🔥 Fiesta Challenge — Swipe fast, hit stars & beat the clock!'
      );
    }
  }

  handleMotionStatus(enabled, msg) {
    this.el.btnMotion.classList.toggle('motion-on', enabled);
    this.el.btnMotion.setAttribute('aria-pressed', String(enabled));
    if (msg) this.showToast(msg);
  }

  handleShakeWhack(strength, dirX) {
    if (!this.started) return;
    if (!this.el.toyboxOverlay.classList.contains('hidden')) return;
    if (!this.el.summaryOverlay.classList.contains('hidden')) return;

    this._ensureAudio();

    if (this.phase === 'hanging') {
      const power = 0.95 + strength * 0.75;
      const isSwipePower = strength > 1.05;
      this.whackPinata(this.pinataPos.x, this.pinataPos.y, dirX, power, isSwipePower);
    } else if (this.particles.candies.length > 0) {
      // Shaking while candies are on the floor tosses them joyfully up in the air!
      for (const c of this.particles.candies) {
        c.vy -= 260 + Math.random() * 220;
        c.vx += dirX * (120 + Math.random() * 140);
      }
      this.audio.playWhoosh(0.8);
    }
  }

  resize() {
    const stage = document.getElementById('game-stage');
    const rect = stage.getBoundingClientRect();
    this.width = Math.max(320, rect.width);
    this.height = Math.max(420, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);

    this.anchorX = this.width * 0.5;
    const isShort = this.height < 520;
    const isNarrow = this.width <= 720;
    this.anchorY = isShort ? 44 : (isNarrow ? 92 : 68);
    this.floorY = this.height - (isShort ? 56 : (isNarrow ? 114 : 78));

    // Scale piñata beautifully for iPhone, iPad, and Desktop!
    const minDim = Math.min(this.width, this.height);
    this.pinataScale = Math.max(0.76, Math.min(1.38, minDim / 540));
    this.ropeLen = Math.max(135, Math.min(280, this.height * (isNarrow ? 0.34 : 0.33)));

    if (!this.basketX) this.basketX = this.width * 0.5;
    this.basketX = Math.max(60, Math.min(this.width - 60, this.basketX));
  }

  resetRound(playDropSound = false) {
    if (this._littleNextTimer) {
      clearTimeout(this._littleNextTimer);
      this._littleNextTimer = null;
    }

    this.phase = 'hanging';
    const lv = this.challengeLevel;
    this.maxHp = this.mode === 'little' ? 110 : (280 + (lv - 1) * 65);
    this.hp = this.maxHp;
    this.damageStage = 0;
    this.roundScore = 0;
    this.roundCandies = 0;
    this.roundStartTime = 0;
    this.bustTime = 0;
    this.frenzyTimer = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.feverCharge = 0;
    this.feverActiveTimer = 0;
    this.swingCooldown = 0;
    this.stunTimer = 0;
    this.cactusAngle = Math.random() * Math.PI * 2;
    this.cactusDir = Math.random() < 0.5 ? 1 : -1;
    this.ropeBobOffset = 0;
    this.bullseye.radius = this.mode === 'challenge' ? Math.max(19, 26 - (lv - 1) * 1.5) : 26;
    this.candyPopCounter = 0;
    this.roundToy = null;
    this.roundToyIsNew = false;

    this.pendulum.reset();
    this.particles.clearAll();
    this.audio.setIntensity(0);
    this.audio.setFever(false);

    this._moveBullseye();
    this.basketX = this.width * 0.5;

    this.el.littleNextWrap.classList.add('hidden');
    this.el.summaryOverlay.classList.add('hidden');
    this._updateHudMeters();

    if (playDropSound && this.audio.ctx) {
      this.audio.playWhoosh(0.6);
    }
  }

  _moveBullseye() {
    const a = Math.random() * Math.PI * 2;
    const dist = 16 + Math.random() * 34;
    this.bullseye.x = Math.cos(a) * dist;
    this.bullseye.y = Math.sin(a) * dist;
    this.bullseye.pulse = 0;
  }

  _getCactusGuards() {
    if (this.mode !== 'challenge' || this.phase !== 'hanging' || this.challengeLevel < 2) {
      return [];
    }
    const count = this.challengeLevel >= 4 ? 2 : 1;
    const orbitR = 104 * this.pinataScale;
    const guardR = 23 * this.pinataScale;
    const guards = [];
    for (let i = 0; i < count; i++) {
      const a = this.cactusAngle + (i * Math.PI * 2) / count;
      guards.push({
        x: this.pinataPos.x + Math.cos(a) * orbitR,
        y: this.pinataPos.y + Math.sin(a) * orbitR,
        r: guardR,
      });
    }
    return guards;
  }

  _checkCactusHit(x, y) {
    if (this.feverActiveTimer > 0) return false;
    const guards = this._getCactusGuards();
    for (const g of guards) {
      if (Math.hypot(x - g.x, y - g.y) <= g.r + 16) {
        this._triggerCactusStun(g.x, g.y);
        return true;
      }
    }
    return false;
  }

  _triggerCactusStun(cx, cy) {
    this.swingCooldown = 0.55;
    this.stunTimer = 0.55;
    this.combo = 0;
    this.comboTimer = 0;
    this.shakeTime = 0.22;
    this.shakeMag = 10;
    if (navigator.vibrate) navigator.vibrate([20, 20, 20]);
    this.audio.playCactusBonk();
    this.particles.spawnHitBurst(cx, cy, ['#2B9348', '#FFF3B0', '#FF3E8A'], 12, false);
    this.particles.spawnPopText(cx, cy - 28, '🌵 OUCH! STUNNED!', '#FF595E', 1.15);
  }

  _handleTapAt(x, y, power) {
    // 1. Check candies or surprise toys first!
    const collected = this._collectAt(x, y, this.mode === 'little' ? 48 : 38);
    if (collected && this.phase !== 'hanging') return;

    // 2. If piñata is hanging, try to whack it!
    if (this.phase === 'hanging') {
      const def = PINATA_DEFS[this.pinataId] || PINATA_DEFS.donkey;
      const hitRadius = def.hitRadius * this.pinataScale;
      const dist = Math.hypot(x - this.pinataPos.x, y - this.pinataPos.y);

      if (this.mode === 'little') {
        // Toddler-friendly magic: multi-touch & tapping anywhere whacks joyfully!
        if (y < this.floorY + 10) {
          const dirX = x < this.pinataPos.x ? 1 : -1;
          this.whackPinata(this.pinataPos.x + (x - this.pinataPos.x) * 0.28, this.pinataPos.y + (y - this.pinataPos.y) * 0.28, dirX, 1.05, false);
        }
      } else {
        // Challenge mode: 1 bat swing at a time (blocks 10-finger mash cheese!)
        if (this.swingCooldown > 0) return;

        // Check spiky orbiting cactus guards first!
        if (this._checkCactusHit(x, y)) return;

        // Aim at the swinging piñata!
        if (dist <= hitRadius * 1.15) {
          const dirX = x < this.pinataPos.x ? 1 : -1;
          this.whackPinata(x, y, dirX, power, false);
        } else {
          // Whiffed swing! Still animates the bat & plays whoosh so it feels tactile!
          this.swingCooldown = 0.22;
          const side = x < this.width * 0.5 ? -1 : 1;
          this._spawnBatSwing(x, y, side);
          this.audio.playWhoosh(0.65);
          this.combo = 0;
          this.comboTimer = 0;
        }
      }
    }
  }

  _spawnBatSwing(x, y, side) {
    this.batSwings.push({
      x,
      y,
      side,
      progress: 0,
      batType: this.batId,
      isRainbow: this.feverActiveTimer > 0,
    });
    if (this.batSwings.length > 4) this.batSwings.shift();
  }

  whackPinata(hitX, hitY, dirX, power = 1, isFastSwipe = false) {
    if (this.phase !== 'hanging') return;

    // Single-bat swing cooldown in Challenge Mode prevents multi-finger mash cheesing!
    if (this.mode === 'challenge') {
      if (this.swingCooldown > 0) return;
      this.swingCooldown = this.feverActiveTimer > 0 ? 0.15 : 0.25;
    }

    if (!this.roundStartTime) {
      this.roundStartTime = performance.now();
    }
    this.hasWhackedOnce = true;

    const def = PINATA_DEFS[this.pinataId] || PINATA_DEFS.donkey;
    const side = dirX >= 0 ? -1 : 1;
    this._spawnBatSwing(hitX, hitY, side);

    // Check Bullseye hit in Challenge Mode!
    let hitBullseye = false;
    if (this.mode === 'challenge') {
      const cos = Math.cos(this.pendulum.angle);
      const sin = Math.sin(this.pendulum.angle);
      const bx = this.pinataPos.x + (this.bullseye.x * cos - this.bullseye.y * sin) * this.pinataScale;
      const by = this.pinataPos.y + (this.bullseye.x * sin + this.bullseye.y * cos) * this.pinataScale;
      const dBull = Math.hypot(hitX - bx, hitY - by);
      if (dBull <= (this.bullseye.radius + 18) * this.pinataScale) {
        hitBullseye = true;
      }
    }

    const isFever = this.feverActiveTimer > 0;
    const isCrit = hitBullseye || isFastSwipe || isFever || (this.mode === 'little' && Math.random() < 0.25);

    // Combo tracking
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.comboTimer = this.mode === 'little' ? 3.5 : 2.0;

    // Damage calculation (Challenge rewards precision Star Crits & Fast Swipes over lazy taps!)
    let dmg = 10 * power;
    if (this.mode === 'challenge') {
      dmg = isFastSwipe ? (18 * Math.min(1.65, power)) : 11;
      if (hitBullseye) dmg += isFastSwipe ? 22 : 25;
      if (isFever) dmg *= 1.75;
      // Reverse cactus orbit on a juicy Star Crit!
      if (hitBullseye) this.cactusDir *= -1;
    } else {
      dmg = 10 + Math.random() * 2.5;
    }
    this.hp = Math.max(0, this.hp - dmg);

    // Charge Rainbow Fever in Challenge Mode!
    if (this.mode === 'challenge' && !isFever) {
      this.feverCharge = Math.min(100, this.feverCharge + (hitBullseye ? 28 : isFastSwipe ? 18 : 9));
      if (this.feverCharge >= 100) {
        this.feverActiveTimer = 5.0;
        this.feverCharge = 100;
        this.audio.setFever(true);
        this.showBanner('🌈 RAINBOW SMASH FEVER! 2X POWER!');
      }
    }

    // Score (Challenge Mode)
    const mult = Math.min(5, 1 + Math.floor(this.combo / 3));
    const pts = Math.round((hitBullseye ? 120 : isFastSwipe ? 80 : 35) * mult * (isFever ? 2 : 1));
    this.roundScore += pts;

    // Physics impulse + hit-stop + screen shake
    this.pendulum.applyHit(dirX, power, isCrit);
    this.shakeTime = isCrit ? 0.18 : 0.1;
    this.shakeMag = isCrit ? 11 : 5.5;
    if (isCrit && this.mode === 'challenge') {
      this.hitStop = 0.042;
    }

    // Haptic vibration on Android / browsers supporting it
    if (navigator.vibrate) {
      navigator.vibrate(isCrit ? 28 : 14);
    }

    // Audio & Particles
    this.audio.playWhack(this.batId, power, this.combo, isCrit);
    this.particles.spawnHitBurst(hitX, hitY, def.stripes, isCrit ? 22 : 13, isCrit);

    // Floating joyful comic word
    const word = hitBullseye
      ? `STAR CRIT! +${pts}`
      : isCrit
        ? COMIC_WORDS_CRIT[Math.floor(Math.random() * COMIC_WORDS_CRIT.length)]
        : COMIC_WORDS_NORMAL[Math.floor(Math.random() * COMIC_WORDS_NORMAL.length)];
    const wordColor = isFever ? '#00F5D4' : isCrit ? '#FFE066' : '#FFFFFF';
    this.particles.spawnPopText(hitX, hitY - 24, word, wordColor, isCrit ? 1.25 : 0.96);

    if (this.mode === 'challenge' && this.combo >= 3) {
      this.particles.spawnPopText(this.pinataPos.x, this.pinataPos.y - 78 * this.pinataScale, `x${this.combo} COMBO!`, '#FF5EA0', 1.05);
    }

    // Relocate bullseye after hit
    if (hitBullseye || Math.random() < 0.45) {
      this._moveBullseye();
    }

    // Progressive crack stages & stray candy leaks!
    const damageRatio = 1 - this.hp / this.maxHp;
    this.audio.setIntensity(damageRatio);

    const newStage = damageRatio >= 0.74 ? 3 : damageRatio >= 0.48 ? 2 : damageRatio >= 0.22 ? 1 : 0;
    if (newStage > this.damageStage) {
      this.damageStage = newStage;
      this.audio.playCrack();
      this.particles.spawnPopText(this.pinataPos.x, this.pinataPos.y - 44, 'CRACK!', '#FFB703', 1.25);
    }

    // Leak 1-2 joyful candies once cracked!
    if (damageRatio > 0.38 && Math.random() < 0.65) {
      this.particles.spawnStrayCandy(this.pinataPos.x, this.pinataPos.y + 20, this.pinataScale);
    }

    this._updateHudMeters();

    // Did it BURST?!
    if (this.hp <= 0) {
      this._burstPinata();
    }
  }

  _burstPinata() {
    this.phase = 'frenzy';
    this.bustTime = this.roundStartTime ? (performance.now() - this.roundStartTime) / 1000 : 1.0;

    // Pick a Surprise Toy to pop out!
    const toy = pickRandomToy(this.save.toys);
    this.roundToy = toy;
    this.roundToyIsNew = !this.save.toys[toy.id];

    // Record bust
    this.save.totalBusted = (this.save.totalBusted || 0) + 1;
    writeSave(this.save);

    // Massive celebratory explosion!
    this.hitStop = 0.06;
    this.shakeTime = 0.45;
    this.shakeMag = 18;
    if (navigator.vibrate) navigator.vibrate([40, 30, 80]);

    const def = PINATA_DEFS[this.pinataId];
    this.audio.playBurstFanfare();
    this.particles.spawnHitBurst(this.pinataPos.x, this.pinataPos.y, def.stripes, 45, true);
    this.particles.spawnConfettiCannon(this.pinataPos.x, this.pinataPos.y, 110);
    this.particles.spawnCandyAvalanche(
      this.pinataPos.x,
      this.pinataPos.y,
      this.mode === 'little' ? 38 : 52,
      toy,
      this.pinataScale
    );
    this.particles.spawnPopText(this.pinataPos.x, this.pinataPos.y - 20, '🎉 ¡FIESTA BOOM! 🎉', '#FFE066', 1.55);

    this.el.meterBar.classList.add('hidden');

    if (this.mode === 'little') {
      this.showBanner('🍬 Pop the Candies & Tilt to Roll! 🍬', 3400);
      // Gently show "Hang Another Piñata!" after 2.2s so toddlers can pop as long as they want
      this._littleNextTimer = window.setTimeout(() => {
        if (this.mode === 'little' && this.phase !== 'hanging') {
          this.phase = 'done';
          this.el.littleNextWrap.classList.remove('hidden');
        }
      }, 2200);
    } else {
      // Challenge 8-second Candy Frenzy with Tilt Basket!
      this.frenzyTimer = 8.0;
      this.showBanner('🧺 CANDY FRENZY! TILT & SWIPE! 🍬', 2600);
    }
  }

  _collectAt(x, y, extraRadius = 36) {
    let hitAny = false;

    // Collect Candies
    for (const c of this.particles.candies) {
      if (c.collected) continue;
      if (Math.hypot(x - c.x, y - c.y) <= c.r + extraRadius) {
        this._awardCandy(c, false);
        hitAny = true;
      }
    }

    // Collect Surprise Toys!
    for (const t of this.particles.toys) {
      if (t.collected) continue;
      if (Math.hypot(x - t.x, y - t.y) <= t.r + extraRadius + 10) {
        this._awardToy(t);
        hitAny = true;
      }
    }

    return hitAny;
  }

  _awardCandy(c, fromBasket = false) {
    c.collected = true;
    this.candyPopCounter++;
    this.roundCandies++;
    this.save.totalCandies = (this.save.totalCandies || 0) + 1;

    const pts = (c.golden ? 150 : 50) * (fromBasket ? 2 : 1);
    this.roundScore += pts;

    this.audio.playCandyPop(this.candyPopCounter);
    this.particles.spawnHitBurst(c.x, c.y, [c.color, '#FFE066', '#FFFFFF'], 7, c.golden);
    this.particles.spawnPopText(
      c.x,
      c.y - 12,
      this.mode === 'challenge' ? `+${pts}` : (c.golden ? '✨ YUM! ✨' : '🍬 POP!'),
      c.golden ? '#FFD700' : '#FFFFFF',
      c.golden ? 1.12 : 0.86
    );

    this._bumpStat(this.el.statCandies, this.mode === 'little' ? this.save.totalCandies : this.roundCandies);
    this._updateHudMeters();
  }

  _awardToy(t) {
    t.collected = true;
    const toy = t.toy;
    const isNew = !this.save.toys[toy.id];
    this.save.toys[toy.id] = (this.save.toys[toy.id] || 0) + 1;
    writeSave(this.save);
    this._syncToyboxBadge();

    this.roundScore += toy.rarity === 'legendary' ? 600 : toy.rarity === 'rare' ? 350 : 200;
    this.audio.playToyUnlock(toy.rarity === 'legendary');
    this.particles.spawnConfettiCannon(t.x, t.y, 45);
    this.particles.spawnPopText(t.x, t.y - 24, `🎁 ${toy.name}!`, '#FFD700', 1.25);

    if (this.mode === 'little') {
      this.showBanner(isNew ? `🎁 NEW TOY: ${toy.name}!` : `🎁 Found ${toy.name}!`, 2600);
    }
  }

  _finishChallengeRound() {
    this.phase = 'done';
    this.audio.setFever(false);

    // Auto-unlock any uncollected surprise toy on the ground so players never lose their reward!
    for (const t of this.particles.toys) {
      if (!t.collected) {
        this.save.toys[t.toy.id] = (this.save.toys[t.toy.id] || 0) + 1;
        t.collected = true;
      }
    }

    const clearedLevel = this.challengeLevel;
    this.challengeLevel = clearedLevel + 1;
    this.save.challengeLevel = this.challengeLevel;
    if (this.challengeLevel > (this.save.bestLevel || 1)) {
      this.save.bestLevel = this.challengeLevel;
    }

    // Time speed bonus!
    const speedBonus = Math.max(0, Math.round((20 - this.bustTime) * 60));
    this.roundScore += speedBonus;

    let isNewBest = false;
    if (this.roundScore > (this.save.bestScore || 0)) {
      this.save.bestScore = this.roundScore;
      isNewBest = true;
    }
    if (!this.save.bestTime || this.bustTime < this.save.bestTime) {
      this.save.bestTime = Number(this.bustTime.toFixed(1));
    }
    if (this.maxCombo > (this.save.bestCombo || 0)) {
      this.save.bestCombo = this.maxCombo;
    }
    writeSave(this.save);
    this._syncToyboxBadge();

    // Populate Summary Modal
    this.el.summaryTag.textContent = isNewBest
      ? `🏆 LEVEL ${clearedLevel} CLEARED · NEW HIGH SCORE!`
      : `🏆 LEVEL ${clearedLevel} CLEARED!`;
    this.el.summaryHeading.textContent = this.challengeLevel === 2
      ? 'Watch Out: Cactus Guard Next!'
      : this.challengeLevel === 4
        ? 'Double Cactus Boss Next!'
        : '¡OLÉ! PIÑATA BUSTED!';
    this.el.sumScore.textContent = this.roundScore.toLocaleString();
    this.el.sumTime.textContent = `${this.bustTime.toFixed(1)}s`;
    this.el.sumCombo.textContent = `x${Math.max(1, this.maxCombo)}`;
    this.el.sumCandies.textContent = String(this.roundCandies);
    this.el.sumBestLine.textContent = `Best Score: ${this.save.bestScore.toLocaleString()} · Highest Level: LV ${this.save.bestLevel} · Fastest: ${this.save.bestTime}s`;
    this.el.btnPlayAgain.textContent = `🔥 Next Level (LV ${this.challengeLevel}) →`;

    if (this.roundToy) {
      this.el.summaryToyReveal.classList.remove('hidden');
      this.el.summaryToyBadge.textContent = this.roundToyIsNew
        ? `✨ NEW ${this.roundToy.rarity.toUpperCase()} TOY UNLOCKED!`
        : `🎁 BONUS ${this.roundToy.rarity.toUpperCase()} TOY!`;
      this.el.summaryToyName.textContent = this.roundToy.name;
      const tctx = this.el.summaryToyCanvas.getContext('2d');
      tctx.clearRect(0, 0, 96, 96);
      drawToyIcon(tctx, this.roundToy.id, 48, 48, 36);
    } else {
      this.el.summaryToyReveal.classList.add('hidden');
    }

    this.el.summaryOverlay.classList.remove('hidden');
  }

  openToybox() {
    const grid = this.el.toyboxGrid;
    grid.innerHTML = '';

    for (const toy of TOYS) {
      const count = this.save.toys[toy.id] || 0;
      const unlocked = count > 0;
      const slot = document.createElement('div');
      slot.className = `toy-slot ${unlocked ? 'unlocked' : 'locked'} rarity-${toy.rarity}`;
      slot.setAttribute('role', 'listitem');

      const c = document.createElement('canvas');
      c.width = 112;
      c.height = 112;
      const ctx = c.getContext('2d');
      if (unlocked) {
        drawToyIcon(ctx, toy.id, 56, 56, 40);
      } else {
        ctx.fillStyle = '#C9B7A7';
        ctx.font = '700 44px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', 56, 58);
      }

      const name = document.createElement('span');
      name.className = 'toy-slot-name';
      name.textContent = unlocked ? toy.name : 'Mystery Toy';

      const sub = document.createElement('span');
      sub.className = 'toy-slot-count';
      sub.textContent = unlocked
        ? (toy.rarity === 'legendary' ? `★★★ ×${count}` : toy.rarity === 'rare' ? `★★ ×${count}` : `★ ×${count}`)
        : toy.rarity.toUpperCase();

      slot.appendChild(c);
      slot.appendChild(name);
      slot.appendChild(sub);
      grid.appendChild(slot);
    }

    const ownedCount = Object.keys(this.save.toys).filter((k) => this.save.toys[k] > 0).length;
    this.el.toyboxStats.textContent = `Collected: ${ownedCount}/${TOYS.length} · Piñatas Busted: ${this.save.totalBusted || 0} · Candies: ${(this.save.totalCandies || 0).toLocaleString()}`;
    this.el.toyboxOverlay.classList.remove('hidden');
  }

  // ---- UI Sync Helpers ----

  _syncUiFromState() {
    const isLittle = this.mode === 'little';
    this.el.btnModeLittle.classList.toggle('active', isLittle);
    this.el.btnModeLittle.setAttribute('aria-pressed', String(isLittle));
    this.el.btnModeChallenge.classList.toggle('active', !isLittle);
    this.el.btnModeChallenge.setAttribute('aria-pressed', String(!isLittle));

    this.el.statLevelWrap.classList.toggle('hidden', isLittle);
    this.el.statScoreWrap.classList.toggle('hidden', isLittle);
    this.el.statTimerWrap.classList.toggle('hidden', isLittle);
    this.el.feverTrack.classList.toggle('hidden', isLittle);
    this.el.btnTheme.textContent = SKY_ICONS[this.skyTheme] || '☀️';

    this._syncAudioButtons();
    this._syncPickers();
    this._syncToyboxBadge();
    this._updateHudMeters();
  }

  _syncAudioButtons() {
    this.el.btnMusic.classList.toggle('muted', !this.audio.musicEnabled);
    this.el.btnMusic.setAttribute('aria-pressed', String(this.audio.musicEnabled));
    this.el.btnSfx.classList.toggle('muted', !this.audio.sfxEnabled);
    this.el.btnSfx.textContent = this.audio.sfxEnabled ? '🔊' : '🔇';
    this.el.btnSfx.setAttribute('aria-pressed', String(this.audio.sfxEnabled));
  }

  _syncPickers() {
    document.querySelectorAll('[data-pinata]').forEach((b) => {
      b.classList.toggle('active', b.dataset.pinata === this.pinataId);
    });
    document.querySelectorAll('[data-bat]').forEach((b) => {
      b.classList.toggle('active', b.dataset.bat === this.batId);
    });
  }

  _syncToyboxBadge() {
    const owned = Object.keys(this.save.toys).filter((k) => this.save.toys[k] > 0).length;
    this.el.toyboxCount.textContent = `${owned}/${TOYS.length}`;
  }

  _updateHudMeters() {
    const showMeter = this.started && this.phase === 'hanging';
    this.el.meterBar.classList.toggle('hidden', !showMeter);

    const def = PINATA_DEFS[this.pinataId] || PINATA_DEFS.donkey;
    const pct = Math.max(0, Math.min(100, (this.hp / this.maxHp) * 100));
    this.el.hpFill.style.width = `${pct}%`;
    this.el.hpLabel.textContent = this.mode === 'little'
      ? (pct > 55 ? 'Keep Whacking! 🎈' : pct > 22 ? 'Almost Cracked! ✨' : 'About to POP! 🎉')
      : `LV ${this.challengeLevel} · ${Math.ceil(pct)}% · ${def.name}`;

    this.el.feverFill.style.width = `${Math.min(100, this.feverCharge)}%`;
    this.el.statLevel.textContent = `LV ${this.challengeLevel}`;
    this.el.statCandies.textContent = String(this.mode === 'little' ? (this.save.totalCandies || 0) : this.roundCandies);
    this.el.statScore.textContent = this.roundScore.toLocaleString();
  }

  _bumpStat(el, val) {
    el.textContent = String(val);
    const pill = el.closest('.stat-pill');
    if (pill) {
      pill.classList.remove('bump');
      void pill.offsetWidth;
      pill.classList.add('bump');
      setTimeout(() => pill.classList.remove('bump'), 150);
    }
  }

  showToast(msg, duration = 2400) {
    this.el.toast.textContent = msg;
    this.el.toast.classList.remove('hidden');
    if (this._toastTimer) clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.el.toast.classList.add('hidden');
    }, duration);
  }

  showBanner(msg, duration = 2200) {
    this.el.bannerAlert.textContent = msg;
    this.el.bannerAlert.classList.remove('hidden');
    if (this._bannerTimer) clearTimeout(this._bannerTimer);
    this._bannerTimer = setTimeout(() => {
      this.el.bannerAlert.classList.add('hidden');
    }, duration);
  }

  // ---- Main Simulation & Render Loop ----

  _loop(now) {
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this._lastFrame) / 1000));
    this._lastFrame = now;

    this._update(rawDt, now / 1000);
    this._render(now / 1000);

    requestAnimationFrame((t) => this._loop(t));
  }

  _update(dt, time) {
    // Hit-stop freeze for crunchy impact!
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      return;
    }

    const tiltX = this.motion.getTiltX();
    const beatPulse = this.audio.getBeatPulse();
    const damageRatio = 1 - this.hp / this.maxHp;

    // Update clouds
    for (const c of this.clouds) {
      c.x += (c.speed + tiltX * 16) * dt;
      if (c.x > this.width + 140) c.x = -140;
      if (c.x < -160) c.x = this.width + 120;
    }

    // Update timers
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.swingCooldown > 0) this.swingCooldown = Math.max(0, this.swingCooldown - dt);
    if (this.stunTimer > 0) this.stunTimer = Math.max(0, this.stunTimer - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.feverActiveTimer > 0) {
      this.feverActiveTimer -= dt;
      this.feverCharge = Math.max(0, (this.feverActiveTimer / 5.0) * 100);
      this.el.feverFill.style.width = `${this.feverCharge}%`;
      if (this.feverActiveTimer <= 0) {
        this.feverActiveTimer = 0;
        this.feverCharge = 0;
        this.audio.setFever(false);
      }
    }

    // Update timer display in Challenge mode
    if (this.mode === 'challenge' && this.started) {
      if (this.phase === 'hanging') {
        const elapsed = this.roundStartTime ? (performance.now() - this.roundStartTime) / 1000 : 0;
        this.el.statTimer.textContent = `${elapsed.toFixed(1)}s`;
      } else if (this.phase === 'frenzy') {
        this.frenzyTimer = Math.max(0, this.frenzyTimer - dt);
        this.el.statTimer.textContent = `🍬 ${this.frenzyTimer.toFixed(1)}s`;

        // Tilt controls the Fiesta Basket smoothly!
        this.basketX += tiltX * 680 * dt;
        this.basketX = Math.max(58, Math.min(this.width - 58, this.basketX));

        // Basket catches falling/rolling candies & toys for 2x bonus!
        const basketY = this.floorY - 18;
        for (const c of this.particles.candies) {
          if (!c.collected && Math.abs(c.x - this.basketX) < 58 && Math.abs(c.y - basketY) < 42) {
            this._awardCandy(c, true);
          }
        }
        for (const t of this.particles.toys) {
          if (!t.collected && Math.abs(t.x - this.basketX) < 62 && Math.abs(t.y - basketY) < 46) {
            this._awardToy(t);
          }
        }

        const allCollected = this.particles.candies.length === 0 && this.particles.toys.length === 0;
        if (this.frenzyTimer <= 0 || allCollected) {
          this._finishChallengeRound();
        }
      }
    }

    // Update Pendulum Piñata + Challenge Mode Party Rope-Tug & Cactus Orbit!
    this.pendulum.update(dt, tiltX, damageRatio, beatPulse);
    if (this.mode === 'challenge' && this.phase === 'hanging' && this.started) {
      const lv = this.challengeLevel;
      const bobSpeed = 1.9 + Math.min(2.6, (lv - 1) * 0.42) + damageRatio * 0.9;
      const bobAmp = Math.min(46, 16 + (lv - 1) * 8 + damageRatio * 14);
      this.ropeBobOffset = Math.sin(time * bobSpeed) * bobAmp;
      const orbitSpeed = (1.55 + Math.min(2.2, (lv - 2) * 0.45)) * this.cactusDir;
      this.cactusAngle += orbitSpeed * dt;
    } else {
      this.ropeBobOffset *= 0.9;
    }

    const totalRope = this.ropeLen + this.pendulum.stretch + this.ropeBobOffset;
    this.pinataPos.x = this.anchorX + Math.sin(this.pendulum.angle) * totalRope;
    this.pinataPos.y = this.anchorY + Math.cos(this.pendulum.angle) * totalRope;

    this.bullseye.pulse += dt * 6;

    // Update Bat Swings
    for (let i = this.batSwings.length - 1; i >= 0; i--) {
      this.batSwings[i].progress += dt * 4.4;
      if (this.batSwings[i].progress >= 1) this.batSwings.splice(i, 1);
    }

    // Update Particles & Physical Candies
    this.particles.update(dt, this.width, this.height, this.floorY, tiltX);
  }

  _render(time) {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Camera Shake
    if (this.shakeTime > 0) {
      const m = this.shakeMag * (this.shakeTime / 0.25);
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }

    const tiltX = this.motion.getTiltX();
    const beatPulse = this.audio.getBeatPulse();

    // 1. Sky, Sun/Moon, Clouds & Courtyard Horizon
    this._drawBackdrop(ctx, time, tiltX, beatPulse);

    // 2. Papel Picado Banners & Glowing Fiesta String Lights
    this._drawPapelPicado(ctx, time, tiltX, beatPulse);

    // 3. Courtyard Ground Shadow & Terrace Floor
    this._drawCourtyardFloor(ctx);

    // 4. Hanging Rope & Piñata (if intact) + Orbiting Cactus Guards (Challenge LV 2+)
    if (this.phase === 'hanging') {
      this._drawHangingPinata(ctx, time);
      const guards = this._getCactusGuards();
      const disabled = this.feverActiveTimer > 0;
      for (const g of guards) {
        drawCactusGuard(ctx, g.x, g.y, g.r, time, disabled);
      }
    }

    // 5. Challenge Mode Candy Frenzy Basket
    if (this.phase === 'frenzy' && this.mode === 'challenge') {
      this._drawFiestaBasket(ctx, this.basketX, this.floorY - 12);
    }

    // 6. Particles, Confetti, Candies & Surprise Toys
    this._drawParticles(ctx, time);

    // 7. Swipe Ribbon Trails & Animated Bats
    this._drawSwipeTrails(ctx);
    for (const swing of this.batSwings) {
      drawBatSwing(ctx, swing);
    }

    // 8. Gentle On-Canvas Onboarding Cue before first hit
    if (this.started && this.phase === 'hanging' && !this.hasWhackedOnce) {
      this._drawFirstHitHint(ctx, time);
    }

    ctx.restore();
  }

  _drawBackdrop(ctx, time, tiltX, beatPulse) {
    const w = this.width;
    const h = this.height;
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);

    if (this.skyTheme === 'sunset') {
      skyGrad.addColorStop(0, '#4A1942');
      skyGrad.addColorStop(0.35, '#C83E4D');
      skyGrad.addColorStop(0.7, '#FF9F1C');
      skyGrad.addColorStop(1, '#FFE6A7');
    } else if (this.skyTheme === 'night') {
      skyGrad.addColorStop(0, '#0D1B3E');
      skyGrad.addColorStop(0.55, '#1D3557');
      skyGrad.addColorStop(1, '#3D2C5E');
    } else {
      skyGrad.addColorStop(0, '#38B6FF');
      skyGrad.addColorStop(0.55, '#8CE0FF');
      skyGrad.addColorStop(1, '#FFF1B8');
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(-20, -20, w + 40, h + 40);

    // Rainbow Fever Background Aura!
    if (this.feverActiveTimer > 0) {
      const feverGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.45, Math.max(w, h) * 0.7);
      feverGrad.addColorStop(0, `hsla(${(time * 180) % 360}, 100%, 65%, 0.28)`);
      feverGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = feverGrad;
      ctx.fillRect(0, 0, w, h);
    }

    // Sunbeams or Twinkling Stars
    if (this.skyTheme === 'night') {
      for (const st of this.stars) {
        const a = 0.4 + Math.sin(time * 3 + st.phase) * 0.5;
        ctx.fillStyle = `rgba(255, 250, 210, ${Math.max(0.15, a)})`;
        ctx.beginPath();
        ctx.arc(st.rx * w, st.ry * h, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Crescent Moon
      ctx.save();
      ctx.translate(w * 0.82, h * 0.22);
      ctx.fillStyle = '#FFF3B0';
      ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#15284B';
      ctx.beginPath(); ctx.arc(12, -6, 28, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else {
      // Rotating Warm Sun & Soft Rays
      const sunX = w * 0.82;
      const sunY = this.skyTheme === 'sunset' ? h * 0.52 : h * 0.2;
      ctx.save();
      ctx.translate(sunX, sunY);
      ctx.rotate(time * 0.12);
      ctx.fillStyle = this.skyTheme === 'sunset' ? 'rgba(255, 224, 102, 0.14)' : 'rgba(255, 255, 220, 0.22)';
      for (let i = 0; i < 12; i++) {
        ctx.rotate((Math.PI * 2) / 12);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-18, -220);
        ctx.lineTo(18, -220);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = this.skyTheme === 'sunset' ? '#FFD166' : '#FFF3B0';
      ctx.beginPath();
      ctx.arc(0, 0, 38 + beatPulse * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Fluffy Clouds
    ctx.fillStyle = this.skyTheme === 'night'
      ? 'rgba(130, 160, 215, 0.16)'
      : this.skyTheme === 'sunset'
        ? 'rgba(255, 214, 165, 0.45)'
        : 'rgba(255, 255, 255, 0.72)';
    for (const c of this.clouds) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(c.s, c.s);
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.arc(24, -8, 32, 0, Math.PI * 2);
      ctx.arc(54, -2, 26, 0, Math.PI * 2);
      ctx.arc(26, 10, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Soft Distant Fiesta Courtyard Bushes & Adobe Wall
    const wallY = this.floorY - 42;
    ctx.fillStyle = this.skyTheme === 'night' ? '#2B2340' : this.skyTheme === 'sunset' ? '#D46A4E' : '#F4C08A';
    ctx.fillRect(0, wallY, w, this.floorY - wallY);
    ctx.fillStyle = this.skyTheme === 'night' ? '#3B2F56' : this.skyTheme === 'sunset' ? '#E38B64' : '#F9D6A5';
    ctx.fillRect(0, wallY, w, 8);

    // Friendly rolling garden shrubs along courtyard edges
    ctx.fillStyle = this.skyTheme === 'night' ? '#1B4332' : '#52B788';
    for (let x = -20; x < w + 60; x += 72) {
      const r = 24 + (Math.sin(x * 0.13) + 1) * 9;
      ctx.beginPath();
      ctx.arc(x, this.floorY - 4, r, Math.PI, 0);
      ctx.fill();
    }
  }

  _drawPapelPicado(ctx, time, tiltX, beatPulse) {
    const w = this.width;
    const sway = Math.sin(time * 2.2) * 8 + tiltX * 22;

    // Two festively draped paper flag strings across the upper sky
    const edgeY = Math.max(44, this.anchorY - 10);
    const strings = [
      { x0: -10, y0: edgeY, x1: w * 0.52, y1: this.anchorY + 6, sag: 46 },
      { x0: w * 0.48, y0: this.anchorY + 6, x1: w + 10, y1: edgeY, sag: 46 },
    ];

    strings.forEach((st, sIdx) => {
      const cx = (st.x0 + st.x1) * 0.5 + sway * 0.6;
      const cy = (st.y0 + st.y1) * 0.5 + st.sag;

      // String line
      ctx.strokeStyle = 'rgba(58, 28, 16, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(st.x0, st.y0);
      ctx.quadraticCurveTo(cx, cy, st.x1, st.y1);
      ctx.stroke();

      // Colorful cut-paper flags + glowing fiesta bulbs!
      const count = 8;
      for (let i = 1; i < count; i++) {
        const t = i / count;
        const it = 1 - t;
        const px = it * it * st.x0 + 2 * it * t * cx + t * t * st.x1;
        const py = it * it * st.y0 + 2 * it * t * cy + t * t * st.y1;

        const flagW = Math.max(20, Math.min(34, w / 28));
        const flagH = flagW * 1.15;
        const flagCol = PAPEL_COLORS[(i + sIdx * 3) % PAPEL_COLORS.length];

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(tiltX * 0.25 + Math.sin(time * 3.2 + i) * 0.08);
        ctx.fillStyle = flagCol;
        ctx.beginPath();
        ctx.moveTo(-flagW * 0.5, 0);
        ctx.lineTo(flagW * 0.5, 0);
        ctx.lineTo(flagW * 0.44, flagH);
        ctx.lineTo(0, flagH - 7);
        ctx.lineTo(-flagW * 0.44, flagH);
        ctx.closePath();
        ctx.fill();

        // Traditional punched papel picado diamond cutout
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.moveTo(0, flagH * 0.28);
        ctx.lineTo(5, flagH * 0.5);
        ctx.lineTo(0, flagH * 0.72);
        ctx.lineTo(-5, flagH * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Warm String Bulb pulsing with music!
        if (i % 2 === 0) {
          const glowR = (this.skyTheme === 'night' ? 14 : 9) + beatPulse * 6;
          ctx.fillStyle = this.skyTheme === 'night'
            ? `rgba(255, 224, 102, ${0.42 + beatPulse * 0.3})`
            : `rgba(255, 236, 153, ${0.28 + beatPulse * 0.25})`;
          ctx.beginPath();
          ctx.arc(px, py + 3, glowR, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#FFF9DB';
          ctx.beginPath();
          ctx.arc(px, py + 3, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });
  }

  _drawCourtyardFloor(ctx) {
    const w = this.width;
    const h = this.height;

    // Warm Fiesta Terracotta Courtyard Terrace
    const floorGrad = ctx.createLinearGradient(0, this.floorY, 0, h);
    if (this.skyTheme === 'night') {
      floorGrad.addColorStop(0, '#5E3A4C');
      floorGrad.addColorStop(1, '#362133');
    } else {
      floorGrad.addColorStop(0, '#F4A261');
      floorGrad.addColorStop(1, '#D97B43');
    }
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, this.floorY, w, h - this.floorY);

    // Crisp rim highlight
    ctx.fillStyle = 'rgba(255, 245, 220, 0.35)';
    ctx.fillRect(0, this.floorY, w, 4);

    // Subtle ground shadow directly under the swinging piñata!
    if (this.phase === 'hanging') {
      const heightRatio = Math.max(0.3, Math.min(1, (this.pinataPos.y / this.floorY)));
      ctx.fillStyle = 'rgba(58, 28, 16, 0.16)';
      ctx.beginPath();
      ctx.ellipse(this.pinataPos.x, this.floorY + 12, 68 * this.pinataScale * heightRatio, 14 * heightRatio, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawHangingPinata(ctx, time) {
    const def = PINATA_DEFS[this.pinataId];
    const damageRatio = 1 - this.hp / this.maxHp;

    // Calculate top loop attachment point in world coordinates
    const cos = Math.cos(this.pendulum.angle);
    const sin = Math.sin(this.pendulum.angle);
    const ax = (def.anchorX || 0) * this.pinataScale;
    const ay = def.anchorY * this.pinataScale;
    const loopWorldX = this.pinataPos.x + (ax * cos - ay * sin);
    const loopWorldY = this.pinataPos.y + (ax * sin + ay * cos);

    // Draw braided fiesta rope from top anchor to piñata loop
    ctx.save();
    ctx.strokeStyle = '#6B4423';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(this.anchorX, 0);
    ctx.lineTo(this.anchorX, this.anchorY);
    ctx.lineTo(loopWorldX, loopWorldY);
    ctx.stroke();

    ctx.strokeStyle = '#E6BE8A';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([7, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Knot circle at anchor
    ctx.fillStyle = '#C68B59';
    ctx.strokeStyle = '#3A1C10';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(this.anchorX, this.anchorY, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Draw Piñata Body with Pendulum Angle + Squash & Stretch!
    ctx.save();
    ctx.translate(this.pinataPos.x, this.pinataPos.y);
    ctx.rotate(this.pendulum.angle);

    // Nervous tremble when about to burst!
    if (damageRatio > 0.72) {
      ctx.translate((Math.random() - 0.5) * 4.5, (Math.random() - 0.5) * 4.5);
    }

    ctx.scale(this.pinataScale * this.pendulum.squashX, this.pinataScale * this.pendulum.squashY);

    // Drop shadow for crisp separation against bright sky
    ctx.shadowColor = 'rgba(58, 28, 16, 0.24)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 8;

    drawPinata(ctx, this.pinataId, {
      time,
      mood: this.pendulum.mood,
      omega: this.pendulum.omega,
      damageRatio,
    });

    ctx.shadowColor = 'transparent';

    // Bright white impact flash ring
    if (this.pendulum.hitFlash > 0.05) {
      ctx.fillStyle = `rgba(255, 255, 255, ${this.pendulum.hitFlash * 0.35})`;
      ctx.beginPath();
      ctx.arc(0, 0, 82, 0, Math.PI * 2);
      ctx.fill();
    }

    // Challenge Mode Glowing Star Bullseye!
    if (this.mode === 'challenge' && this.started) {
      const pulse = 1 + Math.sin(this.bullseye.pulse) * 0.16;
      ctx.save();
      ctx.translate(this.bullseye.x, this.bullseye.y);
      ctx.scale(pulse, pulse);
      ctx.strokeStyle = 'rgba(255, 230, 102, 0.85)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, this.bullseye.radius, 0, Math.PI * 2);
      ctx.stroke();
      drawMiniStar(ctx, 0, 0, 15, '#FFE066', '#D61F69');
      ctx.restore();
    }

    ctx.restore();
  }

  _drawFiestaBasket(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);

    // Woven basket body
    ctx.fillStyle = '#E09F3E';
    ctx.strokeStyle = '#3A1C10';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-54, -18);
    ctx.lineTo(54, -18);
    ctx.lineTo(40, 24);
    ctx.lineTo(-40, 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Festive woven stripes
    ctx.strokeStyle = '#FF3E8A';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-48, -2); ctx.lineTo(48, -2);
    ctx.stroke();
    ctx.strokeStyle = '#00BBF9';
    ctx.beginPath();
    ctx.moveTo(-44, 11); ctx.lineTo(44, 11);
    ctx.stroke();

    // Rim
    ctx.fillStyle = '#FFB703';
    ctx.strokeStyle = '#3A1C10';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-58, -25, 116, 12, 6);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  _drawParticles(ctx, time) {
    // 1. Impact Rings
    for (const r of this.particles.rings) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, r.life);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 5 * r.life;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Tissue-Paper Shreds
    for (const p of this.particles.shreds) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life * 2);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
      ctx.restore();
    }

    // 3. 3D Confetti Ribbons
    for (const c of this.particles.confetti) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, c.life);
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.scale(Math.cos(c.flip), 1);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
      ctx.restore();
    }

    // 4. Physical Candies
    for (const c of this.particles.candies) {
      drawCandy(ctx, c);
    }

    // 5. Glowing Surprise Toys!
    for (const t of this.particles.toys) {
      ctx.save();
      ctx.translate(t.x, t.y);
      const glow = 1 + Math.sin(t.glowPhase) * 0.14;
      const radGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, t.r * 1.9 * glow);
      radGrad.addColorStop(0, 'rgba(255, 230, 102, 0.92)');
      radGrad.addColorStop(1, 'rgba(255, 230, 102, 0)');
      ctx.fillStyle = radGrad;
      ctx.beginPath();
      ctx.arc(0, 0, t.r * 1.9 * glow, 0, Math.PI * 2);
      ctx.fill();

      // White sticker badge circle
      ctx.fillStyle = '#FFFBF2';
      ctx.strokeStyle = '#FFB703';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, t.r * 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      drawToyIcon(ctx, t.toy.id, 0, 0, t.r * 0.85);
      ctx.restore();
    }

    // 6. Sparkle Stars
    for (const s of this.particles.sparkles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      drawMiniStar(ctx, s.x, s.y, s.size, s.color, null);
      ctx.restore();
    }

    // 7. Comic Pop Texts
    for (const p of this.particles.popTexts) {
      const ratio = p.life / p.maxLife;
      const popScale = p.scale * (ratio > 0.82 ? 1.25 - (ratio - 0.82) * 1.2 : 1);
      ctx.save();
      ctx.globalAlpha = Math.min(1, ratio * 2.2);
      ctx.translate(p.x, p.y);
      ctx.scale(popScale, popScale);
      ctx.font = '700 28px Fredoka, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#3A1C10';
      ctx.lineJoin = 'round';
      ctx.strokeText(p.text, 0, 0);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, 0, 0);
      ctx.restore();
    }
  }

  _drawSwipeTrails(ctx) {
    const now = performance.now();
    for (const trail of this.swipeTrails.values()) {
      if (trail.length < 2) continue;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < trail.length; i++) {
        const prev = trail[i - 1];
        const curr = trail[i];
        const age = (now - curr.t) / 220;
        if (age > 1) continue;
        const frac = i / trail.length;
        ctx.strokeStyle = this.feverActiveTimer > 0
          ? `hsla(${(i * 28 + now * 0.3) % 360}, 95%, 60%, ${(1 - age) * 0.85})`
          : `rgba(255, 255, 255, ${(1 - age) * 0.72})`;
        ctx.lineWidth = 4 + frac * 14;
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawFirstHitHint(ctx, time) {
    const bounce = Math.sin(time * 5) * 7;
    const hintY = Math.min(this.floorY - 36, this.pinataPos.y + 125 * this.pinataScale + bounce);
    const label = this.mode === 'little'
      ? '👆 Tap or Shake to Whack!'
      : (this.challengeLevel >= 2
          ? '⚡ Swipe ⭐ Star & Dodge 🌵 Cacti!'
          : '⚡ Swipe Fast or Hit ⭐ Star!');

    ctx.save();
    ctx.font = '700 18px Fredoka, system-ui, sans-serif';
    const tw = ctx.measureText(label).width;
    const pw = tw + 30;
    const ph = 38;
    ctx.fillStyle = 'rgba(58, 28, 16, 0.78)';
    ctx.beginPath();
    ctx.roundRect(this.width * 0.5 - pw * 0.5, hintY - ph * 0.5, pw, ph, 999);
    ctx.fill();

    ctx.fillStyle = '#FFE066';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, this.width * 0.5, hintY + 1);
    ctx.restore();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__pinataGame = new PinataPartyGame();
});

// Register Offline PWA Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Ignore if running in unsupported context
    });
  });
}
