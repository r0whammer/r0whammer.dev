// Only request activity for a public repository while its panel is open.
(() => {
  const interval = 10 * 60 * 1000;
  const nextCheck = new Map();
  let timer;

  function historyLink(row, repo) {
    row.href = repo + '/commits/';
    row.textContent = 'Commit history ↗';
    row.removeAttribute('title');
  }

  async function update(row, repo) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch('https://api.github.com/repos' + new URL(repo).pathname + '/commits?per_page=1', {
        credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal
      });
      if (!response.ok) throw new Error('GitHub unavailable');
      const [{sha, commit}] = await response.json();
      const date = new Date(commit.committer.date);
      const [subject, ...body] = commit.message.trim().split(/\r?\n/);
      if (!/^[0-9a-f]{40}$/.test(sha) || !subject || !Number.isFinite(date.getTime())) {
        throw new Error('Invalid commit');
      }
      // GitHub puts the pull request title below its generated merge line.
      const title = /^Merge pull request #\d+ from /.test(subject)
        ? body.find(line => line.trim()) || subject : subject;
      const label = document.createElement('span');
      label.textContent = 'Latest commit';
      const time = document.createElement('time');
      time.dateTime = date.toISOString();
      time.textContent = date.toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'});
      const message = document.createElement('span');
      message.className = 'commit-title';
      message.textContent = title;
      row.href = repo + '/commit/' + sha;
      row.title = title;
      row.replaceChildren(label, time, sha.slice(0, 7) + ' ↗', message);
    } catch {
      // Keep a useful link even if the visitor is offline or rate limited.
      historyLink(row, repo);
    } finally {
      clearTimeout(timeout);
    }
  }

  function check() {
    clearTimeout(timer);
    if (document.hidden) return;
    const link = document.querySelector('.entry:target .actions a[href^="https://github.com/r0whammer/"]');
    if (!link) return;
    const repo = link.href;
    let row = link.closest('.copy').querySelector('.activity');
    if (!row) {
      row = document.createElement('a');
      row.className = 'activity';
      historyLink(row, repo);
      link.parentElement.after(row);
    }
    const now = Date.now();
    if ((nextCheck.get(repo) || 0) <= now) {
      nextCheck.set(repo, now + interval);
      update(row, repo);
    }
    timer = setTimeout(check, nextCheck.get(repo) - now);
  }

  window.addEventListener('hashchange', check);
  document.addEventListener('visibilitychange', check);
  check();
})();
