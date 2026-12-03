import assert from 'node:assert/strict';
import { build } from 'esbuild';

const result = await build({ entryPoints: ['src/utils/ministrySchedule.ts'], bundle: true, write: false, format: 'esm', platform: 'node' });
const { suggestPeople, suggestSongs, repeatDates, isUnavailable } = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);

const start = '2026-12-20T22:00:00.000Z';
const team = ['Ana', 'Bia', 'Caio', 'Davi'].map((nome) => ({ pessoa_id: nome, nome, funcao: nome === 'Davi' ? 'Músico' : 'Vocalista' }));
const history = [
  { pessoa_id: 'Ana', funcao: 'Vocalista', inicio: '2026-12-13T22:00:00.000Z' },
  { pessoa_id: 'Ana', funcao: 'Vocalista', inicio: '2026-11-29T22:00:00.000Z' },
  { pessoa_id: 'Bia', funcao: 'Vocalista', inicio: '2026-11-22T22:00:00.000Z' },
];
const run = (options = {}) => suggestPeople({ start, team, history, unavailable: [], strategy: 'equilibrada', minDays: 0, roles: [{ funcao: 'Vocalista', quantidade: 2 }], ...options });
const ids = (value) => value.people.map((person) => person.pessoa_id);

assert.deepEqual(ids(run()), ['Caio', 'Bia']);
assert.deepEqual(ids(run({ strategy: 'mais_ativos' })), ['Ana', 'Bia']);
assert.deepEqual(ids(run({ attempt: 1 })), ['Ana', 'Caio']);
assert.deepEqual(ids(run({ fixed: ['Caio'] })), ['Bia', 'Ana']);
assert(run().people.every((person) => person.motivo));
const restricted = run({ unavailable: [{ pessoa_id: 'Caio', inicio: '2026-12-20', fim: '2026-12-20' }], minDays: 13 });
assert.deepEqual(ids(restricted), ['Bia']);
assert.match(restricted.warnings[0], /faltam 1.*1 indisponível.*1 dentro do intervalo/);
// 22h de 20/12 em Brasília já é dia 21 em UTC.
assert(isUnavailable([{ pessoa_id: 'Ana', inicio: '2026-12-20', fim: '2026-12-20' }], 'Ana', '2026-12-21T01:00:00.000Z'));

assert.deepEqual(suggestSongs([{ id: '1', titulo: 'A' }, { id: '2', titulo: 'B' }, { id: '3', titulo: 'C' }], [{ id: '1', inicio: '2026-12-13T00:00:00Z' }, { id: '2', inicio: '2026-11-01T00:00:00Z' }], 2), ['3', '2']);
assert.deepEqual(repeatDates('2026-12-20T19:00', 'semanal', 2), ['2026-12-27T19:00', '2027-01-03T19:00']);
assert.deepEqual(repeatDates('2026-12-20T19:00', 'quinzenal', 1), ['2027-01-03T19:00']);
// 3º domingo do mês; e 5º domingo, que nem todo mês tem.
assert.deepEqual(repeatDates('2026-12-20T19:00', 'mensal', 2), ['2027-01-17T19:00', '2027-02-21T19:00']);
assert.deepEqual(repeatDates('2026-11-29T19:00', 'mensal', 1), ['2026-12-27T19:00']);
console.log('Escalas: rodízio, estratégias, indisponibilidade, intervalo, repertório e repetição validados.');
