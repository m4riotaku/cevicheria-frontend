import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import Logo from '../components/Logo'
import { WaveRule } from '../components/Sea'
import type { ReactNode } from 'react'

export const LEGAL_VERSION = '2026-12-02'

function Shell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-ground">
      <header className="flex h-16 items-center justify-between border-b border-line bg-surface px-5 sm:px-8">
        <Logo width={132} />
        <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-cobalt hover:underline">
          <ArrowLeft className="size-4" /> Volver
        </Link>
      </header>
      <main className="mx-auto max-w-[760px] px-5 py-10 sm:px-8">
        <h1 className="font-display text-5xl leading-none font-black uppercase">{title}</h1>
        <WaveRule className="mt-2" />
        <p className="mt-3 text-sm text-ink-3">Versión {LEGAL_VERSION}. Documento base del proyecto académico Cevichavo (UNSM); cada cevichería debe revisarlo con asesoría legal antes de usarlo comercialmente.</p>
        <article className="legal mt-8 space-y-6 text-[15px] leading-relaxed text-ink-2 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">
          {children}
        </article>
        <nav className="mt-12 flex flex-wrap gap-4 border-t border-line pt-6 text-sm font-semibold text-cobalt">
          <Link to="/terminos" className="hover:underline">Términos de uso</Link>
          <Link to="/privacidad" className="hover:underline">Política de privacidad</Link>
        </nav>
      </main>
    </div>
  )
}

export function Terminos() {
  return (
    <Shell title="Términos de uso">
      <section>
        <h2>1. Qué es Cevichavo</h2>
        <p>Cevichavo es un sistema para gestionar la operación de cevicherías: pedidos, cocina, caja, comprobantes, inventario y reportes. Cada cevichería (el «negocio») administra sus propios datos y decide quién de su personal accede y con qué rol.</p>
      </section>
      <section>
        <h2>2. Cuentas y roles</h2>
        <ul>
          <li>Las cuentas son personales e intransferibles. No compartas tu contraseña; eres responsable de lo que se haga con tu cuenta.</li>
          <li>El dueño o administrador del negocio asigna los roles (mozo, cajero, cocina, administrador). Cada rol solo ve y opera lo que le corresponde.</li>
          <li>El superadministrador de la plataforma solo registra negocios y sus dueños. No toma pedidos, no cobra, no modifica precios ni montos y no consulta ventas ni datos de clientes de los negocios.</li>
          <li>El sistema registra quién realiza cada operación (pedidos, cobros, comprobantes, anulaciones) para fines de control interno.</li>
        </ul>
      </section>
      <section>
        <h2>3. Uso permitido</h2>
        <ul>
          <li>Usa el sistema solo para la operación legítima del negocio al que perteneces.</li>
          <li>Está prohibido acceder sin autorización a datos de otros negocios, alterar registros, suplantar a otro usuario o intentar vulnerar la seguridad del sistema. Estas conductas pueden constituir delitos informáticos según la Ley N.° 30096.</li>
          <li>Las ventas confirmadas, cobros y comprobantes emitidos no se borran: se corrigen mediante anulaciones o notas, para conservar la trazabilidad.</li>
        </ul>
      </section>
      <section>
        <h2>4. Comprobantes y obligaciones del negocio</h2>
        <ul>
          <li>Cevichavo emite comprobantes locales. Su validez tributaria depende de que el negocio configure un proveedor de facturación electrónica autorizado ante SUNAT; mientras tanto, son representaciones internas.</li>
          <li>Cada negocio es responsable de sus obligaciones tributarias, de consumo (incluido contar con su Libro de Reclamaciones, físico o virtual) y de protección de datos frente a sus clientes y personal.</li>
          <li>Según el Reglamento del Libro de Reclamaciones (D.S. N.° 011-2011-PCM, modificado por D.S. N.° 101-2022-PCM), cada local debe exhibir el aviso del libro en un lugar visible. Indecopi ofrece gratis la herramienta «Tu Libro de Reclamaciones» para generar la hoja y el aviso. Las boletas de Cevichavo recuerdan al cliente que puede pedirlo en caja.</li>
        </ul>
      </section>
      <section>
        <h2>5. Disponibilidad</h2>
        <p>El sistema se ofrece como proyecto académico, sin garantía de disponibilidad continua. Recomendamos exportar los reportes periódicamente.</p>
      </section>
    </Shell>
  )
}

export function Privacidad() {
  return (
    <Shell title="Política de privacidad">
      <section>
        <h2>1. Marco legal</h2>
        <p>Tratamos datos personales conforme a la Ley N.° 29733, Ley de Protección de Datos Personales, y su Reglamento aprobado por el Decreto Supremo N.° 016-2024-JUS.</p>
      </section>
      <section>
        <h2>2. Quién es responsable</h2>
        <p>Cada cevichería es la titular y responsable de los datos de su personal y de sus clientes. Cevichavo actúa como encargado del tratamiento: guarda y procesa esos datos solo para prestar el servicio al negocio.</p>
      </section>
      <section>
        <h2>3. Qué datos tratamos y para qué</h2>
        <ul>
          <li><b>Personal y usuarios:</b> nombres, documento de identidad, teléfono, correo, rol y registro de operaciones. Finalidad: dar acceso al sistema y control interno.</li>
          <li><b>Clientes:</b> nombre y DNI o RUC solo cuando el cliente pide un comprobante a su nombre; teléfono y dirección solo para pedidos para llevar o delivery. Finalidad: atender el pedido y emitir el comprobante.</li>
          <li><b>Pagos:</b> medio de pago, importe y número de operación. No guardamos números de tarjeta.</li>
        </ul>
        <p>Aplicamos el principio de proporcionalidad: los comprobantes de boleta pueden emitirse como «CLIENTE VARIOS» sin pedir datos personales.</p>
      </section>
      <section>
        <h2>4. Con quién se comparten</h2>
        <p>No vendemos ni cedemos datos personales. Solo se comunican cuando la ley lo exige (por ejemplo, a SUNAT a través del proveedor de facturación electrónica del negocio) o por mandato de autoridad competente.</p>
      </section>
      <section>
        <h2>5. Cuánto tiempo se conservan</h2>
        <p>Los datos de comprobantes y operaciones se conservan durante el plazo que exigen las normas tributarias. Los datos de contacto de pedidos se conservan mientras sean necesarios para la atención y el control del negocio.</p>
      </section>
      <section>
        <h2>6. Seguridad</h2>
        <ul>
          <li>Contraseñas almacenadas con cifrado irreversible (bcrypt) y sesiones con token que expira.</li>
          <li>Acceso por roles y por local: cada usuario ve solo los datos que su función necesita.</li>
          <li>Comunicación cifrada (HTTPS) en el servidor de producción.</li>
        </ul>
      </section>
      <section>
        <h2>7. Tus derechos</h2>
        <p>Puedes ejercer tus derechos de acceso, rectificación, cancelación y oposición (ARCO) ante la cevichería que registró tus datos o escribiendo al responsable del sistema. Si no eres atendido, puedes acudir a la Autoridad Nacional de Protección de Datos Personales del Ministerio de Justicia y Derechos Humanos.</p>
      </section>
    </Shell>
  )
}
