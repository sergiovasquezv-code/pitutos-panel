// /api/comida-admin/*  Administración de Comida. No lee ni escribe tablas de MiPOS.
import { anotar, asegurarTablasSoporte, asegurarTablasVenta, ahora, base, claveNueva, correo, correoRespuesta,
  diasPrueba, decisionHabilitarNuevo, entero, error, exigirAdmin, firmarLicencia, hoy, json, leerCuerpo, normalizarClave, normalizarEquipo,
  precioConIva, pruebasPorConexion, revisarPago, sumarDias, sumarMeses, texto } from '../../../comida-lib/licencias.js';
import { mapaEstados, pedir as pedirArchivo, rutaAdmin } from '../../_lib/respaldos.js';
import { asegurarAcceso } from '../../../comida-lib/acceso.js';
import { listarLocales } from '../../../comida-lib/locales-dueno.js';
import { asegurarResumen } from '../../../comida-lib/resumen.js';
import { asegurarOrdenes } from '../../../comida-lib/ordenes.js';
import { abrirLocalPorId } from '../comida/mi-local.js';

function archivo(nombre, datos) {
  return new Response(JSON.stringify(datos, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${nombre}"`,
      'Cache-Control': 'no-store',
    },
  });
}

export async function onRequest({ request, env, params }) {
  const denegado = exigirAdmin(request, env);
  if (denegado) return denegado;
  const db = base(env);
  await asegurarTablasVenta(db);
  await asegurarTablasSoporte(db);
  const ruta = Array.isArray(params.ruta) ? params.ruta.join('/') : String(params.ruta || '');
  const m = request.method;
  const consulta = new URL(request.url).searchParams;
  try {
    if (m === 'GET' && ruta === 'resumen') return json(await resumen(db, env));
    if (m === 'GET' && ruta === 'base') return archivo('comida-licencias.json', await baseCompleta(db));
    if (m === 'GET' && ruta === 'eventos') return json(await listarEventos(db));
    if (m === 'POST' && ruta === 'claves') return json(await crear(db, await leerCuerpo(request)));
    if (m === 'POST' && ruta === 'habilitar') return json(await habilitarNuevo(db, await leerCuerpo(request)));
    if (m === 'POST' && ruta === 'codigo') return json(await codigoOffline(env, db, await leerCuerpo(request)));
    if (m === 'POST' && ruta === 'recordatorios') return json(await recordatorios(db, env));
    if (m === 'GET' && ruta === 'soporte') return json(await listarSoporte(db, consulta.get('archivados') === '1'));
    if (m === 'DELETE' && ruta === 'pruebas-bloqueadas') return json(await borrarBloqueos(db));

    let p = ruta.match(/^pruebas-bloqueadas\/(\d+)$/);
    if (p && m === 'DELETE') return json(await borrarBloqueo(db, Number(p[1])));

    p = ruta.match(/^claves\/(\d+)\/respaldo\/descarga$/);
    if (p && m === 'POST') {
      const respuesta = await rutaAdmin(db, env, 'comida', m, ruta);
      if (respuesta) return respuesta;
    }
    p = ruta.match(/^claves\/(\d+)\/respaldo$/);
    if (p && m === 'POST') return json(await pedirRespaldo(db, env, Number(p[1])));
    p = ruta.match(/^claves\/(\d+)\/(archivar|restaurar)$/);
    if (p && m === 'POST') return json(await archivarClave(db, Number(p[1]), p[2] === 'archivar'));
    p = ruta.match(/^claves\/(\d+)\/liberar$/);
    if (p && m === 'POST') return json(await liberarPorEquipo(db, Number(p[1]), (await leerCuerpo(request)).equipo));
    p = ruta.match(/^claves\/(\d+)\/equipos\/(\d+)$/);
    if (p && m === 'DELETE') return json(await liberarEquipo(db, Number(p[1]), Number(p[2])));
    p = ruta.match(/^claves\/(\d+)$/);
    if (p && (m === 'PUT' || m === 'POST')) return json(await editar(db, Number(p[1]), await leerCuerpo(request)));
    if (p && m === 'DELETE') return json(await borrar(db, Number(p[1])));

    p = ruta.match(/^pruebas\/([^/]+)\/eliminar$/);
    if (p && m === 'DELETE') return json(await eliminarPrueba(db, decodeURIComponent(p[1])));
    p = ruta.match(/^pruebas\/([^/]+)\/reiniciar$/);
    if (p && m === 'POST') return json(await reiniciarPrueba(db, decodeURIComponent(p[1])));
    p = ruta.match(/^pruebas\/([^/]+)\/estado$/);
    if (p && m === 'POST') return json(await estadoPrueba(db, decodeURIComponent(p[1]), await leerCuerpo(request)));
    p = ruta.match(/^pruebas\/([^/]+)\/(archivar|restaurar)$/);
    if (p && m === 'POST') return json(await archivarPrueba(db, decodeURIComponent(p[1]), p[2] === 'archivar'));
    p = ruta.match(/^pruebas\/([^/]+)$/);
    if (p && m === 'PUT') return json(await editarPrueba(db, decodeURIComponent(p[1]), await leerCuerpo(request)));
    if (p && m === 'DELETE') return json(await reiniciarPrueba(db, decodeURIComponent(p[1])));

    if (m === 'POST' && ruta === 'planes') return json(await guardarPlan(db, null, await leerCuerpo(request)));
    p = ruta.match(/^planes\/(\d+)$/);
    if (p && m === 'PUT') return json(await guardarPlan(db, Number(p[1]), await leerCuerpo(request)));
    if (p && m === 'DELETE') return json(await borrarPlan(db, Number(p[1])));

    p = ruta.match(/^compras\/(\d+)\/revisar$/);
    if (p && m === 'POST') return json(await revisarCompra(db, env, Number(p[1])));
    p = ruta.match(/^compras\/(\d+)\/(archivar|restaurar)$/);
    if (p && m === 'POST') return json(await archivarCompra(db, Number(p[1]), p[2] === 'archivar'));
    p = ruta.match(/^compras\/(\d+)$/);
    if (p && m === 'PUT') return json(await editarCompra(db, Number(p[1]), await leerCuerpo(request)));
    if (p && m === 'DELETE') return json(await borrarCompra(db, Number(p[1])));

    p = ruta.match(/^soporte\/(\d+)\/responder$/);
    if (p && m === 'POST') return json(await responderSoporte(env, db, Number(p[1]), await leerCuerpo(request)));
    p = ruta.match(/^soporte\/(\d+)\/estado$/);
    if (p && m === 'POST') return json(await estadoSoporte(db, Number(p[1]), await leerCuerpo(request)));
    p = ruta.match(/^soporte\/(\d+)\/(archivar|restaurar)$/);
    if (p && m === 'POST') return json(await archivarSoporte(db, Number(p[1]), p[2] === 'archivar'));
    p = ruta.match(/^soporte\/(\d+)$/);
    if (p && m === 'GET') return json(await verSoporte(db, Number(p[1])));
    if (p && m === 'PUT') return json(await editarSoporte(db, Number(p[1]), await leerCuerpo(request)));
    if (p && m === 'DELETE') return json(await borrarSoporte(db, Number(p[1])));

    if (m === 'GET' && ruta === 'locales') {
      await asegurarAcceso(db);
      await asegurarResumen(db);
      return json({ locales: await listarLocales(db) });
    }
    if (m === 'POST' && ruta === 'locales/ver') {
      await asegurarAcceso(db);
      await asegurarResumen(db);
      await asegurarOrdenes(db);
      const abierto = await abrirLocalPorId(db, (await leerCuerpo(request)).id);
      if (abierto.error) return error(abierto.status || 400, abierto.error);
      return json(abierto.vista);
    }

    return error(404, 'No existe');
  } catch (e) {
    return error(e.status || 400, e.message || 'No se pudo completar');
  }
}

