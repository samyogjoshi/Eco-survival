/**
 * STUB — core/player.js
 * Replace with real implementation from teammate.
 * CONTRACT: createPlayer(camera, world) -> { update(dt, input), position, health, isDead, reset(), hasBucket, maxHealth }
 */

import * as THREE from 'three';

export function createPlayer(camera, world) {
  const position = new THREE.Vector3(0, 1.6, 0);
  const velocity = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  
  let health = 100;
  const maxHealth = 100;
  let isDead = false;
  let hasBucket = false;
  let pitch = 0;
  const pitchMin = -Math.PI / 2.5;
  const pitchMax = Math.PI / 2.5;

  const speed = 6; // m/s
  const gravity = 9.8;
  const jumpForce = 8;

  // Capsule collider approximation
  const playerRadius = 0.4;
  const playerHeight = 1.8;

  function update(dt, input) {
    if (isDead) return;

    // Handle mouse look
    euler.y -= input.lookDX;
    euler.x -= input.lookDY;
    euler.x = Math.max(pitchMin, Math.min(pitchMax, euler.x));
    camera.quaternion.setFromEuler(euler);

    // Movement direction relative to camera
    direction.set(input.moveX, 0, input.moveY).normalize();
    if (direction.lengthSq() > 0) {
      direction.applyEuler(new THREE.Euler(0, euler.y, 0));
    }

    // Velocity
    velocity.x = direction.x * speed;
    velocity.z = direction.z * speed;
    velocity.y -= gravity * dt;

    // Simple collision with world colliders
    // PERFORMANCE NOTE: Real version should use spatial index (grid/BVH) from world
    const nextPos = position.clone().addScaledVector(velocity, dt);
    let collided = false;

    for (const collider of world.colliders) {
      if (collider.type === 'cylinder') {
        const dx = nextPos.x - collider.position.x;
        const dz = nextPos.z - collider.position.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < collider.radius + playerRadius && nextPos.y < collider.height) {
          collided = true;
          break;
        }
      } else if (collider.type === 'sphere') {
        const dist = nextPos.distanceTo(collider.position);
        if (dist < collider.radius + playerRadius) {
          collided = true;
          break;
        }
      }
    }

    if (!collided) {
      position.copy(nextPos);
    } else {
      velocity.x = 0;
      velocity.z = 0;
    }

    // Ground check (simple)
    if (position.y <= 1.6) {
      position.y = 1.6;
      velocity.y = 0;
    }

    camera.position.copy(position);
  }

  function takeDamage(amount) {
    health = Math.max(0, health - amount);
    if (health <= 0) {
      isDead = true;
    }
  }

  function heal(amount) {
    health = Math.min(maxHealth, health + amount);
  }

  function reset() {
    position.set(0, 1.6, 0);
    velocity.set(0, 0, 0);
    euler.set(0, 0, 0);
    camera.quaternion.setFromEuler(euler);
    camera.position.copy(position);
    health = maxHealth;
    isDead = false;
    hasBucket = false;
  }

  function dispose() {
    // Player doesn't own THREE resources directly (camera owned by scene)
    // But good to have for symmetry
  }

  return {
    update,
    get position() { return position; },
    get health() { return health; },
    get maxHealth() { return maxHealth; },
    get isDead() { return isDead; },
    get hasBucket() { return hasBucket; },
    set hasBucket(v) { hasBucket = v; },
    takeDamage,
    heal,
    reset,
    dispose,
  };
}