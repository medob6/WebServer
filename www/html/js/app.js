/* === WebServ Dashboard App === */

const stats = { total: 0, success: 0, error: 0, times: [] };

function updateStats(ok, ms) {
  stats.total++;
  if (ok) stats.success++; else stats.error++;
  stats.times.push(ms);
  document.getElementById('totalRequests').textContent = stats.total;
  document.getElementById('successCount').textContent = stats.success;
  document.getElementById('errorCount').textContent = stats.error;
  const avg = stats.times.length ? Math.round(stats.times.reduce((a,b) => a+b, 0) / stats.times.length) : 0;
  document.getElementById('avgTime').textContent = avg + 'ms';
}

function showToast(msg, type='info') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast ' + type + ' show';
  setTimeout(() => { t.className = 'toast'; }, 3000);
}

function statusClass(code) {
  if (code >= 500) return 's5xx';
  if (code >= 400) return 's4xx';
  if (code >= 300) return 's3xx';
  return 's2xx';
}

async function doFetch(url, options={}) {
  const start = performance.now();
  try {
    const resp = await fetch(url, options);
    const ms = Math.round(performance.now() - start);
    updateStats(resp.ok, ms);
    return { resp, ms, error: null };
  } catch(e) {
    const ms = Math.round(performance.now() - start);
    updateStats(false, ms);
    return { resp: null, ms, error: e.message };
  }
}

// === SERVER STATUS CHECK ===
async function checkServerStatus() {
  const dot = document.getElementById('serverStatus');
  const txt = document.getElementById('serverStatusText');
  try {
    const r = await fetch('http://localhost:8080/', { method: 'GET', signal: AbortSignal.timeout(3000) });
    dot.className = 'status-dot online';
    txt.textContent = 'Server online';
  } catch(e) {
    dot.className = 'status-dot offline';
    txt.textContent = 'Server offline';
  }
}
checkServerStatus();
setInterval(checkServerStatus, 10000);

// === ACTIVE NAV LINK ===
const sections = document.querySelectorAll('.section');
const navLinks = document.querySelectorAll('.nav-link');
window.addEventListener('scroll', () => {
  let current = '';
  sections.forEach(s => {
    if (window.scrollY >= s.offsetTop - 80) current = s.id;
  });
  navLinks.forEach(a => {
    a.classList.toggle('active', a.getAttribute('href') === '#' + current);
  });
}, { passive: true });

// === HTTP METHOD TESTER ===
let selectedMethod = 'GET';
document.querySelectorAll('.method-btn:not([data-group])').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.method-btn:not([data-group])').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedMethod = btn.dataset.method;
    const showBody = selectedMethod === 'POST';
    document.getElementById('bodyGroup').style.display = showBody ? '' : 'none';
    document.getElementById('contentTypeGroup').style.display = showBody ? '' : 'none';
  });
});

document.getElementById('sendRequest').addEventListener('click', async () => {
  const url = document.getElementById('httpUrl').value.trim();
  const body = document.getElementById('httpBody').value;
  const ct = document.getElementById('httpContentType').value || 'text/plain';
  if (!url) { showToast('Please enter a URL', 'error'); return; }

  const opts = { method: selectedMethod };
  if (selectedMethod === 'POST' && body) {
    opts.body = body;
    opts.headers = { 'Content-Type': ct };
  }

  const btn = document.getElementById('sendRequest');
  btn.disabled = true; btn.textContent = 'Sending...';
  const { resp, ms, error } = await doFetch(url, opts);
  btn.disabled = false; btn.textContent = 'Send Request';

  const panel = document.getElementById('httpResponse');
  panel.style.display = '';

  if (error) {
    document.getElementById('httpStatus').textContent = 'Network Error';
    document.getElementById('httpStatus').className = 'status-badge s5xx';
    document.getElementById('httpTime').textContent = ms + 'ms';
    document.getElementById('tab-headers').textContent = 'Error: ' + error;
    document.getElementById('tab-body').textContent = '';
    document.getElementById('tab-raw').textContent = '';
    showToast('Request failed: ' + error, 'error');
    return;
  }

  const statusEl = document.getElementById('httpStatus');
  statusEl.textContent = resp.status + ' ' + resp.statusText;
  statusEl.className = 'status-badge ' + statusClass(resp.status);
  document.getElementById('httpTime').textContent = ms + 'ms';

  const headersEl = document.getElementById('tab-headers');
  headersEl.innerHTML = '';
  resp.headers.forEach((v, k) => {
    const row = document.createElement('div');
    row.className = 'header-row';
    row.innerHTML = `<span class="header-name">${escHtml(k)}</span><span class="header-value">${escHtml(v)}</span>`;
    headersEl.appendChild(row);
  });

  const text = await resp.text().catch(() => '(binary)');
  document.getElementById('tab-body').innerHTML = `<div class="body-content">${escHtml(text.substring(0, 4000))}</div>`;
  document.getElementById('tab-raw').innerHTML = `<div class="body-content">HTTP/1.1 ${resp.status} ${resp.statusText}\n${[...resp.headers].map(([k,v])=>escHtml(k)+': '+escHtml(v)).join('\n')}\n\n${escHtml(text.substring(0,2000))}</div>`;

  showToast(`${resp.status} ${resp.statusText} — ${ms}ms`, resp.ok ? 'success' : 'error');
});

