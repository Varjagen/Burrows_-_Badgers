#!/usr/bin/env node
'use strict';
// run-shared-2024.js - the shared-rules run (v26.108, CONTRACT 11mz).
//
// Rules that are the same in the 2014 and 2024 editions are tested once, by
// the files listed in tests/shared-rules.json, and must pass under both
// rulesets. `npm test` runs every file at 2014 (the default); this runs the
// listed files again with BNB_TEST_RULESET=2024, which the test harness reads
// as its default ruleset. No test file is edited for it.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const spec = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'shared-rules.json'), 'utf8'));
const list = spec.files;
// v26.116: single tests in a listed file that check a 2014 rule the 2024
// ruleset replaces (CONTRACT 11nh). Each names its file, must exist there,
// and says where the 2024 rule is tested; the 2024 run skips exactly those.
const only2014 = Array.isArray(spec.only2014) ? spec.only2014 : [];
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const files = list.map((f) => path.join('tests', `${f}.test.js`));
const missing = files.filter((f) => !fs.existsSync(path.join(ROOT, f)));
if (missing.length) {
  console.error(`run-shared-2024: listed but missing: ${missing.join(', ')}`);
  process.exit(1);
}
for (const o of only2014) {
  const src = fs.existsSync(path.join(ROOT, 'tests', `${o.file}.test.js`)) ? fs.readFileSync(path.join(ROOT, 'tests', `${o.file}.test.js`), 'utf8') : '';
  if (!list.includes(o.file) || !o.why || !src.includes(o.test)) {
    console.error(`run-shared-2024: only2014 entry does not match a test in a listed file: ${o.file}: ${o.test}`);
    process.exit(1);
  }
}
console.log(`run-shared-2024: ${files.length} shared-rule test files under the 2024 ruleset` + (only2014.length ? `, ${only2014.length} 2014-only tests skipped` : ''));
const skip = only2014.map((o) => `--test-skip-pattern=^${esc(o.test)}$`);
const r = spawnSync(process.execPath, ['--test', ...skip, ...files], {
  cwd: ROOT, stdio: 'inherit', env: { ...process.env, BNB_TEST_RULESET: '2024' },
});
process.exit(r.status == null ? 1 : r.status);
