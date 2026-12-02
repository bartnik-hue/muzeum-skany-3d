import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { PLYLoader } from 'three/addons/loaders/PLYLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const canvas = document.getElementById('viewerCanvas');
const loadingOverlay = document.getElementById('loadingOverlay');
const loadingTitle = document.getElementById('loadingTitle');
const loadingBar = document.getElementById('loadingBar');
const loadingText = document.getElementById('loadingText');

const objectSelect = document.getElementById('objectSelect');
const toggleSidebarBtn = document.getElementById('toggleSidebarBtn');
const sidebar = document.getElementById('sidebar');

const modeMeshBtn = document.getElementById('modeMeshBtn');
const modeCloudBtn = document.getElementById('modeCloudBtn');

const autoRotateBtn = document.getElementById('autoRotateBtn');
const wireframeBtn = document.getElementById('wireframeBtn');
const gridBtn = document.getElementById('gridBtn');
const rulerBtn = document.getElementById('rulerBtn');

const lightAngleControl = document.getElementById('lightAngleControl');
const pointSizeControl = document.getElementById('pointSizeControl');
const lightAngleInput = document.getElementById('lightAngleInput');
const pointSizeInput = document.getElementById('pointSizeInput');
const exposureInput = document.getElementById('exposureInput');

const rulerHud = document.getElementById('rulerHud');
const rulerStatus = document.getElementById('rulerStatus');
const rulerResult = document.getElementById('rulerResult');
const clearRulerBtn = document.getElementById('clearRulerBtn');

const lightbox = document.getElementById('lightbox');
const lightboxImg = document.getElementById('lightboxImg');
const lightboxTitle = document.getElementById('lightboxTitle');
const lightboxCaption = document.getElementById('lightboxCaption');
const lightboxCloseBtn = document.getElementById('lightboxCloseBtn');

// --- Three.js Scene Setup (Light-Beige Museum Gallery Stage) ---
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance'
});
renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = parseFloat(exposureInput.value);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
const envRoom = new RoomEnvironment();
// Add subtle studio negative-fill panels so curved antique silver gets crisp dark/bright reflection bands
const negFillMat = new THREE.MeshBasicMaterial({ color: 0x161412, side: THREE.DoubleSide });
const negFillLeft = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 5.5), negFillMat);
negFillLeft.position.set(-4.2, 1.8, 1.2);
negFillLeft.lookAt(0, 1.5, 0);
envRoom.add(negFillLeft);
const negFillRight = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 5.0), negFillMat);
negFillRight.position.set(4.5, 1.2, -1.8);
negFillRight.lookAt(0, 1.5, 0);
envRoom.add(negFillRight);
const envTexture = pmrem.fromScene(envRoom, 0.012).texture;
envRoom.dispose();
negFillMat.dispose();
scene.environment = envTexture;
scene.environmentIntensity = 1.0;

const camera = new THREE.PerspectiveCamera(40, 1, 0.005, 25);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 0.05;
controls.maxDistance = 4.0;
controls.autoRotateSpeed = 1.4;

// Museum Gallery Lighting (calibrated for warm limestone/beige stage)
const hemiLight = new THREE.HemisphereLight(0xfcf9f2, 0xd8cec0, 0.85);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.75);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.bias = -0.0004;
keyLight.shadow.camera.near = 0.1;
keyLight.shadow.camera.far = 3.0;
const shadowBounds = 0.35;
keyLight.shadow.camera.left = -shadowBounds;
keyLight.shadow.camera.right = shadowBounds;
keyLight.shadow.camera.top = shadowBounds;
keyLight.shadow.camera.bottom = -shadowBounds;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0xe4ecf4, 0.45);
rimLight.position.set(-0.6, 0.45, -0.7);
scene.add(rimLight);

function updateKeyLightPosition(deg) {
  const rad = THREE.MathUtils.degToRad(deg);
  const radius = 0.9;
  keyLight.position.set(Math.sin(rad) * radius, 0.85, Math.cos(rad) * radius);
}
updateKeyLightPosition(parseFloat(lightAngleInput.value));

