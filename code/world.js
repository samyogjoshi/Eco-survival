import * as THREE from 'three';

const SIZE = 50;
const HALF = SIZE / 2;
const RIVER_SEGMENTS = 25;
const BRIDGE_SEG_INDEX = 12;
const CABIN_X = -17.8;
const CABIN_Z = -10;
const BRIDGE_Z = -HALF + (BRIDGE_SEG_INDEX + 0.5) * (SIZE / RIVER_SEGMENTS);
const BRIDGE_X = getRiverX(BRIDGE_Z);

function createRng(seed = 20261213) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

/**
 * Converts a geometry to non-indexed and slightly jitters shared vertex positions
 * so flatShading produces crisp, organic low-poly facets.
 */
function makeFaceted(geometry, jitter = 0.08, rng = Math.random) {
  const nonIndexed = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = nonIndexed.attributes.position;

  if (jitter > 0) {
    const map = new Map();
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const key = `${vx.toFixed(3)},${vy.toFixed(3)},${vz.toFixed(3)}`;
      let offset = map.get(key);
      if (!offset) {
        offset = [
          (rng() - 0.5) * jitter,
          (rng() - 0.5) * jitter,
          (rng() - 0.5) * jitter,
        ];
        map.set(key, offset);
      }
      pos.setXYZ(i, vx + offset[0], vy + offset[1], vz + offset[2]);
    }
  }

  nonIndexed.computeVertexNormals();
  return nonIndexed;
}

function getRiverX(z) {
  return -8 + Math.sin(z * 0.1) * 3.5;
}

function isNearRiver(x, z, buffer = 2.5) {
  return Math.abs(x - getRiverX(z)) < 2.0 + buffer;
}

function isClearZone(x, z) {
  if (Math.hypot(x - 0, z - 13) < 4.2) return true;
  if (Math.hypot(x - 7, z - 6) < 5.2) return true;
  if (Math.abs(x - CABIN_X) < 5.5 && Math.abs(z - CABIN_Z) < 6.0) return true;
  if (Math.abs(x - BRIDGE_X) < 5.0 && Math.abs(z - BRIDGE_Z) < 2.8) return true;
  return false;
}

function buildLowPolyTree(x, z, scale, rng, mats, colliders) {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z);
  tree.rotation.y = rng() * Math.PI * 2;
  tree.scale.setScalar(scale);

  // Polygonal 5-sided trunk
  const trunkH = 3.1;
  const trunkGeo = makeFaceted(new THREE.CylinderGeometry(0.32, 0.5, trunkH, 5, 1), 0.06, rng);
  const trunk = new THREE.Mesh(trunkGeo, mats.trunk);
  trunk.position.y = trunkH / 2;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  // Stacked faceted polyhedral foliage tiers (pine / stylized low-poly look)
  const isPine = rng() > 0.35;
  if (isPine) {
    const tiers = [
      { r: 1.75, h: 2.1, y: 3.3, segs: 6, mat: mats.leafDark },
      { r: 1.35, h: 1.9, y: 4.55, segs: 6, mat: mats.leafBright },
      { r: 0.9, h: 1.6, y: 5.65, segs: 5, mat: mats.leafDark },
    ];
    for (const t of tiers) {
      const geo = makeFaceted(new THREE.ConeGeometry(t.r, t.h, t.segs, 1), 0.12, rng);
      const mesh = new THREE.Mesh(geo, t.mat);
      mesh.position.y = t.y;
      mesh.rotation.y = rng() * Math.PI;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      tree.add(mesh);
    }
  } else {
    const crowns = [
      { r: 1.55, x: 0, y: 3.9, z: 0, mat: mats.leafDark },
      { r: 1.15, x: 0.65, y: 4.35, z: 0.4, mat: mats.leafBright },
      { r: 1.05, x: -0.6, y: 4.5, z: -0.35, mat: mats.leafBright },
    ];
    for (const c of crowns) {
      const geo = makeFaceted(new THREE.IcosahedronGeometry(c.r, 0), 0.16, rng);
      const mesh = new THREE.Mesh(geo, c.mat);
      mesh.position.set(c.x, c.y, c.z);
      mesh.rotation.set(rng(), rng(), rng());
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      tree.add(mesh);
    }
  }

  colliders.push({ type: 'circle', x, z, radius: 0.65 * scale });
  return tree;
}

