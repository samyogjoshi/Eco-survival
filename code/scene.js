import * as THREE from 'three';

/**
 * Creates the Three.js scene, first-person camera, renderer, and lighting
 * tuned for crisp low-poly faceted shading in ECO SURVIVOR.
 *
 * @param {HTMLElement} [container=document.getElementById('app') || document.body]
 */
export function createScene(container = document.getElementById('app') || document.body) {
  const targetContainer = container || document.body;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x7cc6fe);
  scene.fog = new THREE.FogExp2(0x9ad3f5, 0.011);

  const width = targetContainer.clientWidth || window.innerWidth || 1;
  const height = Math.max(1, targetContainer.clientHeight || window.innerHeight || 1);

  const camera = new THREE.PerspectiveCamera(70, width / height, 0.1, 150);
  camera.rotation.order = 'YXZ';

  const isTouch = Boolean(
    window.matchMedia?.('(pointer: coarse)').matches &&
    !window.matchMedia?.('(pointer: fine)').matches
  );

  const renderer = new THREE.WebGLRenderer({
    antialias: !isTouch,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.5 : 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  targetContainer.appendChild(renderer.domElement);

  // Strong cool/warm contrast makes low-poly triangle facets stand out clearly
  const hemiLight = new THREE.HemisphereLight(0xbce4ff, 0x2d5420, 0.85);
  hemiLight.position.set(0, 30, 0);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffe9be, 2.05);
  sunLight.position.set(22, 30, 15);
  sunLight.castShadow = true;

  const shadowRes = isTouch ? 1024 : 2048;
  sunLight.shadow.mapSize.set(shadowRes, shadowRes);
  sunLight.shadow.camera.near = 4;
  sunLight.shadow.camera.far = 90;

  const bounds = 30;
  sunLight.shadow.camera.left = -bounds;
  sunLight.shadow.camera.right = bounds;
  sunLight.shadow.camera.top = bounds;
  sunLight.shadow.camera.bottom = -bounds;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.radius = 2.5;

  scene.add(sunLight);
  scene.add(sunLight.target);
  sunLight.target.position.set(0, 0, 0);

  const fireLight = new THREE.PointLight(0xff8c24, 1.6, 15, 1.8);
  fireLight.position.set(7, 1.35, 6);
  scene.add(fireLight);
  scene.userData.fireLight = fireLight;

  function resize() {
    const w = targetContainer.clientWidth || window.innerWidth;
    const h = targetContainer.clientHeight || window.innerHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  window.addEventListener('resize', resize);

  function dispose() {
    window.removeEventListener('resize', resize);
    renderer.dispose();
    if (renderer.domElement && renderer.domElement.parentNode === targetContainer) {
      targetContainer.removeChild(renderer.domElement);
    }
  }

  return {
    scene,
    camera,
    renderer,
    resize,
    dispose,
  };
}