// Response tabs
document.querySelectorAll('.resp-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    const panel = tab.closest('.response-panel');
    panel.querySelectorAll('.resp-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    panel.querySelectorAll('.resp-tab-content').forEach(c => c.style.display = 'none');
    const target = panel.querySelector('#tab-' + tab.dataset.tab);
    if (target) target.style.display = '';
  });
});

// === FILE UPLOAD ===
const uploadZone = document.getElementById('uploadZone');
const fileInput = document.getElementById('fileInput');
let filesToUpload = [];

uploadZone.addEventListener('dragover', e => { e.preventDefault(); uploadZone.classList.add('drag-over'); });
uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('drag-over'));
uploadZone.addEventListener('drop', e => {
  e.preventDefault();
  uploadZone.classList.remove('drag-over');
  filesToUpload = Array.from(e.dataTransfer.files);
  showSelectedFiles();
});
uploadZone.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => {
  filesToUpload = Array.from(fileInput.files);
  showSelectedFiles();
});

function showSelectedFiles() {
  if (filesToUpload.length > 0) {
    uploadZone.querySelector('p').textContent = `${filesToUpload.length} file(s) selected: ${filesToUpload.map(f=>f.name).join(', ')}`;
    document.getElementById('uploadBtn').style.display = '';
  }
}

document.getElementById('uploadBtn').addEventListener('click', async () => {
  if (!filesToUpload.length) return;
  const progress = document.getElementById('progressContainer');
  const bar = document.getElementById('progressBar');
  const pText = document.getElementById('progressText');
  progress.style.display = 'flex';
  const statusDiv = document.getElementById('uploadStatus');
  statusDiv.innerHTML = '';

  for (let i = 0; i < filesToUpload.length; i++) {
    const file = filesToUpload[i];
    const pct = Math.round(((i) / filesToUpload.length) * 100);
    bar.style.width = pct + '%'; pText.textContent = pct + '%';

    const formData = new FormData();
    formData.append('file', file);
    const { resp, ms, error } = await doFetch('http://localhost:8080/upload', { method: 'POST', body: formData });

    const item = document.createElement('div');
    item.style.cssText = 'padding:6px 0; font-size:0.85rem;';
    if (error) {
      item.innerHTML = `<span style="color:#fca5a5">&#10060; ${escHtml(file.name)}: ${escHtml(error)}</span>`;
    } else {
      item.innerHTML = `<span style="color:${resp.ok?'#6ee7b7':'#fca5a5'}">${resp.ok?'&#9989;':'&#10060;'} ${escHtml(file.name)}: ${resp.status} (${ms}ms)</span>`;
    }
    statusDiv.appendChild(item);
  }
  bar.style.width = '100%'; pText.textContent = '100%';
  setTimeout(() => { progress.style.display = 'none'; bar.style.width = '0%'; }, 2000);
  filesToUpload = [];
  document.getElementById('uploadBtn').style.display = 'none';
  uploadZone.querySelector('p').textContent = 'Drag & drop files here or browse';
  showToast('Upload complete!', 'success');
  loadUploadedFiles();
});

