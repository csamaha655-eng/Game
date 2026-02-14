const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score");
const speedEl = document.getElementById("speed");
const integrityEl = document.getElementById("integrity");

const keys = new Set();
const state = {
  time: 0,
  score: 0,
  integrity: 100,
  speed: 36,
  boost: 0,
  player: { x: 0, y: 2.5 },
  drift: 0,
};

const world = {
  renderDistance: 240,
  canyonHalfWidth: 16,
  canyonDepth: 22,
  rings: [],
  drones: [],
  stars: [],
};

function rand(min, max) {
  return Math.random() * (max - min) + min;
}

function resize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function project(x, y, z) {
  const focal = Math.min(window.innerWidth, window.innerHeight) * 0.72;
  const depth = Math.max(0.35, z);
  return {
    x: window.innerWidth / 2 + (x / depth) * focal,
    y: window.innerHeight * 0.52 - (y / depth) * focal,
    scale: focal / depth,
    visible: z > 0,
  };
}

function terrainHeight(x, z) {
  return (
    Math.sin(z * 0.09 + x * 0.05) * 1.8 +
    Math.cos(z * 0.14 - x * 0.11) * 1.2 +
    Math.sin(z * 0.04) * 2.8
  );
}

function canyonEdge(z) {
  return (
    world.canyonHalfWidth +
    Math.sin(z * 0.06) * 2.8 +
    Math.cos(z * 0.023) * 1.9
  );
}

function seedWorld() {
  for (let i = 0; i < 160; i += 1) {
    world.stars.push({
      x: rand(-220, 220),
      y: rand(25, 145),
      z: rand(10, world.renderDistance),
      t: rand(0.2, 1),
    });
  }
  for (let i = 0; i < 80; i += 1) {
    spawnRing(rand(20, world.renderDistance));
  }
  for (let i = 0; i < 45; i += 1) {
    spawnDrone(rand(24, world.renderDistance));
  }
}

function spawnRing(z = world.renderDistance + rand(20, 120)) {
  world.rings.push({
    x: rand(-10, 10),
    y: rand(1, 8),
    z,
    r: rand(1.1, 1.8),
    pulse: rand(0, Math.PI * 2),
  });
}

function spawnDrone(z = world.renderDistance + rand(20, 100)) {
  world.drones.push({
    x: rand(-12, 12),
    y: rand(1.5, 8),
    z,
    r: rand(0.8, 1.6),
    phase: rand(0, Math.PI * 2),
    spin: rand(0.6, 1.8),
  });
}

