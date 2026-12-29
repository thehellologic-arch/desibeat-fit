// DesiBeat Fit Main Controller
// Coordinates Dual-Trainer Canvas, Web Audio Desi Beat Engine, YouTube IFrame Player,
// Workout Timers, Hindi/English Voice Coach, Keyboard/TV Remote controls, and SSE Phone-to-TV Pairing.

(() => {
  const MOVES = window.DESIBEAT_MOVES;
  const TRACKS = window.DESIBEAT_TRACKS;

  const canvas = document.getElementById('trainerCanvas');
  const studioCanvas = new window.TrainerStudioCanvas(canvas);
  const audio = new window.DesiBeatAudioEngine();

  // Application state
  const state = {
    trackIndex: 0,
    moveIndex: 0,
    stepDuration: 30,
    timeLeft: 30,
    isPlaying: false,
    viewMode: window.innerHeight > window.innerWidth * 1.1 ? 'high' : 'dual',
    audioSource: 'synth', // 'synth' | 'youtube' | 'local'
    voiceMode: 'beeps',   // 'beeps' (clean studio chimes) | 'en' | 'hi' | 'off'
    bpm: TRACKS[0].bpm,
    totalSecondsDone: 0,
    totalKcal: 0,
    tvMode: false,
    roomCode: null,
    remoteCount: 0,
    eventSource: null,
    ytVideoId: null,
    ytPlayer: null,
    ytApiReady: false,
    ytShowVideo: false,
    wakeLock: null
  };

  // DOM References
  const el = {
    hudTrackLabel: document.getElementById('hudTrackLabel'),
    hudTargetLabel: document.getElementById('hudTargetLabel'),
    hudMoveName: document.getElementById('hudMoveName'),
    hudMoveHindi: document.getElementById('hudMoveHindi'),
    workoutProgressFill: document.getElementById('workoutProgressFill'),
    workoutStepCounter: document.getElementById('workoutStepCounter'),
    hudNextName: document.getElementById('hudNextName'),
    hudKcal: document.getElementById('hudKcal'),
    timerRingWrap: document.getElementById('timerRingWrap'),
    timerFgCircle: document.getElementById('timerFgCircle'),
    timerDigits: document.getElementById('timerDigits'),
    beatDots: document.querySelectorAll('#beatDots .beat-dot'),
    hudBpmLabel: document.getElementById('hudBpmLabel'),
    hudCueBanner: document.getElementById('hudCueBanner'),
    hudCueText: document.getElementById('hudCueText'),
    hudBeatWord: document.getElementById('hudBeatWord'),
    stageOverlay: document.getElementById('stageOverlay'),
    overlayPlayBtn: document.getElementById('overlayPlayBtn'),
    overlaySubText: document.getElementById('overlaySubText'),
    playPauseBtn: document.getElementById('playPauseBtn'),
    prevStepBtn: document.getElementById('prevStepBtn'),
    nextStepBtn: document.getElementById('nextStepBtn'),
    restartBtn: document.getElementById('restartBtn'),
    durationToggle: document.getElementById('durationToggle'),
    viewModeToggle: document.getElementById('viewModeToggle'),
    audioSourceToggle: document.getElementById('audioSourceToggle'),
    bpmDownBtn: document.getElementById('bpmDownBtn'),
    bpmUpBtn: document.getElementById('bpmUpBtn'),
    tapTempoBtn: document.getElementById('tapTempoBtn'),
    voiceToggleBtn: document.getElementById('voiceToggleBtn'),
    muteBtn: document.getElementById('muteBtn'),
    fullscreenBtn: document.getElementById('fullscreenBtn'),
    tvModeBtn: document.getElementById('tvModeBtn'),
    exitTvModeBtn: document.getElementById('exitTvModeBtn'),
    openTvModalBtn: document.getElementById('openTvModalBtn'),
    closeTvModalBtn: document.getElementById('closeTvModalBtn'),
    tvModal: document.getElementById('tvModal'),
    qrBox: document.getElementById('qrBox'),
    modalRoomCode: document.getElementById('modalRoomCode'),
    stageRoomCode: document.getElementById('stageRoomCode'),
    stageTvBadge: document.getElementById('stageTvBadge'),
    pairingStatusText: document.getElementById('pairingStatusText'),
    copyRemoteUrlBtn: document.getElementById('copyRemoteUrlBtn'),
    openRemoteTabLink: document.getElementById('openRemoteTabLink'),
    remoteDot: document.getElementById('remoteDot'),
    tracksGrid: document.getElementById('tracksGrid'),
    routineStrip: document.getElementById('routineStrip'),
    totalDurationBadge: document.getElementById('totalDurationBadge'),
    ytUrlInput: document.getElementById('ytUrlInput'),
    loadYtBtn: document.getElementById('loadYtBtn'),
    ytPipDock: document.getElementById('ytPipDock'),
    closeYtBtn: document.getElementById('closeYtBtn'),
    stageCard: document.getElementById('stageCard'),
    localAudioInput: document.getElementById('localAudioInput'),
    localFileLabel: document.getElementById('localFileLabel'),
    summaryModal: document.getElementById('summaryModal'),
    statMinutes: document.getElementById('statMinutes'),
    statKcal: document.getElementById('statKcal'),
    statMoves: document.getElementById('statMoves'),
    playNextTrackBtn: document.getElementById('playNextTrackBtn'),
    replayTrackBtn: document.getElementById('replayTrackBtn'),
    closeSummaryBtn: document.getElementById('closeSummaryBtn'),
    toast: document.getElementById('toast')
  };

  const RING_CIRCUMFERENCE = 2 * Math.PI * 44; // 276.46
  let timerInterval = null;
  let toastTimeout = null;
  let controlsHideTimer = null;
  let tapTimestamps = [];
  let lastStateSyncTs = 0;

  function scheduleHideControls() {
    clearTimeout(controlsHideTimer);
    document.body.classList.remove('controls-hidden');
    if (state.tvMode && state.isPlaying) {
      controlsHideTimer = setTimeout(() => {
        if (state.tvMode && state.isPlaying) {
          document.body.classList.add('controls-hidden');
        }
      }, 3000);
    }
  }

  function currentTrack() {
    return TRACKS[state.trackIndex];
  }

  function currentMove() {
    const track = currentTrack();
    const moveKey = track.moves[state.moveIndex] || track.moves[0];
    return MOVES[moveKey];
  }

  function nextMove() {
    const track = currentTrack();
    if (state.moveIndex + 1 < track.moves.length) {
      return MOVES[track.moves[state.moveIndex + 1]];
    }
    return null;
  }

  function showToast(msg) {
    // Keep fullscreen screen 100% pure without floating toasts covering avatars
    if (state.tvMode && state.isPlaying) return;
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => el.toast.classList.remove('show'), 2400);
  }

  function updateUI() {
    const track = currentTrack();
    const move = currentMove();
    const upcoming = nextMove();

    el.hudTrackLabel.textContent = track.title;
    el.hudTargetLabel.textContent = move.target;
    el.hudMoveName.textContent = move.name;
    el.hudMoveHindi.textContent = move.hindi;
    if (el.hudCueText) {
      el.hudCueText.textContent = state.voiceMode === 'en' ? move.cueEn : move.cueHi;
    }
    if (el.hudBeatWord && move.beatSteps && !state.isPlaying) {
      el.hudBeatWord.textContent = move.beatSteps[0];
    }

    el.hudNextName.textContent = upcoming ? `${upcoming.name}` : 'Finish! 🎉';
    el.hudKcal.textContent = `🔥 ${Math.round(state.totalKcal)} kcal`;

    const pct = ((state.moveIndex + (1 - state.timeLeft / state.stepDuration)) / track.moves.length) * 100;
    el.workoutProgressFill.style.width = `${Math.max(4, Math.min(100, pct))}%`;
    el.workoutStepCounter.textContent = `${state.moveIndex + 1} / ${track.moves.length}`;

    // Circular countdown timer
    el.timerDigits.textContent = String(Math.max(0, state.timeLeft)).padStart(2, '0');
    const ratio = Math.max(0, Math.min(1, state.timeLeft / state.stepDuration));
    el.timerFgCircle.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - ratio));
    el.timerRingWrap.classList.toggle('warning', state.isPlaying && state.timeLeft <= 3 && state.timeLeft > 0);

    el.hudBpmLabel.textContent = `${state.bpm} BPM`;
    el.playPauseBtn.textContent = state.isPlaying ? '⏸' : '▶';
    el.stageOverlay.classList.toggle('hidden', state.isPlaying);
    el.overlaySubText.textContent = `${track.hindiTitle} • ${state.bpm} BPM • ${state.stepDuration}s per step`;

    // YouTube player stays completely hidden in background unless iOS needs initial unlock outside fullscreen
    const ytNeedsTap = state.audioSource === 'youtube' && Boolean(state.ytVideoId) && state.ytShowVideo && !state.tvMode;
    el.ytPipDock.classList.toggle('visible', ytNeedsTap);

    // Update trainer canvas move & mode
    studioCanvas.setMove(move.id);
    studioCanvas.setViewMode(state.viewMode);

    // Total duration badge
    const totalSec = track.moves.length * state.stepDuration;
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    el.totalDurationBadge.textContent = `कुल समय: ${mins}m ${secs > 0 ? secs + 's' : ''} • ${track.moves.length} Steps`;

    // Sync active buttons
    el.durationToggle.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.sec) === state.stepDuration);
    });
    el.viewModeToggle.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === state.viewMode);
    });
    el.audioSourceToggle.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.source === state.audioSource);
    });

    const voiceLabels = {
      beeps: '🔔 Chimes',
      en: '🗣️ EN Voice',
      hi: '🗣️ हिंदी Voice',
      off: '🔇 Mute Cue'
    };
    el.voiceToggleBtn.textContent = voiceLabels[state.voiceMode] || '🔔 Chimes';
    el.muteBtn.textContent = audio.muted ? '🔇' : '🔊';

    renderRoutineStrip();
    syncRoomStateThrottled();
  }

  function renderTracks() {
    el.tracksGrid.innerHTML = '';
    TRACKS.forEach((track, idx) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `track-card${idx === state.trackIndex ? ' active' : ''}`;
      const mins = Math.round((track.moves.length * state.stepDuration) / 60);
      card.innerHTML = `
        <div class="track-card-top">
          <span class="track-bpm-badge">${track.bpm} BPM</span>
          <span class="track-level">${track.level}</span>
        </div>
        <div class="track-title">${track.title}</div>
        <div class="track-hindi">${track.hindiTitle}</div>
        <div class="track-meta">
          <span>${track.artistTag}</span>
          <span>${mins} min</span>
        </div>
      `;
      card.addEventListener('click', () => selectTrack(idx, true));
      el.tracksGrid.appendChild(card);
    });
  }

  function renderRoutineStrip() {
    const track = currentTrack();
    el.routineStrip.innerHTML = '';
    track.moves.forEach((moveId, idx) => {
      const m = MOVES[moveId];
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'routine-step';
      if (idx === state.moveIndex) item.classList.add('current');
      else if (idx < state.moveIndex) item.classList.add('done');

      item.innerHTML = `
        <div class="routine-num">Step ${idx + 1} • ${state.stepDuration}s</div>
        <div class="routine-name">${m.name}</div>
        <div class="routine-hi">${m.hindi}</div>
      `;
      item.addEventListener('click', () => jumpToMove(idx));
      el.routineStrip.appendChild(item);
    });
  }

  function selectTrack(idx, autoStart = false) {
    if (idx < 0 || idx >= TRACKS.length) return;
    state.trackIndex = idx;
    const track = currentTrack();
    state.moveIndex = 0;
    state.timeLeft = state.stepDuration;
    state.bpm = track.bpm;
    state.totalSecondsDone = 0;
    state.totalKcal = 0;

    audio.setBpm(track.bpm);
    audio.setGroove(track.groove);
    audio.resetClock();

    renderTracks();
    updateUI();
    showToast(`🎵 ${track.hindiTitle} (${track.bpm} BPM)`);

    if (autoStart) {
      startWorkout(true);
    }
  }

  function jumpToMove(idx) {
    const track = currentTrack();
    if (idx < 0 || idx >= track.moves.length) return;
    state.moveIndex = idx;
    state.timeLeft = state.stepDuration;
    const move = currentMove();
    audio.speakCoach(move.hindi, move.name);
    updateUI();
  }

  function startWorkout(enterFullscreen = false) {
    if (enterFullscreen && !state.tvMode) {
      setTvMode(true, true);
    }
    if (state.isPlaying) {
      scheduleHideControls();
      return;
    }
    state.isPlaying = true;
    audio.setBpm(state.bpm);
    audio.setGroove(currentTrack().groove);
    audio.setAudioSource(state.audioSource);
    audio.start();

    if (state.audioSource === 'youtube' && state.ytPlayer && typeof state.ytPlayer.playVideo === 'function') {
      try { state.ytPlayer.playVideo(); } catch (_) {}
    }

    const move = currentMove();
    audio.speakCoach(move.hindi, move.name);
    requestWakeLock();

    clearInterval(timerInterval);
    timerInterval = setInterval(onTimerTick, 1000);
    updateUI();
    scheduleHideControls();
  }

  function pauseWorkout() {
    if (!state.isPlaying) return;
    state.isPlaying = false;
    audio.pause();
    clearInterval(timerInterval);
    timerInterval = null;

    if (state.audioSource === 'youtube' && state.ytPlayer && typeof state.ytPlayer.pauseVideo === 'function') {
      try { state.ytPlayer.pauseVideo(); } catch (_) {}
    }
    releaseWakeLock();
    clearTimeout(controlsHideTimer);
    document.body.classList.remove('controls-hidden');
    updateUI();
  }

  function togglePlay() {
    if (state.isPlaying) pauseWorkout();
    else startWorkout();
  }

  function restartWorkout() {
    pauseWorkout();
    state.moveIndex = 0;
    state.timeLeft = state.stepDuration;
    state.totalSecondsDone = 0;
    state.totalKcal = 0;
    audio.resetClock();
    if (state.audioSource === 'youtube' && state.ytPlayer && typeof state.ytPlayer.seekTo === 'function') {
      try { state.ytPlayer.seekTo(0, true); } catch (_) {}
    }
    updateUI();
  }

  function onTimerTick() {
    if (!state.isPlaying) return;
    const move = currentMove();
    state.totalSecondsDone += 1;
    state.totalKcal += move.kcalPerMin / 60;
    state.timeLeft -= 1;

    if (state.timeLeft === 10 && state.stepDuration >= 30) {
      audio.speakCoach('दस सेकंड बाकी', 'Ten seconds left');
    } else if (state.timeLeft <= 3 && state.timeLeft > 0) {
      audio.playCountdownBeep(false);
    } else if (state.timeLeft <= 0) {
      audio.playCountdownBeep(true);
      advanceStep();
      return;
    }

    updateUI();
  }

  function advanceStep() {
    const track = currentTrack();
    if (state.moveIndex + 1 < track.moves.length) {
      state.moveIndex += 1;
      state.timeLeft = state.stepDuration;
      const move = currentMove();
      audio.speakCoach(move.hindi, `Next: ${move.name}`);
      updateUI();
    } else {
      completeWorkout();
    }
  }

  function prevStep() {
    if (state.moveIndex > 0) {
      state.moveIndex -= 1;
      state.timeLeft = state.stepDuration;
      const move = currentMove();
      audio.speakCoach(move.hindi, move.name);
      updateUI();
    }
  }

  function completeWorkout() {
    pauseWorkout();
    const mins = Math.floor(state.totalSecondsDone / 60);
    const secs = state.totalSecondsDone % 60;
    el.statMinutes.textContent = `${mins}:${String(secs).padStart(2, '0')}`;
    el.statKcal.textContent = String(Math.max(12, Math.round(state.totalKcal)));
    el.statMoves.textContent = String(currentTrack().moves.length);
    el.summaryModal.classList.add('open');
    audio.speakCoach('शाबाश! वर्कआउट पूरा हुआ', 'Great job! Workout complete');
  }

  function setStepDuration(sec) {
    const val = [30, 45, 60].includes(Number(sec)) ? Number(sec) : 30;
    state.stepDuration = val;
    state.timeLeft = val;
    renderTracks();
    updateUI();
    showToast(`⏱️ Timer: ${val}s per step`);
  }

  function setViewMode(mode) {
    if (!['dual', 'high', 'low'].includes(mode)) return;
    state.viewMode = mode;
    updateUI();
  }

  function setBpm(newBpm) {
    const clamped = Math.max(85, Math.min(165, Math.round(Number(newBpm) || 128)));
    state.bpm = clamped;
    audio.setBpm(clamped);
    updateUI();
  }

  function handleTapTempo() {
    const now = performance.now();
    if (tapTimestamps.length > 0 && now - tapTimestamps[tapTimestamps.length - 1] > 2000) {
      tapTimestamps = [];
    }
    tapTimestamps.push(now);
    if (tapTimestamps.length > 6) tapTimestamps.shift();

    if (tapTimestamps.length >= 2) {
      let sum = 0;
      for (let i = 1; i < tapTimestamps.length; i++) {
        sum += tapTimestamps[i] - tapTimestamps[i - 1];
      }
      const avgMs = sum / (tapTimestamps.length - 1);
      const detectedBpm = Math.round(60000 / avgMs);
      if (detectedBpm >= 85 && detectedBpm <= 165) {
        setBpm(detectedBpm);
        showToast(`🥁 Beat Locked: ${detectedBpm} BPM!`);
      }
    } else {
      showToast('गाने की बीट पर 3-4 बार टैप करें...');
    }
  }

  function cycleVoiceMode() {
    const order = ['beeps', 'en', 'hi', 'off'];
    const next = order[(order.indexOf(state.voiceMode) + 1) % order.length];
    state.voiceMode = next;
    audio.setVoiceMode(next);
    updateUI();
  }

  // Audio Source Switching
  function setAudioSource(source) {
    if (!['synth', 'youtube', 'local'].includes(source)) return;
    state.audioSource = source;
    audio.setAudioSource(source);

    if (source === 'youtube') {
      if (!state.ytVideoId) {
        showToast('नीचे किसी भी हरियाणवी YouTube गाने का लिंक पेस्ट करें');
        el.ytUrlInput.focus();
      }
    } else {
      state.ytShowVideo = false;
      if (state.ytPlayer && typeof state.ytPlayer.pauseVideo === 'function') {
        try { state.ytPlayer.pauseVideo(); } catch (_) {}
      }
    }

    if (source === 'local' && !audio.localAudio.src) {
      showToast('नीचे से अपने फोन या लैपटॉप का MP3 चुनें');
    } else if (source === 'local' && state.isPlaying) {
      audio.localAudio.play().catch(() => {});
    }

    updateUI();
  }

  // YouTube IFrame Integration (Background Audio First — hides video automatically when playing!)
  function extractYouTubeId(input) {
    const raw = String(input || '').trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) return raw;
    try {
      const url = new URL(raw);
      if (url.hostname.includes('youtu.be')) {
        return url.pathname.replace('/', '').slice(0, 11);
      }
      if (url.searchParams.get('v')) {
        return url.searchParams.get('v').slice(0, 11);
      }
      const match = url.pathname.match(/\/(shorts|embed)\/([a-zA-Z0-9_-]{11})/);
      if (match) return match[2];
    } catch (_) {}
    return null;
  }

  function ensureYouTubeApi(callback) {
    if (window.YT && window.YT.Player) {
      state.ytApiReady = true;
      callback();
      return;
    }
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      state.ytApiReady = true;
      if (prevReady) prevReady();
      callback();
    };
    if (!document.getElementById('yt-iframe-api-script')) {
      const tag = document.createElement('script');
      tag.id = 'yt-iframe-api-script';
      tag.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(tag);
    }
  }

  function loadYouTubeSong(urlOrId) {
    const videoId = extractYouTubeId(urlOrId);
    if (!videoId) {
      showToast('कृपया सही YouTube वीडियो लिंक पेस्ट करें');
      return;
    }

    state.ytVideoId = videoId;
    state.audioSource = 'youtube';
    state.ytShowVideo = false; // Always hidden in background during fullscreen workout!
    audio.setAudioSource('youtube');

    // Enter Pure Fullscreen Mode immediately (music plays invisibly in background)
    setTvMode(true, true);
    startWorkout(false);

    ensureYouTubeApi(() => {
      if (state.ytPlayer && typeof state.ytPlayer.loadVideoById === 'function') {
        state.ytPlayer.loadVideoById(videoId);
        state.ytPlayer.playVideo();
      } else {
        state.ytPlayer = new window.YT.Player('ytPlayerMount', {
          width: '210',
          height: '118',
          videoId,
          playerVars: {
            autoplay: 1,
            playsinline: 1,
            rel: 0,
            modestbranding: 1
          },
          events: {
            onReady: (evt) => {
              try { evt.target.playVideo(); } catch (_) {}
              // On iOS Safari, if autoplay is blocked after 1.6s, briefly exit fullscreen to tap Play in setup box
              setTimeout(() => {
                if (!state.ytPlayer || typeof state.ytPlayer.getPlayerState !== 'function') return;
                const pState = state.ytPlayer.getPlayerState();
                if (state.audioSource === 'youtube' && pState !== 1 && pState !== 3) {
                  state.ytShowVideo = true;
                  setTvMode(false, true);
                  updateUI();
                  el.ytPipDock.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  showToast('▶ ऑडियो ऑन करने के लिए 1 बार YouTube Play दबाएं');
                }
              }, 1600);
            },
            onStateChange: (evt) => {
              // 1 === PLAYING: Immediately hide YouTube into background audio & go Pure Fullscreen!
              if (evt.data === 1) {
                state.ytShowVideo = false;
                if (!state.tvMode) {
                  setTvMode(true, true);
                }
                if (!state.isPlaying) {
                  startWorkout(false);
                }
                updateUI();
                scheduleHideControls();
              }
            },
            onError: () => {
              showToast('इस YouTube वीडियो पर embed बंद है — Desi Beats पर स्विच किया गया');
              setAudioSource('synth');
            }
          }
        });
      }
    });
    updateUI();
    scheduleHideControls();
  }

  // Pure Fullscreen Exercise & TV Mode
  function setTvMode(enabled, silent = false) {
    state.tvMode = Boolean(enabled);
    document.body.classList.toggle('tv-mode', state.tvMode);
    if (!state.tvMode) {
      document.body.classList.remove('controls-hidden');
      clearTimeout(controlsHideTimer);
    }
    el.exitTvModeBtn.style.display = state.tvMode ? 'inline-flex' : 'none';
    setTimeout(() => studioCanvas.resize(), 60);
    setTimeout(() => studioCanvas.resize(), 220);

    if (state.tvMode) {
      ensureRoomCreated();
      scheduleHideControls();
      if (!silent) {
        showToast('📺 Fullscreen Mode ऑन!');
      }
    }
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  async function requestWakeLock() {
    try {
      if ('wakeLock' in navigator && !state.wakeLock) {
        state.wakeLock = await navigator.wakeLock.request('screen');
      }
    } catch (_) {}
  }

  function releaseWakeLock() {
    if (state.wakeLock) {
      state.wakeLock.release().catch(() => {});
      state.wakeLock = null;
    }
  }

  // Real-Time TV <-> Phone Remote Pairing
  // Works 100% serverlessly on GitHub Pages via PeerJS WebRTC + BroadcastChannel,
  // and renders the QR code instantly offline via window.DesiQRCode!
  let peerInstance = null;
  const peerConnections = new Set();
  let broadcastChannel = null;

  function generateLocalCode() {
    return String(Math.floor(1000 + Math.random() * 9000));
  }

  function getCurrentSnapshot() {
    const move = currentMove();
    const track = currentTrack();
    return {
      isPlaying: state.isPlaying,
      trackId: track.id,
      trackTitle: track.hindiTitle,
      moveIndex: state.moveIndex,
      moveName: move.name,
      moveHindi: move.hindi,
      timeLeft: state.timeLeft,
      stepDuration: state.stepDuration,
      bpm: state.bpm,
      viewMode: state.viewMode,
      audioSource: state.audioSource,
      voiceMode: state.voiceMode
    };
  }

  async function ensureRoomCreated() {
    if (state.roomCode) {
      await renderPairingDetails();
      return state.roomCode;
    }

    // Generate instant 4-digit room code (works offline & on GitHub Pages)
    state.roomCode = generateLocalCode();
    await renderPairingDetails();

    // 1. Same-device / multi-tab BroadcastChannel bridge
    if ('BroadcastChannel' in window) {
      try {
        broadcastChannel = new BroadcastChannel(`desibeat-fit-${state.roomCode}`);
        broadcastChannel.onmessage = (evt) => {
          const msg = evt.data;
          if (!msg) return;
          if (msg.type === 'hello') {
            state.remoteCount = Math.max(state.remoteCount, 1);
            updatePresenceUI();
            broadcastChannel.postMessage({ type: 'state', state: getCurrentSnapshot() });
          } else if (msg.type === 'command' && msg.cmd) {
            handleRemoteCommand(msg.cmd);
          }
        };
      } catch (_) {}
    }

    // 2. Cross-device Phone <-> TV WebRTC pairing via PeerJS (works on GitHub Pages!)
    initPeerHost(state.roomCode);

    return state.roomCode;
  }

  function initPeerHost(code, attempt = 0) {
    if (typeof window.Peer !== 'function') {
      if (attempt < 15) {
        setTimeout(() => initPeerHost(code, attempt + 1), 350);
      }
      return;
    }
    if (peerInstance) return;
    try {
      const peerId = `desibeat-fit-tv-${code}`;
      peerInstance = new window.Peer(peerId);
      peerInstance.on('connection', (conn) => {
        peerConnections.add(conn);
        conn.on('open', () => {
          state.remoteCount = peerConnections.size;
          updatePresenceUI();
          showToast('📱 Phone Remote कनेक्ट हो गया!');
          el.tvModal.classList.remove('open');
          conn.send({ type: 'state', state: getCurrentSnapshot() });
        });
        conn.on('data', (msg) => {
          if (msg && msg.type === 'command' && msg.cmd) {
            handleRemoteCommand(msg.cmd);
          } else if (msg && msg.type === 'hello') {
            conn.send({ type: 'state', state: getCurrentSnapshot() });
          }
        });
        conn.on('close', () => {
          peerConnections.delete(conn);
          state.remoteCount = peerConnections.size;
          updatePresenceUI();
        });
      });
      peerInstance.on('error', () => {
        // Silently keep BroadcastChannel & manual controls functional
      });
    } catch (_) {}
  }

  function getRemoteUrl() {
    const base = new URL('./remote.html', window.location.href);
    base.searchParams.set('room', state.roomCode);
    return base.href;
  }

  async function renderPairingDetails() {
    if (!state.roomCode) return;
    const remoteUrl = getRemoteUrl();
    el.modalRoomCode.textContent = state.roomCode;
    el.stageRoomCode.textContent = state.roomCode;
    el.openRemoteTabLink.href = `./remote.html?room=${state.roomCode}`;

    if (window.DesiQRCode && typeof window.DesiQRCode.toString === 'function') {
      try {
        const svg = await window.DesiQRCode.toString(remoteUrl, {
          type: 'svg',
          margin: 1,
          width: 220,
          color: { dark: '#181C24', light: '#FFFFFF' }
        });
        el.qrBox.innerHTML = svg;
      } catch (_) {
        el.qrBox.innerHTML = `<span class="helper-note">Code: ${state.roomCode}</span>`;
      }
    } else {
      el.qrBox.innerHTML = `<span class="helper-note">Code: ${state.roomCode}</span>`;
    }
    updatePresenceUI();
  }

  function updatePresenceUI() {
    if (state.remoteCount > 0) {
      el.remoteDot.classList.add('live');
      el.pairingStatusText.textContent = `✅ ${state.remoteCount} Phone Remote कनेक्टेड है!`;
    } else {
      el.remoteDot.classList.remove('live');
      el.pairingStatusText.textContent = 'फोन के कैमरे से QR स्कैन करें या Remote लिंक खोलकर कोड डालें';
    }
  }

  function handleRemoteCommand(cmd) {
    switch (cmd.type) {
      case 'togglePlay': togglePlay(); break;
      case 'play': startWorkout(); break;
      case 'pause': pauseWorkout(); break;
      case 'next': advanceStep(); break;
      case 'prev': prevStep(); break;
      case 'restart': restartWorkout(); break;
      case 'selectTrack': {
        const idx = TRACKS.findIndex((t) => t.id === cmd.value);
        if (idx >= 0) selectTrack(idx, state.isPlaying);
        break;
      }
      case 'setDuration': setStepDuration(cmd.value); break;
      case 'setViewMode': setViewMode(cmd.value); break;
      case 'setBpm': setBpm(cmd.value); break;
      case 'loadYouTube': loadYouTubeSong(cmd.value); break;
      case 'setAudioSource': setAudioSource(cmd.value); break;
      case 'toggleVoice': cycleVoiceMode(); break;
      case 'toggleTvMode': setTvMode(!state.tvMode); break;
    }
    syncRoomStateNow();
  }

  function syncRoomStateThrottled() {
    if (!state.roomCode) return;
    const now = Date.now();
    if (now - lastStateSyncTs < 500) return;
    lastStateSyncTs = now;
    syncRoomStateNow();
  }

  function syncRoomStateNow() {
    if (!state.roomCode) return;
    const snapshot = getCurrentSnapshot();
    for (const conn of peerConnections) {
      if (conn.open) {
        try { conn.send({ type: 'state', state: snapshot }); } catch (_) {}
      }
    }
    if (broadcastChannel) {
      try { broadcastChannel.postMessage({ type: 'state', state: snapshot }); } catch (_) {}
    }
  }

  // Beat visual & live CC word callback
  audio.onBeat = (quarter) => {
    studioCanvas.triggerBeatPulse();
    el.beatDots.forEach((dot, idx) => {
      dot.classList.toggle('active', idx === quarter);
      dot.classList.toggle('accent-one', idx === 0 && quarter === 0);
    });
    const move = currentMove();
    if (el.hudBeatWord && move && move.beatSteps && move.beatSteps[quarter]) {
      el.hudBeatWord.textContent = move.beatSteps[quarter];
    }
  };

  // 60 FPS Animation Loop
  function animate() {
    const beatState = audio.getBeatState();
    studioCanvas.render(beatState, state.isPlaying);
    requestAnimationFrame(animate);
  }

  // Event Listeners
  el.overlayPlayBtn.addEventListener('click', () => startWorkout(true));
  el.playPauseBtn.addEventListener('click', togglePlay);
  el.prevStepBtn.addEventListener('click', prevStep);
  el.nextStepBtn.addEventListener('click', advanceStep);
  el.restartBtn.addEventListener('click', restartWorkout);

  el.durationToggle.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (btn) setStepDuration(Number(btn.dataset.sec));
  });

  el.viewModeToggle.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (btn) setViewMode(btn.dataset.view);
  });

  el.audioSourceToggle.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (btn) setAudioSource(btn.dataset.source);
  });

  el.bpmDownBtn.addEventListener('click', () => setBpm(state.bpm - 4));
  el.bpmUpBtn.addEventListener('click', () => setBpm(state.bpm + 4));
  el.tapTempoBtn.addEventListener('click', handleTapTempo);

  el.voiceToggleBtn.addEventListener('click', cycleVoiceMode);
  el.muteBtn.addEventListener('click', () => {
    audio.setMuted(!audio.muted);
    updateUI();
  });

  el.fullscreenBtn.addEventListener('click', () => {
    if (!state.tvMode) setTvMode(true, true);
    toggleFullscreen();
  });
  el.tvModeBtn.addEventListener('click', () => setTvMode(true));
  el.exitTvModeBtn.addEventListener('click', () => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
    setTvMode(false);
  });

  el.openTvModalBtn.addEventListener('click', async () => {
    el.tvModal.classList.add('open');
    await ensureRoomCreated();
  });
  el.stageTvBadge.addEventListener('click', async () => {
    el.tvModal.classList.add('open');
    await ensureRoomCreated();
  });
  el.closeTvModalBtn.addEventListener('click', () => el.tvModal.classList.remove('open'));
  el.tvModal.addEventListener('click', (e) => {
    if (e.target === el.tvModal) el.tvModal.classList.remove('open');
  });

  el.copyRemoteUrlBtn.addEventListener('click', async () => {
    if (!state.roomCode) return;
    try {
      await navigator.clipboard.writeText(getRemoteUrl());
      showToast('📋 Phone Remote लिंक कॉपी हो गया!');
    } catch (_) {
      showToast(getRemoteUrl());
    }
  });

  el.loadYtBtn.addEventListener('click', () => loadYouTubeSong(el.ytUrlInput.value));
  el.ytUrlInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') loadYouTubeSong(el.ytUrlInput.value);
  });
  // Hide setup box while keeping YouTube audio playing in background
  el.closeYtBtn.addEventListener('click', () => {
    state.ytShowVideo = false;
    setTvMode(true, true);
    updateUI();
  });

  // Tap anywhere on fullscreen stage to temporarily reveal controls, then auto-hide again
  el.stageCard.addEventListener('click', () => {
    if (state.tvMode && state.isPlaying) {
      if (document.body.classList.contains('controls-hidden')) {
        scheduleHideControls();
      } else {
        clearTimeout(controlsHideTimer);
        document.body.classList.add('controls-hidden');
      }
    }
  });

  document.querySelector('.controls-dock').addEventListener('click', () => {
    if (state.tvMode && state.isPlaying) {
      scheduleHideControls();
    }
  });

  el.localAudioInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const name = audio.loadLocalFile(file);
    el.localFileLabel.textContent = `🎵 ${name}`;
    state.audioSource = 'local';
    state.ytShowVideo = false;
    setTvMode(true, true);
    startWorkout(false);
    audio.localAudio.play().catch(() => {});
    updateUI();
    scheduleHideControls();
  });

  // Summary Modal Actions
  el.playNextTrackBtn.addEventListener('click', () => {
    el.summaryModal.classList.remove('open');
    selectTrack((state.trackIndex + 1) % TRACKS.length, true);
  });
  el.replayTrackBtn.addEventListener('click', () => {
    el.summaryModal.classList.remove('open');
    restartWorkout();
    startWorkout();
  });
  el.closeSummaryBtn.addEventListener('click', () => el.summaryModal.classList.remove('open'));

  // Keyboard & Smart TV D-Pad Shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.code === 'Space') {
      e.preventDefault();
      togglePlay();
    } else if (e.code === 'ArrowRight') {
      advanceStep();
    } else if (e.code === 'ArrowLeft') {
      prevStep();
    } else if (e.code === 'ArrowUp') {
      e.preventDefault();
      setBpm(state.bpm + 2);
    } else if (e.code === 'ArrowDown') {
      e.preventDefault();
      setBpm(state.bpm - 2);
    } else if (e.key === 'f' || e.key === 'F') {
      toggleFullscreen();
    } else if (e.key === 't' || e.key === 'T') {
      setTvMode(!state.tvMode);
    } else if (e.key === 'Escape' && state.tvMode) {
      setTvMode(false);
    }
  });

  // Initial Setup
  renderTracks();
  // Start on iconic sideSquatTap preview so the stage immediately resembles the user's photo!
  state.moveIndex = 1;
  updateUI();
  requestAnimationFrame(animate);

  // Auto-enter TV Mode if opened via /tv or ?mode=tv
  const params = new URLSearchParams(window.location.search);
  if (window.location.pathname === '/tv' || params.get('mode') === 'tv') {
    setTvMode(true);
  }
})();
