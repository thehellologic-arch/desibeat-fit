// Serverless Phone Remote Controller for DesiBeat Fit TV Mode (PeerJS WebRTC + BroadcastChannel)
(() => {
  const TRACKS = window.DESIBEAT_TRACKS;
  let roomCode = null;
  let peer = null;
  let peerConn = null;
  let broadcastChannel = null;
  let currentBpm = 128;

  const el = {
    connPill: document.getElementById('connPill'),
    connectCard: document.getElementById('connectCard'),
    roomCodeInput: document.getElementById('roomCodeInput'),
    connectBtn: document.getElementById('connectBtn'),
    connectMsg: document.getElementById('connectMsg'),
    remoteControls: document.getElementById('remoteControls'),
    rTrackTitle: document.getElementById('rTrackTitle'),
    rMoveName: document.getElementById('rMoveName'),
    rMoveHindi: document.getElementById('rMoveHindi'),
    rTimer: document.getElementById('rTimer'),
    rPrevBtn: document.getElementById('rPrevBtn'),
    rPlayBtn: document.getElementById('rPlayBtn'),
    rNextBtn: document.getElementById('rNextBtn'),
    rDurGroup: document.getElementById('rDurGroup'),
    rViewGroup: document.getElementById('rViewGroup'),
    rBpmDown: document.getElementById('rBpmDown'),
    rBpmUp: document.getElementById('rBpmUp'),
    rBpmVal: document.getElementById('rBpmVal'),
    rTrackList: document.getElementById('rTrackList'),
    rYtInput: document.getElementById('rYtInput'),
    rYtSendBtn: document.getElementById('rYtSendBtn')
  };

  function renderTrackList(activeTrackId) {
    el.rTrackList.innerHTML = '';
    TRACKS.forEach((track) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `track-btn${track.id === activeTrackId ? ' active' : ''}`;
      btn.innerHTML = `
        <div>
          <div style="font-size:0.9rem;font-weight:800;">${track.hindiTitle}</div>
          <div style="font-size:0.74rem;color:#5f697b;">${track.title}</div>
        </div>
        <span style="font-size:0.75rem;font-weight:800;color:#d99506;">${track.bpm} BPM</span>
      `;
      btn.addEventListener('click', () => sendCmd('selectTrack', track.id));
      el.rTrackList.appendChild(btn);
    });
  }

  function applyTvState(st) {
    if (!st) return;
    currentBpm = st.bpm || 128;
    el.rTrackTitle.textContent = st.trackTitle || 'DesiBeat Fit';
    el.rMoveName.textContent = st.moveName || 'Ready';
    el.rMoveHindi.textContent = st.moveHindi || '';
    el.rTimer.textContent = String(st.timeLeft ?? 30).padStart(2, '0');
    el.rPlayBtn.textContent = st.isPlaying ? '⏸ Pause' : '▶ Play';
    el.rBpmVal.textContent = `${currentBpm} BPM`;

    el.rDurGroup.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.sec) === Number(st.stepDuration));
    });
    el.rViewGroup.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('active', b.dataset.view === st.viewMode);
    });
    renderTrackList(st.trackId);
  }

  function markConnected(code) {
    roomCode = code;
    el.connPill.textContent = `Connected • ${roomCode}`;
    el.connPill.classList.add('live');
    el.connectCard.classList.add('hidden');
    el.remoteControls.classList.remove('hidden');
  }

  function sendCmd(type, value = null) {
    if (!roomCode) return;
    const payload = { type: 'command', cmd: { type, value } };
    if (peerConn && peerConn.open) {
      try { peerConn.send(payload); } catch (_) {}
    }
    if (broadcastChannel) {
      try { broadcastChannel.postMessage(payload); } catch (_) {}
    }
  }

  function connectToRoom(code) {
    const clean = String(code || '').trim();
    if (!clean) return;
    roomCode = clean;
    el.connectMsg.textContent = 'TV से कनेक्ट हो रहा है...';

    // 1. Same-browser BroadcastChannel support (instant multi-tab connection)
    if ('BroadcastChannel' in window) {
      try {
        if (broadcastChannel) broadcastChannel.close();
        broadcastChannel = new BroadcastChannel(`desibeat-fit-${clean}`);
        broadcastChannel.onmessage = (evt) => {
          if (evt.data && evt.data.type === 'state') {
            markConnected(clean);
            applyTvState(evt.data.state);
          }
        };
        broadcastChannel.postMessage({ type: 'hello' });
      } catch (_) {}
    }

    // 2. Cross-device WebRTC connection via PeerJS (Phone -> Smart TV over internet)
    connectPeer(clean, 0);
  }

  function connectPeer(code, attempt) {
    if (typeof window.Peer !== 'function') {
      if (attempt < 15) {
        setTimeout(() => connectPeer(code, attempt + 1), 350);
      } else {
        el.connectMsg.textContent = 'कनेक्शन लोड नहीं हुआ — कृपया पेज रिफ्रेश करें।';
      }
      return;
    }

    try {
      if (peer) peer.destroy();
      peer = new window.Peer();
      peer.on('open', () => {
        const conn = peer.connect(`desibeat-fit-tv-${code}`, { reliable: true });
        peerConn = conn;
        conn.on('open', () => {
          markConnected(code);
          conn.send({ type: 'hello' });
        });
        conn.on('data', (msg) => {
          if (msg && msg.type === 'state') {
            markConnected(code);
            applyTvState(msg.state);
          }
        });
        conn.on('close', () => {
          el.connPill.textContent = 'Disconnected';
          el.connPill.classList.remove('live');
        });
      });
      peer.on('error', () => {
        el.connectMsg.textContent = '❌ TV कोड नहीं मिला। TV स्क्रीन पर TV Mode या QR खुला रखें और फिर कोशिश करें।';
      });
    } catch (_) {
      el.connectMsg.textContent = 'कनेक्शन में दिक्कत आई, दोबारा कोशिश करें।';
    }
  }

  el.connectBtn.addEventListener('click', () => connectToRoom(el.roomCodeInput.value));
  el.roomCodeInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') connectToRoom(el.roomCodeInput.value);
  });

  el.rPlayBtn.addEventListener('click', () => sendCmd('togglePlay'));
  el.rPrevBtn.addEventListener('click', () => sendCmd('prev'));
  el.rNextBtn.addEventListener('click', () => sendCmd('next'));

  el.rDurGroup.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) sendCmd('setDuration', Number(b.dataset.sec));
  });

  el.rViewGroup.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) sendCmd('setViewMode', b.dataset.view);
  });

  el.rBpmDown.addEventListener('click', () => sendCmd('setBpm', currentBpm - 4));
  el.rBpmUp.addEventListener('click', () => sendCmd('setBpm', currentBpm + 4));

  el.rYtSendBtn.addEventListener('click', () => {
    const val = el.rYtInput.value.trim();
    if (!val) return;
    sendCmd('loadYouTube', val);
    el.rYtInput.value = '';
  });

  renderTrackList('kajal-vibe');

  const params = new URLSearchParams(window.location.search);
  const initialRoom = params.get('room');
  if (initialRoom) {
    el.roomCodeInput.value = initialRoom;
    connectToRoom(initialRoom);
  }
})();