async function resumen(db, env) {
  const claves = (await db.prepare('SELECT * FROM comida_claves ORDER BY id DESC').all()).results;
  const equipos = (await db.prepare('SELECT * FROM comida_activaciones ORDER BY id').all()).results;
  const pruebas = (await db.prepare('SELECT * FROM comida_pruebas ORDER BY inicio DESC').all()).results;
  const bloqueadas = (await db.prepare('SELECT * FROM comida_pruebas_bloqueadas WHERE fecha >= ? ORDER BY id DESC LIMIT 200').bind(sumarDias(hoy(), -60)).all()).results;
  const planes = (await db.prepare('SELECT * FROM comida_planes ORDER BY orden, precio').all()).results.map((p) => ({
    ...p, cajas: p.equipos, total: precioConIva(p.precio),
  }));
  const compras = (await db.prepare('SELECT c.*, k.clave FROM comida_compras c LEFT JOIN comida_claves k ON k.id=c.clave_id ORDER BY c.id DESC LIMIT 300').all()).results;
  const soporte = await db.prepare("SELECT SUM(estado<>'resuelto' AND IFNULL(archivada,0)=0) AS abiertos, SUM(sin_leer_soporte>0 AND estado<>'resuelto' AND IFNULL(archivada,0)=0) AS sin_leer FROM comida_tickets").first();
  const respaldos = await mapaEstados(db, 'comida');
  const activas = equipos.filter((eq) => !eq.estado || eq.estado === 'activa');
  for (const prueba of pruebas) {
    const licencia = activas.find((eq) => eq.equipo === prueba.equipo);
    const clave = licencia && claves.find((c) => c.id === licencia.clave_id && c.estado === 'activa' && (!c.vence || c.vence >= hoy()));
    prueba.licencia_vigente = clave ? { cliente: clave.cliente, clave: clave.clave } : null;
    prueba.misma_ip = prueba.ip ? pruebas.filter((x) => x.ip && x.ip === prueba.ip).length : 0;
    prueba.bloqueos_ip = prueba.ip ? bloqueadas.filter((x) => x.ip === prueba.ip).length : 0;
    prueba.sospechosa = prueba.misma_ip > 1 || prueba.bloqueos_ip > 0;
    prueba.estado = prueba.estado || 'activa';
    prueba.archivada_manual = prueba.archivada_manual || 0;
  }
  let firma = 'ok';
  try { await firmarLicencia(env, { v: 1, cliente: 'prueba', id: 'AAAA-AAAA-AAAA-AAAA', emitida: hoy(), vence: '', tipo: 'prueba' }); }
  catch (e) { firma = e.message; }
  return {
    hoy: hoy(),
    claves: claves.map((c) => ({
      ...c,
      creado: c.creada || c.creado || '',
      cajas: c.cajas || 1,
      archivada: c.archivada || 0,
      equipos: equipos.filter((eq) => eq.clave_id === c.id).map((eq) => ({ ...eq, estado: eq.estado || 'activa', puestos: [] })),
      respaldo: respaldos[c.id] || null,
    })),
    pruebas,
    pruebas_bloqueadas: bloqueadas,
    planes,
    compras,
    soporte: { abiertos: soporte?.abiertos || 0, sin_leer: soporte?.sin_leer || 0 },
    instalaciones: (await db.prepare("SELECT * FROM comida_instalaciones_nuevas WHERE estado='pendiente' ORDER BY creado DESC").all()).results
      .filter(i => !equipos.some(a => a.equipo === i.equipo)),
    config: {
      dias_prueba: diasPrueba(env),
      pruebas_por_ip: pruebasPorConexion(env),
      firma,
      mercado_pago: env.MP_ACCESS_TOKEN ? (String(env.MP_ACCESS_TOKEN).startsWith('TEST-') ? 'prueba' : 'ok') : 'falta',
      correo: env.RESEND_API_KEY && env.EMAIL_REMITENTE ? 'ok' : 'falta',
    },
  };
}

