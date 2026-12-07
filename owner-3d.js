(() => {
  const sceneElement = document.getElementById('twinScene');
  const notify = message => {
    const toast = document.getElementById('toast'); toast.textContent = message; toast.classList.add('show');
    clearTimeout(window.__delzendehToastTimer); window.__delzendehToastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
  };
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let renderer, animationFrame, stopped = reducedMotion.matches, group;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, .1, 100);
  camera.position.set(0, 0, 8.6);
  const canvas = document.createElement('canvas'); canvas.className = 'three-canvas'; canvas.setAttribute('aria-hidden', 'true');
  const vignette = sceneElement.querySelector('.scene-vignette');
  sceneElement.insertBefore(canvas, vignette);
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch (error) {
    canvas.remove();
    console.info('WebGL unavailable; using the accessible 2D canvas fallback.');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x000000, 0);
  scene.add(new THREE.AmbientLight(0x9caecc, 1.3));
  const keyLight = new THREE.PointLight(0x43f0c2, 25, 16); keyLight.position.set(-3, 4, 5); scene.add(keyLight);
  const fillLight = new THREE.PointLight(0x8c73ff, 18, 14); fillLight.position.set(4, -2, 4); scene.add(fillLight);
  group = new THREE.Group(); scene.add(group);
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(.55, 32, 24), new THREE.MeshStandardMaterial({ color: 0x174c48, emissive: 0x0b382e, emissiveIntensity: 1.1, roughness: .34, metalness: .35 }));
  group.add(sphere);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(.79, .008, 5, 100), new THREE.MeshBasicMaterial({ color: 0x3e9d92, transparent: true, opacity: .43 })); halo.rotation.set(.85, .3, -.35); group.add(halo);
  const nodeData = [
    { name: 'تجارت', detail: 'گره مفهومی؛ داده زنده وصل نیست.', position: [-2.4, .9, .15], color: 0x00e5a0 },
    { name: 'پژوهش', detail: 'گره مفهومی؛ داده زنده وصل نیست.', position: [2.4, 1.05, -.15], color: 0x9a81ff },
    { name: 'عملیات', detail: 'گره مفهومی؛ داده زنده وصل نیست.', position: [-2.1, -1.05, .2], color: 0x77a9ff },
    { name: 'آموزش', detail: 'گره مفهومی؛ داده زنده وصل نیست.', position: [2.15, -.95, .15], color: 0xf0b857 },
    { name: 'داده', detail: 'گره مفهومی؛ داده زنده وصل نیست.', position: [0, 2.15, -.2], color: 0x54d6cf },
    { name: 'حاکمیت', detail: 'گره مفهومی؛ داده زنده وصل نیست.', position: [0, -2.05, .25], color: 0xff8c78 }
  ];
  const clickable = [];
  const lineMaterial = new THREE.LineBasicMaterial({ color: 0x527e91, transparent: true, opacity: .42 });
  for (const item of nodeData) {
    const pos = new THREE.Vector3(...item.position);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), pos]), lineMaterial);
    group.add(line);
    const material = new THREE.MeshStandardMaterial({ color: item.color, emissive: item.color, emissiveIntensity: .34, roughness: .28, metalness: .2 });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(.16, 20, 16), material);
    mesh.position.copy(pos); mesh.userData = item; group.add(mesh); clickable.push(mesh);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(.23, 16, 12), new THREE.MeshBasicMaterial({ color: item.color, transparent: true, opacity: .12, depthWrite: false }));
    glow.position.copy(pos); group.add(glow);
  }
  const particlePositions = new Float32Array(nodeData.length * 3);
  const particleColors = new Float32Array(nodeData.length * 3);
  const colors = nodeData.map(item => new THREE.Color(item.color));
  const particlesGeometry = new THREE.BufferGeometry();
  particlesGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  particlesGeometry.setAttribute('color', new THREE.BufferAttribute(particleColors, 3));
  const particles = new THREE.Points(particlesGeometry, new THREE.PointsMaterial({ size: .075, vertexColors: true, transparent: true, opacity: .9, sizeAttenuation: true })); group.add(particles);
  const raycaster = new THREE.Raycaster(); const pointer = new THREE.Vector2();
  let dragging = false, moved = false, lastX = 0, lastY = 0;
  function resize() {
    const rect = sceneElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    renderer.setSize(rect.width, rect.height, false);
    camera.aspect = rect.width / rect.height; camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  function animate(now = 0) {
    if (!renderer) return;
    if (!stopped && !document.hidden) {
      const time = now * .00025;
      nodeData.forEach((item, index) => {
        const from = new THREE.Vector3(0, 0, 0), to = new THREE.Vector3(...item.position);
        const phase = (time + index / nodeData.length) % 1;
        const point = from.lerp(to, phase);
        particlePositions.set([point.x, point.y, point.z], index * 3);
        particleColors.set([colors[index].r, colors[index].g, colors[index].b], index * 3);
      });
      particlesGeometry.attributes.position.needsUpdate = true; particlesGeometry.attributes.color.needsUpdate = true;
      group.rotation.y += .0015; group.rotation.x = Math.sin(time) * .035;
      renderer.render(scene, camera);
      animationFrame = requestAnimationFrame(animate);
    }
  }
  function pointerDown(event) { dragging = true; moved = false; lastX = event.clientX; lastY = event.clientY; canvas.setPointerCapture(event.pointerId); }
  function pointerMove(event) {
    if (!dragging) return;
    const dx = event.clientX - lastX, dy = event.clientY - lastY;
    if (Math.abs(dx) + Math.abs(dy) > 2) moved = true;
    group.rotation.y += dx * .006; group.rotation.x = Math.max(-.55, Math.min(.55, group.rotation.x + dy * .004));
    lastX = event.clientX; lastY = event.clientY;
    if (stopped) renderer.render(scene, camera);
  }
  function pointerUp(event) {
    if (!dragging) return; dragging = false;
    if (!moved) {
      const rect = canvas.getBoundingClientRect(); pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1; pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera); const hit = raycaster.intersectObjects(clickable)[0];
      if (hit) notify(`${hit.object.userData.name}: ${hit.object.userData.detail}`);
    }
  }
  function wheel(event) { event.preventDefault(); camera.position.z = Math.max(5.3, Math.min(11, camera.position.z + Math.sign(event.deltaY) * .28)); renderer.render(scene, camera); }
  canvas.addEventListener('pointerdown', pointerDown); canvas.addEventListener('pointermove', pointerMove); canvas.addEventListener('pointerup', pointerUp); canvas.addEventListener('pointercancel', () => { dragging = false; }); canvas.addEventListener('wheel', wheel, { passive: false });
  window.addEventListener('resize', resize); new ResizeObserver(resize).observe(sceneElement);
  document.addEventListener('visibilitychange', () => { cancelAnimationFrame(animationFrame); if (!document.hidden && !stopped) animationFrame = requestAnimationFrame(animate); });
  window.addEventListener('delzendeh-motion', event => { stopped = event.detail.stopped; cancelAnimationFrame(animationFrame); if (stopped) renderer.render(scene, camera); else animationFrame = requestAnimationFrame(animate); });
  window.addEventListener('delzendeh-flat-view', event => { canvas.style.opacity = event.detail.flat ? '0' : '1'; canvas.style.pointerEvents = event.detail.flat ? 'none' : 'auto'; });
  reducedMotion.addEventListener?.('change', event => { if (event.matches) { stopped = true; cancelAnimationFrame(animationFrame); renderer.render(scene, camera); } });
  sceneElement.classList.add('webgl-ready'); resize();
  if (!stopped) animationFrame = requestAnimationFrame(animate);
})();