// Scale Reference Grid (0.50 m x 0.50 m, 50 divisions => 10 mm per square)
const gridHelper = new THREE.GridHelper(0.5, 50, 0x8b6b4a, 0xcfc4b2);
gridHelper.material.transparent = true;
gridHelper.material.opacity = 0.55;
gridHelper.position.y = -0.0003;
scene.add(gridHelper);

// Soft warm shadow catcher plane
const shadowPlane = new THREE.Mesh(
  new THREE.CircleGeometry(0.45, 64),
  new THREE.ShadowMaterial({ opacity: 0.22, color: 0x261f17 })
);
shadowPlane.rotation.x = -Math.PI / 2;
shadowPlane.position.y = -0.0005;
shadowPlane.receiveShadow = true;
scene.add(shadowPlane);

// Dedicated stage container for active 3D object (mesh + point cloud)
const modelStageGroup = new THREE.Group();
scene.add(modelStageGroup);

// State
let catalogData = null;
let currentObject = null;
let displayMode = 'mesh'; // 'mesh' | 'pointcloud'
let cachedMeshGroup = null;
let cachedPointCloudGroup = null;
let pendingMeshPromise = null;
let pendingPointCloudPromise = null;
let loadGeneration = 0;
let sharedAlignmentOffset = null; // keeps GLB and point cloud locked to the exact same origin
let modelCenter = new THREE.Vector3(0, 0.12, 0);
let modelRadius = 0.16;
let isWireframe = false;

// Ruler state
let isRulerActive = false;
let rulerPoints = [];
const rulerGroup = new THREE.Group();
scene.add(rulerGroup);
const raycaster = new THREE.Raycaster();
raycaster.params.Points.threshold = 0.0025;
let pointerDownPos = { x: 0, y: 0 };

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/');
const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);
const plyLoader = new PLYLoader();

function resizeRenderer() {
  const rect = canvas.parentElement.getBoundingClientRect();
  const width = Math.max(1, Math.floor(rect.width));
  const height = Math.max(1, Math.floor(rect.height));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resizeRenderer);
resizeRenderer();

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();

// --- Camera Presets ---
function setCameraView(viewName) {
  const dist = Math.max(0.35, modelRadius * 2.75);
  const target = modelCenter.clone();
  controls.target.copy(target);

  switch (viewName) {
    case 'front':
      camera.position.set(target.x, target.y + modelRadius * 0.12, target.z + dist);
      break;
    case 'back':
      camera.position.set(target.x, target.y + modelRadius * 0.12, target.z - dist);
      break;
    case 'side':
      camera.position.set(target.x + dist, target.y + modelRadius * 0.12, target.z);
      break;
    case 'top':
      camera.position.set(target.x, target.y + dist * 1.15, target.z + 0.001);
      break;
    case 'reset':
    default:
      camera.position.set(target.x + dist * 0.48, target.y + dist * 0.25, target.z + dist * 0.88);
      break;
  }
  controls.update();
}

document.querySelectorAll('[data-view]').forEach((btn) => {
  btn.addEventListener('click', () => setCameraView(btn.dataset.view));
});

// --- UI Controls ---
toggleSidebarBtn.addEventListener('click', () => {
  const isCollapsed = sidebar.classList.toggle('collapsed');
  toggleSidebarBtn.setAttribute('aria-expanded', String(!isCollapsed));
  setTimeout(resizeRenderer, 20);
});

autoRotateBtn.addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  autoRotateBtn.classList.toggle('active', controls.autoRotate);
  autoRotateBtn.setAttribute('aria-pressed', String(controls.autoRotate));
});

wireframeBtn.addEventListener('click', () => {
  if (displayMode !== 'mesh') return;
  isWireframe = !isWireframe;
  wireframeBtn.classList.toggle('active', isWireframe);
  wireframeBtn.setAttribute('aria-pressed', String(isWireframe));
  if (cachedMeshGroup) {
    cachedMeshGroup.traverse((child) => {
      if (child.isMesh && child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          m.wireframe = isWireframe;
        });
      }
    });
  }
});

gridBtn.addEventListener('click', () => {
  const visible = !gridHelper.visible;
  gridHelper.visible = visible;
  gridBtn.classList.toggle('active', visible);
  gridBtn.setAttribute('aria-pressed', String(visible));
});

