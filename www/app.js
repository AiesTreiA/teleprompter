/**
 * Teleprompter Pro - Core Application Logic
 * Clean, modern vanilla JavaScript optimized for iOS Safari.
 */

// ==========================================================================
// 1. STATE MANAGEMENT
// ==========================================================================
const state = {
  scripts: [],
  currentScriptId: null,
  isRecording: false,
  isScrolling: false,
  scrollSpeed: 5,         // Scale 1 to 20
  fontSize: 32,          // In pixels
  cameraOpacity: 80,     // In percentage
  recordAudio: true,
  
  // Media items
  stream: null,
  mediaRecorder: null,
  recordedChunks: [],
  recordedBlob: null,
  recordedBlobUrl: null,
  
  // Animation & Timer handles
  scrollPosition: 0,
  animationFrameId: null,
  timerInterval: null,
  timerSeconds: 0,
  countdownInterval: null
};

// Default scripts to populate on first load
const DEFAULT_SCRIPTS = [
  {
    id: 'script-default-1',
    title: 'Guion de Bienvenida 🎥',
    text: '¡Hola! Bienvenido a Teleprompter Pro. Esta es una aplicación web de teleprompter premium diseñada especialmente para grabarte con tu iPhone. \n\nPuedes ajustar el tamaño de la letra con el control deslizante, cambiar la velocidad del texto para que se adapte a tu ritmo de habla natural, e incluso controlar el brillo de la cámara de fondo para verificar tu encuadre.\n\nPara pausar o reanudar el texto mientras grabas, solo debes tocar la pantalla. Inténtalo ahora y graba tu primer video profesional de forma sencilla y directa. ¡Tú tienes el control!',
    date: new Date().toLocaleDateString('es-ES')
  },
  {
    id: 'script-default-2',
    title: 'Prueba de Velocidad ⏱️',
    text: 'Uno. Dos. Tres. Cuatro. Cinco. \n\nEste texto es ideal para calibrar la velocidad de lectura de tu teleprompter. \n\nRecuerda colocar tu mirada cerca de la cámara frontal (indicada por la guía verde con flechas arriba en la pantalla) para dar la impresión de que estás mirando directamente a tu audiencia.\n\nUna velocidad entre 4 y 7 suele ser óptima para la mayoría de los presentadores. Ajusta el control y encuentra tu ritmo ideal.',
    date: new Date().toLocaleDateString('es-ES')
  }
];

// ==========================================================================
// 2. DOM ELEMENTS
// ==========================================================================
const DOM = {
  // Views
  viewScripts: document.getElementById('view-scripts'),
  viewPrompter: document.getElementById('view-prompter'),
  viewPreview: document.getElementById('view-preview'),
  
  // Script Manager
  scriptsList: document.getElementById('scripts-list'),
  btnAddScript: document.getElementById('btn-add-script'),
  scriptDrawer: document.getElementById('script-editor-drawer'),
  drawerOverlay: document.getElementById('drawer-overlay'),
  drawerTitle: document.getElementById('drawer-title'),
  scriptTitleInput: document.getElementById('script-title'),
  scriptTextInput: document.getElementById('script-text'),
  btnSaveScript: document.getElementById('btn-save-script'),
  btnDeleteScript: document.getElementById('btn-delete-script'),
  btnCloseDrawer: document.getElementById('btn-close-drawer'),
  
  // Prompter Setup
  cameraPreview: document.getElementById('camera-preview'),
  recDot: document.getElementById('rec-dot'),
  recordingTimer: document.getElementById('recording-timer'),
  prompterScrollContent: document.getElementById('prompter-scroll-content'),
  prompterViewport: document.getElementById('prompter-viewport'),
  tapTriggerOverlay: document.getElementById('tap-trigger-overlay'),
  
  // Floating Controls
  btnExitPrompter: document.getElementById('btn-exit-prompter'),
  btnToggleSettings: document.getElementById('btn-toggle-settings'),
  settingsPanel: document.getElementById('settings-panel'),
  btnRecord: document.getElementById('btn-record'),
  btnPlayScroll: document.getElementById('btn-play-scroll'),
  btnRestartScroll: document.getElementById('btn-restart-scroll'),
  
  // Settings Inputs
  sliderFontSize: document.getElementById('slider-font-size'),
  valFontSize: document.getElementById('val-font-size'),
  sliderSpeed: document.getElementById('slider-speed'),
  valSpeed: document.getElementById('val-speed'),
  sliderCameraOpacity: document.getElementById('slider-camera-opacity'),
  valCameraOpacity: document.getElementById('val-camera-opacity'),
  checkMic: document.getElementById('check-mic'),
  
  // Countdown
  countdownOverlay: document.getElementById('countdown-overlay'),
  countdownText: document.getElementById('countdown-text'),
  
  // Icons in controls
  iconPlay: document.getElementById('icon-play'),
  iconPause: document.getElementById('icon-pause'),
  
  // Video Preview
  recordedVideo: document.getElementById('recorded-video'),
  btnDownloadVideo: document.getElementById('btn-download-video'),
  btnDiscardVideo: document.getElementById('btn-discard-video'),
  btnBackToScripts: document.getElementById('btn-back-to-scripts')
};

