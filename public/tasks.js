async function loadTasks(status, period) {
  let url = '/api/tasks';
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (period) params.set('period', period);
  if (params.toString()) url += '?' + params.toString();

  const res = await fetch(url);
  const tasks = await res.json();
  const container = document.getElementById('task-list');
  container.innerHTML = tasks.map(t => `
    <div class="task-card ${t.status}">
      <div>
        <strong>${t.title}</strong>
        <p>${t.description || ''}</p>
        <span class="status ${t.status}">${t.status}</span>
        <small>Updated: ${t.updated_at}</small>
      </div>
      <div>
        ${t.status === 'pending' ? `<button class="complete" onclick="markComplete(${t.id})">Mark Completed</button>` : ''}
      </div>
    </div>
  `).join('') || '<p>No tasks</p>';
}

async function markComplete(id) {
  const res = await fetch(`/api/tasks/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'completed' })
  });
  if (res.ok) {
    loadTasks();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  loadTasks();
  console.warn('Task list using client-side filter buttons. Server-side pagination planned.');
});