lightAngleInput.addEventListener('input', (e) => {
  updateKeyLightPosition(parseFloat(e.target.value));
});

pointSizeInput.addEventListener('input', (e) => {
  const sizeMeters = parseFloat(e.target.value) * 0.001;
  if (cachedPointCloudGroup) {
    cachedPointCloudGroup.traverse((child) => {
      if (child.isPoints && child.material) {
        child.material.size = sizeMeters;
      }
    });
  }
});

exposureInput.addEventListener('input', (e) => {
  renderer.toneMappingExposure = parseFloat(e.target.value);
});

// --- Sidebar Tabs ---
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => {
      const active = b === btn;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    const tab = btn.dataset.tab;
    document.getElementById('tabSpecs').classList.toggle('active', tab === 'specs');
    document.getElementById('tabQa').classList.toggle('active', tab === 'qa');
  });
});

// --- Lightbox ---
function openLightbox(title, url, caption) {
  lightboxTitle.textContent = title;
  lightboxImg.src = url;
  lightboxImg.alt = title;
  lightboxCaption.textContent = caption || '';
  lightbox.classList.remove('hidden');
  lightboxCloseBtn.focus();
}

function closeLightbox() {
  lightbox.classList.add('hidden');
  lightboxImg.src = '';
}

lightboxCloseBtn.addEventListener('click', closeLightbox);
lightbox.querySelector('.lightbox-backdrop').addEventListener('click', closeLightbox);
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !lightbox.classList.contains('hidden')) {
    closeLightbox();
  }
});

// --- Ruler Logic ---
function clearRuler() {
  rulerPoints = [];
  while (rulerGroup.children.length > 0) {
    const child = rulerGroup.children.pop();
    if (child.geometry) child.geometry.dispose();
    if (child.material) child.material.dispose();
  }
  rulerStatus.textContent = 'Kliknij pierwszy punkt na powierzchni obiektu.';
  rulerResult.classList.add('hidden');
  rulerResult.textContent = '';
}

clearRulerBtn.addEventListener('click', clearRuler);

rulerBtn.addEventListener('click', () => {
  isRulerActive = !isRulerActive;
  rulerBtn.classList.toggle('active', isRulerActive);
  rulerBtn.setAttribute('aria-pressed', String(isRulerActive));
  canvas.parentElement.classList.toggle('ruler-mode', isRulerActive);
  rulerHud.classList.toggle('hidden', !isRulerActive);
  if (!isRulerActive) {
    clearRuler();
  }
});

canvas.addEventListener('pointerdown', (e) => {
  pointerDownPos = { x: e.clientX, y: e.clientY };
});

canvas.addEventListener('pointerup', (e) => {
  const activeTarget = displayMode === 'mesh' ? cachedMeshGroup : cachedPointCloudGroup;
  if (!isRulerActive || !activeTarget || e.button !== 0) return;
  const dx = e.clientX - pointerDownPos.x;
  const dy = e.clientY - pointerDownPos.y;
  if (Math.hypot(dx, dy) > 4) return;

  const rect = canvas.getBoundingClientRect();
  const ndc = new THREE.Vector2(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -((e.clientY - rect.top) / rect.height) * 2 + 1
  );
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObject(activeTarget, true);
  if (!hits.length) return;

  if (rulerPoints.length >= 2) {
    clearRuler();
  }

  const pt = hits[0].point.clone();
  rulerPoints.push(pt);

  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(0.0028, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0x9e3b24 })
  );
  marker.position.copy(pt);
  rulerGroup.add(marker);

  if (rulerPoints.length === 1) {
    rulerStatus.textContent = 'Kliknij drugi punkt, aby zmierzyć odcinek.';
  } else if (rulerPoints.length === 2) {
    const [a, b] = rulerPoints;
    const lineGeo = new THREE.BufferGeometry().setFromPoints([a, b]);
    const lineMat = new THREE.LineBasicMaterial({ color: 0x9e3b24, depthTest: false });
    const line = new THREE.Line(lineGeo, lineMat);
    line.renderOrder = 999;
    rulerGroup.add(line);

    const distMm = a.distanceTo(b) * 1000;
    const dX = Math.abs(b.x - a.x) * 1000;
    const dY = Math.abs(b.y - a.y) * 1000;
    const dZ = Math.abs(b.z - a.z) * 1000;
    rulerStatus.textContent = 'Kliknij ponownie, aby rozpocząć nowy pomiar.';
    rulerResult.textContent = `${distMm.toFixed(2)} mm (ΔX ${dX.toFixed(1)}, ΔY ${dY.toFixed(1)}, ΔZ ${dZ.toFixed(1)})`;
    rulerResult.classList.remove('hidden');
  }
});

