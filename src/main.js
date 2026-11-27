import './styles/main.css';
import {
  STORAGE_KEY,
  QUICK_TEMPLATES,
  VOICE_SIMULATION_PHRASES,
  GOOGLE_APPS_SCRIPT_CODE,
  PRIORITY_META,
  getDefaultDriveSyncConfig,
  getDefaultData,
} from './data/defaultData.js';
import {
  CLINICAL_SCORE_CATALOG,
  SCORE_SEVERITY_STYLES,
  createInitialScoreDraft,
  computeClinicalScore,
  renderScoreResultCard,
  renderScoreCalculatorBody,
} from './clinicalScores.js';
import {
  SPECIALTY_PRESETS,
  cloneSpecialtyPreset,
  normalizeTemplatesConfig,
} from './templatesStore.js';

/* =========================================================================
   1. BRAND LOGOS & UI PREFERENCES
   ========================================================================= */
const UI_PREFS_KEY = 'ward_rounds_ui_prefs_v2';

// Cho phép cấu hình linh hoạt giữa bản PWA (file PNG thật) và bản HTML standalone (data URI)
const APP_ICONS = window.__WARDROUNDS_CUSTOM_ICONS__ || {
  pulse: './icons/icon-pulse-180.png',
  clipboard: './icons/icon-clipboard-180.png',
};

function loadUiPrefs() {
  try {
    const raw = localStorage.getItem(UI_PREFS_KEY);
    if (raw) return Object.assign({ darkMode: false, appIcon: 'pulse', handoverFormat: 'priority' }, JSON.parse(raw));
  } catch (e) {
    console.warn('Lỗi đọc UI prefs:', e);
  }
  return { darkMode: false, appIcon: 'pulse', handoverFormat: 'priority' };
}

function saveUiPrefs(prefs) {
  try {
    localStorage.setItem(UI_PREFS_KEY, JSON.stringify(prefs));
  } catch (e) {
    console.warn('Lỗi lưu UI prefs:', e);
  }
}

/* =========================================================================
   2. APPLICATION STATE & STORAGE HELPERS
   ========================================================================= */
let deferredInstallPrompt = null;

const uiPrefs = loadUiPrefs();

const state = {
  data: loadData(),
  view: 'overview', // 'overview' | 'room' | 'patient'
  previousView: 'overview',
  selectedRoomId: '301',
  selectedBedNumber: 1,
  anonymize: false,
  darkMode: Boolean(uiPrefs.darkMode),
  appIcon: uiPrefs.appIcon === 'clipboard' ? 'clipboard' : 'pulse',
  handoverFormat: uiPrefs.handoverFormat === 'sbar' ? 'sbar' : 'priority',
  overviewFilter: 'all', // 'all' | 'red' | 'yellow' | 'green' | 'tasks' | 'unrounded'
  roomFilter: 'all', // 'all' | 'red' | 'yellow' | 'green' | 'tasks' | 'unrounded'
  searchQuery: '',
  noteDraft: '',
  isRecordingVoice: false,
};

function getTemplatesConfig() {
  if (!state.data.templatesConfig) {
    state.data.templatesConfig = cloneSpecialtyPreset('thoracic_vascular');
  }
  return state.data.templatesConfig;
}

function getActiveIconSrc() {
  return APP_ICONS[state.appIcon] || APP_ICONS.pulse;
}

function hapticTap(ms = 10) {
  try {
    if (navigator && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch (_) {}
}

function applyThemeAndIcon() {
  const htmlEl = document.documentElement;
  if (state.darkMode) {
    htmlEl.classList.add('dark');
  } else {
    htmlEl.classList.remove('dark');
  }
  const themeMeta = document.getElementById('theme-color-meta');
  if (themeMeta) {
    themeMeta.setAttribute('content', state.darkMode ? '#0f172a' : '#ffffff');
  }
  const appleIcon = document.getElementById('apple-touch-icon-link');
  if (appleIcon) {
    appleIcon.setAttribute('href', getActiveIconSrc());
  }
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.rooms) && parsed.rooms.length > 0) {
        if (!parsed.departmentName || parsed.departmentName === 'Ngoại Lồng Ngực - Mạch máu') {
          parsed.departmentName = 'Phẫu thuật Tim - Lồng Ngực - Mạch máu';
        }
        parsed.driveSync = Object.assign(getDefaultDriveSyncConfig(), parsed.driveSync || {});
        parsed.templatesConfig = normalizeTemplatesConfig(parsed.templatesConfig);
        if (parsed.templatesConfig.specialtyId === 'thoracic_vascular') {
          const fresh = cloneSpecialtyPreset('thoracic_vascular');
          const hasCardiacBundle = parsed.templatesConfig.checklistBundles.some((b) => b.id === 'b-cardiac-postop');
          if (!hasCardiacBundle) {
            const cardiacBundles = fresh.checklistBundles.filter(
              (b) => b.id === 'b-cardiac-postop' || b.id === 'b-anticoag-valve'
            );
            parsed.templatesConfig.checklistBundles = [...cardiacBundles, ...parsed.templatesConfig.checklistBundles];
          }
        }
        parsed.rooms.forEach((room) => {
          if (room.department === 'Ngoại Lồng Ngực - Mạch máu') {
            room.department = 'Phẫu thuật Tim - Lồng Ngực - Mạch máu';
          }
          (room.beds || []).forEach((bed) => {
            if (bed.patient) {
              if (typeof bed.patient.roundedToday !== 'boolean') bed.patient.roundedToday = false;
              if (!Array.isArray(bed.patient.scores)) bed.patient.scores = [];
            }
          });
        });
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Lỗi đọc localStorage:', e);
  }
  const def = getDefaultData();
  def.templatesConfig = cloneSpecialtyPreset('thoracic_vascular');
  def.rooms.forEach((room) => {
    room.beds.forEach((bed) => {
      if (bed.patient) {
        bed.patient.roundedToday = false;
        if (!Array.isArray(bed.patient.scores)) bed.patient.scores = [];
      }
    });
  });
  return def;
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
  } catch (e) {
    console.warn('Lỗi lưu localStorage:', e);
  }
}

/* =========================================================================
   3. UTILITY FUNCTIONS
   ========================================================================= */
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeVietnamese(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function formatPatientName(fullName) {
  if (!fullName) return '';
  if (!state.anonymize) return fullName;
  const parts = fullName.trim().split(/\s+/);
  return parts.map((p) => p.charAt(0).toUpperCase()).join('.');
}

function getFormattedToday() {
  const now = new Date();
  const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const d = String(now.getDate()).padStart(2, '0');
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const y = now.getFullYear();
  return `${days[now.getDay()]}, ${d}/${m}/${y}`;
}

function getCurrentTimeLabel() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `Hôm nay, ${hh}:${mm}`;
}

function getIsoDateToday() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getRoomById(roomId) {
  return state.data.rooms.find((r) => r.id === roomId);
}

function getBed(roomId, bedNumber) {
  const room = getRoomById(roomId);
  if (!room) return null;
  return room.beds.find((b) => b.bedNumber === bedNumber);
}

function getOccupiedBedsSequence() {
  const seq = [];
  state.data.rooms.forEach((room) => {
    room.beds.forEach((bed) => {
      if (bed.patient) {
        seq.push({ roomId: room.id, roomName: room.name, bedNumber: bed.bedNumber, patient: bed.patient });
      }
    });
  });
  return seq;
}

function getGlobalStats() {
  let totalPatients = 0;
  let totalBeds = 0;
  let redCount = 0;
  let yellowCount = 0;
  let pendingTasks = 0;
  let roundedCount = 0;

  state.data.rooms.forEach((room) => {
    room.beds.forEach((bed) => {
      totalBeds++;
      if (bed.patient) {
        totalPatients++;
        if (bed.patient.priority === 'red') redCount++;
        if (bed.patient.priority === 'yellow') yellowCount++;
        if (bed.patient.roundedToday) roundedCount++;
        pendingTasks += bed.patient.checklist.filter((c) => !c.done).length;
      }
    });
  });

  return { totalPatients, totalBeds, redCount, yellowCount, pendingTasks, roundedCount };
}

function getRoomStats(room) {
  let occupied = 0;
  let pendingTasks = 0;
  let redCount = 0;
  let yellowCount = 0;
  let roundedCount = 0;

  room.beds.forEach((bed) => {
    if (bed.patient) {
      occupied++;
      pendingTasks += bed.patient.checklist.filter((c) => !c.done).length;
      if (bed.patient.priority === 'red') redCount++;
      if (bed.patient.priority === 'yellow') yellowCount++;
      if (bed.patient.roundedToday) roundedCount++;
    }
  });

  return { occupied, total: room.beds.length, pendingTasks, redCount, yellowCount, roundedCount };
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  const colors =
    type === 'error'
      ? 'bg-rose-600 text-white'
      : type === 'info'
      ? 'bg-slate-800 text-white'
      : 'bg-teal-700 text-white';

  toast.className = `${colors} px-4 py-3 rounded-xl shadow-lg text-sm font-medium flex items-center justify-center gap-2 transition-all duration-300 opacity-0 translate-y-2 pointer-events-auto`;
  toast.innerHTML = `<span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);

  requestAnimationFrame(() => {
    toast.classList.remove('opacity-0', 'translate-y-2');
  });

  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-2');
    setTimeout(() => toast.remove(), 300);
  }, 2400);
}

function copyTextToClipboard(text, successMsg = 'Đã sao chép nội dung bàn giao trực!') {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard
      .writeText(text)
      .then(() => showToast(successMsg))
      .catch(() => fallbackCopy(text, successMsg));
    return;
  }
  fallbackCopy(text, successMsg);
}

function fallbackCopy(text, successMsg) {
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    if (ok) {
      showToast(successMsg);
    } else {
      showToast('Không thể sao chép tự động, vui lòng bôi đen để copy.', 'info');
    }
  } catch (err) {
    showToast('Không thể sao chép tự động.', 'error');
  }
}

/* =========================================================================
   4. INLINE SVG ICONS
   ========================================================================= */
const ICONS = {
  eyeOff: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88"/></svg>`,
  eye: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"/><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>`,
  clipboard: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg>`,
  back: `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5"/></svg>`,
  chevronRight: `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5"/></svg>`,
  chevronLeft: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5"/></svg>`,
  alert: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"/></svg>`,
  mic: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z"/></svg>`,
  plus: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>`,
  edit: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z"/></svg>`,
  check: `<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5"/></svg>`,
  trash: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"/></svg>`,
  refresh: `<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"/></svg>`,
  door: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9"/></svg>`,
  search: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"/></svg>`,
  download: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"/></svg>`,
  upload: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"/></svg>`,
  table: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3.375 19.5h17.25m-17.25 0a1.125 1.125 0 01-1.125-1.125M3.375 19.5h7.5c.621 0 1.125-.504 1.125-1.125m-9.75 0V5.625m0 12.75v-1.5c0-.621.504-1.125 1.125-1.125m18.375 2.625V5.625m0 12.75c0 .621-.504 1.125-1.125 1.125m1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125m0 3.75h-7.5A1.125 1.125 0 0112 18.375m9.75-12.75c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125m19.5 0v1.5c0 .621-.504 1.125-1.125 1.125M2.25 5.625v1.5c0 .621.504 1.125 1.125 1.125m0 0h17.25m-17.25 0h7.5c.621 0 1.125.504 1.125 1.125M3.375 8.25c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125m17.25-3.75h-7.5c-.621 0-1.125.504-1.125 1.125m8.625-1.125c.621 0 1.125.504 1.125 1.125v1.5c0 .621-.504 1.125-1.125 1.125m-17.25 0h7.5m-7.5 0c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125M12 10.875v-1.5m0 1.5c0 .621-.504 1.125-1.125 1.125M12 10.875c0 .621.504 1.125 1.125 1.125m-2.25 0c.621 0 1.125.504 1.125 1.125M13.125 12h7.5m-7.5 0c-.621 0-1.125.504-1.125 1.125M20.625 12c.621 0 1.125.504 1.125 1.125v1.5c0 .621-.504 1.125-1.125 1.125m-17.25 0h7.5M12 14.625v-1.5m0 1.5c0 .621-.504 1.125-1.125 1.125M12 14.625c0 .621.504 1.125 1.125 1.125m-2.25 0c.621 0 1.125.504 1.125 1.125m0 0v1.5c0 .621-.504 1.125-1.125 1.125"/></svg>`,
  settings: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z"/><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>`,
  cloud: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 16.5V9.75m0 0l3 3m-3-3l-3 3M6.75 19.5a4.5 4.5 0 01-1.41-8.775 5.25 5.25 0 0110.233-2.33 3 3 0 013.758 3.848A3.752 3.752 0 0118 19.5H6.75z"/></svg>`,
  grid: `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z"/></svg>`,
  bedMap: `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h15.75c.621 0 1.125.504 1.125 1.125v6.75c0 .621-.504 1.125-1.125 1.125H4.125A1.125 1.125 0 013 19.875v-6.75zM4.5 12V7.875c0-1.036.84-1.875 1.875-1.875h11.25c1.035 0 1.875.84 1.875 1.875V12M7.5 12V9.75a.75.75 0 01.75-.75h2.25a.75.75 0 01.75.75V12m1.5 0V9.75a.75.75 0 01.75-.75h2.25a.75.75 0 01.75.75V12"/></svg>`,
  phone: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M10.5 1.5H8.25A2.25 2.25 0 006 3.75v16.5a2.25 2.25 0 002.25 2.25h7.5A2.25 2.25 0 0018 20.25V3.75a2.25 2.25 0 00-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18.75h3"/></svg>`,
  moon: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z"/></svg>`,
  sun: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z"/></svg>`,
  swap: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5"/></svg>`,
  sunrise: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 3v3m0 0l-2 2m2-2l2 2M4.5 15.75h15m-13.5 3h12M6.75 15.75a5.25 5.25 0 0110.5 0"/></svg>`,
  share: `<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186l9.566-5.314m-9.566 7.5l9.566 5.314m0 0a2.25 2.25 0 103.935 2.186 2.25 2.25 0 00-3.935-2.186zm0-12.814a2.25 2.25 0 103.933-2.185 2.25 2.25 0 00-3.933 2.185z"/></svg>`,
};

/* =========================================================================
   5. RENDER FUNCTIONS (3 SCREENS + iOS BOTTOM TAB BAR)
   ========================================================================= */
function render() {
  applyThemeAndIcon();
  const app = document.getElementById('app');
  let screenHtml = '';
  if (state.view === 'overview') {
    screenHtml = renderOverviewScreen();
  } else if (state.view === 'room') {
    screenHtml = renderRoomScreen();
  } else if (state.view === 'patient') {
    screenHtml = renderPatientScreen();
  }
  app.innerHTML = screenHtml + renderIosBottomTabBar();
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (state.view === 'room') {
    const activePill = document.getElementById('active-room-pill');
    if (activePill && typeof activePill.scrollIntoView === 'function') {
      activePill.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' });
    }
  }
}

function renderIosBottomTabBar() {
  const isOverview = state.view === 'overview';
  const isRoom = state.view === 'room' || state.view === 'patient';
  const hasDriveConnected = Boolean(state.data.driveSync && state.data.driveSync.webAppUrl);
  const activeRoomId = state.selectedRoomId || (state.data.rooms[0] && state.data.rooms[0].id);

  return `
    <nav
      aria-label="Điều hướng điện thoại"
      class="sm:hidden fixed bottom-0 inset-x-0 z-30 ios-glass border-t border-slate-200/80 ios-safe-bottom shadow-[0_-4px_20px_rgba(15,23,42,0.08)]"
    >
      <div class="grid grid-cols-5 items-center max-w-lg mx-auto pt-1.5 pb-1 px-1">
        <button
          onclick="goOverview()"
          class="flex flex-col items-center justify-center gap-0.5 py-1 min-h-[44px] rounded-xl transition cursor-pointer ${
            isOverview ? 'text-teal-600 font-bold' : 'text-slate-500 font-medium'
          }"
        >
          ${ICONS.grid}
          <span class="text-[10px] leading-tight">Tổng quan</span>
        </button>

        <button
          onclick="openRoom('${activeRoomId}')"
          class="flex flex-col items-center justify-center gap-0.5 py-1 min-h-[44px] rounded-xl transition cursor-pointer ${
            isRoom ? 'text-teal-600 font-bold' : 'text-slate-500 font-medium'
          }"
        >
          ${ICONS.bedMap}
          <span class="text-[10px] leading-tight">Sơ đồ phòng</span>
        </button>

        <button
          onclick="openHandoverModal()"
          class="flex flex-col items-center justify-center gap-0.5 py-1 min-h-[44px] rounded-xl text-slate-600 hover:text-teal-700 font-medium transition cursor-pointer"
        >
          <span class="w-8 h-8 rounded-full bg-teal-600 text-white flex items-center justify-center shadow-sm -mt-1">
            ${ICONS.clipboard}
          </span>
          <span class="text-[10px] leading-tight font-semibold text-teal-700">Bàn giao</span>
        </button>

        <button
          onclick="openExportModal()"
          class="relative flex flex-col items-center justify-center gap-0.5 py-1 min-h-[44px] rounded-xl text-slate-500 hover:text-emerald-700 font-medium transition cursor-pointer"
        >
          <span class="relative">
            ${ICONS.cloud}
            ${
              hasDriveConnected
                ? `<span class="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white"></span>`
                : ''
            }
          </span>
          <span class="text-[10px] leading-tight">Drive/Excel</span>
        </button>

        <button
          onclick="openWardSettingsModal()"
          class="flex flex-col items-center justify-center gap-0.5 py-1 min-h-[44px] rounded-xl text-slate-500 hover:text-slate-800 font-medium transition cursor-pointer"
        >
          ${ICONS.settings}
          <span class="text-[10px] leading-tight">Cài đặt</span>
        </button>
      </div>
    </nav>
  `;
}