async function baseCompleta(db) {
  return {
    producto: 'comida',
    exportado: ahora(),
    claves: (await db.prepare('SELECT * FROM comida_claves ORDER BY id').all()).results,
    activaciones: (await db.prepare('SELECT * FROM comida_activaciones ORDER BY id').all()).results,
    pruebas: (await db.prepare('SELECT * FROM comida_pruebas ORDER BY inicio').all()).results,
    eventos: (await db.prepare('SELECT * FROM comida_eventos ORDER BY id').all()).results,
    planes: (await db.prepare('SELECT * FROM comida_planes ORDER BY orden').all()).results,
    compras: (await db.prepare('SELECT * FROM comida_compras ORDER BY id').all()).results,
    tickets: (await db.prepare('SELECT * FROM comida_tickets ORDER BY id').all()).results,
    mensajes: (await db.prepare('SELECT * FROM comida_ticket_msgs ORDER BY id').all()).results,
  };
}

function datosClave(d, previa = {}) {
  const cliente = 'cliente' in d ? texto(d.cliente, 100) : (previa.cliente || '');
  if (!cliente) throw new Error('Escribe el nombre del cliente');
  let vence = 'vence' in d ? (d.vence || '') : (previa.vence || '');
  if (d.plazo === 'mes') vence = sumarMeses(hoy(), 1);
  if (d.plazo === 'anio') vence = sumarMeses(hoy(), 12);
  vence = texto(vence, 10);
  if (vence && !/^\d{4}-\d{2}-\d{2}$/.test(vence)) throw new Error('La fecha de vencimiento no es válida');
  const estadoEntrada = 'estado' in d ? d.estado : (previa.estado || 'activa');
  return {
    cliente,
    contacto: 'contacto' in d ? texto(d.contacto, 80) : (previa.contacto || ''),
    email: 'email' in d ? texto(d.email, 120).toLowerCase() : (previa.email || ''),
    max_equipos: 'max_equipos' in d ? entero(d.max_equipos, previa.max_equipos || 1, 1, 20) : (previa.max_equipos || 1),
    cajas: 'cajas' in d ? entero(d.cajas, previa.cajas || 1, 1, 50) : (previa.cajas || 1),
    vence,
    notas: 'notas' in d ? texto(d.notas, 500) : (previa.notas || ''),
    estado: estadoEntrada === 'bloqueada' || estadoEntrada === 'suspendida' ? 'suspendida' : 'activa',
  };
}

