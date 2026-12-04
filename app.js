import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { PLYLoader } from 'three/addons/loaders/PLYLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const THEME_STORAGE_KEY = 'muzeum3d-theme';

const canvas = document.getElementById('viewerCanvas');
const loadingOverlay = document.getElementById('loadingOverlay');
const loaderCard = document.getElementById('loaderCard');
const loadingSpinner = document.getElementById('loadingSpinner');
const loadingProgressTrack = document.getElementById('loadingProgressTrack');
const loadingTitle = document.getElementById('loadingTitle');
const loadingBar = document.getElementById('loadingBar');
const loadingText = document.getElementById('loadingText');
const loadingActions = document.getElementById('loadingActions');
const retryLoadBtn = document.getElementById('retryLoadBtn');
const fallbackMeshBtn = document.getElementById('fallbackMeshBtn');
const offlineBanner = document.getElementById('offlineBanner');

const objectSelect = document.getElementById('objectSelect');
const prevObjectBtn = document.getElementById('prevObjectBtn');
const nextObjectBtn = document.getElementById('nextObjectBtn');
const openCatalogBtn = document.getElementById('openCatalogBtn');
const catalogCounter = document.getElementById('catalogCounter');
const themeToggleBtn = document.getElementById('themeToggleBtn');
const themeToggleLabel = document.getElementById('themeToggleLabel');
const toggleSidebarBtn = document.getElementById('toggleSidebarBtn');
const sidebar = document.getElementById('sidebar');

const stageObjId = document.getElementById('stageObjId');
const stageObjDims = document.getElementById('stageObjDims');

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

const catalogDrawer = document.getElementById('catalogDrawer');
const catalogCloseBtn = document.getElementById('catalogCloseBtn');
const catalogSearch = document.getElementById('catalogSearch');
const catalogCategoryFilters = document.getElementById('catalogCategoryFilters');
const catalogGrid = document.getElementById('catalogGrid');
const catalogEmpty = document.getElementById('catalogEmpty');
const catalogResetBtn = document.getElementById('catalogResetBtn');
const catalogCountLabel = document.getElementById('catalogCountLabel');

const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const colorSchemeQuery = window.matchMedia('(prefers-color-scheme: dark)');

// --- Three.js Scene Setup ---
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
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
const envRoom = new RoomEnvironment();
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
controls.enableDamping = !reducedMotionQuery.matches;
controls.dampingFactor = 0.06;
controls.minDistance = 0.05;
controls.maxDistance = 4.0;
controls.autoRotateSpeed = 1.4;

// Museum Gallery Lighting (tuned dynamically by applyTheme)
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

// Subtle warm plinth fill active only in Dark Museum spotlight mode
const plinthFillLight = new THREE.DirectionalLight(0xffdca8, 0);
plinthFillLight.position.set(0.35, -0.35, 0.75);
scene.add(plinthFillLight);

function updateKeyLightPosition(deg) {
  const rad = THREE.MathUtils.degToRad(deg);
  const radius = 0.9;
  keyLight.position.set(Math.sin(rad) * radius, 0.85, Math.cos(rad) * radius);
  renderer.shadowMap.needsUpdate = true;
}
updateKeyLightPosition(parseFloat(lightAngleInput.value));

// Scale Reference Grid (0.50 m x 0.50 m, 50 divisions => 10 mm per square)
let gridVisible = true;
let gridHelper = null;

function rebuildScaleGrid(isDark) {
  if (gridHelper) {
    scene.remove(gridHelper);
    gridHelper.geometry?.dispose();
    gridHelper.material?.dispose();
  }
  const centerLineColor = isDark ? 0xa37b52 : 0x8b6b4a;
  const gridColor = isDark ? 0x3b3329 : 0xcfc4b2;
  gridHelper = new THREE.GridHelper(0.5, 50, centerLineColor, gridColor);
  gridHelper.material.transparent = true;
  gridHelper.material.opacity = isDark ? 0.38 : 0.52;
  gridHelper.position.y = -0.0003;
  gridHelper.visible = gridVisible;
  scene.add(gridHelper);
}

// Soft shadow catcher plane
const shadowPlane = new THREE.Mesh(
  new THREE.CircleGeometry(0.45, 64),
  new THREE.ShadowMaterial({ opacity: 0.22, color: 0x16120e })
);
shadowPlane.rotation.x = -Math.PI / 2;
shadowPlane.position.y = -0.0005;
shadowPlane.receiveShadow = true;
scene.add(shadowPlane);

const modelStageGroup = new THREE.Group();
scene.add(modelStageGroup);

