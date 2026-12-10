import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reprogramarInstanciaYPropagar } from './reprogramar-instancia.js'

// gcal falso: instancias en memoria por fecha, de una sola asignacion.
function gcalFalso(porFecha) {
  const movidas = []
  return {
    movidas,
    async leerInstancia({ instanceId }) {
      return Object.values(porFecha).find((e) => e.id === instanceId) || null
    },
    async buscarInstanciaPorFecha({ idAsignacion, fechaISO }) {
      const e = porFecha[fechaISO]
      return e && e.extendedProperties.private.id_asignacion === idAsignacion ? e : null
    },
    async moverInstancia({ instanceId, nuevaFecha }) {
      movidas.push([instanceId, nuevaFecha])
      return { id: instanceId, start: { date: nuevaFecha } }
    }
  }
}
const instancia = (id, fecha, estado = 'PENDIENTE', idAsignacion = 'a1') => ({
  id,
  start: { date: fecha },
  extendedProperties: { private: { id_asignacion: idAsignacion, estado } }
})
const db = { tareaAsignacion: { findUnique: async () => null } }

test('no mueve a un dia que ya tiene la misma tarea', async () => {
  const gcal = gcalFalso({ '2026-12-01': instancia('i1', '2026-12-01'), '2026-12-02': instancia('i2', '2026-12-02') })
  const r = await reprogramarInstanciaYPropagar({ gcal, db, log: {} }, { calendarId: 'c', instanceId: 'i1', emailUsuario: 'x@y', nuevaFecha: '2026-12-02' })
  assert.equal(r.ocupada, true)
  assert.deepEqual(gcal.movidas, [])
})

test('tampoco si la de ese dia ya esta hecha', async () => {
  const gcal = gcalFalso({ '2026-12-01': instancia('i1', '2026-12-01'), '2026-12-02': instancia('i2', '2026-12-02', 'REALIZADA') })
  const r = await reprogramarInstanciaYPropagar({ gcal, db, log: {} }, { calendarId: 'c', instanceId: 'i1', emailUsuario: 'x@y', nuevaFecha: '2026-12-02' })
  assert.equal(r.ocupada, true)
  assert.deepEqual(gcal.movidas, [])
})

test('mueve a un dia libre, aunque ese dia haya otra tarea', async () => {
  const gcal = gcalFalso({ '2026-12-01': instancia('i1', '2026-12-01'), '2026-12-03': instancia('otra', '2026-12-03', 'PENDIENTE', 'a2') })
  const r = await reprogramarInstanciaYPropagar({ gcal, db, log: {} }, { calendarId: 'c', instanceId: 'i1', emailUsuario: 'x@y', nuevaFecha: '2026-12-03' })
  assert.equal(r.ocupada, undefined)
  assert.deepEqual(gcal.movidas, [['i1', '2026-12-03']])
})