function resolveArchiveUrl(relPath) {
  const base = (catalogData?.archiveBaseUrl || '').replace(/\/+$/, '');
  if (!base) return relPath;
  return `${base}/${String(relPath || '').replace(/^\/+/, '')}`;
}

function shortenSizeLabel(raw, fallback) {
  if (!raw) return fallback;
  const firstPart = String(raw).split('/')[0].trim();
  const m = firstPart.match(/[\d.,]+\s*(?:MB|GB|GiB)/i);
  return m ? m[0] : fallback;
}

function showHighPolyNotice(label, url) {
  const notice = document.getElementById('highPolyNotice');
  if (!notice) return;
  notice.innerHTML = '';
  const strong = document.createElement('strong');
  strong.textContent = `${label} — plik archiwalny (> 100 MB): `;
  const span = document.createElement('span');
  span.textContent = 'paczki HighPoly nie są hostowane w darmowym repozytorium GitHub Pages i zostaną podpięte automatycznie po wdrożeniu na docelowy serwer plików (ścieżka: ';
  const code = document.createElement('code');
  code.textContent = url;
  const end = document.createTextNode(').');
  notice.append(strong, span, code, end);
  notice.classList.remove('hidden');
}

async function handleHighPolyDownload(e, label, url) {
  e.preventDefault();
  if (!url || url === '#') return;
  const notice = document.getElementById('highPolyNotice');
  if (notice) notice.classList.add('hidden');
  try {
    const res = await fetch(url, { method: 'HEAD' });
    if (res.ok) {
      const a = document.createElement('a');
      a.href = url;
      a.download = '';
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
  } catch {
    // Fallback to notice when file is not hosted on current static origin
  }
  showHighPolyNotice(label, url);
}

// --- Sidebar Population ---
function populateSidebar(obj) {
  document.getElementById('objIdBadge').textContent = obj.id;
  document.getElementById('objCategory').textContent = obj.category;
  document.getElementById('objTitle').textContent = obj.title;
  document.getElementById('objAuthor').textContent = `${obj.author} • ${obj.material}`;

  document.getElementById('kpiDims').textContent = obj.dimensionsMm.label;
  document.getElementById('kpiGlb').textContent = `${obj.specs.lowPolyGlb.triangles} • ${obj.specs.lowPolyGlb.fileSize}`;
  document.getElementById('kpiCloudFull').textContent = obj.specs.pointCloud.pointsFull;
  document.getElementById('kpiDeviation').textContent = obj.specs.deviation
    ? `${obj.specs.deviation.median} (${obj.specs.deviation.within1mm})`
    : `${obj.specs.pointCloud.pointsWeb} • ${obj.specs.pointCloud.webFileSize}`;

  const specRows = [
    ['Digitalizacja i oprogramowanie', obj.specs.digitization],
    ['Skala i kalibracja', obj.specs.scaleMethod],
    [
      'Chmura punktów (wg specyfikacji)',
      `Format: ${obj.specs.pointCloud.format} • Archiwum: ${obj.specs.pointCloud.pointsFull} (${obj.specs.pointCloud.fullSpacing}) • Podgląd webowy: ${obj.specs.pointCloud.pointsWeb} (${obj.specs.pointCloud.webSpacing}) • ${obj.specs.pointCloud.specLimit}`
    ],
    [
      'Model użytkowy LowPoly (GLB)',
      `${obj.specs.lowPolyGlb.triangles}, ${obj.specs.lowPolyGlb.vertices} • ${obj.specs.lowPolyGlb.fileSize} • tekstura ${obj.specs.lowPolyGlb.texture}`
    ],
    ...(obj.specs.deviation
      ? [[
          'Odchyłka LowPoly vs HighPoly',
          `Mediana: ${obj.specs.deviation.median} • P95: ${obj.specs.deviation.p95} • ${obj.specs.deviation.within1mm}`
        ]]
      : []),
    [
      'Model archiwalny HighPoly',
      `${obj.specs.highPoly.triangles}, ${obj.specs.highPoly.vertices} • ${obj.specs.highPoly.fileSize} • tekstura ${obj.specs.highPoly.texture}`
    ],
    ['Eksport geometrii (STL)', `${obj.specs.stl.triangles} • ${obj.specs.stl.fileSize}`],
    ['Powierzchnie uzupełniane', obj.specs.filledAreas]
  ];

  const specsList = document.getElementById('specsList');
  specsList.innerHTML = '';
  for (const [label, value] of specRows) {
    const row = document.createElement('div');
    row.className = 'spec-row';
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    row.append(dt, dd);
    specsList.appendChild(row);
  }

  const highPolyRel = obj.highPolyUrl || `objects/${obj.slug}/highpoly/${obj.slug}_highpoly.zip`;
  const highPolyPcRel = obj.highPolyPointCloudUrl || `objects/${obj.slug}/highpoly/${obj.slug}_chmura_punktow_highpoly.xyz`;
  const highPolyHref = resolveArchiveUrl(highPolyRel);
  const highPolyPcHref = resolveArchiveUrl(highPolyPcRel);

  document.getElementById('dlGlb').href = obj.glbUrl;
  document.getElementById('dlGlbMeta').textContent = shortenSizeLabel(obj.specs?.lowPolyGlb?.fileSize, 'GLB');
  document.getElementById('dlPly').href = obj.pointCloudUrl;
  document.getElementById('dlPlyMeta').textContent = shortenSizeLabel(obj.specs?.pointCloud?.webFileSize, 'PLY');

  const dlHighPoly = document.getElementById('dlHighPoly');
  dlHighPoly.href = highPolyHref;
  dlHighPoly.onclick = (e) => handleHighPolyDownload(e, 'Model 3D HighPoly', highPolyHref);
  document.getElementById('dlHighPolyMeta').textContent = `${shortenSizeLabel(obj.specs?.highPoly?.fileSize, 'OBJ')} • OBJ+8K`;

  const dlPcHighPoly = document.getElementById('dlPointCloudHighPoly');
  dlPcHighPoly.href = highPolyPcHref;
  dlPcHighPoly.onclick = (e) => handleHighPolyDownload(e, 'Chmura HighPoly (XYZ)', highPolyPcHref);
  const ptsFullShort = String(obj.specs?.pointCloud?.pointsFull || 'HighPoly').replace(' pkt RGB', ' pkt').replace(' 000 000', ' mln');
  document.getElementById('dlPointCloudHighPolyMeta').textContent = `${ptsFullShort} • ${shortenSizeLabel(obj.specs?.pointCloud?.fullFileSize, 'XYZ')}`;

  document.getElementById('dlJson').href = obj.metadataUrl;

  const qaReportHref = obj.qaReportUrl || '#';
  document.getElementById('dlQaHtml').href = qaReportHref;
  document.getElementById('dlQaHtmlTab').href = qaReportHref;
  document.getElementById('dlManifest').href = obj.manifestUrl || '#';

  const highPolyNotice = document.getElementById('highPolyNotice');
  if (highPolyNotice) highPolyNotice.classList.add('hidden');

  const archiveNote = document.getElementById('archiveNote');
  if (archiveNote) {
    const hpSz = shortenSizeLabel(obj.specs?.highPoly?.fileSize, 'HighPoly OBJ');
    const stlSz = shortenSizeLabel(obj.specs?.stl?.fileSize, 'STL');
    const xyzSz = shortenSizeLabel(obj.specs?.pointCloud?.fullFileSize, 'XYZ');
    archiveNote.innerHTML = '';
    archiveNote.append(
      document.createTextNode('Pełne pliki archiwalne >100 MB ('),
      Object.assign(document.createElement('code'), { textContent: `OBJ HighPoly ${hpSz}` }),
      document.createTextNode(', '),
      Object.assign(document.createElement('code'), { textContent: `STL ${stlSz}` }),
      document.createTextNode(', '),
      Object.assign(document.createElement('code'), { textContent: `XYZ ${xyzSz}` }),
      document.createTextNode(') nie są wrzucane na GitHub Pages — po przeniesieniu na docelowy serwer plików przyciski HighPoly pobierają pełne archiwa automatycznie.')
    );
  }

  const qaStatusText = document.getElementById('qaStatusText');
  qaStatusText.textContent = obj.qa?.status || 'Brak danych raportu QA';

  const qaSectionsList = document.getElementById('qaSectionsList');
  qaSectionsList.innerHTML = '';
  for (const sec of obj.qa?.sections || []) {
    const item = document.createElement('div');
    item.className = 'qa-section-item';

    const head = document.createElement('div');
    head.className = 'qa-section-head';
    const titleEl = document.createElement('span');
    titleEl.className = 'qa-section-title';
    titleEl.textContent = sec.title;
    const badgeEl = document.createElement('span');
    badgeEl.className = 'qa-pass-badge';
    badgeEl.textContent = sec.status;
    head.append(titleEl, badgeEl);

    const detailEl = document.createElement('p');
    detailEl.className = 'qa-section-detail';
    detailEl.textContent = sec.detail;

    item.append(head, detailEl);
    qaSectionsList.appendChild(item);
  }

  const qaGallery = document.getElementById('qaGallery');
  qaGallery.innerHTML = '';
  for (const item of obj.qaImages || []) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'qa-card';

    const imgWrap = document.createElement('div');
    imgWrap.className = 'qa-card-img-wrap';
    const img = document.createElement('img');
    img.src = item.url;
    img.alt = item.title;
    img.loading = 'lazy';
    imgWrap.appendChild(img);

    const body = document.createElement('div');
    body.className = 'qa-card-body';
    const titleEl = document.createElement('div');
    titleEl.className = 'qa-card-title';
    titleEl.textContent = item.title;
    const capEl = document.createElement('div');
    capEl.className = 'qa-card-caption';
    capEl.textContent = item.caption;
    body.append(titleEl, capEl);

    card.append(imgWrap, body);
    card.addEventListener('click', () => openLightbox(item.title, item.url, item.caption));
    qaGallery.appendChild(card);
  }
}

