const KEY = 'novi-planner-v1';
export const plannerHelp = 'Try “Add task: Buy milk”, “Show my tasks”, “Complete task 1”, or “Remind me to call Mum in 10 minutes”.';

export function setupPlanner(list, notify) {
  function read() {
    return JSON.parse(localStorage.getItem(KEY) || '[]');
  }
  function save(items) {
    localStorage.setItem(KEY, JSON.stringify(items));
    render(items);
  }
  function render(items = read()) {
    list.replaceChildren();
    if (!items.length) {
      const row = document.createElement('li');
      row.textContent = 'Nothing saved yet.';
      list.append(row);
      return;
    }
    items.forEach((item, index) => {
      const row = document.createElement('li');
      row.textContent = item.due
        ? `${item.title} · ${new Date(item.due).toLocaleString()}${item.notified ? ' · due' : ''}`
        : `${index + 1}. ${item.title}`;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary-btn';
      button.textContent = item.due ? 'Dismiss' : 'Done';
      button.onclick = () => save(read().filter(entry => entry.id !== item.id));
      row.append(button);
      list.append(row);
    });
  }
  function check() {
    if (document.hidden) return;
    const items = read();
    const due = items.filter(item => item.due <= Date.now() && item.due && !item.notified);
    if (!due.length) return;
    for (const item of due) item.notified = true;
    save(items);
    notify('Reminder: ' + due.map(item => item.title).join(' · '));
  }
  document.addEventListener('visibilitychange', check);
  window.addEventListener('storage', event => { if (event.key === KEY || event.key === null) render(); });
  setInterval(check, 1000);
  render();
  check();
  return {
    read,
    clear: () => save([]),
    handle(prompt) {
      if (/^(?:(?:show|list) (?:my )?(?:tasks|reminders)|what can you (?:do|answer))[?.!]*$/i.test(prompt)) {
        if (/^what/i.test(prompt)) return plannerHelp + ' With local AI loaded, I can also draft checklists or messages, explain topics and suggest troubleshooting steps.';
        const reminders = /reminders/i.test(prompt);
        const items = read().map((item, index) => ({item, index})).filter(({item}) => Boolean(item.due) === reminders);
        return items.length ? items.map(({item,index}) => item.due ? `${item.title} · ${new Date(item.due).toLocaleString()}` : `${index + 1}. ${item.title}`).join('\n') : 'Nothing saved in that list yet.';
      }
      const complete = /^complete task\s+(\d+)[.!]?$/i.exec(prompt);
      if (complete) {
        const items = read(), index = Number(complete[1]) - 1;
        if (!items[index] || items[index].due) return 'I couldn’t find that task. Try “Show my tasks”.';
        const [item] = items.splice(index,1);
        save(items);
        return 'Completed: ' + item.title;
      }
      const task = /^(?:please\s+)?add (?:a )?task(?:\s*:\s*|\s+)(.+)$/i.exec(prompt);
      const reminder = /^remind me to\s+(.+?)\s+in\s+(\d+)\s*(minutes?|hours?)[.!]?$/i.exec(prompt);
      if (!task && !reminder) {
        return /^(?:please\s+)?(?:remind me\b|(?:add|set) (?:a )?reminder\b)/i.test(prompt)
          ? 'Use a relative time for now, for example “Remind me to call Mum in 10 minutes”.'
          : null;
      }
      const title = (reminder || task)[1].trim();
      const delay = reminder ? Number(reminder[2]) * (/hour/i.test(reminder[3]) ? 60 : 1) : 0;
      if (!title || title.length > 200 || (reminder && (!Number.isFinite(delay) || delay < 1 || delay > 525600))) return 'Use a name under 201 characters and, for reminders, a time between one minute and one year.';
      const item = {id:crypto.randomUUID(), title, due:delay ? Date.now() + delay * 60000 : null};
      save([...read(), item]);
      return item.due
        ? `Reminder saved for ${new Date(item.due).toLocaleString()}: ${title}. Novi shows it while open or when you return.`
        : 'Task added: ' + title;
    }
  };
}
