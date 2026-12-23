import { redirect } from 'next/navigation';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { getSession } from '@/lib/session';
import { Encabezado } from '../components/medico/piezas';
import CambiarClaveForm from './CambiarClaveForm';

// ─────────────────────────────────────────────────────────────
// 🔑 MI CUENTA — cambiar la clave propia (2026-10-22). Para cualquier usuario del
// panel: se llega desde «Cambiar mi clave», al pie del menú. No es una opción del
// menú; la acción (`cambiarMiClave`) solo cambia la clave de quien tiene la sesión.
// ─────────────────────────────────────────────────────────────
export default async function CuentaPage() {
    const session = await getSession();
    if (!session) redirect('/login');

    return (
        <div className="max-w-xl mx-auto animate-fade-in space-y-6">
            <Encabezado icono={KeyRound} titulo="Cambiar mi clave">
                Usted ingresa como <strong className="break-all">{session.email}</strong>.
            </Encabezado>
            <CambiarClaveForm />
            <p className="flex items-start gap-2 px-1 text-sm text-zinc-600 dark:text-zinc-400">
                <ShieldCheck aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                Su clave es personal: no la comparta. Si se la mandaron por correo, cámbiela ahora.
            </p>
        </div>
    );
}
