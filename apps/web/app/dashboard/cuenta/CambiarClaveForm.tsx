'use client';

import { useState, useTransition } from 'react';
import { Check, LockKeyhole } from 'lucide-react';
import { cambiarMiClave } from '@/app/actions/cuenta';
import { CLAVE } from '@/lib/cuenta/clave';
import { BOTON_LLENO } from '../components/medico/piezas';

function CampoClave({
    id,
    etiqueta,
    llenar,
    ver,
    valor,
    onValor,
    ayuda,
}: {
    id: string;
    etiqueta: string;
    llenar: 'current-password' | 'new-password';
    ver: boolean;
    valor: string;
    onValor: (v: string) => void;
    ayuda?: string;
}) {
    return (
        <div>
            <label htmlFor={id} className="mb-1 block text-sm font-semibold text-zinc-900 dark:text-white">
                {etiqueta}
            </label>
            <div className="relative">
                <LockKeyhole aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                    id={id}
                    type={ver ? 'text' : 'password'}
                    autoComplete={llenar}
                    value={valor}
                    onChange={(e) => onValor(e.target.value)}
                    className="h-11 w-full rounded-xl border border-zinc-300 bg-white pl-10 pr-4 text-sm outline-none transition-shadow focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
                    required
                />
            </div>
            {ayuda && <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">{ayuda}</p>}
        </div>
    );
}

/**
 * 🔑 Cambiar mi clave: la actual, la nueva y su confirmación. La regla la aplica el
 * servidor (`cambiarMiClave`); aquí solo se muestra y se limpian los campos al
 * terminar, para que la clave no quede escrita en pantalla.
 */
export default function CambiarClaveForm() {
    const [actual, setActual] = useState('');
    const [nueva, setNueva] = useState('');
    const [confirmacion, setConfirmacion] = useState('');
    const [ver, setVer] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [listo, setListo] = useState(false);
    const [isPending, startTransition] = useTransition();

    const enviar = (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setListo(false);
        startTransition(async () => {
            const res = await cambiarMiClave({ actual, nueva, confirmacion });
            if (res.success) {
                setActual('');
                setNueva('');
                setConfirmacion('');
                setListo(true);
            } else {
                setError(res.error);
            }
        });
    };

    return (
        <form
            onSubmit={enviar}
            className="space-y-5 rounded-2xl bg-white p-6 ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800"
        >
            <CampoClave id="clave-actual" etiqueta="Clave actual" llenar="current-password" ver={ver} valor={actual} onValor={setActual} />
            <CampoClave
                id="clave-nueva"
                etiqueta="Clave nueva"
                llenar="new-password"
                ver={ver}
                valor={nueva}
                onValor={setNueva}
                ayuda={`Al menos ${CLAVE.MIN} caracteres, con letras y números, distinta de la actual y sin su usuario.`}
            />
            <CampoClave id="clave-confirmacion" etiqueta="Confirme la clave nueva" llenar="new-password" ver={ver} valor={confirmacion} onValor={setConfirmacion} />

            <label className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
                <input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} />
                Mostrar las claves
            </label>

            {error && (
                <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800 dark:bg-red-950/40 dark:text-red-200">
                    {error}
                </p>
            )}
            {listo && (
                <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                    Su clave quedó cambiada. La próxima vez ingrese con la nueva.
                </p>
            )}

            <button
                type="submit"
                disabled={isPending}
                className={`${BOTON_LLENO} h-11 w-full`}
            >
                <Check aria-hidden className="h-4 w-4" />
                {isPending ? 'Guardando…' : 'Cambiar mi clave'}
            </button>
        </form>
    );
}
