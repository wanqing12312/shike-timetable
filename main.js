const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('node:path');

let mainWindow;
let campusWindow;
let lastImportSignature = '';
let syncResultReceived = false;

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 1080,
    minHeight: 720,
    backgroundColor: '#f5f7fb',
    title: '拾课 · 每周课表',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  mainWindow.loadFile('index.html');
}

const scrapeTimetable = `(() => {
  const table = document.querySelector('#kbgrid_table_0');
  if (!table) return null;
  const dayNames = ['星期一','星期二','星期三','星期四','星期五'];
  const periods = { 1:[1,2], 2:[3,4], 3:[5,6], 4:[7,8], 5:[9,10], 6:[11,12] };
  const entries = [];
  const cells = Array.from(table.querySelectorAll('td.td_wrap'));
  for (const cell of cells) {
    const coordinate = (cell.id || '').match(/^(\\d+)-(\\d+)$/);
    if (!coordinate) continue;
    const day = Number(coordinate[1]);
    const slot = Number(coordinate[2]);
    const range = periods[slot];
    if (!range) continue;
    for (const block of cell.querySelectorAll('.timetable_con')) {
      const title = (block.querySelector('.title')?.textContent || '').trim();
      if (!title) continue;
      const paragraphs = Array.from(block.querySelectorAll('p'));
      const detail = label => (paragraphs.find(p => p.querySelector('[title^="' + label + '"]'))?.textContent || '').trim();
      const timeMatch = detail('节/周').match(/^\\((\\d+)(?:-(\\d+))?节\\)\\s*(.*)$/);
      if (!timeMatch) continue;
      const weekText = timeMatch[3].trim();
      const location = detail('上课地点').replace(/^本校区\\s*/, '').replace(/^校区[:：]\\s*/, '').replace(/^上课地点[:：]\\s*/, '');
      const teacher = detail('教师');
      entries.push({
        title,
        day,
        dayName: dayNames[day - 1],
        start: Number(timeMatch[1]),
        end: Number(timeMatch[2] || timeMatch[1]),
        weekText,
        weeks: weekText.replace(/第/g, '').replace(/周/g, '').split(',').flatMap(part => {
          const m = part.match(/^(\\d+)(?:-(\\d+))?$/);
          if (!m) return [];
          const a = Number(m[1]), b = Number(m[2] || m[1]);
          return Array.from({length: Math.max(0, b-a+1)}, (_, k) => a+k);
        }),
        location,
        teacher,
      });
    }
  }
  const otherRow = Array.from(table.querySelectorAll('tr')).find(row => row.innerText.includes('其它课程：'));
  const otherText = (otherRow?.innerText || '').replace(/^.*?其它课程：/, '').trim();
  const commonSurnames = '王李张刘陈杨黄赵周吴徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾肖田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔钟谭陆汪范金石廖贾夏韦付方白邹孟熊秦邱江尹薛闫段雷侯龙史陶黎贺顾毛郝龚邵万覃武戴莫孔向汤常祝傅成严游庞樊兰殷施柳牟焦尚毕聂符耿安丛';
  const extraPattern = /([^;()]+)\\(共(\\d+)周\\)\\/(\\d+(?:-\\d+)?)周\\//g;
  for (const match of otherText.matchAll(extraPattern)) {
    const combined = match[1].trim();
    let teacher = '';
    for (let index = combined.length - 2; index >= 0; index--) {
      const suffix = combined.slice(index);
      if (suffix.length <= 3 && commonSurnames.includes(combined[index])) { teacher = suffix; break; }
    }
    const title = teacher ? combined.slice(0, -teacher.length) : combined;
    const weekText = match[3] + '周';
    const weekRange = weekText.match(/^(\\d+)(?:-(\\d+))?周$/);
    const firstWeek = Number(weekRange?.[1] || 1);
    const lastWeek = Number(weekRange?.[2] || firstWeek);
    entries.push({
      title: title || combined,
      teacher,
      location: '',
      day: 0,
      start: 0,
      end: 0,
      extra: true,
      weekText,
      weeks: Array.from({ length: Math.max(0, lastWeek - firstWeek + 1) }, (_, index) => firstWeek + index),
    });
  }
  const heading = table.innerText.match(/([^\n]+)的课表/);
  return { entries, studentName: heading?.[1] || '', title: document.title, url: location.href, importedAt: new Date().toISOString() };
})()`;

async function tryImportSchedule(webContents) {
  if (webContents.isDestroyed() || !mainWindow || mainWindow.isDestroyed()) return;
  try {
    const pageUrl = webContents.getURL();
    const host = new URL(pageUrl).hostname.toLowerCase();
    if (!(host === '192.168.1.111' || host === 'gznylg.edu.cn' || host.endsWith('.gznylg.edu.cn'))) return;
    const result = await webContents.executeJavaScript(scrapeTimetable, true);
    if (!result || !Array.isArray(result.entries) || result.entries.length === 0) return;
    const signature = JSON.stringify(result.entries);
    if (signature === lastImportSignature) return;
    lastImportSignature = signature;
    syncResultReceived = true;
    mainWindow.webContents.send('schedule-imported', result);
  } catch (error) {
    console.warn('Could not read timetable yet:', error.message);
  }
}

function connectCampus(url) {
  lastImportSignature = '';
  syncResultReceived = false;
  if (campusWindow && !campusWindow.isDestroyed()) {
    campusWindow.focus();
    tryImportSchedule(campusWindow.webContents);
    return;
  }
  campusWindow = new BrowserWindow({
    width: 1160,
    height: 860,
    minWidth: 800,
    minHeight: 600,
    title: '登录教学系统 · 拾课',
    parent: mainWindow,
    modal: false,
    webPreferences: {
      partition: 'persist:campus-session',
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });
  campusWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  campusWindow.webContents.on('did-finish-load', () => tryImportSchedule(campusWindow.webContents));
  const poll = setInterval(() => {
    if (!campusWindow || campusWindow.isDestroyed()) return clearInterval(poll);
    tryImportSchedule(campusWindow.webContents);
  }, 1800);
  campusWindow.on('closed', () => {
    campusWindow = null;
    clearInterval(poll);
    if (!syncResultReceived && mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('schedule-sync-aborted');
  });
  campusWindow.loadURL(url);
}

ipcMain.handle('campus:connect', (_event, url) => {
  const candidate = String(url || '').trim();
  let parsed;
  try { parsed = new URL(candidate); } catch { throw new Error('请填写有效的教务系统网址'); }
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('仅支持 HTTP 或 HTTPS 教务系统网址');
  const allowedHost = parsed.hostname === '192.168.1.111' || parsed.hostname === 'gznylg.edu.cn' || parsed.hostname.endsWith('.gznylg.edu.cn');
  if (!allowedHost) throw new Error('登录网址需属于广州南洋理工职业学院教务系统');
  connectCampus(parsed.toString());
  return true;
});

app.whenReady().then(createMainWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createMainWindow(); });