/* ---------- SCREEN 1: WARD OVERVIEW ---------- */
function renderOverviewScreen() {
  const stats = getGlobalStats();
  const greenCount = stats.totalPatients - stats.redCount - stats.yellowCount;
  const unroundedCount = stats.totalPatients - stats.roundedCount;
  const roundPct = stats.totalPatients > 0 ? Math.round((stats.roundedCount / stats.totalPatients) * 100) : 0;
  const patientsWithTasks = state.data.rooms.reduce(
    (sum, r) => sum + r.beds.filter((b) => b.patient && b.patient.checklist.some((c) => !c.done)).length,
    0
  );

  return `
    <!-- Top Header (Kính mờ chuẩn iOS + Logo ứng dụng riêng) -->
    <header class="ios-glass ios-safe-top border-b border-slate-200/80 sticky top-0 z-20 px-4 pb-3 sm:px-6">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2.5 min-w-0">
          <button
            onclick="openWardSettingsModal('logo')"
            title="Xem & đổi logo màn hình chính điện thoại"
            class="w-10 h-10 ios-squircle overflow-hidden shadow-sm ring-1 ring-black/10 shrink-0 cursor-pointer hover:scale-105 transition"
          >
            <img src="${getActiveIconSrc()}" alt="WardRounds Logo" class="w-full h-full object-cover" />
          </button>
          <div class="min-w-0">
            <h1 class="text-base sm:text-lg font-bold text-slate-900 leading-tight truncate">WardRounds • Điểm bệnh</h1>
            <button
              onclick="openWardSettingsModal()"
              title="Bấm để chỉnh sửa tên khoa và số phòng"
              class="text-xs text-slate-500 hover:text-teal-700 font-medium inline-flex items-center gap-1 transition cursor-pointer text-left max-w-full"
            >
              <span class="truncate">${escapeHtml(state.data.departmentName)} • ${getFormattedToday()}</span>
              <span class="text-slate-400 shrink-0">${ICONS.edit}</span>
            </button>
          </div>
        </div>

        <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            onclick="toggleDarkMode()"
            title="${state.darkMode ? 'Chuyển giao diện ban ngày' : 'Bật chế độ Trực đêm dịu mắt'}"
            class="flex items-center justify-center w-10 h-10 rounded-xl border transition cursor-pointer ${
              state.darkMode
                ? 'bg-slate-800 text-amber-300 border-slate-700'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
            }"
          >
            ${state.darkMode ? ICONS.sun : ICONS.moon}
          </button>

          <button
            onclick="toggleAnonymize()"
            title="Bật/tắt chế độ ẩn danh bệnh nhân"
            class="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold border transition cursor-pointer ${
              state.anonymize
                ? 'bg-slate-800 text-white border-slate-800'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }"
          >
            ${state.anonymize ? ICONS.eyeOff : ICONS.eye}
            <span class="hidden xs:inline sm:inline">${state.anonymize ? 'Ẩn tên' : 'Hiện tên'}</span>
          </button>

          <button
            onclick="openWardSettingsModal()"
            title="Cài đặt Khoa, Phòng & Logo"
            class="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100 transition cursor-pointer"
          >
            ${ICONS.settings}
            <span class="hidden lg:inline">Cài đặt</span>
          </button>

          <button
            onclick="openExportModal()"
            title="Xuất Excel, Sao lưu & Đồng bộ Google Drive"
            class="hidden sm:flex relative items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/80 transition cursor-pointer"
          >
            ${ICONS.cloud}
            <span>Excel / Drive</span>
            ${
              state.data.driveSync && state.data.driveSync.webAppUrl
                ? `<span class="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white" title="Đã kết nối Google Drive"></span>`
                : ''
            }
          </button>

          <button
            onclick="openHandoverModal()"
            class="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-sm transition cursor-pointer"
          >
            ${ICONS.clipboard}
            <span>Bàn giao</span>
          </button>
        </div>
      </div>
    </header>

    <!-- Body -->
    <main class="flex-1 p-4 sm:p-6 space-y-4 sm:space-y-5">
      <!-- Morning Round Progress Banner + Start New Day (+1 ngày ĐT/HP) -->
      <section class="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex-1 min-w-0 space-y-1.5">
          <div class="flex items-center justify-between gap-2 text-xs">
            <span class="font-bold text-slate-700">Tiến độ điểm bệnh hôm nay</span>
            <span class="font-bold text-teal-700 tabular-nums">${stats.roundedCount}/${stats.totalPatients} BN (${roundPct}%)</span>
          </div>
          <div class="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              class="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 transition-all duration-300"
              style="width: ${roundPct}%"
            ></div>
          </div>
        </div>

        <div class="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
          ${
            unroundedCount > 0
              ? `<button
                  onclick="startQuickRound()"
                  class="min-h-[42px] sm:min-h-[36px] px-3.5 py-2 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white shadow-xs transition cursor-pointer flex items-center justify-center"
                >
                  Đi buồng tiếp (${unroundedCount})
                </button>`
              : `<span class="min-h-[42px] sm:min-h-[36px] px-3 py-2 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
                  ✓ Đã điểm xong
                </span>`
          }
          <button
            onclick="openNewDayModal()"
            title="Tăng +1 ngày ĐT/HP cho toàn khoa và đặt lại tiến độ đi buồng"
            class="min-h-[42px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 transition cursor-pointer"
          >
            ${ICONS.sunrise}
            <span>Ngày mới (+1)</span>
          </button>
        </div>
      </section>

      <!-- Quick Stats Banner (Clickable to filter) -->
      <section class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3.5">
        <button
          onclick="setOverviewFilter('all')"
          class="text-left bg-white rounded-2xl p-3.5 border transition cursor-pointer ${
            state.overviewFilter === 'all'
              ? 'border-slate-800 ring-2 ring-slate-800/10 shadow-sm'
              : 'border-slate-200/80 shadow-xs hover:border-slate-300'
          }"
        >
          <p class="text-[11px] sm:text-xs font-medium text-slate-500">Tổng bệnh nhân</p>
          <div class="mt-1 flex items-baseline gap-1">
            <span class="text-2xl font-extrabold text-slate-900">${stats.totalPatients}</span>
            <span class="text-xs text-slate-400 font-medium">/ ${stats.totalBeds} giường</span>
          </div>
        </button>

        <button
          onclick="setOverviewFilter(state.overviewFilter === 'red' ? 'all' : 'red')"
          class="text-left bg-white rounded-2xl p-3.5 border transition cursor-pointer ${
            state.overviewFilter === 'red'
              ? 'border-rose-500 ring-2 ring-rose-500/20 shadow-sm bg-rose-50/30'
              : 'border-rose-200/70 shadow-xs hover:border-rose-300'
          }"
        >
          <p class="text-[11px] sm:text-xs font-medium text-rose-600">Cờ Đỏ (Nặng)</p>
          <div class="mt-1 flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
            <span class="text-2xl font-extrabold text-rose-600">${stats.redCount}</span>
            <span class="text-xs text-slate-400 font-medium">ca</span>
          </div>
        </button>

        <button
          onclick="setOverviewFilter(state.overviewFilter === 'yellow' ? 'all' : 'yellow')"
          class="text-left bg-white rounded-2xl p-3.5 border transition cursor-pointer ${
            state.overviewFilter === 'yellow'
              ? 'border-amber-400 ring-2 ring-amber-400/25 shadow-sm bg-amber-50/30'
              : 'border-amber-200/70 shadow-xs hover:border-amber-300'
          }"
        >
          <p class="text-[11px] sm:text-xs font-medium text-amber-700">Cờ Vàng (Theo dõi)</p>
          <div class="mt-1 flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
            <span class="text-2xl font-extrabold text-amber-600">${stats.yellowCount}</span>
            <span class="text-xs text-slate-400 font-medium">ca</span>
          </div>
        </button>

        <button
          onclick="setOverviewFilter(state.overviewFilter === 'tasks' ? 'all' : 'tasks')"
          class="text-left bg-white rounded-2xl p-3.5 border transition cursor-pointer ${
            state.overviewFilter === 'tasks'
              ? 'border-teal-600 ring-2 ring-teal-600/20 shadow-sm bg-teal-50/30'
              : 'border-teal-200/70 shadow-xs hover:border-teal-300'
          }"
        >
          <p class="text-[11px] sm:text-xs font-medium text-teal-700">Việc chưa xong</p>
          <div class="mt-1 flex items-baseline gap-1">
            <span class="text-2xl font-extrabold text-teal-700">${stats.pendingTasks}</span>
            <span class="text-xs text-slate-400 font-medium">đầu việc</span>
          </div>
        </button>
      </section>

      <!-- Search & Filter Bar -->
      <section class="bg-white rounded-2xl p-3 sm:p-3.5 border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div class="relative flex-1">
          <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
            ${ICONS.search}
          </span>
          <input
            id="overview-search-input"
            type="text"
            value="${escapeHtml(state.searchQuery)}"
            oninput="handleOverviewSearch(this.value)"
            placeholder="Tìm có dấu hoặc không dấu: tên BN, chẩn đoán, phòng, dị ứng..."
            class="w-full pl-9 pr-8 py-2 text-xs sm:text-sm rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 transition"
          />
          <button
            id="overview-search-clear-btn"
            onclick="clearOverviewSearch()"
            class="${
              state.searchQuery ? '' : 'hidden'
            } absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold px-1 cursor-pointer"
          >✕</button>
        </div>

        <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 md:pb-0">
          ${[
            { id: 'all', label: `Tất cả (${stats.totalPatients})`, activeClass: 'bg-slate-800 text-white shadow-xs' },
            { id: 'unrounded', label: `Chưa điểm (${unroundedCount})`, activeClass: 'bg-sky-600 text-white shadow-xs' },
            { id: 'red', label: `Cờ Đỏ (${stats.redCount})`, activeClass: 'bg-rose-600 text-white shadow-xs' },
            { id: 'yellow', label: `Cờ Vàng (${stats.yellowCount})`, activeClass: 'bg-amber-500 text-white shadow-xs' },
            { id: 'green', label: `Cờ Xanh (${greenCount})`, activeClass: 'bg-emerald-600 text-white shadow-xs' },
            { id: 'tasks', label: `Có việc (${patientsWithTasks})`, activeClass: 'bg-teal-600 text-white shadow-xs' },
          ]
            .map(
              (f) => `
              <button
                onclick="setOverviewFilter('${f.id}')"
                class="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  state.overviewFilter === f.id
                    ? f.activeClass
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }"
              >
                ${f.label}
              </button>
            `
            )
            .join('')}
        </div>
      </section>

      <!-- Legend / Active Filter Status -->
      <div class="flex flex-wrap items-center justify-between gap-2 px-1">
        <div id="overview-filter-heading" class="flex items-center gap-2 flex-wrap">
          ${renderOverviewFilterHeadingHtml()}
        </div>
        <div class="flex items-center gap-3 text-[11px] font-medium text-slate-500">
          <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-full bg-rose-500"></span>Nặng</span>
          <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-full bg-amber-400"></span>Theo dõi</span>
          <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>Ổn định</span>
          <span class="flex items-center gap-1 text-teal-600 font-bold">✓ Đã điểm</span>
        </div>
      </div>

      <!-- Room Cards Grid -->
      <section id="overview-rooms-grid" class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        ${renderOverviewRoomsHtml()}
      </section>
    </main>

    <!-- Footer -->
    <footer class="px-4 py-4 sm:px-6 ios-main-pb sm:pb-5 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
      <span>WardRounds PWA v2 • Lưu dữ liệu ngoại tuyến (Offline-ready)</span>
      <div class="flex items-center gap-3">
        <button
          onclick="openWardSettingsModal('logo')"
          class="inline-flex items-center gap-1 text-teal-600 hover:text-teal-700 font-semibold transition cursor-pointer"
        >
          ${ICONS.phone}
          <span>Cài ra màn hình chính</span>
        </button>
        <button
          onclick="openResetConfirmModal()"
          class="inline-flex items-center gap-1 text-slate-500 hover:text-rose-600 font-medium transition cursor-pointer"
        >
          ${ICONS.refresh}
          <span>Đặt lại mẫu</span>
        </button>
      </div>
    </footer>
  `;
}

function renderOverviewFilterHeadingHtml() {
  const hasQuery = Boolean(normalizeVietnamese(state.searchQuery));
  const title =
    state.overviewFilter === 'all' && !hasQuery
      ? `Sơ đồ nhanh ${state.data.rooms.length} phòng bệnh`
      : state.overviewFilter === 'red'
      ? 'Chỉ hiển thị Cờ Đỏ (Nặng) trong từng phòng'
      : state.overviewFilter === 'yellow'
      ? 'Chỉ hiển thị Cờ Vàng (Theo dõi) trong từng phòng'
      : state.overviewFilter === 'green'
      ? 'Chỉ hiển thị Cờ Xanh (Ổn định) trong từng phòng'
      : state.overviewFilter === 'tasks'
      ? 'Chỉ hiển thị ca có việc chưa xong theo từng phòng'
      : state.overviewFilter === 'unrounded'
      ? 'Chỉ hiển thị ca chưa điểm bệnh trong từng phòng'
      : 'Kết quả tìm kiếm theo từng phòng';

  return `
    <h2 class="text-xs sm:text-sm font-bold text-slate-700 uppercase tracking-wider">${title}</h2>
    ${
      state.overviewFilter !== 'all' || hasQuery
        ? `<button
            onclick="resetOverviewFilters()"
            class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-200/80 hover:bg-slate-300 text-slate-700 transition cursor-pointer"
          >
            ✕ Hiện tất cả
          </button>`
        : ''
    }
  `;
}

function buildBedSearchHaystack(bed, roomName = '') {
  const p = bed.patient;
  if (!p) return '';
  const initials = p.name
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0))
    .join('.');
  const scoresText = (p.scores || []).map((s) => `${s.label} ${s.valueText} ${s.level}`).join(' ');
  const checklistText = (p.checklist || []).map((c) => c.text).join(' ');
  const allergyText = p.allergy ? `di ung ${p.allergy}` : '';

  return normalizeVietnamese(
    [
      roomName,
      `g0${bed.bedNumber}`,
      `g${bed.bedNumber}`,
      `giuong ${bed.bedNumber}`,
      p.name,
      initials,
      String(p.age),
      p.dayTag,
      p.diagnosis,
      p.shortDiagnosis || '',
      p.comorbidities || '',
      allergyText,
      p.vitals || '',
      p.drainsWounds || '',
      p.pendingLabs || '',
      (p.tags || []).join(' '),
      scoresText,
      checklistText,
    ].join(' ')
  );
}

function bedMatchesFilter(bed, filterId, normalizedQuery = '', roomName = '') {
  if (!bed.patient) return false;
  const p = bed.patient;

  if (filterId === 'red' && p.priority !== 'red') return false;
  if (filterId === 'yellow' && p.priority !== 'yellow') return false;
  if (filterId === 'green' && p.priority !== 'green') return false;
  if (filterId === 'tasks' && !p.checklist.some((c) => !c.done)) return false;
  if (filterId === 'unrounded' && p.roundedToday) return false;

  if (normalizedQuery) {
    const tokens = normalizedQuery.split(' ').filter(Boolean);
    if (tokens.length > 0) {
      const haystack = buildBedSearchHaystack(bed, roomName);
      if (!tokens.every((tok) => haystack.includes(tok))) return false;
    }
  }

  return true;
}

function bedMatchesOverviewFilter(bed, normalizedQuery, roomName = '') {
  return bedMatchesFilter(bed, state.overviewFilter, normalizedQuery, roomName);
}

function renderOverviewRoomsHtml() {
  const normQ = normalizeVietnamese(state.searchQuery);
  const isFiltering = state.overviewFilter !== 'all' || Boolean(normQ);

  const filteredRooms = state.data.rooms.filter((room) => {
    if (!isFiltering) return true;
    if (normQ && state.overviewFilter === 'all' && normalizeVietnamese(room.name).includes(normQ)) {
      return room.beds.some((b) => Boolean(b.patient));
    }
    return room.beds.some((bed) => bedMatchesOverviewFilter(bed, normQ, room.name));
  });

  if (filteredRooms.length === 0) {
    return `
      <div class="lg:col-span-2 bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center">
        <p class="text-sm font-semibold text-slate-600">Không có phòng hoặc bệnh nhân nào khớp với bộ lọc hiện tại.</p>
        <button
          onclick="resetOverviewFilters()"
          class="mt-3 px-4 py-2 rounded-xl text-xs font-bold bg-teal-50 text-teal-700 hover:bg-teal-100 transition cursor-pointer"
        >
          Hiển thị lại tất cả ${state.data.rooms.length} phòng
        </button>
      </div>
    `;
  }

  const filterBadgeMap = {
    red: { label: 'ca Cờ Đỏ', cls: 'bg-rose-50 text-rose-700 border border-rose-200', borderCls: 'border-rose-300' },
    yellow: { label: 'ca Cờ Vàng', cls: 'bg-amber-50 text-amber-800 border border-amber-200', borderCls: 'border-amber-300' },
    green: { label: 'ca Cờ Xanh', cls: 'bg-emerald-50 text-emerald-700 border border-emerald-200', borderCls: 'border-emerald-300' },
    tasks: { label: 'ca có việc', cls: 'bg-teal-50 text-teal-700 border border-teal-200', borderCls: 'border-teal-300' },
    unrounded: { label: 'ca chưa điểm', cls: 'bg-sky-50 text-sky-700 border border-sky-200', borderCls: 'border-sky-300' },
  };

  return filteredRooms
    .map((room) => {
      const rStats = getRoomStats(room);
      const roomNameMatchesQuery =
        normQ && state.overviewFilter === 'all' && normalizeVietnamese(room.name).includes(normQ);
      const matchedBeds = room.beds.filter((b) =>
        roomNameMatchesQuery ? Boolean(b.patient) : bedMatchesOverviewFilter(b, normQ, room.name)
      );

      // CHẾ ĐỘ ĐANG LỌC: Chỉ hiển thị ĐÚNG các bệnh nhân thuộc cờ/bộ lọc trong từng phòng (không hiện giường trống hay cờ khác)
      if (isFiltering) {
        const cardBorder =
          state.overviewFilter !== 'all' && filterBadgeMap[state.overviewFilter]
            ? filterBadgeMap[state.overviewFilter].borderCls
            : 'border-teal-300';

        return `
          <div class="bg-white rounded-2xl border ${cardBorder} shadow-xs transition flex flex-col overflow-hidden">
            <button
              onclick="openRoom('${room.id}', '${state.overviewFilter}')"
              class="w-full text-left px-4 py-3 border-b border-slate-100 hover:bg-slate-50/80 transition flex items-center justify-between gap-2 cursor-pointer group"
            >
              <div class="flex items-center gap-2 flex-wrap">
                <h3 class="text-base font-bold text-slate-900 group-hover:text-teal-700 transition">${escapeHtml(room.name)}</h3>
                ${
                  state.overviewFilter !== 'all'
                    ? `<span class="px-2.5 py-0.5 text-[11px] font-bold rounded-full ${filterBadgeMap[state.overviewFilter].cls}">
                        ${matchedBeds.length} ${filterBadgeMap[state.overviewFilter].label}
                      </span>`
                    : `<span class="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                        ${matchedBeds.length} kết quả
                      </span>`
                }
              </div>

              <span class="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 shrink-0">
                <span class="hidden sm:inline">Vào phòng</span>
                <span class="text-slate-400 group-hover:text-teal-600 group-hover:translate-x-0.5 transition">${ICONS.chevronRight}</span>
              </span>
            </button>

            <div class="p-3 sm:p-3.5 space-y-2">
              ${matchedBeds
                .map((bed) => {
                  const p = bed.patient;
                  const meta = PRIORITY_META[p.priority];
                  const bedCode = `G0${bed.bedNumber}`;
                  const pendingCount = p.checklist.filter((c) => !c.done).length;
                  const latestScore = p.scores && p.scores.length > 0 ? p.scores[0] : null;
                  const rowBg =
                    p.priority === 'red'
                      ? 'bg-rose-50/60 border-rose-200 hover:border-rose-400'
                      : p.priority === 'yellow'
                      ? 'bg-amber-50/60 border-amber-200 hover:border-amber-400'
                      : 'bg-emerald-50/50 border-emerald-200 hover:border-emerald-400';

                  return `
                    <button
                      onclick="openPatient('${room.id}', ${bed.bedNumber}, 'overview')"
                      class="w-full text-left p-3 rounded-xl border transition cursor-pointer flex flex-col gap-1.5 ${rowBg}"
                    >
                      <div class="flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2 min-w-0">
                          <span class="w-2.5 h-2.5 rounded-full ${meta.dot} shrink-0"></span>
                          <span class="text-xs font-extrabold text-slate-600 shrink-0">${bedCode}</span>
                          <span class="text-sm font-bold text-slate-900 truncate">
                            ${escapeHtml(formatPatientName(p.name))}
                          </span>
                          <span class="text-xs text-slate-500 shrink-0">(${p.age}t)</span>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                          <span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-sky-100 text-sky-800">${escapeHtml(p.dayTag)}</span>
                          ${
                            p.roundedToday
                              ? `<span class="w-4 h-4 rounded-full bg-emerald-500 text-white inline-flex items-center justify-center text-[10px] font-bold" title="Đã điểm bệnh">✓</span>`
                              : ''
                          }
                        </div>
                      </div>

                      <p class="text-xs font-semibold text-slate-700 line-clamp-1 pl-4">
                        ${escapeHtml(p.shortDiagnosis || p.diagnosis)}
                      </p>

                      <div class="flex flex-wrap items-center gap-1 pl-4">
                        ${
                          p.allergy
                            ? `<span class="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-rose-600 text-white">Dị ứng: ${escapeHtml(p.allergy)}</span>`
                            : ''
                        }
                        ${
                          latestScore
                            ? `<span class="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-white/90 text-slate-800 border border-slate-300">${escapeHtml(latestScore.label)}: ${escapeHtml(latestScore.valueText)}</span>`
                            : ''
                        }
                        ${(p.tags || [])
                          .slice(0, 2)
                          .map(
                            (tag) =>
                              `<span class="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-white/80 text-slate-700 border border-slate-200">${escapeHtml(tag)}</span>`
                          )
                          .join('')}
                        ${
                          pendingCount > 0
                            ? `<span class="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-teal-600 text-white ml-auto">${pendingCount} việc</span>`
                            : ''
                        }
                      </div>
                    </button>
                  `;
                })
                .join('')}
            </div>
          </div>
        `;
      }

      // CHẾ ĐỘ TẤT CẢ: Hiển thị sơ đồ vật lý đầy đủ 6 giường (Dãy trái / Dãy phải + Cửa ra vào)
      return `
        <div class="bg-white rounded-2xl border border-slate-200 shadow-xs hover:border-teal-300 transition flex flex-col overflow-hidden">
          <button
            onclick="openRoom('${room.id}', 'all')"
            class="w-full text-left px-4 py-3.5 border-b border-slate-100 hover:bg-slate-50/80 transition flex items-center justify-between gap-2 cursor-pointer group"
          >
            <div class="flex items-center gap-2 flex-wrap">
              <h3 class="text-base font-bold text-slate-900 group-hover:text-teal-700 transition">${escapeHtml(room.name)}</h3>
              <span class="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-slate-100 text-slate-600">
                ${rStats.occupied}/${rStats.total} giường
              </span>
              ${
                rStats.occupied > 0 && rStats.roundedCount === rStats.occupied
                  ? `<span class="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-emerald-50 text-emerald-700">✓ Đã điểm</span>`
                  : rStats.roundedCount > 0
                  ? `<span class="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-sky-50 text-sky-700">${rStats.roundedCount}/${rStats.occupied} điểm</span>`
                  : ''
              }
              ${
                rStats.pendingTasks > 0
                  ? `<span class="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-teal-50 text-teal-700 border border-teal-200/70">
                      ${rStats.pendingTasks} việc
                    </span>`
                  : ''
              }
            </div>

            <span class="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 shrink-0">
              <span class="hidden sm:inline">Xem phòng</span>
              <span class="text-slate-400 group-hover:text-teal-600 group-hover:translate-x-0.5 transition">${ICONS.chevronRight}</span>
            </span>
          </button>

          <div class="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-2.5">
            <div class="grid grid-cols-2 gap-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
              <span>Dãy trái</span>
              <span>Dãy phải</span>
            </div>

            <div class="grid grid-cols-2 gap-2">
              ${room.beds
                .map((bed) => {
                  const bedCode = `G0${bed.bedNumber}`;
                  if (!bed.patient) {
                    return `
                      <button
                        onclick="openAddPatientModal('${room.id}', ${bed.bedNumber})"
                        title="Bấm để thêm bệnh nhân vào ${bedCode}"
                        class="w-full text-left px-2.5 py-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 hover:border-teal-400 hover:bg-teal-50/40 transition flex items-center gap-2 cursor-pointer group"
                      >
                        <span class="w-2.5 h-2.5 rounded-full border-2 border-slate-300 bg-white shrink-0"></span>
                        <span class="text-[11px] font-bold text-slate-400 shrink-0">${bedCode}</span>
                        <span class="text-xs text-slate-400 group-hover:text-teal-700 truncate">Trống</span>
                      </button>
                    `;
                  }

                  const p = bed.patient;
                  const meta = PRIORITY_META[p.priority];
                  return `
                    <button
                      onclick="openPatient('${room.id}', ${bed.bedNumber}, 'overview')"
                      title="${escapeHtml(p.diagnosis)}"
                      class="w-full text-left px-2.5 py-2 rounded-xl border transition flex items-center justify-between gap-1.5 cursor-pointer bg-slate-50/60 border-slate-200/80 hover:bg-white hover:border-teal-400 hover:shadow-xs"
                    >
                      <div class="flex items-center gap-1.5 min-w-0">
                        <span class="w-2.5 h-2.5 rounded-full ${meta.dot} shrink-0"></span>
                        <span class="text-[11px] font-extrabold text-slate-500 shrink-0">${bedCode}</span>
                        <span class="text-xs font-semibold text-slate-800 truncate">
                          ${escapeHtml(formatPatientName(p.name))} <span class="text-slate-500 font-normal">(${p.age})</span>
                        </span>
                      </div>
                      ${
                        p.roundedToday
                          ? `<span class="w-4 h-4 rounded-full bg-emerald-500 text-white inline-flex items-center justify-center text-[10px] font-bold shrink-0" title="Đã điểm bệnh hôm nay">✓</span>`
                          : ''
                      }
                    </button>
                  `;
                })
                .join('')}
            </div>

            <div class="pt-1 flex items-center justify-center">
              <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-100 border border-slate-200/80 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                ${ICONS.door}
                <span>Cửa ra vào</span>
              </span>
            </div>
          </div>
        </div>
      `;
    })
    .join('');
}