// State
let catalogData = null;
let currentObject = null;
let currentIndex = 0;
let displayMode = 'mesh'; // 'mesh' | 'pointcloud'
let activeTab = 'specs'; // 'specs' | 'qa'
let cachedMeshGroup = null;
let cachedPointCloudGroup = null;
let pendingMeshPromise = null;
let pendingPointCloudPromise = null;
let loadGeneration = 0;
let sharedAlignmentOffset = null;
let modelCenter = new THREE.Vector3(0, 0.12, 0);
let modelRadius = 0.16;
let isWireframe = false;
let lastErrorContext = 'init'; // 'init' | 'mesh' | 'pointcloud'

let activeCategoryFilter = 'all';
let catalogSearchTerm = '';
let lastLightboxTrigger = null;
let lastCatalogTrigger = null;
let currentTheme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';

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

// --- On-Demand Render Loop ---
let renderRafId = 0;
let renderRequested = false;
let isRenderingFrame = false;
const prevCamPos = new THREE.Vector3();
const prevCamQuat = new THREE.Quaternion();
const prevTarget = new THREE.Vector3();

function renderFrame() {
  renderRafId = 0;
  if (document.hidden) return;

  const hadExtraRequest = renderRequested;
  renderRequested = false;
  let moved = false;

  isRenderingFrame = true;
  try {
    prevCamPos.copy(camera.position);
    prevCamQuat.copy(camera.quaternion);
    prevTarget.copy(controls.target);

    controls.update();
    renderer.render(scene, camera);

    moved =
      prevCamPos.distanceToSquared(camera.position) > 1e-10 ||
      prevTarget.distanceToSquared(controls.target) > 1e-10 ||
      1 - Math.abs(prevCamQuat.dot(camera.quaternion)) > 1e-9;
  } finally {
    isRenderingFrame = false;
  }

  if (
    !document.hidden &&
    !renderRafId &&
    (renderRequested || hadExtraRequest || controls.autoRotate || (controls.enableDamping && moved))
  ) {
    renderRafId = requestAnimationFrame(renderFrame);
  }
}

function requestRender() {
  renderRequested = true;
  if (!isRenderingFrame && !renderRafId && !document.hidden) {
    renderRafId = requestAnimationFrame(renderFrame);
  }
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && (renderRequested || controls.autoRotate)) {
    requestRender();
  }
});

controls.addEventListener('change', requestRender);

reducedMotionQuery.addEventListener('change', (e) => {
  controls.enableDamping = !e.matches;
  if (e.matches && controls.autoRotate) {
    controls.autoRotate = false;
    autoRotateBtn.classList.remove('active');
    autoRotateBtn.setAttribute('aria-pressed', 'false');
  }
  requestRender();
});

function resizeRenderer() {
  const rect = canvas.parentElement.getBoundingClientRect();
  const width = Math.max(1, Math.floor(rect.width));
  const height = Math.max(1, Math.floor(rect.height));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  requestRender();
}
window.addEventListener('resize', resizeRenderer);
if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(resizeRenderer).observe(canvas.parentElement);
}

// --- Theme & Atmospheric Dark Museum Lighting ---
function getRulerHexColor() {
  return currentTheme === 'dark' ? 0xe88d5d : 0x9e3b24;
}

function applyTheme(theme, persist = false) {
  const isDark = theme === 'dark';
  currentTheme = isDark ? 'dark' : 'light';
  document.documentElement.dataset.theme = currentTheme;

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', isDark ? '#12110f' : '#f4efe6');
  }

  const themeLabel = isDark ? 'Jasna sala' : 'Ciemne muzeum';
  if (themeToggleBtn) {
    themeToggleBtn.setAttribute('aria-pressed', String(isDark));
    themeToggleBtn.setAttribute('aria-label', `Przełącz motyw: ${themeLabel}`);
  }
  if (themeToggleLabel) {
    themeToggleLabel.textContent = themeLabel;
  }

  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, currentTheme);
    } catch {
      // ignore storage errors
    }
  }

  if (isDark) {
    hemiLight.color.setHex(0xf2e4cc);
    hemiLight.groundColor.setHex(0x161310);
    hemiLight.intensity = 0.36;
    keyLight.color.setHex(0xfff0d4);
    keyLight.intensity = 2.45;
    rimLight.color.setHex(0xc4d6ea);
    rimLight.intensity = 0.82;
    plinthFillLight.intensity = 0.38;
    scene.environmentIntensity = 0.82;
    shadowPlane.material.opacity = 0.58;
  } else {
    hemiLight.color.setHex(0xfcf9f2);
    hemiLight.groundColor.setHex(0xd8cec0);
    hemiLight.intensity = 0.85;
    keyLight.color.setHex(0xfffaf0);
    keyLight.intensity = 1.75;
    rimLight.color.setHex(0xe4ecf4);
    rimLight.intensity = 0.45;
    plinthFillLight.intensity = 0;
    scene.environmentIntensity = 1.0;
    shadowPlane.material.opacity = 0.22;
  }

  rebuildScaleGrid(isDark);

  const rulerColor = getRulerHexColor();
  rulerGroup.children.forEach((child) => {
    if (child.material?.color) {
      child.material.color.setHex(rulerColor);
    }
  });

  renderer.shadowMap.needsUpdate = true;
  requestRender();
}