function disposeGroup(group) {
  if (!group) return;
  if (group.parent) group.parent.remove(group);
  group.traverse((child) => {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m) => {
        if (!m) return;
        for (const key of Object.keys(m)) {
          if (m[key] && m[key].isTexture) m[key].dispose();
        }
        m.dispose();
      });
    }
  });
}

function clearSceneModels() {
  while (modelStageGroup.children.length > 0) {
    disposeGroup(modelStageGroup.children[modelStageGroup.children.length - 1]);
  }
  cachedMeshGroup = null;
  cachedPointCloudGroup = null;
  pendingMeshPromise = null;
  pendingPointCloudPromise = null;
  sharedAlignmentOffset = null;
}

function showLoading(title, subtitle) {
  loadingTitle.textContent = title;
  loadingBar.style.width = '0%';
  loadingText.textContent = subtitle;
  loadingOverlay.classList.remove('hidden');
}

function handleProgress(xhr, gen) {
  if (gen !== loadGeneration) return;
  if (xhr.lengthComputable && xhr.total > 0) {
    const pct = Math.min(100, Math.round((xhr.loaded / xhr.total) * 100));
    const mbLoaded = (xhr.loaded / (1024 * 1024)).toFixed(1);
    const mbTotal = (xhr.total / (1024 * 1024)).toFixed(1);
    loadingBar.style.width = `${pct}%`;
    loadingText.textContent = `${pct}% (${mbLoaded} / ${mbTotal} MB)`;
  } else if (xhr.loaded > 0) {
    const mbLoaded = (xhr.loaded / (1024 * 1024)).toFixed(1);
    loadingText.textContent = `Pobrano ${mbLoaded} MB…`;
  }
}

