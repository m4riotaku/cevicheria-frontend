// Fecha y hora locales (Perú). No usar toISOString(): devuelve UTC y, desde las 7 p. m.,
// registra el día siguiente y la hora con 5 horas de adelanto.
const pad = (n: number) => String(n).padStart(2, '0')

/** AAAA-MM-DD en la hora del equipo. */
export function localDate(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** AAAA-MM-DDTHH:mm:ss en la hora del equipo (LocalDateTime del backend). */
export function localDateTime(d = new Date()) {
  return `${localDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}
