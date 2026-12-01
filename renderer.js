const dayLabels = [
  { id: 1, name: '星期一', short: '周一', glyph: '一' },
  { id: 2, name: '星期二', short: '周二', glyph: '二' },
  { id: 3, name: '星期三', short: '周三', glyph: '三' },
  { id: 4, name: '星期四', short: '周四', glyph: '四' },
  { id: 5, name: '星期五', short: '周五', glyph: '五' },
];

const storageKey = 'shike.schedule.v1';
const selectedWeekKey = 'shike.selectedWeek.v1';
const semesterStartKey = 'shike.semesterStart.v1';
const lastSyncKey = 'shike.lastSyncAt.v1';
const bundledScheduleFingerprint = '28:3204:e07c25b6';
// The user confirmed week 14 starts Monday, 2026-11-30; this derives week 1 Monday.
const defaultSemesterStart = '2026-08-31';
const preferences = globalThis.ShikePreferences;
let semesterStart = localStorage.getItem(semesterStartKey) || defaultSemesterStart;
function currentAcademicWeek(start) {
  const parts = start.split('-').map(Number);
  if (parts.length !== 3 || parts.some(n => !Number.isInteger(n))) return null;
  const monday = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const week = Math.floor((today - monday) / (7 * 86400000)) + 1;
  return week >= 1 && week <= 18 ? week : null;
}
let schedule = loadSchedule();
let selectedWeek = Math.min(18, Math.max(1, Number(localStorage.getItem(selectedWeekKey)) || 7));
if (preferences.read().weekMode === 'current') selectedWeek = currentAcademicWeek(semesterStart) || selectedWeek;

const weekStrip = document.getElementById('weekStrip');
const dayList = document.getElementById('dayList');
const toast = document.getElementById('toast');
const settingsDialog = document.getElementById('settingsDialog');

function loadSchedule() {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const saved = JSON.parse(raw);
    if (!Array.isArray(saved)) return [];
    // Only discard the exact schedule bundled in older builds; preserve genuine imports.
    if (scheduleFingerprint(saved) === bundledScheduleFingerprint) {
      localStorage.removeItem(storageKey);
      localStorage.removeItem(lastSyncKey);
      return [];
    }
    return saved;
  } catch { return []; }
}