function buildLowPolyRock(x, z, scale, rng, mats, colliders) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const mainGeo = makeFaceted(new THREE.DodecahedronGeometry(0.85 * scale, 0), 0.16 * scale, rng);
  const mainRock = new THREE.Mesh(mainGeo, mats.stone);
  mainRock.scale.set(1.15, 0.78, 1.0);
  mainRock.position.y = 0.42 * scale;
  mainRock.rotation.set(rng() * 0.4, rng() * Math.PI * 2, rng() * 0.4);
  mainRock.castShadow = true;
  mainRock.receiveShadow = true;
  group.add(mainRock);

  // Smaller companion poly stone
  const subGeo = makeFaceted(new THREE.OctahedronGeometry(0.42 * scale, 0), 0.08 * scale, rng);
  const subRock = new THREE.Mesh(subGeo, mats.stoneDark);
  subRock.position.set(0.55 * scale, 0.22 * scale, 0.35 * scale);
  subRock.rotation.set(rng(), rng(), rng());
  subRock.castShadow = true;
  subRock.receiveShadow = true;
  group.add(subRock);

  colliders.push({ type: 'circle', x, z, radius: 0.7 * scale });
  return group;
}

function buildCabin(mats, colliders) {
  const cabin = new THREE.Group();
  const cx = CABIN_X;
  const cz = CABIN_Z;
  cabin.position.set(cx, 0, cz);

  const w = 6.2;
  const d = 5.2;
  const wallH = 3.0;

  // Wooden deck/foundation
  const floor = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.3, d + 1.5), mats.darkWood);
  floor.position.set(0, 0.15, 0.45);
  floor.castShadow = true;
  floor.receiveShadow = true;
  cabin.add(floor);

  // Cabin body
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), mats.cabinWall);
  walls.position.set(0, 0.3 + wallH / 2, 0);
  walls.castShadow = true;
  walls.receiveShadow = true;
  cabin.add(walls);

  // True triangular pitched low-poly gable roof (3-sided prism running along Z)
  const roofH = 1.9;
  const roofGeo = new THREE.CylinderGeometry(1, 1, d + 1.9, 3, 1);
  roofGeo.rotateX(-Math.PI / 2);
  const roof = new THREE.Mesh(roofGeo, mats.roof);
  roof.scale.set((w + 1.2) / Math.sqrt(3), roofH / 1.5, 1);
  roof.position.set(0, 0.3 + wallH + roofH / 3, 0.45);
  roof.castShadow = true;
  roof.receiveShadow = true;
  cabin.add(roof);

  // Porch pillars
  for (const px of [-2.4, 2.4]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, wallH, 5), mats.darkWood);
    post.position.set(px, 0.3 + wallH / 2, d / 2 + 0.9);
    post.castShadow = true;
    post.receiveShadow = true;
    cabin.add(post);
  }

  // Door & glowing window
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.18), mats.darkWood);
  door.position.set(0.4, 1.3, d / 2 + 0.04);
  door.castShadow = true;
  door.receiveShadow = true;
  cabin.add(door);

  const win = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 0.18), mats.window);
  win.position.set(-1.5, 1.85, d / 2 + 0.04);
  win.receiveShadow = true;
  cabin.add(win);

  const halfW = (w + 0.7) / 2;
  const halfD = (d + 1.5) / 2;
  colliders.push({
    type: 'aabb',
    minX: cx - halfW,
    maxX: cx + halfW,
    minZ: cz + 0.45 - halfD,
    maxZ: cz + 0.45 + halfD,
  });

  return cabin;
}