// ==========================================================================
// 3. INITIALIZATION & ROUTING
// ==========================================================================
window.addEventListener('DOMContentLoaded', () => {
  loadScripts();
  setupEventListeners();
  initSettingsUI();
  showView('view-scripts');
});

function showView(viewId) {
  // Hide all views
  [DOM.viewScripts, DOM.viewPrompter, DOM.viewPreview].forEach(view => {
    view.classList.remove('active');
  });
  
  // Show target view
  const targetView = document.getElementById(viewId);
  if (targetView) targetView.classList.add('active');
  
  // View change side-effects
  if (viewId !== 'view-prompter') {
    cleanupPrompterState();
  }
}

// Clean up camera streams, intervals, animation frames when leaving prompter
function cleanupPrompterState() {
  stopCamera();
  stopScroll();
  stopRecordingTimer();
  clearInterval(state.countdownInterval);
  state.countdownInterval = null;
  DOM.countdownOverlay.classList.add('hide');
  
  state.isRecording = false;
  state.isScrolling = false;
  
  DOM.btnRecord.classList.remove('recording');
  DOM.recDot.classList.add('hide');
  DOM.recordingTimer.classList.add('hide');
  DOM.iconPlay.classList.remove('hide');
  DOM.iconPause.classList.add('hide');
  
  state.scrollPosition = 0;
  DOM.prompterScrollContent.style.transform = `translateY(0px)`;
}

