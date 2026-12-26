// Напоминание в начале сессии: если в папке есть незаконченная сборка штаба,
// подсказывает модели продолжить её навыком genshtab:start.
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
try {
  let input = {};
  try { input = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch {}
  const cwd = resolve((input && input.cwd) || process.cwd());
  const gate = join(cwd, '.generator', 'vorota.json');
  if (existsSync(gate)) {
    const st = JSON.parse(readFileSync(gate, 'utf8').replace(/^\uFEFF/, ''));
    if (st && st.status === 'sborka') {
      process.stdout.write(
        'В этой папке идёт незаконченная сборка штаба (genshtab). ' +
        'Прочитай .generator/STATE.md и продолжи по навыку genshtab:start с записанного там шага. ' +
        'Файлы штаба до прохождения ворот создавать нельзя: запись отклонит хук. ' +
        'Скажи человеку одной-двумя фразами, где остановились.'
      );
    }
  }
} catch {}
process.exit(0);
