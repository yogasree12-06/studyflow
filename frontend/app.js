/* ═══════════════════════════════════════════════
   StudyFlow – app.js
   Full frontend logic with localStorage support
   ═══════════════════════════════════════════════ */

const API = 'https://project-backend-yscu.onrender.com'; // Change to your backend URL

/* ── STATE ── */
let state = {
  subjects: [],
  sessions: [],
  tasks: []
};

/* ── LOAD / SAVE (localStorage fallback) ── */
function loadState() {
  const saved = localStorage.getItem('studyflow');
  if (saved) state = JSON.parse(saved);
  // Seed defaults if empty
  if (!state.subjects.length) {
    state.subjects = [
      { id: uid(), name: 'Mathematics', color: '#7c6aff' },
      { id: uid(), name: 'Physics',     color: '#3ecf8e' },
      { id: uid(), name: 'Chemistry',   color: '#f5a623' },
      { id: uid(), name: 'English',     color: '#ff5a5a' },
    ];
  }
}

function saveState() {
  localStorage.setItem('studyflow', JSON.stringify(state));
}

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

/* ── API HELPERS (for when backend is connected) ── */
async function apiFetch(path, opts = {}) {
  try {
    const res = await fetch(API + path, {
      headers: { 'Content-Type': 'application/json' },
      ...opts
    });
    if (!res.ok) throw new Error('API error');
    return await res.json();
  } catch {
    return null; // Fall back to localStorage
  }
}

/* ── DATE HELPERS ── */
const DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const SHORT_DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

function todayName() {
  return DAYS[new Date().getDay()];
}

function formatDate(d) {
  if (!d) return '';
  const date = new Date(d);
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/* ── NAVIGATION ── */
document.querySelectorAll('.nav-item').forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();
    const page = link.dataset.page;
    document.querySelectorAll('.nav-item').forEach(l => l.classList.remove('active'));
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    link.classList.add('active');
    document.getElementById('page-' + page).classList.add('active');
    renderPage(page);
    if (window.innerWidth <= 768) sidebar.classList.remove('open');
  });
});

const sidebar = document.getElementById('sidebar');
document.getElementById('menuBtn').addEventListener('click', () => sidebar.classList.toggle('open'));

function renderPage(page) {
  if (page === 'dashboard') renderDashboard();
  if (page === 'timetable') renderTimetable();
  if (page === 'tasks') renderTasks();
  if (page === 'subjects') renderSubjects();
  if (page === 'progress') renderProgress();
}

/* ── TODAY DATE ── */
function setTodayDate() {
  const d = new Date();
  document.getElementById('todayDate').textContent =
    d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
}

/* ═══════════════════════════
   DASHBOARD
═══════════════════════════ */
function renderDashboard() {
  const today = todayName();
  const todaySessions = state.sessions.filter(s => s.day === today);
  const pendingTasks = state.tasks.filter(t => !t.done);

  document.getElementById('stat-today').textContent = todaySessions.length;
  document.getElementById('stat-tasks').textContent = state.tasks.length;
  document.getElementById('stat-done').textContent = state.tasks.filter(t => t.done).length;
  document.getElementById('stat-subjects').textContent = state.subjects.length;

  // Today's schedule
  const sched = document.getElementById('today-schedule');
  if (todaySessions.length === 0) {
    sched.innerHTML = '<p class="empty-msg">No sessions today. Add one!</p>';
  } else {
    sched.innerHTML = todaySessions.sort((a,b) => a.start.localeCompare(b.start)).map(s => {
      const sub = state.subjects.find(x => x.id === s.subjectId);
      const color = sub ? sub.color : '#7c6aff';
      const name = sub ? sub.name : 'Subject';
      return `<div class="session-item" style="border-left-color:${color}">
        <div class="session-dot" style="background:${color}"></div>
        <div class="session-info">
          <p class="session-subject">${name}</p>
          <p class="session-time">${s.start} – ${s.end}${s.notes ? ' · ' + s.notes : ''}</p>
        </div>
      </div>`;
    }).join('');
  }

  // Pending tasks
  const ptEl = document.getElementById('pending-tasks');
  if (pendingTasks.length === 0) {
    ptEl.innerHTML = '<p class="empty-msg">All caught up!</p>';
  } else {
    ptEl.innerHTML = pendingTasks.slice(0, 6).map(t => {
      const sub = state.subjects.find(x => x.id === t.subjectId);
      return `<div class="task-mini">
        <div class="task-mini-dot" style="background:${sub ? sub.color : '#7c6aff'}"></div>
        <span class="task-mini-name">${t.name}</span>
        <span class="task-mini-due">${t.due ? formatDate(t.due) : ''}</span>
      </div>`;
    }).join('');
  }
}