async function loadUploadedFiles() {
  const list = document.getElementById('filesList');
  list.innerHTML = '<p class="muted">Loading...</p>';
  const { resp, error } = await doFetch('http://localhost:8080/upload');
  if (error || !resp) { list.innerHTML = '<p class="muted">Error loading files: ' + (error||'') + '</p>'; return; }
  const html = await resp.text();
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const links = Array.from(doc.querySelectorAll('a[href]')).filter(a => !a.href.endsWith('/'));

  if (!links.length) { list.innerHTML = '<p class="muted">No files uploaded yet.</p>'; return; }

  list.innerHTML = '';
  links.forEach(a => {
    const name = a.textContent.trim();
    if (!name || name === '..') return;
    const item = document.createElement('div');
    item.className = 'file-item';
    item.innerHTML = `
      <span class="file-icon">&#128196;</span>
      <span class="file-name"><a href="/upload/${escHtml(name)}" target="_blank" style="color:var(--accent);text-decoration:none">${escHtml(name)}</a></span>
      <button class="file-delete" data-name="${escHtml(name)}">&#128465; Delete</button>
    `;
    list.appendChild(item);
  });

  list.querySelectorAll('.file-delete').forEach(btn => {
    btn.addEventListener('click', async () => {
      const name = btn.dataset.name;
      btn.disabled = true; btn.textContent = 'Deleting...';
      const { resp, error } = await doFetch('http://localhost:8080/upload/' + encodeURIComponent(name), { method: 'DELETE' });
      if (error || !resp || !resp.ok) {
        showToast('Delete failed', 'error');
        btn.disabled = false; btn.textContent = '&#128465; Delete';
      } else {
        showToast('Deleted ' + name, 'success');
        loadUploadedFiles();
      }
    });
  });
}
loadUploadedFiles();
document.getElementById('refreshFiles').addEventListener('click', loadUploadedFiles);

// === CGI TESTER ===
let cgiMethod = 'GET';
document.querySelectorAll('.method-btn[data-group="cgi"]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.method-btn[data-group="cgi"]').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    cgiMethod = btn.dataset.method;
    document.getElementById('cgiBodyGroup').style.display = cgiMethod === 'POST' ? '' : 'none';
  });
});

document.getElementById('runCgi').addEventListener('click', async () => {
  const script = document.getElementById('cgiScript').value;
  const query = document.getElementById('cgiQuery').value;
  const body = document.getElementById('cgiBody').value;
  const url = 'http://localhost:8080' + script + (query ? '?' + query : '');

  const btn = document.getElementById('runCgi');
  btn.disabled = true; btn.textContent = 'Running...';

  const opts = { method: cgiMethod };
  if (cgiMethod === 'POST' && body) { opts.body = body; opts.headers = { 'Content-Type': 'application/x-www-form-urlencoded' }; }

  const { resp, ms, error } = await doFetch(url, opts);
  btn.disabled = false; btn.textContent = 'Run Script';

  const panel = document.getElementById('cgiResponse');
  panel.style.display = '';

  if (error) {
    document.getElementById('cgiStatus').textContent = 'Network Error';
    document.getElementById('cgiStatus').className = 'status-badge s5xx';
    document.getElementById('cgiOutput').textContent = 'Error: ' + error;
    return;
  }

  document.getElementById('cgiStatus').textContent = resp.status + ' ' + resp.statusText;
  document.getElementById('cgiStatus').className = 'status-badge ' + statusClass(resp.status);
  document.getElementById('cgiTime').textContent = ms + 'ms';

  const contentType = resp.headers.get('content-type') || '';
  const text = await resp.text().catch(() => '');
  const outputEl = document.getElementById('cgiOutput');

  if (contentType.includes('text/html')) {
    const iframe = document.createElement('iframe');
    iframe.srcdoc = text;
    iframe.style.cssText = 'width:100%;min-height:200px;border:none;background:white;border-radius:6px;';
    outputEl.innerHTML = '';
    outputEl.appendChild(iframe);
  } else {
    outputEl.innerHTML = `<pre class="code-block">${escHtml(text)}</pre>`;
  }
  showToast(script + ' \u2192 ' + resp.status, resp.ok ? 'success' : 'error');
});

