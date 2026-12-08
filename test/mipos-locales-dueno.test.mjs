import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { SQL_LOCALES, filaLocal } from '../mipos-lib/locales-dueno.js';

const pagina = readFileSync(new URL('../public/mipos-local.html', import.meta.url), 'utf8');
const admin = readFileSync(new URL('../functions/api/mipos-admin/[[ruta]].js', import.meta.url), 'utf8');

test('la lista del dueño no trae la clave de producto ni el hash', () => {
  assert.match(SQL_LOCALES, /mipos_acceso a/);
  assert.match(SQL_LOCALES, /a\.correo/);
  assert.equal(SQL_LOCALES.includes('clave_hash'), false);
  assert.equal(SQL_LOCALES.includes('c.clave'), false);
  assert.equal(SQL_LOCALES.includes('contacto'), false);
  const fila = filaLocal({
    id: 3,
    cliente: 'Almacén Luz',
    correo: 'caja@almacen.cl',
    negocio: 'Almacén Luz',
    recibido: '2026-11-28T12:00:00.000Z',
    dia: '2026-11-28',
    total: 15000,
    clave: 'MIPOS-AAAA-BBBB-CCCC',
    clave_hash: 'pbkdf2$20000$secreto',
    contacto: '+569111',
  });
  const crudo = JSON.stringify(fila);
  assert.equal(crudo.includes('MIPOS-'), false);
  assert.equal(crudo.includes('pbkdf2'), false);
  assert.equal(crudo.includes('+569'), false);
  assert.equal(fila.correo, 'caja@almacen.cl');
  assert.equal(fila.total, 15000);
});

test('el cliente sigue viendo la clave de producto y el dueño entra aparte', () => {
  assert.match(pagina, /id="entrada"/);
  assert.match(pagina, /Clave de producto/);
  assert.match(pagina, /id="entrada-dueno" class="tarjeta oculto"/);
  assert.match(pagina, /get\("dueno"\) === "1"/);
  assert.match(pagina, /locales\/ver/);
  const auth = admin.indexOf('igual(token, env.MIPOS_ADMIN_CLAVE)');
  const lista = admin.indexOf("ruta === 'locales'");
  assert.equal(auth > 0 && lista > auth, true);
  assert.equal(/whatsapp/i.test(pagina), false);
  assert.equal(/telefono/i.test(pagina), false);
});