/* ---------- SCREEN 2: ROOM 6-BED MAP ---------- */
function renderRoomScreen() {
  const room = getRoomById(state.selectedRoomId);
  if (!room) return '';
  const rStats = getRoomStats(room);
  const greenCount = rStats.occupied - rStats.redCount - rStats.yellowCount;
  const tasksBedCount = room.beds.filter((b) => b.patient && b.patient.checklist.some((c) => !c.done)).length;
  const isRoomFiltered = state.roomFilter !== 'all';
  const visibleBeds = isRoomFiltered ? room.beds.filter((bed) => bedMatchesFilter(bed, state.roomFilter)) : room.beds;

  return `
    <header class="ios-glass ios-safe-top border-b border-slate-200/80 sticky top-0 z-20 px-4 pb-3 sm:px-6">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <button
            onclick="goOverview()"
            class="p-2.5 -ml-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-slate-100 text-teal-700 transition cursor-pointer"
            aria-label="Quay lại tổng quan"
          >
            ${ICONS.back}
          </button>
          <div>
            <div class="flex items-center gap-2">
              <h1 class="text-base sm:text-lg font-bold text-slate-900">${escapeHtml(room.name)}</h1>
              <span class="text-xs font-semibold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700">${rStats.occupied}/6 giường</span>
            </div>
            <p class="text-xs text-slate-500">${escapeHtml(state.data.departmentName || room.department)} • Đã điểm ${rStats.roundedCount}/${rStats.occupied}</p>
          </div>
        </div>

        <div class="flex items-center gap-1.5">
          <button
            onclick="toggleDarkMode()"
            class="flex items-center justify-center w-10 h-10 rounded-xl border transition cursor-pointer ${
              state.darkMode
                ? 'bg-slate-800 text-amber-300 border-slate-700'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
            }"
          >
            ${state.darkMode ? ICONS.sun : ICONS.moon}
          </button>

          <button
            onclick="toggleAnonymize()"
            class="flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold border transition cursor-pointer ${
              state.anonymize
                ? 'bg-slate-800 text-white border-slate-800'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }"
          >
            ${state.anonymize ? ICONS.eyeOff : ICONS.eye}
            <span class="hidden sm:inline">${state.anonymize ? 'Ẩn tên' : 'Hiện tên'}</span>
          </button>

          <button
            onclick="openHandoverModal()"
            class="hidden sm:flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white shadow-xs transition cursor-pointer"
          >
            ${ICONS.clipboard}
            <span>Bàn giao</span>
          </button>
        </div>
      </div>

      <!-- Quick Room Switcher Pills -->
      <div class="mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        ${state.data.rooms
          .map((r) => {
            const rs = getRoomStats(r);
            const isActive = r.id === room.id;
            const filterCount = isRoomFiltered ? r.beds.filter((b) => bedMatchesFilter(b, state.roomFilter)).length : 0;
            return `
              <button
                ${isActive ? 'id="active-room-pill"' : ''}
                onclick="openRoom('${r.id}')"
                class="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  isActive
                    ? 'bg-teal-600 text-white shadow-xs'
                    : isRoomFiltered && filterCount === 0
                    ? 'bg-slate-100/60 text-slate-400 hover:bg-slate-200/70'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }"
              >
                <span>${escapeHtml(r.name)}</span>
                ${
                  isRoomFiltered
                    ? filterCount > 0
                      ? `<span class="px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                          isActive ? 'bg-white/25 text-white' : 'bg-teal-100 text-teal-800'
                        }">${filterCount}</span>`
                      : ''
                    : rs.redCount > 0
                    ? `<span class="w-2 h-2 rounded-full ${isActive ? 'bg-rose-300 ring-1 ring-white' : 'bg-rose-500'}" title="Có ${rs.redCount} ca Cờ Đỏ"></span>`
                    : ''
                }
              </button>
            `;
          })
          .join('')}
      </div>

      <!-- Room-level Flag Filter Bar -->
      <div class="mt-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        ${[
          { id: 'all', label: `Đủ 6 giường`, activeClass: 'bg-slate-800 text-white shadow-xs' },
          { id: 'red', label: `Cờ Đỏ (${rStats.redCount})`, activeClass: 'bg-rose-600 text-white shadow-xs' },
          { id: 'yellow', label: `Cờ Vàng (${rStats.yellowCount})`, activeClass: 'bg-amber-500 text-white shadow-xs' },
          { id: 'green', label: `Cờ Xanh (${greenCount})`, activeClass: 'bg-emerald-600 text-white shadow-xs' },
          { id: 'tasks', label: `Có việc (${tasksBedCount})`, activeClass: 'bg-teal-600 text-white shadow-xs' },
        ]
          .map(
            (f) => `
            <button
              onclick="setRoomFilter('${f.id}')"
              class="min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                state.roomFilter === f.id ? f.activeClass : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }"
            >
              ${f.label}
            </button>
          `
          )
          .join('')}
      </div>
    </header>

    <main class="flex-1 p-4 sm:p-6 ios-main-pb sm:pb-6 flex flex-col gap-4">
      <div class="flex items-center justify-between text-xs text-slate-500 px-1">
        <span>
          ${
            isRoomFiltered
              ? `Đang lọc: chỉ hiện <strong>${visibleBeds.length}</strong> giường phù hợp trong ${escapeHtml(room.name)}`
              : 'Dãy trái (G01, G03, G05) — Dãy phải (G02, G04, G06)'
          }
        </span>
        <span class="font-semibold text-teal-700">${rStats.pendingTasks} việc chưa xong</span>
      </div>

      ${
        visibleBeds.length === 0
          ? `
            <div class="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center space-y-3">
              <p class="text-sm font-semibold text-slate-600">${escapeHtml(room.name)} không có bệnh nhân nào thuộc bộ lọc này.</p>
              <button
                onclick="setRoomFilter('all')"
                class="px-4 py-2 rounded-xl text-xs font-bold bg-teal-50 text-teal-700 hover:bg-teal-100 transition cursor-pointer"
              >
                Hiển thị đủ 6 giường
              </button>
            </div>
          `
          : `
            <div class="grid ${visibleBeds.length === 1 ? 'grid-cols-1 max-w-md' : 'grid-cols-2'} gap-3 sm:gap-4 flex-1">
              ${visibleBeds.map((bed) => renderBedCard(room.id, bed)).join('')}
            </div>
          `
      }

      ${
        !isRoomFiltered
          ? `
            <div class="mt-2 flex items-center justify-center">
              <div class="w-full max-w-xs py-2.5 px-4 rounded-xl bg-slate-200/80 border border-slate-300 text-slate-600 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2">
                ${ICONS.door}
                <span>Cửa ra vào phòng</span>
              </div>
            </div>
          `
          : ''
      }
    </main>
  `;
}

function renderBedCard(roomId, bed) {
  const bedLabel = `G0${bed.bedNumber}`;
  if (!bed.patient) {
    return `
      <button
        onclick="openAddPatientModal('${roomId}', ${bed.bedNumber})"
        class="min-h-[168px] sm:min-h-[185px] rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 hover:bg-teal-50/40 hover:border-teal-400 transition p-3.5 flex flex-col items-center justify-center gap-2 text-slate-400 hover:text-teal-700 cursor-pointer"
      >
        <span class="text-xs font-bold px-2 py-0.5 rounded-md bg-slate-200/80 text-slate-600">${bedLabel}</span>
        <div class="w-9 h-9 rounded-full bg-white border border-slate-200 flex items-center justify-center shadow-xs">
          ${ICONS.plus}
        </div>
        <span class="text-xs sm:text-sm font-semibold">+ Thêm bệnh nhân</span>
      </button>
    `;
  }

  const p = bed.patient;
  const meta = PRIORITY_META[p.priority];
  const remainingTasks = p.checklist.filter((c) => !c.done).length;

  return `
    <button
      onclick="openPatient('${roomId}', ${bed.bedNumber}, 'room')"
      class="text-left min-h-[168px] sm:min-h-[185px] rounded-2xl bg-white border ${meta.border} shadow-xs hover:shadow-md active:scale-[0.99] transition overflow-hidden flex flex-col justify-between cursor-pointer relative"
    >
      <div class="h-1.5 w-full ${meta.topBar}"></div>

      <div class="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-2.5">
        <div>
          <div class="flex items-center justify-between gap-1 mb-1.5">
            <span class="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
              <span class="w-2 h-2 rounded-full ${meta.dot}"></span>
              ${bedLabel}
              ${
                p.roundedToday
                  ? `<span class="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500 text-white">✓</span>`
                  : ''
              }
            </span>
            <span class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200/70">
              ${escapeHtml(p.dayTag)}
            </span>
          </div>

          <h3 class="text-sm sm:text-base font-bold text-slate-900 leading-snug line-clamp-1">
            ${escapeHtml(formatPatientName(p.name))}
          </h3>
          <p class="text-[11px] text-slate-500 font-medium">${p.age} tuổi • ${escapeHtml(p.gender)}</p>

          <p class="mt-1.5 text-xs font-semibold text-slate-700 line-clamp-2 leading-snug">
            ${escapeHtml(p.shortDiagnosis || p.diagnosis)}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-1 pt-1.5 border-t border-slate-100">
          ${
            p.allergy
              ? `<span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-rose-600 text-white">
                  Dị ứng: ${escapeHtml(p.allergy)}
                </span>`
              : ''
          }
          ${(p.tags || [])
            .slice(0, 2)
            .map(
              (tag) => `
              <span class="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/80">
                ${escapeHtml(tag)}
              </span>
            `
            )
            .join('')}
          ${
            remainingTasks > 0
              ? `<span class="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-teal-50 text-teal-700 border border-teal-200/70 ml-auto">
                  ${remainingTasks} việc
                </span>`
              : ''
          }
        </div>
      </div>
    </button>
  `;
}