function buildBridge(x, z, mats, colliders) {
  const bridge = new THREE.Group();
  bridge.position.set(x, 0, z);

  const span = 5.4;
  const depth = 2.4;

  // Side support stringers
  const beamGeo = new THREE.BoxGeometry(span, 0.12, 0.18);
  for (const bz of [-0.85, 0.85]) {
    const beam = new THREE.Mesh(beamGeo, mats.darkWood);
    beam.position.set(0, 0.1, bz);
    beam.castShadow = true;
    beam.receiveShadow = true;
    bridge.add(beam);
  }

  // Wooden deck planks
  const plankCount = 9;
  const plankW = span / plankCount - 0.06;
  const plankGeo = new THREE.BoxGeometry(plankW, 0.08, depth);
  for (let i = 0; i < plankCount; i++) {
    const px = -span / 2 + (i + 0.5) * (span / plankCount);
    const plank = new THREE.Mesh(plankGeo, mats.cabinWall);
    plank.position.set(px, 0.18, 0);
    plank.castShadow = true;
    plank.receiveShadow = true;
    bridge.add(plank);
  }

  // Corner posts & side handrails
  const postGeo = new THREE.CylinderGeometry(0.09, 0.1, 0.9, 5);
  for (const px of [-span / 2 + 0.25, 0, span / 2 - 0.25]) {
    for (const pz of [-1.08, 1.08]) {
      const post = new THREE.Mesh(postGeo, mats.darkWood);
      post.position.set(px, 0.55, pz);
      post.castShadow = true;
      post.receiveShadow = true;
      bridge.add(post);
    }
  }

  const railGeo = new THREE.BoxGeometry(span - 0.2, 0.08, 0.1);
  for (const pz of [-1.08, 1.08]) {
    const rail = new THREE.Mesh(railGeo, mats.trunk);
    rail.position.set(0, 0.94, pz);
    rail.castShadow = true;
    rail.receiveShadow = true;
    bridge.add(rail);
  }

  colliders.push({
    type: 'aabb',
    minX: x - span / 2 + 0.05,
    maxX: x + span / 2 - 0.05,
    minZ: z - 1.2,
    maxZ: z - 0.98,
  });
  colliders.push({
    type: 'aabb',
    minX: x - span / 2 + 0.05,
    maxX: x + span / 2 - 0.05,
    minZ: z + 0.98,
    maxZ: z + 1.2,
  });

  return bridge;
}

