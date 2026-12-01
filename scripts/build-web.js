const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'www');
fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });
for (const item of ['index.html', 'styles.css', 'renderer.js', 'manifest.webmanifest', 'sw.js', 'icons', 'features']) {
  fs.cpSync(path.join(root, item), path.join(output, item), { recursive: true });
}
console.log(`Built Android web assets in ${output}`);
