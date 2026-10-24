async function loadSummary() {
  const res = await fetch('/api/summary');
  const data = await res.json();
  document.getElementById('completed-count').textContent = data.completedThisWeek;
  document.getElementById('last-refresh').textContent = data.lastRefresh
    ? 'Last refresh: ' + new Date(data.lastRefresh).toLocaleString()
    : '';
}

document.addEventListener('DOMContentLoaded', () => {
  loadSummary();
  setInterval(loadSummary, 10000);
});
