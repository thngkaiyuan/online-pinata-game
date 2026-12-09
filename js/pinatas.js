// ==========================================================================
// Handcrafted Paper-Craft Piñatas, Bats & 16 Collectible Surprise Toys
// Pure crisp Canvas2D vector rendering (Retina sharp at any DPR)
// ==========================================================================

export const PINATA_DEFS = {
  donkey: {
    id: 'donkey',
    name: 'Burrito the Donkey',
    stripes: ['#FF3E8A', '#FFB703', '#00BBF9', '#70E000', '#8338EC', '#FF6B35'],
    hitRadius: 96,
    anchorX: -10,
    anchorY: -24,
  },
  unicorn: {
    id: 'unicorn',
    name: 'Sparkle Unicorn',
    stripes: ['#FF99C8', '#FCF6BD', '#A9DEF9', '#E4C1F9', '#FF85A1', '#C8F7DC'],
    hitRadius: 96,
    anchorX: -10,
    anchorY: -22,
  },
  dino: {
    id: 'dino',
    name: 'Chompy T-Rex',
    stripes: ['#38B000', '#70E000', '#00B4D8', '#2EC4B6', '#9EF01A', '#2B9348'],
    hitRadius: 96,
    anchorX: 16,
    anchorY: -84,
  },
  star: {
    id: 'star',
    name: 'Estrella Star',
    stripes: ['#FFB703', '#FF3E8A', '#00BBF9', '#8338EC', '#70E000', '#FF6B35'],
    hitRadius: 98,
    anchorX: 0,
    anchorY: -104,
  },
  rocket: {
    id: 'rocket',
    name: 'Astro Rocket',
    stripes: ['#FF3E55', '#FFF8F0', '#00BBF9', '#FFB703', '#8338EC', '#FF6B35'],
    hitRadius: 92,
    anchorX: 0,
    anchorY: -104,
  },
  octopus: {
    id: 'octopus',
    name: 'Bouncy Octopus',
    stripes: ['#9B5DE5', '#F15BB5', '#00BBF9', '#FEE440', '#00F5D4', '#FF6B6B'],
    hitRadius: 96,
    anchorX: 0,
    anchorY: -72,
  },
};

export const TOYS = [
  { id: 'ducky', name: 'Rubber Ducky', rarity: 'common', color: '#FFD166' },
  { id: 'donut', name: 'Rainbow Donut', rarity: 'common', color: '#FF70A6' },
  { id: 'taco', name: 'Mini Taco', rarity: 'common', color: '#F4A261' },
  { id: 'cupcake', name: 'Party Cupcake', rarity: 'common', color: '#FF99C8' },
  { id: 'star_glasses', name: 'Star Shades', rarity: 'common', color: '#00BBF9' },
  { id: 'maraca', name: 'Fiesta Maraca', rarity: 'common', color: '#70E000' },
  { id: 'soccer', name: 'Fiesta Ball', rarity: 'common', color: '#4CC9F0' },
  { id: 'butterfly', name: 'Paper Butterfly', rarity: 'common', color: '#F15BB5' },
  { id: 'dino_mini', name: 'Pocket Dino', rarity: 'rare', color: '#38B000' },
  { id: 'rocket_mini', name: 'Toy Rocket', rarity: 'rare', color: '#FF595E' },
  { id: 'crown', name: 'Fiesta Crown', rarity: 'rare', color: '#FFB703' },
  { id: 'guitar_mini', name: 'Mini Mariachi', rarity: 'rare', color: '#E76F51' },
  { id: 'rainbow', name: 'Lucky Rainbow', rarity: 'rare', color: '#00BBF9' },
  { id: 'unicorn_charm', name: 'Unicorn Charm', rarity: 'legendary', color: '#E4C1F9' },
  { id: 'golden_pinata', name: 'Golden Piñata', rarity: 'legendary', color: '#FFD700' },
  { id: 'crystal_star', name: 'Supernova Star', rarity: 'legendary', color: '#FF3E8A' },
];

export function pickRandomToy(ownedMap = {}) {
  // Gently favor unowned toys so kids get exciting new unlocks often!
  const unowned = TOYS.filter((t) => !ownedMap[t.id]);
  if (unowned.length > 0 && Math.random() < 0.78) {
    const weighted = [];
    for (const toy of unowned) {
      const w = toy.rarity === 'common' ? 5 : toy.rarity === 'rare' ? 3 : 2;
      for (let i = 0; i < w; i++) weighted.push(toy);
    }
    return weighted[Math.floor(Math.random() * weighted.length)];
  }
  return TOYS[Math.floor(Math.random() * TOYS.length)];
}

// ---- Shared Paper-Craft Fringe Fill Helper ----
function fillRuffledStripes(ctx, stripes, minY, maxY, stripeH = 16, horizontal = false) {
  let idx = 0;
  if (!horizontal) {
    for (let y = minY; y < maxY + stripeH; y += stripeH) {
      ctx.fillStyle = stripes[idx % stripes.length];
      ctx.beginPath();
      ctx.moveTo(-160, y);
      ctx.lineTo(160, y);
      ctx.lineTo(160, y + stripeH + 4);
      // Scalloped tissue-paper fringe along the bottom edge of each stripe
      const scallopW = 12;
      for (let x = 160; x >= -160; x -= scallopW) {
        ctx.quadraticCurveTo(x - scallopW * 0.5, y + stripeH + 8, x - scallopW, y + stripeH + 2);
      }
      ctx.closePath();
      ctx.fill();

      // Subtle paper fold highlight
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(-160, y, 320, 2.5);
      idx++;
    }
  } else {
    for (let x = minY; x < maxY + stripeH; x += stripeH) {
      ctx.fillStyle = stripes[idx % stripes.length];
      ctx.fillRect(x, -160, stripeH + 2, 320);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(x, -160, 2.5, 320);
      idx++;
    }
  }
}