function drawSky(dt) {
  const grad = ctx.createLinearGradient(0, 0, 0, window.innerHeight);
  grad.addColorStop(0, "#12233f");
  grad.addColorStop(0.58, "#090c18");
  grad.addColorStop(1, "#05060b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);

  for (const s of world.stars) {
    s.z -= state.speed * 0.2 * dt;
    if (s.z < 2) {
      s.z += world.renderDistance;
      s.x = rand(-220, 220);
      s.y = rand(30, 140);
    }
    const p = project(s.x - state.player.x * 0.08, s.y, s.z);
    if (!p.visible) continue;
    const alpha = Math.max(0, 1 - s.z / world.renderDistance) * s.t;
    const size = Math.max(0.5, p.scale * 0.03);
    ctx.fillStyle = `rgba(180,220,255,${alpha.toFixed(3)})`;
    ctx.fillRect(p.x, p.y, size, size);
  }
}

function drawCanyon(dt) {
  const strips = 120;
  const step = world.renderDistance / strips;

  for (let i = strips; i >= 1; i -= 1) {
    const z1 = i * step;
    const z2 = (i - 1) * step;

    const left1 = -canyonEdge(z1) - state.player.x;
    const right1 = canyonEdge(z1) - state.player.x;
    const left2 = -canyonEdge(z2) - state.player.x;
    const right2 = canyonEdge(z2) - state.player.x;

    const floor1 = -world.canyonDepth + terrainHeight(0, z1) - state.player.y;
    const floor2 = -world.canyonDepth + terrainHeight(0, z2) - state.player.y;

    const pL1 = project(left1, floor1, z1);
    const pR1 = project(right1, floor1, z1);
    const pL2 = project(left2, floor2, z2);
    const pR2 = project(right2, floor2, z2);

    const intensity = Math.max(0, 1 - z1 / world.renderDistance);
    const hue = 195 + Math.sin((state.time + z1) * 0.02) * 20;
    ctx.fillStyle = `hsla(${hue.toFixed(0)},65%,${(18 + intensity * 18).toFixed(1)}%,0.95)`;

    ctx.beginPath();
    ctx.moveTo(pL1.x, pL1.y);
    ctx.lineTo(pR1.x, pR1.y);
    ctx.lineTo(pR2.x, pR2.y);
    ctx.lineTo(pL2.x, pL2.y);
    ctx.closePath();
    ctx.fill();

    const wallShade = Math.max(0, 0.08 + intensity * 0.45);
    ctx.strokeStyle = `rgba(80,180,255,${wallShade.toFixed(3)})`;
    ctx.lineWidth = Math.max(0.5, pL1.scale * 0.01);
    ctx.beginPath();
    ctx.moveTo(pL1.x, pL1.y);
    ctx.lineTo(pL2.x, pL2.y);
    ctx.moveTo(pR1.x, pR1.y);
    ctx.lineTo(pR2.x, pR2.y);
    ctx.stroke();
  }
}

function drawRing(ring) {
  const p = project(ring.x - state.player.x, ring.y - state.player.y, ring.z);
  if (!p.visible || p.scale < 0.2) return;
  const pulse = 0.6 + Math.sin(state.time * 4 + ring.pulse) * 0.4;
  const radius = ring.r * p.scale;

  ctx.strokeStyle = `rgba(126,255,248,${(0.32 + pulse * 0.58).toFixed(3)})`;
  ctx.lineWidth = Math.max(1, p.scale * 0.09);
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = `rgba(255,255,255,${(0.1 + pulse * 0.3).toFixed(3)})`;
  ctx.lineWidth = Math.max(1, p.scale * 0.03);
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius * 0.62, 0, Math.PI * 2);
  ctx.stroke();
}

function drawDrone(drone) {
  const wobble = Math.sin(state.time * drone.spin + drone.phase) * 0.7;
  const p = project(drone.x - state.player.x + wobble, drone.y - state.player.y, drone.z);
  if (!p.visible || p.scale < 0.2) return;

  const size = drone.r * p.scale;
  ctx.fillStyle = "rgba(255,90,120,0.75)";
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - size * 0.7);
  ctx.lineTo(p.x + size, p.y);
  ctx.lineTo(p.x, p.y + size * 0.7);
  ctx.lineTo(p.x - size, p.y);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(255,180,200,0.7)";
  ctx.lineWidth = Math.max(1, p.scale * 0.05);
  ctx.beginPath();
  ctx.arc(p.x, p.y, size * 0.55, 0, Math.PI * 2);
  ctx.stroke();
}

function drawBike() {
  const x = window.innerWidth / 2 + state.drift * 25;
  const y = window.innerHeight * 0.78;

  const glow = ctx.createRadialGradient(x, y + 18, 6, x, y + 14, 80);
  glow.addColorStop(0, "rgba(120,220,255,0.55)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x - 120, y - 40, 240, 140);

  ctx.fillStyle = "rgba(28,33,46,0.95)";
  ctx.beginPath();
  ctx.moveTo(x - 56, y + 8);
  ctx.lineTo(x + 60, y);
  ctx.lineTo(x + 26, y + 24);
  ctx.lineTo(x - 46, y + 24);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(100,230,255,0.9)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 50, y + 22);
  ctx.lineTo(x + 52, y + 12);
  ctx.stroke();

  ctx.fillStyle = "rgba(110,240,255,0.95)";
  ctx.fillRect(x + 50, y + 8, 18, 5);
}

