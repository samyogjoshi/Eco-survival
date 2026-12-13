/**
 * STUB — systems/fire.js
 * Replace with real implementation from teammate.
 * CONTRACT: createFireSystem(scene, world) -> { update(dt), activeFires, extinguish(fire), reset(), firesExtinguished }
 * 
 * PERFORMANCE NOTE: Real version should use InstancedMesh or single BufferGeometry
 * with dynamic attributes instead of creating new Points per fire.
 */

import * as THREE from 'three';

export function createFireSystem(scene, world) {
  const activeFires = [];
  let firesExtinguished = 0;
  let nextFireTime = 5; // seconds
  const firePositions = [];

  // Shared resources (REUSE!)
  const fireGeometry = new THREE.BufferGeometry();
  const fireMaterial = new THREE.PointsMaterial({
    color: 0xff4400,
    size: 0.5,
    transparent: true,
    opacity: 0.8,
    sizeAttenuation: true,
    vertexColors: true,
  });

  const PARTICLES_PER_FIRE = 50;
  const firePositionsArray = new Float32Array(PARTICLES_PER_FIRE * 3);
  const fireSizesArray = new Float32Array(PARTICLES_PER_FIRE);
  const fireAlphasArray = new Float32Array(PARTICLES_PER_FIRE);
  const fireColorsArray = new Float32Array(PARTICLES_PER_FIRE * 3);

  // Pre-generate potential fire positions around the world
  for (let i = 0; i < 30; i++) {
    firePositions.push(new THREE.Vector3(
      (Math.random() - 0.5) * 80,
      0,
      (Math.random() - 0.5) * 80
    ));
  }

  function createFireMesh(position) {
    // Initialize particle data for this fire
    for (let i = 0; i < PARTICLES_PER_FIRE; i++) {
      firePositionsArray[i * 3] = position.x + (Math.random() - 0.5) * 2;
      firePositionsArray[i * 3 + 1] = position.y + Math.random() * 3;
      firePositionsArray[i * 3 + 2] = position.z + (Math.random() - 0.5) * 2;
      fireSizesArray[i] = Math.random() * 0.5 + 0.3;
      fireAlphasArray[i] = Math.random() * 0.5 + 0.5;
      // Fire color gradient (red to yellow)
      const t = Math.random();
      fireColorsArray[i * 3] = 1.0;
      fireColorsArray[i * 3 + 1] = t * 0.5;
      fireColorsArray[i * 3 + 2] = 0.0;
    }

    const geometry = fireGeometry.clone(); // Each fire gets its own geometry clone for independent animation
    geometry.setAttribute('position', new THREE.BufferAttribute(firePositionsArray.slice(), 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(fireSizesArray.slice(), 1));
    geometry.setAttribute('alpha', new THREE.BufferAttribute(fireAlphasArray.slice(), 1));
    geometry.setAttribute('color', new THREE.BufferAttribute(fireColorsArray.slice(), 3));

    const mesh = new THREE.Points(geometry, fireMaterial);
    mesh.position.copy(position);
    return mesh;
  }

  function spawnFire() {
    if (firePositions.length === 0) return;
    
    const idx = Math.floor(Math.random() * firePositions.length);
    const pos = firePositions.splice(idx, 1)[0];
    
    const mesh = createFireMesh(pos);
    
    const fire = {
      position: pos,
      mesh,
      intensity: 1,
      age: 0,
      maxAge: 60, // seconds
    };
    
    scene.add(mesh);
    activeFires.push(fire);
  }

  function extinguish(fire) {
    const idx = activeFires.indexOf(fire);
    if (idx !== -1) {
      scene.remove(fire.mesh);
      fire.mesh.geometry.dispose();
      // Don't dispose material - it's shared!
      activeFires.splice(idx, 1);
      firesExtinguished++;
      // Return position to pool
      firePositions.push(fire.position);
    }
  }

  function update(dt) {
    // Spawn new fires periodically
    nextFireTime -= dt;
    if (nextFireTime <= 0 && activeFires.length < 10) {
      spawnFire();
      nextFireTime = 10 + Math.random() * 20;
    }

    // Update existing fires
    for (let i = activeFires.length - 1; i >= 0; i--) {
      const fire = activeFires[i];
      fire.age += dt;
      
      // Animate particles
      const positions = fire.mesh.geometry.attributes.position.array;
      const alphas = fire.mesh.geometry.attributes.alpha.array;
      
      for (let j = 0; j < positions.length / 3; j++) {
        // Rising particles
        positions[j * 3 + 1] += dt * 2;
        // Fade out
        alphas[j] = Math.max(0, alphas[j] - dt * 0.5);
        
        // Reset particles that go too high
        if (positions[j * 3 + 1] > fire.position.y + 4) {
          positions[j * 3] = fire.position.x + (Math.random() - 0.5) * 2;
          positions[j * 3 + 1] = fire.position.y + Math.random() * 1;
          positions[j * 3 + 2] = fire.position.z + (Math.random() - 0.5) * 2;
          alphas[j] = Math.random() * 0.5 + 0.5;
        }
      }
      fire.mesh.geometry.attributes.position.needsUpdate = true;
      fire.mesh.geometry.attributes.alpha.needsUpdate = true;
      
      // Remove old fires
      if (fire.age > fire.maxAge) {
        extinguish(fire);
      }
    }
  }

  function reset() {
    activeFires.forEach(fire => {
      scene.remove(fire.mesh);
      fire.mesh.geometry.dispose();
    });
    activeFires.length = 0;
    firesExtinguished = 0;
    nextFireTime = 5;
    // Restore fire positions
    firePositions.length = 0;
    for (let i = 0; i < 30; i++) {
      firePositions.push(new THREE.Vector3(
        (Math.random() - 0.5) * 80,
        0,
        (Math.random() - 0.5) * 80
      ));
    }
  }

  function dispose() {
    reset();
    fireGeometry.dispose();
    fireMaterial.dispose();
  }

  return {
    update,
    get activeFires() { return activeFires; },
    extinguish,
    reset,
    get firesExtinguished() { return firesExtinguished; },
    dispose,
  };
}