async function crear(db, d) {
  const datos = datosClave(d);
  let clave = normalizarClave(d.clave);
  if (d.clave && !clave) throw new Error('La clave no tiene el formato COMIDA-XXXX-XXXX-XXXX');
  if (!clave) clave = claveNueva();
  const r = await db.prepare('INSERT INTO comida_claves(clave, cliente, contacto, max_equipos, vence, estado, notas, creada, email, cajas) VALUES(?,?,?,?,?,?,?,?,?,?)')
    .bind(clave, datos.cliente, datos.contacto, datos.max_equipos, datos.vence, datos.estado, datos.notas, ahora(), datos.email, datos.cajas).run();
  await anotar(db, 'clave_creada', { clave, detalle: datos.cliente });
  const fila = await db.prepare('SELECT * FROM comida_claves WHERE id=?').bind(r.meta.last_row_id).first();
  return { ...fila, creado: fila.creada };
}

async function habilitarNuevo(db, d) {
  const equipo = normalizarEquipo(d.equipo);
  if (!equipo) throw Object.assign(new Error('Código de equipo inválido'), { status: 400 });
  const previaAct = await db.prepare('SELECT 1 AS n FROM comida_activaciones WHERE equipo=? LIMIT 1').bind(equipo).first();
  const pendiente = await db.prepare('SELECT * FROM comida_instalaciones_nuevas WHERE equipo=?').bind(equipo).first();
  const decision = decisionHabilitarNuevo(!!previaAct, pendiente);
  if (decision === 'ya_tiene_licencia') throw Object.assign(new Error('Este equipo ya tiene licencia. Queda como está.'), { status: 409 });
  if (decision === 'sin_aviso') throw Object.assign(new Error('Ese equipo no está esperando habilitación.'), { status: 404 });
  const creada = await crear(db, { ...d, notas: d.notas || 'Habilitada al instalar' });
  await db.prepare("INSERT INTO comida_activaciones(clave_id, equipo, nombre_pc, version, activada, ultimo_contacto, estado) VALUES(?,?,?,?,?,?,'activa')")
    .bind(creada.id, equipo, texto(pendiente.nombre_pc, 60), texto(pendiente.version, 20), ahora(), ahora()).run();
  await db.prepare("UPDATE comida_instalaciones_nuevas SET estado='habilitada', cliente=?, actualizado=? WHERE equipo=?")
    .bind(creada.cliente, ahora(), equipo).run();
  await anotar(db, 'habilitar_nueva', { clave: creada.clave, equipo, detalle: creada.cliente });
  return { ok: true, clave: creada.clave, cliente: creada.cliente };
}

