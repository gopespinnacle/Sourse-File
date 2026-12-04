// GPA WebRTC - local camera and microphone device selection
const video = document.getElementById('localVideo');
const overlay = document.getElementById('videoOverlay');
const statusText = document.getElementById('deviceStatus');
const cameraSelect = document.getElementById('cameraSelect');
const micSelect = document.getElementById('micSelect');
const deviceMessage = document.getElementById('deviceMessage');

let localStream = null;
let micEnabled = true;
let cameraEnabled = true;
let elapsed = 0;

setInterval(() => {
  elapsed++;
  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(elapsed % 60).padStart(2, '0');
  const timer = document.getElementById('timer');
  if (timer) timer.textContent = `${mm}:${ss}`;
}, 1000);

function showDeviceMessage(message, isError = false) {
  deviceMessage.textContent = message;
  deviceMessage.classList.toggle('error', isError);
}

async function loadDevices() {
  const devices = await navigator.mediaDevices.enumerateDevices();
  const cameras = devices.filter(device => device.kind === 'videoinput');
  const microphones = devices.filter(device => device.kind === 'audioinput');
  const selectedCamera = cameraSelect.value;
  const selectedMic = micSelect.value;

  cameraSelect.innerHTML = '';
  micSelect.innerHTML = '';

  cameras.forEach((device, index) => {
    const option = document.createElement('option');
    option.value = device.deviceId;
    option.textContent = device.label || `Camera ${index + 1}`;
    cameraSelect.appendChild(option);
  });

  microphones.forEach((device, index) => {
    const option = document.createElement('option');
    option.value = device.deviceId;
    option.textContent = device.label || `Microphone ${index + 1}`;
    micSelect.appendChild(option);
  });

  if (selectedCamera && cameras.some(d => d.deviceId === selectedCamera)) {
    cameraSelect.value = selectedCamera;
  }
  if (selectedMic && microphones.some(d => d.deviceId === selectedMic)) {
    micSelect.value = selectedMic;
  }

  if (!cameras.length) cameraSelect.innerHTML = '<option value="">No camera detected</option>';
  if (!microphones.length) micSelect.innerHTML = '<option value="">No microphone detected</option>';

  showDeviceMessage(`${cameras.length} camera(s) and ${microphones.length} microphone(s) detected. Choose your preferred devices.`);
}

function updateButtons() {
  const micButton = document.getElementById('mic');
  const cameraButton = document.getElementById('camera');

  micButton.classList.toggle('off', !micEnabled);
  micButton.querySelector('span:last-child').textContent = micEnabled ? 'Mic' : 'Mic Off';
  cameraButton.classList.toggle('off', !cameraEnabled);
  cameraButton.querySelector('span:last-child').textContent = cameraEnabled ? 'Camera' : 'Camera Off';

  if (localStream) {
    localStream.getAudioTracks().forEach(track => track.enabled = micEnabled);
    localStream.getVideoTracks().forEach(track => track.enabled = cameraEnabled);
  }
}

async function startLocalPreview() {
  if (!navigator.mediaDevices?.getUserMedia) {
    showDeviceMessage('Camera access is not supported in this browser/context. Use HTTPS.', true);
    return;
  }

  try {
    const constraints = {
      video: cameraSelect.value ? { deviceId: { exact: cameraSelect.value } } : true,
      audio: micSelect.value ? { deviceId: { exact: micSelect.value } } : true
    };

    const newStream = await navigator.mediaDevices.getUserMedia(constraints);

    if (localStream) localStream.getTracks().forEach(track => track.stop());
    localStream = newStream;
    video.srcObject = localStream;
    await video.play();

    cameraEnabled = true;
    micEnabled = true;
    video.classList.add('active');
    overlay.classList.add('hidden');
    updateButtons();

    // Device labels are exposed after the user grants permission.
    await loadDevices();
    statusText.textContent = 'Selected camera and microphone are active (local preview)';
    showDeviceMessage('Preview is active. You can change the camera or microphone using the selectors.');
  } catch (error) {
    statusText.textContent = `Device access failed: ${error.name}`;
    showDeviceMessage(`${error.name}: ${error.message}. Check browser permissions and whether another app is using this device.`, true);
    alert(`Could not start the selected camera/microphone.\n\n${error.message}`);
  }
}

async function stopLocalPreview() {
  if (localStream) localStream.getTracks().forEach(track => track.stop());
  localStream = null;
  video.srcObject = null;
  video.classList.remove('active');
  overlay.classList.remove('hidden');
  cameraEnabled = false;
  micEnabled = false;
  updateButtons();
  statusText.textContent = 'Camera & microphone stopped';
  showDeviceMessage('Preview stopped. Press Start Preview to reconnect.');
}

document.getElementById('startPreview').addEventListener('click', startLocalPreview);
document.getElementById('mic').addEventListener('click', () => {
  if (!localStream) return startLocalPreview();
  micEnabled = !micEnabled;
  updateButtons();
});
document.getElementById('camera').addEventListener('click', () => {
  if (!localStream) return startLocalPreview();
  cameraEnabled = !cameraEnabled;
  video.classList.toggle('active', cameraEnabled);
  overlay.classList.toggle('hidden', cameraEnabled);
  updateButtons();
});

cameraSelect.addEventListener('change', () => {
  if (localStream) startLocalPreview();
});
micSelect.addEventListener('change', () => {
  if (localStream) startLocalPreview();
});

document.getElementById('refreshDevices').addEventListener('click', () => {
  loadDevices().catch(error => showDeviceMessage(error.message, true));
});

document.getElementById('leave').addEventListener('click', stopLocalPreview);
document.getElementById('fullscreen').addEventListener('click', () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
  else document.exitFullscreen?.();
});

document.getElementById('participantsToggle').addEventListener('click', () => showPanel('people'));
document.getElementById('chatToggle').addEventListener('click', () => showPanel('chat'));
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => showPanel(tab.dataset.panel));
});

function showPanel(which) {
  document.getElementById('peoplePanel').classList.toggle('hidden', which !== 'people');
  document.getElementById('chatPanel').classList.toggle('hidden', which !== 'chat');
  document.querySelectorAll('.tab').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.panel === which);
  });
}

if (navigator.mediaDevices?.addEventListener) {
  navigator.mediaDevices.addEventListener('devicechange', () => {
    loadDevices().catch(() => {});
  });
}
