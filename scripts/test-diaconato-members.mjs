import assert from 'node:assert/strict';
import { build } from 'esbuild';

const compiled = await build({
  stdin: { contents: "export * from './src/utils/diaconato'; export * from './src/utils/memberCompleteness'; export * from './src/utils/notificationPosition'; export * from './src/utils/churchReport';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, write: false, format: 'esm', platform: 'node', tsconfig: 'tsconfig.app.json',
});
const utils = await import('data:text/javascript;base64,' + Buffer.from(compiled.outputFiles[0].text).toString('base64'));
const { monthWeeks, addDays, churchDate, eventsInWeek, groupDuties, scheduleComplete, missingFieldKeys, getMissingImportantFields, missingInformationMessage, missingInformationWhatsApp } = utils;

assert.deepEqual(monthWeeks(2026, 11), ['2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30']);
assert.equal(addDays('2026-11-30', 6), '2026-12-06');
assert.equal(addDays('2028-02-28', 2), '2028-03-01');
assert.equal(churchDate('2026-12-01T02:59:00Z'), '2026-11-30');
const events = [
  { id: 'monday', data_inicio: '2026-11-30T03:00:00Z' },
  { id: 'sunday', data_inicio: '2026-12-07T02:59:00Z' },
  { id: 'next-week', data_inicio: '2026-12-07T03:00:00Z' },
];
assert.deepEqual(eventsInWeek(events, '2026-11-30').map(e => e.id), ['monday', 'sunday']);
const duties = [
  { id: '1', funcao: 'Recepção', integrante_id: 'ana', observacoes: 'Receber visitantes' },
  { id: '2', funcao: ' recepção ', integrante_id: 'joao', observacoes: 'Receber visitantes' },
  { id: '3', funcao: '', integrante_id: null }, { id: '4', funcao: '', integrante_id: null },
];
assert.equal(groupDuties(duties).length, 3);
assert.equal(groupDuties(duties)[0].length, 2);
assert.equal(scheduleComplete('definida', duties.slice(0, 2)), true);
assert.equal(scheduleComplete('rascunho', duties.slice(0, 2)), false);
assert.equal(scheduleComplete('definida', []), false);
assert.equal(scheduleComplete('definida', duties), false);

const person = { nome_completo: 'Maria', foto_url: 'foto.jpg', data_nascimento: '1940-01-01', sexo: 'feminino', estado_civil: 'nao_casado', cpf: 'cpf', rg: 'rg', telefone: '+55 (19) 99999-9999', email: null, cep: 'cep', endereco: 'Rua', numero: '10', bairro: 'Centro', cidade: 'Cidade', estado: 'SP' };
assert.deepEqual(getMissingImportantFields(person), ['E-mail']);
assert.deepEqual(missingFieldKeys({ ...person, dados_nao_aplicaveis: ['email'] }), []);
assert.deepEqual(getMissingImportantFields({ ...person, dados_nao_aplicaveis: [] }), ['E-mail']);
assert.deepEqual(missingFieldKeys({ ...person, estado_civil: 'casado', conjuge_convertido: false, dados_nao_aplicaveis: ['email'] }), []);
assert(missingFieldKeys({ ...person, estado_civil: 'casado', conjuge_convertido: null }).includes('conjuge_convertido'));
assert(missingFieldKeys({ nome_completo: '', dados_nao_aplicaveis: ['nome_completo'] }).includes('nome_completo'));
const child = { nome_completo: 'Criança', dados_nao_aplicaveis: ['email', 'contato', 'rg'] };
assert(!missingFieldKeys(child).includes('email'));
assert(!missingFieldKeys(child).includes('contato'));
assert(!missingFieldKeys(child).includes('rg'));
assert(missingFieldKeys(child).includes('foto_url'));
const message = missingInformationMessage({ ...person, foto_url: null, dados_nao_aplicaveis: ['email'] });
assert(message.includes('• Foto'));
assert(!message.includes('• E-mail'));
assert(missingInformationWhatsApp(person).startsWith('https://wa.me/5519999999999?text='));
assert(missingInformationWhatsApp(child).startsWith('https://wa.me/?text='));
assert.equal(new URL(missingInformationWhatsApp(person)).searchParams.get('text'), missingInformationMessage(person));
console.log('Diaconato e cadastro: 27 verificações passaram (semanas, fuso, funções, pendências, isenções e WhatsApp).');

assert.deepEqual(utils.churchReportBounds('quarterly',2026,4),{start:'2026-10-01',end:'2026-12-31'});
assert.deepEqual(utils.churchReportBounds('monthly',2028,2),{start:'2028-02-01',end:'2028-02-29'});
assert.deepEqual(utils.churchReportBounds('yearly',2026,1),{start:'2026-01-01',end:'2026-12-31'});
assert.equal(utils.attendanceRate({presentes:3,faltas:1,justificadas:1,pendentes:10}),60);
assert.equal(utils.attendanceRate({presentes:0,faltas:0,justificadas:0,pendentes:10}),null);
for(const viewport of [{left:0,top:0,width:320,height:568},{left:0,top:0,width:375,height:667},{left:0,top:0,width:390,height:844},{left:0,top:0,width:667,height:375},{left:30,top:100,width:280,height:350},{left:0,top:0,width:1280,height:720}]) {
 for(const anchor of [{right:280,top:20,bottom:60},{right:15,top:400,bottom:440},{right:1300,top:700,bottom:740}]) {
  const pos=utils.notificationPosition(anchor,viewport);
  assert(pos.left>=viewport.left);
  assert(pos.left+pos.width<=viewport.left+viewport.width);
  assert(pos.top>=viewport.top);
  assert(pos.top+pos.maxHeight<=viewport.top+viewport.height);
 }
}
console.log('Relatório e notificações: períodos, taxas e limites em 18 combinações de tela/posição validados.');
