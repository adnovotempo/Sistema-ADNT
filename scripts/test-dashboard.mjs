import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

let compilation = 0;
const compile = async (options) => {
  const result = await build({ bundle: true, write: false, format: 'esm', platform: 'node', external: ['react', 'react-dom', 'react-dom/*', 'react-router-dom', 'react-router-dom/*', 'lucide-react', '@supabase/supabase-js'], tsconfig: 'tsconfig.app.json', ...options });
  mkdirSync('.validation', { recursive: true });
  const target = resolve(`.validation/dashboard-tests-${compilation++}.mjs`);
  writeFileSync(target, result.outputFiles[0].text);
  return import(pathToFileURL(target).href);
};
const utils = await compile({ stdin: { contents: "export * from './src/utils/dashboard'; export * from './src/lib/navigation';", resolveDir: process.cwd(), loader: 'ts' } });
const today = '2026-11-22';
const months = utils.dashboardMonths(today, 6);
assert.deepEqual(months.map((month) => month.key), ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']);
assert.equal(utils.dashboardMonths('2027-01-01', 12)[0].key, '2026-02');
assert.equal(utils.dashboardToday(new Date('2026-11-23T02:59:59Z')), today);
assert.equal(utils.dashboardToday(new Date('2026-11-23T03:00:00Z')), '2026-11-23');
const person = (id, status, registered, birth = null) => ({ id, nome_completo: `Pessoa ${id}`, status, data_cadastro: registered, data_nascimento: birth });
const people = [
  person('1', 'ativo', '2026-06-01', '1990-11-22'), person('2', 'ativo', '2026-11-22', '1993-11-30'),
  person('3', 'inativo', '2026-11-01', '1980-11-22'), person('4', 'transferido', '2026-10-01'),
  person('5', 'falecido', '2025-10-01', '1960-11-22'), person('6', 'ativo', '2026-11-23', '2000-12-01'),
];
const summary = utils.summarizePeople(people, today, months);
assert.equal(summary.thisMonth, 2, 'Future registration dates must not count');
assert.equal(summary.totalPeriod, 4);
assert.equal(summary.outsideActive, 3);
assert.deepEqual(summary.birthdaysToday.map((item) => item.id), ['1'], 'Inactive/deceased birthdays must be excluded');
assert.equal(summary.birthdays.length, 2);
assert.equal(utils.summarizePeople([], today, months).totalPeriod, 0);
const card = (id, personId, expiry, status = 'emitido', created = '2026-01-01') => ({ id, pessoa_id: personId, numero: Number(id), valido_ate: expiry, status, created_at: created });
const cards = [
  card('1', 'renewed', '2026-01-01'), card('2', 'renewed', '2028-01-01', 'emitido', '2026-02-01'),
  card('3', 'expired', '2026-11-21'), card('4', 'today', today), card('5', 'thirty', '2026-12-22'),
  card('6', 'later', '2026-12-23'), card('7', 'cancelled', '2026-01-01', 'cancelado'),
  card('8', 'revoked', '2026-01-01'), card('9', 'revoked', '2027-01-01', 'cancelado', '2026-02-01'),
];
const cardSummary = utils.summarizeCards(cards, today);
assert.deepEqual(cardSummary.expired.map((item) => item.id), ['3']);
assert.deepEqual(cardSummary.expiring.map((item) => item.id), ['4', '5']);
assert.deepEqual(utils.summarizeCards([], today), { expired: [], expiring: [] });
const finance = [{ id: '1', tipo: 'entrada', valor: '150.25', data_lancamento: today }, { id: '2', tipo: 'saida', valor: 25, data_lancamento: today }];
assert.equal(utils.summarizeFinance(finance, months).at(-1).income, 150.25);
assert.equal(utils.summarizeFinance(finance, months).at(-1).expense, 25);
assert.equal(utils.NAV_ITEMS.some((item) => item.path === '/dashboard/visitantes'), false);

// Exercise service pagination, server-side scope filters and error handling without a privileged key.
globalThis.__dashboardApi = { calls: [], pages: [] };
const services = await compile({
  entryPoints: ['src/services/dashboard.ts'],
  plugins: [{ name: 'test-client', setup(builder) {
    builder.onResolve({ filter: /^@\/lib\/supabase$/ }, () => ({ path: 'test-client', namespace: 'test' }));
    builder.onLoad({ filter: /.*/, namespace: 'test' }, () => ({ contents: `
      export const supabase = { from(table) {
        const call = { table, operations: [] }; globalThis.__dashboardApi.calls.push(call);
        const query = new Proxy({}, { get(_, method) {
          if (method === 'then') return (resolve, reject) => Promise.resolve(globalThis.__dashboardApi.pages.shift() ?? { data: [], error: null }).then(resolve, reject);
          return (...args) => { call.operations.push([method, ...args]); return query; };
        }}); return query;
      }};`, loader: 'js' }));
  } }],
});
const firstPage = Array.from({ length: 500 }, (_, id) => person(String(id), 'ativo', today));
globalThis.__dashboardApi.pages = [{ data: firstPage }, { data: firstPage }, { data: [people[0]] }];
assert.equal((await services.loadDashboardPeople('congregation-a')).length, 1001);
assert.deepEqual(globalThis.__dashboardApi.calls.map((call) => call.operations.find((operation) => operation[0] === 'range')), [['range', 0, 499], ['range', 500, 999], ['range', 1000, 1499]]);
assert(globalThis.__dashboardApi.calls.every((call) => call.operations.some((operation) => operation[0] === 'eq' && operation[1] === 'congregacao_id' && operation[2] === 'congregation-a')));
globalThis.__dashboardApi.pages = [{ data: null, error: new Error('Denied') }];
await assert.rejects(() => services.loadDashboardCards('congregation-a'), /Denied/);
globalThis.__dashboardApi.pages = [{ count: 1001 }];
assert.equal(await services.loadDashboardPending('congregation-a'), 1001);
globalThis.__dashboardApi.pages = [{ data: [] }];
await services.loadDashboardFinance('congregation-a', '2026-06-01', today);
assert(globalThis.__dashboardApi.calls.at(-1).operations.some((operation) => operation[0] === 'eq' && operation[1] === 'status' && operation[2] === 'confirmado'));
globalThis.__dashboardApi.pages = [{ data: [{ id: 'class-a', nome: 'Turma grande', matriculas: [{ count: 1200 }] }] }];
assert.equal((await services.loadDashboardClasses('congregation-a'))[0].matriculas[0].count, 1200);
assert(globalThis.__dashboardApi.calls.at(-1).operations.some((operation) => operation[0] === 'eq' && operation[1] === 'matriculas.status' && operation[2] === 'ativa'));

// Render the real page with isolated data fixtures to check role visibility and create local QA previews.
const rendered = await compile({
  stdin: { contents: "import React from 'react'; import { renderToStaticMarkup } from 'react-dom/server'; import { StaticRouter } from 'react-router-dom/server.js'; import { DashboardPage } from './src/pages/dashboard/DashboardPage'; export const render = () => renderToStaticMarkup(<StaticRouter location='/dashboard'><DashboardPage /></StaticRouter>);", resolveDir: process.cwd(), loader: 'tsx' },
  define: { 'import.meta.env': '{}' },
  plugins: [{ name: 'dashboard-fixtures', setup(builder) {
    builder.onResolve({ filter: /^@\/lib\/supabase$/ }, () => ({ path: 'supabase', namespace: 'fixture' }));
    builder.onResolve({ filter: /^@\/hooks\/(useAuth|useCurrentUser|useCongregation|usePermissions|useDashboardResource)$/ }, (args) => ({ path: args.path.split('/').at(-1), namespace: 'fixture' }));
    builder.onLoad({ filter: /.*/, namespace: 'fixture' }, (args) => {
      const contents = {
        supabase: `export const supabase = { from() { throw new Error('Unexpected API access in render fixture'); } };`,
        useAuth: `export function useAuth() { return { session: { user: { id: 'test-user', name: 'Ana' } } }; }`,
        useCurrentUser: `export function useCurrentUser() { return { usuario: { nome_exibicao: 'Ana', role: globalThis.__dashboardFixture.role } }; }`,
        useCongregation: `export function useCongregation() { return { congregacaoAtual: { nome: 'Congregação de teste', nome_curto: 'Sede' }, congregacaoAtualId: globalThis.__dashboardFixture.congregation, loading: false }; }`,
        usePermissions: `export function usePermissions() { return { hasPermission: (code) => globalThis.__dashboardFixture.permissions.includes(code) }; }`,
        useDashboardResource: `export function useDashboardResource(key) {
          if (key) globalThis.__dashboardFixture.keys.push(key);
          const kind = key?.split(':')[2];
          return { data: key ? globalThis.__dashboardFixture.data[kind] : undefined, loading: false, error: key && globalThis.__dashboardFixture.error === kind, retry() {} };
        }`,
      }[args.path];
      return { contents, loader: 'js' };
    });
  } }],
});
const fixture = (permissions, role = 'secretaria_congregacao') => ({ permissions, role, congregation: 'test-congregation', keys: [], data: { people, cards, finance, teaching: [{ id: '1', nome: 'Jovens', matriculas: [{ count: 25 }] }], pending: 3, agenda: [], notices: [] } });
const renderRole = (settings) => { globalThis.__dashboardFixture = settings; return rendered.render(); };
const secretary = fixture(['pessoas.visualizar', 'cartoes.visualizar', 'pre_cadastros.visualizar']);
const secretaryHtml = renderRole(secretary);
assert(secretaryHtml.includes('Evolução dos cadastros') && secretaryHtml.includes('Aniversariantes do mês') && secretaryHtml.includes('Cartões vencidos'));
assert(!secretaryHtml.includes('Saúde financeira') && !secretaryHtml.includes('Matrículas por turma'));
assert(secretary.keys.every((key) => !key.includes(':finance') && !key.includes(':teaching')));
const treasuryHtml = renderRole(fixture(['financeiro.visualizar'], 'tesouraria_congregacao'));
assert(treasuryHtml.includes('Saúde financeira') && !treasuryHtml.includes('Pessoas e vida da igreja'));
const teachingHtml = renderRole(fixture(['ensino.visualizar'], 'lider'));
assert(teachingHtml.includes('Matrículas por turma') && !teachingHtml.includes('Cartões vencidos'));
const denied = fixture([]);
const deniedHtml = renderRole(denied);
assert(!deniedHtml.includes('Pessoas e vida da igreja') && !deniedHtml.includes('Saúde financeira'));
assert.equal(denied.keys.length, 0);
const noCongregation = fixture(['pessoas.visualizar']); noCongregation.congregation = null;
assert(renderRole(noCongregation).includes('Selecione uma congregação no cabeçalho'));
assert.equal(noCongregation.keys.length, 0);
const failed = fixture(['pessoas.visualizar', 'cartoes.visualizar']); failed.error = 'people';
const errorHtml = renderRole(failed);
assert(errorHtml.includes('Não foi possível carregar os indicadores de pessoas') && errorHtml.includes('Cartões vencidos'));
const empty = fixture(['pessoas.visualizar', 'cartoes.visualizar']); empty.data = { people: [], cards: [] };
assert(renderRole(empty).includes('Nenhuma pessoa cadastrada nesta congregação.'));
mkdirSync('.preview', { recursive: true });
for (const [name, html] of [['secretaria', secretaryHtml], ['tesouraria', treasuryHtml], ['ensino', teachingHtml], ['vazio', renderRole(empty)], ['erro', errorHtml]]) {
  writeFileSync(`.preview/dashboard-${name}.html`, `<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/dashboard.css"><title>QA dashboard · ${name}</title></head><body class="bg-surface-50"><p class="px-6 pt-4 text-sm text-surface-600">Prévia de teste com dados fictícios</p>${html}</body></html>`);
}
console.log('Dashboard: cálculos, datas, cartões renovados, paginação, falhas e visibilidade por permissão validados.');
