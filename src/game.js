const $ = (id) => document.getElementById(id);

const START = { lat: 4.6957, lng: -74.0300 };
const COS_LAT = Math.cos(START.lat * Math.PI / 180);
const SAVE_KEY = 'bogota-drive-save-v1';
const MAP_KEY = 'bogota-drive-google-maps-key';

const missions = [
  { title: 'Parada en Santa Bárbara', description: 'Llega al punto de encuentro en Hacienda Santa Bárbara.', lat: 4.6974, lng: -74.0337, reward: 250, xp: 35 },
  { title: 'Paquete para Unicentro', description: 'Cruza el barrio y completa esta entrega en Unicentro.', lat: 4.7022, lng: -74.0429, reward: 400, xp: 50 },
  { title: 'Encuentro en El Country', description: 'Visita el parque y recoge la siguiente recompensa.', lat: 4.7054, lng: -74.0454, reward: 550, xp: 65 },
  { title: 'Ruta hacia el norte', description: 'Termina la ruta llegando al punto de encuentro de la ciudad.', lat: 4.6768, lng: -74.0488, reward: 800, xp: 90 }
];

let state = loadSave();
let map = null;
let playerMarker = null;
let missionMarkers = [];
let googleMapsReady = false;
let gameRunning = false;
let isPaused = false;
let soundEnabled = true;
let audioContext = null;
let lastFrame = 0;
let toastTimer = null;
let lastMapPan = 0;
let keys = { up: false, down: false, left: false, right: false, boost: false };
let canvas = $('cityCanvas');
let ctx = canvas.getContext('2d');
let vehicleHeading = 0;

function loadSave() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    return {
      x: Number(saved.x) || 0,
      y: Number(saved.y) || 0,
      cash: Number(saved.cash) || 0,
      xp: Number(saved.xp) || 0,
      completed: Number(saved.completed) || 0,
      boost: Number.isFinite(saved.boost) ? saved.boost : 100
    };
  } catch {
    return { x: 0, y: 0, cash: 0, xp: 0, completed: 0, boost: 100 };
  }
}

function saveGame() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  $('saveStatus').textContent = 'PROGRESO GUARDADO';
}

function worldToLatLng(x, y) {
  return { lat: START.lat + y / 111320, lng: START.lng + x / (111320 * COS_LAT) };
}

function latLngToWorld(lat, lng) {
  return {
    x: (lng - START.lng) * 111320 * COS_LAT,
    y: (lat - START.lat) * 111320
  };
}

function currentMission() {
  return missions[Math.min(state.completed, missions.length - 1)] || null;
}

function missionWorld(mission) {
  return latLngToWorld(mission.lat, mission.lng);
}

function distanceToMission() {
  const mission = currentMission();
  if (!mission) return 0;
  const target = missionWorld(mission);
  return Math.hypot(target.x - state.x, target.y - state.y);
}

function formatMoney(amount) {
  return '$ ' + Math.round(amount).toLocaleString('es-CO');
}

function updateUI() {
  const level = Math.floor(state.xp / 100) + 1;
  const xpIntoLevel = state.xp % 100;
  $('cashValue').textContent = formatMoney(state.cash);
  $('levelValue').textContent = String(level);
  $('xpValue').textContent = `${xpIntoLevel} / 100 XP`;
  $('xpBar').style.width = `${xpIntoLevel}%`;
  $('boostBar').style.width = `${state.boost}%`;
  $('missionsDone').textContent = `${Math.min(state.completed, missions.length)} / ${missions.length}`;
  [...$('missionPips').children].forEach((pip, index) => {
    pip.className = index < state.completed ? 'done' : index === state.completed ? 'active' : '';
  });
  const mission = currentMission();
  if (mission) {
    $('missionTitle').textContent = mission.title;
    $('missionDescription').textContent = mission.description;
    $('missionReward').textContent = `+${formatMoney(mission.reward)}`;
    $('missionIndex').textContent = `${String(state.completed + 1).padStart(2, '0')} / 04`;
    const distance = distanceToMission();
    $('missionDistance').textContent = distance >= 1000 ? `${(distance / 1000).toFixed(1)} KM DE DISTANCIA` : `${Math.round(distance)} M DE DISTANCIA`;
  } else {
    $('missionTitle').textContent = 'Distrito explorado';
    $('missionDescription').textContent = 'Has completado las misiones de esta primera ruta. ¡Buen recorrido!';
    $('missionReward').textContent = 'RUTA COMPLETA';
    $('missionIndex').textContent = '04 / 04';
    $('missionDistance').textContent = 'TODOS LOS OBJETIVOS LISTOS';
  }
}

