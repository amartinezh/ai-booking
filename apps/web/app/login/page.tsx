'use client'

import { use, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CircleAlert, Eye, EyeOff, LoaderCircle, LockKeyhole, LogIn, Mail, TriangleAlert } from 'lucide-react';
import { loginUser } from '../actions/auth';
import BrandLogo from '@/app/components/BrandLogo';

const CAMPO =
    'h-12 w-full rounded-xl border border-zinc-300 bg-white pl-11 pr-4 text-zinc-900 outline-none transition-shadow placeholder:text-zinc-500 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white';
const ICONO = 'pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500';
const ETIQUETA = 'mb-1.5 block text-sm font-semibold text-zinc-900 dark:text-white';
const AVISO = 'flex items-center gap-2.5 rounded-xl p-3.5 text-sm font-medium';

export default function LoginPage({ searchParams }: { searchParams: Promise<{ sesion?: string }> }) {
    const router = useRouter();
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [ver, setVer] = useState(false);
    // Llega aquí desde /sesion-cerrada cuando su sesión dejó de valer.
    const aviso = use(searchParams)?.sesion === 'cerrada' ? 'Su sesión se cerró. Vuelva a ingresar.' : null;

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setLoading(true);
        setError(null);

        const formData = new FormData(event.currentTarget);
        const result = await loginUser(formData);

        if (result?.error) {
            setError(result.error);
            setLoading(false);
        } else if (result?.success) {
            router.push(result.role === 'BOOKING_AGENT' ? '/dashboard/agendamiento' : '/dashboard');
        }
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-linear-to-br from-sky-100 via-zinc-50 to-blue-100 p-4 font-sans dark:from-zinc-950 dark:via-zinc-950 dark:to-blue-950">
            <main className="w-full max-w-md rounded-3xl bg-white p-8 shadow-xl shadow-blue-900/10 ring-1 ring-zinc-200 dark:bg-zinc-900 dark:ring-zinc-800">
                <div className="mb-8 text-center">
                    <BrandLogo size={72} className="mx-auto mb-4" alt="" />
                    <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">AgenIA</h1>
                    <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">Entre con su correo y su clave</p>
                </div>

                {aviso && !error && (
                    <p role="status" className={`${AVISO} mb-6 bg-amber-100 text-amber-950 dark:bg-amber-950/50 dark:text-amber-100`}>
                        <TriangleAlert aria-hidden className="h-4 w-4 shrink-0" /> {aviso}
                    </p>
                )}

                {error && (
                    <p role="alert" className={`${AVISO} mb-6 bg-red-50 text-red-800 dark:bg-red-950/50 dark:text-red-200`}>
                        <CircleAlert aria-hidden className="h-4 w-4 shrink-0" /> {error}
                    </p>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                        <label htmlFor="correo" className={ETIQUETA}>
                            Correo
                        </label>
                        <div className="relative">
                            <Mail aria-hidden className={ICONO} />
                            <input id="correo" type="email" name="email" autoComplete="username" required className={CAMPO} placeholder="nombre@hospital.com" />
                        </div>
                    </div>
                    <div>
                        <label htmlFor="clave" className={ETIQUETA}>
                            Clave
                        </label>
                        <div className="relative">
                            <LockKeyhole aria-hidden className={ICONO} />
                            <input id="clave" type={ver ? 'text' : 'password'} name="password" autoComplete="current-password" required className={`${CAMPO} pr-12`} />
                            <button
                                type="button"
                                onClick={() => setVer(!ver)}
                                aria-label={ver ? 'Ocultar la clave' : 'Mostrar la clave'}
                                className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-white"
                            >
                                {ver ? <EyeOff aria-hidden className="h-4 w-4" /> : <Eye aria-hidden className="h-4 w-4" />}
                            </button>
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-700 font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-70"
                    >
                        {loading ? <LoaderCircle aria-hidden className="h-5 w-5 animate-spin" /> : <LogIn aria-hidden className="h-5 w-5" />}
                        {loading ? 'Verificando…' : 'Iniciar sesión'}
                    </button>
                </form>
            </main>
        </div>
    );
}