/* ═══════════════════════════
   TIMETABLE
═══════════════════════════ */
const TIME_SLOTS = ['08:00','09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00','18:00','19:00','20:00'];

function renderTimetable() {
  const grid = document.getElementById('timetableGrid');
  grid.innerHTML = '';

  // Header row
  grid.appendChild(el('div', 'tt-header', ''));
  ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].forEach(d => {
    const isToday = DAYS[new Date().getDay()].startsWith(d) || todayName().startsWith(d);
    const h = el('div', 'tt-header', d);
    if (isToday) h.style.color = 'var(--accent2)';
    grid.appendChild(h);
  });

  // Time rows
  TIME_SLOTS.forEach(time => {
    grid.appendChild(el('div', 'tt-time', time));
    ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].forEach(day => {
      const cell = document.createElement('div');
      cell.className = 'tt-cell';

      const cellSessions = state.sessions.filter(s =>
        s.day === day && s.start >= time && s.start < (TIME_SLOTS[TIME_SLOTS.indexOf(time)+1] || '21:00')
      );

      cellSessions.forEach(s => {
        const sub = state.subjects.find(x => x.id === s.subjectId);
        const color = sub ? sub.color : '#7c6aff';
        const name = sub ? sub.name : '?';
        const sess = document.createElement('div');
        sess.className = 'tt-session';
        sess.style.background = color;
        sess.innerHTML = `<span>${name}</span><button class="tt-session-del" data-id="${s.id}">✕</button>`;
        sess.querySelector('.tt-session-del').addEventListener('click', e => {
          e.stopPropagation();
          deleteSession(s.id);
        });
        cell.appendChild(sess);
      });

      grid.appendChild(cell);
    });
  });
}

function deleteSession(id) {
  state.sessions = state.sessions.filter(s => s.id !== id);
  saveState();
  renderTimetable();
  renderDashboard();
}

/* ═══════════════════════════
   TASKS
═══════════════════════════ */
let taskFilter = 'all';

function renderTasks() {
  populateSubjectDropdown('taskSubject');
  let tasks = state.tasks;
  if (taskFilter === 'pending') tasks = tasks.filter(t => !t.done);
  if (taskFilter === 'done') tasks = tasks.filter(t => t.done);

  const list = document.getElementById('taskList');
  if (tasks.length === 0) {
    list.innerHTML = '<p class="empty-msg">No tasks found.</p>';
    return;
  }
  list.innerHTML = tasks.map(t => {
    const sub = state.subjects.find(x => x.id === t.subjectId);
    const color = sub ? sub.color : '#7c6aff';
    const name = sub ? sub.name : '';
    return `<div class="task-item ${t.done ? 'done' : ''}">
      <button class="task-check ${t.done ? 'checked' : ''}" data-id="${t.id}"></button>
      <div class="task-body">
        <p class="task-name">${t.name}</p>
        <div class="task-meta">
          ${name ? `<span class="task-subj-badge" style="background:${color}">${name}</span>` : ''}
          ${t.due ? `<span>Due: ${formatDate(t.due)}</span>` : ''}
        </div>
      </div>
      <button class="task-del" data-id="${t.id}">🗑</button>
    </div>`;
  }).join('');

  list.querySelectorAll('.task-check').forEach(btn => {
    btn.addEventListener('click', () => {
      const task = state.tasks.find(t => t.id === btn.dataset.id);
      if (task) { task.done = !task.done; saveState(); renderTasks(); renderDashboard(); }
    });
  });

  list.querySelectorAll('.task-del').forEach(btn => {
    btn.addEventListener('click', () => {
      state.tasks = state.tasks.filter(t => t.id !== btn.dataset.id);
      saveState(); renderTasks(); renderDashboard();
    });
  });
}

document.getElementById('addTaskBtn').addEventListener('click', () => {
  const name = document.getElementById('taskInput').value.trim();
  if (!name) return;
  state.tasks.push({
    id: uid(),
    name,
    subjectId: document.getElementById('taskSubject').value,
    due: document.getElementById('taskDue').value,
    done: false,
    createdAt: Date.now()
  });
  document.getElementById('taskInput').value = '';
  saveState(); renderTasks(); renderDashboard();
});

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    taskFilter = btn.dataset.filter;
    renderTasks();
  });
});