/* ---------- SCREEN 3: PATIENT DETAIL ---------- */
function renderPatientScreen() {
  const room = getRoomById(state.selectedRoomId);
  const bed = getBed(state.selectedRoomId, state.selectedBedNumber);
  if (!room || !bed || !bed.patient) return '';

  const p = bed.patient;
  const meta = PRIORITY_META[p.priority];
  const remainingTasks = p.checklist.filter((c) => !c.done).length;

  // Tìm bệnh nhân trước / sau trong thứ tự đi buồng toàn khoa
  const seq = getOccupiedBedsSequence();
  const currentIdx = seq.findIndex((x) => x.roomId === room.id && x.bedNumber === bed.bedNumber);
  const prevItem = currentIdx > 0 ? seq[currentIdx - 1] : null;
  const nextItem = currentIdx >= 0 && currentIdx < seq.length - 1 ? seq[currentIdx + 1] : null;

  return `
    <header class="ios-glass ios-safe-top border-b border-slate-200/80 sticky top-0 z-20 px-4 pb-3 sm:px-6 flex items-center justify-between gap-2">
      <div class="flex items-center gap-1.5 min-w-0">
        <button
          onclick="goBackFromPatient()"
          class="p-2.5 -ml-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-slate-100 text-teal-700 transition cursor-pointer shrink-0"
          aria-label="Quay lại"
        >
          ${ICONS.back}
        </button>
        <div class="min-w-0">
          <p class="text-xs font-semibold text-teal-700 truncate">${escapeHtml(room.name)} • Giường 0${bed.bedNumber}</p>
          <h1 class="text-sm sm:text-base font-bold text-slate-900 leading-tight truncate">
            ${escapeHtml(formatPatientName(p.name))} (${p.age}t)
          </h1>
        </div>
      </div>

      <div class="flex items-center gap-1.5 shrink-0">
        <button
          onclick="toggleAnonymize()"
          class="flex items-center gap-1 px-2.5 py-2 min-h-[40px] rounded-xl border text-xs font-semibold transition cursor-pointer ${
            state.anonymize
              ? 'bg-slate-800 text-white border-slate-800'
              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
          }"
          title="Bật/tắt ẩn danh"
        >
          ${state.anonymize ? ICONS.eyeOff : ICONS.eye}
          <span class="hidden sm:inline">${state.anonymize ? 'Ẩn tên' : 'Hiện tên'}</span>
        </button>
        <button
          onclick="openTransferBedModal('${room.id}', ${bed.bedNumber})"
          class="flex items-center gap-1 px-2.5 py-2 min-h-[40px] rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:text-teal-700 hover:border-teal-300 transition cursor-pointer"
          title="Chuyển bệnh nhân sang giường hoặc phòng khác"
        >
          ${ICONS.swap}
          <span class="hidden sm:inline">Chuyển giường</span>
        </button>
        <button
          onclick="openDischargeConfirmModal('${room.id}', ${bed.bedNumber})"
          class="px-2.5 py-2 min-h-[40px] rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition cursor-pointer"
        >
          Xuất viện
        </button>
      </div>
    </header>

    <main class="flex-1 p-4 sm:p-6 space-y-4 ios-main-pb sm:pb-12">
      <!-- BEDSIDE ROUNDING STEPPER (Đi buồng liên tục từng giường) -->
      <section class="bg-white rounded-2xl border border-slate-200 shadow-xs p-2.5 sm:p-3 flex items-center justify-between gap-2">
        <button
          ${prevItem ? `onclick="openPatient('${prevItem.roomId}', ${prevItem.bedNumber}, '${state.previousView}')"` : 'disabled'}
          class="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold transition ${
            prevItem
              ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer'
              : 'bg-slate-50 text-slate-300 cursor-not-allowed'
          }"
        >
          ${ICONS.chevronLeft}
          <span class="hidden sm:inline">${prevItem ? `${escapeHtml(prevItem.roomName)} G0${prevItem.bedNumber}` : 'Đầu danh sách'}</span>
          <span class="sm:hidden">Trước</span>
        </button>

        <button
          onclick="togglePatientRoundedToday()"
          class="flex-1 max-w-xs inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            p.roundedToday
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
              : 'bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200'
          }"
        >
          <span>${p.roundedToday ? '✓ Đã điểm bệnh hôm nay' : 'Đánh dấu đã điểm bệnh'}</span>
        </button>

        <button
          ${nextItem ? `onclick="openPatient('${nextItem.roomId}', ${nextItem.bedNumber}, '${state.previousView}')"` : 'disabled'}
          class="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold transition ${
            nextItem
              ? 'bg-teal-600 hover:bg-teal-700 text-white cursor-pointer shadow-xs'
              : 'bg-slate-50 text-slate-300 cursor-not-allowed'
          }"
        >
          <span class="hidden sm:inline">${nextItem ? `${escapeHtml(nextItem.roomName)} G0${nextItem.bedNumber}` : 'Hết khoa'}</span>
          <span class="sm:hidden">Tiếp</span>
          ${ICONS.chevronRight}
        </button>
      </section>

      <!-- 1. PATIENT HEADER CARD -->
      <section class="bg-white rounded-2xl border ${meta.border} shadow-xs overflow-hidden">
        <div class="h-1.5 w-full ${meta.topBar}"></div>
        <div class="p-4 sm:p-5 space-y-3.5">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="text-xl font-extrabold text-slate-900">${escapeHtml(formatPatientName(p.name))}</h2>
                <span class="px-2.5 py-0.5 rounded-lg text-xs font-bold bg-sky-100 text-sky-800">
                  ${escapeHtml(p.dayTag)}
                </span>
              </div>
              <p class="text-sm text-slate-500 mt-0.5">${p.age} tuổi • ${escapeHtml(p.gender)} • ${escapeHtml(room.name)} - Giường 0${bed.bedNumber}</p>
            </div>

            <div class="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
              ${['green', 'yellow', 'red']
                .map((level) => {
                  const active = p.priority === level;
                  const activeClasses =
                    level === 'red'
                      ? 'bg-rose-500 text-white shadow-xs'
                      : level === 'yellow'
                      ? 'bg-amber-400 text-slate-900 shadow-xs'
                      : 'bg-emerald-500 text-white shadow-xs';
                  return `
                    <button
                      onclick="setPatientPriority('${level}')"
                      class="px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        active ? activeClasses : 'text-slate-600 hover:bg-slate-200/70'
                      }"
                    >
                      ${PRIORITY_META[level].label.split(' ')[0]}
                    </button>
                  `;
                })
                .join('')}
            </div>
          </div>

          ${
            p.allergy
              ? `<div class="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-600 text-white text-xs sm:text-sm font-bold shadow-xs">
                  ${ICONS.alert}
                  <span>CẢNH BÁO DỊ ỨNG THUỐC: ${escapeHtml(p.allergy)}</span>
                </div>`
              : ''
          }

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-sm">
            <div class="sm:col-span-2">
              <span class="text-xs font-bold uppercase tracking-wide text-slate-400">Chẩn đoán chính</span>
              <p class="font-bold text-slate-900 mt-0.5">${escapeHtml(p.diagnosis)}</p>
            </div>
            <div>
              <span class="text-xs font-bold uppercase tracking-wide text-slate-400">Bệnh kèm</span>
              <p class="text-slate-700 mt-0.5">${escapeHtml(p.comorbidities || 'Không ghi nhận')}</p>
            </div>
            <div>
              <span class="text-xs font-bold uppercase tracking-wide text-slate-400">Lý do nhập viện</span>
              <p class="text-slate-700 mt-0.5">${escapeHtml(p.admissionReason || '—')}</p>
            </div>
          </div>
        </div>
      </section>

      <!-- 2. CLINICAL HIGHLIGHTS BLOCK -->
      <section class="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5 space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-bold text-slate-900 uppercase tracking-wide">Theo dõi lâm sàng nổi bật</h3>
          <button
            onclick="openEditClinicalModal()"
            class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 transition cursor-pointer"
          >
            ${ICONS.edit}
            <span>Sửa hồ sơ & lâm sàng</span>
          </button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
            <p class="text-xs font-bold text-sky-700 mb-1">Sinh hiệu & Bilan</p>
            <p class="text-slate-700 text-xs sm:text-sm leading-relaxed">${escapeHtml(p.vitals || 'Ổn định')}</p>
          </div>
          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
            <p class="text-xs font-bold text-teal-700 mb-1">Dẫn lưu / Vết thương</p>
            <p class="text-slate-700 text-xs sm:text-sm leading-relaxed">${escapeHtml(p.drainsWounds || 'Không có')}</p>
          </div>
          <div class="p-3 rounded-xl bg-amber-50/70 border border-amber-200/70">
            <p class="text-xs font-bold text-amber-800 mb-1">CLS chờ KQ / Bất thường</p>
            <p class="text-slate-800 text-xs sm:text-sm leading-relaxed">${escapeHtml(p.pendingLabs || 'Không có')}</p>
          </div>
        </div>
      </section>

      <!-- 2.5. QUICK CLINICAL SCORES BLOCK (THANG ĐIỂM LÂM SÀNG NHANH) -->
      <section class="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 class="text-sm font-bold text-slate-900 uppercase tracking-wide">Thang điểm lâm sàng nhanh</h3>
            <p class="text-[11px] text-slate-500">Chạm để tính nhanh & lưu trực tiếp vào hồ sơ hoặc diễn tiến</p>
          </div>
          <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200/70 shrink-0">
            ${(p.scores || []).length} đã lưu
          </span>
        </div>

        <!-- Quick Calculator Launch Chips -->
        <div class="flex flex-wrap gap-1.5">
          ${CLINICAL_SCORE_CATALOG.map(
            (sc) => `
            <button
              type="button"
              onclick="openClinicalScoreModal('${sc.id}')"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-50 hover:bg-teal-50 text-slate-700 hover:text-teal-800 border border-slate-200 hover:border-teal-300 transition cursor-pointer"
            >
              <span>+ ${escapeHtml(sc.short)}</span>
            </button>
          `
          ).join('')}
        </div>

        <!-- Saved Scores List -->
        ${
          p.scores && p.scores.length > 0
            ? `
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            ${p.scores
              .map((sc) => {
                const style = SCORE_SEVERITY_STYLES[sc.severity] || SCORE_SEVERITY_STYLES.green;
                return `
                  <div class="p-3 rounded-xl border ${style.pill} flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onclick="openClinicalScoreModal('${escapeHtml(sc.toolId)}')"
                      title="Bấm để tính lại thang điểm này"
                      class="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="w-2 h-2 rounded-full ${style.dot} shrink-0"></span>
                        <span class="text-xs font-extrabold">${escapeHtml(sc.label)}:</span>
                        <span class="text-xs font-extrabold underline decoration-dotted">${escapeHtml(sc.valueText)}</span>
                      </div>
                      <p class="text-[11px] font-semibold mt-0.5 leading-snug opacity-90">${escapeHtml(sc.level)}</p>
                      <p class="text-[10px] opacity-70 mt-0.5">${escapeHtml(sc.date)}</p>
                    </button>
                    <button
                      type="button"
                      onclick="deletePatientScore('${escapeHtml(sc.id)}')"
                      title="Xóa kết quả thang điểm"
                      class="p-1 rounded-lg opacity-60 hover:opacity-100 hover:bg-black/5 transition cursor-pointer shrink-0"
                    >
                      ${ICONS.trash}
                    </button>
                  </div>
                `;
              })
              .join('')}
          </div>
        `
            : `<p class="text-xs text-slate-400 italic">Chưa ghi nhận thang điểm nào — chọn VAS, NEWS2, ABI, Wells, Caprini hoặc GCS ở trên để tính nhanh.</p>`
        }
      </section>

      <!-- 3. CHECKLIST BLOCK -->
      <section class="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-sm font-bold text-slate-900 uppercase tracking-wide">Việc cần làm hôm nay</h3>
          <div class="flex items-center gap-2">
            <button
              type="button"
              onclick="openWardSettingsModal('templates')"
              class="text-[11px] font-semibold text-teal-700 hover:underline cursor-pointer"
            >
              ⚙ Tùy chỉnh gói
            </button>
            <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full ${
              remainingTasks > 0 ? 'bg-teal-50 text-teal-700' : 'bg-emerald-50 text-emerald-700'
            }">
              ${remainingTasks > 0 ? `Còn ${remainingTasks} việc` : 'Đã hoàn thành hết'}
            </span>
          </div>
        </div>

        <!-- 1-Tap Specialty Checklist Bundles -->
        ${
          getTemplatesConfig().checklistBundles.length > 0
            ? `
          <div>
            <p class="text-[11px] font-semibold text-slate-400 mb-1.5">Gói checklist 1 chạm theo chuyên khoa:</p>
            <div class="flex flex-wrap gap-1.5">
              ${getTemplatesConfig()
                .checklistBundles.map(
                  (bundle) => `
                <button
                  type="button"
                  onclick="applyChecklistBundle('${escapeHtml(bundle.id)}')"
                  title="Thêm ${bundle.items.length} đầu việc của gói ${escapeHtml(bundle.name)}"
                  class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-50/80 hover:bg-sky-100 text-sky-800 border border-sky-200/80 transition cursor-pointer"
                >
                  <span>+ ${escapeHtml(bundle.name)}</span>
                  <span class="text-[10px] opacity-70">(${bundle.items.length})</span>
                </button>
              `
                )
                .join('')}
            </div>
          </div>
        `
            : ''
        }

        <div class="space-y-2">
          ${
            p.checklist.length === 0
              ? `<p class="text-xs text-slate-400 italic py-2">Chưa có đầu việc nào cho hôm nay.</p>`
              : p.checklist
                  .map(
                    (item) => `
                <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl border transition ${
                  item.done ? 'bg-slate-50 border-slate-100' : 'bg-white border-slate-200'
                }">
                  <button
                    onclick="toggleChecklistItem('${item.id}')"
                    class="flex items-center gap-3 flex-1 min-h-[40px] py-0.5 text-left cursor-pointer"
                  >
                    <span class="w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition ${
                      item.done
                        ? 'bg-teal-600 border-teal-600 text-white'
                        : 'bg-white border-slate-300'
                    }">
                      ${item.done ? ICONS.check : ''}
                    </span>
                    <span class="text-sm ${item.done ? 'line-through text-slate-400' : 'text-slate-800 font-medium'}">
                      ${escapeHtml(item.text)}
                    </span>
                  </button>
                  <button
                    onclick="deleteChecklistItem('${item.id}')"
                    class="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition cursor-pointer"
                    title="Xóa việc"
                  >
                    ${ICONS.trash}
                  </button>
                </div>
              `
                  )
                  .join('')
          }
        </div>

        <form onsubmit="handleAddTask(event)" class="flex items-center gap-2 pt-1">
          <input
            id="new-task-input"
            type="text"
            placeholder="Thêm việc mới (VD: Rút dẫn lưu, Hội chẩn...)"
            class="flex-1 px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500"
          />
          <button
            type="submit"
            class="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition cursor-pointer shrink-0"
          >
            Thêm
          </button>
        </form>
      </section>

      <!-- 4. TODAY'S PROGRESS NOTE INPUT -->
      <section class="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-sm font-bold text-slate-900 uppercase tracking-wide">Ghi diễn tiến hôm nay</h3>
          <button
            type="button"
            onclick="simulateVoiceInput()"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              state.isRecordingVoice
                ? 'bg-rose-600 text-white voice-recording'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }"
          >
            ${ICONS.mic}
            <span>${state.isRecordingVoice ? 'Đang nghe...' : 'Nhập giọng nói'}</span>
          </button>
        </div>

        <div>
          <div class="flex items-center justify-between gap-2 mb-1.5">
            <p class="text-[11px] font-semibold text-slate-400">Mẫu câu tắt theo chuyên khoa (chạm để chèn nhanh):</p>
            <button
              type="button"
              onclick="openWardSettingsModal('templates')"
              class="text-[11px] font-semibold text-teal-700 hover:underline cursor-pointer shrink-0"
            >
              ⚙ Sửa mẫu câu
            </button>
          </div>
          <div class="flex flex-wrap gap-1.5">
            ${getTemplatesConfig()
              .quickTemplates.map(
                (tpl, idx) => `
              <button
                type="button"
                onclick="insertQuickTemplateAt(${idx})"
                class="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-teal-50/80 hover:bg-teal-100 text-teal-800 border border-teal-200/70 transition cursor-pointer text-left"
              >
                + ${escapeHtml(tpl)}
              </button>
            `
              )
              .join('')}
          </div>
        </div>

        <textarea
          id="progress-note-textarea"
          rows="3"
          oninput="setNoteDraft(this.value)"
          placeholder="Nhập diễn tiến lâm sàng buổi sáng..."
          class="w-full p-3.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 leading-relaxed"
        >${escapeHtml(state.noteDraft)}</textarea>

        <div class="flex items-center justify-between gap-2">
          <span class="text-[11px] text-slate-400">Lưu diễn tiến sẽ tự đánh dấu ✓ Đã điểm bệnh</span>
          <button
            type="button"
            onclick="saveProgressNote()"
            class="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold shadow-xs transition cursor-pointer"
          >
            Lưu diễn tiến
          </button>
        </div>
      </section>

      <!-- 5. PROGRESS TIMELINE -->
      <section class="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5 space-y-3">
        <h3 class="text-sm font-bold text-slate-900 uppercase tracking-wide">Lịch sử diễn tiến theo ngày</h3>

        <div class="relative pl-4 border-l-2 border-teal-200 space-y-4">
          ${
            p.notes.length === 0
              ? `<p class="text-xs text-slate-400 italic">Chưa có ghi nhận diễn tiến.</p>`
              : p.notes
                  .map(
                    (note, idx) => `
                <div class="relative">
                  <span class="absolute -left-[21px] top-1.5 w-3 h-3 rounded-full border-2 border-white ${
                    idx === 0 ? 'bg-teal-600' : 'bg-slate-300'
                  }"></span>
                  <div class="p-3.5 rounded-xl ${
                    idx === 0 ? 'bg-teal-50/50 border border-teal-200/70' : 'bg-slate-50 border border-slate-200/60'
                  }">
                    <div class="flex items-center justify-between gap-2 mb-1">
                      <span class="text-xs font-bold ${idx === 0 ? 'text-teal-800' : 'text-slate-500'}">
                        ${escapeHtml(note.date)}
                      </span>
                      ${
                        idx === 0
                          ? `<span class="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-teal-100 text-teal-800">Mới nhất</span>`
                          : ''
                      }
                    </div>
                    <p class="text-sm text-slate-800 leading-relaxed whitespace-pre-line">${escapeHtml(note.content)}</p>
                  </div>
                </div>
              `
                  )
                  .join('')
          }
        </div>
      </section>
    </main>
  `;
}

/* =========================================================================
   6. NAVIGATION & INTERACTION HANDLERS
   ========================================================================= */
function goOverview() {
  state.view = 'overview';
  render();
}

function openRoom(roomId, filterOverride = null) {
  state.selectedRoomId = roomId;
  if (filterOverride !== null) {
    state.roomFilter = filterOverride;
  }
  state.view = 'room';
  render();
}

function setRoomFilter(filterId) {
  state.roomFilter = filterId;
  render();
}

/* --- Clinical Score Calculator Modal & State --- */
let activeScoreDraft = null;

function openClinicalScoreModal(toolId = 'vas') {
  const bed = getBed(state.selectedRoomId, state.selectedBedNumber);
  if (!bed || !bed.patient) return;
  activeScoreDraft = createInitialScoreDraft(toolId, bed.patient);
  renderClinicalScoreModal();
}

function renderClinicalScoreModal() {
  if (!activeScoreDraft) return;
  const bed = getBed(state.selectedRoomId, state.selectedBedNumber);
  if (!bed || !bed.patient) return;
  const meta = CLINICAL_SCORE_CATALOG.find((c) => c.id === activeScoreDraft.toolId) || CLINICAL_SCORE_CATALOG[0];
  const res = computeClinicalScore(activeScoreDraft);

  openModal(`
    <div class="bg-white rounded-2xl w-full max-w-lg shadow-xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
      <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
        <div class="min-w-0">
          <h2 class="text-base font-bold text-slate-900 truncate">${escapeHtml(meta.name)}</h2>
          <p class="text-xs text-teal-700 font-semibold truncate">${escapeHtml(formatPatientName(bed.patient.name))} (${bed.patient.age}t)</p>
        </div>
        <button onclick="closeModal()" class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer shrink-0">✕</button>
      </div>

      <!-- Quick Switcher Between 7 Clinical Scores -->
      <div class="px-5 pt-3 pb-2.5 border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto">
        ${CLINICAL_SCORE_CATALOG.map(
          (sc) => `
          <button
            type="button"
            onclick="openClinicalScoreModal('${sc.id}')"
            class="px-2.5 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
              activeScoreDraft.toolId === sc.id
                ? 'bg-teal-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }"
          >
            ${escapeHtml(sc.short)}
          </button>
        `
        ).join('')}
      </div>

      <div id="clinical-score-body" class="p-5 space-y-4 overflow-y-auto flex-1">
        ${renderScoreCalculatorBody(activeScoreDraft, escapeHtml)}
      </div>

      <div class="px-5 py-3.5 bg-slate-50 border-t border-slate-200 space-y-2">
        <div id="clinical-score-suggestion">
          ${renderScorePrioritySuggestionHtml(res, bed.patient)}
        </div>
        <div class="flex flex-wrap items-center justify-end gap-2">
          <button type="button" onclick="closeModal()" class="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-200/70 transition cursor-pointer">
            Đóng
          </button>
          <button
            type="button"
            onclick="saveClinicalScore(false)"
            class="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-slate-800 hover:bg-slate-900 text-white transition cursor-pointer"
          >
            Lưu vào hồ sơ
          </button>
          <button
            type="button"
            onclick="saveClinicalScore(true)"
            class="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-teal-600 hover:bg-teal-700 text-white shadow-xs transition cursor-pointer"
          >
            Lưu & chèn diễn tiến
          </button>
        </div>
      </div>
    </div>
  `);
}

function renderScorePrioritySuggestionHtml(res, patient) {
  if (!res || !res.suggestPriority || !patient || patient.priority === res.suggestPriority) return '';
  return `
    <button
      type="button"
      onclick="applyScorePrioritySuggestion('${res.suggestPriority}')"
      class="w-full py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
        res.suggestPriority === 'red'
          ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-300'
          : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
      }"
    >
      ⚠️ Điểm cảnh báo cao — Bấm để chuyển sang ${PRIORITY_META[res.suggestPriority].label}
    </button>
  `;
}

function updateScoreDraftField(field, value, rerenderBody = false) {
  if (!activeScoreDraft) return;
  activeScoreDraft[field] = value;
  const bed = getBed(state.selectedRoomId, state.selectedBedNumber);
  if (rerenderBody) {
    const bodyEl = document.getElementById('clinical-score-body');
    if (bodyEl) {
      bodyEl.innerHTML = renderScoreCalculatorBody(activeScoreDraft, escapeHtml);
    }
  } else {
    const resultEl = document.getElementById('clinical-score-result');
    if (resultEl) {
      resultEl.innerHTML = renderScoreResultCard(activeScoreDraft, escapeHtml);
    }
  }
  const sugEl = document.getElementById('clinical-score-suggestion');
  if (sugEl && bed && bed.patient) {
    sugEl.innerHTML = renderScorePrioritySuggestionHtml(computeClinicalScore(activeScoreDraft), bed.patient);
  }
}

function toggleScoreChecklistItem(itemId) {
  if (!activeScoreDraft || !activeScoreDraft.checked) return;
  activeScoreDraft.checked[itemId] = !activeScoreDraft.checked[itemId];
  renderClinicalScoreModal();
}

function applyScorePrioritySuggestion(level) {
  setPatientPriority(level);
  renderClinicalScoreModal();
}

