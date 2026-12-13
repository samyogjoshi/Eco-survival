/**
 * STUB — core/world.js
 * Replace with real implementation from teammate.
 * CONTRACT: createWorld(scene) -> { update(dt), colliders, interactables, dispose() }
 * 
 * PERFORMANCE NOTE: Real implementation should use spatial partitioning (grid/BVH)
 * for collider queries instead of linear scan of 50+ objects per frame.
 */

import * as THREE from 'three';

export function createWorld(scene) {
  const colliders = [];
  const interactables = [];
  const meshes = []; // Track all meshes for disposal

  // Shared materials (reuse!)
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x3d2b1f, roughness: 0.9 });
  const leavesMaterial = new THREE.MeshStandardMaterial({ color: 0x1a5c1a, roughness: 0.8 });
  const rockMaterial = new THREE.MeshStandardMaterial({ color: 0x4a4a5a, roughness: 0.9 });
  const waterMaterial = new THREE.MeshStandardMaterial({ color: 0x0066cc, transparent: true, opacity: 0.6, side: THREE.DoubleSide });

  // Shared geometries (reuse!)
  const trunkGeo = new THREE.CylinderGeometry(0.3, 0.5, 3, 8);
  const leavesGeo = new THREE.ConeGeometry(2, 4, 8);
  const rockGeo = new THREE.DodecahedronGeometry(1.5);
  const waterGeo = new THREE.CircleGeometry(3, 32);

  // Simple procedural trees/rocks as colliders
  for (let i = 0; i < 50; i++) {
    const x = (Math.random() - 0.5) * 80;
    const z = (Math.random() - 0.5) * 80;
    const type = Math.random() > 0.5 ? 'tree' : 'rock';

    if (type === 'tree') {
      const trunk = new THREE.Mesh(trunkGeo, trunkMaterial);
      trunk.position.set(x, 1.5, z);
      scene.add(trunk);
      meshes.push(trunk);

      const leaves = new THREE.Mesh(leavesGeo, leavesMaterial);
      leaves.position.set(x, 4, z);
      scene.add(leaves);
      meshes.push(leaves);

      // Collider cylinder
      colliders.push({ type: 'cylinder', position: new THREE.Vector3(x, 0, z), radius: 1.2, height: 4 });
    } else {
      const rock = new THREE.Mesh(rockGeo, rockMaterial);
      rock.position.set(x, 0.75, z);
      rock.rotation.set(Math.random(), Math.random(), Math.random());
      scene.add(rock);
      meshes.push(rock);

      colliders.push({ type: 'sphere', position: new THREE.Vector3(x, 0.75, z), radius: 1.5 });
    }
  }

  // Water sources (interactables)
  for (let i = 0; i < 5; i++) {
    const x = (Math.random() - 0.5) * 60;
    const z = (Math.random() - 0.5) * 60;
    const water = new THREE.Mesh(waterGeo, waterMaterial);
    water.rotation.x = -Math.PI / 2;
    water.position.set(x, 0.05, z);
    scene.add(water);
    meshes.push(water);

    interactables.push({
      type: 'water',
      position: new THREE.Vector3(x, 0, z),
      radius: 3,
      mesh: water,
    });
  }

  return {
    update(dt) {
      // Animate water sources
      interactables.forEach((i, idx) => {
        if (i.mesh) {
          i.mesh.rotation.z += dt * 0.5;
          i.mesh.position.y = 0.05 + Math.sin(Date.now() * 0.002 + idx) * 0.02;
        }
      });
    },
    colliders,
    interactables,
    dispose() {
      // Clean up all meshes
      meshes.forEach(mesh => {
        scene.remove(mesh);
      });
      // Dispose shared geometries/materials
      trunkGeo.dispose();
      leavesGeo.dispose();
      rockGeo.dispose();
      waterGeo.dispose();
      trunkMaterial.dispose();
      leavesMaterial.dispose();
      rockMaterial.dispose();
      waterMaterial.dispose();
      colliders.length = 0;
      interactables.length = 0;
      meshes.length = 0;
    },
  };
}