// ==========================================================================
// 4. EVENT LISTENERS
// ==========================================================================
function setupEventListeners() {
  // View Navigation
  DOM.btnExitPrompter.addEventListener('click', () => showView('view-scripts'));
  DOM.btnBackToScripts.addEventListener('click', () => showView('view-scripts'));
  
  // Scripts Manager Drawer Trigger
  DOM.btnAddScript.addEventListener('click', () => openDrawer());
  DOM.btnCloseDrawer.addEventListener('click', () => closeDrawer());
  DOM.drawerOverlay.addEventListener('click', () => closeDrawer());
  DOM.btnSaveScript.addEventListener('click', () => saveCurrentScript());
  DOM.btnDeleteScript.addEventListener('click', () => deleteCurrentScript());
  
  // Prompter Controls
  DOM.btnToggleSettings.addEventListener('click', toggleSettingsPanel);
  DOM.btnPlayScroll.addEventListener('click', toggleScroll);
  DOM.btnRestartScroll.addEventListener('click', restartScroll);
  DOM.btnRecord.addEventListener('click', toggleRecording);
  
  // Screen Tap Overlay (Toggle Play/Pause)
  DOM.tapTriggerOverlay.addEventListener('click', () => {
    if (!state.isRecording && DOM.countdownOverlay.classList.contains('hide')) {
      toggleScroll();
    } else if (state.isRecording) {
      toggleScroll();
    }
  });
  
  // Settings Inputs
  DOM.sliderFontSize.addEventListener('input', (e) => {
    const val = e.target.value;
    state.fontSize = parseInt(val);
    DOM.valFontSize.textContent = `${val}px`;
    DOM.prompterScrollContent.style.fontSize = `${val}px`;
  });
  
  DOM.sliderSpeed.addEventListener('input', (e) => {
    const val = e.target.value;
    state.scrollSpeed = parseInt(val);
    DOM.valSpeed.textContent = val;
  });
  
  DOM.sliderCameraOpacity.addEventListener('input', (e) => {
    const val = e.target.value;
    state.cameraOpacity = parseInt(val);
    DOM.valCameraOpacity.textContent = `${val}%`;
    DOM.cameraPreview.style.opacity = val / 100;
  });
  
  DOM.checkMic.addEventListener('change', (e) => {
    state.recordAudio = e.target.checked;
  });
  
  // Video Preview Actions
  DOM.btnDownloadVideo.addEventListener('click', downloadVideo);
  DOM.btnDiscardVideo.addEventListener('click', () => {
    if (confirm('¿Estás seguro de que quieres descartar esta grabación?')) {
      // Return to prompter view for current script
      startPrompter(state.currentScriptId);
    }
  });
}

function initSettingsUI() {
  DOM.valFontSize.textContent = `${state.fontSize}px`;
  DOM.sliderFontSize.value = state.fontSize;
  DOM.prompterScrollContent.style.fontSize = `${state.fontSize}px`;
  
  DOM.valSpeed.textContent = state.scrollSpeed;
  DOM.sliderSpeed.value = state.scrollSpeed;
  
  DOM.valCameraOpacity.textContent = `${state.cameraOpacity}%`;
  DOM.sliderCameraOpacity.value = state.cameraOpacity;
  DOM.cameraPreview.style.opacity = state.cameraOpacity / 100;
  
  DOM.checkMic.checked = state.recordAudio;
}

// ==========================================================================
// 5. SCRIPTS CONTROLLER (CRUD)
// ==========================================================================
function loadScripts() {
  const localData = localStorage.getItem('teleprompter_scripts');
  if (localData) {
    state.scripts = JSON.parse(localData);
  } else {
    // Inject default templates on first launch
    state.scripts = [...DEFAULT_SCRIPTS];
    saveToLocalStorage();
  }
  renderScripts();
}

function saveToLocalStorage() {
  localStorage.setItem('teleprompter_scripts', JSON.stringify(state.scripts));
}

function renderScripts() {
  DOM.scriptsList.innerHTML = '';
  
  if (state.scripts.length === 0) {
    DOM.scriptsList.innerHTML = `
      <div class="empty-state">
        <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
        <h3>No tienes guiones creados</h3>
        <p>Toca el botón "+" arriba para redactar tu primer texto.</p>
      </div>
    `;
    return;
  }
  
  state.scripts.forEach(script => {
    const card = document.createElement('div');
    card.className = 'script-card';
    
    // Create card markup
    card.innerHTML = `
      <div>
        <h2 class="script-card-title">${escapeHTML(script.title)}</h2>
        <p class="script-card-excerpt">${escapeHTML(script.text)}</p>
      </div>
      <div class="script-card-footer">
        <span class="script-card-date">${script.date}</span>
        <button class="btn-card-action" data-edit-id="${script.id}">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="margin-right:4px;"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
          Editar
        </button>
      </div>
    `;
    
    // Add Click listener to card (Opens Prompter)
    card.addEventListener('click', (e) => {
      // Prevent opening prompter if tapping "Editar" button
      if (e.target.closest('.btn-card-action')) return;
      startPrompter(script.id);
    });
    
    // Add Click listener to Edit Button
    const editBtn = card.querySelector('.btn-card-action');
    editBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openDrawer(script.id);
    });
    
    DOM.scriptsList.appendChild(card);
  });
}

