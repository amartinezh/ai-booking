'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { CalendarHeart, KeyRound, LifeBuoy, ScanSearch, type LucideIcon } from 'lucide-react';
import BrandLogo from '@/app/components/BrandLogo';
// Solo el tipo: el paquete compartido no viaja al navegador (ver lib/menu-activo.ts).
import type { SeccionDelMenu } from '@/lib/menus';
import { opcionActiva } from '@/lib/menu-activo';
import LogoutButton from './LogoutButton';

// ─────────────────────────────────────────────────────────────
// El menú del panel (docs/PLAN_NAVEGACION.md §4): las opciones en grupos con
// su encabezado y la opción en la que está quien navega, resaltada. Es de
// cliente solo para saber la ruta (usePathname); las opciones las decide el
// servidor en el layout (`getMenusForRole` + `seccionesDelMenu`) y llegan ya
// armadas, así que aquí no se importa `@agenia/shared`.
// ─────────────────────────────────────────────────────────────

/** El menú del médico lleva los mismos iconos de sus pantallas; los demás, el dibujo de cada opción. */
const ICONOS_DEL_MEDICO: Record<string, LucideIcon> = {
    '/dashboard': CalendarHeart,
    '/dashboard/rastreo': ScanSearch,
    '/dashboard/soporte': LifeBuoy,
};

const esDelMedico = (secciones: SeccionDelMenu[]) => secciones.every((s) => s.items.every((m) => m.href in ICONOS_DEL_MEDICO));

