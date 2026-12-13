/**
 * STUB — systems/interaction.js
 * Replace with real implementation from teammate.
 * CONTRACT: createInteraction({ camera, world, player }) -> { update(dt), tryInteract(), useBucket() }
 */

import * as THREE from 'three';

const INTERACT_DISTANCE = 4;

export function createInteraction({ camera, world, player }) {
  const raycaster = new THREE.Raycaster();
  raycaster.far = INTERACT_DISTANCE;

  let lastInteractTime = 0;
  const INTERACT_COOLDOWN = 300; // ms

  function update(dt) {
    // Could animate interactable highlights here
  }

  function tryInteract() {
    const now = Date.now();
    if (now - lastInteractTime < INTERACT_COOLDOWN) return;
    lastInteractTime = now;

    // Raycast from camera center
    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
    
    const interactableMeshes = world.interactables
      .filter(i => i.mesh)
      .map(i => i.mesh);
    
    const intersects = raycaster.intersectObjects(interactableMeshes, false);
    
    if (intersects.length > 0) {
      const hit = intersects[0];
      const interactable = world.interactables.find(i => i.mesh === hit.object);
      
      if (interactable && interactable.type === 'water') {
        player.hasBucket = true;
        console.log('[Interaction] Bucket filled!');
        // Visual feedback
        interactable.mesh.material.color.set(0x0088ff);
        setTimeout(() => interactable.mesh.material.color.set(0x0066cc), 200);
      }
    }
  }

  function useBucket() {
    if (!player.hasBucket) return;
    
    // Raycast for fires - would need access to fireSystem.activeFires
    // For stub, just consume bucket
    player.hasBucket = false;
    console.log('[Interaction] Bucket used!');
  }

  function dispose() {
    // No persistent resources
  }

  return {
    update,
    tryInteract,
    useBucket,
    dispose,
  };
}