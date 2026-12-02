import { useState, type FormEvent } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Eye, EyeOff, LogIn } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useSession } from '../lib/session'
import { ApiError, errorMessage } from '../lib/api'
import { Button, ErrorNote, Field, Input, OrderTag } from '../components/ui'
import Logo from '../components/Logo'
import { FishShape, SeaBand } from '../components/Sea'

const TICKETS = [
  { n: '0147', where: 'Mesa 4', tone: 'limon' as const, state: 'Listo', lines: ['2 × Ceviche clásico', '1 × Leche de tigre', '1 × Chicha morada 1 L'] },
  { n: '0148', where: 'Para llevar', tone: 'cian' as const, state: 'Preparando', lines: ['1 × Trío marino', '2 × Arroz con mariscos'] },
  { n: '0149', where: 'Delivery', tone: 'aji' as const, state: 'En cola', lines: ['1 × Jalea mixta', '1 × Causa acevichada'] },
]

export default function Login() {
  const { login } = useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const reduce = useReducedMotion()

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await login(email.trim(), password)
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401 ? 'Correo o contraseña incorrectos.' : errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col lg:grid lg:grid-cols-[1.1fr_1fr]">
      {/* Marca en celular y tablet: cabecera con mar */}
      <section className="relative overflow-hidden bg-abyss px-5 pt-7 pb-20 text-white sm:px-10 lg:hidden">
        <Logo light width={190} />
        <h1 className="mt-7 font-display text-[clamp(44px,13vw,72px)] leading-[0.88] font-black uppercase">
          De la mesa
          <br />a la <span className="text-celeste">boleta</span>
        </h1>
        <p className="mt-3 max-w-[40ch] text-white/75">Pedidos, cocina, caja y reportes de tu cevichería en un solo lugar.</p>
        <div className="mt-5 flex flex-wrap gap-2" aria-hidden>
          {TICKETS.map((t) => (
            <span key={t.n} className="flex items-center gap-2 rounded-md bg-white/10 py-1 pr-2.5 pl-1 text-xs font-semibold text-white/85">
              <OrderTag number={t.n} tone={t.tone} size="sm" />
              {t.where}
            </span>
          ))}
        </div>
        <SeaBand className="absolute inset-x-0 bottom-0 h-16" />
        <FishShape className="fish-swim pointer-events-none absolute bottom-9 left-0 w-7 text-celeste/50 [--swim:200px]" />
        <FishShape className="fish-swim pointer-events-none absolute bottom-4 left-0 w-5 text-celeste/35 [--swim:220px] [animation-delay:-13s] [animation-duration:30s]" />
      </section>

      {/* Lado marca (escritorio) */}
      <section className="relative hidden overflow-hidden bg-abyss px-12 py-10 text-white lg:flex lg:flex-col">
        <Logo light width={280} />
        <div className="mt-auto mb-auto max-w-[560px] pt-10">
          <h1 className="font-display text-[clamp(56px,6vw,92px)] leading-[0.88] font-black uppercase">
            De la mesa
            <br />a la <span className="text-celeste">boleta</span>
          </h1>
          <p className="mt-5 max-w-[44ch] text-lg text-white/75">
            Pedidos, barra fría, caja y reportes de tu cevichería en un solo lugar. Cada rol ve solo lo que le toca.
          </p>
        </div>

        {/* Comandas ilustrativas: la firma del sistema */}
        <div className="relative z-10 h-[240px]" aria-hidden>
          {TICKETS.map((t, i) => (
            <motion.div
              key={t.n}
              className="absolute bottom-0 w-[214px] rounded-md bg-white text-ink shadow-pop"
              style={{ left: i * 226, rotate: (i - 1) * 2.5 }}
              initial={reduce ? false : { y: 60, opacity: 0 }}
              animate={{ y: i === 0 ? -24 : i === 1 ? 0 : -10, opacity: 1 }}
              transition={{ delay: 0.15 + i * 0.09, duration: 0.6, ease: [0.23, 1, 0.32, 1] }}
            >
              <div className="flex items-center justify-between gap-2 border-b border-dashed border-line p-3">
                <OrderTag number={t.n} tone={t.tone} />
                <span className="text-right text-xs leading-tight">
                  <span className="block font-bold">{t.where}</span>
                  <span className="text-ink-3">{t.state}</span>
                </span>
              </div>
              <ul className="space-y-1 p-3 text-sm">
                {t.lines.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </motion.div>
          ))}
        </div>
        {/* Mar al fondo: olas en capas y peces que cruzan */}
        <SeaBand className="absolute inset-x-0 bottom-0 h-36" />
        <FishShape className="fish-swim pointer-events-none absolute bottom-24 left-0 w-9 text-celeste/45" />
        <FishShape className="fish-swim pointer-events-none absolute bottom-14 left-0 w-6 text-celeste/30 [animation-delay:-11s] [animation-duration:34s]" />
      </section>

      {/* Formulario */}
      <section className="relative -mt-6 flex flex-1 justify-center rounded-t-[22px] bg-ground px-5 pt-8 pb-12 sm:px-10 lg:mt-0 lg:items-center lg:rounded-none lg:py-12">
        <div className="w-full max-w-[400px]">
          <h2 className="font-display text-4xl font-extrabold uppercase">Inicia sesión</h2>
          <p className="mt-2 text-ink-2">Usa la cuenta que te asignó el administrador de tu cevichería.</p>

          <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
            <Field label="Correo">
              {(id) => (
                <Input id={id} type="email" autoComplete="username" required placeholder="tu@correo.com" value={email} onChange={(e) => setEmail(e.target.value)} />
              )}
            </Field>
            <Field label="Contraseña">
              {(id) => (
                <div className="relative">
                  <Input id={id} type={show ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="pr-12" />
                  <button
                    type="button"
                    onClick={() => setShow((v) => !v)}
                    className="absolute inset-y-0 right-0 grid w-11 place-items-center text-ink-3 hover:text-ink"
                    aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    {show ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
                  </button>
                </div>
              )}
            </Field>
            {error && <ErrorNote>{error}</ErrorNote>}
            <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!email || !password} icon={<LogIn className="size-4.5" />}>
              Entrar
            </Button>
          </form>
          <p className="mt-8 text-sm text-ink-3">¿Olvidaste tu contraseña? Pídele al administrador del negocio que la restablezca.</p>
          <p className="mt-4 text-xs text-ink-3">
            Al ingresar aceptas los{' '}
            <Link to="/terminos" className="font-semibold text-cobalt hover:underline">Términos de uso</Link> y la{' '}
            <Link to="/privacidad" className="font-semibold text-cobalt hover:underline">Política de privacidad</Link> (Ley N.° 29733).
          </p>
        </div>
      </section>
    </div>
  )
}