async function editar(db, id, d) {
  const previa = await db.prepare('SELECT * FROM comida_claves WHERE id=?').bind(id).first();
  if (!previa) throw new Error('No existe esa licencia');
  const datos = datosClave(d, previa);
  await db.prepare('UPDATE comida_claves SET cliente=?, contacto=?, max_equipos=?, vence=?, estado=?, notas=?, email=?, cajas=? WHERE id=?')
    .bind(datos.cliente, datos.contacto, datos.max_equipos, datos.vence, datos.estado, datos.notas, datos.email, datos.cajas, id).run();
  await anotar(db, datos.estado === 'suspendida' ? 'clave_suspendida' : 'clave_editada', { clave: previa.clave, detalle: datos.cliente });
  const fila = await db.prepare('SELECT * FROM comida_claves WHERE id=?').bind(id).first();
  return { ...fila, creado: fila.creada };
}

async function archivarClave(db, id, archivar) {
  const previa = await db.prepare('SELECT * FROM comida_claves WHERE id=?').bind(id).first();
  if (!previa) throw new Error('No existe esa licencia');
  await db.prepare('UPDATE comida_claves SET archivada=? WHERE id=?').bind(archivar ? 1 : 0, id).run();
  await anotar(db, archivar ? 'clave_archivada' : 'clave_restaurada', { clave: previa.clave, detalle: previa.cliente });
  return { ok: true };
}

async function borrar(db, id) {
  const previa = await db.prepare('SELECT * FROM comida_claves WHERE id=?').bind(id).first();
  if (!previa) throw new Error('No existe esa licencia');
  await db.prepare('DELETE FROM comida_activaciones WHERE clave_id=?').bind(id).run();
  await db.prepare('DELETE FROM comida_claves WHERE id=?').bind(id).run();
  await anotar(db, 'clave_eliminada', { clave: previa.clave, detalle: previa.cliente });
  return { ok: true };
}

async function liberarPorEquipo(db, claveId, equipo) {
  const id = normalizarEquipo(equipo);
  if (!id) throw new Error('Código de equipo inválido');
  const act = await db.prepare('SELECT * FROM comida_activaciones WHERE clave_id=? AND equipo=?').bind(claveId, id).first();
  if (!act || (act.estado && act.estado !== 'activa')) throw new Error('Ese computador no está en esta clave');
  return liberarFila(db, claveId, act);
}

async function liberarEquipo(db, claveId, activacionId) {
  const act = await db.prepare('SELECT * FROM comida_activaciones WHERE id=? AND clave_id=?').bind(activacionId, claveId).first();
  if (!act) throw new Error('Ese equipo no está en esta licencia');
  return liberarFila(db, claveId, act);
}

async function liberarFila(db, claveId, act) {
  const clave = await db.prepare('SELECT clave FROM comida_claves WHERE id=?').bind(claveId).first();
  await db.prepare("UPDATE comida_activaciones SET estado='liberada' WHERE id=?").bind(act.id).run();
  await anotar(db, 'pc_liberado', { clave: clave ? clave.clave : '', equipo: act.equipo, detalle: act.nombre_pc });
  return { ok: true };
}

async function pedirRespaldo(db, env, id) {
  const clave = await db.prepare('SELECT * FROM comida_claves WHERE id=?').bind(id).first();
  if (!clave) throw new Error('No existe esa licencia');
  const activas = await db.prepare("SELECT COUNT(*) AS n FROM comida_activaciones WHERE clave_id=? AND (estado='activa' OR estado IS NULL OR estado='')").bind(id).first();
  if (!activas.n) throw new Error('No hay un servidor activado para respaldar');
  await anotar(db, 'respaldo_pedido', { clave: clave.clave, detalle: 'Pedido desde el panel' });
  return pedirArchivo(db, env, 'comida', id);
}

async function listarEventos(db) {
  return (await db.prepare(`SELECT e.*, c.cliente FROM comida_eventos e
    LEFT JOIN comida_claves c ON c.clave=e.clave ORDER BY e.id DESC LIMIT 300`).all()).results;
}