function saveClinicalScore(insertIntoNote = false) {
  if (!activeScoreDraft) return;
  const bed = getBed(state.selectedRoomId, state.selectedBedNumber);
  if (!bed || !bed.patient) return;
  const res = computeClinicalScore(activeScoreDraft);
  if (!res || !res.valueText || res.valueText === '—') {
    showToast('Vui lòng nhập đầy đủ thông số hợp lệ trước khi lưu.', 'error');
    return;
  }

  if (!Array.isArray(bed.patient.scores)) {
    bed.patient.scores = [];
  }
  bed.patient.scores.unshift({
    id: 'sc-' + Date.now(),
    toolId: res.toolId,
    label: res.label,
    valueText: res.valueText,
    severity: res.severity,
    level: res.level,
    date: getCurrentTimeLabel(),
  });

  if (insertIntoNote && res.noteLine) {
    const current = (state.noteDraft || '').trim();
    state.noteDraft = current ? `${current}\n${res.noteLine}` : res.noteLine;
  }

  saveData();
  closeModal();
  render();
  showToast(
    insertIntoNote
      ? `Đã lưu ${res.label} (${res.valueText}) & chèn vào diễn tiến!`
      : `Đã lưu ${res.label}: ${res.valueText} vào hồ sơ!`
  );
}

function deletePatientScore(scoreId) {
  const bed = getBed(state.selectedRoomId, state.selectedBedNumber);
  if (!bed || !bed.patient || !Array.isArray(bed.patient.scores)) return;
  bed.patient.scores = bed.patient.scores.filter((s) => s.id !== scoreId);
  saveData();
  render();
  showToast('Đã xóa kết quả thang điểm', 'info');
}

function openPatient(roomId, bedNumber, fromView = 'room') {
  state.previousView = fromView;
  state.selectedRoomId = roomId;
  state.selectedBedNumber = bedNumber;
  state.noteDraft = '';
  state.isRecordingVoice = false;
  state.view = 'patient';
  render();
}

function goBackFromPatient() {
  if (state.previousView === 'overview') {
    goOverview();
  } else {
    openRoom(state.selectedRoomId);
  }
}

function startQuickRound() {
  const seq = getOccupiedBedsSequence();
  const nextUnrounded = seq.find((item) => !item.patient.roundedToday) || seq[0];
  if (!nextUnrounded) {
    showToast('Hiện chưa có bệnh nhân nào trong khoa.', 'info');
    return;
  }
  openPatient(nextUnrounded.roomId, nextUnrounded.bedNumber, 'overview');
}

function togglePatientRoundedToday() {
  const bed = getBed(state.selectedRoomId, state.selectedBedNumber);
  if (!bed || !bed.patient) return;
  hapticTap(12);
  bed.patient.roundedToday = !bed.patient.roundedToday;
  saveData();
  render();
  showToast(bed.patient.roundedToday ? 'Đã đánh dấu điểm bệnh hôm nay ✓' : 'Đã bỏ đánh dấu điểm bệnh', 'info');
}

function toggleDarkMode() {
  hapticTap(8);
  state.darkMode = !state.darkMode;
  saveUiPrefs({ darkMode: state.darkMode, appIcon: state.appIcon, handoverFormat: state.handoverFormat });
  render();
  showToast(state.darkMode ? 'Đã bật Chế độ Trực đêm dịu mắt' : 'Đã chuyển sang Chế độ Ban ngày', 'info');
}

function selectAppIcon(iconKey) {
  state.appIcon = iconKey === 'clipboard' ? 'clipboard' : 'pulse';
  saveUiPrefs({ darkMode: state.darkMode, appIcon: state.appIcon, handoverFormat: state.handoverFormat });
  applyThemeAndIcon();
  render();
  if (!document.getElementById('modal-root').classList.contains('hidden')) {
    openWardSettingsModal('logo');
  }
  showToast(
    state.appIcon === 'pulse'
      ? 'Đã chọn Logo Mẫu 1: Ống nghe & Nhịp tim'
      : 'Đã chọn Logo Mẫu 2: Bảng điểm bệnh'
  );
}

function setNoteDraft(val) {
  state.noteDraft = val;
}

function setOverviewFilter(filterId) {
  hapticTap(8);
  state.overviewFilter = filterId;
  render();
}

function handleOverviewSearch(value) {
  state.searchQuery = value;
  const grid = document.getElementById('overview-rooms-grid');
  if (grid) {
    grid.innerHTML = renderOverviewRoomsHtml();
  }
  const heading = document.getElementById('overview-filter-heading');
  if (heading) {
    heading.innerHTML = renderOverviewFilterHeadingHtml();
  }
  const clearBtn = document.getElementById('overview-search-clear-btn');
  if (clearBtn) {
    if (value) clearBtn.classList.remove('hidden');
    else clearBtn.classList.add('hidden');
  }
}

function clearOverviewSearch() {
  state.searchQuery = '';
  render();
}

function resetOverviewFilters() {
  state.overviewFilter = 'all';
  state.searchQuery = '';
  render();
}

function toggleAnonymize() {
  hapticTap(8);
  state.anonymize = !state.anonymize;
  render();
  showToast(state.anonymize ? 'Đã bật chế độ ẩn danh tên bệnh nhân' : 'Đã tắt chế độ ẩn danh', 'info');
}

function setPatientPriority(level) {
  const bed = getBed(state.selectedRoomId, state.selectedBedNumber);
  if (!bed || !bed.patient) return;
  hapticTap(12);
  bed.patient.priority = level;
  saveData();
  render();
  showToast(`Đã chuyển mức độ ưu tiên sang: ${PRIORITY_META[level].label}`);
}

function toggleChecklistItem(itemId) {
  const bed = getBed(state.selectedRoomId, state.selectedBedNumber);
  if (!bed || !bed.patient) return;
  const item = bed.patient.checklist.find((c) => c.id === itemId);
  if (item) {
    hapticTap(10);
    item.done = !item.done;
    saveData();
    render();
  }
}

function deleteChecklistItem(itemId) {
  const bed = getBed(state.selectedRoomId, state.selectedBedNumber);
  if (!bed || !bed.patient) return;
  bed.patient.checklist = bed.patient.checklist.filter((c) => c.id !== itemId);
  saveData();
  render();
}

function handleAddTask(e) {
  e.preventDefault();
  const input = document.getElementById('new-task-input');
  const text = input ? input.value.trim() : '';
  if (!text) return;

  const bed = getBed(state.selectedRoomId, state.selectedBedNumber);
  if (!bed || !bed.patient) return;

  bed.patient.checklist.push({
    id: 'task-' + Date.now(),
    text,
    done: false,
  });
  saveData();
  render();
  showToast('Đã thêm đầu việc mới');
}

function applyChecklistBundle(bundleId) {
  const bed = getBed(state.selectedRoomId, state.selectedBedNumber);
  if (!bed || !bed.patient) return;
  const bundle = getTemplatesConfig().checklistBundles.find((b) => b.id === bundleId);
  if (!bundle) return;

  const existingNorm = new Set(bed.patient.checklist.map((c) => normalizeVietnamese(c.text)));
  let added = 0;
  bundle.items.forEach((text, idx) => {
    const norm = normalizeVietnamese(text);
    if (!existingNorm.has(norm)) {
      bed.patient.checklist.push({
        id: `task-${Date.now()}-${idx}`,
        text,
        done: false,
      });
      existingNorm.add(norm);
      added++;
    }
  });

  if (added === 0) {
    showToast(`Các đầu việc của gói "${bundle.name}" đã có sẵn trong danh sách.`, 'info');
    return;
  }
  saveData();
  render();
  showToast(`Đã thêm ${added} đầu việc từ gói "${bundle.name}"!`);
}

function insertQuickTemplateAt(idx) {
  const list = getTemplatesConfig().quickTemplates;
  if (list[idx]) insertQuickTemplate(list[idx]);
}

function insertQuickTemplate(phrase) {
  const textarea = document.getElementById('progress-note-textarea');
  const current = (textarea ? textarea.value : state.noteDraft).trim();
  const updated = current ? `${current}. ${phrase}` : phrase;
  state.noteDraft = updated;
  if (textarea) {
    textarea.value = updated;
    textarea.focus();
  }
}

function simulateVoiceInput() {
  if (state.isRecordingVoice) return;

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechRecognition) {
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'vi-VN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      state.isRecordingVoice = true;
      render();
      showToast('Đang nghe giọng nói tiếng Việt...', 'info');

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript.trim();
        if (transcript) {
          const current = state.noteDraft.trim();
          state.noteDraft = current ? `${current}\n${transcript}` : transcript;
          showToast('Đã chuyển giọng nói thành văn bản!');
        }
        state.isRecordingVoice = false;
        render();
      };

      recognition.onerror = () => {
        state.isRecordingVoice = false;
        runSimulatedVoiceFallback();
      };

      recognition.onend = () => {
        if (state.isRecordingVoice) {
          state.isRecordingVoice = false;
          render();
        }
      };

      recognition.start();
      return;
    } catch (err) {
      console.warn('Web Speech API không khả dụng, chuyển sang mô phỏng:', err);
    }
  }

  runSimulatedVoiceFallback();
}

function runSimulatedVoiceFallback() {
  state.isRecordingVoice = true;
  render();
  showToast('Đang mô phỏng nhận diện giọng nói...', 'info');

  setTimeout(() => {
    const phrase = VOICE_SIMULATION_PHRASES[Math.floor(Math.random() * VOICE_SIMULATION_PHRASES.length)];
    const current = state.noteDraft.trim();
    state.noteDraft = current ? `${current}\n${phrase}` : phrase;
    state.isRecordingVoice = false;
    render();
    showToast('Đã chuyển giọng nói thành văn bản!');
  }, 1300);
}

function saveProgressNote() {
  const textarea = document.getElementById('progress-note-textarea');
  const content = (textarea ? textarea.value : state.noteDraft).trim();
  if (!content) {
    showToast('Vui lòng nhập nội dung diễn tiến trước khi lưu', 'error');
    return;
  }

  const bed = getBed(state.selectedRoomId, state.selectedBedNumber);
  if (!bed || !bed.patient) return;

  bed.patient.notes.unshift({
    id: 'note-' + Date.now(),
    date: getCurrentTimeLabel(),
    content,
  });
  bed.patient.roundedToday = true;
  state.noteDraft = '';
  saveData();
  render();
  showToast('Đã lưu diễn tiến & đánh dấu đã điểm bệnh ✓');
}

/* =========================================================================
   7. MODALS
   ========================================================================= */
function openModal(html) {
  const root = document.getElementById('modal-root');
  root.innerHTML = html;
  const dialog = root.firstElementChild;
  if (dialog) {
    dialog.classList.add('ios-sheet-anim', 'mobile-sheet-dialog', 'rounded-t-3xl', 'sm:rounded-2xl', 'ios-safe-bottom');
    // Chèn thanh kéo Bottom Sheet chuẩn iOS ở đỉnh modal trên điện thoại
    const handle = document.createElement('div');
    handle.className = 'sm:hidden flex items-center justify-center pt-2.5 pb-1 shrink-0 cursor-grab';
    handle.innerHTML = '<span class="w-10 h-1 rounded-full bg-slate-300/90"></span>';
    dialog.insertBefore(handle, dialog.firstChild);

    // Cho phép vuốt nhẹ xuống tại thanh kéo để đóng Bottom Sheet trên điện thoại
    let sheetStartY = 0;
    handle.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches && e.touches.length === 1) sheetStartY = e.touches[0].clientY;
      },
      { passive: true }
    );
    handle.addEventListener(
      'touchend',
      (e) => {
        if (e.changedTouches && e.changedTouches.length === 1) {
          if (e.changedTouches[0].clientY - sheetStartY > 55) closeModal();
        }
      },
      { passive: true }
    );
  }
  root.classList.remove('hidden');
  root.classList.add('flex');
  if (document.body && document.body.style) {
    document.body.style.overflow = 'hidden';
  }
}

function closeModal() {
  const root = document.getElementById('modal-root');
  root.classList.add('hidden');
  root.classList.remove('flex');
  root.innerHTML = '';
  if (document.body && document.body.style) {
    document.body.style.overflow = '';
  }
}

/* --- Modal: Start New Day (+1 ngày ĐT/HP cho cả khoa) --- */
function incrementDayTag(tag) {
  if (!tag) return 'N2';
  const m = String(tag).trim().match(/^([A-Za-zÀ-ỹ\s]*?)(\d+)$/);
  if (m) {
    return `${m[1]}${parseInt(m[2], 10) + 1}`;
  }
  return tag;
}

function openNewDayModal() {
  const stats = getGlobalStats();
  openModal(`
    <div class="bg-white rounded-2xl w-full max-w-md shadow-xl border border-slate-200 p-5 space-y-4">
      <div class="flex items-start gap-3">
        <div class="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
          ${ICONS.sunrise}
        </div>
        <div>
          <h2 class="text-base font-bold text-slate-900">Bước sang ngày đi buồng mới?</h2>
          <p class="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
            Hệ thống sẽ tự động tăng <strong>+1 ngày</strong> nhãn điều trị/hậu phẫu (VD: <code>HP2 → HP3</code>, <code>N3 → N4</code>) cho toàn bộ <strong>${stats.totalPatients} bệnh nhân</strong> và đặt lại trạng thái <em>Chưa điểm bệnh</em> cho buổi sáng mới.
          </p>
        </div>
      </div>
      <div class="flex justify-end gap-2 pt-2 border-t border-slate-100">
        <button onclick="closeModal()" class="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer">Hủy</button>
        <button onclick="confirmNewDay()" class="px-4 py-2 rounded-xl text-sm font-bold bg-teal-600 hover:bg-teal-700 text-white cursor-pointer">Xác nhận (+1 ngày)</button>
      </div>
    </div>
  `);
}

function confirmNewDay() {
  let count = 0;
  state.data.rooms.forEach((room) => {
    room.beds.forEach((bed) => {
      if (bed.patient) {
        bed.patient.dayTag = incrementDayTag(bed.patient.dayTag);
        bed.patient.roundedToday = false;
        count++;
      }
    });
  });
  saveData();
  closeModal();
  render();
  showToast(`Chào ngày mới! Đã tăng +1 ngày ĐT/HP cho ${count} bệnh nhân.`);
}

/* --- Modal: Transfer Bed / Change Room --- */
function openTransferBedModal(fromRoomId, fromBedNumber) {
  const bed = getBed(fromRoomId, fromBedNumber);
  if (!bed || !bed.patient) return;
  const fromRoom = getRoomById(fromRoomId);

  const emptyBeds = [];
  state.data.rooms.forEach((room) => {
    room.beds.forEach((b) => {
      if (!b.patient) {
        emptyBeds.push({ roomId: room.id, roomName: room.name, bedNumber: b.bedNumber });
      }
    });
  });

  openModal(`
    <div class="bg-white rounded-2xl w-full max-w-md shadow-xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh]">
      <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h2 class="text-base font-bold text-slate-900">Chuyển giường / Đổi phòng</h2>
          <p class="text-xs text-slate-500">
            ${escapeHtml(formatPatientName(bed.patient.name))} • Hiện tại: ${escapeHtml(fromRoom.name)} - G0${fromBedNumber}
          </p>
        </div>
        <button onclick="closeModal()" class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer">✕</button>
      </div>

      <div class="p-5 overflow-y-auto space-y-2.5">
        ${
          emptyBeds.length === 0
            ? `<p class="text-sm text-slate-500 text-center py-6">Hiện tại toàn khoa không còn giường trống.</p>`
            : `<p class="text-xs font-semibold text-slate-500 mb-2">Chọn giường trống để chuyển bệnh nhân tới (${emptyBeds.length} giường trống):</p>
              <div class="grid grid-cols-2 gap-2">
                ${emptyBeds
                  .map(
                    (eb) => `
                  <button
                    onclick="confirmTransferBed('${fromRoomId}', ${fromBedNumber}, '${eb.roomId}', ${eb.bedNumber})"
                    class="p-3 rounded-xl border border-slate-200 hover:border-teal-500 hover:bg-teal-50/50 text-left transition cursor-pointer"
                  >
                    <p class="text-xs font-bold text-slate-900">${escapeHtml(eb.roomName)}</p>
                    <p class="text-xs font-semibold text-teal-700">Giường 0${eb.bedNumber}</p>
                  </button>
                `
                  )
                  .join('')}
              </div>`
        }
      </div>

      <div class="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
        <button onclick="closeModal()" class="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-200/70 cursor-pointer">Đóng</button>
      </div>
    </div>
  `);
}

function confirmTransferBed(fromRoomId, fromBedNum, toRoomId, toBedNum) {
  const src = getBed(fromRoomId, fromBedNum);
  const dst = getBed(toRoomId, toBedNum);
  if (!src || !src.patient || !dst || dst.patient) return;

  dst.patient = src.patient;
  src.patient = null;
  state.selectedRoomId = toRoomId;
  state.selectedBedNumber = toBedNum;
  saveData();
  closeModal();
  render();
  const targetRoom = getRoomById(toRoomId);
  showToast(`Đã chuyển bệnh nhân sang ${targetRoom.name} - G0${toBedNum}`);
}

/* --- Modal 1: Shift Handover (Priority & SBAR) --- */
function generateHandoverText(format = state.handoverFormat) {
  const lines = [];
  if (format === 'sbar') {
    lines.push(`BÀN GIAO TRỰC CHUẨN SBAR — ${state.data.departmentName.toUpperCase()}`);
    lines.push(`Ngày: ${getFormattedToday()}`);
    lines.push('====================================');

    const critical = [];
    state.data.rooms.forEach((room) => {
      room.beds.forEach((bed) => {
        if (!bed.patient) return;
        const p = bed.patient;
        if (p.priority === 'red' || p.priority === 'yellow') {
          critical.push({ roomName: room.name, bedNumber: bed.bedNumber, p });
        }
      });
    });

    critical.sort((a, b) => (a.p.priority === 'red' ? -1 : 1) - (b.p.priority === 'red' ? -1 : 1));

    if (critical.length === 0) {
      lines.push('\nToàn khoa ổn định, không có ca Cờ Đỏ / Cờ Vàng cần lưu ý đặc biệt.');
      return lines.join('\n');
    }

    critical.forEach(({ roomName, bedNumber, p }, idx) => {
      const flag = p.priority === 'red' ? '🔴 NẶNG' : '🟡 THEO DÕI';
      const pending = p.checklist.filter((c) => !c.done).map((c) => c.text);
      const latestNote = p.notes && p.notes.length > 0 ? p.notes[0].content : 'Chưa ghi thêm';
      const scoresStr =
        p.scores && p.scores.length > 0
          ? ` | Thang điểm: ${p.scores.slice(0, 3).map((s) => `${s.label} ${s.valueText}`).join(', ')}`
          : '';
      lines.push(`\n${idx + 1}. [${flag}] ${roomName}-G0${bedNumber} • ${formatPatientName(p.name)} (${p.age}t, ${p.dayTag})`);
      lines.push(`   S (Tình trạng): ${p.diagnosis}${p.allergy ? ` | ⚠️ DỊ ỨNG: ${p.allergy}` : ''}`);
      lines.push(`   B (Bệnh nền/Lý do): ${p.comorbidities || 'Không bệnh nền'} — ${p.admissionReason || ''}`);
      lines.push(`   A (Đánh giá): ${p.vitals || 'Ổn định'}${scoresStr}. ${p.drainsWounds || ''} Diễn tiến: ${latestNote}`);
      lines.push(
        `   R (Đề xuất/Theo dõi): ${[p.pendingLabs, ...pending].filter(Boolean).join('; ') || 'Tiếp tục y lệnh hiện tại'}`
      );
    });

    return lines.join('\n');
  }

  lines.push(`BÀN GIAO TRỰC — ${state.data.departmentName.toUpperCase()}`);
  lines.push(`Ngày: ${getFormattedToday()}`);
  lines.push('====================================');

  const redCases = [];
  const yellowCases = [];
  const pendingTasksList = [];

  state.data.rooms.forEach((room) => {
    room.beds.forEach((bed) => {
      if (!bed.patient) return;
      const p = bed.patient;
      const name = formatPatientName(p.name);
      const loc = `${room.name}-G0${bed.bedNumber}`;
      const pending = p.checklist.filter((c) => !c.done);
      const latestNote = p.notes && p.notes.length > 0 ? p.notes[0].content : '';
      const scoresStr =
        p.scores && p.scores.length > 0
          ? ` | Thang điểm: ${p.scores.slice(0, 3).map((s) => `${s.label} ${s.valueText}`).join(', ')}`
          : '';

      if (p.priority === 'red') {
        redCases.push(
          `• [${loc}] ${name} (${p.age}t, ${p.dayTag}) — ${p.shortDiagnosis || p.diagnosis}\n` +
            `   - Lâm sàng: ${p.vitals || 'Theo dõi sát'}${scoresStr}${p.allergy ? ` | DỊ ỨNG: ${p.allergy}` : ''}\n` +
            (latestNote ? `   - Diễn tiến mới nhất: ${latestNote}\n` : '') +
            (p.pendingLabs ? `   - CLS: ${p.pendingLabs}\n` : '') +
            (pending.length ? `   - Việc cần theo dõi đêm nay: ${pending.map((t) => t.text).join('; ')}` : '')
        );
      } else if (p.priority === 'yellow') {
        yellowCases.push(
          `• [${loc}] ${name} (${p.age}t, ${p.dayTag}) — ${p.shortDiagnosis || p.diagnosis}\n` +
            `   - Lưu ý: ${p.pendingLabs || p.vitals || 'Theo dõi diễn tiến'}${scoresStr}` +
            (latestNote ? `\n   - Diễn tiến mới nhất: ${latestNote}` : '') +
            (pending.length ? `\n   - Việc cần làm: ${pending.map((t) => t.text).join('; ')}` : '')
        );
      } else if (pending.length) {
        pendingTasksList.push(`• [${loc}] ${name}: ${pending.map((t) => t.text).join('; ')}`);
      }
    });
  });

  lines.push(`\n🔴 CA NẶNG / ƯU TIÊN (${redCases.length} ca):`);
  lines.push(redCases.length ? redCases.join('\n') : 'Không có ca cờ Đỏ.');

  lines.push(`\n🟡 CA THEO DÕI SÁT (${yellowCases.length} ca):`);
  lines.push(yellowCases.length ? yellowCases.join('\n') : 'Không có ca cờ Vàng.');

  if (pendingTasksList.length) {
    lines.push(`\n📋 VIỆC CÒN LẠI Ở CÁC CA ỔN ĐỊNH:`);
    lines.push(pendingTasksList.join('\n'));
  }

  return lines.join('\n');
}