function withCacheBust(url) {
  const ver = catalogData?.cacheVersion;
  if (!ver || !url || url.startsWith('http')) return url;
  return `${url}${url.includes('?') ? '&' : '?'}v=${encodeURIComponent(ver)}`;
}

async function ensureMeshLoaded(obj, gen) {
  if (gen !== loadGeneration) return null;
  if (cachedMeshGroup) return cachedMeshGroup;
  if (pendingMeshPromise) return pendingMeshPromise;

  const glbSizeLabel = obj.specs?.lowPolyGlb?.fileSize ? ` (${obj.specs.lowPolyGlb.fileSize})` : '';
  showLoading(`Ładowanie modelu 3D ${obj.id}…`, `Pobieranie siatki GLB i tekstury${glbSizeLabel}…`);

  const promise = (async () => {
    const gltf = await new Promise((resolve, reject) => {
      gltfLoader.load(withCacheBust(obj.glbUrl), resolve, (xhr) => handleProgress(xhr, gen), reject);
    });

    const root = gltf.scene;
    if (gen !== loadGeneration) {
      disposeGroup(root);
      return null;
    }

    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const isMetalObj = Boolean(
      (obj.slug && obj.slug.startsWith('H_III')) ||
      (obj.material && /srebro|metal/i.test(obj.material))
    );

    root.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => {
            m.wireframe = isWireframe;
            // Preserve embedded PBR maps & factors (metalness, roughness, normalMap, aoMap)
            const isMetalMat = isMetalObj || (m.metalness !== undefined && m.metalness > 0.5);
            if (m.envMapIntensity !== undefined) {
              m.envMapIntensity = isMetalMat ? 1.25 : 0.48;
            }
            for (const texKey of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) {
              if (m[texKey]) {
                m[texKey].anisotropy = maxAniso;
              }
            }
            m.needsUpdate = true;
          });
        }
      }
    });

    const box = new THREE.Box3().setFromObject(root);
    const center = box.getCenter(new THREE.Vector3());
    if (!sharedAlignmentOffset) {
      sharedAlignmentOffset = new THREE.Vector3(-center.x, -box.min.y, -center.z);
    }
    root.position.copy(sharedAlignmentOffset);

    const wrapper = new THREE.Group();
    wrapper.add(root);
    if (cachedMeshGroup) {
      disposeGroup(cachedMeshGroup);
    }
    modelStageGroup.add(wrapper);
    cachedMeshGroup = wrapper;

    const finalBox = new THREE.Box3().setFromObject(wrapper);
    modelCenter = finalBox.getCenter(new THREE.Vector3());
    const sphere = finalBox.getBoundingSphere(new THREE.Sphere());
    modelRadius = Math.max(0.08, sphere.radius);

    return cachedMeshGroup;
  })();

  pendingMeshPromise = promise;
  try {
    return await promise;
  } finally {
    if (pendingMeshPromise === promise) {
      pendingMeshPromise = null;
    }
  }
}

