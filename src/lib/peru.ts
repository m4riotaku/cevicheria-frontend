/** Reglas peruanas compartidas por cobro, plataforma y formularios. */

/** RUC: 11 dígitos, prefijo válido (10, 15, 16, 17, 20) y dígito verificador de SUNAT (módulo 11). */
export function isValidRuc(value: string) {
  const ruc = value.trim()
  if (!/^(10|15|16|17|20)\d{9}$/.test(ruc)) return false
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
  const sum = weights.reduce((t, w, i) => t + w * Number(ruc[i]), 0)
  const rest = 11 - (sum % 11)
  const check = rest === 10 ? 0 : rest === 11 ? 1 : rest
  return check === Number(ruc[10])
}

export function isValidDni(value: string) {
  return /^\d{8}$/.test(value.trim())
}

/** Teléfono opcional: solo números, con espacios, guiones o +51; de 6 a 15 dígitos. */
export function isValidPhone(value: string) {
  const digits = value.replace(/\D/g, '').length
  return !value.trim() || (/^[0-9+() .-]+$/.test(value.trim()) && digits >= 6 && digits <= 15)
}
export const PHONE_ERROR = 'Escribe solo números, entre 6 y 15 dígitos.'

/** Carné de extranjería o pasaporte: 6 a 12 caracteres alfanuméricos. */
export function isValidForeignId(value: string) {
  return /^[A-Za-z0-9]{6,12}$/.test(value.trim())
}

/** SUNAT: una boleta que supera S/ 700 debe identificar al adquirente (nombre y documento). */
export const BOLETA_ID_THRESHOLD = 700

export const DEPARTMENTS = ['Amazonas', 'Áncash', 'Apurímac', 'Arequipa', 'Ayacucho', 'Cajamarca', 'Callao', 'Cusco', 'Huancavelica', 'Huánuco', 'Ica', 'Junín', 'La Libertad', 'Lambayeque', 'Lima', 'Loreto', 'Madre de Dios', 'Moquegua', 'Pasco', 'Piura', 'Puno', 'San Martín', 'Tacna', 'Tumbes', 'Ucayali']

const plain = (x: string) => x.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase()
export const findDepartment = (x?: string | null) => DEPARTMENTS.find((d) => plain(d) === plain(x ?? '')) ?? (/callao/i.test(x ?? '') ? 'Callao' : '')

/** SUNAT responde en mayúsculas: «LA CONVENCION» → «La Convencion». */
export const placeName = (x: string) => x.toLowerCase().replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase()).replace(/ (De|Del|La|Las|Los|El|Y) /g, (c) => c.toLowerCase())