async function codigoOffline(env, db, d) {
  const equipo = normalizarEquipo(d.equipo);
  const cliente = texto(d.cliente, 80);
  if (!equipo) throw new Error('El código del equipo tiene 16 letras y números (ej: ABCD-EFGH-JKLM-NPQR)');
  if (!cliente) throw new Error('Escribe el nombre del cliente');
  let vence = texto(d.vence, 10);
  if (d.plazo === 'mes') vence = sumarMeses(hoy(), 1);
  if (d.plazo === 'anio') vence = sumarMeses(hoy(), 12);
  if (vence && !/^\d{4}-\d{2}-\d{2}$/.test(vence)) throw new Error('La fecha de vencimiento no es válida');
  const codigo = await firmarLicencia(env, { v: 1, cliente, id: equipo, emitida: hoy(), vence, tipo: 'completa', cajas: entero(d.cajas, 1, 1, 50) });
  await anotar(db, 'codigo_sin_internet', { equipo, detalle: cliente });
  return { codigo };
}

async function reiniciarPrueba(db, equipo) {
  const id = normalizarEquipo(equipo);
  if (!id) throw new Error('Código de equipo inválido');
  const cambio = await db.prepare("UPDATE comida_pruebas SET inicio=?, ultimo_contacto=?, estado='activa' WHERE equipo=?").bind(hoy(), ahora(), id).run();
  if (!cambio.meta.changes) throw new Error('Prueba no encontrada');
  await anotar(db, 'prueba_reiniciada', { equipo: id });
  return { ok: true };
}

async function eliminarPrueba(db, equipo) {
  const id = normalizarEquipo(equipo);
  const prueba = await db.prepare('SELECT * FROM comida_pruebas WHERE equipo=?').bind(id).first();
  if (!prueba) throw new Error('Prueba no encontrada');
  const activa = await db.prepare(`SELECT 1 FROM comida_activaciones a JOIN comida_claves c ON c.id=a.clave_id
    WHERE a.equipo=? AND (a.estado='activa' OR a.estado IS NULL OR a.estado='') AND c.estado='activa' AND (c.vence='' OR c.vence>=?) LIMIT 1`)
    .bind(id, hoy()).first();
  if (activa) throw new Error('No se puede eliminar una prueba asociada a una activación activa');
  await db.prepare('DELETE FROM comida_pruebas WHERE equipo=?').bind(id).run();
  await anotar(db, 'prueba_eliminada', { equipo: id, detalle: 'Eliminada desde administración' });
  return { ok: true };
}

async function estadoPrueba(db, equipo, d) {
  const id = normalizarEquipo(equipo);
  if (!['activa', 'bloqueada'].includes(d.estado)) throw new Error('Estado de prueba inválido');
  const cambio = await db.prepare('UPDATE comida_pruebas SET estado=? WHERE equipo=?').bind(d.estado, id).run();
  if (!cambio.meta.changes) throw new Error('Prueba no encontrada');
  await anotar(db, d.estado === 'bloqueada' ? 'prueba_suspendida' : 'prueba_reactivada', { equipo: id });
  return { ok: true, estado: d.estado };
}

async function archivarPrueba(db, equipo, archivar) {
  const id = normalizarEquipo(equipo);
  const cambio = await db.prepare('UPDATE comida_pruebas SET archivada_manual=? WHERE equipo=?').bind(archivar ? 1 : 0, id).run();
  if (!cambio.meta.changes) throw new Error('Prueba no encontrada');
  return { ok: true };
}

async function editarPrueba(db, equipo, d) {
  const id = normalizarEquipo(equipo);
  const inicio = texto(d.inicio, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio)) throw new Error('La fecha de inicio no es válida');
  const cambio = await db.prepare('UPDATE comida_pruebas SET nombre_pc=?, inicio=? WHERE equipo=?').bind(texto(d.nombre_pc, 80), inicio, id).run();
  if (!cambio.meta.changes) throw new Error('Prueba no encontrada');
  return { ok: true };
}

async function borrarBloqueos(db) {
  const borrado = await db.prepare('DELETE FROM comida_pruebas_bloqueadas WHERE fecha >= ?').bind(sumarDias(hoy(), -60)).run();
  return { ok: true, eliminados: borrado.meta.changes || 0 };
}

async function borrarBloqueo(db, id) {
  const borrado = await db.prepare('DELETE FROM comida_pruebas_bloqueadas WHERE id=?').bind(id).run();
  if (!borrado.meta.changes) throw new Error('Intento bloqueado no encontrado');
  return { ok: true };
}

