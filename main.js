import * as THREE from 'three';
import { createScene } from './src/core/scene.js';
import { createWorld } from './src/core/world.js';
import { createPlayer } from './src/core/player.js';
// Member 4's joystick module:
// import { createMobileControls } from './ui/mobileControls.js';

const { scene, camera, renderer } = createScene(document.getElementById('app'));
const world = createWorld(scene);
const player = createPlayer(scene, camera, renderer);

// Pass player into Member 4's controls module
// createMobileControls(player);

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  // Clamp deltaTime to max 0.05s to prevent tunneling on mobile tab-switches
  const deltaTime = Math.min(clock.getDelta(), 0.05);

  world.update(deltaTime);
  player.update(deltaTime, world.colliders);

  renderer.render(scene, camera);
}

animate();