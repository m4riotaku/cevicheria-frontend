// Fecha y hora operativas en hora de Perú (America/Lima), sin depender de la zona del equipo.
// No usar toISOString(): devuelve UTC y, desde las 7 p. m., registra el día siguiente.
const ZONE = 'America/Lima'

const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

function parts(d: Date) {
  const out: Record<string, string> = {}
  for (const p of formatter.formatToParts(d)) out[p.type] = p.value
  return out
}

/** AAAA-MM-DD en hora de Perú. */
export function localDate(d = new Date()) {
  const p = parts(d)
  return `${p.year}-${p.month}-${p.day}`
}

/** AAAA-MM-DDTHH:mm:ss en hora de Perú (LocalDateTime del backend). */
export function localDateTime(d = new Date()) {
  const p = parts(d)
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`
}
