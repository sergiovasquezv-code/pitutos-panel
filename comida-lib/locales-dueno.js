// Lista para el dueño del panel: locales de MiPosFood que ya guardaron correo.
// No incluye la clave de producto ni el hash de la contraseña.
export const SQL_LOCALES = `SELECT c.id, c.cliente, a.correo, r.recibido, r.negocio, r.dia, r.total
FROM comida_claves c
LEFT JOIN comida_acceso a ON a.clave_id = c.id
LEFT JOIN comida_resumen r ON r.clave_id = c.id
WHERE c.estado = 'activa' AND (a.correo IS NOT NULL OR r.clave_id IS NOT NULL)
ORDER BY CASE WHEN a.correo IS NULL OR a.correo = '' THEN 1 ELSE 0 END, c.cliente COLLATE NOCASE`;

export function filaLocal(fila) {
  return {
    id: Number(fila.id),
    cliente: String(fila.cliente || ''),
    negocio: String(fila.negocio || ''),
    correo: String(fila.correo || ''),
    recibido: String(fila.recibido || ''),
    dia: String(fila.dia || ''),
    total: fila.total == null || fila.total === '' ? null : Number(fila.total),
  };
}

export async function listarLocales(db) {
  const filas = (await db.prepare(SQL_LOCALES).all()).results || [];
  return filas.map(filaLocal);
}
