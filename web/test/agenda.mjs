import assert from 'node:assert/strict';
import {recalcular} from '../src/lib/agenda.ts';
const config = {inicioMinutos:540, almocoInicioMinutos:720, almocoFimMinutos:780,
  intervaloMinutos:10, duracaoMinutos:40, quantidadePorDia:10};
const candidatos = Array.from({length:1000},(_,ordem)=>({id:String(ordem),nome:'Teste',ordem})).reverse();
const amostras = [];
for (let i=-20;i<300;i++) {
  const inicio=performance.now();
  const agenda=recalcular(config,candidatos);
  const tempo=performance.now()-inicio;
  assert.equal(agenda.length,10);
  assert.equal(agenda[0].id,'0');
  assert.equal(agenda[3].inicioMinutos,780);
  assert.equal(candidatos[0].id,'999');
  if (i>=0) amostras.push(tempo);
}
console.log(JSON.stringify({node:process.version,samples_ms:amostras}));
