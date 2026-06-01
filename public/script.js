let apps = [], currentId = null, ctrl = null, activeCat = 'app';

const grid = document.getElementById('grid');
const loading = document.getElementById('loading');
const error = document.getElementById('error');
const empty = document.getElementById('empty');
const modal = document.getElementById('modal');
const searchInput = document.getElementById('searchInput');

document.addEventListener('DOMContentLoaded', () => {
  load();
  searchInput.addEventListener('input', debounce(render, 300));
  modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
  // 分区切换
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      activeCat = tab.dataset.cat;
      render();
    });
  });
});

async function load() {
  show('loading');
  try {
    const r = await fetch('/api/apps');
    const j = await r.json();
    if (!j.success) throw new Error(j.message);
    apps = j.data;
    render();
  } catch (e) {
    show('error'); document.getElementById('errorMsg').textContent = e.message;
  }
}

function show(s) {
  loading.style.display = s === 'loading' ? 'block' : 'none';
  error.style.display = s === 'error' ? 'block' : 'none';
  empty.style.display = s === 'empty' ? 'block' : 'none';
  grid.style.display = s !== 'loading' && s !== 'error' && s !== 'empty' ? 'grid' : 'none';
}

function render() {
  const q = searchInput.value.toLowerCase().trim();
  // 按分区过滤
  let list = apps.filter(a => a.category === activeCat);
  list = list.filter(a =>
    !q ||
    a.name.toLowerCase().includes(q) ||
    a.fileName.toLowerCase().includes(q) ||
    (a.comment && a.comment.toLowerCase().includes(q))
  );

  if (!list.length) { show('empty'); return; }
  show('grid');

  grid.innerHTML = list.map(a => {
    if (a.category === 'image') return imageCard(a);
    return appCard(a);
  }).join('');
}

function appCard(a) {
  return `
    <div class="card" onclick="openModal('${a.id}')">
      <div class="card-icon ${['ZIP','RAR','7Z','GZ'].includes(a.type)?'zip':['EXE','MSI'].includes(a.type)?'exe':''}">${icon(a.type)}</div>
      <div class="card-name" title="${esc(a.name)}">${esc(a.name)}</div>
      <div class="card-meta">
        <span class="card-type">${a.type}</span>
        <span class="card-size">${a.sizeFormatted}</span>
      </div>
      ${a.comment ? `<div class="card-comment auto">${esc(a.comment)}</div>` : ''}
      <div class="card-bottom">
        <span class="card-date">${a.date}</span>
        <span class="card-dl-btn" onclick="event.stopPropagation();openModal('${a.id}')">下载</span>
      </div>
    </div>
  `;
}

const IMG_PREVIEW = ['.jpg','.jpeg','.png','.gif','.webp','.bmp','.svg','.ico','.tiff','.tif'];

function isImgExt(fn) {
  const lower = fn.toLowerCase();
  return IMG_PREVIEW.some(ext => lower.endsWith(ext));
}

function imageCard(a) {
  const canPreview = isImgExt(a.fileName);
  return `
    <div class="card image-card" onclick="openModal('${a.id}')">
      <div class="card-thumb">
        ${canPreview
          ? `<img src="/files/${encodeURI(a.fileName)}" alt="${esc(a.name)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display=''">`
          : ''}
        <span class="img-fallback" style="${canPreview ? '' : ''}">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21,15 16,10 5,21"/></svg>
        </span>
      </div>
      <div class="card-name" title="${esc(a.name)}">${esc(a.name)}</div>
      <div class="card-meta">
        <span class="card-type">${a.type}</span>
        <span class="card-size">${a.sizeFormatted}</span>
      </div>
      <div class="card-bottom">
        <span class="card-date">${a.date}</span>
        <span class="card-dl-btn" onclick="event.stopPropagation();openModal('${a.id}')">查看</span>
      </div>
    </div>
  `;
}

function openModal(id) {
  const a = apps.find(x => x.id === id); if (!a) return;
  if (ctrl) { ctrl.abort(); ctrl = null; }
  currentId = id;

  const isImg = a.category === 'image';
  const canPreview = isImgExt(a.fileName);

  // 图片预览
  const previewEl = document.getElementById('modalPreview');
  if (isImg && canPreview) {
    previewEl.style.display = 'block';
    previewEl.innerHTML = `<img src="/files/${encodeURI(a.fileName)}" alt="${esc(a.name)}">`;
  } else {
    previewEl.style.display = 'none';
    previewEl.innerHTML = '';
  }

  // 普通图标
  const iconEl = document.getElementById('modalIcon');
  iconEl.style.display = (isImg && canPreview) ? 'none' : '';
  iconEl.innerHTML = icon(a.type);

  document.getElementById('modalName').textContent = a.name;
  document.getElementById('modalSize').textContent = a.sizeFormatted;
  document.getElementById('modalType').textContent = a.type;

  // 注释(仅软件)
  const commentWrap = document.getElementById('modalCommentWrap');
  const commentArea = document.getElementById('modalComment');
  if (isImg) {
    commentWrap.style.display = 'none';
  } else {
    commentWrap.style.display = '';
    commentArea.value = a.comment || '';
  }

  document.getElementById('modalProgress').style.display = 'none';
  document.getElementById('progressBar').style.width = '0%';
  document.getElementById('progressPct').textContent = '0%';
  document.getElementById('progressSpeed').textContent = '-';

  const btn = document.getElementById('btnDownload');
  btn.disabled = false;
  btn.textContent = isImg ? '下载图片' : '立即下载';

  modal.classList.add('active');
}