function scheduleFingerprint(entries) {
  const raw = JSON.stringify(entries);
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${entries.length}:${raw.length}:${(hash >>> 0).toString(16)}`;
}

function esc(value = '') {
  return String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}

function category(course) {
  if (course.title.includes('【调】')) return 'violet';
  if (/英语|劳动|军事|思想道德|形势与政策|创新创业|心理健康|入学教育|专升本|国家安全/.test(course.title)) return 'orange';
  return 'blue';
}

function weekText(weeks) {
  if (!weeks?.length) return '学期内';
  const list = [...new Set(weeks)].sort((a,b)=>a-b);
  const ranges = [];
  for (let i=0; i<list.length;) {
    let j=i;
    while (j+1<list.length && list[j+1]===list[j]+1) j++;
    ranges.push(j-i>=2 ? `${list[i]}–${list[j]}周` : list.slice(i,j+1).map(n=>`${n}周`).join('、'));
    i=j+1;
  }
  return ranges.join('、');
}

function dateFor(dayId, week = selectedWeek) {
  if (!semesterStart) return null;
  const [year, month, day] = semesterStart.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + (week - 1) * 7 + dayId - 1);
  return date;
}

function formatLongDate(date) {
  if (!date) return '日期待设置';
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
}

function formatWeekRange(week) {
  const monday = dateFor(1, week);
  const friday = dateFor(5, week);
  if (!monday || !friday) return '';
  return `${monday.getMonth() + 1}月${monday.getDate()}日 – ${friday.getMonth() + 1}月${friday.getDate()}日`;
}

function renderWeekStrip() {
  weekStrip.innerHTML = '';
  for (let n=1; n<=18; n++) {
    const button = document.createElement('button');
    button.className = `week-chip${n===selectedWeek?' selected':''}`;
    button.textContent = n;
    button.setAttribute('aria-label', `第 ${n} 周`);
    if (n === selectedWeek) button.setAttribute('aria-current', 'true');
    button.addEventListener('click', () => setWeek(n));
    weekStrip.appendChild(button);
  }
  if (window.matchMedia('(max-width: 700px)').matches) {
    weekStrip.querySelector('.week-chip.selected')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
}

function renderSchedule() {
  document.getElementById('prevWeek').setAttribute('aria-label', '上一周，第 ' + Math.max(1, selectedWeek - 1) + ' 周');
  document.getElementById('nextWeek').setAttribute('aria-label', '下一周，第 ' + Math.min(18, selectedWeek + 1) + ' 周');
  document.getElementById('prevWeek').disabled = selectedWeek === 1;
  document.getElementById('nextWeek').disabled = selectedWeek === 18;
  document.getElementById('weekTitle').textContent = `第 ${selectedWeek} 周`;
  document.getElementById('scheduleHeading').textContent = `第 ${selectedWeek} 周课程`;
  document.querySelector('.schedule-heading p').textContent = `${formatWeekRange(selectedWeek)} · 每节课已标注上课日期`;
  document.getElementById('todayButton').textContent = `当前：第 ${selectedWeek} 周`;
  document.getElementById('rangeFill').style.width = `${((selectedWeek-1)/17)*100}%`;
  const courses = schedule.filter(c => !c.extra && (c.weeks || []).includes(selectedWeek));
  const extraCourses = schedule.filter(c => c.extra && (c.weeks || []).includes(selectedWeek));
  document.getElementById('courseCount').textContent = `${courses.length + extraCourses.length} 项课程`;
  dayList.innerHTML = '';
  for (const day of dayLabels) {
    const dayCourses = courses.filter(c => Number(c.day) === day.id).sort((a,b)=>a.start-b.start || a.title.localeCompare(b.title,'zh-CN'));
    const section = document.createElement('article');
    section.className = `day-row${dayCourses.length ? '' : ' day-row-empty'}`;
    const dayDate = formatLongDate(dateFor(day.id));
    section.innerHTML = `<div class="day-label"><span class="day-glyph">${day.glyph}</span><div><strong>${day.name}</strong><small>${dayDate} · ${dayCourses.length ? `${dayCourses.length} 节安排` : '暂无课程'}</small></div></div><div class="day-courses"></div>`;
    const list = section.querySelector('.day-courses');
    if (!dayCourses.length) {
      list.innerHTML = '<div class="empty-day">这一天没有课程，留一点时间给自己。</div>';
    }
    for (const course of dayCourses) {
      const card = document.createElement('div');
      const tone = category(course);
      card.setAttribute('role', 'group');
      card.setAttribute('aria-label', [day.name, formatLongDate(dateFor(day.id)), '第 ' + course.start + ' 到 ' + course.end + ' 节', course.title, course.location || '地点未安排', course.teacher || '教师未安排'].join('，'));
      card.className = `course-card ${tone}`;
      card.innerHTML = `<div class="course-period"><strong>${String(course.start).padStart(2,'0')}<span>–</span>${String(course.end).padStart(2,'0')}</strong><small>第 ${course.start}–${course.end} 节</small></div><div class="course-main"><div class="course-title-line"><h3>${esc(course.title)}</h3><span class="course-date">${formatLongDate(dateFor(day.id))}</span><span class="course-week">${esc(weekText(course.weeks))}</span></div><div class="course-meta"><span class="meta-place"><b>⌖</b>${esc(course.location || '地点未安排')}</span><span><b>♙</b>${esc(course.teacher || '教师未安排')}</span></div></div><span class="course-color-dot"></span>`;
      list.appendChild(card);
    }
    dayList.appendChild(section);
  }
  if (extraCourses.length) {
    const section = document.createElement('article');
    section.className = 'day-row';
    section.innerHTML = `<div class="day-label"><span class="day-glyph">其</span><div><strong>其它课程</strong><small>${extraCourses.length} 项无固定节次</small></div></div><div class="day-courses"></div>`;
    const list = section.querySelector('.day-courses');
    for (const course of extraCourses) {
      const card = document.createElement('div');
      card.setAttribute('role', 'group');
      card.setAttribute('aria-label', ['其它课程', course.title, course.teacher || '教师未安排'].join('，'));
      card.className = 'course-card orange';
      card.innerHTML = `<div class="course-period"><strong>不限节次</strong><small>学期安排</small></div><div class="course-main"><div class="course-title-line"><h3>${esc(course.title)}</h3><span class="course-week">${esc(weekText(course.weeks))}</span></div><div class="course-meta">${course.teacher ? `<span><b>♙</b>${esc(course.teacher)}</span>` : ''}</div></div><span class="course-color-dot"></span>`;
      list.appendChild(card);
    }
    dayList.appendChild(section);
  }
  renderWeekStrip();
}

function setWeek(value) {
  selectedWeek = Math.min(18, Math.max(1, value));
  localStorage.setItem(selectedWeekKey, String(selectedWeek));
  renderSchedule();
}

let toastTimer;
function showToast(message, kind='') {
  toast.textContent = message;
  toast.className = `toast visible ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.className = 'toast'; }, 3400);
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '刚刚同步';
  return `最近同步 ${date.toLocaleString('zh-CN', {month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}`;
}