applyTheme(currentTheme, false);

themeToggleBtn.addEventListener('click', () => {
  applyTheme(currentTheme === 'dark' ? 'light' : 'dark', true);
});

colorSchemeQuery.addEventListener('change', (e) => {
  try {
    if (localStorage.getItem(THEME_STORAGE_KEY)) return;
  } catch {
    // ignore
  }
  applyTheme(e.matches ? 'dark' : 'light', false);
});

// --- Camera Presets & Keyboard Canvas Navigation ---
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
  requestRender();
}

document.querySelectorAll('[data-view]').forEach((btn) => {
  btn.addEventListener('click', () => setCameraView(btn.dataset.view));
});

canvas.addEventListener('keydown', (e) => {
  const offset = camera.position.clone().sub(controls.target);
  const spherical = new THREE.Spherical().setFromVector3(offset);
  const stepAngle = 0.12;
  let handled = false;

  switch (e.key) {
    case 'ArrowLeft':
      spherical.theta += stepAngle;
      handled = true;
      break;
    case 'ArrowRight':
      spherical.theta -= stepAngle;
      handled = true;
      break;
    case 'ArrowUp':
      spherical.phi = Math.max(0.12, spherical.phi - stepAngle);
      handled = true;
      break;
    case 'ArrowDown':
      spherical.phi = Math.min(Math.PI - 0.12, spherical.phi + stepAngle);
      handled = true;
      break;
    case '+':
    case '=':
      spherical.radius = Math.max(controls.minDistance, spherical.radius * 0.88);
      handled = true;
      break;
    case '-':
    case '_':
      spherical.radius = Math.min(controls.maxDistance, spherical.radius * 1.12);
      handled = true;
      break;
    case 'r':
    case 'R':
      e.preventDefault();
      setCameraView('reset');
      return;
    default:
      break;
  }

  if (handled) {
    e.preventDefault();
    offset.setFromSpherical(spherical);
    camera.position.copy(controls.target).add(offset);
    controls.update();
    requestRender();
  }
});

// --- UI Controls ---
toggleSidebarBtn.addEventListener('click', () => {
  const isStacked = window.matchMedia('(max-width: 860px)').matches;
  if (isStacked) {
    sidebar.classList.remove('collapsed');
    toggleSidebarBtn.setAttribute('aria-expanded', 'true');
    sidebar.scrollIntoView({ behavior: reducedMotionQuery.matches ? 'auto' : 'smooth', block: 'start' });
    return;
  }
  const isCollapsed = sidebar.classList.toggle('collapsed');
  toggleSidebarBtn.setAttribute('aria-expanded', String(!isCollapsed));
  requestAnimationFrame(resizeRenderer);
});

autoRotateBtn.addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  autoRotateBtn.classList.toggle('active', controls.autoRotate);
  autoRotateBtn.setAttribute('aria-pressed', String(controls.autoRotate));
  requestRender();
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
  requestRender();
});

gridBtn.addEventListener('click', () => {
  gridVisible = !gridVisible;
  if (gridHelper) gridHelper.visible = gridVisible;
  gridBtn.classList.toggle('active', gridVisible);
  gridBtn.setAttribute('aria-pressed', String(gridVisible));
  requestRender();
});

lightAngleInput.addEventListener('input', (e) => {
  updateKeyLightPosition(parseFloat(e.target.value));
  requestRender();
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
  requestRender();
});

exposureInput.addEventListener('input', (e) => {
  renderer.toneMappingExposure = parseFloat(e.target.value);
  requestRender();
});

// --- URL State Synchronization & History ---
function readUrlState() {
  const params = new URLSearchParams(window.location.search);
  const rawObj = params.get('obiekt') || params.get('object') || '';
  const rawMode = params.get('tryb') || params.get('mode') || '';
  const rawTab = params.get('karta') || params.get('tab') || '';

  return {
    objKey: rawObj.trim(),
    mode: rawMode === 'chmura' || rawMode === 'pointcloud' ? 'pointcloud' : 'mesh',
    tab: rawTab === 'qa' ? 'qa' : 'specs'
  };
}

function syncUrlState(mode = 'replace') {
  if (!currentObject) return;
  const url = new URL(window.location.href);
  url.searchParams.set('obiekt', currentObject.slug);
  if (displayMode === 'pointcloud') {
    url.searchParams.set('tryb', 'chmura');
  } else {
    url.searchParams.delete('tryb');
  }
  if (activeTab === 'qa') {
    url.searchParams.set('karta', 'qa');
  } else {
    url.searchParams.delete('karta');
  }

  const nextUrl = `${url.pathname}${url.search}${url.hash}`;
  const state = { slug: currentObject.slug, mode: displayMode, tab: activeTab };
  if (mode === 'push') {
    history.pushState(state, '', nextUrl);
  } else {
    history.replaceState(state, '', nextUrl);
  }
}

