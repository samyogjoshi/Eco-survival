/**
 * STUB — systems/environment.js
 * Replace with real implementation from teammate.
 * CONTRACT: createEnvironment(scene) -> { update(dt), temperature, reset() }
 * 
 * PERFORMANCE NOTE: Real version should batch uniform updates and avoid
 * per-frame material property changes where possible.
 */

import * as THREE from 'three';

export function createEnvironment(scene) {
  let temperature = 20; // Celsius
  let targetTemperature = 20;
  let timeOfDay = 0; // 0-1
  const dayDuration = 120; // seconds

  // Skybox
  const skyGeo = new THREE.SphereGeometry(500, 32, 16);
  const skyMat = new THREE.MeshBasicMaterial({
    color: 0x87ceeb,
    side: THREE.BackSide,
    fog: false,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  scene.add(sky);

  // Sun
  const sunGeo = new THREE.SphereGeometry(5, 16, 16);
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xffff00, fog: false });
  const sun = new THREE.Mesh(sunGeo, sunMat);
  scene.add(sun);

  // Cache for color calculation to avoid garbage
  const skyColor = new THREE.Color();
  const sunColor = new THREE.Color();

  function update(dt) {
    // Time of day cycle
    timeOfDay = (timeOfDay + dt / dayDuration) % 1;
    
    // Sun position
    const sunAngle = timeOfDay * Math.PI * 2 - Math.PI / 2;
    sun.position.set(
      Math.cos(sunAngle) * 200,
      Math.sin(sunAngle) * 200,
      -100
    );

    // Temperature varies with time of day and global warming
    const baseTemp = 20;
    const dailyVariation = 8 * Math.sin(sunAngle);
    const globalWarming = Math.min(30, Date.now() / 1000000); // Increases over time
    targetTemperature = baseTemp + dailyVariation + globalWarming;
    
    // Smooth temperature change
    temperature += (targetTemperature - temperature) * dt * 0.1;
    
    // Sky color based on temperature/time (batched update)
    const tempFactor = Math.min(1, Math.max(0, (temperature - 10) / 40));
    const timeFactor = Math.max(0, Math.sin(sunAngle));
    skyColor.setHSL(0.55 - tempFactor * 0.3, 0.5, 0.4 + timeFactor * 0.3);
    skyMat.color.copy(skyColor);
  }

  function reset() {
    temperature = 20;
    targetTemperature = 20;
    timeOfDay = 0;
    skyMat.color.set(0x87ceeb);
  }

  function dispose() {
    scene.remove(sky);
    scene.remove(sun);
    skyGeo.dispose();
    skyMat.dispose();
    sunGeo.dispose();
    sunMat.dispose();
  }

  return {
    update,
    get temperature() { return temperature; },
    reset,
    dispose,
  };
}