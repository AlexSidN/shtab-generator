// Ворота генератора штабов.
// Действует только в сессии, открытой в папке, где есть .generator/vorota.json
// (его создаёт навык genshtab:start). Вложенные и чужие проекты не трогает.
// Пока ворота закрыты, запись разрешена только внутрь .generator/.
// Выход 0 — разрешить, выход 2 — запретить (текст из stderr увидит модель).
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve, relative, isAbsolute, sep } from 'node:path';

const allow = () => process.exit(0);
const deny = (msg) => { process.stderr.write(msg + '\n'); process.exit(2); };
const same = (a, b) => process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;

let root = null;
try {
  let input = {};
  try { input = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { allow(); }
  if (!input || typeof input !== 'object') allow();

  const ti = input.tool_input || {};
  const target = ti.file_path || ti.notebook_path;
  if (!target) allow();

  const cwd = resolve(input.cwd || process.cwd());
  const gate = join(cwd, '.generator', 'vorota.json');
  if (!existsSync(gate)) allow(); // в этой папке генератор не запущен
  root = cwd;

  const file = isAbsolute(target) ? resolve(target) : resolve(cwd, target);

  // Файлы вне папки сборки не наше дело.
  const relRoot = relative(root, file);
  if (relRoot.startsWith('..') || isAbsolute(relRoot)) allow();

  // Рабочие файлы генератора писать можно всегда.
  const relGen = relative(join(root, '.generator'), file);
  if (!relGen.startsWith('..') && !isAbsolute(relGen)) allow();

  let st;
  try {
    st = JSON.parse(readFileSync(gate, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    deny('Ворота генератора штабов: файл .generator/vorota.json не читается как JSON. Исправь его (писать в .generator/ можно) и повтори.');
  }
  if (!st || typeof st !== 'object' || Array.isArray(st)) {
    deny('Ворота генератора штабов: в .generator/vorota.json должен быть объект с полями status, vorota, obyazatelnye_otkryty, v_razvedke. Исправь файл и повтори.');
  }

  if (st.status === 'sobran' || st.status === 'otmenen') allow(); // сборка закончена или отменена

  const names = { granicy: 'границы штаба', gotovnost: 'готовность', freymvork: 'фреймворк' };
  const missing = [];
  for (const key of Object.keys(names)) {
    const otvet = st.vorota && st.vorota[key] && st.vorota[key].otvet;
    if (typeof otvet !== 'string' || otvet.trim().length < 1) missing.push(names[key]);
  }
  const count = (v) => (typeof v === 'number' && Number.isInteger(v) && v >= 0) ? v : null;
  const open = count(st.obyazatelnye_otkryty);
  const scout = count(st.v_razvedke);

  const parts = [];
  if (missing.length) parts.push('нет подтверждения человека: ' + missing.join(', '));
  if (open === null) parts.push('поле obyazatelnye_otkryty должно быть целым числом от 0');
  else if (open > 0) parts.push('открытых обязательных пунктов готовности: ' + open);
  if (scout === null) parts.push('поле v_razvedke должно быть целым числом от 0');
  else if (scout > 0) parts.push('пунктов, отданных в разведку и ещё не закрытых: ' + scout);

  if (parts.length === 0) allow();

  deny(
    'Ворота генератора штабов закрыты (' + parts.join('; ') + '). ' +
    'Файлы штаба создаются только после трёх подтверждений человека и закрытия обязательных пунктов. ' +
    'Сейчас можно писать только в папку .generator' + sep + '. ' +
    'Подтверждение записывается дословным ответом человека; сам его не сочиняй. ' +
    'Если человек отказался от сборки, поставь в vorota.json "status": "otmenen". ' +
    'Иначе вернись к текущему шагу навыка genshtab:start.'
  );
} catch (e) {
  // Любая непредвиденная ошибка при включённых воротах — запрет, а не пропуск.
  if (root) deny('Ворота генератора штабов: ошибка проверки (' + (e && e.message) + '). Запись отклонена. Проверь .generator/vorota.json.');
  allow();
}