function findObjectByKey(key) {
  if (!catalogData?.objects?.length || !key) return null;
  const lower = key.toLowerCase();
  return (
    catalogData.objects.find(
      (o) => o.slug?.toLowerCase() === lower || o.id?.toLowerCase() === lower
    ) || null
  );
}

// --- Sidebar Tabs (WAI-ARIA Keyboard Support) ---
const tabButtons = Array.from(document.querySelectorAll('.tab-btn'));

function activateTab(tab, { focusButton = false, updateUrl = true } = {}) {
  activeTab = tab === 'qa' ? 'qa' : 'specs';
  tabButtons.forEach((b) => {
    const active = b.dataset.tab === activeTab;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', String(active));
    b.tabIndex = active ? 0 : -1;
    if (active && focusButton) {
      b.focus();
    }
  });
  document.getElementById('tabSpecs').classList.toggle('active', activeTab === 'specs');
  document.getElementById('tabQa').classList.toggle('active', activeTab === 'qa');
  if (updateUrl) {
    syncUrlState('replace');
  }
}

tabButtons.forEach((btn, idx) => {
  btn.addEventListener('click', () => activateTab(btn.dataset.tab));
  btn.addEventListener('keydown', (e) => {
    let targetIdx = null;
    if (e.key === 'ArrowRight') targetIdx = (idx + 1) % tabButtons.length;
    else if (e.key === 'ArrowLeft') targetIdx = (idx - 1 + tabButtons.length) % tabButtons.length;
    else if (e.key === 'Home') targetIdx = 0;
    else if (e.key === 'End') targetIdx = tabButtons.length - 1;

    if (targetIdx !== null) {
      e.preventDefault();
      activateTab(tabButtons[targetIdx].dataset.tab, { focusButton: true });
    }
  });
});

// --- Native Lightbox Dialog ---
function openLightbox(title, url, caption, triggerEl = null) {
  lastLightboxTrigger = triggerEl || document.activeElement;
  lightboxTitle.textContent = title;
  lightboxImg.src = url;
  lightboxImg.alt = title;
  lightboxCaption.textContent = caption || '';
  if (typeof lightbox.showModal === 'function') {
    lightbox.showModal();
  } else {
    lightbox.setAttribute('open', '');
  }
  lightboxCloseBtn.focus();
}

function closeLightbox() {
  if (typeof lightbox.close === 'function' && lightbox.open) {
    lightbox.close();
  } else {
    lightbox.removeAttribute('open');
    lightboxImg.src = '';
    if (lastLightboxTrigger && typeof lastLightboxTrigger.focus === 'function') {
      lastLightboxTrigger.focus();
    }
  }
}

lightboxCloseBtn.addEventListener('click', closeLightbox);
lightbox.addEventListener('click', (e) => {
  if (e.target === lightbox) {
    closeLightbox();
  }
});
lightbox.addEventListener('close', () => {
  lightboxImg.src = '';
  const target = lastLightboxTrigger;
  lastLightboxTrigger = null;
  if (target && typeof target.focus === 'function') {
    target.focus();
  }
});

// --- Visual Catalog Drawer ---
function getObjectThumbnailUrl(obj) {
  const imgs = obj.qaImages || [];
  const front = imgs.find((i) => i.url && i.url.endsWith('glb_overview_front.png'));
  return (front || imgs[0])?.url || '';
}

function renderCatalogCategoryFilters() {
  if (!catalogData?.objects) return;
  const counts = new Map();
  for (const obj of catalogData.objects) {
    const cat = obj.category || 'Inne';
    counts.set(cat, (counts.get(cat) || 0) + 1);
  }

  catalogCategoryFilters.innerHTML = '';
  const entries = [['all', 'Wszystkie', catalogData.objects.length]];
  for (const [cat, count] of counts.entries()) {
    entries.push([cat, cat, count]);
  }

  for (const [key, label, count] of entries) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `cat-chip${activeCategoryFilter === key ? ' active' : ''}`;
    btn.setAttribute('aria-pressed', String(activeCategoryFilter === key));
    btn.textContent = `${label} (${count})`;
    btn.addEventListener('click', () => {
      activeCategoryFilter = key;
      renderCatalogCategoryFilters();
      renderCatalogGrid();
    });
    catalogCategoryFilters.appendChild(btn);
  }
}