function handleInput(dt) {
  const steerSpeed = 13;
  const liftSpeed = 9;
  const friction = 0.88;

  if (keys.has("ArrowLeft") || keys.has("a")) state.drift -= steerSpeed * dt;
  if (keys.has("ArrowRight") || keys.has("d")) state.drift += steerSpeed * dt;
  if (keys.has("ArrowUp") || keys.has("w")) state.player.y += liftSpeed * dt;
  if (keys.has("ArrowDown") || keys.has("s")) state.player.y -= liftSpeed * dt;

  state.player.y = Math.max(-1, Math.min(11, state.player.y));
  state.drift *= friction;
  state.player.x += state.drift * dt * 12;

  const canyonLimit = canyonEdge(4) - 1.4;
  state.player.x = Math.max(-canyonLimit, Math.min(canyonLimit, state.player.x));

  const targetBoost = keys.has("Shift") ? 1 : 0;
  state.boost += (targetBoost - state.boost) * Math.min(1, dt * 6);
  state.speed = 34 + state.boost * 26;
}

function updateEntities(dt) {
  for (const ring of world.rings) {
    ring.z -= state.speed * dt;
    if (ring.z < 2) {
      ring.z = world.renderDistance + rand(30, 130);
      ring.x = rand(-11, 11);
      ring.y = rand(1.2, 8.2);
    }

    const dx = ring.x - state.player.x;
    const dy = ring.y - state.player.y;
    if (ring.z < 6 && dx * dx + dy * dy < (ring.r + 0.8) ** 2) {
      state.score += Math.round(60 + state.speed * 1.3);
      ring.z = world.renderDistance + rand(40, 140);
      ring.x = rand(-11, 11);
      ring.y = rand(1, 8);
    }
  }

  for (const drone of world.drones) {
    drone.z -= state.speed * dt;
    if (drone.z < 2) {
      drone.z = world.renderDistance + rand(45, 140);
      drone.x = rand(-12, 12);
      drone.y = rand(1.5, 8);
    }

    const wobble = Math.sin(state.time * drone.spin + drone.phase) * 0.7;
    const dx = drone.x + wobble - state.player.x;
    const dy = drone.y - state.player.y;
    if (drone.z < 4.8 && dx * dx + dy * dy < (drone.r + 0.7) ** 2) {
      state.integrity -= 18 * dt * 60;
      state.score = Math.max(0, state.score - 40 * dt * 60);
    }
  }

  if (Math.abs(state.player.x) > canyonEdge(2) - 0.7) {
    state.integrity -= 12 * dt * 60;
  }

  state.integrity = Math.max(0, Math.min(100, state.integrity));
  if (state.integrity === 0) {
    state.score *= 0.998;
  }
}

function updateHud() {
  scoreEl.textContent = `Score: ${Math.floor(state.score)}`;
  speedEl.textContent = `Speed: ${Math.round(state.speed * 9)} km/h`;
  integrityEl.textContent = `Integrity: ${Math.round(state.integrity)}%`;
  integrityEl.style.color = state.integrity < 35 ? "#ff8fa5" : "#c8f5ff";
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  state.time += dt;
  handleInput(dt);
  updateEntities(dt);

  drawSky(dt);
  drawCanyon(dt);

  const actors = [
    ...world.rings.map((item) => ({ type: "ring", z: item.z, item })),
    ...world.drones.map((item) => ({ type: "drone", z: item.z, item })),
  ].sort((a, b) => b.z - a.z);

  for (const a of actors) {
    if (a.type === "ring") drawRing(a.item);
    else drawDrone(a.item);
  }

  drawBike();
  updateHud();
  requestAnimationFrame(frame);
}

window.addEventListener("keydown", (event) => keys.add(event.key));
window.addEventListener("keyup", (event) => keys.delete(event.key));
window.addEventListener("resize", resize);

resize();
seedWorld();
requestAnimationFrame(frame);