// Drawer animation & setup
function openDrawer(scriptId = null) {
  state.currentScriptId = scriptId;
  
  if (scriptId) {
    // Edit existing script
    const script = state.scripts.find(s => s.id === scriptId);
    if (script) {
      DOM.drawerTitle.textContent = 'Editar Guion';
      DOM.scriptTitleInput.value = script.title;
      DOM.scriptTextInput.value = script.text;
      DOM.btnDeleteScript.classList.remove('hide');
    }
  } else {
    // New script setup
    DOM.drawerTitle.textContent = 'Nuevo Guion';
    DOM.scriptTitleInput.value = '';
    DOM.scriptTextInput.value = '';
    DOM.btnDeleteScript.classList.add('hide');
  }
  
  DOM.drawerOverlay.classList.add('open');
  DOM.scriptDrawer.classList.add('open');
  DOM.scriptTitleInput.focus();
}

function closeDrawer() {
  DOM.drawerOverlay.classList.remove('open');
  DOM.scriptDrawer.classList.remove('open');
  DOM.scriptTitleInput.blur();
  DOM.scriptTextInput.blur();
}

function saveCurrentScript() {
  const title = DOM.scriptTitleInput.value.trim() || 'Guion sin título';
  const text = DOM.scriptTextInput.value.trim();
  
  if (!text) {
    alert('Por favor escribe un texto para el guion.');
    return;
  }
  
  if (state.currentScriptId) {
    // Update existing
    const script = state.scripts.find(s => s.id === state.currentScriptId);
    if (script) {
      script.title = title;
      script.text = text;
      script.date = new Date().toLocaleDateString('es-ES');
    }
  } else {
    // Add new
    const newScript = {
      id: 'script-' + Date.now(),
      title: title,
      text: text,
      date: new Date().toLocaleDateString('es-ES')
    };
    state.scripts.unshift(newScript);
  }
  
  saveToLocalStorage();
  renderScripts();
  closeDrawer();
}

function deleteCurrentScript() {
  if (state.currentScriptId && confirm('¿Estás seguro de que deseas eliminar este guion?')) {
    state.scripts = state.scripts.filter(s => s.id !== state.currentScriptId);
    saveToLocalStorage();
    renderScripts();
    closeDrawer();
  }
}