function switchHandoverFormat(fmt) {
  state.handoverFormat = fmt === 'sbar' ? 'sbar' : 'priority';
  saveUiPrefs({ darkMode: state.darkMode, appIcon: state.appIcon, handoverFormat: state.handoverFormat });
  openHandoverModal();
}

async function shareHandoverText() {
  const el = document.getElementById('handover-textarea');
  const text = el ? el.value : generateHandoverText();
  if (navigator.share) {
    try {
      await navigator.share({
        title: `Bàn giao trực — ${state.data.departmentName}`,
        text,
      });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  copyTextToClipboard(text);
}

function openHandoverModal() {
  const handoverText = generateHandoverText(state.handoverFormat);
  openModal(`
    <div class="bg-white rounded-2xl w-full max-w-xl shadow-xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh]">
      <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h2 class="text-base font-bold text-slate-900">Tổng hợp Bàn giao trực</h2>
          <p class="text-xs text-slate-500">Tự động gom các ca Cờ Đỏ, Cờ Vàng và đầu việc chưa xong</p>
        </div>
        <button onclick="closeModal()" class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer">✕</button>
      </div>

      <div class="px-5 pt-3.5 flex items-center gap-2">
        <button
          onclick="switchHandoverFormat('priority')"
          class="px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
            state.handoverFormat === 'priority'
              ? 'bg-teal-600 text-white shadow-xs'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }"
        >
          Theo mức ưu tiên
        </button>
        <button
          onclick="switchHandoverFormat('sbar')"
          class="px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
            state.handoverFormat === 'sbar'
              ? 'bg-teal-600 text-white shadow-xs'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }"
        >
          Chuẩn SBAR quốc tế
        </button>
      </div>

      <div class="p-5 overflow-y-auto flex-1">
        <textarea
          id="handover-textarea"
          rows="13"
          class="w-full p-3.5 text-xs sm:text-sm font-mono bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
        >${escapeHtml(handoverText)}</textarea>
      </div>
      <div class="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2">
        <button onclick="closeModal()" class="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-200/70 transition cursor-pointer">
          Đóng
        </button>
        <button
          onclick="shareHandoverText()"
          class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 transition cursor-pointer"
        >
          ${ICONS.share}
          <span>Chia sẻ (Zalo...)</span>
        </button>
        <button
          onclick="copyTextToClipboard(document.getElementById('handover-textarea').value)"
          class="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-teal-600 hover:bg-teal-700 text-white shadow-xs transition cursor-pointer"
        >
          Sao chép
        </button>
      </div>
    </div>
  `);
}

/* --- Modal 2: Add Patient to Empty Bed --- */
function openAddPatientModal(roomId, bedNumber) {
  const room = getRoomById(roomId);
  openModal(`
    <div class="bg-white rounded-2xl w-full max-w-lg shadow-xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
      <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h2 class="text-base font-bold text-slate-900">Thêm bệnh nhân mới</h2>
          <p class="text-xs text-teal-700 font-semibold">${escapeHtml(room.name)} • Giường 0${bedNumber}</p>
        </div>
        <button onclick="closeModal()" class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer">✕</button>
      </div>

      <form onsubmit="handleAddPatientSubmit(event, '${roomId}', ${bedNumber})" class="p-5 space-y-3.5 overflow-y-auto text-sm">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div class="sm:col-span-2">
            <label class="block text-xs font-bold text-slate-600 mb-1">Họ và tên *</label>
            <input required name="name" type="text" placeholder="VD: Nguyễn Văn An" class="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-600 mb-1">Tuổi *</label>
            <input required name="age" type="number" min="1" max="120" placeholder="55" class="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500" />
          </div>
        </div>

        <div class="grid grid-cols-3 gap-3">
          <div>
            <label class="block text-xs font-bold text-slate-600 mb-1">Giới tính</label>
            <select name="gender" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-teal-500">
              <option value="Nam">Nam</option>
              <option value="Nữ">Nữ</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-600 mb-1">Ngày ĐT / HP</label>
            <input name="dayTag" type="text" value="N1" placeholder="N1 / HP1" class="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-600 mb-1">Ưu tiên</label>
            <select name="priority" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-teal-500">
              <option value="green">Ổn định (Xanh)</option>
              <option value="yellow">Theo dõi (Vàng)</option>
              <option value="red">Nặng (Đỏ)</option>
            </select>
          </div>
        </div>

        <div>
          <label class="block text-xs font-bold text-slate-600 mb-1">Chẩn đoán chính *</label>
          <input required name="diagnosis" type="text" placeholder="VD: Viêm ruột thừa cấp, Tràn dịch màng phổi..." class="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500" />
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-bold text-slate-600 mb-1">Bệnh kèm</label>
            <input name="comorbidities" type="text" placeholder="THA, ĐTĐ type 2..." class="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500" />
          </div>
          <div>
            <label class="block text-xs font-bold text-rose-600 mb-1">Dị ứng thuốc (nếu có)</label>
            <input name="allergy" type="text" placeholder="Để trống nếu không" class="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-rose-400" />
          </div>
        </div>

        <div>
          <label class="block text-xs font-bold text-slate-600 mb-1">Lý do nhập viện</label>
          <input name="admissionReason" type="text" placeholder="VD: Đau bụng hố chậu phải 1 ngày..." class="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500" />
        </div>

        <div class="pt-3 flex items-center justify-end gap-2 border-t border-slate-100">
          <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer">Hủy</button>
          <button type="submit" class="px-5 py-2 rounded-xl text-sm font-bold bg-teal-600 hover:bg-teal-700 text-white cursor-pointer">Lưu bệnh nhân</button>
        </div>
      </form>
    </div>
  `);
}

function handleAddPatientSubmit(e, roomId, bedNumber) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const bed = getBed(roomId, bedNumber);
  if (!bed) return;

  const diagnosis = fd.get('diagnosis').trim();
  bed.patient = {
    id: 'p-' + Date.now(),
    name: fd.get('name').trim(),
    age: parseInt(fd.get('age'), 10) || 40,
    gender: fd.get('gender'),
    priority: fd.get('priority'),
    dayTag: (fd.get('dayTag') || 'N1').trim(),
    roundedToday: false,
    diagnosis,
    shortDiagnosis: diagnosis.length > 36 ? diagnosis.slice(0, 36) + '…' : diagnosis,
    comorbidities: (fd.get('comorbidities') || '').trim(),
    admissionReason: (fd.get('admissionReason') || '').trim(),
    allergy: (fd.get('allergy') || '').trim(),
    vitals: 'Sinh hiệu ổn định lúc nhập khoa',
    drainsWounds: 'Chưa ghi nhận',
    pendingLabs: 'Chờ xét nghiệm cơ bản',
    tags: ['Mới nhập'],
    scores: [],
    checklist: [{ id: 'c-' + Date.now(), text: 'Đánh giá lâm sàng & xem CLS ban đầu', done: false }],
    notes: [
      {
        id: 'n-' + Date.now(),
        date: getCurrentTimeLabel(),
        content: 'Bệnh nhân mới nhập phòng. Đã tiếp nhận và theo dõi theo y lệnh.',
      },
    ],
  };

  saveData();
  closeModal();
  render();
  showToast(`Đã tiếp nhận bệnh nhân vào Giường 0${bedNumber}`);
}

/* --- Modal 3: Edit Full Patient Profile & Clinical Info --- */
function openEditClinicalModal() {
  const bed = getBed(state.selectedRoomId, state.selectedBedNumber);
  if (!bed || !bed.patient) return;
  const p = bed.patient;

  openModal(`
    <div class="bg-white rounded-2xl w-full max-w-lg shadow-xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
      <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <h2 class="text-base font-bold text-slate-900">Chỉnh sửa hồ sơ & lâm sàng</h2>
        <button onclick="closeModal()" class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer">✕</button>
      </div>
      <form onsubmit="handleEditClinicalSubmit(event)" class="p-5 space-y-3 overflow-y-auto text-sm">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div class="sm:col-span-2">
            <label class="block text-xs font-bold text-slate-600 mb-1">Chẩn đoán chính</label>
            <input name="diagnosis" type="text" value="${escapeHtml(p.diagnosis)}" class="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-600 mb-1">Ngày ĐT / HP</label>
            <input name="dayTag" type="text" value="${escapeHtml(p.dayTag)}" class="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500" />
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-bold text-slate-600 mb-1">Bệnh kèm</label>
            <input name="comorbidities" type="text" value="${escapeHtml(p.comorbidities || '')}" class="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500" />
          </div>
          <div>
            <label class="block text-xs font-bold text-rose-600 mb-1">Dị ứng thuốc</label>
            <input name="allergy" type="text" value="${escapeHtml(p.allergy || '')}" placeholder="Để trống nếu không" class="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-rose-400" />
          </div>
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-600 mb-1">Thẻ gắn nhanh trên sơ đồ (ngăn cách bằng dấu phẩy)</label>
          <input name="tags" type="text" value="${escapeHtml((p.tags || []).join(', '))}" placeholder="VD: Dẫn lưu 180ml, Chờ XQ phổi" class="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500" />
        </div>
        <div>
          <label class="block text-xs font-bold text-sky-700 mb-1">Sinh hiệu & Bilan đáng chú ý</label>
          <textarea name="vitals" rows="2" class="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500">${escapeHtml(p.vitals)}</textarea>
        </div>
        <div>
          <label class="block text-xs font-bold text-teal-700 mb-1">Dẫn lưu / Đường truyền / Vết thương</label>
          <textarea name="drainsWounds" rows="2" class="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500">${escapeHtml(p.drainsWounds)}</textarea>
        </div>
        <div>
          <label class="block text-xs font-bold text-amber-800 mb-1">Cận lâm sàng chờ KQ / Bất thường</label>
          <textarea name="pendingLabs" rows="2" class="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500">${escapeHtml(p.pendingLabs)}</textarea>
        </div>
        <div class="pt-3 flex justify-end gap-2 border-t border-slate-100">
          <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer">Hủy</button>
          <button type="submit" class="px-5 py-2 rounded-xl text-sm font-bold bg-teal-600 hover:bg-teal-700 text-white cursor-pointer">Cập nhật</button>
        </div>
      </form>
    </div>
  `);
}

function handleEditClinicalSubmit(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const bed = getBed(state.selectedRoomId, state.selectedBedNumber);
  if (!bed || !bed.patient) return;

  const diag = (fd.get('diagnosis') || bed.patient.diagnosis).trim();
  bed.patient.diagnosis = diag;
  bed.patient.shortDiagnosis = diag.length > 38 ? diag.slice(0, 38) + '…' : diag;
  bed.patient.dayTag = (fd.get('dayTag') || bed.patient.dayTag).trim();
  bed.patient.comorbidities = (fd.get('comorbidities') || '').trim();
  bed.patient.allergy = (fd.get('allergy') || '').trim();
  bed.patient.tags = (fd.get('tags') || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  bed.patient.vitals = (fd.get('vitals') || '').trim();
  bed.patient.drainsWounds = (fd.get('drainsWounds') || '').trim();
  bed.patient.pendingLabs = (fd.get('pendingLabs') || '').trim();

  saveData();
  closeModal();
  render();
  showToast('Đã cập nhật hồ sơ lâm sàng');
}

/* --- Modal 4: Confirm Discharge --- */
function openDischargeConfirmModal(roomId, bedNumber) {
  const bed = getBed(roomId, bedNumber);
  if (!bed || !bed.patient) return;
  openModal(`
    <div class="bg-white rounded-2xl w-full max-w-sm shadow-xl border border-slate-200 p-5 space-y-4">
      <div>
        <h2 class="text-base font-bold text-slate-900">Xác nhận cho xuất viện?</h2>
        <p class="text-sm text-slate-600 mt-1">
          Bệnh nhân <strong>${escapeHtml(formatPatientName(bed.patient.name))}</strong> sẽ được xóa khỏi Giường 0${bedNumber} và giường sẽ chuyển sang trạng thái trống.
        </p>
      </div>
      <div class="flex justify-end gap-2">
        <button onclick="closeModal()" class="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer">Hủy</button>
        <button onclick="confirmDischarge('${roomId}', ${bedNumber})" class="px-4 py-2 rounded-xl text-sm font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer">Cho xuất viện</button>
      </div>
    </div>
  `);
}

function confirmDischarge(roomId, bedNumber) {
  const bed = getBed(roomId, bedNumber);
  if (bed) {
    bed.patient = null;
    saveData();
  }
  closeModal();
  if (state.previousView === 'overview') {
    goOverview();
  } else {
    openRoom(roomId);
  }
  showToast(`Giường 0${bedNumber} đã trống`);
}

/* --- Modal 5: Confirm Reset Demo Data --- */
function openResetConfirmModal() {
  openModal(`
    <div class="bg-white rounded-2xl w-full max-w-sm shadow-xl border border-slate-200 p-5 space-y-4">
      <div>
        <h2 class="text-base font-bold text-slate-900">Đặt lại dữ liệu mẫu?</h2>
        <p class="text-sm text-slate-600 mt-1">
          Toàn bộ thay đổi bạn đã nhập sẽ được khôi phục về dữ liệu bệnh nhân ban đầu.
        </p>
      </div>
      <div class="flex justify-end gap-2">
        <button onclick="closeModal()" class="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer">Hủy</button>
        <button onclick="confirmResetDemo()" class="px-4 py-2 rounded-xl text-sm font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer">Đặt lại</button>
      </div>
    </div>
  `);
}

function confirmResetDemo() {
  state.data = getDefaultData();
  state.data.rooms.forEach((r) => r.beds.forEach((b) => { if (b.patient) b.patient.roundedToday = false; }));
  saveData();
  closeModal();
  goOverview();
  showToast('Đã khôi phục dữ liệu mẫu ban đầu');
}

/* --- Modal 6: Export Excel / JSON Backup / Google Drive Sync --- */
function buildExportTableData(useAnonymize) {
  const headers = [
    'Ngày điểm bệnh',
    'Phòng',
    'Giường',
    'Họ và tên',
    'Tuổi',
    'Giới tính',
    'Mức độ ưu tiên',
    'Ngày ĐT/HP',
    'Trạng thái điểm bệnh',
    'Chẩn đoán chính',
    'Bệnh kèm',
    'Dị ứng thuốc',
    'Sinh hiệu & Bilan',
    'Thang điểm lâm sàng',
    'Dẫn lưu / Vết thương',
    'CLS chờ KQ',
    'Việc chưa xong',
    'Diễn tiến mới nhất',
  ];

  const todayStr = getIsoDateToday();
  const rows = [headers];

  state.data.rooms.forEach((room) => {
    room.beds.forEach((bed) => {
      if (!bed.patient) return;
      const p = bed.patient;
      const displayName = useAnonymize
        ? p.name
            .trim()
            .split(/\s+/)
            .map((w) => w.charAt(0).toUpperCase())
            .join('.')
        : p.name;
      const pendingTasks = p.checklist
        .filter((c) => !c.done)
        .map((c) => c.text)
        .join('; ');
      const scoresStr =
        p.scores && p.scores.length > 0
          ? p.scores.map((s) => `${s.label}: ${s.valueText} (${s.level})`).join('; ')
          : '';
      const latestNote = p.notes && p.notes.length > 0 ? `[${p.notes[0].date}] ${p.notes[0].content}` : '';

      rows.push([
        todayStr,
        room.name,
        `G0${bed.bedNumber}`,
        displayName,
        String(p.age),
        p.gender,
        PRIORITY_META[p.priority].label,
        p.dayTag,
        p.roundedToday ? 'Đã điểm' : 'Chưa điểm',
        p.diagnosis,
        p.comorbidities || '',
        p.allergy || 'Không',
        p.vitals || '',
        scoresStr,
        p.drainsWounds || '',
        p.pendingLabs || '',
        pendingTasks || 'Đã xong',
        latestNote,
      ]);
    });
  });

  return rows;
}

function exportToExcelCsv() {
  const checkbox = document.getElementById('export-anonymize-checkbox');
  const useAnonymize = checkbox ? checkbox.checked : state.anonymize;
  const rows = buildExportTableData(useAnonymize);

  const csvContent =
    '\uFEFF' +
    rows
      .map((row) =>
        row
          .map((cell) => {
            const str = String(cell ?? '').replace(/\r?\n/g, ' ');
            return `"${str.replace(/"/g, '""')}"`;
          })
          .join(',')
      )
      .join('\r\n');

  try {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `DiemBenh_${getIsoDateToday()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Đã tải file DiemBenh_${getIsoDateToday()}.csv!`);
  } catch (err) {
    showToast('Không thể tải file trực tiếp, hãy dùng nút sao chép sang Google Sheets.', 'error');
  }
}

function exportJsonBackup() {
  try {
    const blob = new Blob([JSON.stringify(state.data, null, 2)], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `WardRounds_Backup_${getIsoDateToday()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Đã tải bản sao lưu dữ liệu (.json)!');
  } catch (err) {
    showToast('Không thể tạo file sao lưu.', 'error');
  }
}

function handleImportJsonBackup(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      if (!parsed || !Array.isArray(parsed.rooms) || parsed.rooms.length === 0) {
        throw new Error('Cấu trúc file không hợp lệ');
      }
      state.data = parsed;
      state.data.driveSync = Object.assign(getDefaultDriveSyncConfig(), state.data.driveSync || {});
      saveData();
      closeModal();
      goOverview();
      showToast('Đã khôi phục dữ liệu từ file sao lưu!');
    } catch (err) {
      showToast('File sao lưu không hợp lệ. Vui lòng chọn đúng file .json của WardRounds.', 'error');
    }
  };
  reader.readAsText(file);
}

function copyTableForGoogleSheets() {
  const checkbox = document.getElementById('export-anonymize-checkbox');
  const useAnonymize = checkbox ? checkbox.checked : state.anonymize;
  const rows = buildExportTableData(useAnonymize);

  const tsvContent = rows
    .map((row) => row.map((cell) => String(cell ?? '').replace(/\t|\r?\n/g, ' ')).join('\t'))
    .join('\n');

  copyTextToClipboard(tsvContent, 'Đã sao chép bảng! Mở Google Sheets/Excel và nhấn Ctrl+V.');
}

function openExportModal() {
  const stats = getGlobalStats();
  const todayIso = getIsoDateToday();
  const syncCfg = state.data.driveSync || getDefaultDriveSyncConfig();

  openModal(`
    <div class="bg-white rounded-2xl w-full max-w-2xl shadow-xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
      <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h2 class="text-base font-bold text-slate-900">Xuất Excel, Sao lưu & Google Drive</h2>
          <p class="text-xs text-slate-500">Tổng cộng ${stats.totalPatients} bệnh nhân • Ngày ${todayIso}</p>
        </div>
        <button onclick="closeModal()" class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer">✕</button>
      </div>

      <div class="p-5 space-y-5 overflow-y-auto flex-1 text-sm">
        <label class="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
          <input
            id="export-anonymize-checkbox"
            type="checkbox"
            ${syncCfg.anonymizeOnSync || state.anonymize ? 'checked' : ''}
            onchange="updateDriveSyncField('anonymizeOnSync', this.checked)"
            class="mt-0.5 w-4 h-4 rounded text-teal-600 focus:ring-teal-500"
          />
          <div>
            <p class="text-xs sm:text-sm font-bold text-slate-800">Ẩn danh tên bệnh nhân khi xuất / đồng bộ (VD: N.V.H)</p>
            <p class="text-[11px] text-slate-500 mt-0.5">Khuyên dùng khi lưu trữ trên Google Drive cá nhân để đảm bảo bảo mật hồ sơ bệnh án.</p>
          </div>
        </label>

        <div class="space-y-2">
          <h3 class="text-xs font-bold uppercase tracking-wider text-slate-500">1. Xuất bảng điểm bệnh & Sao lưu thiết bị</h3>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onclick="exportToExcelCsv()"
              class="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/80 text-left transition cursor-pointer flex flex-col gap-1"
            >
              <div class="inline-flex items-center gap-1.5 text-emerald-800 font-bold text-sm">
                ${ICONS.download}
                <span>Tải file Excel (.csv)</span>
              </div>
              <p class="text-[11px] text-emerald-700/90 leading-relaxed">
                Mở thẳng bằng Microsoft Excel hoặc kéo thả lên Drive (chuẩn UTF-8).
              </p>
            </button>

            <button
              onclick="copyTableForGoogleSheets()"
              class="p-3.5 rounded-xl border border-sky-200 bg-sky-50/70 hover:bg-sky-100/80 text-left transition cursor-pointer flex flex-col gap-1"
            >
              <div class="inline-flex items-center gap-1.5 text-sky-800 font-bold text-sm">
                ${ICONS.table}
                <span>Copy sang Google Sheets</span>
              </div>
              <p class="text-[11px] text-sky-700/90 leading-relaxed">
                Sao chép bảng chuẩn, mở file trên Drive và nhấn <strong>Ctrl+V</strong>.
              </p>
            </button>

            <button
              onclick="exportJsonBackup()"
              class="p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-left transition cursor-pointer flex items-center gap-2.5"
            >
              <span class="text-teal-700">${ICONS.download}</span>
              <div>
                <p class="text-xs font-bold text-slate-800">Sao lưu toàn bộ (.json)</p>
                <p class="text-[11px] text-slate-500">Chuyển dữ liệu sang máy mới</p>
              </div>
            </button>

            <label class="p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-left transition cursor-pointer flex items-center gap-2.5">
              <span class="text-sky-700">${ICONS.upload}</span>
              <div>
                <p class="text-xs font-bold text-slate-800">Khôi phục từ file (.json)</p>
                <p class="text-[11px] text-slate-500">Nạp lại bản sao lưu trước đó</p>
              </div>
              <input type="file" accept="application/json,.json" onchange="handleImportJsonBackup(event)" class="hidden" />
            </label>
          </div>
        </div>

        <div class="space-y-3 pt-4 border-t border-slate-200">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-xs font-bold uppercase tracking-wider text-teal-700 flex items-center gap-1.5">
              ${ICONS.cloud}
              <span>2. Đồng bộ tự động lên Google Drive (Apps Script)</span>
            </h3>
            ${
              syncCfg.lastSyncTime
                ? `<span class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Đã đồng bộ: ${escapeHtml(syncCfg.lastSyncTime)}
                  </span>`
                : `<span class="text-[11px] font-medium text-slate-400">Chưa đồng bộ lần nào</span>`
            }
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Đường dẫn Web App (Google Apps Script URL)</label>
            <div class="flex flex-col sm:flex-row gap-2">
              <input
                id="drive-webapp-url-input"
                type="url"
                value="${escapeHtml(syncCfg.webAppUrl)}"
                oninput="updateDriveSyncField('webAppUrl', this.value.trim())"
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                class="flex-1 px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 font-mono"
              />
              <button
                type="button"
                onclick="syncToGoogleDrive(false)"
                class="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer shrink-0 inline-flex items-center justify-center gap-1.5"
              >
                ${ICONS.cloud}
                <span>Đồng bộ ngay</span>
              </button>
            </div>
          </div>

          <div class="p-3 rounded-xl bg-teal-50/60 border border-teal-200/80 flex flex-wrap items-center justify-between gap-3">
            <label class="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                ${syncCfg.autoSyncEnabled ? 'checked' : ''}
                onchange="updateDriveSyncField('autoSyncEnabled', this.checked)"
                class="w-4 h-4 rounded text-teal-600 focus:ring-teal-500"
              />
              <span class="text-xs sm:text-sm font-bold text-teal-900">Tự động đồng bộ định kỳ mỗi ngày</span>
            </label>

            <div class="flex items-center gap-1.5 text-xs text-teal-800 font-medium">
              <span>Sau lúc:</span>
              <select
                onchange="updateDriveSyncField('autoSyncHour', parseInt(this.value, 10))"
                class="px-2 py-1 rounded-lg border border-teal-300 bg-white font-bold text-teal-900 focus:outline-none"
              >
                ${[7, 8, 9, 10, 11, 12, 14, 16, 17, 20]
                  .map(
                    (h) =>
                      `<option value="${h}" ${syncCfg.autoSyncHour === h ? 'selected' : ''}>${String(h).padStart(
                        2,
                        '0'
                      )}:00</option>`
                  )
                  .join('')}
              </select>
            </div>
          </div>

          <details class="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
            <summary class="px-3.5 py-2.5 text-xs font-bold text-slate-700 cursor-pointer hover:bg-slate-100 transition select-none flex items-center justify-between">
              <span>📋 Xem mã Google Apps Script & Hướng dẫn cài đặt (4 bước miễn phí)</span>
              <span class="text-teal-700">Mở rộng ▾</span>
            </summary>
            <div class="p-3.5 border-t border-slate-200 space-y-3 bg-white">
              <ol class="list-decimal list-inside text-xs text-slate-600 space-y-1 leading-relaxed">
                <li>Tạo 1 file <strong>Google Sheets</strong> mới trên Google Drive (VD: <em>SoDiemBenh_KhoaNgoai</em>).</li>
                <li>Chọn <strong>Tiện ích mở rộng (Extensions) → Apps Script</strong>, xóa mã cũ và dán đoạn mã bên dưới vào.</li>
                <li>Bấm <strong>Triển khai (Deploy) → Tùy chọn triển khai mới → Ứng dụng web (Web App)</strong>. Chọn quyền truy cập: <strong>Bất kỳ ai (Anyone)</strong> rồi bấm Triển khai.</li>
                <li>Sao chép đường dẫn <strong>URL ứng dụng web</strong> dán vào ô phía trên và bấm <strong>Đồng bộ ngay</strong>.</li>
              </ol>
              <div class="relative">
                <button
                  type="button"
                  onclick="copyAppsScriptCode()"
                  class="absolute top-2 right-2 px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold shadow-xs cursor-pointer"
                >
                  Sao chép mã
                </button>
                <pre class="p-3 pt-9 rounded-xl bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto max-h-56 leading-relaxed">${escapeHtml(
                  GOOGLE_APPS_SCRIPT_CODE
                )}</pre>
              </div>
            </div>
          </details>
        </div>
      </div>

      <div class="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
        <button onclick="closeModal()" class="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-200/70 transition cursor-pointer">
          Đóng
        </button>
      </div>
    </div>
  `);
}

function updateDriveSyncField(field, value) {
  if (!state.data.driveSync) {
    state.data.driveSync = getDefaultDriveSyncConfig();
  }
  state.data.driveSync[field] = value;
  saveData();
}

function copyAppsScriptCode() {
  copyTextToClipboard(GOOGLE_APPS_SCRIPT_CODE, 'Đã sao chép mã Google Apps Script!');
}

async function syncToGoogleDrive(isAuto = false) {
  const syncCfg = state.data.driveSync || getDefaultDriveSyncConfig();
  const url = (syncCfg.webAppUrl || '').trim();

  if (!url || !url.startsWith('https://script.google.com/macros/s/')) {
    if (!isAuto) {
      showToast('Vui lòng dán đúng URL Google Apps Script (bắt đầu bằng https://script.google.com/macros/s/...)', 'error');
    }
    return;
  }

  const checkbox = document.getElementById('export-anonymize-checkbox');
  const useAnonymize = checkbox ? checkbox.checked : Boolean(syncCfg.anonymizeOnSync);
  const todayIso = getIsoDateToday();
  const rows = buildExportTableData(useAnonymize);

  const payload = {
    date: todayIso,
    departmentName: state.data.departmentName,
    exportedAt: new Date().toISOString(),
    rows,
  };

  if (!isAuto) {
    showToast('Đang gửi dữ liệu lên Google Drive...', 'info');
  }

  try {
    await fetch(url, {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload),
    });

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} ${String(
      now.getDate()
    ).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}`;

    syncCfg.lastSyncDate = todayIso;
    syncCfg.lastSyncTime = timeStr;
    syncCfg.lastSyncStatus = 'success';
    state.data.driveSync = syncCfg;
    saveData();

    showToast(
      isAuto
        ? `Đã tự động đồng bộ điểm bệnh ngày ${todayIso} lên Google Drive!`
        : `Đã đồng bộ thành công lên Google Sheets & Drive (${timeStr})!`
    );

    if (!document.getElementById('modal-root').classList.contains('hidden')) {
      openExportModal();
    } else {
      render();
    }
  } catch (err) {
    console.error('Lỗi đồng bộ Google Drive:', err);
    syncCfg.lastSyncStatus = 'error';
    saveData();
    if (!isAuto) {
      showToast('Không thể kết nối Google Drive. Kiểm tra lại mạng hoặc URL Web App.', 'error');
    }
  }
}

function checkAutoDriveSync() {
  const syncCfg = state.data.driveSync;
  if (!syncCfg || !syncCfg.autoSyncEnabled || !syncCfg.webAppUrl) return;

  const now = new Date();
  const todayIso = getIsoDateToday();
  if (now.getHours() >= (syncCfg.autoSyncHour || 10) && syncCfg.lastSyncDate !== todayIso) {
    syncToGoogleDrive(true);
  }
}

/* --- Modal 7: Ward Settings + Home Screen App Icon Studio --- */
let settingsDraft = null;
let settingsTab = 'ward'; // 'ward' | 'templates' | 'logo'
let editingBundleId = null;

function createNextRoomName(roomList) {
  if (roomList.length > 0) {
    const lastName = roomList[roomList.length - 1].name || '';
    const match = lastName.match(/^(.*?)(\d+)\s*$/);
    if (match) {
      const prefix = match[1];
      const nextNum = parseInt(match[2], 10) + 1;
      return `${prefix}${nextNum}`;
    }
  }
  return `Phòng ${roomList.length + 1}`;
}

async function triggerNativePwaInstall() {
  if (!deferredInstallPrompt) {
    showToast('Trên iPhone: mở Safari → nút Chia sẻ (⬆️) → Thêm vào MH chính.', 'info');
    return;
  }
  deferredInstallPrompt.prompt();
  const res = await deferredInstallPrompt.userChoice;
  if (res && res.outcome === 'accepted') {
    showToast('Đang cài WardRounds ra màn hình chính!');
  }
  deferredInstallPrompt = null;
}

function applySpecialtyPreset(presetId) {
  state.data.templatesConfig = cloneSpecialtyPreset(presetId);
  editingBundleId = null;
  saveData();
  render();
  openWardSettingsModal('templates');
  const preset = SPECIALTY_PRESETS[presetId];
  showToast(`Đã nạp bộ mẫu chuyên khoa: ${preset ? preset.name : presetId}`);
}

function handleAddQuickTemplate(e) {
  e.preventDefault();
  const input = document.getElementById('new-quick-template-input');
  const text = input ? input.value.trim() : '';
  if (!text) return;
  const cfg = getTemplatesConfig();
  cfg.quickTemplates.push(text);
  saveData();
  render();
  openWardSettingsModal('templates');
  showToast('Đã thêm mẫu câu tắt mới!');
}

function deleteQuickTemplate(idx) {
  const cfg = getTemplatesConfig();
  if (cfg.quickTemplates.length <= 1) {
    showToast('Cần giữ ít nhất 1 mẫu câu tắt.', 'error');
    return;
  }
  cfg.quickTemplates.splice(idx, 1);
  saveData();
  render();
  openWardSettingsModal('templates');
}

function startEditBundle(bundleId) {
  editingBundleId = bundleId;
  openWardSettingsModal('templates');
}

function cancelEditBundle() {
  editingBundleId = null;
  openWardSettingsModal('templates');
}

function handleSaveChecklistBundle(e) {
  e.preventDefault();
  const nameEl = document.getElementById('bundle-name-input');
  const itemsEl = document.getElementById('bundle-items-textarea');
  const name = nameEl ? nameEl.value.trim() : '';
  const items = (itemsEl ? itemsEl.value : '')
    .split('\n')
    .map((line) => line.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean);

  if (!name || items.length === 0) {
    showToast('Vui lòng nhập tên gói và ít nhất 1 đầu việc (mỗi dòng 1 việc).', 'error');
    return;
  }

  const cfg = getTemplatesConfig();
  if (editingBundleId) {
    const existing = cfg.checklistBundles.find((b) => b.id === editingBundleId);
    if (existing) {
      existing.name = name;
      existing.items = items;
    }
    editingBundleId = null;
    showToast(`Đã cập nhật gói checklist "${name}"!`);
  } else {
    cfg.checklistBundles.push({
      id: 'bundle-' + Date.now(),
      name,
      items,
    });
    showToast(`Đã tạo gói checklist "${name}" (${items.length} việc)!`);
  }

  saveData();
  render();
  openWardSettingsModal('templates');
}

function deleteChecklistBundle(bundleId) {
  const cfg = getTemplatesConfig();
  cfg.checklistBundles = cfg.checklistBundles.filter((b) => b.id !== bundleId);
  if (editingBundleId === bundleId) editingBundleId = null;
  saveData();
  render();
  openWardSettingsModal('templates');
  showToast('Đã xóa gói checklist', 'info');
}

function renderTemplatesSettingsTabHtml() {
  const cfg = getTemplatesConfig();
  const editingBundle = editingBundleId ? cfg.checklistBundles.find((b) => b.id === editingBundleId) : null;

  return `
    <div class="p-5 space-y-5 overflow-y-auto flex-1 text-sm">
      <!-- 1. Specialty Presets -->
      <div class="space-y-2">
        <p class="text-xs font-bold uppercase tracking-wider text-slate-500">1. Nạp nhanh theo chuyên khoa</p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          ${Object.values(SPECIALTY_PRESETS)
            .map(
              (preset) => `
            <button
              type="button"
              onclick="applySpecialtyPreset('${preset.id}')"
              class="p-2.5 rounded-xl border text-left transition cursor-pointer ${
                cfg.specialtyId === preset.id
                  ? 'border-teal-600 bg-teal-50/70 text-teal-900 font-bold ring-1 ring-teal-500/30'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold'
              }"
            >
              <p class="text-xs leading-snug">${escapeHtml(preset.name)}</p>
              <p class="text-[10px] opacity-75 font-normal mt-0.5">${preset.quickTemplates.length} câu tắt • ${preset.checklistBundles.length} gói checklist</p>
            </button>
          `
            )
            .join('')}
        </div>
      </div>

      <!-- 2. Custom Quick Templates -->
      <div class="space-y-2.5 pt-4 border-t border-slate-200">
        <div class="flex items-center justify-between">
          <p class="text-xs font-bold uppercase tracking-wider text-teal-700">2. Mẫu câu tắt diễn tiến (${cfg.quickTemplates.length})</p>
        </div>
        <div class="space-y-1.5 max-h-44 overflow-y-auto pr-1">
          ${cfg.quickTemplates
            .map(
              (tpl, idx) => `
            <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
              <span class="text-slate-800 leading-snug flex-1">${escapeHtml(tpl)}</span>
              <button
                type="button"
                onclick="deleteQuickTemplate(${idx})"
                title="Xóa mẫu câu này"
                class="p-1 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer shrink-0"
              >
                ${ICONS.trash}
              </button>
            </div>
          `
            )
            .join('')}
        </div>
        <form onsubmit="handleAddQuickTemplate(event)" class="flex items-center gap-2">
          <input
            id="new-quick-template-input"
            type="text"
            placeholder="Nhập mẫu câu tắt mới..."
            class="flex-1 px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-teal-500"
          />
          <button type="submit" class="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer shrink-0">
            + Thêm
          </button>
        </form>
      </div>

      <!-- 3. Custom Checklist Bundles -->
      <div class="space-y-2.5 pt-4 border-t border-slate-200">
        <p class="text-xs font-bold uppercase tracking-wider text-sky-700">3. Gói Checklist 1 chạm (${cfg.checklistBundles.length})</p>

        <div class="space-y-2">
          ${cfg.checklistBundles
            .map(
              (b) => `
            <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-bold text-slate-900">${escapeHtml(b.name)} <span class="text-sky-700 font-semibold">(${b.items.length} việc)</span></span>
                <div class="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onclick="startEditBundle('${escapeHtml(b.id)}')"
                    class="px-2 py-1 rounded-lg text-[11px] font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 cursor-pointer"
                  >Sửa</button>
                  <button
                    type="button"
                    onclick="deleteChecklistBundle('${escapeHtml(b.id)}')"
                    class="p-1 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                    title="Xóa gói"
                  >${ICONS.trash}</button>
                </div>
              </div>
              <ul class="text-[11px] text-slate-600 list-disc list-inside space-y-0.5">
                ${b.items.map((it) => `<li>${escapeHtml(it)}</li>`).join('')}
              </ul>
            </div>
          `
            )
            .join('')}
        </div>

        <!-- Add / Edit Bundle Form -->
        <form onsubmit="handleSaveChecklistBundle(event)" class="p-3.5 rounded-xl bg-sky-50/60 border border-sky-200/80 space-y-2.5">
          <div class="flex items-center justify-between">
            <p class="text-xs font-bold text-sky-900">
              ${editingBundle ? `Đang sửa gói: ${escapeHtml(editingBundle.name)}` : '+ Tạo gói Checklist mới'}
            </p>
            ${
              editingBundle
                ? `<button type="button" onclick="cancelEditBundle()" class="text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer">Hủy sửa</button>`
                : ''
            }
          </div>
          <input
            id="bundle-name-input"
            type="text"
            value="${editingBundle ? escapeHtml(editingBundle.name) : ''}"
            placeholder="Tên gói (VD: Hậu phẫu thay van tim, Rút DLMP...)"
            class="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-teal-500 font-semibold"
          />
          <textarea
            id="bundle-items-textarea"
            rows="4"
            placeholder="Nhập các đầu việc (mỗi dòng 1 việc)..."
            class="w-full px-3 py-2 text-xs sm:text-sm rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-teal-500 leading-relaxed"
          >${editingBundle ? escapeHtml(editingBundle.items.join('\n')) : ''}</textarea>
          <div class="flex justify-end">
            <button type="submit" class="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer">
              ${editingBundle ? 'Cập nhật gói' : 'Lưu gói mới'}
            </button>
          </div>
        </form>
      </div>
    </div>

    <div class="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end">
      <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-teal-600 hover:bg-teal-700 text-white cursor-pointer">
        Xong
      </button>
    </div>
  `;
}

function openWardSettingsModal(initialTab = 'ward') {
  settingsTab = initialTab === 'logo' ? 'logo' : initialTab === 'templates' ? 'templates' : 'ward';
  settingsDraft = {
    departmentName: state.data.departmentName || 'Phẫu thuật Tim - Lồng Ngực - Mạch máu',
    rooms: state.data.rooms.map((r) => ({
      id: r.id,
      name: r.name,
      occupied: r.beds.filter((b) => b.patient).length,
      isNew: false,
    })),
  };

  openModal(`
    <div class="bg-white rounded-2xl w-full max-w-lg shadow-xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
      <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h2 class="text-base font-bold text-slate-900">Cài đặt Ứng dụng & Chuyên khoa</h2>
          <p class="text-xs text-slate-500">Khoa/phòng, bộ mẫu câu tắt & gói checklist, logo màn hình chính</p>
        </div>
        <button onclick="closeModal()" class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer">✕</button>
      </div>

      <!-- Tabs -->
      <div class="px-5 pt-3 flex items-center gap-1.5 border-b border-slate-100 pb-3 overflow-x-auto">
        <button
          type="button"
          onclick="openWardSettingsModal('ward')"
          class="px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
            settingsTab === 'ward' ? 'bg-teal-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }"
        >
          Khoa & Phòng
        </button>
        <button
          type="button"
          onclick="openWardSettingsModal('templates')"
          class="px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
            settingsTab === 'templates' ? 'bg-teal-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }"
        >
          Mẫu câu & Checklist
        </button>
        <button
          type="button"
          onclick="openWardSettingsModal('logo')"
          class="px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
            settingsTab === 'logo' ? 'bg-teal-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }"
        >
          Logo Màn hình chính
        </button>
      </div>

      ${
        settingsTab === 'templates'
          ? renderTemplatesSettingsTabHtml()
          : settingsTab === 'logo'
          ? `
        <div class="p-5 space-y-4 overflow-y-auto flex-1 text-sm">
          <!-- Phone Home Screen Live Preview -->
          <div class="rounded-2xl p-4 bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 text-white border border-slate-700 shadow-inner">
            <div class="flex items-center justify-between text-[10px] font-semibold text-white/70 mb-4 px-1">
              <span>07:30</span>
              <span class="px-2 py-0.5 rounded-full bg-black/50 text-[9px]">Màn hình chính điện thoại</span>
              <span>5G • 96%</span>
            </div>
            <div class="grid grid-cols-4 gap-3 items-start text-center">
              <div class="flex flex-col items-center gap-1.5 opacity-60">
                <div class="w-13 h-13 ios-squircle bg-white/15 border border-white/15 flex items-center justify-center text-lg">📅</div>
                <span class="text-[10px] text-white/80 truncate w-full">Lịch trực</span>
              </div>
              <div class="flex flex-col items-center gap-1.5">
                <div class="w-13 h-13 ios-squircle overflow-hidden shadow-lg ring-2 ring-teal-300/70">
                  <img src="${getActiveIconSrc()}" alt="WardRounds Home Icon" class="w-full h-full object-cover" />
                </div>
                <span class="text-[10px] font-bold text-white truncate w-full">WardRounds</span>
              </div>
              <div class="flex flex-col items-center gap-1.5 opacity-60">
                <div class="w-13 h-13 ios-squircle bg-white/15 border border-white/15 flex items-center justify-center text-lg">📊</div>
                <span class="text-[10px] text-white/80 truncate w-full">Sheets</span>
              </div>
              <div class="flex flex-col items-center gap-1.5 opacity-60">
                <div class="w-13 h-13 ios-squircle bg-white/15 border border-white/15 flex items-center justify-center text-lg">💬</div>
                <span class="text-[10px] text-white/80 truncate w-full">Zalo</span>
              </div>
            </div>
          </div>

          <!-- Choose Icon Design -->
          <div class="space-y-2">
            <p class="text-xs font-bold text-slate-700">Chọn mẫu Logo Màn hình chính:</p>
            <div class="grid grid-cols-2 gap-3">
              <button
                type="button"
                onclick="selectAppIcon('pulse')"
                class="p-3 rounded-2xl border text-left flex items-center gap-3 transition cursor-pointer ${
                  state.appIcon === 'pulse'
                    ? 'border-teal-600 bg-teal-50/70 ring-2 ring-teal-500/20'
                    : 'border-slate-200 hover:border-slate-300'
                }"
              >
                <img src="${APP_ICONS.pulse}" alt="Mẫu 1" class="w-12 h-12 ios-squircle shadow-xs shrink-0 object-cover" />
                <div class="min-w-0">
                  <p class="text-xs font-bold text-slate-900">Mẫu 1 (Mặc định)</p>
                  <p class="text-[11px] text-slate-500 leading-snug">Ống nghe & Nhịp tim ECG</p>
                </div>
              </button>

              <button
                type="button"
                onclick="selectAppIcon('clipboard')"
                class="p-3 rounded-2xl border text-left flex items-center gap-3 transition cursor-pointer ${
                  state.appIcon === 'clipboard'
                    ? 'border-teal-600 bg-teal-50/70 ring-2 ring-teal-500/20'
                    : 'border-slate-200 hover:border-slate-300'
                }"
              >
                <img src="${APP_ICONS.clipboard}" alt="Mẫu 2" class="w-12 h-12 ios-squircle shadow-xs shrink-0 object-cover" />
                <div class="min-w-0">
                  <p class="text-xs font-bold text-slate-900">Mẫu 2</p>
                  <p class="text-[11px] text-slate-500 leading-snug">Bảng điểm bệnh & Tick</p>
                </div>
              </button>
            </div>
          </div>

          <!-- Install Guide -->
          <div class="p-3.5 rounded-2xl bg-sky-50/80 border border-sky-200/80 space-y-2">
            <p class="text-xs font-bold text-sky-900 flex items-center gap-1.5">
              ${ICONS.phone}
              <span>Cài ra Màn hình chính điện thoại (chạy toàn màn hình)</span>
            </p>
            <ol class="list-decimal list-inside text-[11px] text-sky-800/90 space-y-1 leading-relaxed">
              <li><strong>iPhone (Safari):</strong> Bấm nút <strong>Chia sẻ (⬆️)</strong> → chọn <strong>Thêm vào MH chính</strong> → <strong>Thêm</strong>.</li>
              <li><strong>Android (Chrome):</strong> Bấm menu <strong>⋮</strong> → chọn <strong>Cài đặt ứng dụng / Thêm vào màn hình chính</strong>.</li>
            </ol>
            ${
              deferredInstallPrompt
                ? `<button
                    type="button"
                    onclick="triggerNativePwaInstall()"
                    class="w-full mt-1 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                  >
                    Cài đặt WardRounds ngay trên thiết bị này
                  </button>`
                : ''
            }
          </div>
        </div>
        <div class="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-teal-600 hover:bg-teal-700 text-white cursor-pointer">
            Xong
          </button>
        </div>
      `
          : `
        <form onsubmit="saveWardSettings(event)" class="flex-1 flex flex-col overflow-hidden">
          <div class="p-5 space-y-4 overflow-y-auto flex-1 text-sm">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1.5">Tên khoa / Chuyên khoa *</label>
              <input
                id="settings-dept-input"
                required
                type="text"
                value="${escapeHtml(settingsDraft.departmentName)}"
                oninput="updateSettingsDeptName(this.value)"
                placeholder="VD: Phẫu thuật Tim - Lồng Ngực - Mạch máu, Nội Tim mạch..."
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 font-medium"
              />
            </div>

            <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
              <div>
                <p class="text-xs font-bold text-slate-800">Tổng số phòng bệnh</p>
                <p class="text-[11px] text-slate-500">Mỗi phòng mặc định 6 giường (tối đa 20 phòng)</p>
              </div>
              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  onclick="adjustSettingsRoomCount(-1)"
                  class="w-8 h-8 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 font-bold text-slate-700 flex items-center justify-center cursor-pointer"
                >−</button>
                <input
                  id="settings-room-count-input"
                  type="number"
                  min="1"
                  max="20"
                  value="${settingsDraft.rooms.length}"
                  onchange="setSettingsRoomCount(this.value)"
                  class="w-14 h-8 text-center rounded-lg border border-slate-300 bg-white font-bold text-slate-900 focus:outline-none focus:border-teal-500"
                />
                <button
                  type="button"
                  onclick="adjustSettingsRoomCount(1)"
                  class="w-8 h-8 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 font-bold text-slate-700 flex items-center justify-center cursor-pointer"
                >+</button>
              </div>
            </div>

            <div>
              <div class="flex items-center justify-between mb-2">
                <label class="text-xs font-bold text-slate-700">Danh sách & Tên từng phòng</label>
                <button
                  type="button"
                  onclick="adjustSettingsRoomCount(1)"
                  class="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
                >
                  ${ICONS.plus}
                  <span>Thêm phòng</span>
                </button>
              </div>
              <div id="settings-rooms-list" class="space-y-2">
                ${renderSettingsRoomsListHtml()}
              </div>
            </div>
          </div>

          <div class="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
            <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-200/70 transition cursor-pointer">
              Hủy
            </button>
            <button type="submit" class="px-5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-teal-600 hover:bg-teal-700 text-white shadow-xs transition cursor-pointer">
              Lưu thay đổi
            </button>
          </div>
        </form>
      `
      }
    </div>
  `);
}

