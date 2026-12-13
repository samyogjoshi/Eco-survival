
import * as THREE from "three";

export function createFireSystem(world, environment) {
  const scene = world.scene ?? world;
  const activeFires = new Map();

  let spreadTimer = 0;
  let damageTimer = 0;
  let disposed = false;

  const SPREAD_INTERVAL = 5;
  const SPREAD_RADIUS = 7;

  function changeEnvironment(key, amount, min = 0, max = 100) {
    if (typeof environment[key] !== "number") {
      environment[key] =
        key === "emissions" || key === "score" ? 0 : 100;
    }

    environment[key] = Math.max(
      min,
      Math.min(max, environment[key] + amount)
    );
  }

  function getTrees() {
    return (world.trees ?? []).filter(
      (tree) => tree.visible !== false
    );
  }

  function createVisual(source, isCampfire) {
    const group = new THREE.Group();
    const flames = [];
    const smoke = [];

    for (let i = 0; i < 5; i++) {
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.2, 0.8, 5),
        new THREE.MeshBasicMaterial({
          color: i % 2 ? 0xffc247 : 0xff5a14,
          transparent: true,
          opacity: 0.9,
        })
      );

      flame.position.set(
        (Math.random() - 0.5) * 0.35,
        0.4 + Math.random() * 0.2,
        (Math.random() - 0.5) * 0.35
      );

      group.add(flame);
      flames.push(flame);
    }

    for (let i = 0; i < 4; i++) {
      const particle = new THREE.Mesh(
        new THREE.SphereGeometry(0.15, 5, 4),
        new THREE.MeshBasicMaterial({
          color: 0x777777,
          transparent: true,
          opacity: 0.2,
          depthWrite: false,
        })
      );

      particle.visible = false;
      group.add(particle);
      smoke.push(particle);
    }

    group.position.copy(source.position);
    group.position.y += isCampfire ? 0.3 : 1.5;
    scene.add(group);

    return { group, flames, smoke, elapsed: 0 };
  }

  function ignite(source, options = {}) {
    if (disposed || !source?.position) return false;
    if (isBurning(source)) return false;

    const id = source.uuid;
    const isCampfire = options.isCampfire === true;

    activeFires.set(id, {
      source,
      isCampfire,
      visual: createVisual(source, isCampfire),
    });

    source.userData ??= {};
    source.userData.onFire = true;

    return true;
  }

  function isBurning(source) {
    return Boolean(source && activeFires.has(source.uuid));
  }

  function extinguish(source) {
    if (!source) return false;

    const fire = activeFires.get(source.uuid);
    if (!fire) return false;

    scene.remove(fire.visual.group);

    for (const mesh of [
      ...fire.visual.flames,
      ...fire.visual.smoke,
    ]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }

    activeFires.delete(source.uuid);
    source.userData.onFire = false;

    return true;
  }

  function spreadFrom(fire) {
    for (const tree of getTrees()) {
      if (tree === fire.source) continue;
      if (tree.userData?.onFire || tree.userData?.burned) continue;

      if (
        tree.position.distanceTo(fire.source.position) >
        SPREAD_RADIUS
      ) {
        continue;
      }

      // Each attempt can ignite at most one nearby tree.
      if (Math.random() < 0.65) {
        if (ignite(tree)) {
          tree.userData.burned = true;
          break;
        }
      }
    }
  }

  function update(delta) {
    if (disposed || !Number.isFinite(delta) || delta <= 0) {
      return;
    }

    for (const fire of activeFires.values()) {
      const visual = fire.visual;
      visual.elapsed += delta;
      const time = visual.elapsed;

      visual.flames.forEach((flame, i) => {
        flame.scale.y =
          0.8 + Math.abs(Math.sin(time * 8 + i)) * 0.7;

        flame.position.y =
          0.4 + Math.abs(Math.sin(time * 8 + i)) * 0.2;

        flame.rotation.z = Math.sin(time * 4 + i) * 0.2;
      });

      visual.smoke.forEach((particle, i) => {
        const cycle = (time * 0.6 + i / 4) % 1;

        particle.visible = cycle < 0.85;
        particle.position.set(
          Math.sin(time + i) * 0.12,
          0.8 + cycle * 1.8,
          Math.cos(time + i) * 0.12
        );

        particle.scale.setScalar(0.5 + cycle);
        particle.material.opacity = 0.2 * (1 - cycle);
      });
    }

    if (activeFires.size === 0) {
      spreadTimer = 0;
      damageTimer = 0;
      return;
    }

    damageTimer += delta;

    if (damageTimer >= 2) {
      damageTimer = 0;
      changeEnvironment("forestHealth", -1.5);
      changeEnvironment("airQuality", -2);
      changeEnvironment("biodiversity", -0.5);
      changeEnvironment("emissions", 3, 0, Infinity);
      changeEnvironment("score", -1, -Infinity, Infinity);
    }

    spreadTimer += delta;

    if (spreadTimer >= SPREAD_INTERVAL) {
      spreadTimer = 0;

      for (const fire of [...activeFires.values()]) {
        spreadFrom(fire);
      }
    }
  }

  function extinguishAll() {
    for (const fire of [...activeFires.values()]) {
      extinguish(fire.source);
    }
  }

  function dispose() {
    extinguishAll();
    disposed = true;
  }

  return {
    ignite,
    extinguish,
    extinguishAll,
    isBurning,
    update,
    dispose,
    getActiveFireCount: () => activeFires.size,
  };
}
