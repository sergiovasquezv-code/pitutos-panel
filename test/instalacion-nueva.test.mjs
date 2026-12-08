import assert from 'node:assert/strict';
import test from 'node:test';
import { decisionAvisoNuevo as avisoMiPOS, decisionHabilitarNuevo as habilitarMiPOS } from '../mipos-lib/licencias.js';
import { decisionAvisoNuevo as avisoComida, decisionHabilitarNuevo as habilitarComida } from '../comida-lib/licencias.js';
import { decisionAvisoNuevo as avisoBoti, decisionHabilitarNuevo as habilitarBoti } from '../boti-lib/licencias.js';

for (const [producto, aviso, habilitar] of [
  ['MiPOS', avisoMiPOS, habilitarMiPOS],
  ['MiPOS Food', avisoComida, habilitarComida],
  ['MiPosBoti', avisoBoti, habilitarBoti],
]) {
  test(`${producto}: un equipo que ya tiene licencia no se anota como nuevo`, () => {
    assert.equal(aviso(true), 'ya_activa');
    assert.equal(aviso(false), 'anotar');
  });

  test(`${producto}: Habilitar solo procede si avisó y todavía no tiene licencia`, () => {
    assert.equal(habilitar(true, { estado: 'pendiente' }), 'ya_tiene_licencia');
    assert.equal(habilitar(false, null), 'sin_aviso');
    assert.equal(habilitar(false, { estado: 'habilitada' }), 'sin_aviso');
    assert.equal(habilitar(false, { estado: 'pendiente' }), 'ok');
  });
}
