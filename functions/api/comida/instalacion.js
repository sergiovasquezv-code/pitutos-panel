// POST /api/comida/instalacion  {equipo, nombre_pc, version, cliente}
// Lo llama MiPOS Food cuando tú instalas un cliente nuevo. No crea ni cambia licencias.
import { anotar, asegurarTablas, ahora, base, decisionAvisoNuevo, error, json, leerCuerpo, normalizarEquipo, texto } from '../../../comida-lib/licencias.js';

export async function onRequestPost({ request, env }) {
  try {
    const db = base(env);
    await asegurarTablas(db);
    const d = await leerCuerpo(request);
    const equipo = normalizarEquipo(d.equipo);
    if (!equipo) return error(400, 'Código de equipo inválido');
    const ya = await db.prepare('SELECT 1 AS n FROM comida_activaciones WHERE equipo=? LIMIT 1').bind(equipo).first();
    if (decisionAvisoNuevo(!!ya) === 'ya_activa') return json({ estado: 'ya_activa' });
    const cliente = texto(d.cliente, 100);
    if (!cliente) return error(400, 'Falta el nombre del cliente nuevo');
    const marca = ahora();
    const previa = await db.prepare('SELECT estado FROM comida_instalaciones_nuevas WHERE equipo=?').bind(equipo).first();
    if (previa?.estado === 'habilitada') return json({ estado: 'lista' });
    if (previa) {
      await db.prepare('UPDATE comida_instalaciones_nuevas SET nombre_pc=?, version=?, cliente=?, estado=?, actualizado=? WHERE equipo=?')
        .bind(texto(d.nombre_pc, 60), texto(d.version, 20), cliente, 'pendiente', marca, equipo).run();
    } else {
      await db.prepare('INSERT INTO comida_instalaciones_nuevas(equipo, nombre_pc, version, cliente, estado, creado, actualizado) VALUES(?,?,?,?,?,?,?)')
        .bind(equipo, texto(d.nombre_pc, 60), texto(d.version, 20), cliente, 'pendiente', marca, marca).run();
    }
    await anotar(db, 'instalacion_nueva', { equipo, detalle: cliente });
    return json({ estado: 'pendiente' });
  } catch (e) {
    return error(500, e.message || 'No se pudo anotar la instalación');
  }
}