function setSyncStatus(state, title, detail, timestamp = '') {
  const status = document.getElementById('syncStatus');
  status.dataset.state = state;
  document.getElementById('syncStatusIcon').textContent = state === 'checking' || state === 'waiting' ? '↻' : state === 'error' ? '!' : '✓';
  document.getElementById('syncStatusTitle').textContent = title;
  document.getElementById('syncStatusDetail').textContent = detail;
  const time = document.getElementById('syncStatusTime');
  time.textContent = timestamp ? formatDate(timestamp) : '';
  time.dateTime = timestamp || '';
}

function restoreSyncStatus() {
  const lastSync = localStorage.getItem(lastSyncKey);
  if (lastSync && schedule.length) {
    const count = schedule.filter(course => !course.extra).length;
    setSyncStatus('success', '最近一次课表检查已完成', `本机保存 ${count} 条有节次的课程；再次登录可检查学校是否有更新。`, lastSync);
  } else if (schedule.length) {
    setSyncStatus('ready', '课表已保存在本机', '点击“登录并同步课表”可检查学校课表更新。');
  } else {
    setSyncStatus('ready', '尚未同步课表', '点击“登录并同步课表”，登录学校教务系统后读取课程。');
  }
}

document.getElementById('prevWeek').addEventListener('click', () => setWeek(selectedWeek-1));
document.getElementById('nextWeek').addEventListener('click', () => setWeek(selectedWeek+1));
document.getElementById('todayButton').addEventListener('click', () => showToast(`当前显示第 ${selectedWeek} 周`));
document.getElementById('helpButton').addEventListener('click', () => document.getElementById('helpDialog').showModal());
document.getElementById('settingsButton').addEventListener('click', () => showPage('settings'));
document.getElementById('connectButton').addEventListener('click', () => settingsDialog.showModal());
function showPage(page) {
  document.getElementById('schedulePage').hidden = page !== 'schedule';
  document.getElementById('memoPage').hidden = page !== 'memo';
  document.getElementById('preferencesPage').hidden = page !== 'settings';
  document.getElementById('pageBreadcrumb').textContent = { schedule: '每周课表', memo: '备忘录', settings: '设置' }[page];
  for (const id of ['sideWeekButton', 'allCoursesButton', 'mobileWeekButton', 'mobileCoursesButton']) document.getElementById(id).classList.toggle('active', page === 'schedule');
  for (const id of ['sideMemoButton', 'mobileMemoButton']) document.getElementById(id).classList.toggle('active', page === 'memo');
  for (const id of ['settingsButton', 'mobileSettingsButton']) document.getElementById(id).classList.toggle('active', page === 'settings');
  if (page === 'memo') window.ShikeMemoPage.render();
  if (page === 'settings') renderPreferences();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function renderPreferences() {
  renderAccessibilityPreferences();
  const saved = preferences.read();
  document.getElementById('themeSelect').value = saved.theme;
  document.getElementById('startPageSelect').value = saved.startPage;
  document.getElementById('weekModeSelect').value = saved.weekMode;
  document.getElementById('settingsSemesterStartDate').value = semesterStart;
  document.getElementById('settingsPortalSummary').textContent = document.getElementById('portalUrl').value.trim() || '尚未设置';
  document.getElementById('settingsDataSummary').textContent = `${schedule.length} 条课程安排 · ${window.ShikeMemo.read().length} 条备忘`;
}
function renderAccessibilityPreferences() {
  const saved = preferences.read();
  const state = globalThis.ShikeAccessibility.state();
  for (const [id, name] of [['accessibilityFollowSystem', 'accessibilityFollowSystem'], ['accessibilityEnabled', 'accessibilityEnabled'], ['accessibilityLargeText', 'accessibilityLargeText'], ['accessibilityHighContrast', 'accessibilityHighContrast'], ['accessibilityReduceMotion', 'accessibilityReduceMotion'], ['accessibilitySimpleList', 'accessibilitySimpleList']]) {
    document.getElementById(id).checked = saved[name];
  }
  document.getElementById('accessibilityEnabled').disabled = saved.accessibilityFollowSystem;
  document.getElementById('accessibilityFollowSystem').disabled = !state.systemKnown;
  const systemText = state.systemKnown ? (state.systemEnabled ? '已开启' : '未开启') : '网页或桌面版无法读取';
  document.getElementById('accessibilityStatus').textContent = '系统无障碍：' + systemText + ' · 应用增强模式：' + (state.active ? '已开启' : '已关闭');
}
for (const [id, name] of [['accessibilityFollowSystem', 'accessibilityFollowSystem'], ['accessibilityEnabled', 'accessibilityEnabled'], ['accessibilityLargeText', 'accessibilityLargeText'], ['accessibilityHighContrast', 'accessibilityHighContrast'], ['accessibilityReduceMotion', 'accessibilityReduceMotion'], ['accessibilitySimpleList', 'accessibilitySimpleList']]) {
  document.getElementById(id).addEventListener('change', event => {
    preferences.update(name, event.target.checked);
    globalThis.ShikeAccessibility.apply();
    renderAccessibilityPreferences();
  });
}
window.addEventListener('shike:accessibility-changed', () => {
  renderAccessibilityPreferences();
  if (!document.getElementById('schedulePage').hidden && globalThis.ShikeAccessibility.active()) renderWeekStrip();
});
for (const [id, name] of [['themeSelect', 'theme'], ['startPageSelect', 'startPage'], ['weekModeSelect', 'weekMode']]) {
  document.getElementById(id).addEventListener('change', event => { preferences.update(name, event.target.value); showToast('设置已保存'); });
}
document.getElementById('openConnectionSettings').addEventListener('click', () => settingsDialog.showModal());
document.getElementById('aboutDevelopmentButton').addEventListener('click', () => document.getElementById('aboutDevelopmentDialog').showModal());
document.getElementById('sideWeekButton').addEventListener('click', () => showPage('schedule'));
document.getElementById('sideMemoButton').addEventListener('click', () => showPage('memo'));
document.getElementById('mobileWeekButton').addEventListener('click', () => showPage('schedule'));
document.getElementById('mobileMemoButton').addEventListener('click', () => showPage('memo'));
document.getElementById('mobileCoursesButton').addEventListener('click', () => { showPage('schedule'); document.getElementById('scheduleHeading').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
document.getElementById('mobileSettingsButton').addEventListener('click', () => showPage('settings'));
document.getElementById('allCoursesButton').addEventListener('click', () => {
  showPage('schedule');
  const count = new Set(schedule.filter(c=>!c.extra).map(c=>c.title)).size;
  showToast(`本学期共 ${count} 门不同课程；选择教学周可查看每周安排。`);
});

document.getElementById('settingsForm').addEventListener('submit', async (event) => {
  if (event.submitter?.value !== 'connect') return;
  event.preventDefault();
  const errorBox = document.getElementById('connectError');
  errorBox.textContent = '';
  const url = document.getElementById('portalUrl').value.trim();
  localStorage.setItem('shike.portalUrl.v1', url);
  setSyncStatus('checking', '正在打开学校课表', '若跳转到登录页，登录后点右上角“网页版课表”返回课表。');
  try {
    if (window.timetableBridge?.connectCampus) {
      await window.timetableBridge.connectCampus(url);
    } else if (window.Capacitor?.Plugins?.CampusPortal?.open) {
      setSyncStatus('waiting', '等待学校课表页面', '若跳转到登录页，完成登录和验证码后点击右上角“网页版课表”。');
      const result = await window.Capacitor.Plugins.CampusPortal.open({ url });
      if (Array.isArray(result?.entries) && result.entries.length) applyImportedSchedule(result);
    } else {
      throw new Error('请在拾课 Android 应用中使用教务同步功能。');
    }
    settingsDialog.close();
    renderPreferences();
    if (window.timetableBridge?.connectCampus) setSyncStatus('waiting', '正在检查学校课表', '请在登录窗口打开课表查询；读到课表后这里会显示结果。');
    showToast('学校登录窗口已打开。登录成功后会自动同步课表。');
  } catch (error) {
    errorBox.textContent = error.message || '无法打开教务系统，请检查网址。';
    setSyncStatus('error', '无法开始课表检查', error.message || '请检查教务系统网址后重试。');
  }
});

const directTimetableUrl = 'http://192.168.1.111/kbcx/xskbcx_cxXskbcxIndex.html?gnmkdm=N2151&layout=default';
const savedPortalUrl = localStorage.getItem('shike.portalUrl.v1');
if (savedPortalUrl === 'http://192.168.1.111/xtgl/login_slogin.html') {
  localStorage.setItem('shike.portalUrl.v1', directTimetableUrl);
  document.getElementById('portalUrl').value = directTimetableUrl;
} else if (savedPortalUrl) {
  document.getElementById('portalUrl').value = savedPortalUrl;
}
function saveSemesterStart(value) {
  semesterStart = value;
  localStorage.setItem(semesterStartKey, semesterStart);
  document.getElementById('semesterStartDate').value = semesterStart;
  document.getElementById('settingsSemesterStartDate').value = semesterStart;
  renderSchedule();
  showToast(semesterStart ? `日期已更新：第 1 周周一 ${semesterStart}` : '已清除学期起始日期');
}
document.getElementById('semesterStartDate').value = semesterStart;
document.getElementById('settingsSemesterStartDate').value = semesterStart;
document.getElementById('semesterStartDate').addEventListener('change', event => saveSemesterStart(event.target.value));
document.getElementById('settingsSemesterStartDate').addEventListener('change', event => saveSemesterStart(event.target.value));

function applyImportedSchedule(payload) {
  if (!payload || !Array.isArray(payload.entries) || !payload.entries.length) return;
  const invalidTitles = payload.entries.filter(course => !course.extra && (!course.title?.trim() || course.title.trim() === '未命名课程'));
  if (invalidTitles.length) {
    setSyncStatus('error', '课表读取不完整', `有 ${invalidTitles.length} 条课程缺少名称；旧课表已保留，请安装新版后重试。`);
    showToast('课表读取不完整，已保留原有课程。');
    return;
  }
  const previousSchedule = localStorage.getItem(storageKey) || '';
  const nextSchedule = JSON.stringify(payload.entries);
  const changed = previousSchedule !== nextSchedule;
  schedule = payload.entries;
  localStorage.setItem(storageKey, nextSchedule);
  const checkedAt = payload.importedAt || new Date().toISOString();
  localStorage.setItem(lastSyncKey, checkedAt);
  const scheduleName = payload.studentName || '';
  if (scheduleName) document.getElementById('profileName').textContent = scheduleName;
  document.getElementById('syncLabel').textContent = `${schedule.filter(c=>!c.extra).length} 条课程记录`;
  document.getElementById('lastUpdated').textContent = formatDate(payload.importedAt);
  setSyncStatus('success', changed ? '课表已检查并更新' : '课表已检查，没有变化', `${schedule.filter(course=>!course.extra).length} 条有节次的课程已保存在本机。`, checkedAt);
  renderSchedule();
  showToast(changed ? `课表有更新，已保存 ${schedule.filter(c=>!c.extra).length} 条课程安排。` : '已检查学校课表，目前没有变化。', 'success');
}

if (window.timetableBridge?.onScheduleImported) {
  window.timetableBridge.onScheduleImported(applyImportedSchedule);
  window.timetableBridge.onScheduleSyncAborted?.(() => {
    setSyncStatus('error', '课表尚未完成检查', '学校登录窗口已关闭，没有读取到课表。重新打开课表查询即可重试。');
  });
} else if (window.Capacitor?.Plugins?.CampusPortal?.addListener) {
  window.Capacitor.Plugins.CampusPortal.addListener('scheduleImported', applyImportedSchedule);
}

if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

document.getElementById('lastUpdated').textContent = schedule.length ? '课程保存在本机' : '尚未同步课表';
document.getElementById('syncLabel').textContent = schedule.length ? `${schedule.length} 条课程安排` : '等待首次同步';
restoreSyncStatus();
renderSchedule();
showPage(preferences.read().startPage);
