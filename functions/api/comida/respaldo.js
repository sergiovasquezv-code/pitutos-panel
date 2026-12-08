// POST /api/comida/respaldo — lo llama el PC activado cuando el panel pide un respaldo.
import { asegurarTablas, base, error, json, leerCuerpo, normalizarEquipo } from '../../../comida-lib/licencias.js';
import { confirmar, consultar, dia, fallar } from '../../_lib/respaldos.js';

export async function onRequestPost({ request, env }) {
  try {
    const db = base(env);
    await asegurarTablas(db);
    const d = await leerCuerpo(request);
    const equipo = normalizarEquipo(d.equipo);
    const claveId = parseInt(d.k, 10);
    if (!equipo || !Number.isInteger(claveId) || claveId < 1) return error(400, 'Pedido de respaldo inválido');
    const clave = await db.prepare('SELECT * FROM comida_claves WHERE id=?').bind(claveId).first();
    const activacion = clave && await db.prepare("SELECT id FROM comida_activaciones WHERE clave_id=? AND equipo=? AND (estado='activa' OR estado IS NULL OR estado='')")
      .bind(claveId, equipo).first();
    if (!clave || clave.estado !== 'activa') return error(403, 'La licencia no está activa');
    if (!activacion) return error(403, 'Este computador no está activado con esta licencia.');
    const accion = d.accion || 'consultar';
    if (accion === 'dia') return json(await dia(db, env, 'comida', claveId, equipo));
    if (accion === 'consultar') return json(await consultar(db, env, 'comida', claveId, equipo));
    if (accion === 'confirmar') return json(await confirmar(db, env, 'comida', claveId, equipo, d));
    if (accion === 'error') return json(await fallar(db, env, 'comida', claveId, equipo, d));
    return error(400, 'Acción de respaldo desconocida');
  } catch (e) {
    return error(e.status || 500, e.message);
  }
}
