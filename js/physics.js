// ==========================================================================
// Fiesta Physics Engine — Pendulum Rope + Tilt-Responsive Candies & Particles
// ==========================================================================

const CANDY_COLORS = [
  '#FF3E8A', '#FFB703', '#00BBF9', '#70E000',
  '#8338EC', '#FF6B35', '#FF85A1', '#2EC4B6',
];

const CANDY_SHAPES = ['wrapper', 'lollipop', 'star', 'coin', 'jelly', 'mint'];

export class PendulumPinata {
  constructor() {
    this.angle = 0;       // radians from straight down
    this.omega = 0;       // angular velocity
    this.stretch = 0;     // rope elastic bounce offset
    this.stretchVel = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.squashVelX = 0;
    this.squashVelY = 0;
    this.hitFlash = 0;
    this.dizzyTimer = 0;
    this.moodTimer = 0;
    this.mood = 'idle';
  }

  reset() {
    this.angle = (Math.random() - 0.5) * 0.22;
    this.omega = 0;
    this.stretch = -38; // playful drop-in bounce!
    this.stretchVel = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.squashVelX = 0;
    this.squashVelY = 0;
    this.hitFlash = 0;
    this.dizzyTimer = 0;
    this.moodTimer = 0;
    this.mood = 'idle';
  }

  applyHit(dirX, power = 1, isCrit = false) {
    // Impart real pendulum whip impulse
    const kick = (dirX || (Math.random() < 0.5 ? 1 : -1)) * (2.6 + power * 2.4) * (isCrit ? 1.35 : 1);
    this.omega += kick;
    this.omega = Math.max(-10.5, Math.min(10.5, this.omega));

    // Upward rope pop
    this.stretchVel -= (160 + power * 140);

    // Juicy cartoon squash-and-stretch!
    this.squashX = 1.28 + Math.min(0.24, power * 0.14);
    this.squashY = 0.74 - Math.min(0.14, power * 0.08);
    this.hitFlash = 1;

    if (isCrit) {
      this.dizzyTimer = 1.1;
      this.mood = 'dizzy';
    } else if (this.dizzyTimer <= 0) {
      this.mood = 'hit';
      this.moodTimer = 0.45;
    }
  }

  update(dt, tiltX, damageRatio, beatPulse) {
    // 1. Pendulum gravity responds directly to device tilt!
    const gravity = 15.5;
    // Equilibrium angle follows tiltX (-0.75 rad .. +0.75 rad)
    const targetAngle = tiltX * 0.78;
    const alpha = -gravity * Math.sin(this.angle - targetAngle);

    // Subtle idle festive sway + beat bounce
    const idleBreeze = Math.sin(performance.now() * 0.0018) * 0.35;
    this.omega += (alpha + idleBreeze) * dt;
    this.omega *= Math.pow(0.985, dt * 60); // air damping
    this.angle += this.omega * dt;

    // Soft angular ceiling so piñata stays happily onscreen
    if (this.angle > 1.28) {
      this.angle = 1.28;
      this.omega *= -0.55;
    } else if (this.angle < -1.28) {
      this.angle = -1.28;
      this.omega *= -0.55;
    }

    // 2. Elastic rope vertical bounce
    const springK = 140;
    const springDamp = 9;
    this.stretchVel += (-springK * this.stretch - springDamp * this.stretchVel) * dt;
    this.stretch += this.stretchVel * dt;

    // 3. Elastic squash-and-stretch recovery
    const targetScaleX = 1 + beatPulse * 0.035;
    const targetScaleY = 1 - beatPulse * 0.025;
    this.squashVelX += ((targetScaleX - this.squashX) * 260 - this.squashVelX * 14) * dt;
    this.squashVelY += ((targetScaleY - this.squashY) * 260 - this.squashVelY * 14) * dt;
    this.squashX += this.squashVelX * dt;
    this.squashY += this.squashVelY * dt;

    this.hitFlash = Math.max(0, this.hitFlash - dt * 5.5);

    if (this.dizzyTimer > 0) {
      this.dizzyTimer -= dt;
      this.mood = 'dizzy';
    } else if (this.moodTimer > 0) {
      this.moodTimer -= dt;
      this.mood = 'hit';
    } else if (damageRatio > 0.74) {
      this.mood = 'nervous';
    } else {
      this.mood = 'idle';
    }
  }
}

export class ParticleSystem {
  constructor() {
    this.shreds = [];
    this.confetti = [];
    this.candies = [];
    this.toys = [];
    this.popTexts = [];
    this.rings = [];
    this.sparkles = [];
  }

  clearAll() {
    this.shreds.length = 0;
    this.confetti.length = 0;
    this.candies.length = 0;
    this.toys.length = 0;
    this.popTexts.length = 0;
    this.rings.length = 0;
    this.sparkles.length = 0;
  }

  clearCandies() {
    this.candies.length = 0;
    this.toys.length = 0;
  }

