const express = require('express');
const path = require('path');
const fs = require('fs');
const mime = require('mime-types');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));
// 静态文件直链——供图片缩略图使用
app.use('/files', express.static(path.join(__dirname, 'ddd')));
app.use(express.json());

const DDD_DIR = path.join(__dirname, 'ddd');
const DATA_FILE = path.join(__dirname, 'data', 'comments.json');
if (!fs.existsSync(DDD_DIR)) fs.mkdirSync(DDD_DIR, { recursive: true });
if (!fs.existsSync(path.dirname(DATA_FILE))) fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });

// ── 分区定义 ──
const APP_EXTS  = ['.zip','.exe','.rar','.7z','.msi','.dmg','.gz','.tar.gz'];
const IMG_EXTS  = ['.jpg','.jpeg','.png','.gif','.webp','.bmp','.svg','.ico','.tiff','.tif','.avif','.heic'];
const ALL_EXTS  = [...APP_EXTS, ...IMG_EXTS];

function getCategory(ext) {
  ext = ext.toLowerCase();
  if (APP_EXTS.includes(ext))  return 'app';
  if (IMG_EXTS.includes(ext))  return 'image';
  return 'other';
}

// 读取用户评论
function loadComments() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8')); }
  catch { return {}; }
}
function saveComments(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

// 智能注释：根据文件名关键词自动生成说明
// 格式: [关键词(单字符串 或 多关键词数组), 描述文本]
function autoComment(name) {
  const t = name.toLowerCase();
  const m = [
    ['python',          'Python 编程语言解释器，支持脚本开发、数据分析与 AI/ML，跨平台开源'],
    ['java',            'Java 开发工具包 (JDK)，企业级跨平台编程语言，一次编写到处运行'],
    ['vscode',          '微软开源代码编辑器，插件生态丰富，支持几乎所有编程语言'],
    ['node',            'Node.js JavaScript 运行时，基于 V8 引擎，适合后端与全栈开发'],
    ['git',             '分布式版本控制系统，开发者必备的代码管理工具'],
    [['7z','7-zip'],    '高效开源压缩软件，支持 7z/XZ/BZIP2 等格式，压缩率极高'],
    ['winrar',          '经典压缩工具，支持 RAR/ZIP/CAB 等多格式解压与压缩'],
    ['chrome',          'Google Chrome 浏览器，快速、安全、插件丰富的上网工具'],
    ['firefox',         'Mozilla Firefox 浏览器，注重隐私保护的开源浏览器'],
    ['vlc',             'VLC 全格式影音播放器，无需额外解码器，开源免费'],
    ['potplayer',       'PotPlayer 高性能视频播放器，界面简洁，解码能力强劲'],
    ['notepad',         'Notepad++ 轻量级文本编辑器，支持代码高亮，启动快占用低'],
    ['sublime',         'Sublime Text 高效代码编辑器，多点编辑、插件丰富'],
    ['mysql',           'MySQL 关系型数据库管理系统，广泛应用于 Web 开发'],
    ['nginx',           'Nginx 高性能 HTTP/反向代理服务器，轻量稳定，并发能力强'],
    ['docker',          'Docker 容器引擎，实现应用打包部署隔离，DevOps 基石'],
    ['postman',         'Postman API 调试工具，支持请求构建、自动化测试'],
    ['obs',             'OBS Studio 开源录屏/直播软件，功能强大，支持多场景切换'],
    ['blender',         'Blender 开源 3D 建模/动画/渲染软件，功能比肩商业软件'],
    ['gimp',            'GIMP 开源图像编辑软件，功能类似 Photoshop，免费使用'],
    ['virtualbox',      'VirtualBox 开源虚拟机软件，支持多操作系统同时运行'],
    [['wps','office'],  '办公套件，文档/表格/演示一站式处理，兼容 Office 格式'],
    [['cortana','小娜'], 'Windows 经典语音助手，最终版收藏，支持语音交互'],
    [['flash','flashplayer'], 'Adobe Flash 播放器合集，经典浏览器插件的历史版本归档'],
    ['bongocat',        'BongoCat 桌面宠物小工具，跟随键鼠动作，可爱又有趣'],
    ['georainbip',      'GeoRainBip 屏幕降雨特效工具，模拟雨滴在桌面的动态效果'],
    ['wiheto',          'WihetoSearch 网络搜索工具，轻量便捷'],
    [['workbuddy'],     'WorkBuddy 企业效率办公工具，支持任务管理与团队协作'],
  ];
  for (const item of m) {
    const keys = item[0], desc = item[1];
    const arr = Array.isArray(keys) ? keys : [keys];
    if (arr.some(k => t.includes(k))) return desc;
  }
  return '';
}

function getComment(id) {
  const comments = loadComments();
  if (comments[id] && comments[id].trim()) return comments[id];
  // 解码文件名进行智能匹配
  try {
    const fn = Buffer.from(id, 'base64').toString('utf-8').toLowerCase();
    return autoComment(fn);
  } catch { return ''; }
}

// 获取文件列表（含注释 + 自动分区）
app.get('/api/apps', (_req, res) => {
  try {
    if (!fs.existsSync(DDD_DIR)) return res.json({ success: true, data: [] });
    const files = fs.readdirSync(DDD_DIR);
    const apps = files
      .filter(f => {
        const ext = path.extname(f).toLowerCase();
        return ALL_EXTS.includes(ext) || (f.endsWith('.tar.gz') && ALL_EXTS.includes('.tar.gz'));
      })
      .map(f => {
        const fp = path.join(DDD_DIR, f);
        const s = fs.statSync(fp);
        const ext = f.endsWith('.tar.gz') ? '.tar.gz' : path.extname(f).toLowerCase();
        const id = Buffer.from(f).toString('base64');
        const cat = getCategory(ext);
        return {
          id,
          name: path.basename(f, ext),
          fileName: f,
          size: s.size,
          sizeFormatted: fmt(s.size),
          type: ext.slice(1).toUpperCase(),
          date: s.mtime.toISOString().split('T')[0],
          category: cat,
          comment: cat === 'app' ? getComment(id) : ''
        };
      })
      .sort((a, b) => b.date.localeCompare(a.date));
    res.json({ success: true, data: apps });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// 获取/更新注释
app.get('/api/comment/:id', (req, res) => {
  res.json({ success: true, comment: getComment(req.params.id) });
});

app.post('/api/comment/:id', (req, res) => {
  try {
    const { text } = req.body;
    if (typeof text !== 'string') return res.status(400).json({ success: false, message: '参数错误' });
    const comments = loadComments();
    comments[req.params.id] = text.trim();
    saveComments(comments);
    res.json({ success: true, comment: text.trim() });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// 文件下载 + 断点续传
app.get('/api/download/:id', (req, res) => {
  try {
    const fn = Buffer.from(req.params.id, 'base64').toString('utf-8');
    const fp = path.join(DDD_DIR, fn);
    if (!path.resolve(fp).startsWith(path.resolve(DDD_DIR))) return res.status(403).end();
    if (!fs.existsSync(fp)) return res.status(404).end();

    const s = fs.statSync(fp);
    const ct = mime.lookup(fp) || 'application/octet-stream';
    res.setHeader('Content-Type', ct);
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(fn)}`);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'no-cache');

    const range = req.headers.range;
    if (range) {
      const [start, end] = range.replace(/bytes=/, '').split('-').map((v, i) =>
        i === 1 && v ? parseInt(v) : (i === 0 ? parseInt(v) : s.size - 1));
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${s.size}`);
      res.setHeader('Content-Length', end - start + 1);
      fs.createReadStream(fp, { start, end, highWaterMark: 1024 * 1024 }).pipe(res);
    } else {
      res.setHeader('Content-Length', s.size);
      fs.createReadStream(fp, { highWaterMark: 1024 * 1024 }).pipe(res);
    }
  } catch (e) {
    if (!res.headersSent) res.status(500).json({ success: false, message: e.message });
  }
});

function fmt(b) {
  if (!b) return '0 B';
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(b) / Math.log(1024));
  return (b / Math.pow(1024, i)).toFixed(1) + ' ' + u[i];
}

app.listen(PORT, () => {
  console.log(`技术狐下载站 http://localhost:${PORT}`);
  console.log(`文件目录: ${DDD_DIR}`);
});
