// ===== ELEMENTS =====
const hoursEl       = document.getElementById('hours');
const minutesEl     = document.getElementById('minutes');
const secondsEl     = document.getElementById('seconds');
const millisecondsEl= document.getElementById('milliseconds');
const startBtn      = document.getElementById('startBtn');
const startIcon     = document.getElementById('startIcon');
const startLabel    = document.getElementById('startLabel');
const resetBtn      = document.getElementById('resetBtn');
const lapBtn        = document.getElementById('lapBtn');
const statusBadge   = document.getElementById('statusBadge');
const lapsList      = document.getElementById('lapsList');
const lapsEmpty     = document.getElementById('lapsEmpty');
const lapCount      = document.getElementById('lapCount');
const ringFill      = document.getElementById('ringFill');
const seps          = document.querySelectorAll('.sep');

// ===== STATE =====
let isRunning    = false;
let startTime    = 0;       // timestamp when timer last started
let elapsed      = 0;       // total elapsed ms before last pause
let animFrame    = null;
let laps         = [];
let lastLapTime  = 0;       // elapsed ms at last lap

// Ring circumference = 2 * PI * r = 2 * 3.14159 * 100 ≈ 628
const CIRCUMFERENCE = 628;

// ===== HELPERS =====
function pad(n, digits = 2) {
  return String(Math.floor(n)).padStart(digits, '0');
}

function msToComponents(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const hours        = Math.floor(totalSeconds / 3600);
  const minutes      = Math.floor((totalSeconds % 3600) / 60);
  const seconds      = totalSeconds % 60;
  const centiseconds = Math.floor((ms % 1000) / 10);
  return { hours, minutes, seconds, centiseconds };
}

function formatTime(ms) {
  const { hours, minutes, seconds, centiseconds } = msToComponents(ms);
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}.${pad(centiseconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}.${pad(centiseconds)}`;
}

// Update the ring progress (resets every 60 seconds)
function updateRing(ms) {
  const secondsFraction = (ms % 60000) / 60000;
  const offset = CIRCUMFERENCE - secondsFraction * CIRCUMFERENCE;
  ringFill.style.strokeDashoffset = offset;
}

// ===== RENDER =====
function render() {
  const now     = isRunning ? elapsed + (Date.now() - startTime) : elapsed;
  const { hours, minutes, seconds, centiseconds } = msToComponents(now);

  hoursEl.textContent        = pad(hours);
  minutesEl.textContent      = pad(minutes);
  secondsEl.textContent      = pad(seconds);
  millisecondsEl.textContent = '.' + pad(centiseconds);

  updateRing(now);

  if (isRunning) {
    animFrame = requestAnimationFrame(render);
  }
}

// ===== START / PAUSE =====
startBtn.addEventListener('click', () => {
  if (!isRunning) {
    // START
    isRunning  = true;
    startTime  = Date.now();

    startIcon.textContent  = '⏸';
    startLabel.textContent = 'Pause';
    startBtn.classList.add('running');

    statusBadge.textContent = 'Running';
    statusBadge.className   = 'status-badge running';

    ringFill.classList.add('running');
    ringFill.classList.remove('paused');

    // Enable lap & reset
    lapBtn.disabled   = false;
    resetBtn.disabled = false;

    // Start blink on separators
    seps.forEach(s => s.classList.remove('sep-stop'));

    animFrame = requestAnimationFrame(render);
  } else {
    // PAUSE
    isRunning = false;
    elapsed  += Date.now() - startTime;
    cancelAnimationFrame(animFrame);

    startIcon.textContent  = '▶';
    startLabel.textContent = 'Resume';
    startBtn.classList.remove('running');

    statusBadge.textContent = 'Paused';
    statusBadge.className   = 'status-badge paused';

    ringFill.classList.remove('running');
    ringFill.classList.add('paused');

    // Stop blink
    seps.forEach(s => s.classList.add('sep-stop'));

    render(); // final snapshot
  }
});

// ===== RESET =====
resetBtn.addEventListener('click', () => {
  isRunning = false;
  elapsed   = 0;
  lastLapTime = 0;
  laps      = [];
  cancelAnimationFrame(animFrame);

  startIcon.textContent  = '▶';
  startLabel.textContent = 'Start';
  startBtn.classList.remove('running');

  statusBadge.textContent = 'Ready';
  statusBadge.className   = 'status-badge';

  ringFill.classList.remove('running', 'paused');
  ringFill.style.strokeDashoffset = CIRCUMFERENCE;

  lapBtn.disabled   = true;
  resetBtn.disabled = true;

  seps.forEach(s => s.classList.remove('sep-stop'));

  // Reset display
  hoursEl.textContent        = '00';
  minutesEl.textContent      = '00';
  secondsEl.textContent      = '00';
  millisecondsEl.textContent = '.00';

  // Clear laps UI
  renderLaps();
});

// ===== LAP =====
lapBtn.addEventListener('click', () => {
  const now         = elapsed + (Date.now() - startTime);
  const lapDuration = now - lastLapTime;
  lastLapTime       = now;

  laps.push({ total: now, duration: lapDuration });
  renderLaps();
});

// ===== RENDER LAPS =====
function renderLaps() {
  lapCount.textContent = laps.length === 0
    ? '0 laps'
    : `${laps.length} lap${laps.length > 1 ? 's' : ''}`;

  if (laps.length === 0) {
    lapsList.innerHTML = '';
    lapsList.appendChild(lapsEmpty);
    return;
  }

  // Find best (shortest) and worst (longest) lap durations
  const durations = laps.map(l => l.duration);
  const minDur    = Math.min(...durations);
  const maxDur    = Math.max(...durations);

  lapsList.innerHTML = '';

  // Show newest lap first
  [...laps].reverse().forEach((lap, reversedIdx) => {
    const lapNumber = laps.length - reversedIdx;
    const isBest    = laps.length > 1 && lap.duration === minDur;
    const isWorst   = laps.length > 1 && lap.duration === maxDur;

    // Delta vs previous lap
    const prevLap    = laps[lapNumber - 2];
    const prevDur    = prevLap ? prevLap.duration : null;
    const delta      = prevDur !== null ? lap.duration - prevDur : null;
    let deltaStr     = '';
    if (delta !== null) {
      const sign = delta >= 0 ? '+' : '-';
      deltaStr   = sign + formatTime(Math.abs(delta));
    }

    const row = document.createElement('div');
    row.className = 'lap-row' + (isBest ? ' best' : isWorst ? ' worst' : '');

    let badgeHTML = '';
    if (isBest)  badgeHTML = '<span class="lap-badge badge-best">Best</span>';
    if (isWorst) badgeHTML = '<span class="lap-badge badge-worst">Slow</span>';

    row.innerHTML = `
      <span class="lap-num">#${lapNumber}</span>
      <span class="lap-time">${formatTime(lap.duration)}${badgeHTML}</span>
      <span class="lap-delta">${deltaStr}</span>
    `;

    lapsList.appendChild(row);
  });
}
