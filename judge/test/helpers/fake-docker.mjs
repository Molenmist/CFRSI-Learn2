// A fake `docker` CLI for tests. It keeps a list of "containers" in a JSON state file and records every call.
// FAKE_DOCKER_STATE: path to the state file. FAKE_DOCKER_MODE: ok | hang | crash | oom | create-fail.
// FAKE_DOCKER_RM_FAIL_ONCE=1 makes the first `rm` fail.
import fs from 'node:fs';

const statePath = process.env.FAKE_DOCKER_STATE;
const mode = process.env.FAKE_DOCKER_MODE || 'ok';
const load = () => (fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : { containers: [], calls: [], payloads: [], rmFailed: false });
const save = (s) => fs.writeFileSync(statePath, JSON.stringify(s));
const args = process.argv.slice(2);
const st = load();
st.calls.push(args);

const nameOf = (a) => a[a.indexOf('--name') + 1];

function done(code = 0, out = '') {
  save(st);
  if (out) process.stdout.write(out);
  process.exit(code);
}

const cmd = args[0];
if (cmd === 'version') done(0, '27.0.0\n');
if (cmd === 'create') {
  if (mode === 'create-fail') { process.stderr.write('boom\n'); done(1); }
  st.containers.push(nameOf(args));
  done(0, 'abc123\n');
}
if (cmd === 'start') {
  const name = args[args.length - 1];
  let input = '';
  process.stdin.on('data', (d) => (input += d));
  process.stdin.on('end', () => {
    st.payloads.push(input);
    if (mode === 'hang') { save(st); setTimeout(() => process.exit(0), 60_000); return; }
    if (mode === 'crash' || mode === 'oom') done(137);
    const job = JSON.parse(input);
    done(0, JSON.stringify({ exitCode: 0, stdout: `ran ${job.language}\n`, stderr: '', timedOut: false, memoryExceeded: false, compileError: false, runtimeMs: 12, memoryKb: 3400 }) + '\n');
  });
} else if (cmd === 'inspect') {
  done(0, mode === 'oom' ? 'true\n' : 'false\n');
} else if (cmd === 'kill') {
  done(0);
} else if (cmd === 'rm') {
  if (process.env.FAKE_DOCKER_RM_FAIL_ONCE === '1' && !st.rmFailed) { st.rmFailed = true; done(1); }
  const name = args[args.length - 1];
  st.containers = st.containers.filter((n) => n !== name);
  done(0);
} else if (cmd === 'ps') {
  done(0, st.containers.join('\n') + (st.containers.length ? '\n' : ''));
} else {
  done(2);
}