function datosPlan(x) {
  const meses = x.meses === undefined ? 1 : Number(x.meses);
  if (!Number.isInteger(meses) || meses < 0 || meses > 120) throw new Error('La duración debe ser 0 (perpetua) o entre 1 y 120 meses');
  const v = {
    nombre: texto(x.nombre, 60),
    descripcion: texto(x.descripcion, 200),
    meses,
    equipos: entero(x.cajas ?? x.equipos, 1, 1, 50),
    precio: Math.max(parseInt(x.precio, 10) || 0, 0),
    destacado: x.destacado ? 1 : 0,
    activo: x.activo === false ? 0 : 1,
    orden: parseInt(x.orden, 10) || 0,
  };
  if (!v.nombre) throw new Error('Falta el nombre del plan');
  if (v.precio < 100) throw new Error('El precio debe ser de al menos $100');
  return v;
}

async function guardarPlan(db, id, d) {
  const v = datosPlan(d);
  if (id) {
    const previo = await db.prepare('SELECT id FROM comida_planes WHERE id=?').bind(id).first();
    if (!previo) throw new Error('Plan no encontrado');
    await db.prepare('UPDATE comida_planes SET nombre=?, descripcion=?, meses=?, equipos=?, precio=?, destacado=?, activo=?, orden=? WHERE id=?')
      .bind(v.nombre, v.descripcion, v.meses, v.equipos, v.precio, v.destacado, v.activo, v.orden, id).run();
  } else {
    const r = await db.prepare('INSERT INTO comida_planes(nombre, descripcion, meses, equipos, precio, destacado, activo, orden, creado) VALUES(?,?,?,?,?,?,?,?,?)')
      .bind(v.nombre, v.descripcion, v.meses, v.equipos, v.precio, v.destacado, v.activo, v.orden, ahora()).run();
    id = r.meta.last_row_id;
  }
  await anotar(db, 'plan', { detalle: `${v.nombre} · $${v.precio}` });
  const fila = await db.prepare('SELECT * FROM comida_planes WHERE id=?').bind(id).first();
  return { ...fila, cajas: fila.equipos };
}

async function borrarPlan(db, id) {
  await db.prepare('DELETE FROM comida_planes WHERE id=?').bind(id).run();
  return { ok: true };
}

async function revisarCompra(db, env, id) {
  const compra = await db.prepare('SELECT * FROM comida_compras WHERE id=?').bind(id).first();
  if (!compra) throw new Error('Compra no encontrada');
  return revisarPago(db, env, { compra });
}

async function archivarCompra(db, id, archivar) {
  const cambio = await db.prepare('UPDATE comida_compras SET archivada=? WHERE id=?').bind(archivar ? 1 : 0, id).run();
  if (!cambio.meta.changes) throw new Error('Compra no encontrada');
  return { ok: true };
}

async function editarCompra(db, id, d) {
  const cambio = await db.prepare('UPDATE comida_compras SET nombre=?, email=?, telefono=? WHERE id=?')
    .bind(texto(d.nombre, 80), texto(d.email, 120), texto(d.telefono, 40), id).run();
  if (!cambio.meta.changes) throw new Error('Compra no encontrada');
  return { ok: true };
}

async function borrarCompra(db, id) {
  const cambio = await db.prepare('DELETE FROM comida_compras WHERE id=?').bind(id).run();
  if (!cambio.meta.changes) throw new Error('Compra no encontrada');
  return { ok: true };
}

async function listarSoporte(db, archivados) {
  return (await db.prepare(`SELECT t.id, t.cliente, t.telefono, t.email, t.tipo, t.asunto, t.estado, t.creado, t.actualizado,
    t.sin_leer_soporte, t.equipo, c.clave FROM comida_tickets t LEFT JOIN comida_claves c ON c.id=t.clave_id
    WHERE IFNULL(t.archivada,0)=? ORDER BY (t.estado='resuelto'), t.actualizado DESC LIMIT 300`).bind(archivados ? 1 : 0).all()).results;
}

async function verSoporte(db, id) {
  const caso = await db.prepare('SELECT * FROM comida_tickets WHERE id=?').bind(id).first();
  if (!caso) throw new Error('Caso no encontrado');
  await db.prepare('UPDATE comida_tickets SET sin_leer_soporte=0 WHERE id=?').bind(id).run();
  const mensajes = (await db.prepare('SELECT * FROM comida_ticket_msgs WHERE ticket_id=? ORDER BY id').bind(id).all()).results;
  return { ...caso, mensajes };
}

