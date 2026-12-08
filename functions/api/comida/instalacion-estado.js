// POST /api/comida/instalacion-estado  {equipo}
// Si habilitaste ese cliente nuevo, devuelve la licencia firmada. No toca otras licencias.
import { armarLicencia, asegurarTablas, base, error, firmarLicencia, json, leerCuerpo, normalizarEquipo } from '../../../comida-lib/licencias.js';

export async function onRequestPost({ request, env }) {
  try {
    const db = base(env);
    await asegurarTablas(db);
    const d = await leerCuerpo(request);
    const equipo = normalizarEquipo(d.equipo);
    if (!equipo) return error(400, 'Código de equipo inválido');
    const aviso = await db.prepare('SELECT estado FROM comida_instalaciones_nuevas WHERE equipo=?').bind(equipo).first();
    const act = await db.prepare(`SELECT c.id AS cid, c.cliente AS cliente, c.vence AS vence, c.estado AS clave_estado
      FROM comida_activaciones a JOIN comida_claves c ON c.id=a.clave_id
      WHERE a.equipo=? AND (a.estado='activa' OR a.estado IS NULL OR a.estado='')
      ORDER BY a.id DESC LIMIT 1`).bind(equipo).first();
    if (aviso?.estado === 'habilitada' && act && act.clave_estado === 'activa') {
      const clave = { id: act.cid, cliente: act.cliente, vence: act.vence };
      return json({ estado: 'lista', cliente: act.cliente, licencia: await firmarLicencia(env, armarLicencia(clave, equipo)) });
    }
    if (act) return json({ estado: 'ya_activa' });
    if (aviso?.estado === 'pendiente') return json({ estado: 'pendiente' });
    return json({ estado: 'ninguna' });
  } catch (e) {
    return error(500, e.message || 'No se pudo consultar la instalación');
  }
}
