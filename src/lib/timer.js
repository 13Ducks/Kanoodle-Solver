export function startTimer(minutes = 0, now = Date.now()) {
  return { start: now, duration: minutes * 60, stopped: null };
}

// The interval only refreshes the display. Time spent in a suspended tab counts.
export function readTimer(timer, now = Date.now()) {
  const elapsed = Math.max(0, Math.floor(((timer.stopped ?? now) - timer.start) / 1000));
  const remaining = Math.max(0, timer.duration - elapsed);
  return {
    elapsed: timer.duration ? Math.min(elapsed, timer.duration) : elapsed,
    remaining,
    expired: timer.duration > 0 && remaining === 0,
  };
}

export function stopTimer(timer, now = Date.now()) {
  return { ...timer, stopped: timer.stopped ?? now };
}

export function formatTime(seconds) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
}
