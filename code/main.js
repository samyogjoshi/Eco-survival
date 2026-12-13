import * as THREE from 'three';
import { createScene } from './scene.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';
import { createMobileControls } from './mobileControls.js';

const container = document.getElementById('app') || document.body;
const { scene, camera, renderer, dispose: disposeScene } = createScene(container);
const world = createWorld(scene);
const player = createPlayer(scene, camera, renderer);
const mobileControls = createMobileControls(player, container);

const timer = new THREE.Timer();
timer.connect(document);

renderer.setAnimationLoop((timestamp) => {
  timer.update(timestamp);

  // Clamp deltaTime to max 0.05s to prevent tunneling on tab switches
  const deltaTime = Math.min(timer.getDelta(), 0.05);

  world.update(deltaTime);
  player.update(deltaTime, world.colliders);

  renderer.render(scene, camera);
});

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    renderer.setAnimationLoop(null);
    timer.dispose();
    mobileControls.dispose();
    player.dispose();
    disposeScene();
  });
}