function buildCampsite(rng, mats, colliders) {
  const camp = new THREE.Group();
  const cx = 7;
  const cz = 6;
  camp.position.set(cx, 0, cz);

  // Polygonal dirt clearing pad
  const padGeo = new THREE.CylinderGeometry(3.6, 3.8, 0.06, 9);
  const pad = new THREE.Mesh(padGeo, mats.dirt);
  pad.position.y = 0.03;
  pad.receiveShadow = true;
  camp.add(pad);

  // Ring of faceted polyhedral stones
  const stoneCount = 10;
  for (let i = 0; i < stoneCount; i++) {
    const angle = (i / stoneCount) * Math.PI * 2;
    const stoneGeo = makeFaceted(new THREE.DodecahedronGeometry(0.28, 0), 0.06, rng);
    const stone = new THREE.Mesh(stoneGeo, mats.stone);
    stone.position.set(Math.cos(angle) * 1.15, 0.18, Math.sin(angle) * 1.15);
    stone.rotation.set(rng(), angle, rng());
    stone.castShadow = true;
    stone.receiveShadow = true;
    camp.add(stone);
  }

  // Polygonal firewood logs
  const logGeo = new THREE.CylinderGeometry(0.11, 0.12, 1.15, 5);
  logGeo.rotateZ(Math.PI / 2);

  const logA = new THREE.Mesh(logGeo, mats.darkWood);
  logA.position.set(0, 0.16, 0);
  logA.rotation.y = 0.45;
  logA.castShadow = true;
  camp.add(logA);

  const logB = new THREE.Mesh(logGeo, mats.darkWood);
  logB.position.set(0, 0.26, 0);
  logB.rotation.y = -0.65;
  logB.castShadow = true;
  camp.add(logB);

  // Faceted low-poly flames (animated in world.update)
  const flameBase = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.95, 5), mats.flameYellow);
  flameBase.position.set(0, 0.65, 0);
  camp.add(flameBase);

  const flameTop = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), mats.flameOrange);
  flameTop.position.set(0.04, 1.1, -0.03);
  camp.add(flameTop);

  // Log benches
  const benchGeo = new THREE.CylinderGeometry(0.24, 0.25, 2.2, 6);
  benchGeo.rotateZ(Math.PI / 2);

  const bench1 = new THREE.Mesh(benchGeo, mats.trunk);
  bench1.position.set(0, 0.24, 2.3);
  bench1.castShadow = true;
  bench1.receiveShadow = true;
  camp.add(bench1);

  const bench2 = new THREE.Mesh(benchGeo, mats.trunk);
  bench2.position.set(-2.3, 0.24, -0.2);
  bench2.rotation.y = Math.PI / 2;
  bench2.castShadow = true;
  bench2.receiveShadow = true;
  camp.add(bench2);

  // Supply crate
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), mats.crate);
  crate.position.set(2.3, 0.45, -1.6);
  crate.rotation.y = 0.25;
  crate.castShadow = true;
  crate.receiveShadow = true;
  camp.add(crate);

  colliders.push({ type: 'circle', x: cx, z: cz, radius: 1.35 });
  colliders.push({
    type: 'aabb',
    minX: cx - 1.1,
    maxX: cx + 1.1,
    minZ: cz + 2.05,
    maxZ: cz + 2.55,
  });
  colliders.push({
    type: 'aabb',
    minX: cx - 2.55,
    maxX: cx - 2.05,
    minZ: cz - 1.3,
    maxZ: cz + 0.9,
  });
  colliders.push({ type: 'circle', x: cx + 2.3, z: cz - 1.6, radius: 0.65 });

  return { camp, flameBase, flameTop };
}

/**
 * Builds the 50x50 low-poly faceted forest environment inside `scene`.
 *
 * @param {THREE.Scene} scene
 */