function drawGooglyEye(ctx, x, y, r, mood, time, pupilDx = 0, pupilDy = 0) {
  ctx.save();
  ctx.translate(x, y);

  // Blink gently when idle
  const blinkPhase = time % 4.2;
  const isBlinking = mood === 'idle' && blinkPhase > 4.06;

  if (isBlinking) {
    ctx.strokeStyle = '#3A1C10';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 2, r * 0.72, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // White sclera
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (mood === 'dizzy') {
    // Spinning cartoon spiral
    ctx.strokeStyle = '#3A1C10';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    const spin = time * 10;
    for (let a = 0; a < Math.PI * 3.8; a += 0.25) {
      const sr = (a / (Math.PI * 3.8)) * (r * 0.72);
      const sx = Math.cos(a + spin) * sr;
      const sy = Math.sin(a + spin) * sr;
      if (a === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  } else if (mood === 'nervous') {
    // Squinting > <
    ctx.strokeStyle = '#3A1C10';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, -r * 0.35);
    ctx.lineTo(r * 0.25, 0);
    ctx.lineTo(-r * 0.45, r * 0.35);
    ctx.stroke();
  } else {
    // Normal or wide-eyed surprised pupil
    const pr = mood === 'hit' ? r * 0.38 : r * 0.52;
    const ox = Math.max(-r * 0.32, Math.min(r * 0.32, pupilDx));
    const oy = Math.max(-r * 0.32, Math.min(r * 0.32, pupilDy));
    ctx.fillStyle = '#2B1510';
    ctx.beginPath();
    ctx.arc(ox, oy, pr, 0, Math.PI * 2);
    ctx.fill();

    // Glossy sparkle
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ox - pr * 0.32, oy - pr * 0.34, pr * 0.36, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawDamageOverlay(ctx, damageRatio, time) {
  if (damageRatio < 0.22) return;
  ctx.save();

  // Stage 1 crack (starts at 22% damage)
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const glowAlpha = Math.min(0.9, (damageRatio - 0.2) * 1.2);
  if (damageRatio >= 0.45) {
    // Glowing candy peek-through inside main crack!
    const pulse = 0.75 + Math.sin(time * 14) * 0.25;
    ctx.strokeStyle = `rgba(255, 235, 110, ${glowAlpha * pulse})`;
    ctx.lineWidth = damageRatio > 0.72 ? 12 : 7;
    ctx.beginPath();
    ctx.moveTo(-30, -18);
    ctx.lineTo(-8, -2);
    ctx.lineTo(-18, 18);
    ctx.lineTo(14, 34);
    ctx.stroke();
  }

  // Primary jagged cardboard crack
  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-30, -18);
  ctx.lineTo(-8, -2);
  ctx.lineTo(-18, 18);
  ctx.lineTo(14, 34);
  ctx.stroke();

  if (damageRatio >= 0.48) {
    // Second tear on right side
    ctx.strokeStyle = '#3A1C10';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(34, -22);
    ctx.lineTo(18, -4);
    ctx.lineTo(30, 14);
    ctx.lineTo(12, 26);
    ctx.stroke();
  }

  if (damageRatio >= 0.74) {
    // Peeking colorful candy dots right inside the seam!
    const peekColors = ['#FF3E8A', '#00BBF9', '#70E000', '#FFB703'];
    peekColors.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(-16 + i * 10, -4 + (i % 2) * 18, 4.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Sweat drop!
    const dropY = -54 + Math.sin(time * 8) * 5;
    ctx.fillStyle = '#56CCF2';
    ctx.beginPath();
    ctx.moveTo(48, dropY - 10);
    ctx.quadraticCurveTo(56, dropY + 2, 48, dropY + 7);
    ctx.quadraticCurveTo(40, dropY + 2, 48, dropY - 10);
    ctx.fill();
  }

  ctx.restore();
}

// ---- Individual Piñata Renderers ----

function drawDonkey(ctx, def, state) {
  const { time, mood, omega } = state;
  const flutter = Math.sin(time * 9) * 5 + omega * 18;

  // Back legs
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-52, 22, 24, 58, 10);
  ctx.roundRect(14, 22, 24, 58, 10);
  ctx.clip();
  fillRuffledStripes(ctx, def.stripes, 18, 86, 13);
  ctx.restore();
  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-52, 22, 24, 58, 10);
  ctx.roundRect(14, 22, 24, 58, 10);
  ctx.stroke();

  // Swishing colorful tissue tail
  ctx.save();
  ctx.translate(-68, 4);
  ctx.rotate(0.35 + Math.sin(time * 7) * 0.18 + omega * 0.35);
  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-18, 12, -24, 34);
  ctx.stroke();
  ['#FF3E8A', '#FFB703', '#00BBF9', '#70E000'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(-26 + (i - 1.5) * 4, 40 + (i % 2) * 5, 5, 13, (i - 1.5) * 0.25, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();

  // Main Donkey Body + Neck + Head Silhouette
  const bodyPath = new Path2D();
  // Torso
  bodyPath.roundRect(-68, -22, 114, 62, 28);
  // Neck
  bodyPath.moveTo(14, -14);
  bodyPath.lineTo(36, -66);
  bodyPath.lineTo(66, -54);
  bodyPath.lineTo(48, 8);
  bodyPath.closePath();
  // Head & Snout
  bodyPath.roundRect(22, -84, 72, 46, 20);

  ctx.save();
  ctx.clip(bodyPath);
  fillRuffledStripes(ctx, def.stripes, -90, 50, 15);
  ctx.restore();

  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 3.2;
  ctx.stroke(bodyPath);

  // Festive woven saddle blanket
  ctx.save();
  ctx.fillStyle = '#FF3E8A';
  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-34, -22, 48, 34, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFD166';
  ctx.fillRect(-31, -8, 42, 7);
  ctx.fillStyle = '#00BBF9';
  ctx.fillRect(-31, 2, 42, 5);
  ctx.restore();

  // Front legs (in front of torso)
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-36, 28, 24, 58, 10);
  ctx.roundRect(26, 28, 24, 58, 10);
  ctx.clip();
  fillRuffledStripes(ctx, def.stripes.slice(2).concat(def.stripes.slice(0, 2)), 24, 92, 13);
  ctx.restore();
  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-36, 28, 24, 58, 10);
  ctx.roundRect(26, 28, 24, 58, 10);
  ctx.stroke();

  // Cute hooves
  ctx.fillStyle = '#3A1C10';
  [-52, -36, 14, 26].forEach((lx, i) => {
    const ly = i % 2 === 0 ? 70 : 76;
    ctx.beginPath();
    ctx.roundRect(lx, ly, 24, 11, [0, 0, 8, 8]);
    ctx.fill();
  });

  // Big perky ears!
  [
    { x: 32, y: -82, rot: -0.35 + flutter * 0.01 },
    { x: 48, y: -84, rot: -0.05 + flutter * 0.01 },
  ].forEach((ear, idx) => {
    ctx.save();
    ctx.translate(ear.x, ear.y);
    ctx.rotate(ear.rot);
    ctx.fillStyle = idx === 0 ? '#00BBF9' : '#FFB703';
    ctx.strokeStyle = '#3A1C10';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -24, 11, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FF99C8';
    ctx.beginPath();
    ctx.ellipse(0, -22, 5.5, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Colorful spiky mane tufts
  ['#FF3E8A', '#FFB703', '#70E000', '#8338EC'].forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.strokeStyle = '#3A1C10';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(22 - i * 3, -64 + i * 13, 12, 7, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // Friendly cream snout patch & nostrils & smile
  ctx.fillStyle = '#FFF0D6';
  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(80, -56, 17, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#3A1C10';
  ctx.beginPath();
  ctx.arc(82, -61, 2.8, 0, Math.PI * 2);
  ctx.arc(90, -59, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Smile
  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (mood === 'hit') {
    ctx.arc(81, -48, 5, 0, Math.PI * 2);
  } else {
    ctx.arc(78, -52, 8, 0.25, Math.PI * 0.85);
  }
  ctx.stroke();

  // Googly Eye
  drawGooglyEye(ctx, 56, -66, 12, mood, time, omega * 5, 0);

  // Rosy cheek
  ctx.fillStyle = 'rgba(255, 62, 138, 0.35)';
  ctx.beginPath();
  ctx.ellipse(62, -52, 7, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawUnicorn(ctx, def, state) {
  const { time, mood, omega } = state;

  // Fluffy rainbow tail
  ctx.save();
  ctx.translate(-68, 2);
  ctx.rotate(Math.sin(time * 6) * 0.14 + omega * 0.3);
  const tailColors = ['#FF595E', '#FFCA3A', '#8AC926', '#1982C4', '#9B5DE5'];
  tailColors.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(-20 - i * 2, 14 + i * 7, 18, 8, -0.5 + i * 0.15, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();

  // Legs
  [
    { x: -48, y: 26 }, { x: -28, y: 30 },
    { x: 12, y: 26 }, { x: 30, y: 30 },
  ].forEach((leg, i) => {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(leg.x, leg.y, 21, 52, 10);
    ctx.clip();
    fillRuffledStripes(ctx, def.stripes, 20, 88, 12);
    ctx.restore();
    ctx.strokeStyle = '#3A1C10';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(leg.x, leg.y, 21, 52, 10);
    ctx.stroke();
    // Golden sparkly hooves
    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.roundRect(leg.x, leg.y + 42, 21, 11, [0, 0, 9, 9]);
    ctx.fill();
    ctx.stroke();
  });

  // Body + Neck + Head
  const path = new Path2D();
  path.roundRect(-64, -20, 112, 60, 29);
  path.moveTo(16, -12);
  path.lineTo(36, -64);
  path.lineTo(66, -54);
  path.lineTo(48, 8);
  path.closePath();
  path.roundRect(22, -84, 70, 46, 22);

  ctx.save();
  ctx.clip(path);
  fillRuffledStripes(ctx, def.stripes, -90, 50, 14);
  ctx.restore();
  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 3;
  ctx.stroke(path);

  // Cute pastel star cutie mark on flank
  drawMiniStar(ctx, -32, 8, 13, '#FFD166', '#3A1C10');

  // Rainbow flowing mane
  ['#FF595E', '#FFCA3A', '#8AC926', '#4CC9F0', '#C77DFF'].forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.strokeStyle = '#3A1C10';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(24 - i * 4, -74 + i * 13, 14, 8, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // Ear
  ctx.fillStyle = '#FF99C8';
  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(32, -80);
  ctx.lineTo(40, -108);
  ctx.lineTo(52, -82);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Shimmering Golden Spiral Horn!
  ctx.save();
  ctx.translate(62, -82);
  ctx.rotate(0.45);
  const hornGrad = ctx.createLinearGradient(0, 0, 0, -44);
  hornGrad.addColorStop(0, '#FFB703');
  hornGrad.addColorStop(0.5, '#FFF3B0');
  hornGrad.addColorStop(1, '#FFD166');
  ctx.fillStyle = hornGrad;
  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-9, 0);
  ctx.lineTo(0, -44);
  ctx.lineTo(9, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Spiral stripes
  ctx.strokeStyle = '#D68C00';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-6, -10); ctx.lineTo(6, -14);
  ctx.moveTo(-4, -22); ctx.lineTo(4, -26);
  ctx.stroke();
  ctx.restore();

  // Snout + happy smile
  ctx.fillStyle = '#FFE5EC';
  ctx.beginPath();
  ctx.ellipse(81, -55, 13, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(79, -52, 7, 0.2, Math.PI * 0.85);
  ctx.stroke();

  // Eye + cute lashes
  drawGooglyEye(ctx, 56, -66, 12.5, mood, time, omega * 5, 0);
  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(46, -75); ctx.lineTo(40, -80);
  ctx.moveTo(51, -78); ctx.lineTo(48, -84);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 94, 160, 0.38)';
  ctx.beginPath();
  ctx.ellipse(62, -52, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawDino(ctx, def, state) {
  const { time, mood, omega } = state;

  // Orange paper spikes along back & tail
  const spikes = [
    { x: -16, y: -76, r: -0.7 },
    { x: -24, y: -52, r: -1.0 },
    { x: -30, y: -26, r: -1.1 },
    { x: -46, y: -2, r: -0.8 },
    { x: -66, y: 12, r: -0.5 },
  ];
  spikes.forEach((sp) => {
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(sp.r);
    ctx.fillStyle = '#FF9F1C';
    ctx.strokeStyle = '#3A1C10';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-10, 8);
    ctx.lineTo(0, -14);
    ctx.lineTo(10, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });

  // Chunky T-Rex Silhouette
  const path = new Path2D();
  // Tail
  path.moveTo(-26, 22);
  path.quadraticCurveTo(-76, 28, -96, 2);
  path.quadraticCurveTo(-74, 52, -22, 54);
  // Chunky torso
  path.ellipse(0, 14, 46, 48, -0.1, 0, Math.PI * 2);
  // Big goofy T-Rex Head
  path.roundRect(-14, -84, 88, 56, 24);
  // Lower jaw
  path.roundRect(14, -42, 54, 22, 10);

  ctx.save();
  ctx.clip(path);
  fillRuffledStripes(ctx, def.stripes, -90, 75, 15);
  // Sunny orange belly stripes!
  ctx.fillStyle = '#FFB703';
  ctx.beginPath();
  ctx.ellipse(26, 24, 24, 34, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 3.2;
  ctx.stroke(path);

  // Stompy legs
  [-24, 14].forEach((lx) => {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(lx, 46, 26, 38, 12);
    ctx.clip();
    fillRuffledStripes(ctx, def.stripes, 42, 90, 12);
    ctx.restore();
    ctx.strokeStyle = '#3A1C10';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(lx, 46, 26, 38, 12);
    ctx.stroke();
  });

  // Tiny adorable T-Rex arm!
  ctx.fillStyle = '#70E000';
  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(30, -8, 28, 14, 7);
  ctx.fill();
  ctx.stroke();

  // Goofy happy teeth!
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 2;
  [36, 48, 60].forEach((tx) => {
    ctx.beginPath();
    ctx.moveTo(tx - 5, -34);
    ctx.lineTo(tx, -24);
    ctx.lineTo(tx + 5, -34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  // Nostril
  ctx.fillStyle = '#3A1C10';
  ctx.beginPath();
  ctx.arc(62, -62, 3, 0, Math.PI * 2);
  ctx.fill();

  drawGooglyEye(ctx, 30, -64, 13.5, mood, time, omega * 5, 0);
}

function drawStarPinata(ctx, def, state) {
  const { time, mood, omega } = state;
  const numSpikes = 7;

  // 7 Colorful Cone Spikes with fluttering crêpe-paper tassels!
  for (let i = 0; i < numSpikes; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / numSpikes;
    const tipDist = 104;
    const baseDist = 50;
    const tipX = Math.cos(angle) * tipDist;
    const tipY = Math.sin(angle) * tipDist;

    // Flowing streamers from each cone tip
    const streamerCol = def.stripes[i % def.stripes.length];
    ctx.save();
    ctx.translate(tipX, tipY);
    for (let s = -1; s <= 1; s++) {
      const wave = Math.sin(time * 7 + i + s) * 8 + omega * 24;
      ctx.strokeStyle = def.stripes[(i + s + 6) % def.stripes.length];
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(
        Math.cos(angle) * 14 + wave * 0.4 + s * 6,
        Math.sin(angle) * 14 + 14,
        Math.cos(angle) * 10 + wave + s * 9,
        Math.sin(angle) * 10 + 34
      );
      ctx.stroke();
    }
    ctx.restore();

    // Cone spike itself
    ctx.save();
    ctx.fillStyle = streamerCol;
    ctx.strokeStyle = '#3A1C10';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(Math.cos(angle - 0.34) * baseDist, Math.sin(angle - 0.34) * baseDist);
    ctx.lineTo(Math.cos(angle + 0.34) * baseDist, Math.sin(angle + 0.34) * baseDist);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gold band around cone
    ctx.strokeStyle = '#FFE066';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle - 0.18) * 76, Math.sin(angle - 0.18) * 76);
    ctx.lineTo(Math.cos(angle + 0.18) * 76, Math.sin(angle + 0.18) * 76);
    ctx.stroke();
    ctx.restore();
  }

  // Central Ruffled Sphere
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, 58, 0, Math.PI * 2);
  ctx.clip();
  fillRuffledStripes(ctx, def.stripes, -65, 65, 14);
  ctx.restore();

  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(0, 0, 58, 0, Math.PI * 2);
  ctx.stroke();

  // Adorable face in center
  drawGooglyEye(ctx, -20, -10, 12.5, mood, time, omega * 5, 0);
  drawGooglyEye(ctx, 20, -10, 12.5, mood, time, omega * 5, 0);

  // Big rosy cheeks & cheerful smile
  ctx.fillStyle = 'rgba(255, 62, 138, 0.36)';
  ctx.beginPath();
  ctx.ellipse(-34, 8, 9, 6, 0, 0, Math.PI * 2);
  ctx.ellipse(34, 8, 9, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (mood === 'hit') {
    ctx.arc(0, 16, 9, 0, Math.PI * 2);
  } else {
    ctx.arc(0, 8, 16, 0.2, Math.PI - 0.2);
  }
  ctx.stroke();
}

function drawRocket(ctx, def, state) {
  const { time, mood, omega } = state;

  // Fluttering tissue-paper rocket flames at bottom!
  const flameCols = ['#FF3E55', '#FF9F1C', '#FFE066'];
  flameCols.forEach((col, i) => {
    const wave = Math.sin(time * 14 + i * 1.4) * 7 + omega * 15;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-24 + i * 8, 56);
    ctx.quadraticCurveTo(wave, 112 - i * 12, 0, 118 - i * 14);
    ctx.quadraticCurveTo(wave * 0.5, 92, 24 - i * 8, 56);
    ctx.closePath();
    ctx.fill();
  });

  // Swept side fins
  ctx.fillStyle = '#FF3E55';
  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 3;
  [-1, 1].forEach((side) => {
    ctx.beginPath();
    ctx.moveTo(side * 42, 8);
    ctx.quadraticCurveTo(side * 80, 32, side * 66, 68);
    ctx.lineTo(side * 34, 52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  // Rocket Hull Silhouette
  const hull = new Path2D();
  hull.moveTo(0, -104);
  hull.quadraticCurveTo(54, -52, 46, 52);
  hull.lineTo(-46, 52);
  hull.quadraticCurveTo(-54, -52, 0, -104);
  hull.closePath();

  ctx.save();
  ctx.clip(hull);
  fillRuffledStripes(ctx, def.stripes, -106, 60, 16);
  ctx.restore();
  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 3.2;
  ctx.stroke(hull);

  // Thruster nozzle
  ctx.fillStyle = '#4A4E69';
  ctx.beginPath();
  ctx.roundRect(-28, 48, 56, 14, 6);
  ctx.fill();
  ctx.stroke();

  // Porthole Window with happy eyes!
  ctx.fillStyle = '#FFB703';
  ctx.beginPath();
  ctx.arc(0, -18, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0F2547';
  ctx.beginPath();
  ctx.arc(0, -18, 24, 0, Math.PI * 2);
  ctx.fill();

  drawGooglyEye(ctx, -10, -20, 9, mood, time, omega * 4, 0);
  drawGooglyEye(ctx, 10, -20, 9, mood, time, omega * 4, 0);

  // Cute smile in porthole
  ctx.strokeStyle = '#FFE066';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, -10, 8, 0.15, Math.PI - 0.15);
  ctx.stroke();
}

function drawOctopus(ctx, def, state) {
  const { time, mood, omega } = state;

  // 6 Wiggly scalloped tentacles!
  for (let i = 0; i < 6; i++) {
    const t = (i / 5) * 2 - 1; // -1..1
    const baseX = t * 46;
    const wig = Math.sin(time * 6 + i * 1.1) * 10 + omega * 22;
    ctx.save();
    ctx.strokeStyle = '#3A1C10';
    ctx.lineWidth = 21;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(baseX, 20);
    ctx.quadraticCurveTo(baseX * 1.35 + wig * 0.5, 58, baseX * 1.45 + wig, 82 - Math.abs(t) * 14);
    ctx.stroke();

    ctx.strokeStyle = def.stripes[i % def.stripes.length];
    ctx.lineWidth = 15;
    ctx.stroke();

    // Cute suction dots
    ctx.fillStyle = '#FFF5F8';
    ctx.beginPath();
    ctx.arc(baseX * 1.3 + wig * 0.7, 68 - Math.abs(t) * 10, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Plump ruffled head
  const head = new Path2D();
  head.ellipse(0, -14, 62, 58, 0, 0, Math.PI * 2);

  ctx.save();
  ctx.clip(head);
  fillRuffledStripes(ctx, def.stripes, -78, 52, 15);
  ctx.restore();
  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 3.2;
  ctx.stroke(head);

  // Cute bow / festive flower on top!
  drawMiniStar(ctx, 28, -56, 15, '#FFD166', '#3A1C10');

  // Big adorable eyes & smile
  drawGooglyEye(ctx, -22, -16, 14, mood, time, omega * 5, 0);
  drawGooglyEye(ctx, 22, -16, 14, mood, time, omega * 5, 0);

  ctx.fillStyle = 'rgba(255, 62, 138, 0.35)';
  ctx.beginPath();
  ctx.ellipse(-38, 2, 9, 5.5, 0, 0, Math.PI * 2);
  ctx.ellipse(38, 2, 9, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (mood === 'hit') {
    ctx.arc(0, 12, 8, 0, Math.PI * 2);
  } else {
    ctx.arc(0, 4, 14, 0.2, Math.PI - 0.2);
  }
  ctx.stroke();
}

export function drawPinata(ctx, pinataId, state) {
  const def = PINATA_DEFS[pinataId] || PINATA_DEFS.donkey;

  // Rope ring loop attached cleanly to each piñata's real back/top anchor
  ctx.save();
  ctx.strokeStyle = '#C68B59';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(def.anchorX || 0, def.anchorY, 8.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  if (pinataId === 'unicorn') drawUnicorn(ctx, def, state);
  else if (pinataId === 'dino') drawDino(ctx, def, state);
  else if (pinataId === 'star') drawStarPinata(ctx, def, state);
  else if (pinataId === 'rocket') drawRocket(ctx, def, state);
  else if (pinataId === 'octopus') drawOctopus(ctx, def, state);
  else drawDonkey(ctx, def, state);

  // Progressive cracks & candy peeking through
  drawDamageOverlay(ctx, state.damageRatio || 0, state.time || 0);
}

// ---- Animated Fiesta Bat Renderer ----

export function drawBatSwing(ctx, swing) {
  // swing: { x, y, side (-1|1), progress (0..1), batType, isRainbow }
  const { x, y, side, progress, batType, isRainbow } = swing;
  const alpha = progress < 0.7 ? 1 : (1 - progress) / 0.3;
  // Ease out snap swing arc!
  const arc = -1.45 + Math.pow(Math.min(1, progress * 1.45), 0.55) * 2.35;

  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.translate(x + side * 62, y + 48);
  ctx.scale(-side, 1);

  // Motion swoosh trail
  if (progress > 0.1 && progress < 0.75) {
    ctx.save();
    ctx.strokeStyle = isRainbow
      ? `hsl(${(progress * 360) % 360}, 95%, 60%)`
      : batType === 'wand' ? 'rgba(255, 224, 102, 0.75)' : 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = isRainbow ? 26 : 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 96, arc - 1.0, arc - 0.08);
    ctx.stroke();
    ctx.restore();
  }

  ctx.rotate(arc);

  if (isRainbow) {
    ctx.shadowColor = '#FF3E8A';
    ctx.shadowBlur = 22;
  }

  if (batType === 'wand') {
    // Rainbow Sparkle Wand
    ctx.fillStyle = '#FFE066';
    ctx.strokeStyle = '#3A1C10';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-7, -110, 14, 118, 7);
    ctx.fill();
    ctx.stroke();
    drawMiniStar(ctx, 0, -114, 28, isRainbow ? '#FF3E8A' : '#FFD166', '#3A1C10');
    drawMiniStar(ctx, 0, -114, 14, '#FFFFFF', null);
  } else if (batType === 'guitar') {
    // Mariachi Guitar!
    ctx.fillStyle = '#8D5524';
    ctx.strokeStyle = '#3A1C10';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-7, -70, 14, 82, 5);
    ctx.fill();
    ctx.stroke();
    // Guitar body
    ctx.fillStyle = '#E07A2E';
    ctx.beginPath();
    ctx.ellipse(0, -114, 28, 32, 0, 0, Math.PI * 2);
    ctx.ellipse(0, -82, 22, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Sound hole rosette
    ctx.fillStyle = '#3A1C10';
    ctx.beginPath();
    ctx.arc(0, -96, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFD166';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else if (batType === 'hammer') {
    // Oversized Squeaky Star Mallet
    ctx.fillStyle = '#00BBF9';
    ctx.strokeStyle = '#3A1C10';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-8, -96, 16, 106, 7);
    ctx.fill();
    ctx.stroke();
    // Big squeaky head
    ctx.fillStyle = '#FF3E8A';
    ctx.beginPath();
    ctx.roundRect(-42, -132, 84, 44, 16);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFD166';
    ctx.fillRect(-40, -126, 11, 32);
    ctx.fillRect(29, -126, 11, 32);
    drawMiniStar(ctx, 0, -110, 14, '#FFE066', '#3A1C10');
  } else {
    // Classic Striped Fiesta Stick
    const stick = new Path2D();
    stick.moveTo(-6, 12);
    stick.lineTo(-14, -122);
    stick.quadraticCurveTo(0, -134, 14, -122);
    stick.lineTo(6, 12);
    stick.closePath();

    ctx.save();
    ctx.clip(stick);
    const cols = isRainbow
      ? ['#FF3E8A', '#FFB703', '#70E000', '#00BBF9', '#8338EC']
      : ['#FF3E8A', '#FFF8F0', '#FFB703', '#00BBF9', '#70E000'];
    for (let y = -136; y < 20; y += 16) {
      ctx.fillStyle = cols[Math.abs(Math.floor(y / 16)) % cols.length];
      ctx.fillRect(-20, y, 40, 18);
    }
    ctx.restore();
    ctx.strokeStyle = '#3A1C10';
    ctx.lineWidth = 3.2;
    ctx.stroke(stick);
  }

  ctx.restore();
}

// ---- Reusable Cute Star Helper ----
export function drawMiniStar(ctx, cx, cy, outerR, fill, stroke = '#3A1C10') {
  const spikes = 5;
  const innerR = outerR * 0.48;
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = -Math.PI / 2 + (i * Math.PI) / spikes;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1.8, outerR * 0.12);
    ctx.stroke();
  }
  ctx.restore();
}

// ---- Orbiting Spiky Cactus Guard (Challenge Mode Level 2+) ----
export function drawCactusGuard(ctx, x, y, r, time, disabled = false) {
  ctx.save();
  ctx.translate(x, y);
  if (disabled) {
    ctx.globalAlpha = 0.28;
  }

  // Danger aura pulse
  if (!disabled) {
    const pulse = 1 + Math.sin(time * 9) * 0.1;
    ctx.fillStyle = 'rgba(255, 62, 85, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.32 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sharp cartoon spikes radiating outward
  const spikeCount = 10;
  ctx.fillStyle = '#FFF3B0';
  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 2;
  for (let i = 0; i < spikeCount; i++) {
    const a = (i * Math.PI * 2) / spikeCount + time * 1.2;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(-4, -r * 0.82);
    ctx.lineTo(0, -r * 1.28);
    ctx.lineTo(4, -r * 0.82);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Plump cactus body
  ctx.fillStyle = '#2B9348';
  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Vertical cactus ribs
  ctx.strokeStyle = '#1B6631';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.42, r * 0.84, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Tiny pink cactus flower on top
  ctx.fillStyle = '#FF3E8A';
  ctx.beginPath();
  ctx.arc(0, -r * 0.84, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Cheeky grumpy eyes!
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-6.5, -1, 4.5, 0, Math.PI * 2);
  ctx.arc(6.5, -1, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2B1510';
  ctx.beginPath();
  ctx.arc(-6, -1, 2.2, 0, Math.PI * 2);
  ctx.arc(6, -1, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Angry eyebrows
  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-11, -7); ctx.lineTo(-3, -4);
  ctx.moveTo(11, -7); ctx.lineTo(3, -4);
  ctx.stroke();

  ctx.restore();
}

// ---- 16 Crisp Vector Surprise Toy Renderers ----
export function drawToyIcon(ctx, toyId, cx, cy, radius = 26) {
  ctx.save();
  ctx.translate(cx, cy);
  const s = radius / 26;
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3A1C10';
  ctx.lineWidth = 2.4;

  switch (toyId) {
    case 'ducky':
      ctx.fillStyle = '#FFD166';
      ctx.beginPath(); ctx.ellipse(-2, 7, 17, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(6, -7, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FF7B00';
      ctx.beginPath(); ctx.ellipse(17, -6, 6, 3.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3A1C10';
      ctx.beginPath(); ctx.arc(9, -9, 2.2, 0, Math.PI * 2); ctx.fill();
      break;

    case 'donut':
      ctx.fillStyle = '#E8A87C';
      ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FF5EA0';
      ctx.beginPath(); ctx.arc(0, -1, 17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFBF2';
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ['#FFE066', '#00BBF9', '#70E000', '#FFFFFF'].forEach((c, i) => {
        ctx.fillStyle = c;
        const a = i * 1.55;
        ctx.fillRect(Math.cos(a) * 11 - 2, Math.sin(a) * 11 - 1, 5, 2.5);
      });
      break;

    case 'taco':
      ctx.fillStyle = '#70E000';
      ctx.beginPath(); ctx.arc(0, 6, 20, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#FF3E55';
      ctx.beginPath(); ctx.arc(-6, 4, 5, 0, Math.PI * 2); ctx.arc(7, 2, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFB703';
      ctx.beginPath(); ctx.arc(0, 12, 20, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      break;

    case 'cupcake':
      ctx.fillStyle = '#00BBF9';
      ctx.beginPath(); ctx.moveTo(-14, 2); ctx.lineTo(-10, 20); ctx.lineTo(10, 20); ctx.lineTo(14, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FF85A1';
      ctx.beginPath(); ctx.arc(-8, 0, 9, 0, Math.PI * 2); ctx.arc(8, 0, 9, 0, Math.PI * 2); ctx.arc(0, -7, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FF3E55';
      ctx.beginPath(); ctx.arc(0, -18, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      break;

    case 'star_glasses':
      drawMiniStar(ctx, -12, 0, 13, '#00BBF9', '#3A1C10');
      drawMiniStar(ctx, 12, 0, 13, '#FF3E8A', '#3A1C10');
      ctx.beginPath(); ctx.moveTo(-3, -2); ctx.lineTo(3, -2); ctx.stroke();
      break;

    case 'maraca':
      ctx.rotate(-0.45);
      ctx.fillStyle = '#FFB703';
      ctx.beginPath(); ctx.roundRect(-3.5, 4, 7, 18, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#70E000';
      ctx.beginPath(); ctx.ellipse(0, -6, 13, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#FF3E8A'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-11, -6); ctx.lineTo(11, -6); ctx.stroke();
      break;

    case 'soccer':
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#00BBF9';
      drawMiniStar(ctx, 0, 0, 9, '#00BBF9', '#3A1C10');
      break;

    case 'butterfly':
      ctx.fillStyle = '#F15BB5';
      ctx.beginPath(); ctx.ellipse(-11, -5, 11, 9, -0.3, 0, Math.PI * 2); ctx.ellipse(11, -5, 11, 9, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FEE440';
      ctx.beginPath(); ctx.ellipse(-9, 8, 8, 7, 0.3, 0, Math.PI * 2); ctx.ellipse(9, 8, 8, 7, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3A1C10';
      ctx.beginPath(); ctx.ellipse(0, 2, 3.5, 13, 0, 0, Math.PI * 2); ctx.fill();
      break;

    case 'dino_mini':
      ctx.fillStyle = '#38B000';
      ctx.beginPath(); ctx.arc(-2, 6, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(-2, -16, 18, 14, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(9, -11, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3A1C10'; ctx.beginPath(); ctx.arc(10, -11, 1.5, 0, Math.PI * 2); ctx.fill();
      break;

    case 'rocket_mini':
      ctx.rotate(0.4);
      ctx.fillStyle = '#FF595E';
      ctx.beginPath(); ctx.moveTo(0, -22); ctx.quadraticCurveTo(14, -4, 11, 14); ctx.lineTo(-11, 14); ctx.quadraticCurveTo(-14, -4, 0, -22); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#00BBF9';
      ctx.beginPath(); ctx.arc(0, -3, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFB703';
      ctx.beginPath(); ctx.moveTo(-6, 14); ctx.lineTo(0, 24); ctx.lineTo(6, 14); ctx.closePath(); ctx.fill();
      break;

    case 'crown':
      ctx.fillStyle = '#FFB703';
      ctx.beginPath();
      ctx.moveTo(-18, 12); ctx.lineTo(-20, -10); ctx.lineTo(-8, 0); ctx.lineTo(0, -16);
      ctx.lineTo(8, 0); ctx.lineTo(20, -10); ctx.lineTo(18, 12); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FF3E8A'; ctx.beginPath(); ctx.arc(0, 2, 4, 0, Math.PI * 2); ctx.fill();
      break;

    case 'guitar_mini':
      ctx.rotate(-0.5);
      ctx.fillStyle = '#E76F51';
      ctx.beginPath(); ctx.arc(0, 8, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8D5524';
      ctx.fillRect(-2.5, -20, 5, 22); ctx.strokeRect(-2.5, -20, 5, 22);
      ctx.fillStyle = '#3A1C10';
      ctx.beginPath(); ctx.arc(0, 8, 4, 0, Math.PI * 2); ctx.fill();
      break;

    case 'rainbow':
      ['#FF3E55', '#FFB703', '#70E000', '#00BBF9', '#8338EC'].forEach((c, i) => {
        ctx.strokeStyle = c; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 12, 20 - i * 3.2, Math.PI, 0); ctx.stroke();
      });
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(-15, 13, 6, 0, Math.PI * 2); ctx.arc(15, 13, 6, 0, Math.PI * 2); ctx.fill();
      break;

    case 'unicorn_charm':
      ctx.fillStyle = '#FFF0F6';
      ctx.beginPath(); ctx.arc(0, 3, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath(); ctx.moveTo(-5, -10); ctx.lineTo(0, -25); ctx.lineTo(5, -10); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FF5EA0'; ctx.beginPath(); ctx.arc(-10, -7, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#00BBF9'; ctx.beginPath(); ctx.arc(10, -7, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3A1C10'; ctx.beginPath(); ctx.arc(-5, 3, 2, 0, Math.PI * 2); ctx.arc(5, 3, 2, 0, Math.PI * 2); ctx.fill();
      break;

    case 'golden_pinata':
      ctx.fillStyle = '#FFD700';
      ctx.beginPath(); ctx.roundRect(-16, -4, 24, 15, 6); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(2, -18, 16, 12, 5); ctx.fill(); ctx.stroke();
      ctx.fillRect(-13, 10, 6, 10); ctx.fillRect(0, 10, 6, 10);
      drawMiniStar(ctx, -4, 3, 6, '#FFF8D6', '#B57B00');
      break;

    case 'crystal_star':
    default:
      drawMiniStar(ctx, 0, 0, 22, '#FF3E8A', '#3A1C10');
      drawMiniStar(ctx, 0, 0, 12, '#FFE066', null);
      break;
  }

  ctx.restore();
}
