// Проверка хука-ворот. Запуск из корня набора:  node evals/test-vorota.mjs
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const hook = join(process.cwd(), 'hooks', 'vorota.mjs');
const T = mkdtempSync(join(tmpdir(), 'vorota-'));
const P = join(T, 'p'); const Q = join(T, 'q'); const SUB = join(P, 'sub');
mkdirSync(join(P, '.generator'), { recursive: true }); mkdirSync(Q); mkdirSync(SUB);
const gate = (v) => writeFileSync(join(P, '.generator', 'vorota.json'), typeof v === 'string' ? v : JSON.stringify(v));
const run = (cwd, file, raw) => spawnSync('node', [hook], { input: raw ?? JSON.stringify({ tool_name: 'Write', cwd, tool_input: { file_path: file } }) }).status;
const ok = { granicy: { otvet: '2' }, gotovnost: { otvet: 'да' }, freymvork: { otvet: 'утверждаю' } };
const empty = { granicy: { otvet: '' }, gotovnost: { otvet: '' }, freymvork: { otvet: '' } };

const cases = [
  ['нет генератора в папке', () => run(Q, join(Q, 'a.md')), 0],
  ['закрыто: файл штаба', () => { gate({ status: 'sborka', vorota: empty, obyazatelnye_otkryty: 3, v_razvedke: 0 }); return run(P, join(P, 'CLAUDE.md')); }, 2],
  ['закрыто: относительный путь во вложенной папке', () => run(P, 'docs/x.md'), 2],
  ['закрыто: запись в .generator', () => run(P, join(P, '.generator', 'gotovnost.md')), 0],
  ['закрыто: файл вне папки сборки', () => run(P, join(Q, 'b.md')), 0],
  ['сессия во вложенном проекте не блокируется', () => run(SUB, join(SUB, 'c.md')), 0],
  ['три ответа, но открыт обязательный', () => { gate({ status: 'sborka', vorota: ok, obyazatelnye_otkryty: 1, v_razvedke: 0 }); return run(P, join(P, 'PLAN.md')); }, 2],
  ['три ответа, но пункт в разведке', () => { gate({ status: 'sborka', vorota: ok, obyazatelnye_otkryty: 0, v_razvedke: 1 }); return run(P, join(P, 'PLAN.md')); }, 2],
  ['всё открыто (ответ из одного символа)', () => { gate({ status: 'sborka', vorota: ok, obyazatelnye_otkryty: 0, v_razvedke: 0 }); return run(P, join(P, 'PLAN.md')); }, 0],
  ['счётчик не число', () => { gate({ status: 'sborka', vorota: ok, obyazatelnye_otkryty: null, v_razvedke: 0 }); return run(P, join(P, 'PLAN.md')); }, 2],
  ['счётчик отрицательный', () => { gate({ status: 'sborka', vorota: ok, obyazatelnye_otkryty: -1, v_razvedke: 0 }); return run(P, join(P, 'PLAN.md')); }, 2],
  ['счётчика разведки нет', () => { gate({ status: 'sborka', vorota: ok, obyazatelnye_otkryty: 0 }); return run(P, join(P, 'PLAN.md')); }, 2],
  ['битый файл ворот', () => { gate('сломано'); return run(P, join(P, 'PLAN.md')); }, 2],
  ['в файле ворот null', () => { gate('null'); return run(P, join(P, 'PLAN.md')); }, 2],
  ['штаб собран', () => { gate({ status: 'sobran' }); return run(P, join(P, 'PLAN.md')); }, 0],
  ['сборка отменена', () => { gate({ status: 'otmenen' }); return run(P, join(P, 'PLAN.md')); }, 0],
  ['мусор на входе хука', () => run(P, '', 'не json'), 0],
];
let bad = 0;
for (const [name, fn, want] of cases) {
  const got = fn();
  if (got !== want) bad++;
  console.log((got === want ? 'ok   ' : 'СБОЙ ') + name + ' -> ' + got + (got === want ? '' : ' (ждали ' + want + ')'));
}
rmSync(T, { recursive: true, force: true });
console.log(bad ? `\nСбоев: ${bad}` : `\nВсе ${cases.length} случаев прошли`);
process.exit(bad ? 1 : 0);