export function createWorld(scene) {
  const rng = createRng(20261213);
  const colliders = [];

  const mats = {
    grass: new THREE.MeshStandardMaterial({ color: 0x4b9b37, roughness: 0.92, flatShading: true }),
    grassLight: new THREE.MeshStandardMaterial({ color: 0x5cb342, roughness: 0.9, flatShading: true }),
    dirt: new THREE.MeshStandardMaterial({ color: 0x8a6542, roughness: 0.95, flatShading: true }),
    water: new THREE.MeshStandardMaterial({
      color: 0x2b8cbe,
      roughness: 0.2,
      metalness: 0.15,
      flatShading: true,
    }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x6e472b, roughness: 0.9, flatShading: true }),
    darkWood: new THREE.MeshStandardMaterial({ color: 0x54351e, roughness: 0.88, flatShading: true }),
    cabinWall: new THREE.MeshStandardMaterial({ color: 0x9c663b, roughness: 0.85, flatShading: true }),
    roof: new THREE.MeshStandardMaterial({ color: 0x42474f, roughness: 0.8, flatShading: true }),
    window: new THREE.MeshStandardMaterial({
      color: 0xffdf85,
      emissive: 0xff9d2e,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      flatShading: true,
    }),
    leafDark: new THREE.MeshStandardMaterial({ color: 0x2b7527, roughness: 0.85, flatShading: true }),
    leafBright: new THREE.MeshStandardMaterial({ color: 0x3e9932, roughness: 0.85, flatShading: true }),
    stone: new THREE.MeshStandardMaterial({ color: 0x7f858c, roughness: 0.9, flatShading: true }),
    stoneDark: new THREE.MeshStandardMaterial({ color: 0x63686e, roughness: 0.92, flatShading: true }),
    crate: new THREE.MeshStandardMaterial({ color: 0xb8864b, roughness: 0.85, flatShading: true }),
    flameYellow: new THREE.MeshStandardMaterial({
      color: 0xffd13b,
      emissive: 0xff7b00,
      emissiveIntensity: 0.95,
      roughness: 0.35,
      flatShading: true,
    }),
    flameOrange: new THREE.MeshStandardMaterial({
      color: 0xff5a1f,
      emissive: 0xff3b00,
      emissiveIntensity: 0.85,
      roughness: 0.45,
      flatShading: true,
    }),
  };

  // Faceted low-poly ground plane (subdivided slightly with gentle color/height variation)
  const groundGeo = new THREE.PlaneGeometry(SIZE, SIZE, 20, 20);
  groundGeo.rotateX(-Math.PI / 2);
  const nonIndexedGround = groundGeo.toNonIndexed();
  const gPos = nonIndexedGround.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const gx = gPos.getX(i);
    const gz = gPos.getZ(i);
    if (!isNearRiver(gx, gz, 1.5) && !isClearZone(gx, gz)) {
      const wave = Math.sin(gx * 0.25) * Math.cos(gz * 0.25) * 0.08;
      gPos.setY(i, wave);
    }
  }
  nonIndexedGround.computeVertexNormals();
  const ground = new THREE.Mesh(nonIndexedGround, mats.grass);
  ground.receiveShadow = true;
  scene.add(ground);

  // Flowing river with faceted water tiles and riverside pebbles
  const segments = RIVER_SEGMENTS;
  const segLen = SIZE / segments;
  const waterMeshes = [];

  for (let i = 0; i < segments; i++) {
    const z = -HALF + (i + 0.5) * segLen;
    const x = getRiverX(z);

    const bank = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.06, segLen + 0.08), mats.dirt);
    bank.position.set(x, 0.02 + (i % 2) * 0.002, z);
    bank.receiveShadow = true;
    scene.add(bank);

    const waterGeo = makeFaceted(new THREE.BoxGeometry(3.6, 0.14, segLen + 0.08), 0.04, rng);
    const water = new THREE.Mesh(waterGeo, mats.water);
    water.position.set(x, 0.06, z);
    water.receiveShadow = true;
    scene.add(water);
    waterMeshes.push({ mesh: water, baseY: 0.06, phase: i * 0.45 });

    // Small low-poly river bank stones
    if (i % 3 === 0 && i !== BRIDGE_SEG_INDEX) {
      const side = i % 6 === 0 ? -2.1 : 2.1;
      const pebble = new THREE.Mesh(
        makeFaceted(new THREE.DodecahedronGeometry(0.26, 0), 0.06, rng),
        mats.stone
      );
      pebble.position.set(x + side, 0.12, z);
      pebble.castShadow = true;
      pebble.receiveShadow = true;
      scene.add(pebble);
    }

    if (i !== BRIDGE_SEG_INDEX) {
      colliders.push({
        type: 'aabb',
        minX: x - 1.75,
        maxX: x + 1.75,
        minZ: z - segLen / 2,
        maxZ: z + segLen / 2,
      });
    }
  }

  scene.add(buildBridge(BRIDGE_X, BRIDGE_Z, mats, colliders));
  scene.add(buildCabin(mats, colliders));
  const { camp, flameBase, flameTop } = buildCampsite(rng, mats, colliders);
  scene.add(camp);

  // ~30 Low-Poly Trees
  let treesPlaced = 0;
  let attempts = 0;
  while (treesPlaced < 30 && attempts < 600) {
    attempts++;
    const x = (rng() - 0.5) * (SIZE - 4);
    const z = (rng() - 0.5) * (SIZE - 4);
    if (isNearRiver(x, z, 2.3) || isClearZone(x, z)) continue;

    const scale = 0.85 + rng() * 0.45;
    const minGap = 2.5 * scale;
    const blocked = colliders.some((c) => {
      if (c.type === 'circle') return Math.hypot(c.x - x, c.z - z) < c.radius + minGap;
      const cx = Math.max(c.minX, Math.min(x, c.maxX));
      const cz = Math.max(c.minZ, Math.min(z, c.maxZ));
      return Math.hypot(cx - x, cz - z) < minGap;
    });
    if (blocked) continue;

    scene.add(buildLowPolyTree(x, z, scale, rng, mats, colliders));
    treesPlaced++;
  }

  // Faceted Low-Poly Rock Clusters
  const rockSpots = [
    [-2, 9, 1.1],
    [13, -3, 1.3],
    [16, 14, 0.95],
    [-19, 10, 1.2],
    [2, -16, 1.05],
    [-5, -19, 1.25],
    [18, -15, 0.9],
    [-21, 2, 1.1],
  ];

  for (const [rx, rz, s] of rockSpots) {
    if (isNearRiver(rx, rz, 2.1) || isClearZone(rx, rz)) continue;
    scene.add(buildLowPolyRock(rx, rz, s, rng, mats, colliders));
  }

  // Low-Poly Bushes & Grass Tufts (non-colliding visual detail)
  let bushesPlaced = 0;
  let bushAttempts = 0;
  while (bushesPlaced < 22 && bushAttempts < 200) {
    bushAttempts++;
    const bx = (rng() - 0.5) * (SIZE - 5);
    const bz = (rng() - 0.5) * (SIZE - 5);
    if (isNearRiver(bx, bz, 2.0) || isClearZone(bx, bz)) continue;

    const overlaps = colliders.some((c) => {
      if (c.type === 'circle') return Math.hypot(c.x - bx, c.z - bz) < c.radius + 0.6;
      const cx = Math.max(c.minX, Math.min(bx, c.maxX));
      const cz = Math.max(c.minZ, Math.min(bz, c.maxZ));
      return Math.hypot(cx - bx, cz - bz) < 0.6;
    });
    if (overlaps) continue;

    const bushGeo = makeFaceted(new THREE.IcosahedronGeometry(0.55, 0), 0.1, rng);
    const bush = new THREE.Mesh(
      bushGeo,
      bushesPlaced % 2 === 0 ? mats.leafDark : mats.grassLight
    );
    bush.scale.set(1.1, 0.75, 1.1);
    bush.position.set(bx, 0.28, bz);
    bush.rotation.y = rng() * Math.PI * 2;
    bush.castShadow = true;
    bush.receiveShadow = true;
    scene.add(bush);
    bushesPlaced++;
  }

  const worldBounds = {
    minX: -HALF + 0.8,
    maxX: HALF - 0.8,
    minZ: -HALF + 0.8,
    maxZ: HALF - 0.8,
  };

  scene.userData.colliders = colliders;
  scene.userData.worldBounds = worldBounds;

  let elapsed = 0;

  function update(deltaTime = 0.016) {
    elapsed += deltaTime;

    // Subtle river ripple animation
    for (let i = 0; i < waterMeshes.length; i++) {
      const w = waterMeshes[i];
      w.mesh.position.y = w.baseY + Math.sin(elapsed * 2.6 + w.phase) * 0.015;
    }

    // Gentle low-poly campfire flicker
    const flicker = 0.92 + Math.sin(elapsed * 11) * 0.1 + Math.cos(elapsed * 17) * 0.06;
    flameBase.scale.set(1, flicker, 1);
    flameTop.rotation.y = elapsed * 2.2;
    flameTop.position.y = 1.1 + Math.sin(elapsed * 9) * 0.04;

    if (scene.userData.fireLight) {
      scene.userData.fireLight.intensity = 1.55 * flicker;
    }
  }

  return {
    colliders,
    worldBounds,
    update,
  };
}