function ListaDelMenu({
    secciones,
    alElegir,
}: {
    secciones: SeccionDelMenu[];
    /** En el celular, cierra el panel al tocar una opción. */
    alElegir?: () => void;
}) {
    const ruta = usePathname();
    const activa = opcionActiva(
        secciones.flatMap((s) => s.items),
        ruta ?? '',
    );
    const idBase = useId();
    const delMedico = esDelMedico(secciones);

    return (
        <div className="space-y-0.5">
            {secciones.map((seccion, i) => {
                const idTitulo = `${idBase}-grupo-${i}`;
                const tieneLaActiva = seccion.items.some((m) => m.href === activa);
                // Las opciones sueltas del final (Soporte y ayuda) van separadas de los grupos.
                const alPie = !seccion.grupo && i > 0;
                return (
                    <div
                        key={seccion.grupo?.id ?? `suelta-${i}`}
                        role={seccion.grupo ? 'group' : undefined}
                        aria-labelledby={seccion.grupo ? idTitulo : undefined}
                        className={alPie ? 'mt-3 border-t border-zinc-200 pt-3 dark:border-zinc-800' : undefined}
                    >
                        {seccion.grupo && (
                            <p
                                id={idTitulo}
                                className={`px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider ${
                                    tieneLaActiva
                                        ? 'text-blue-600 dark:text-blue-400'
                                        : 'text-zinc-400 dark:text-zinc-500'
                                }`}
                            >
                                {seccion.grupo.titulo}
                            </p>
                        )}
                        <ul className="space-y-0.5">
                            {seccion.items.map((item) => {
                                const esActiva = item.href === activa;
                                const Icono = delMedico ? ICONOS_DEL_MEDICO[item.href] : null;
                                return (
                                    <li key={item.href}>
                                        <Link
                                            href={item.href}
                                            onClick={alElegir}
                                            aria-current={esActiva ? 'page' : undefined}
                                            title={item.label}
                                            className={`flex items-center gap-3 rounded-lg px-3 text-sm transition-all ${Icono ? 'py-2.5' : 'py-1.5'} group-data-[recogida]/barra:justify-center ${
                                                esActiva
                                                    ? 'bg-blue-50 font-semibold text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                                                    : 'font-medium text-zinc-600 hover:bg-blue-50 hover:text-blue-600 dark:text-zinc-400 dark:hover:bg-blue-900/20 dark:hover:text-blue-400'
                                            }`}
                                        >
                                            <span aria-hidden="true" className="flex w-6 shrink-0 justify-center text-lg">
                                                {Icono ? <Icono className="h-5 w-5" /> : item.icon}
                                            </span>
                                            <span className="min-w-0 flex-1 group-data-[recogida]/barra:sr-only">{item.label}</span>
                                            {item.badge ? (
                                                <span
                                                    className="ml-auto rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white"
                                                    aria-label={`${item.badge} pendientes`}
                                                >
                                                    {item.badge}
                                                </span>
                                            ) : null}
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                );
            })}
        </div>
    );
}

/** Con un paciente al frente, la barra se recoge a los iconos: el sitio es para la consulta. */
const CON_PACIENTE = /^\/dashboard\/(atencion|historia)\//;

/** La barra del costado, en pantallas medianas y grandes: la clínica, el menú y la cuenta. */
export function BarraLateral({ secciones, clinica, logo, correo, rol }: { secciones: SeccionDelMenu[]; clinica: string; logo: string | null; correo: string; rol: string }) {
    const recogida = CON_PACIENTE.test(usePathname() ?? '');
    return (
        <aside
            data-recogida={recogida ? '' : undefined}
            className={`group/barra hidden shrink-0 flex-col border-r border-zinc-200 bg-white transition-[width] md:sticky md:top-0 md:flex md:h-screen dark:border-zinc-800 dark:bg-zinc-900 ${recogida ? 'md:w-20' : esDelMedico(secciones) ? 'md:w-60' : 'md:w-72'}`}
        >
            <div className="flex shrink-0 items-center gap-3 border-b border-zinc-200 p-5 dark:border-zinc-800">
                {logo ? (
                    <img src={logo} alt="Logo Organización" className="h-10 w-10 shrink-0 rounded-lg bg-white object-contain shadow-sm ring-1 ring-zinc-200 dark:ring-zinc-800" />
                ) : (
                    <BrandLogo size={40} alt={clinica} />
                )}
                <h2 className="wrap-break-word text-base font-bold leading-snug tracking-tight text-zinc-900 group-data-[recogida]/barra:sr-only dark:text-white" title={clinica}>
                    {clinica}
                </h2>
            </div>

            <MenuLateral secciones={secciones} />

            <div className="shrink-0 space-y-3 border-t border-zinc-200 bg-zinc-50 p-5 group-data-[recogida]/barra:p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
                <div className="text-xs group-data-[recogida]/barra:sr-only">
                    <p className="mb-1 truncate text-sm font-semibold text-zinc-900 dark:text-white">{correo}</p>
                    <span className="inline-flex items-center rounded-md bg-blue-100 px-2 py-1 font-medium text-blue-700 dark:bg-blue-900/40 dark:text-blue-400">{rol}</span>
                </div>
                <Link
                    href="/dashboard/cuenta"
                    title="Cambiar mi clave"
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                >
                    <KeyRound aria-hidden className="h-4 w-4 shrink-0" /> <span className="group-data-[recogida]/barra:sr-only">Cambiar mi clave</span>
                </Link>
                <LogoutButton variant="sidebar" />
            </div>
        </aside>
    );
}

/** El menú del costado, en pantallas medianas y grandes. */
export default function MenuLateral({ secciones }: { secciones: SeccionDelMenu[] }) {
    return (
        <nav aria-label="Menú principal" className="flex-1 min-h-0 overflow-y-auto p-3">
            <ListaDelMenu secciones={secciones} />
        </nav>
    );
}

/**
 * En el celular: un botón «☰ Menú» que abre el mismo menú en un panel. Antes,
 * todas las opciones salían como botones encima del contenido de cada página.
 */
export function MenuMovil({
    secciones,
    correo,
    rol,
}: {
    secciones: SeccionDelMenu[];
    correo: string;
    rol: string;
}) {
    const ruta = usePathname() ?? '';
    // La ruta en la que se abrió: al cambiar de página (también con atrás o
    // adelante), el panel queda cerrado solo.
    const [abiertoEn, setAbiertoEn] = useState<string | null>(null);
    const abierto = abiertoEn === ruta;
    const setAbierto = (si: boolean) => setAbiertoEn(si ? ruta : null);
    const idPanel = useId();
    const pendientes = secciones
        .flatMap((s) => s.items)
        .reduce((n, m) => n + (m.badge ?? 0), 0);

    useEffect(() => {
        if (!abierto) return;
        const alTeclear = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setAbiertoEn(null);
        };
        const antes = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', alTeclear);
        return () => {
            document.body.style.overflow = antes;
            window.removeEventListener('keydown', alTeclear);
        };
    }, [abierto]);

    return (
        <>
            <button
                type="button"
                onClick={() => setAbierto(true)}
                aria-expanded={abierto}
                aria-controls={idPanel}
                className="relative flex shrink-0 items-center gap-1.5 rounded-lg bg-zinc-100 px-3 py-2 text-sm font-semibold text-zinc-700 transition-colors hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
                <span aria-hidden="true">☰</span> Menú
                {pendientes > 0 && (
                    <span
                        className="absolute -right-1.5 -top-1.5 rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white"
                        aria-label={`${pendientes} pendientes`}
                    >
                        {pendientes}
                    </span>
                )}
            </button>

            {abierto && (
                <div className="fixed inset-0 z-50 md:hidden">
                    <button
                        type="button"
                        aria-label="Cerrar el menú"
                        onClick={() => setAbierto(false)}
                        className="absolute inset-0 h-full w-full cursor-default bg-zinc-900/40"
                    />
                    <div
                        id={idPanel}
                        role="dialog"
                        aria-modal="true"
                        aria-label="Menú principal"
                        className="absolute inset-y-0 left-0 flex w-80 max-w-[85vw] flex-col bg-white shadow-xl dark:bg-zinc-900"
                    >
                        <div className="flex items-start justify-between gap-3 border-b border-zinc-200 p-4 dark:border-zinc-800">
                            <div className="min-w-0 text-xs">
                                <p className="mb-1 truncate text-sm font-semibold text-zinc-900 dark:text-white">{correo}</p>
                                <span className="inline-flex items-center rounded-md bg-blue-100 px-2 py-1 font-medium text-blue-700 dark:bg-blue-900/40 dark:text-blue-400">
                                    {rol}
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setAbierto(false)}
                                aria-label="Cerrar el menú"
                                className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                            >
                                ✕
                            </button>
                        </div>
                        <nav aria-label="Menú principal" className="min-h-0 flex-1 overflow-y-auto p-3">
                            <ListaDelMenu secciones={secciones} alElegir={() => setAbierto(false)} />
                        </nav>
                    </div>
                </div>
            )}
        </>
    );
}