function renderCatalogGrid() {
  if (!catalogData?.objects) return;
  const q = catalogSearchTerm.trim().toLowerCase();

  const matches = catalogData.objects.filter((obj) => {
    if (activeCategoryFilter !== 'all' && obj.category !== activeCategoryFilter) {
      return false;
    }
    if (!q) return true;
    const hay = `${obj.id} ${obj.slug} ${obj.title} ${obj.author} ${obj.category} ${obj.material}`.toLowerCase();
    return hay.includes(q);
  });

  catalogCountLabel.textContent =
    matches.length === catalogData.objects.length
      ? `${matches.length} / ${catalogData.objects.length}`
      : `${matches.length} z ${catalogData.objects.length}`;

  catalogGrid.innerHTML = '';
  catalogEmpty.classList.toggle('hidden', matches.length > 0);

  for (const obj of matches) {
    const card = document.createElement('button');
    card.type = 'button';
    const isActive = currentObject && currentObject.slug === obj.slug;
    card.className = `catalog-card${isActive ? ' active' : ''}`;

    const thumbUrl = getObjectThumbnailUrl(obj);
    if (thumbUrl) {
      const thumbWrap = document.createElement('div');
      thumbWrap.className = 'catalog-thumb-wrap';
      const img = document.createElement('img');
      img.src = thumbUrl;
      img.alt = '';
      img.loading = 'lazy';
      thumbWrap.appendChild(img);
      card.appendChild(thumbWrap);
    }

    const body = document.createElement('div');
    body.className = 'catalog-card-body';

    const meta = document.createElement('div');
    meta.className = 'catalog-card-meta';
    const idEl = document.createElement('span');
    idEl.className = 'catalog-card-id mono';
    idEl.textContent = obj.id;
    const dimsEl = document.createElement('span');
    dimsEl.className = 'catalog-card-dims mono';
    dimsEl.textContent = bindUnits(obj.dimensionsMm?.label || '');
    meta.append(idEl, dimsEl);

    const titleEl = document.createElement('div');
    titleEl.className = 'catalog-card-title';
    titleEl.textContent = obj.title;

    const catEl = document.createElement('div');
    catEl.className = 'catalog-card-cat';
    catEl.textContent = `${obj.category} • ${obj.material}`;

    body.append(meta, titleEl, catEl);
    card.appendChild(body);

    card.addEventListener('click', () => {
      closeCatalogDrawer(false);
      selectObjectBySlug(obj.slug, { pushHistory: true });
    });

    catalogGrid.appendChild(card);
  }
}

function openCatalogDrawer() {
  lastCatalogTrigger = document.activeElement;
  renderCatalogCategoryFilters();
  renderCatalogGrid();
  if (typeof catalogDrawer.showModal === 'function') {
    catalogDrawer.showModal();
  } else {
    catalogDrawer.setAttribute('open', '');
  }
  catalogSearch.focus();
}

function closeCatalogDrawer(restoreFocus = true) {
  if (typeof catalogDrawer.close === 'function' && catalogDrawer.open) {
    if (!restoreFocus) lastCatalogTrigger = null;
    catalogDrawer.close();
  } else {
    catalogDrawer.removeAttribute('open');
    if (restoreFocus && lastCatalogTrigger?.focus) lastCatalogTrigger.focus();
  }
}

openCatalogBtn.addEventListener('click', openCatalogDrawer);
catalogCloseBtn.addEventListener('click', () => closeCatalogDrawer(true));
catalogDrawer.addEventListener('click', (e) => {
  if (e.target === catalogDrawer) {
    closeCatalogDrawer(true);
  }
});
catalogDrawer.addEventListener('close', () => {
  const target = lastCatalogTrigger;
  lastCatalogTrigger = null;
  if (target && typeof target.focus === 'function') {
    target.focus();
  }
});
catalogSearch.addEventListener('input', (e) => {
  catalogSearchTerm = e.target.value;
  renderCatalogGrid();
});
catalogResetBtn.addEventListener('click', () => {
  catalogSearchTerm = '';
  catalogSearch.value = '';
  activeCategoryFilter = 'all';
  renderCatalogCategoryFilters();
  renderCatalogGrid();
  catalogSearch.focus();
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
  requestRender();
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
  resizeRenderer();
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
  const rulerColor = getRulerHexColor();

  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(0.0028, 16, 16),
    new THREE.MeshBasicMaterial({ color: rulerColor })
  );
  marker.position.copy(pt);
  rulerGroup.add(marker);

  if (rulerPoints.length === 1) {
    rulerStatus.textContent = 'Kliknij drugi punkt, aby zmierzyć odcinek.';
  } else if (rulerPoints.length === 2) {
    const [a, b] = rulerPoints;
    const lineGeo = new THREE.BufferGeometry().setFromPoints([a, b]);
    const lineMat = new THREE.LineBasicMaterial({ color: rulerColor, depthTest: false });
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
  requestRender();
});

