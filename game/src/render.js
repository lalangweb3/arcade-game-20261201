// The renderer: one canvas, one fixed 1280x720 logical field scaled to the window.
// It paints the parallax starfield, the nebulae, the glowing orbs, the tumbling rocks,
// the light-ship and its trail, the HUD (score top centre, lives top left, wave top
// right, Flux bar at the bottom) and the title, pause and game-over screens. It reads
// only state.elapsed for its animation, so a staged screenshot is repeatable.
import { FIELD, FLUX, FONT, ORBS_PER_WAVE, PALETTE, SHIP, WAVES } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

/** A deterministic wobble in [0, 1) from two numbers, for the rocks' jagged edges. */
function hash01(a, b) {
  const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function formatNumber(value) {
  return value.toLocaleString('en-US');
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    scale = Math.min(width / FIELD.width, height / FIELD.height) * ratio;
    offsetX = (canvas.width - FIELD.width * scale) / 2;
    offsetY = (canvas.height - FIELD.height * scale) / 2;
  }

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const ratio = (window.devicePixelRatio || 1);
    const px = (clientX - rect.left) * ratio;
    const py = (clientY - rect.top) * ratio;
    return { x: (px - offsetX) / scale, y: (py - offsetY) / scale };
  }

  function panel(x, y, width, height, radius) {
    context.beginPath();
    context.roundRect(x, y, width, height, radius);
    context.fillStyle = 'rgba(5, 10, 32, 0.55)';
    context.fill();
  }

  function drawBackdrop(state) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.backdrop);
    gradient.addColorStop(0.55, PALETTE.deep);
    gradient.addColorStop(1, '#0a0620');
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    // Two slow nebulae, drifting with the clock so the backdrop never sits still.
    const drift = (state.elapsed * 6) % FIELD.width;
    for (const [cx, cy, radius, color] of [
      [FIELD.width * 0.22 - drift * 0.2, 150, 260, PALETTE.nebulaA],
      [FIELD.width * 0.85 - drift * 0.12, 520, 300, PALETTE.nebulaB],
    ]) {
      const glow = context.createRadialGradient(cx, cy, 0, cx, cy, radius);
      glow.addColorStop(0, color);
      glow.addColorStop(1, 'rgba(5, 8, 22, 0)');
      context.fillStyle = glow;
      context.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    }

    for (const star of state.stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(state.elapsed * 2 + star.twinkle);
      context.globalAlpha = twinkle * (0.35 + star.layer * 0.25);
      context.fillStyle = PALETTE.star;
      context.beginPath();
      context.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawOrb(orb, elapsed) {
    const pulse = 1 + 0.14 * Math.sin(elapsed * 5 + orb.phase);
    const radius = orb.radius * pulse;
    // A wide, warm halo so each orb still reads at thumbnail size.
    const glow = context.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, radius * 3.8);
    glow.addColorStop(0, 'rgba(255, 157, 0, 0.62)');
    glow.addColorStop(1, 'rgba(255, 157, 0, 0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(orb.x, orb.y, radius * 3.8, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.orb;
    context.beginPath();
    context.arc(orb.x, orb.y, radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#fff6d8';
    context.beginPath();
    context.arc(orb.x - radius * 0.28, orb.y - radius * 0.28, radius * 0.42, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(255, 211, 77, 0.9)';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(orb.x, orb.y, radius + 5 + 2 * Math.sin(elapsed * 3 + orb.phase), 0, Math.PI * 2);
    context.stroke();
  }

  function drawRock(rock) {
    context.save();
    context.translate(rock.x, rock.y);
    context.rotate(rock.rotation);
    context.beginPath();
    const points = 9;
    for (let index = 0; index <= points; index += 1) {
      const angle = (index / points) * Math.PI * 2;
      const wobble = 0.76 + 0.3 * hash01(index, rock.radius);
      const radius = rock.radius * wobble;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
    const shade = context.createRadialGradient(-rock.radius * 0.3, -rock.radius * 0.3, rock.radius * 0.1, 0, 0, rock.radius * 1.15);
    shade.addColorStop(0, PALETTE.rock);
    shade.addColorStop(1, PALETTE.rockDark);
    context.fillStyle = shade;
    context.fill();
    context.strokeStyle = 'rgba(255, 120, 160, 0.85)';
    context.lineWidth = 2;
    context.stroke();
    // A cratered heart, so the rock reads as stone, not a blob.
    context.fillStyle = 'rgba(20, 4, 18, 0.5)';
    context.beginPath();
    context.arc(-rock.radius * 0.2, rock.radius * 0.1, rock.radius * 0.26, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawShip(ship, state) {
    const moving = Math.hypot(ship.vx, ship.vy) > 30;
    const angle = moving ? Math.atan2(ship.vy, ship.vx) + Math.PI / 2 : 0;
    const blink = ship.invulnerable > 0 && Math.floor(state.elapsed * 12) % 2 === 0;
    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(angle);
    context.globalAlpha = blink ? 0.35 : 1;

    // Engine flame, flickering with the clock.
    const flame = 16 + 7 * Math.sin(state.elapsed * 31) + (moving ? 8 : 0);
    const flameGradient = context.createLinearGradient(0, 10, 0, 10 + flame);
    flameGradient.addColorStop(0, 'rgba(255, 211, 77, 0.95)');
    flameGradient.addColorStop(1, 'rgba(255, 77, 126, 0)');
    context.fillStyle = flameGradient;
    context.beginPath();
    context.moveTo(-7, 10);
    context.lineTo(0, 10 + flame);
    context.lineTo(7, 10);
    context.closePath();
    context.fill();

    // Hull: a swept dart with a glowing rim and a bright cockpit.
    const hull = context.createLinearGradient(0, -22, 0, 14);
    hull.addColorStop(0, PALETTE.shipCore);
    hull.addColorStop(0.45, PALETTE.ship);
    hull.addColorStop(1, '#0e7ea6');
    context.fillStyle = hull;
    context.beginPath();
    context.moveTo(0, -24);
    context.lineTo(13, 12);
    context.lineTo(5, 8);
    context.lineTo(0, 13);
    context.lineTo(-5, 8);
    context.lineTo(-13, 12);
    context.closePath();
    context.fill();
    context.strokeStyle = 'rgba(234, 252, 255, 0.9)';
    context.lineWidth = 1.6;
    context.stroke();
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(0, -6, 4.2, 0, Math.PI * 2);
    context.fill();

    context.restore();

    // Flux aura: a violet ring while time is bent.
    if (state.fluxActive) {
      context.strokeStyle = 'rgba(178, 107, 255, 0.85)';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(ship.x, ship.y, SHIP.radius + 12 + 3 * Math.sin(state.elapsed * 9), 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawParticles(state) {
    for (const spark of state.particles) {
      if (!spark.active) continue;
      context.globalAlpha = Math.max(0, spark.life / spark.maxLife);
      context.fillStyle = spark.color;
      context.beginPath();
      context.arc(spark.x, spark.y, spark.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawLivesIcon(x, y, size) {
    context.save();
    context.translate(x, y);
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(0, -size);
    context.lineTo(size * 0.7, size * 0.7);
    context.lineTo(0, size * 0.35);
    context.lineTo(-size * 0.7, size * 0.7);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawHud(state, screen) {
    context.textAlign = 'center';
    context.textBaseline = 'middle';

    // Score, top centre, large and bright: the first thing the eye finds.
    context.font = `800 46px ${FONT}`;
    context.shadowColor = 'rgba(55, 230, 255, 0.65)';
    context.shadowBlur = 18;
    context.fillStyle = PALETTE.text;
    context.fillText(formatNumber(state.score), FIELD.width / 2, 44);
    context.shadowBlur = 0;
    context.font = `700 19px ${FONT}`;
    context.fillStyle = PALETTE.orb;
    context.fillText(`ORBS ${state.orbsCollected}/${ORBS_PER_WAVE}`, FIELD.width / 2, 78);
    if (state.multiplier > 1) {
      context.fillStyle = '#ff9d00';
      context.font = `800 22px ${FONT}`;
      context.fillText(`COMBO x${state.multiplier}`, FIELD.width / 2, 106);
    }

    // Lives, top left, as little ships.
    context.textAlign = 'left';
    context.font = `800 20px ${FONT}`;
    context.fillStyle = PALETTE.text;
    context.fillText('LIVES', 28, 34);
    for (let index = 0; index < state.lives; index += 1) {
      drawLivesIcon(52 + index * 34, 62, 11);
    }

    // Wave, top right.
    context.textAlign = 'right';
    context.fillStyle = PALETTE.text;
    context.font = `800 20px ${FONT}`;
    context.fillText(`WAVE ${state.wave}/${WAVES}`, FIELD.width - 28, 34);
    context.fillStyle = PALETTE.muted;
    context.font = `600 16px ${FONT}`;
    context.fillText(state.endless ? 'ENDLESS DRIFT' : `${state.orbsTotal}/${WAVES * ORBS_PER_WAVE} ORBS`, FIELD.width - 28, 60);

    // Flux bar, bottom centre.
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      const barWidth = 300;
      const barHeight = 14;
      const barX = (FIELD.width - barWidth) / 2;
      const barY = FIELD.height - 44;
      panel(barX - 12, barY - 26, barWidth + 24, 52, 12);
      context.textAlign = 'center';
      context.font = `800 15px ${FONT}`;
      context.fillStyle = state.fluxActive ? PALETTE.flux : PALETTE.muted;
      context.fillText(state.fluxActive ? 'FLUX — TIME BENT' : 'FLUX — HOLD SPACE / RIGHT-CLICK', FIELD.width / 2, barY - 12);
      context.fillStyle = 'rgba(255, 255, 255, 0.14)';
      context.beginPath();
      context.roundRect(barX, barY, barWidth, barHeight, 7);
      context.fill();
      const fill = context.createLinearGradient(barX, 0, barX + barWidth, 0);
      fill.addColorStop(0, '#37e6ff');
      fill.addColorStop(1, PALETTE.flux);
      context.fillStyle = fill;
      context.beginPath();
      context.roundRect(barX, barY, Math.max(0, barWidth * (state.energy / 100)), barHeight, 7);
      context.fill();
    }

    // Wave-clear banner, centre stage — only while playing, never over the game-over screen.
    if (state.bannerTimer > 0 && screen === SCREEN_PLAY) {
      const alpha = Math.min(1, state.bannerTimer / 0.6);
      context.globalAlpha = alpha;
      panel(FIELD.width / 2 - 330, FIELD.height / 2 - 52, 660, 104, 16);
      context.font = `800 40px ${FONT}`;
      context.shadowColor = 'rgba(255, 211, 77, 0.8)';
      context.shadowBlur = 22;
      context.fillStyle = PALETTE.orb;
      context.textAlign = 'center';
      context.fillText(state.banner, FIELD.width / 2, FIELD.height / 2);
      context.shadowBlur = 0;
      context.globalAlpha = 1;
    }
  }

  function drawTitle(state, best) {
    context.fillStyle = 'rgba(3, 6, 20, 0.62)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    const titleGradient = context.createLinearGradient(FIELD.width / 2 - 320, 0, FIELD.width / 2 + 320, 0);
    titleGradient.addColorStop(0, '#37e6ff');
    titleGradient.addColorStop(0.5, '#eafcff');
    titleGradient.addColorStop(1, '#b26bff');
    context.font = `900 96px ${FONT}`;
    context.shadowColor = 'rgba(55, 230, 255, 0.7)';
    context.shadowBlur = 34;
    context.fillStyle = titleGradient;
    context.fillText('LUMEN DRIFT', FIELD.width / 2, 218);
    context.shadowBlur = 0;
    context.font = `700 26px ${FONT}`;
    context.fillStyle = PALETTE.orb;
    context.fillText('5 WAVES  ·  60 ORBS  ·  3 LIVES  ·  1 FLUX SLOW-MO', FIELD.width / 2, 292);
    context.font = `500 21px ${FONT}`;
    context.fillStyle = PALETTE.text;
    context.fillText('Pilot the light-ship. Harvest the golden orbs. Dodge the rocks.', FIELD.width / 2, 352);
    context.fillText('Hold SPACE or RIGHT-CLICK to bend time — Flux drains, then refills.', FIELD.width / 2, 384);
    context.fillStyle = PALETTE.muted;
    context.font = `500 19px ${FONT}`;
    context.fillText('Move: WASD / ARROWS or MOUSE  ·  Pause: P  ·  Chains raise your combo multiplier', FIELD.width / 2, 424);
    if (best > 0) {
      context.fillStyle = PALETTE.orb;
      context.font = `800 22px ${FONT}`;
      context.fillText(`BEST  ${formatNumber(best)}`, FIELD.width / 2, 470);
    }
    const pulse = 0.65 + 0.35 * Math.sin(state.elapsed * 4);
    context.globalAlpha = pulse;
    context.fillStyle = PALETTE.text;
    context.font = `800 26px ${FONT}`;
    context.fillText('PRESS SPACE OR CLICK TO LAUNCH', FIELD.width / 2, 540);
    context.globalAlpha = 1;
  }

  function drawPaused() {
    context.fillStyle = 'rgba(3, 6, 20, 0.66)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = `900 64px ${FONT}`;
    context.fillStyle = PALETTE.text;
    context.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 20);
    context.font = `500 22px ${FONT}`;
    context.fillStyle = PALETTE.muted;
    context.fillText('Press P or SPACE to keep flying', FIELD.width / 2, FIELD.height / 2 + 34);
  }

  function drawOver(state, best) {
    context.fillStyle = 'rgba(3, 6, 20, 0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = `900 76px ${FONT}`;
    context.shadowColor = 'rgba(255, 77, 126, 0.8)';
    context.shadowBlur = 30;
    context.fillStyle = PALETTE.rock;
    context.fillText('GAME OVER', FIELD.width / 2, 236);
    context.shadowBlur = 0;
    context.font = `700 26px ${FONT}`;
    context.fillStyle = PALETTE.muted;
    context.fillText(`WAVE ${state.wave}/${WAVES}  ·  ORBS ${state.orbsTotal}/${WAVES * ORBS_PER_WAVE}`, FIELD.width / 2, 306);
    context.font = `800 52px ${FONT}`;
    context.fillStyle = PALETTE.text;
    context.fillText(`FINAL SCORE  ${formatNumber(state.score)}`, FIELD.width / 2, 384);
    context.font = `700 24px ${FONT}`;
    context.fillStyle = PALETTE.orb;
    context.fillText(`BEST  ${formatNumber(Math.max(best, state.score))}`, FIELD.width / 2, 440);
    const pulse = 0.65 + 0.35 * Math.sin(state.elapsed * 4);
    context.globalAlpha = pulse;
    context.fillStyle = PALETTE.text;
    context.font = `800 26px ${FONT}`;
    context.fillText('PRESS SPACE OR CLICK TO FLY AGAIN', FIELD.width / 2, 522);
    context.globalAlpha = 1;
  }

  function draw(state, screen, best) {
    resize();
    context.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    drawBackdrop(state);
    for (const orb of state.orbs) if (orb.active) drawOrb(orb, state.elapsed);
    for (const rock of state.rocks) if (rock.active) drawRock(rock);
    drawParticles(state);
    if (screen !== SCREEN_OVER) drawShip(state.ship, state);

    // Flux tints the whole field violet while time is bent.
    if (state.fluxActive && screen === SCREEN_PLAY) {
      const tint = context.createRadialGradient(
        FIELD.width / 2, FIELD.height / 2, FIELD.height * 0.32,
        FIELD.width / 2, FIELD.height / 2, FIELD.height * 0.78,
      );
      tint.addColorStop(0, 'rgba(178, 107, 255, 0)');
      tint.addColorStop(1, 'rgba(178, 107, 255, 0.36)');
      context.fillStyle = tint;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }

    drawHud(state, screen);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
  }

  return { draw, resize, toLogical };
}