function updateSettingsDeptName(val) {
  if (settingsDraft) settingsDraft.departmentName = val;
}

function updateSettingsRoomName(idx, val) {
  if (settingsDraft && settingsDraft.rooms[idx]) {
    settingsDraft.rooms[idx].name = val;
  }
}

function renderSettingsRoomsListHtml() {
  if (!settingsDraft) return '';
  return settingsDraft.rooms
    .map(
      (r, idx) => `
      <div class="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200/80">
        <span class="w-6 text-center text-xs font-bold text-slate-400 shrink-0">${idx + 1}</span>
        <input
          type="text"
          value="${escapeHtml(r.name)}"
          oninput="updateSettingsRoomName(${idx}, this.value)"
          placeholder="Tên phòng..."
          class="flex-1 px-2.5 py-1.5 text-sm rounded-lg bg-white border border-slate-200 focus:outline-none focus:border-teal-500 font-semibold text-slate-800"
        />
        <span class="text-[11px] font-semibold px-2 py-1 rounded-md shrink-0 ${
          r.occupied > 0 ? 'bg-amber-50 text-amber-800 border border-amber-200/70' : 'bg-slate-100 text-slate-500'
        }">
          ${r.occupied}/6 BN
        </span>
        <button
          type="button"
          onclick="removeSettingsRoomAt(${idx})"
          title="Xóa phòng này"
          class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
        >
          ${ICONS.trash}
        </button>
      </div>
    `
    )
    .join('');
}