// Helper to escape HTML tags
function escapeHTML(str) {
  return str.replace(/[&<>'"]/g, 
    tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
  );
}

// ==========================================================================
// 6. CAMERA STREAM & HARDWARE
// ==========================================================================
async function initCamera() {
  if (state.stream) return true; // Already initialized
  
  const constraints = {
    video: {
      facingMode: 'user', // Front camera
      width: { ideal: 1280 },
      height: { ideal: 720 },
      frameRate: { ideal: 30 }
    },
    audio: state.recordAudio
  };
  
  try {
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    state.stream = stream;
    DOM.cameraPreview.srcObject = stream;
    return true;
  } catch (err) {
    console.error('Error al acceder a la cámara o micrófono:', err);
    
    // If request with audio failed, try video-only as a fallback
    if (constraints.audio) {
      try {
        console.warn('Fallo cámara con audio, intentando cámara sola...');
        constraints.audio = false;
        const videoStream = await navigator.mediaDevices.getUserMedia(constraints);
        state.stream = videoStream;
        DOM.cameraPreview.srcObject = videoStream;
        alert('Cámara activada sin audio. Por favor verifica los permisos de micrófono.');
        DOM.checkMic.checked = false;
        state.recordAudio = false;
        return true;
      } catch (videoErr) {
        console.error('Error al inicializar cámara sin audio:', videoErr);
      }
    }
    
    alert('No se pudo acceder a la cámara. Habilita los permisos de cámara y micrófono en la configuración de Safari/iOS.');
    return false;
  }
}

function stopCamera() {
  if (state.stream) {
    state.stream.getTracks().forEach(track => track.stop());
    state.stream = null;
  }
  DOM.cameraPreview.srcObject = null;
}

// ==========================================================================
// 7. TELEPROMPTER SCROLL MOTOR (requestAnimationFrame)
// ==========================================================================
function startPrompter(scriptId) {
  state.currentScriptId = scriptId;
  const script = state.scripts.find(s => s.id === scriptId);
  if (!script) return;
  
  // Inject script paragraphs styled with linebreaks
  const formattedHtml = script.text.split('\n').map(p => {
    return p.trim() ? `<p>${escapeHTML(p)}</p>` : `<br>`;
  }).join('');
  
  DOM.prompterScrollContent.innerHTML = formattedHtml;
  
  // Transition to Prompter View
  showView('view-prompter');
  
  // Trigger Camera immediately
  initCamera();
}

function toggleScroll() {
  if (state.isScrolling) {
    stopScroll();
  } else {
    startScroll();
  }
}

function startScroll() {
  if (state.isScrolling) return;
  state.isScrolling = true;
  
  // Update Buttons
  DOM.iconPlay.classList.add('hide');
  DOM.iconPause.classList.remove('hide');
  
  // Run loop
  function tick() {
    if (!state.isScrolling) return;
    
    // Speed factor: scrollSpeed from 1 to 20 translates to actual pixels per frame.
    // Scale speed division for readable scrolling rates.
    const delta = (state.scrollSpeed / 10) * 0.95;
    state.scrollPosition += delta;
    
    // Height limits check
    const contentHeight = DOM.prompterScrollContent.offsetHeight;
    const viewportHeight = DOM.prompterViewport.offsetHeight;
    const maxScroll = contentHeight - (viewportHeight * 0.25);
    
    if (state.scrollPosition >= maxScroll) {
      stopScroll();
      state.scrollPosition = maxScroll;
    }
    
    DOM.prompterScrollContent.style.transform = `translateY(-${state.scrollPosition}px)`;
    state.animationFrameId = requestAnimationFrame(tick);
  }
  
  state.animationFrameId = requestAnimationFrame(tick);
}

function stopScroll() {
  state.isScrolling = false;
  if (state.animationFrameId) {
    cancelAnimationFrame(state.animationFrameId);
    state.animationFrameId = null;
  }
  
  DOM.iconPlay.classList.remove('hide');
  DOM.iconPause.classList.add('hide');
}

function restartScroll() {
  stopScroll();
  state.scrollPosition = 0;
  DOM.prompterScrollContent.style.transform = `translateY(0px)`;
}

// Toggle Settings Panel
function toggleSettingsPanel() {
  DOM.settingsPanel.classList.toggle('open');
}

// ==========================================================================
// 8. RECORDING MODULE (MediaRecorder)
// ==========================================================================
async function toggleRecording() {
  if (state.isRecording) {
    // STOP RECORDING
    stopRecording();
  } else {
    // START RECORDING (With Countdown)
    // First, verify camera is initialized
    const cameraActive = await initCamera();
    if (!cameraActive) return;
    
    // Collapse settings drawer if open
    DOM.settingsPanel.classList.remove('open');
    
    // Start 3-second countdown
    runCountdown(3, () => {
      startRecording();
    });
  }
}

function runCountdown(seconds, callback) {
  DOM.countdownOverlay.classList.remove('hide');
  DOM.countdownText.textContent = seconds;
  
  let current = seconds;
  
  state.countdownInterval = setInterval(() => {
    current--;
    if (current > 0) {
      DOM.countdownText.textContent = current;
    } else {
      clearInterval(state.countdownInterval);
      state.countdownInterval = null;
      DOM.countdownOverlay.classList.add('hide');
      callback();
    }
  }, 1000);
}

function startRecording() {
  state.recordedChunks = [];
  
  // Detect Mime Types support
  let options = {};
  if (MediaRecorder.isTypeSupported('video/mp4;codecs=h264')) {
    options = { mimeType: 'video/mp4;codecs=h264' };
  } else if (MediaRecorder.isTypeSupported('video/mp4')) {
    options = { mimeType: 'video/mp4' };
  } else if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9')) {
    options = { mimeType: 'video/webm;codecs=vp9' };
  } else if (MediaRecorder.isTypeSupported('video/webm')) {
    options = { mimeType: 'video/webm' };
  } else {
    console.warn('Ningún MIME type de video común es explícitamente soportado, usando predeterminado.');
  }

  try {
    state.mediaRecorder = new MediaRecorder(state.stream, options);
  } catch (err) {
    console.error('Error al inicializar MediaRecorder:', err);
    alert('No se pudo iniciar la grabadora de video. Por favor reporta tu versión de iOS.');
    return;
  }
  
  state.mediaRecorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) {
      state.recordedChunks.push(e.data);
    }
  };
  
  state.mediaRecorder.onstop = () => {
    processRecording();
  };
  
  // Start Recorder
  state.mediaRecorder.start();
  state.isRecording = true;
  
  // UI Changes
  DOM.btnRecord.classList.add('recording');
  DOM.recDot.classList.remove('hide');
  DOM.recordingTimer.classList.remove('hide');
  
  // Start Timer
  startRecordingTimer();
  
  // Automatically Start Scrolling text
  restartScroll();
  setTimeout(() => {
    startScroll();
  }, 200);
}