async function ensurePointCloudLoaded(obj, gen) {
  if (gen !== loadGeneration) return null;
  if (cachedPointCloudGroup) return cachedPointCloudGroup;
  if (pendingPointCloudPromise) return pendingPointCloudPromise;

  const plySizeLabel = obj.specs?.pointCloud?.webFileSize ? ` (${obj.specs.pointCloud.webFileSize})` : '';
  showLoading(`Ładowanie chmury punktów ${obj.id}…`, `Pobieranie chmury PLY RGB${plySizeLabel}…`);

  const promise = (async () => {
    const geometry = await new Promise((resolve, reject) => {
      plyLoader.load(withCacheBust(obj.pointCloudUrl), resolve, (xhr) => handleProgress(xhr, gen), reject);
    });

    if (gen !== loadGeneration) {
      geometry.dispose();
      return null;
    }

    // Original PLY preserves Z-up coordinates from XYZ; rotate -90 deg around X to match Three.js Y-up
    geometry.rotateX(-Math.PI / 2);
    geometry.computeBoundingBox();

    if (!sharedAlignmentOffset) {
      const c = geometry.boundingBox.getCenter(new THREE.Vector3());
      sharedAlignmentOffset = new THREE.Vector3(-c.x, -geometry.boundingBox.min.y, -c.z);
    }

    const sizeMeters = parseFloat(pointSizeInput.value) * 0.001;
    const material = new THREE.PointsMaterial({
      size: sizeMeters,
      sizeAttenuation: true,
      vertexColors: true
    });

    const points = new THREE.Points(geometry, material);
    points.position.copy(sharedAlignmentOffset);

    const wrapper = new THREE.Group();
    wrapper.add(points);
    if (cachedPointCloudGroup) {
      disposeGroup(cachedPointCloudGroup);
    }
    modelStageGroup.add(wrapper);
    cachedPointCloudGroup = wrapper;

    return cachedPointCloudGroup;
  })();

  pendingPointCloudPromise = promise;
  try {
    return await promise;
  } finally {
    if (pendingPointCloudPromise === promise) {
      pendingPointCloudPromise = null;
    }
  }
}

