import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const interactiveDir = path.join(root, 'interactive');

// 1. Parse/syntax check every JS file under interactive/
const jsFiles = [];
function walkJs(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walkJs(p);
    else if (ent.name.endsWith('.js')) jsFiles.push(p);
  }
}
walkJs(interactiveDir);
assert.ok(jsFiles.length === 7, `Expected 7 interactive JS files, found ${jsFiles.length}`);
for (const jf of jsFiles) {
  const code = fs.readFileSync(jf, 'utf8');
  new vm.Script(code, { filename: jf });
}

// 2. Load pure logic modules
const Progress = require(path.join(interactiveDir, 'js', 'progress.js'));
const Nav = require(path.join(interactiveDir, 'js', 'navigation.js'));
const Fundamentals = require(path.join(interactiveDir, 'components', 'fundamentals.js'));
const Perm = require(path.join(interactiveDir, 'components', 'permissions.js'));
const Sims = require(path.join(interactiveDir, 'simulations', 'ops-simulators.js'));
const Quizzes = require(path.join(interactiveDir, 'quizzes', 'quizzes.js'));

// 3. Permission Calculator Tests (including 754 fix & edge cases)
function testPerm(octal, isDir, expected9, expected10) {
  const parsed = Perm.parseOctal(octal);
  assert.ok(parsed, `parseOctal(${octal}) failed`);
  const res = Perm.computePermission({ ...parsed, isDir });
  assert.equal(res.symbolic9, expected9, `9-char mismatch for ${octal}`);
  assert.equal(res.lsMode10, expected10, `10-char mismatch for ${octal}`);
}

testPerm('754', false, 'rwxr-xr--', '-rwxr-xr--');
testPerm('755', false, 'rwxr-xr-x', '-rwxr-xr-x');
testPerm('644', false, 'rw-r--r--', '-rw-r--r--');
testPerm('600', false, 'rw-------', '-rw-------');
testPerm('0000', false, '---------', '----------');
testPerm('7777', true, 'rwsrwsrwt', 'drwsrwsrwt');
testPerm('4755', false, 'rwsr-xr-x', '-rwsr-xr-x');
testPerm('4644', false, 'rwSr--r--', '-rwSr--r--'); // SUID without owner x -> capital S
testPerm('2770', true, 'rwxrws---', 'drwxrws---');  // SGID dir
testPerm('1777', true, 'rwxrwxrwt', 'drwxrwxrwt');  // Sticky dir
testPerm('1644', true, 'rw-r--r-T', 'drw-r--r-T');  // Sticky without other x -> capital T
assert.equal(Perm.parseOctal('888'), null);

// 4. umask Tests
const u22 = Perm.computeUmask('0022');
assert.equal(u22.file.octal3, '644');
assert.equal(u22.dir.octal3, '755');
const u27 = Perm.computeUmask('0027');
assert.equal(u27.file.octal3, '640');
assert.equal(u27.dir.octal3, '750');
const u77 = Perm.computeUmask('0077');
assert.equal(u77.file.octal3, '600');
assert.equal(u77.dir.octal3, '700');
assert.equal(Perm.computeUmask('999'), null);

// 5. Kernel DAC & ACL Mask Evaluation Tests
const mode004 = Perm.parseOctal('004');
const ownerDenied = Perm.evaluateAccess({ mode: mode004, actor: 'owner', needBit: 'r' });
assert.equal(ownerDenied.allowed, false, 'Owner with --- must be denied even if other has r--');
const aclMaskedOut = Perm.evaluateAccess({
  mode: Perm.parseOctal('640'),
  actor: 'acl_user',
  needBit: 'w',
  useAcl: true,
  aclUserBits: [true, true, true],
  aclMaskBits: [true, false, true]
});
assert.equal(aclMaskedOut.allowed, false, 'ACL mask r-x must block write even if user entry is rwx');
const rootAllowed = Perm.evaluateAccess({ mode: mode004, actor: 'root', needBit: 'w' });
assert.equal(rootAllowed.allowed, true);