/* ═══════════════════════════
   SUBJECTS
═══════════════════════════ */
function renderSubjects() {
  const grid = document.getElementById('subjectGrid');
  if (!state.subjects.length) {
    grid.innerHTML = '<p class="empty-msg">No subjects yet. Add one!</p>';
    return;
  }
  grid.innerHTML = state.subjects.map(s => {
    const sessCount = state.sessions.filter(x => x.subjectId === s.id).length;
    const taskCount = state.tasks.filter(x => x.subjectId === s.id).length;
    return `<div class="subject-card" style="border-top-color:${s.color}">
      <button class="subject-card-del" data-id="${s.id}">✕</button>
      <p class="subject-card-name" style="color:${s.color}">${s.name}</p>
      <p class="subject-card-sessions">${sessCount} sessions · ${taskCount} tasks</p>
    </div>`;
  }).join('');

  grid.querySelectorAll('.subject-card-del').forEach(btn => {
    btn.addEventListener('click', () => {
      state.subjects = state.subjects.filter(s => s.id !== btn.dataset.id);
      saveState(); renderSubjects(); populateSubjectDropdowns();
    });
  });
}

document.getElementById('addSubjectBtn').addEventListener('click', () => {
  const name = document.getElementById('subjectName').value.trim();
  if (!name) return;
  state.subjects.push({ id: uid(), name, color: document.getElementById('subjectColor').value });
  document.getElementById('subjectName').value = '';
  saveState(); renderSubjects(); populateSubjectDropdowns();
});

/* ═══════════════════════════
   PROGRESS
═══════════════════════════ */
function renderProgress() {
  const total = state.sessions.length || 1;
  const pb = document.getElementById('progressBars');
  if (!state.subjects.length) {
    pb.innerHTML = '<p class="empty-msg">No subjects yet.</p>';
    return;
  }
  pb.innerHTML = state.subjects.map(s => {
    const count = state.sessions.filter(x => x.subjectId === s.id).length;
    const pct = Math.round((count / total) * 100);
    return `<div class="progress-row">
      <div class="progress-top">
        <span class="progress-label">${s.name}</span>
        <span class="progress-pct">${count} sessions (${pct}%)</span>
      </div>
      <div class="progress-bar-bg">
        <div class="progress-bar-fill" style="width:${pct}%;background:${s.color}"></div>
      </div>
    </div>`;
  }).join('');

  // Weekly chart
  const chart = document.getElementById('weeklyChart');
  const todayIdx = new Date().getDay();
  const counts = SHORT_DAYS.map(d => state.sessions.filter(s => s.day === DAYS[SHORT_DAYS.indexOf(d)]).length);
  const max = Math.max(...counts, 1);
  chart.innerHTML = SHORT_DAYS.map((d, i) => {
    const h = Math.round((counts[i] / max) * 80);
    const isToday = i === todayIdx;
    return `<div class="week-col">
      <div class="week-bar-wrap">
        <div class="week-bar ${isToday ? 'today' : ''}" style="height:${h}px"></div>
      </div>
      <span class="week-day">${d}</span>
    </div>`;
  }).join('');
}

/* ═══════════════════════════
   MODAL – Add Session
═══════════════════════════ */
const overlay = document.getElementById('modalOverlay');

document.getElementById('openAddModal').addEventListener('click', () => {
  populateSubjectDropdown('modalSubject');
  overlay.classList.add('open');
});
document.getElementById('closeModal').addEventListener('click', () => overlay.classList.remove('open'));
document.getElementById('cancelModal').addEventListener('click', () => overlay.classList.remove('open'));
overlay.addEventListener('click', e => { if (e.target === overlay) overlay.classList.remove('open'); });

document.getElementById('saveSession').addEventListener('click', () => {
  const subjectId = document.getElementById('modalSubject').value;
  const day = document.getElementById('modalDay').value;
  const start = document.getElementById('modalStart').value;
  const end = document.getElementById('modalEnd').value;
  const notes = document.getElementById('modalNotes').value.trim();

  if (!subjectId || !day || !start || !end) {
    alert('Please fill in all required fields.');
    return;
  }
  if (start >= end) {
    alert('End time must be after start time.');
    return;
  }

  state.sessions.push({ id: uid(), subjectId, day, start, end, notes });
  saveState();
  overlay.classList.remove('open');
  document.getElementById('modalNotes').value = '';

  // Re-render current page
  const activePage = document.querySelector('.page.active').id.replace('page-', '');
  renderPage(activePage);
});

/* ── HELPERS ── */
function populateSubjectDropdown(id) {
  const sel = document.getElementById(id);
  sel.innerHTML = state.subjects.map(s =>
    `<option value="${s.id}">${s.name}</option>`
  ).join('');
}

function populateSubjectDropdowns() {
  ['modalSubject', 'taskSubject'].forEach(id => {
    if (document.getElementById(id)) populateSubjectDropdown(id);
  });
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  return e;
}

/* ── INIT ── */
loadState();
setTodayDate();
populateSubjectDropdowns();
renderDashboard();