function showToast(message) {
  const el = $('toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawFallbackMap();
}

function drawFallbackMap() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#dce4dc';
  ctx.fillRect(0, 0, width, height);
  const scale = Math.min(1.0, Math.max(.55, width / 1000));
  const pxPerMeter = .20 * scale;
  const centerX = width / 2;
  const centerY = height / 2;
  const offsetX = -state.x * pxPerMeter;
  const offsetY = state.y * pxPerMeter;

  ctx.fillStyle = '#cbd8c8';
  for (let gx = -1200; gx <= 1200; gx += 540) {
    for (let gy = -1200; gy <= 1200; gy += 530) {
      const bx = centerX + (gx + offsetX / pxPerMeter) * pxPerMeter;
      const by = centerY + (-gy + offsetY / pxPerMeter) * pxPerMeter;
      ctx.fillRect(bx + 14, by + 14, 46 * scale, 38 * scale);
    }
  }

  ctx.strokeStyle = '#f8faf6';
  ctx.lineWidth = 27 * scale;
  for (let x = -1800; x <= 1800; x += 270) {
    const screenX = centerX + (x - state.x) * pxPerMeter;
    ctx.beginPath(); ctx.moveTo(screenX, 0); ctx.lineTo(screenX, height); ctx.stroke();
  }
  for (let y = -1800; y <= 1800; y += 270) {
    const screenY = centerY - (y - state.y) * pxPerMeter;
    ctx.beginPath(); ctx.moveTo(0, screenY); ctx.lineTo(width, screenY); ctx.stroke();
  }
  ctx.strokeStyle = '#c1cdc3';
  ctx.lineWidth = 1;
  for (let x = -1800; x <= 1800; x += 270) {
    const screenX = centerX + (x - state.x) * pxPerMeter;
    ctx.beginPath(); ctx.moveTo(screenX, 0); ctx.lineTo(screenX, height); ctx.stroke();
  }
  for (let y = -1800; y <= 1800; y += 270) {
    const screenY = centerY - (y - state.y) * pxPerMeter;
    ctx.beginPath(); ctx.moveTo(0, screenY); ctx.lineTo(width, screenY); ctx.stroke();
  }

  const parks = [
    { x: -360, y: 280, w: 165, h: 115, name: 'HACIENDA SANTA BÁRBARA' },
    { x: 790, y: 480, w: 220, h: 140, name: 'PARQUE EL COUNTRY' },
    { x: 1250, y: -1850, w: 280, h: 210, name: 'PARQUE DE LA 93' }
  ];
  parks.forEach((park) => {
    const sx = centerX + (park.x - state.x) * pxPerMeter;
    const sy = centerY - (park.y - state.y) * pxPerMeter;
    ctx.fillStyle = '#b6d1ad';
    ctx.fillRect(sx - park.w * pxPerMeter / 2, sy - park.h * pxPerMeter / 2, park.w * pxPerMeter, park.h * pxPerMeter);
    ctx.fillStyle = 'rgba(45,84,54,.65)';
    ctx.font = `700 ${Math.max(7, 8 * scale)}px DM Sans`;
    ctx.fillText(park.name, sx - 36 * scale, sy);
  });

  const mission = currentMission();
  if (mission) {
    const target = missionWorld(mission);
    const mx = centerX + (target.x - state.x) * pxPerMeter;
    const my = centerY - (target.y - state.y) * pxPerMeter;
    if (mx > -40 && mx < width + 40 && my > -40 && my < height + 40) {
      ctx.beginPath(); ctx.arc(mx, my, 13, 0, Math.PI * 2); ctx.fillStyle = '#14222a'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = '#c9f45a'; ctx.stroke();
      ctx.fillStyle = '#c9f45a'; ctx.font = '800 11px DM Sans'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', mx, my + 1);
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    }
  }
  ctx.fillStyle = 'rgba(36,58,44,.5)';
  ctx.font = '800 10px DM Sans';
  ctx.fillText('USAQUÉN · BOGOTÁ D.C.', 22, height - 24);
  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate(vehicleHeading);
  ctx.fillStyle = '#142019'; ctx.beginPath(); ctx.roundRect(-9, -16, 18, 32, 5); ctx.fill();
  ctx.fillStyle = '#c9f45a'; ctx.fillRect(-6, -10, 12, 13);
  ctx.fillStyle = '#dce6eb'; ctx.fillRect(-6, 6, 12, 5);
  ctx.restore();
}