// 6. CIDR Calculator Tests
const c26 = Sims.calculateCidr('10.0.1.42/26');
assert.equal(c26.network, '10.0.1.0');
assert.equal(c26.mask, '255.255.255.192');
assert.equal(c26.broadcast, '10.0.1.63');
assert.equal(c26.totalAddresses, 64);
assert.equal(c26.usableStandard, 62);
assert.equal(c26.awsVpcUsable, 59);
const c32 = Sims.calculateCidr('192.168.1.5/32');
assert.equal(c32.totalAddresses, 1);
assert.equal(c32.usableStandard, 1);
assert.equal(Sims.calculateCidr('999.0.0.1/24'), null);

// 7. Cron Builder Validation Tests
const cronOk = Sims.evaluateCron('*/5', '*', '*', '*', '*', '/usr/local/bin/check.sh');
assert.equal(cronOk.valid, true);
assert.equal(cronOk.notes.length, 0);
const cronOrWarn = Sims.evaluateCron('0', '3', '15', '*', '5', 'relative.sh');
assert.equal(cronOrWarn.valid, true);
assert.ok(cronOrWarn.notes.length >= 2, 'Should warn on DoM+DoW OR and relative path');
const cronBad = Sims.evaluateCron('75', '*', '*', '*', '*', '/bin/true');
assert.equal(cronBad.valid, false);

// 8. Filesystem Path Resolver Tests
assert.equal(Fundamentals.resolvePath('/var/log', '../etc/ssh/sshd_config').resolved, '/var/etc/ssh/sshd_config');
assert.equal(Fundamentals.resolvePath('/var/log', '../../etc/ssh/sshd_config').resolved, '/etc/ssh/sshd_config');
assert.equal(Fundamentals.resolvePath('/var/log', '~/notes.txt').resolved, '/home/ubuntu/notes.txt');

// 9. Progress Persistence, Reset, and Blocked Storage Fallback Tests
const storeMap = new Map();
const mockStorage = {
  getItem: (k) => (storeMap.has(k) ? storeMap.get(k) : null),
  setItem: (k, v) => storeMap.set(k, String(v)),
  removeItem: (k) => storeMap.delete(k)
};
let st = Progress.loadProgress(mockStorage).state;
st.completedModules = Progress.toggleItem(st.completedModules, '01');
st.completedLabs = Progress.toggleItem(st.completedLabs, 'lab00');
assert.equal(Progress.saveProgress(st, mockStorage).saved, true);
const reloaded = Progress.loadProgress(mockStorage);
assert.deepEqual(reloaded.state.completedModules, ['01']);
const summary = Progress.computeSummary(reloaded.state, Nav.MODULES.length, Nav.LABS.length, Quizzes.QUESTIONS.length);
assert.equal(summary.modCount, 1);
assert.equal(summary.labCount, 1);
assert.equal(Progress.resetProgress(mockStorage).state.completedModules.length, 0);

const brokenStorage = {
  getItem: () => { throw new Error('Blocked'); },
  setItem: () => { throw new Error('Blocked'); },
  removeItem: () => { throw new Error('Blocked'); }
};
const fallback = Progress.loadProgress(brokenStorage);
assert.equal(fallback.persistent, false);
assert.equal(Progress.saveProgress(st, brokenStorage).saved, false);

// 10. Quiz Grading Tests
assert.equal(Nav.MODULES.length, 18);
assert.equal(Nav.LABS.length, 15);
assert.equal(Quizzes.QUESTIONS.length, 16);
const allCorrectAnswers = {};
for (const q of Quizzes.QUESTIONS) allCorrectAnswers[q.id] = q.answer;
const fullScore = Quizzes.gradeQuiz(allCorrectAnswers);
assert.equal(fullScore.correct, 16);
assert.equal(fullScore.percent, 100);

console.log('ALL INTERACTIVE UNIT & SYNTAX TESTS PASSED (MODULES=18, LABS=15, QUIZZES=16).');
