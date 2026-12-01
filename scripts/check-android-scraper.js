const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('android/app/src/main/java/com/shike/timetable/CampusPortalActivity.java', 'utf8');
const block = source.match(/SCRAPER_SCRIPT = """([\s\S]*?)""";/);
if (!block) throw new Error('Android scraper script not found');
const script = block[1].replaceAll(String.fromCharCode(92, 92), String.fromCharCode(92));
new vm.Script(script);
console.log('Android scraper JavaScript syntax: OK');

function run(document) {
  const result = vm.runInNewContext(script, {
    document,
    location: { href: 'http://192.168.1.111/kbcx/xskbcx_cxXskbcxIndex.html' },
  });
  return { result: JSON.parse(result) };
}
const empty = run({ querySelector: () => null, querySelectorAll: () => [] });
if (empty.result.state !== 'waiting:table') throw new Error(`Missing-table state: ${JSON.stringify(empty.result)}`);
const title = '程序设计基础（Java）';
const paragraphs = [
  ['节/周', '(1-2节)7-18周'],
  ['上课地点', '本校区 B501电脑房'],
  ['教师', '江丽英'],
].map(([label, value]) => ({
  textContent: value,
  querySelector: selector => selector === '[title^="' + label + '"]' ? {} : null,
}));
const blockElement = {
  querySelector: () => ({ textContent: title }),
  querySelectorAll: () => paragraphs,
};
const cell = {
  id: '3-1',
  querySelectorAll: () => [blockElement],
};
const table = {
  querySelectorAll: selector => selector === 'td.td_wrap' ? [cell] : selector === 'tr' ? [{ textContent: '其它课程： 军事实践王守滨(共5周)/1-5周/无;改革开放史郑睿(共16周)/1-16周/无;' }] : [],
  textContent: '2026-2027学年第1学期\n学生的课表',
};
const fixture = run({
  title: '个人课表查询',
  querySelector: selector => selector === '#kbgrid_table_0' ? table : null,
  querySelectorAll: () => [],
});
const course = fixture.result.entries?.[0];
if (fixture.result.state !== 'success' || fixture.result.entries?.length !== 3 || course?.title !== title || course?.day !== 3 ||
    course?.start !== 1 || course?.end !== 2 || course?.weeks?.length !== 12 ||
    course?.location !== 'B501电脑房' || course?.teacher !== '江丽英') {
  throw new Error(`Course extraction failed: ${JSON.stringify(fixture)}`);
}
console.log('Android scraper detection and course extraction: OK');