// === REDIRECT TESTER ===
document.getElementById('testRedirect').addEventListener('click', async () => {
  const url = document.getElementById('redirectUrl').value;
  const chain = document.getElementById('redirectChain');
  chain.style.display = '';
  chain.innerHTML = '<p class="muted">Following redirects...</p>';

  const hops = [];
  let current = url;
  let hopNum = 0;

  while (hopNum < 10) {
    hopNum++;
    let status = '?', location = null;
    try {
      const r = await fetch(current, { redirect: 'manual', signal: AbortSignal.timeout(5000) });
      status = r.status + ' ' + r.statusText;
      location = r.headers.get('location');
      hops.push({ num: hopNum, url: current, status, location });
      if (r.status >= 300 && r.status < 400 && location) {
        current = location.startsWith('http') ? location : new URL(location, current).href;
      } else {
        break;
      }
    } catch(e) {
      hops.push({ num: hopNum, url: current, status: 'Error: ' + e.message, location: null });
      break;
    }
  }

  chain.innerHTML = '';
  hops.forEach(hop => {
    const div = document.createElement('div');
    div.className = 'redirect-hop';
    div.innerHTML = `
      <div class="hop-num">${hop.num}</div>
      <div class="hop-info">
        <div class="hop-url">${escHtml(hop.url)}</div>
        <div class="hop-status">\u2192 ${escHtml(hop.status)}${hop.location ? ' \u2192 ' + escHtml(hop.location) : ''}</div>
      </div>
    `;
    chain.appendChild(div);
  });
  showToast('Followed ' + hops.length + ' hop(s)', 'info');
});

// === AUTOINDEX TESTER ===
document.getElementById('fetchAutoindex').addEventListener('click', async () => {
  const url = document.getElementById('autoindexUrl').value;
  const result = document.getElementById('autoindexResult');
  result.style.display = '';
  result.innerHTML = '<p class="muted" style="padding:16px">Loading...</p>';

  const { resp, error } = await doFetch(url);
  if (error || !resp) { result.innerHTML = '<p class="muted" style="padding:16px">Error: ' + (error||'') + '</p>'; return; }

  const text = await resp.text().catch(() => '');
  const iframe = document.createElement('iframe');
  iframe.srcdoc = text;
  iframe.style.cssText = 'width:100%;height:400px;border:none;';
  result.innerHTML = '';
  result.appendChild(iframe);
  showToast('Directory listing loaded', 'success');
});

// === ERROR PAGE TESTER ===
document.querySelectorAll('.btn-error[data-error]').forEach(btn => {
  btn.addEventListener('click', async () => {
    const url = btn.dataset.url;
    const method = btn.dataset.method || 'GET';
    const { resp, ms, error } = await doFetch(url, { method });
    const result = document.getElementById('errorResult');
    result.style.display = '';

    if (error) {
      result.innerHTML = `<div class="response-panel"><div class="response-header"><span class="status-badge s5xx">Network Error</span></div><div class="resp-tab-content">${escHtml(error)}</div></div>`;
      return;
    }

    const text = await resp.text().catch(() => '');
    result.innerHTML = `
      <div style="padding:16px;background:var(--bg);border:1px solid var(--border);border-radius:10px;">
        <div style="display:flex;gap:12px;align-items:center;margin-bottom:12px">
          <span class="status-badge ${statusClass(resp.status)}">${resp.status} ${resp.statusText}</span>
          <span class="response-time">${ms}ms</span>
        </div>
        <pre class="code-block" style="max-height:200px;overflow-y:auto">${escHtml(text.substring(0,2000))}</pre>
      </div>
    `;
    showToast('Error ' + btn.dataset.error + ': ' + resp.status, resp.status === parseInt(btn.dataset.error, 10) ? 'success' : 'info');
  });
});

// === CONNECTION INFO ===
document.getElementById('fetchHeaders').addEventListener('click', async () => {
  const { resp, ms, error } = await doFetch('http://localhost:8080/');
  const display = document.getElementById('headersDisplay');
  display.style.display = '';

  if (error || !resp) { display.textContent = 'Error: ' + (error||'unknown'); return; }

  let html = `<div style="margin-bottom:8px;color:var(--text-muted);font-size:0.75rem">Response in ${ms}ms</div>`;
  resp.headers.forEach((v, k) => {
    html += `<div class="header-row"><span class="header-name">${escHtml(k)}</span><span class="header-value">${escHtml(v)}</span></div>`;
  });

  const keepAlive = resp.headers.get('connection');
  html += `<div style="margin-top:12px;padding:8px 12px;background:rgba(${keepAlive==='keep-alive'?'16,185,129':'239,68,68'},0.1);border-radius:6px;font-size:0.8rem;">
    Keep-Alive: <strong style="color:${keepAlive==='keep-alive'?'#6ee7b7':'#fca5a5'}">${keepAlive||'not specified'}</strong>
  </div>`;
  display.innerHTML = html;
  showToast('Headers loaded', 'success');
});