function refreshSettingsRoomsUI() {
  const listEl = document.getElementById('settings-rooms-list');
  const countEl = document.getElementById('settings-room-count-input');
  if (listEl) listEl.innerHTML = renderSettingsRoomsListHtml();
  if (countEl) countEl.value = settingsDraft.rooms.length;
}

function setSettingsRoomCount(rawVal) {
  if (!settingsDraft) return;
  let target = parseInt(rawVal, 10);
  if (isNaN(target)) target = settingsDraft.rooms.length;
  target = Math.max(1, Math.min(20, target));

  while (settingsDraft.rooms.length < target) {
    settingsDraft.rooms.push({
      id: 'room-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      name: createNextRoomName(settingsDraft.rooms),
      occupied: 0,
      isNew: true,
    });
  }
  if (settingsDraft.rooms.length > target) {
    settingsDraft.rooms = settingsDraft.rooms.slice(0, target);
  }
  refreshSettingsRoomsUI();
}

function adjustSettingsRoomCount(delta) {
  if (!settingsDraft) return;
  setSettingsRoomCount(settingsDraft.rooms.length + delta);
}

function removeSettingsRoomAt(index) {
  if (!settingsDraft) return;
  if (settingsDraft.rooms.length <= 1) {
    showToast('Cần giữ lại ít nhất 1 phòng bệnh.', 'error');
    return;
  }
  settingsDraft.rooms.splice(index, 1);
  refreshSettingsRoomsUI();
}

function saveWardSettings(e) {
  e.preventDefault();
  if (!settingsDraft) return;

  const deptName = (settingsDraft.departmentName || '').trim() || 'Khoa Nội trú';
  const existingMap = new Map(state.data.rooms.map((r) => [r.id, r]));

  const updatedRooms = settingsDraft.rooms.map((draft, idx) => {
    const cleanName = (draft.name || '').trim() || `Phòng ${idx + 1}`;
    if (!draft.isNew && existingMap.has(draft.id)) {
      const orig = existingMap.get(draft.id);
      return {
        ...orig,
        name: cleanName,
        department: deptName,
      };
    }
    return {
      id: draft.id,
      name: cleanName,
      department: deptName,
      beds: [1, 2, 3, 4, 5, 6].map((num) => ({ bedNumber: num, patient: null })),
    };
  });

  state.data.departmentName = deptName;
  state.data.rooms = updatedRooms;

  if (!updatedRooms.some((r) => r.id === state.selectedRoomId)) {
    state.selectedRoomId = updatedRooms[0].id;
  }

  saveData();
  closeModal();
  render();
  showToast(`Đã cập nhật ${deptName} (${updatedRooms.length} phòng)!`);
}

/* =========================================================================
   8. INITIALIZE APP, GESTURES, PWA SERVICE WORKER & GLOBAL BINDINGS
   ========================================================================= */
function initIosSwipeBack() {
  let touchStartX = 0;
  let touchStartY = 0;
  let startedInHorizontalScroll = false;

  document.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      const target = e.target;
      startedInHorizontalScroll = Boolean(
        target && typeof target.closest === 'function' && target.closest('.overflow-x-auto')
      );
    },
    { passive: true }
  );

  document.addEventListener(
    'touchend',
    (e) => {
      if (!e.changedTouches || e.changedTouches.length !== 1) return;
      const modalOpen = !document.getElementById('modal-root').classList.contains('hidden');
      if (modalOpen) return;

      const deltaX = e.changedTouches[0].clientX - touchStartX;
      const deltaY = Math.abs(e.changedTouches[0].clientY - touchStartY);

      // 1. Vuốt từ mép trái sang phải chuẩn iOS để quay lại màn hình trước
      if (touchStartX <= 42 && deltaX >= 75 && deltaY <= 55) {
        hapticTap(8);
        if (state.view === 'patient') {
          goBackFromPatient();
        } else if (state.view === 'room') {
          goOverview();
        }
        return;
      }

      // 2. Vuốt ngang trên màn hình Sơ đồ phòng để chuyển nhanh sang phòng kế tiếp / phòng trước
      if (state.view === 'room' && !startedInHorizontalScroll && touchStartX > 42 && Math.abs(deltaX) >= 85 && deltaY <= 48) {
        const idx = state.data.rooms.findIndex((r) => r.id === state.selectedRoomId);
        if (idx >= 0) {
          if (deltaX < 0 && idx < state.data.rooms.length - 1) {
            hapticTap(8);
            openRoom(state.data.rooms[idx + 1].id);
          } else if (deltaX > 0 && idx > 0) {
            hapticTap(8);
            openRoom(state.data.rooms[idx - 1].id);
          }
        }
      }
    },
    { passive: true }
  );
}

// Expose handlers for inline HTML event attributes
Object.assign(window, {
  goOverview,
  openRoom,
  setRoomFilter,
  openClinicalScoreModal,
  updateScoreDraftField,
  toggleScoreChecklistItem,
  applyScorePrioritySuggestion,
  saveClinicalScore,
  deletePatientScore,
  openPatient,
  goBackFromPatient,
  startQuickRound,
  togglePatientRoundedToday,
  toggleDarkMode,
  selectAppIcon,
  setNoteDraft,
  setOverviewFilter,
  handleOverviewSearch,
  clearOverviewSearch,
  resetOverviewFilters,
  toggleAnonymize,
  setPatientPriority,
  toggleChecklistItem,
  deleteChecklistItem,
  handleAddTask,
  applyChecklistBundle,
  insertQuickTemplateAt,
  insertQuickTemplate,
  applySpecialtyPreset,
  handleAddQuickTemplate,
  deleteQuickTemplate,
  startEditBundle,
  cancelEditBundle,
  handleSaveChecklistBundle,
  deleteChecklistBundle,
  simulateVoiceInput,
  saveProgressNote,
  closeModal,
  openNewDayModal,
  confirmNewDay,
  openTransferBedModal,
  confirmTransferBed,
  openHandoverModal,
  switchHandoverFormat,
  shareHandoverText,
  copyTextToClipboard,
  openAddPatientModal,
  handleAddPatientSubmit,
  openEditClinicalModal,
  handleEditClinicalSubmit,
  openDischargeConfirmModal,
  confirmDischarge,
  openResetConfirmModal,
  confirmResetDemo,
  openExportModal,
  exportToExcelCsv,
  exportJsonBackup,
  handleImportJsonBackup,
  copyTableForGoogleSheets,
  updateDriveSyncField,
  copyAppsScriptCode,
  syncToGoogleDrive,
  openWardSettingsModal,
  updateSettingsDeptName,
  updateSettingsRoomName,
  adjustSettingsRoomCount,
  setSettingsRoomCount,
  removeSettingsRoomAt,
  saveWardSettings,
  triggerNativePwaInstall,
});

function initApp() {
  const modalRoot = document.getElementById('modal-root');
  if (modalRoot) {
    modalRoot.addEventListener('click', (e) => {
      if (e.target.id === 'modal-root') closeModal();
    });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
  });

  window.addEventListener('offline', () => {
    showToast('Đang chạy ngoại tuyến — dữ liệu vẫn lưu an toàn trên điện thoại.', 'info');
  });
  window.addEventListener('online', () => {
    showToast('Đã có kết nối mạng trở lại!', 'success');
    checkAutoDriveSync();
  });

  if ('serviceWorker' in navigator && !window.__WARDROUNDS_DISABLE_SW__) {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('Service Worker đăng ký không khả dụng trong môi trường hiện tại:', err);
    });
  }

  render();
  initIosSwipeBack();
  checkAutoDriveSync();
  setInterval(checkAutoDriveSync, 5 * 60 * 1000);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