function stopRecording() {
  if (state.mediaRecorder && state.isRecording) {
    state.mediaRecorder.stop();
  }
  
  state.isRecording = false;
  
  // UI Updates
  DOM.btnRecord.classList.remove('recording');
  DOM.recDot.classList.add('hide');
  DOM.recordingTimer.classList.add('hide');
  
  // Stop Timer
  stopRecordingTimer();
  
  // Stop scroll
  stopScroll();
}

function startRecordingTimer() {
  state.timerSeconds = 0;
  DOM.recordingTimer.textContent = '00:00';
  
  state.timerInterval = setInterval(() => {
    state.timerSeconds++;
    const minutes = Math.floor(state.timerSeconds / 60).toString().padStart(2, '0');
    const seconds = (state.timerSeconds % 60).toString().padStart(2, '0');
    DOM.recordingTimer.textContent = `${minutes}:${seconds}`;
  }, 1000);
}

function stopRecordingTimer() {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
}

function processRecording() {
  state.recordedBlob = new Blob(state.recordedChunks, { type: state.mediaRecorder.mimeType || 'video/mp4' });
  
  // Revoke previous URL to release memory
  if (state.recordedBlobUrl) {
    URL.revokeObjectURL(state.recordedBlobUrl);
  }
  
  state.recordedBlobUrl = URL.createObjectURL(state.recordedBlob);
  DOM.recordedVideo.src = state.recordedBlobUrl;
  
  // Switch to Preview View
  showView('view-preview');
  
  // Stop camera tracks to save battery and indicator lights
  stopCamera();
}

// ==========================================================================
// 9. EXPORT & ACTIONS
// ==========================================================================
function downloadVideo() {
  if (!state.recordedBlobUrl) return;
  
  const a = document.createElement('a');
  a.style.display = 'none';
  a.href = state.recordedBlobUrl;
  
  // File extension depending on Mime Type
  const mime = state.mediaRecorder.mimeType || '';
  const ext = mime.includes('webm') ? 'webm' : 'mp4';
  
  a.download = `teleprompter-${Date.now()}.${ext}`;
  document.body.appendChild(a);
  a.click();
  
  // Clean up
  setTimeout(() => {
    document.body.removeChild(a);
  }, 100);
}