// === MULTI-SERVER TESTER ===
document.getElementById('testMultiGet').addEventListener('click', async () => {
  const url = document.getElementById('multiUrl').value;
  await multiTest('GET', url, 'Port 8081 GET');
});
document.getElementById('testMultiPost').addEventListener('click', async () => {
  const url = document.getElementById('multiUrl').value;
  await multiTest('POST', url, 'Port 8081 POST');
});

async function multiTest(method, url, label) {
  const { resp, ms, error } = await doFetch(url, { method });
  const panel = document.getElementById('multiResult');
  panel.style.display = '';

  if (error) {
    panel.innerHTML = `<div class="response-header"><span class="status-badge s5xx">Error</span><span class="response-time">${ms}ms</span></div><div class="resp-tab-content">${escHtml(error)}</div>`;
    showToast(label + ': ' + error, 'error');
    return;
  }
  const text = await resp.text().catch(() => '');
  panel.innerHTML = `
    <div class="response-header">
      <span class="status-badge ${statusClass(resp.status)}">${resp.status} ${resp.statusText}</span>
      <span style="font-size:0.8rem;color:var(--text-muted)">${escHtml(label)}</span>
      <span class="response-time">${ms}ms</span>
    </div>
    <div class="resp-tab-content"><div class="body-content">${escHtml(text.substring(0,2000))}</div></div>
  `;
  showToast(label + ': ' + resp.status + ' (' + ms + 'ms)', resp.ok ? 'success' : 'info');
}

// === SECURITY TESTS ===
document.getElementById('testTraversal').addEventListener('click', async () => {
  const { resp, ms, error } = await doFetch('http://localhost:8080/../etc/passwd');
  showSecResult('Path Traversal', resp, ms, error);
});
document.getElementById('testLargeBody').addEventListener('click', async () => {
  const big = 'x'.repeat(11 * 1024 * 1024);
  const { resp, ms, error } = await doFetch('http://localhost:8080/', { method: 'POST', body: big, headers: { 'Content-Type': 'text/plain' } });
  showSecResult('Large Body (11MB)', resp, ms, error);
});
document.getElementById('testMethodNotAllowed').addEventListener('click', async () => {
  const { resp, ms, error } = await doFetch('http://localhost:8080/', { method: 'DELETE' });
  showSecResult('Method Not Allowed', resp, ms, error);
});

async function showSecResult(label, resp, ms, error) {
  const panel = document.getElementById('securityResult');
  panel.style.display = '';
  if (error || !resp) {
    panel.innerHTML = `<div class="response-header"><span class="status-badge s5xx">Error</span></div><div class="resp-tab-content">${escHtml(error||'unknown')}</div>`;
    showToast(label + ': error', 'error');
    return;
  }
  const text = await resp.text().catch(() => '');
  panel.innerHTML = `
    <div class="response-header">
      <span class="status-badge ${statusClass(resp.status)}">${resp.status} ${resp.statusText}</span>
      <span style="margin-left:8px;font-size:0.8rem;color:var(--text-muted)">${escHtml(label)}</span>
      <span class="response-time">${ms}ms</span>
    </div>
    <div class="resp-tab-content"><div class="body-content">${escHtml(text.substring(0,1000))}</div></div>
  `;
  showToast(label + ': ' + resp.status, 'info');
}

// === COPY BUTTON ===
document.querySelectorAll('.copy-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const target = document.getElementById(btn.dataset.target);
    if (target) {
      navigator.clipboard.writeText(target.textContent).then(() => {
        btn.textContent = '\u2705 Copied!';
        setTimeout(() => btn.textContent = '\ud83d\udccb Copy', 2000);
        showToast('Copied to clipboard', 'success');
      }).catch(() => showToast('Copy failed', 'error'));
    }
  });
});

// === UTILITY ===
function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