async function responderSoporte(env, db, id, d) {
  const caso = await db.prepare('SELECT * FROM comida_tickets WHERE id=?').bind(id).first();
  if (!caso) throw new Error('No existe ese caso');
  const msg = texto(d.texto, 4000);
  if (!msg) throw new Error('Escribe la respuesta');
  const estado = d.estado === 'resuelto' ? 'resuelto' : 'en_curso';
  await db.prepare("INSERT INTO comida_ticket_msgs(ticket_id, autor, texto, creado) VALUES(?, 'soporte', ?, ?)").bind(id, msg, ahora()).run();
  await db.prepare('UPDATE comida_tickets SET estado=?, actualizado=?, sin_leer_cliente=sin_leer_cliente+1, sin_leer_soporte=0 WHERE id=?')
    .bind(estado, ahora(), id).run();
  const envio = await correo(env, caso.email, `Respuesta a tu caso de MiPosFood #${id}`, correoRespuesta(caso, msg));
  await anotar(db, 'soporte', { detalle: `Caso #${id} · ${envio}` });
  return { ok: true, correo: envio };
}

async function estadoSoporte(db, id, d) {
  if (!['nuevo', 'en_curso', 'resuelto'].includes(d.estado)) throw new Error('Estado inválido');
  const cambio = await db.prepare('UPDATE comida_tickets SET estado=?, actualizado=? WHERE id=?').bind(d.estado, ahora(), id).run();
  if (!cambio.meta.changes) throw new Error('Caso no encontrado');
  return { ok: true };
}

async function editarSoporte(db, id, d) {
  const tipo = d.tipo === 'problema' ? 'problema' : 'consulta';
  const estado = ['nuevo', 'en_curso', 'resuelto'].includes(d.estado) ? d.estado : 'en_curso';
  const cambio = await db.prepare('UPDATE comida_tickets SET cliente=?, email=?, telefono=?, asunto=?, tipo=?, estado=?, actualizado=? WHERE id=?')
    .bind(texto(d.cliente, 80), texto(d.email, 120), texto(d.telefono, 40), texto(d.asunto, 160), tipo, estado, ahora(), id).run();
  if (!cambio.meta.changes) throw new Error('Caso no encontrado');
  return { ok: true };
}

async function archivarSoporte(db, id, archivar) {
  const cambio = await db.prepare('UPDATE comida_tickets SET archivada=? WHERE id=?').bind(archivar ? 1 : 0, id).run();
  if (!cambio.meta.changes) throw new Error('Caso no encontrado');
  return { ok: true };
}

async function borrarSoporte(db, id) {
  await db.prepare('DELETE FROM comida_ticket_msgs WHERE ticket_id=?').bind(id).run();
  const cambio = await db.prepare('DELETE FROM comida_tickets WHERE id=?').bind(id).run();
  if (!cambio.meta.changes) throw new Error('Caso no encontrado');
  return { ok: true };
}

async function recordatorios(db, env) {
  const marcas = [sumarDias(hoy(), 7), sumarDias(hoy(), 1), sumarDias(hoy(), -1)];
  const claves = (await db.prepare("SELECT * FROM comida_claves WHERE estado='activa' AND IFNULL(archivada,0)=0 AND vence IN (?,?,?)").bind(...marcas).all()).results;
  let enviados = 0;
  const sinCorreo = [];
  for (const clave of claves) {
    const ya = await db.prepare("SELECT id FROM comida_eventos WHERE tipo='recordatorio' AND clave=? AND fecha>=?").bind(clave.clave, hoy()).first();
    if (ya) continue;
    if (!clave.email) { sinCorreo.push(clave.cliente); continue; }
    const cuando = clave.vence < hoy() ? `venció el ${clave.vence}` : `vence el ${clave.vence}`;
    const envio = await correo(env, clave.email, 'Tu licencia de MiPosFood',
      `<p>Hola ${clave.cliente}. Tu licencia de MiPosFood ${cuando}.</p><p>Clave: <b>${clave.clave}</b></p>`);
    if (envio === 'enviado') enviados += 1;
    await anotar(db, 'recordatorio', { clave: clave.clave, detalle: `${clave.vence} · ${envio}` });
  }
  return { enviados, sin_correo: sinCorreo };
}