function createMapMarker(content, className, label) {
  const element = document.createElement('div');
  element.className = className;
  element.textContent = content;
  element.setAttribute('aria-label', label);
  return element;
}

async function connectGoogleMaps(key) {
  if (!key || key.trim().length < 8) {
    showToast('La clave parece incompleta. Seguimos en mapa local.');
    return;
  }
  $('mapStatus').textContent = 'Conectando con Google Maps…';
  $('mapStatus').style.color = '#263c31';
  try {
    if (!window.google?.maps) {
      await new Promise((resolve, reject) => {
        const existing = document.querySelector('script[data-google-maps]');
        if (existing) { existing.addEventListener('load', resolve, { once: true }); existing.addEventListener('error', reject, { once: true }); return; }
        window.initBogotaGoogleMaps = resolve;
        const script = document.createElement('script');
        script.dataset.googleMaps = 'true';
        script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key.trim())}&v=weekly&callback=initBogotaGoogleMaps`;
        script.async = true;
        script.onerror = () => reject(new Error('No se pudo cargar Google Maps. Revisa la clave y sus permisos.'));
        document.head.appendChild(script);
      });
    }
    if (!window.google?.maps) throw new Error('Google Maps no respondió. Comprueba la clave y vuelve a intentarlo.');
    const { Map } = await google.maps.importLibrary('maps');
    const { AdvancedMarkerElement } = await google.maps.importLibrary('marker');
    map = new Map($('map'), {
      center: worldToLatLng(state.x, state.y), zoom: 16,
      mapId: 'DEMO_MAP_ID',
      mapTypeControl: false, streetViewControl: false, fullscreenControl: false,
      clickableIcons: false, gestureHandling: 'greedy',
      styles: [
        { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'simplified' }] },
        { featureType: 'transit', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] }
      ]
    });
    const car = createMapMarker('▲', 'car-marker', 'Tu vehículo');
    playerMarker = new AdvancedMarkerElement({ map, position: worldToLatLng(state.x, state.y), content: car, title: 'Tu vehículo' });
    missionMarkers = missions.map((m, index) => {
      const markerContent = createMapMarker(String(index + 1), 'mission-marker', `Misión ${index + 1}`);
      return new AdvancedMarkerElement({ map, position: { lat: m.lat, lng: m.lng }, content: markerContent, title: m.title });
    });
    $('cityCanvas').style.display = 'none';
    $('map').style.display = 'block';
    googleMapsReady = true;
    $('mapModeLabel').textContent = 'GOOGLE MAPS';
    $('mapStatus').textContent = 'Google Maps conectado · vista real de Bogotá';
    $('mapStatus').style.color = '#263c31';
    $('settingsModal').classList.add('hidden');
    showToast('Mapa de Google conectado. ¡A recorrer Bogotá!');
    updateUI();
  } catch (error) {
    console.error(error);
    $('mapStatus').textContent = 'No se pudo conectar Google Maps. Puedes jugar con el mapa local.';
    $('mapModeLabel').textContent = 'MAPA LOCAL';
    $('cityCanvas').style.display = 'block';
    $('map').style.display = 'none';
    googleMapsReady = false;
    showToast(error.message || 'Error al conectar el mapa.');
  }
}

function updateMapPosition(force = false) {
  if (!googleMapsReady || !playerMarker || !map) return;
  const position = worldToLatLng(state.x, state.y);
  playerMarker.position = position;
  const now = performance.now();
  if (force || now - lastMapPan > 250) {
    map.panTo(position);
    lastMapPan = now;
  }
  const carElement = playerMarker.content;
  if (carElement) carElement.style.setProperty('--angle', `${vehicleHeading * 180 / Math.PI}deg`);
}

function playTone(freq = 540, duration = .09) {
  if (!soundEnabled) return;
  try {
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = 'sine'; oscillator.frequency.value = freq;
    gain.gain.setValueAtTime(.045, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + duration);
    oscillator.connect(gain); gain.connect(audioContext.destination);
    oscillator.start(); oscillator.stop(audioContext.currentTime + duration);
  } catch { /* El sonido es opcional; el juego sigue funcionando. */ }
}

function completeMission() {
  const mission = currentMission();
  if (!mission) return;
  state.cash += mission.reward;
  state.xp += mission.xp;
  state.completed += 1;
  saveGame(); updateUI();
  $('completeTitle').textContent = state.completed === missions.length ? 'Ruta completada.' : 'Buen recorrido.';
  $('completeText').textContent = `Ganaste ${formatMoney(mission.reward)} y ${mission.xp} XP. ${state.completed === missions.length ? 'Has terminado la primera ruta de Bogotá Drive.' : 'Tu siguiente encargo ya está listo.'}`;
  $('completeModal').classList.remove('hidden');
  gameRunning = false;
  playTone(760, .2);
}

function startGame() {
  $('mainMenu').classList.add('hidden');
  $('pauseMenu').classList.add('hidden');
  $('settingsModal').classList.add('hidden');
  $('completeModal').classList.add('hidden');
  gameRunning = true; isPaused = false;
  lastFrame = performance.now();
  $('pauseBtn').textContent = 'Ⅱ';
  updateUI();
  if (googleMapsReady) updateMapPosition(true); else drawFallbackMap();
  showToast('¡Listo! Sigue el marcador para tu primera misión.');
}

function pauseGame() {
  if (!gameRunning) return;
  gameRunning = false; isPaused = true;
  $('pauseMenu').classList.remove('hidden');
  $('pauseBtn').textContent = '▶';
}

function setKey(key, value) { keys[key] = value; }

function updateGame(dt) {
  if (!gameRunning) return;
  const boostActive = keys.boost && state.boost > 0;
  const speed = boostActive ? 33 : 19;
  const direction = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
  const turn = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (direction !== 0) {
    vehicleHeading += turn * 2.5 * dt;
    const dx = Math.sin(vehicleHeading) * direction * speed * dt;
    const dy = Math.cos(vehicleHeading) * direction * speed * dt;
    state.x += dx; state.y += dy;
    if (googleMapsReady) updateMapPosition(); else drawFallbackMap();
  } else if (turn !== 0) {
    vehicleHeading += turn * 2.5 * dt;
    if (!googleMapsReady) drawFallbackMap();
  }
  if (boostActive && direction !== 0) state.boost = Math.max(0, state.boost - 34 * dt);
  else state.boost = Math.min(100, state.boost + 13 * dt);
  $('speedValue').textContent = String(Math.round(direction === 0 ? 0 : speed * 3.6));
  if (!googleMapsReady && (Math.abs(state.x) > 0 || Math.abs(state.y) > 0)) drawFallbackMap();
  if (distanceToMission() < 90 && currentMission()) completeMission();
  updateUI();
  if (Math.random() < .005) saveGame();
}

function loop(timestamp) {
  const dt = Math.min((timestamp - lastFrame) / 1000 || 0, .05);
  lastFrame = timestamp;
  updateGame(dt);
  requestAnimationFrame(loop);
}

function openSettings() {
  $('mapsKeyInput').value = localStorage.getItem(MAP_KEY) || '';
  $('settingsModal').classList.remove('hidden');
}

$('startBtn').addEventListener('click', startGame);
$('settingsBtn').addEventListener('click', openSettings);
$('bottomSettingsBtn').addEventListener('click', openSettings);
$('closeSettingsBtn').addEventListener('click', () => $('settingsModal').classList.add('hidden'));
$('saveMapsKeyBtn').addEventListener('click', () => {
  const key = $('mapsKeyInput').value.trim();
  if (!key) { showToast('Pega primero la clave de Google Maps.'); return; }
  localStorage.setItem(MAP_KEY, key);
  connectGoogleMaps(key);
});
$('clearMapsKeyBtn').addEventListener('click', () => {
  localStorage.removeItem(MAP_KEY);
  googleMapsReady = false; map = null; playerMarker = null;
  $('map').style.display = 'none'; $('cityCanvas').style.display = 'block';
  $('mapModeLabel').textContent = 'MAPA LOCAL';
  $('mapStatus').textContent = 'Modo de mapa local · puedes jugar sin configurar Google Maps';
  $('settingsModal').classList.add('hidden');
  drawFallbackMap(); showToast('Mapa local activado.');
});
$('pauseBtn').addEventListener('click', () => { if (gameRunning) pauseGame(); else if (isPaused) startGame(); });
$('resumeBtn').addEventListener('click', startGame);
$('backToMenuBtn').addEventListener('click', () => {
  $('pauseMenu').classList.add('hidden'); $('mainMenu').classList.remove('hidden');
  isPaused = false; gameRunning = false; saveGame();
});
$('recenterBtn').addEventListener('click', () => { if (googleMapsReady) updateMapPosition(true); else drawFallbackMap(); showToast('Vehículo centrado.'); });
$('soundBtn').addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  $('soundBtn').textContent = soundEnabled ? '♫' : '♪̸';
  showToast(soundEnabled ? 'Sonido activado.' : 'Sonido desactivado.');
  if (soundEnabled) playTone();
});
$('nextMissionBtn').addEventListener('click', () => {
  $('completeModal').classList.add('hidden');
  if (state.completed >= missions.length) {
    $('mainMenu').classList.remove('hidden');
    showToast('Primera ruta completada. Próximamente: más barrios.');
  } else startGame();
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  const mapping = { w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right', shift: 'boost' };
  if (mapping[key]) { event.preventDefault(); setKey(mapping[key], true); }
  if (key === 'escape' && gameRunning) pauseGame();
});
window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  const mapping = { w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right', shift: 'boost' };
  if (mapping[key]) setKey(mapping[key], false);
});
window.addEventListener('blur', () => { keys = { up: false, down: false, left: false, right: false, boost: false }; });
document.querySelectorAll('.touch-key,.boost-button').forEach((button) => {
  const key = button.dataset.key;
  const down = (event) => { event.preventDefault(); setKey(key, true); button.setPointerCapture?.(event.pointerId); };
  const up = (event) => { event.preventDefault(); setKey(key, false); };
  button.addEventListener('pointerdown', down);
  button.addEventListener('pointerup', up);
  button.addEventListener('pointercancel', up);
  button.addEventListener('lostpointercapture', up);
  button.addEventListener('contextmenu', (event) => event.preventDefault());
});
window.addEventListener('resize', resizeCanvas);
window.addEventListener('beforeunload', saveGame);

resizeCanvas();
updateUI();
if (localStorage.getItem(MAP_KEY)) connectGoogleMaps(localStorage.getItem(MAP_KEY));
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('No se pudo registrar el modo instalable:', err)));
}
requestAnimationFrame((timestamp) => { lastFrame = timestamp; requestAnimationFrame(loop); });
