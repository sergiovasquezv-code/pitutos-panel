import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { SQL_LOCALES as SQL_COMIDA, filaLocal as filaComida } from '../comida-lib/locales-dueno.js';
import { SQL_LOCALES as SQL_BOTI, filaLocal as filaBoti } from '../boti-lib/locales-dueno.js';

const comida = readFileSync(new URL('../public/comida-local.html', import.meta.url), 'utf8');
const boti = readFileSync(new URL('../public/boti-local.html', import.meta.url), 'utf8');
const adminComida = readFileSync(new URL('../functions/api/comida-admin/[[ruta]].js', import.meta.url), 'utf8');
const adminBoti = readFileSync(new URL('../functions/api/boti-admin/[[ruta]].js', import.meta.url), 'utf8');
const android = readFileSync(new URL('../../../Aplicativo local/PanelPitutos/app/src/main/java/cl/mispitutosinformaticos/panel/MainActivity.java', import.meta.url), 'utf8');

function revisaLista(sql, filaLocal, prefijo, claveEjemplo) {
  assert.match(sql, new RegExp(`${prefijo}_acceso a`));
  assert.match(sql, /a\.correo/);
  assert.equal(sql.includes('clave_hash'), false);
  assert.equal(sql.includes('c.clave'), false);
  assert.equal(sql.includes('contacto'), false);
  const fila = filaLocal({
    id: 3,
    cliente: 'Local Norte',
    correo: 'caja@local.cl',
    negocio: 'Local Norte',
    recibido: '2026-11-28T12:00:00.000Z',
    dia: '2026-11-28',
    total: 15000,
    clave: claveEjemplo,
    clave_hash: 'pbkdf2$20000$secreto',
    contacto: '+569111',
  });
  const crudo = JSON.stringify(fila);
  assert.equal(crudo.includes(claveEjemplo.slice(0, 4)), false);
  assert.equal(crudo.includes('pbkdf2'), false);
  assert.equal(crudo.includes('+569'), false);
  assert.equal(fila.correo, 'caja@local.cl');
  assert.equal(fila.total, 15000);
}

test('la lista del dueño de MiPosFood no trae la clave ni el hash', () => {
  revisaLista(SQL_COMIDA, filaComida, 'comida', 'COMIDA-AAAA-BBBB-CCCC');
});

test('la lista del dueño de MiPosBoti no trae la clave ni el hash', () => {
  revisaLista(SQL_BOTI, filaBoti, 'boti', 'BOTI-AAAA-BBBB-CCCC');
});

test('el cliente sigue entrando con su clave y el dueño entra aparte', () => {
  for (const pagina of [comida, boti]) {
    assert.match(pagina, /id="entrada"/);
    assert.match(pagina, /Clave de producto/);
    assert.match(pagina, /id="entrada-dueno" class="tarjeta oculto"/);
    assert.match(pagina, /get\("dueno"\) === "1"/);
    assert.match(pagina, /locales\/ver/);
    assert.equal(/whatsapp/i.test(pagina), false);
    assert.equal(/telefono/i.test(pagina), false);
  }
  const authComida = adminComida.indexOf('exigirAdmin(request, env)');
  const listaComida = adminComida.indexOf("ruta === 'locales'");
  assert.equal(authComida > 0 && listaComida > authComida, true);
  const authBoti = adminBoti.indexOf('exigirAdmin(request, env)');
  const listaBoti = adminBoti.indexOf("ruta === 'locales'");
  assert.equal(authBoti > 0 && listaBoti > authBoti, true);
});

test('la app de administración abre los locales del dueño', () => {
  assert.match(android, /comida-local\?dueno=1/);
  assert.match(android, /boti-local\?dueno=1/);
});