  spawnHitBurst(x, y, colors, count = 14, isCrit = false) {
    const palette = colors && colors.length ? colors : CANDY_COLORS;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (120 + Math.random() * 280) * (isCrit ? 1.35 : 1);
      this.shreds.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 90,
        w: 8 + Math.random() * 10,
        h: 6 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        color: palette[Math.floor(Math.random() * palette.length)],
        life: 0.9 + Math.random() * 0.7,
        maxLife: 1.5,
        seed: Math.random() * 10,
      });
    }

    // Impact ring
    this.rings.push({
      x,
      y,
      r: 14,
      maxR: isCrit ? 140 : 88,
      color: isCrit ? '#FFE066' : '#FFFFFF',
      life: 1,
    });

    // Sparkle stars
    const stars = isCrit ? 12 : 6;
    for (let i = 0; i < stars; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 240;
      this.sparkles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        size: (isCrit ? 10 : 7) + Math.random() * 7,
        color: isCrit ? '#FFE066' : palette[i % palette.length],
        life: 0.55 + Math.random() * 0.35,
        maxLife: 0.9,
      });
    }
  }

  spawnConfettiCannon(x, y, count = 85) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 160 + Math.random() * 540;
      this.confetti.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 260,
        w: 7 + Math.random() * 8,
        h: 11 + Math.random() * 9,
        color: CANDY_COLORS[Math.floor(Math.random() * CANDY_COLORS.length)],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        flip: Math.random() * Math.PI * 2,
        vflip: 6 + Math.random() * 10,
        life: 2.8 + Math.random() * 2.2,
        maxLife: 5.0,
      });
    }
  }

  spawnCandyAvalanche(x, y, count = 42, toyObj = null, scale = 1) {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI + Math.random() * Math.PI * 2;
      const spd = 150 + Math.random() * 440;
      this.candies.push({
        x: x + (Math.random() - 0.5) * 40,
        y: y + (Math.random() - 0.5) * 40,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 240 - Math.random() * 180,
        r: (15 + Math.random() * 7) * scale,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        color: CANDY_COLORS[Math.floor(Math.random() * CANDY_COLORS.length)],
        accent: CANDY_COLORS[Math.floor(Math.random() * CANDY_COLORS.length)],
        shape: CANDY_SHAPES[Math.floor(Math.random() * CANDY_SHAPES.length)],
        golden: Math.random() < 0.14,
        collected: false,
        pulse: Math.random() * Math.PI * 2,
      });
    }

    if (toyObj) {
      this.toys.push({
        toy: toyObj,
        x,
        y,
        vx: (Math.random() - 0.5) * 200,
        vy: -360,
        r: 28 * scale,
        rot: 0,
        vrot: (Math.random() - 0.5) * 5,
        collected: false,
        glowPhase: 0,
      });
    }
  }

  spawnStrayCandy(x, y, scale = 1) {
    this.candies.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 260,
      vy: -140 - Math.random() * 160,
      r: (14 + Math.random() * 5) * scale,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 9,
      color: CANDY_COLORS[Math.floor(Math.random() * CANDY_COLORS.length)],
      accent: '#FFFFFF',
      shape: CANDY_SHAPES[Math.floor(Math.random() * CANDY_SHAPES.length)],
      golden: false,
      collected: false,
      pulse: 0,
    });
  }

  spawnPopText(x, y, text, color = '#FFE066', scale = 1) {
    this.popTexts.push({
      x,
      y,
      vy: -95,
      text,
      color,
      scale,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  update(dt, width, height, floorY, tiltX) {
    // Gravity responds dramatically & playfully to iPad/iPhone tilt!
    const gx = tiltX * 920;
    const gy = 980;

    // Tissue shreds
    for (let i = this.shreds.length - 1; i >= 0; i--) {
      const p = this.shreds[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.shreds.splice(i, 1);
        continue;
      }
      p.vx += (gx * 0.25 + Math.sin(p.life * 8 + p.seed) * 140) * dt;
      p.vy += 260 * dt;
      p.vx *= 0.96;
      p.vy = Math.min(p.vy, 240);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
    }

    // 3D Confetti
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.life -= dt;
      if (c.life <= 0 || c.y > height + 40) {
        this.confetti.splice(i, 1);
        continue;
      }
      c.vx += (gx * 0.3 + Math.sin(c.flip) * 60) * dt;
      c.vy += 320 * dt;
      c.vx *= 0.975;
      c.vy = Math.min(c.vy, 320);
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vrot * dt;
      c.flip += c.vflip * dt;
    }

    // Physical Bouncing & Tilt-Rolling Candies!
    for (let i = this.candies.length - 1; i >= 0; i--) {
      const c = this.candies[i];
      if (c.collected) {
        this.candies.splice(i, 1);
        continue;
      }
      c.pulse += dt * 5;
      c.vx += gx * dt;
      c.vy += gy * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;

      // Floor collision & roll friction
      if (c.y + c.r > floorY) {
        c.y = floorY - c.r;
        if (Math.abs(c.vy) > 95) {
          c.vy = -c.vy * 0.56;
        } else {
          c.vy = 0;
        }
        c.vx *= Math.pow(0.955, dt * 60);
        c.vrot = c.vx / Math.max(10, c.r);
      }
      // Walls
      if (c.x - c.r < 12) {
        c.x = 12 + c.r;
        c.vx = Math.abs(c.vx) * 0.65;
      } else if (c.x + c.r > width - 12) {
        c.x = width - 12 - c.r;
        c.vx = -Math.abs(c.vx) * 0.65;
      }

      c.rot += c.vrot * dt;
    }

    // Soft candy-to-candy jostle so piles spread joyfully instead of stacking on 1 pixel
    const len = this.candies.length;
    for (let i = 0; i < len; i++) {
      const a = this.candies[i];
      for (let j = i + 1; j < len; j++) {
        const b = this.candies[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minD = (a.r + b.r) * 0.86;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.01 && d2 < minD * minD) {
          const d = Math.sqrt(d2);
          const push = (minD - d) * 0.35;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }

    // Surprise Toy Drops
    for (let i = this.toys.length - 1; i >= 0; i--) {
      const t = this.toys[i];
      if (t.collected) {
        this.toys.splice(i, 1);
        continue;
      }
      t.glowPhase += dt * 5;
      t.vx += gx * 0.85 * dt;
      t.vy += gy * 0.85 * dt;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      if (t.y + t.r > floorY) {
        t.y = floorY - t.r;
        t.vy = Math.abs(t.vy) > 90 ? -t.vy * 0.62 : 0;
        t.vx *= 0.95;
      }
      if (t.x - t.r < 18) { t.x = 18 + t.r; t.vx = Math.abs(t.vx) * 0.7; }
      if (t.x + t.r > width - 18) { t.x = width - 18 - t.r; t.vx = -Math.abs(t.vx) * 0.7; }
      t.rot *= 0.96;
    }

    // Impact Rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt * 3.2;
      r.r += (r.maxR - r.r) * Math.min(1, dt * 11);
      if (r.life <= 0) this.rings.splice(i, 1);
    }

    // Sparkles
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const s = this.sparkles[i];
      s.life -= dt;
      if (s.life <= 0) { this.sparkles.splice(i, 1); continue; }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.94;
      s.vy *= 0.94;
    }

    // Floating Comic Pop Texts
    for (let i = this.popTexts.length - 1; i >= 0; i--) {
      const p = this.popTexts[i];
      p.life -= dt;
      if (p.life <= 0) { this.popTexts.splice(i, 1); continue; }
      p.y += p.vy * dt;
      p.vy *= 0.94;
    }
  }
}

export function drawCandy(ctx, c) {
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.rot);
  const r = c.r;

  if (c.golden) {
    ctx.shadowColor = '#FFD700';
    ctx.shadowBlur = 14;
  }

  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 2.2;

  if (c.shape === 'wrapper') {
    // Twisted candy wrapper ends
    ctx.fillStyle = c.golden ? '#FFD700' : c.color;
    ctx.beginPath();
    ctx.moveTo(-r * 0.8, 0); ctx.lineTo(-r * 1.45, -r * 0.55); ctx.lineTo(-r * 1.45, r * 0.55); ctx.closePath();
    ctx.moveTo(r * 0.8, 0); ctx.lineTo(r * 1.45, -r * 0.55); ctx.lineTo(r * 1.45, r * 0.55); ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Candy oval body
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.95, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Shine stripe
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.2, -r * 0.25, r * 0.42, r * 0.16, -0.25, 0, Math.PI * 2);
    ctx.fill();
  } else if (c.shape === 'lollipop') {
    // Stick
    ctx.strokeStyle = '#FFF8F0';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, r * 0.5); ctx.lineTo(0, r * 1.5); ctx.stroke();
    ctx.strokeStyle = '#3A1C10'; ctx.lineWidth = 2.2;
    ctx.fillStyle = c.golden ? '#FFD700' : c.color;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Swirl
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 3; a += 0.35) {
      const sr = (a / (Math.PI * 3)) * r * 0.65;
      if (a === 0) ctx.moveTo(0, 0);
      else ctx.lineTo(Math.cos(a) * sr, Math.sin(a) * sr);
    }
    ctx.stroke();
  } else if (c.shape === 'coin') {
    ctx.fillStyle = '#FFD700';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#B57B00'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2); ctx.stroke();
  } else if (c.shape === 'mint') {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c.golden ? '#FFB703' : '#FF3E55';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r * 0.82, i * Math.PI * 0.5, i * Math.PI * 0.5 + 0.55);
      ctx.closePath();
      ctx.fill();
    }
  } else if (c.shape === 'star') {
    const spikes = 5;
    ctx.fillStyle = c.golden ? '#FFD700' : c.color;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const rad = i % 2 === 0 ? r : r * 0.5;
      const a = -Math.PI / 2 + (i * Math.PI) / spikes;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else {
    // Jellybean
    ctx.fillStyle = c.golden ? '#FFD700' : c.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.92, r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.25, -r * 0.2, r * 0.34, r * 0.14, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