function updateModeUI() {
  const isMesh = displayMode === 'mesh';
  modeMeshBtn.classList.toggle('active', isMesh);
  modeMeshBtn.setAttribute('aria-pressed', String(isMesh));
  modeCloudBtn.classList.toggle('active', !isMesh);
  modeCloudBtn.setAttribute('aria-pressed', String(!isMesh));

  wireframeBtn.disabled = !isMesh;
  lightAngleControl.classList.toggle('hidden', !isMesh);
  pointSizeControl.classList.toggle('hidden', isMesh);
  shadowPlane.visible = isMesh;

  if (cachedMeshGroup) cachedMeshGroup.visible = isMesh;
  if (cachedPointCloudGroup) cachedPointCloudGroup.visible = !isMesh;
}

async function setDisplayMode(mode) {
  if (!currentObject || displayMode === mode) return;
  const gen = loadGeneration;
  displayMode = mode;
  updateModeUI();

  try {
    if (mode === 'mesh') {
      await ensureMeshLoaded(currentObject, gen);
    } else {
      await ensurePointCloudLoaded(currentObject, gen);
    }
    if (gen !== loadGeneration) return;
    updateModeUI();
    if (displayMode === mode) {
      loadingOverlay.classList.add('hidden');
    }
  } catch (err) {
    if (gen !== loadGeneration) return;
    console.error('Błąd ładowania reprezentacji 3D:', err);
    loadingTitle.textContent = 'Nie udało się załadować danych 3D';
    loadingText.textContent = err?.message || 'Sprawdź połączenie lub serwer HTTP.';
  }
}

modeMeshBtn.addEventListener('click', () => setDisplayMode('mesh'));
modeCloudBtn.addEventListener('click', () => setDisplayMode('pointcloud'));

async function loadObject(obj) {
  const gen = ++loadGeneration;
  currentObject = obj;
  populateSidebar(obj);
  clearRuler();
  clearSceneModels();
  displayMode = 'mesh';
  updateModeUI();

  try {
    const loaded = await ensureMeshLoaded(obj, gen);
    if (gen !== loadGeneration || !loaded) return;
    updateModeUI();
    setCameraView('reset');
    loadingOverlay.classList.add('hidden');
  } catch (err) {
    if (gen !== loadGeneration) return;
    console.error('Błąd ładowania modelu GLB:', err);
    loadingTitle.textContent = 'Nie udało się załadować modelu';
    loadingText.textContent = err?.message || 'Sprawdź połączenie lub uruchom aplikację przez serwer HTTP.';
  }
}

async function init() {
  try {
    const res = await fetch(`objects.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    catalogData = await res.json();

    if (catalogData.collectionTitle) {
      document.getElementById('collectionTitle').textContent = catalogData.collectionTitle;
    }

    objectSelect.innerHTML = '';
    catalogData.objects.forEach((obj, idx) => {
      const opt = document.createElement('option');
      opt.value = String(idx);
      opt.textContent = `${obj.id} — ${obj.title}`;
      objectSelect.appendChild(opt);
    });

    objectSelect.addEventListener('change', (e) => {
      const idx = parseInt(e.target.value, 10) || 0;
      loadObject(catalogData.objects[idx]);
    });

    if (catalogData.objects.length > 0) {
      await loadObject(catalogData.objects[0]);
    }
  } catch (err) {
    console.error('Błąd ładowania objects.json:', err);
    loadingTitle.textContent = 'Błąd konfiguracji katalogu';
    loadingText.textContent = `Nie można wczytać objects.json (${err.message}).`;
  }
}

init();