// --- Archive URLs & Downloads ---
function resolveArchiveUrl(relPath) {
  const base = (catalogData?.archiveBaseUrl || '').replace(/\/+$/, '');
  if (!base) return relPath;
  return `${base}/${String(relPath || '').replace(/^\/+/, '')}`;
}

function bindUnits(text) {
  return String(text || '').replace(/ (?=(?:mm|MB|GB|GiB)\b)/g, '\u00A0');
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
  strong.textContent = `${label} (> 100 MB): `;
  const span = document.createElement('span');
  span.textContent = 'plik pełnej rozdzielczości nie jest hostowany w tym publicznym repozytorium i znajduje się w lokalnym archiwum produkcyjnym (ścieżka: ';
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
    // Fallback to archival notice when file is not served from current static origin
  }
  showHighPolyNotice(label, url);
}

// --- Sidebar & Stage Header Population ---
function populateSidebar(obj, idx, total) {
  const titleBase = catalogData?.collectionTitle || 'Cyfrowe Archiwum Muzealne 3D';
  document.title = `${obj.id} — ${obj.title} | ${titleBase}`;

  if (catalogCounter && total > 0) {
    catalogCounter.textContent = `${idx + 1} / ${total}`;
  }
  if (stageObjId) {
    stageObjId.textContent = obj.id;
  }
  if (stageObjDims) {
    stageObjDims.textContent = obj.dimensionsMm?.label || '—';
  }

  document.getElementById('objIdBadge').textContent = obj.id;
  document.getElementById('objCategory').textContent = obj.category;
  document.getElementById('objTitle').textContent = obj.title;
  document.getElementById('objAuthor').textContent = `${obj.author} • ${obj.material}`;

  const qaMiniBadge = document.getElementById('objQaBadge');
  const qaMiniText = document.getElementById('objQaBadgeText');
  if (qaMiniBadge && qaMiniText) {
    const allPass = (obj.qa?.sections || []).every((s) => String(s.status).toUpperCase().includes('PASS'));
    qaMiniText.textContent = allPass ? 'QA PASS' : (obj.qa?.status || 'QA');
    qaMiniBadge.classList.toggle('hidden', !obj.qa);
  }

  document.getElementById('kpiDims').textContent = bindUnits(obj.dimensionsMm.label);
  document.getElementById('kpiGlb').textContent = bindUnits(`${obj.specs.lowPolyGlb.triangles}\n${obj.specs.lowPolyGlb.fileSize}`);
  document.getElementById('kpiCloudFull').textContent = obj.specs.pointCloud.pointsFull;
  document.getElementById('kpiDeviation').textContent = bindUnits(
    obj.specs.deviation
      ? `${obj.specs.deviation.median}\n(${obj.specs.deviation.within1mm})`
      : `${obj.specs.pointCloud.pointsWeb}\n${obj.specs.pointCloud.webFileSize}`
  );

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
  const highPolyHref = obj.archiveDownloadNote ? null : resolveArchiveUrl(highPolyRel);
  const highPolyPcHref = obj.archiveDownloadNote ? null : resolveArchiveUrl(highPolyPcRel);

  document.getElementById('dlGlb').href = obj.glbUrl;
  document.getElementById('dlGlbMeta').textContent = shortenSizeLabel(obj.specs?.lowPolyGlb?.fileSize, 'GLB');
  document.getElementById('dlPly').href = obj.pointCloudUrl;
  document.getElementById('dlPlyMeta').textContent = shortenSizeLabel(obj.specs?.pointCloud?.webFileSize, 'PLY');

  const dlHighPoly = document.getElementById('dlHighPoly');
  dlHighPoly.href = highPolyHref || "#";
  dlHighPoly.onclick = (e) => handleHighPolyDownload(e, 'Model 3D HighPoly', highPolyHref);
  document.getElementById('dlHighPolyMeta').textContent = `${shortenSizeLabel(obj.specs?.highPoly?.fileSize, 'OBJ')} • OBJ+8K`;

  const dlPcHighPoly = document.getElementById('dlPointCloudHighPoly');
  dlPcHighPoly.href = highPolyPcHref || "#";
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
  if (archiveNote && obj.archiveDownloadNote) {
    archiveNote.textContent = obj.archiveDownloadNote;
  } else if (archiveNote) {
    const hpSz = shortenSizeLabel(obj.specs?.highPoly?.fileSize, 'HighPoly OBJ');
    const stlSz = shortenSizeLabel(obj.specs?.stl?.fileSize, 'STL');
    const xyzSz = shortenSizeLabel(obj.specs?.pointCloud?.fullFileSize, 'XYZ');
    archiveNote.innerHTML = '';
    archiveNote.append(
      document.createTextNode('Pełne pakiety źródłowe HighPoly ('),
      Object.assign(document.createElement('code'), { textContent: `OBJ ${hpSz}` }),
      document.createTextNode(', '),
      Object.assign(document.createElement('code'), { textContent: `STL ${stlSz}` }),
      document.createTextNode(', '),
      Object.assign(document.createElement('code'), { textContent: `XYZ ${xyzSz}` }),
      document.createTextNode(') przekraczają limit podglądu sieciowego i przechowywane są w lokalnym archiwum produkcyjnym.')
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
    const isPass = String(sec.status).toUpperCase().includes('PASS');
    badgeEl.textContent = isPass ? `✓ ${sec.status}` : sec.status;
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
    img.alt = '';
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
    card.addEventListener('click', () => openLightbox(item.title, item.url, item.caption, card));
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
  renderer.shadowMap.needsUpdate = true;
  requestRender();
}

// --- Loading & Error States ---
function showLoading(title, subtitle) {
  loaderCard.classList.remove('is-error');
  loadingSpinner.classList.remove('hidden');
  loadingProgressTrack.classList.remove('hidden');
  loadingActions.classList.add('hidden');
  fallbackMeshBtn.classList.add('hidden');
  loadingTitle.textContent = title;
  loadingBar.style.width = '0%';
  loadingText.textContent = subtitle;
  loadingOverlay.classList.remove('hidden');
}

function showError(title, message, { canRetry = true, canFallbackMesh = false, context = 'mesh' } = {}) {
  lastErrorContext = context;
  loaderCard.classList.add('is-error');
  loadingSpinner.classList.add('hidden');
  loadingProgressTrack.classList.add('hidden');
  loadingTitle.textContent = title;
  loadingText.textContent = message;
  loadingActions.classList.toggle('hidden', !canRetry && !canFallbackMesh);
  retryLoadBtn.classList.toggle('hidden', !canRetry);
  fallbackMeshBtn.classList.toggle('hidden', !canFallbackMesh);
  loadingOverlay.classList.remove('hidden');
}

function hideOverlay() {
  loadingOverlay.classList.add('hidden');
  loaderCard.classList.remove('is-error');
}

retryLoadBtn.addEventListener('click', () => {
  if (lastErrorContext === 'init') {
    init();
  } else if (lastErrorContext === 'pointcloud' && currentObject) {
    setDisplayMode('pointcloud', { forceReload: true });
  } else if (currentObject) {
    loadObject(currentObject, { pushHistory: false, targetMode: displayMode });
  }
});

fallbackMeshBtn.addEventListener('click', () => {
  if (currentObject) {
    setDisplayMode('mesh', { forceReload: !cachedMeshGroup });
  }
});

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
    const isPatinatedObj = Boolean(obj.material && /patynowan/i.test(obj.material));

    root.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => {
            m.wireframe = isWireframe;
            const isMetalMat = isMetalObj || (m.metalness !== undefined && m.metalness > 0.5);
            if (m.envMapIntensity !== undefined) {
              m.envMapIntensity = isPatinatedObj ? 0.85 : (isMetalMat ? 1.25 : 0.48);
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

    renderer.shadowMap.needsUpdate = true;
    requestRender();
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

    const finalBox = new THREE.Box3().setFromObject(wrapper);
    modelCenter = finalBox.getCenter(new THREE.Vector3());
    const sphere = finalBox.getBoundingSphere(new THREE.Sphere());
    modelRadius = Math.max(0.08, sphere.radius);

    requestRender();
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
  renderer.shadowMap.needsUpdate = true;
  requestRender();
}

async function setDisplayMode(mode, { forceReload = false, updateUrl = true } = {}) {
  if (!currentObject) return;
  if (!forceReload && displayMode === mode && (mode === 'mesh' ? cachedMeshGroup : cachedPointCloudGroup)) {
    updateModeUI();
    return;
  }
  const gen = loadGeneration;
  displayMode = mode;
  updateModeUI();
  if (updateUrl) {
    syncUrlState('replace');
  }

  try {
    if (mode === 'mesh') {
      await ensureMeshLoaded(currentObject, gen);
    } else {
      await ensurePointCloudLoaded(currentObject, gen);
    }
    if (gen !== loadGeneration) return;
    updateModeUI();
    if (displayMode === mode) {
      hideOverlay();
    }
  } catch (err) {
    if (gen !== loadGeneration) return;
    console.error('Błąd ładowania reprezentacji 3D:', err);
    showError(
      'Nie udało się wczytać reprezentacji 3D',
      err?.message || 'Sprawdź połączenie z siecią lub uruchom aplikację przez serwer HTTP.',
      {
        canRetry: true,
        canFallbackMesh: mode === 'pointcloud' && Boolean(cachedMeshGroup),
        context: mode
      }
    );
  }
}

modeMeshBtn.addEventListener('click', () => setDisplayMode('mesh'));
modeCloudBtn.addEventListener('click', () => setDisplayMode('pointcloud'));

async function loadObject(obj, { pushHistory = true, targetMode = 'mesh', updateUrl = true } = {}) {
  const gen = ++loadGeneration;
  currentObject = obj;
  currentIndex = Math.max(0, catalogData.objects.findIndex((o) => o.slug === obj.slug));

  if (objectSelect && objectSelect.value !== String(currentIndex)) {
    objectSelect.value = String(currentIndex);
  }

  populateSidebar(obj, currentIndex, catalogData.objects.length);
  clearRuler();
  clearSceneModels();
  displayMode = targetMode === 'pointcloud' ? 'pointcloud' : 'mesh';
  updateModeUI();

  if (updateUrl) {
    syncUrlState(pushHistory ? 'push' : 'replace');
  }

  try {
    const loaded =
      displayMode === 'pointcloud'
        ? await ensurePointCloudLoaded(obj, gen)
        : await ensureMeshLoaded(obj, gen);
    if (gen !== loadGeneration || !loaded) return;
    updateModeUI();
    setCameraView('reset');
    hideOverlay();
  } catch (err) {
    if (gen !== loadGeneration) return;
    console.error('Błąd ładowania danych 3D:', err);
    showError(
      'Nie udało się wczytać obiektu 3D',
      err?.message || 'Sprawdź połączenie z siecią lub uruchom aplikację przez serwer HTTP.',
      { canRetry: true, canFallbackMesh: false, context: displayMode }
    );
  }
}

function selectObjectBySlug(slug, options = {}) {
  const obj = findObjectByKey(slug);
  if (!obj) return;
  if (currentObject && currentObject.slug === obj.slug && !options.force) return;
  loadObject(obj, options);
}

function stepObject(delta) {
  if (!catalogData?.objects?.length) return;
  const total = catalogData.objects.length;
  const nextIdx = (currentIndex + delta + total) % total;
  loadObject(catalogData.objects[nextIdx], { pushHistory: true, targetMode: displayMode });
}

prevObjectBtn.addEventListener('click', () => stepObject(-1));
nextObjectBtn.addEventListener('click', () => stepObject(1));

window.addEventListener('popstate', () => {
  if (!catalogData?.objects?.length) return;
  const { objKey, mode, tab } = readUrlState();
  const targetObj = findObjectByKey(objKey) || catalogData.objects[0];
  activateTab(tab, { focusButton: false, updateUrl: false });

  if (currentObject && targetObj.slug === currentObject.slug) {
    if (displayMode !== mode) {
      setDisplayMode(mode, { updateUrl: false });
    }
  } else {
    loadObject(targetObj, { pushHistory: false, targetMode: mode, updateUrl: false });
  }
});

// --- Online / Offline Detection ---
function updateOfflineBanner() {
  if (offlineBanner) {
    offlineBanner.classList.toggle('hidden', navigator.onLine !== false);
  }
}
window.addEventListener('online', updateOfflineBanner);
window.addEventListener('offline', updateOfflineBanner);
updateOfflineBanner();

// --- Initialization ---
async function init() {
  showLoading('Wczytywanie katalogu…', 'Pobieranie listy obiektów muzealnych…');
  try {
    const res = await fetch(`objects.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    catalogData = await res.json();

    if (catalogData.collectionTitle) {
      document.getElementById('collectionTitle').textContent = catalogData.collectionTitle;
    }

    const objects = catalogData.objects || [];
    objectSelect.innerHTML = '';
    objects.forEach((obj, idx) => {
      const opt = document.createElement('option');
      opt.value = String(idx);
      opt.textContent = `${obj.id} — ${obj.title}`;
      objectSelect.appendChild(opt);
    });

    objectSelect.onchange = (e) => {
      const idx = parseInt(e.target.value, 10) || 0;
      if (objects[idx]) {
        loadObject(objects[idx], { pushHistory: true, targetMode: displayMode });
      }
    };

    if (objects.length === 0) {
      catalogCounter.textContent = '0 / 0';
      showError(
        'Katalog nie zawiera obiektów',
        'Plik objects.json został wczytany, lecz lista eksponatów jest pusta.',
        { canRetry: true, canFallbackMesh: false, context: 'init' }
      );
      return;
    }

    const { objKey, mode, tab } = readUrlState();
    const initialObj = findObjectByKey(objKey) || objects[0];
    activateTab(tab, { focusButton: false, updateUrl: false });

    resizeRenderer();
    await loadObject(initialObj, {
      pushHistory: false,
      targetMode: mode,
      updateUrl: Boolean(objKey || mode !== 'mesh' || tab !== 'specs')
    });
  } catch (err) {
    console.error('Błąd ładowania objects.json:', err);
    showError(
      'Błąd konfiguracji katalogu',
      `Nie można wczytać objects.json (${err.message}).`,
      { canRetry: true, canFallbackMesh: false, context: 'init' }
    );
  }
}

init();
