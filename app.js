import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js';
import {
  getFirestore,
  collection,
  addDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  serverTimestamp,
  Timestamp,
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';

// ⚠️ Firebase 콘솔에서 복사한 설정으로 교체하세요
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID",
};

const TEAMS = {
  samsung: { name: '삼성 라이온즈', color: '#074CA1' },
  lg:      { name: 'LG 트윈스',     color: '#C30452' },
  kia:     { name: 'KIA 타이거즈',  color: '#EA0029' },
  doosan:  { name: '두산 베어스',   color: '#1B1B4B' },
  hanwha:  { name: '한화 이글스',   color: '#E05A00' },
  ssg:     { name: 'SSG 랜더스',    color: '#CE0E2D' },
  nc:      { name: 'NC 다이노스',   color: '#315288' },
  lotte:   { name: '롯데 자이언츠', color: '#BE1022' },
  kiwoom:  { name: '키움 히어로즈', color: '#820024' },
  kt:      { name: 'KT 위즈',       color: '#2C2C2C' },
};

const ADJECTIVES = ['번개', '강철', '바람', '불꽃', '폭풍', '천둥', '벼락', '용맹', '날쌘', '무적'];
const POSITIONS  = ['타자', '투수', '포수', '유격수', '외야수', '1루수', '2루수', '3루수'];

function getOrCreateSession() {
  let nickname = sessionStorage.getItem('yh_nickname');
  let sessionId = sessionStorage.getItem('yh_session_id');
  if (!nickname) {
    const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
    const pos = POSITIONS[Math.floor(Math.random() * POSITIONS.length)];
    nickname = `${adj} ${pos}`;
    sessionStorage.setItem('yh_nickname', nickname);
  }
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    sessionStorage.setItem('yh_session_id', sessionId);
  }
  return { nickname, sessionId };
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(text));
  return div.innerHTML;
}

function linkify(text) {
  return escapeHtml(text).replace(
    /(https?:\/\/[^\s]+)/g,
    '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>'
  );
}

function formatTime(timestamp) {
  if (!timestamp) return '';
  return timestamp.toDate().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
}

function renderMessage(docId, data, sessionId) {
  const isMine = data.sessionId === sessionId;

  const msgEl = document.createElement('div');
  msgEl.className = `msg ${isMine ? 'mine' : 'other'}`;
  msgEl.id = `msg-${docId}`;

  const metaEl = document.createElement('div');
  metaEl.className = 'msg-meta';
  metaEl.textContent = isMine
    ? `나 • ${formatTime(data.timestamp)}`
    : `${data.nickname} • ${formatTime(data.timestamp)}`;

  const bubbleEl = document.createElement('div');
  bubbleEl.className = 'msg-bubble';
  bubbleEl.innerHTML = linkify(data.text);

  msgEl.appendChild(metaEl);
  msgEl.appendChild(bubbleEl);
  return msgEl;
}

// ── Init ──

const params = new URLSearchParams(location.search);
const teamId = params.get('team');

if (!teamId || !TEAMS[teamId]) {
  location.href = 'index.html';
  throw new Error('invalid team');
}

const team = TEAMS[teamId];
const { nickname, sessionId } = getOrCreateSession();

document.documentElement.style.setProperty('--team-color', team.color);
document.getElementById('teamName').textContent = team.name;
document.getElementById('backBtn').addEventListener('click', () => { location.href = 'index.html'; });
document.title = `${team.name} • 야구야-호`;

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const messagesEl = document.getElementById('messages');
const emptyState = document.getElementById('emptyState');
const msgInput = document.getElementById('msgInput');
const sendBtn = document.getElementById('sendBtn');

// ── Real-time listener ──

const q = query(
  collection(db, 'rooms', teamId, 'messages'),
  where('timestamp', '>', Timestamp.fromDate(new Date(Date.now() - 60 * 60 * 1000))),
  orderBy('timestamp', 'asc')
);

onSnapshot(q, (snapshot) => {
  snapshot.docChanges().forEach((change) => {
    if (change.type === 'added') {
      emptyState.style.display = 'none';
      messagesEl.appendChild(renderMessage(change.doc.id, change.doc.data(), sessionId));
    }
    if (change.type === 'removed') {
      document.getElementById(`msg-${change.doc.id}`)?.remove();
      if (messagesEl.querySelectorAll('.msg').length === 0) {
        emptyState.style.display = 'block';
      }
    }
  });

  messagesEl.scrollTop = messagesEl.scrollHeight;
});

// ── Send ──

async function sendMessage() {
  const text = msgInput.value.trim();
  if (!text) return;

  msgInput.value = '';
  sendBtn.disabled = true;

  try {
    await addDoc(collection(db, 'rooms', teamId, 'messages'), {
      nickname,
      sessionId,
      text,
      timestamp: serverTimestamp(),
      expireAt: Timestamp.fromDate(new Date(Date.now() + 60 * 60 * 1000)),
    });
  } catch (e) {
    console.error('전송 실패:', e);
    msgInput.value = text;
  } finally {
    sendBtn.disabled = false;
    msgInput.focus();
  }
}

sendBtn.addEventListener('click', sendMessage);
msgInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});