function closeModal() {
  modal.classList.remove('active');
  if (ctrl) { ctrl.abort(); ctrl = null; }
  currentId = null;
}

async function saveComment() {
  if (!currentId) return;
  const text = document.getElementById('modalComment').value.trim();
  try {
    const r = await fetch(`/api/comment/${currentId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });
    const j = await r.json();
    if (!j.success) throw new Error(j.message);
    const a = apps.find(x => x.id === currentId);
    if (a) a.comment = text;
    render();
    toast('注释已保存，全网可见');
  } catch (e) {
    toast('保存失败', 'error');
  }
}

async function startDownload() {
  if (!currentId) return;
  const a = apps.find(x => x.id === currentId); if (!a) return;
  const btn = document.getElementById('btnDownload');
  const progWrap = document.getElementById('modalProgress');
  const bar = document.getElementById('progressBar');
  const pct = document.getElementById('progressPct');
  const speedEl = document.getElementById('progressSpeed');

  btn.disabled = true; btn.textContent = '准备中...';
  progWrap.style.display = 'block';
  ctrl = new AbortController();

  let loaded = 0, total = a.size, lastLoaded = 0, lastTime = Date.now();
  const chunks = [];

  try {
    const res = await fetch(`/api/download/${a.id}`, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`状态 ${res.status}`);
    const reader = res.body.getReader();
    const cl = +res.headers.get('Content-Length') || 0;
    if (cl) total = cl;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value); loaded += value.length;

      const now = Date.now(), dt = (now - lastTime) / 1000;
      if (dt >= .2) {
        const spd = (loaded - lastLoaded) / dt;
        lastLoaded = loaded; lastTime = now;
        const p = total ? Math.round(loaded / total * 100) : 0;
        bar.style.width = p + '%'; pct.textContent = p + '%';
        speedEl.textContent = fmtSpeed(spd);
      }
    }

    bar.style.width = '100%'; pct.textContent = '100%'; speedEl.textContent = a.sizeFormatted;

    const blob = new Blob(chunks);
    const url = URL.createObjectURL(blob);
    const el = document.createElement('a'); el.href = url; el.download = a.fileName;
    document.body.appendChild(el); el.click(); document.body.removeChild(el);
    URL.revokeObjectURL(url);

    btn.textContent = '完成 ✓';
    toast('下载完成');
    setTimeout(() => { if (currentId) { btn.disabled = false; btn.textContent = a.category === 'image' ? '重新下载' : '重新下载'; } }, 3000);
  } catch (e) {
    if (e.name === 'AbortError') { btn.disabled = false; btn.textContent = a.category === 'image' ? '下载图片' : '立即下载'; }
    else { btn.disabled = false; btn.textContent = '重试'; toast('下载失败', 'error'); }
  } finally { ctrl = null; }
}

function copyLink() {
  if (!currentId) return;
  navigator.clipboard.writeText(`${location.origin}/api/download/${currentId}`).then(() => toast('链接已复制'));
}

function toast(msg, type) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.className = 'toast' + (type === 'error' ? ' error' : '') + ' show';
  clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), 2200);
}

function fmtSpeed(bps) {
  if (bps < 1024) return bps.toFixed(0) + ' B/s';
  if (bps < 1048576) return (bps / 1024).toFixed(1) + ' KB/s';
  return (bps / 1048576).toFixed(1) + ' MB/s';
}

function icon(t) {
  const z = ['ZIP','RAR','7Z','GZ'].includes(t);
  const e = ['EXE','MSI'].includes(t);
  if (z) return '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 8v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8"/><path d="M3 8h18"/><rect x="8" y="2" width="8" height="6" rx="1"/></svg>';
  if (e) return '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>';
  return '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14,2 14,8 20,8"/></svg>';
}

function esc(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
function debounce(f, d) { let t; return function(...a) { clearTimeout(t); t = setTimeout(() => f.apply(this, a), d); }; }
