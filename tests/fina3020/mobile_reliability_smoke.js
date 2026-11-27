// Offline checks for anonymous practice and tab-local game progress.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(process.argv[2] || path.join(__dirname, '../../teaching/fina3020/games'));
const common = fs.readFileSync(path.join(root, 'js/common_utils.js'), 'utf8');

function checkStorage(mode) {
    const values = new Map();
    const storage = {
        getItem(key) {
            if (mode === 'blocked') throw Error('Storage unavailable');
            return values.get(key) ?? null;
        },
        setItem(key, value) {
            if (mode !== 'available') throw Error('Cannot write to storage');
            values.set(key, value);
        }
    };
    const context = vm.createContext({
        sessionStorage: storage,
        window: {addEventListener() {}},
        document: {addEventListener() {}}
    });
    vm.runInContext(common, context);
    const progress = vm.runInContext('FINA3020Storage', context);
    progress.setItem('practice-round', '1');
    assert.equal(progress.getItem('practice-round'), '1');
    if (mode === 'available') {
        storage.setItem('practice-round', '2');
        assert.equal(progress.getItem('practice-round'), '2');
    } else {
        assert.equal(progress.available, false);
    }
}

function checkPracticeSource(file, text) {
    assert.doesNotMatch(text, /script\.google(?:usercontent)?\.com|docs\.google\.com\/spreadsheets|logic\.azure\.com|\.powerautomate\.com/i, file);
    assert.doesNotMatch(text, /\b(?:recordResponse|setStudentCredentials|ensureStudentCredentials|flushPending|sendBeacon)\s*\(/, file);
}

for (const mode of ['available', 'blocked', 'quota']) checkStorage(mode);
for (const filename of fs.readdirSync(path.join(root, 'js')).filter(name => name.endsWith('.js'))) {
    const source = fs.readFileSync(path.join(root, 'js', filename), 'utf8');
    new vm.Script(source, {filename});
    checkPracticeSource(filename, source);
}
const pages = fs.readdirSync(root).filter(name => /^(?:\d.*|do|index)\.html$/.test(name));
for (const entry of fs.readdirSync(root, {withFileTypes: true})) {
    if (entry.isDirectory() && /^week\d+$/.test(entry.name)) pages.push(path.join(entry.name, 'index.html'));
}
for (const filename of pages) {
    const html = fs.readFileSync(path.join(root, filename), 'utf8');
    checkPracticeSource(filename, html);
    const policy = html.match(/<meta\b[^>]*http-equiv="Content-Security-Policy"[^>]*content="([^"]*)"/i)?.[1];
    assert.ok(policy, filename);
    const directives = policy.split(';').map(s => s.trim());
    assert.ok(directives.includes("connect-src 'none'"), filename);
    assert.ok(directives.includes("form-action 'none'"), filename);
    for (const [, source] of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
        new vm.Script(source, {filename});
    }
}
console.log(`Passed practice-mode checks for ${pages.length} pages, game scripts, and tab storage.`);
