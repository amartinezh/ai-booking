'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { BookOpen, CircleCheck, Inbox, LifeBuoy, Plus, Wrench } from 'lucide-react';
import type { EstadoAsistente } from '@/app/actions/support-bot.types';
import { BOTON_LLENO, BOTON_SUAVE, Cuadro, Encabezado, TARJETA, TONOS } from '../../components/medico/piezas';
import NewTicketModal from './NewTicketModal';
import TicketCard, { type CasoConNotas } from './TicketCard';
import AsistenteTelegramCard from './AsistenteTelegramCard';

const CUENTAS = [
    { estado: 'OPEN', texto: 'Abiertas', icono: Inbox, tono: 'azul' },
    { estado: 'IN_PROGRESS', texto: 'En atención', icono: Wrench, tono: 'ojo' },
    { estado: 'RESOLVED', texto: 'Solucionadas', icono: CircleCheck, tono: 'bien' },
] as const;

export default function SupportClient({
    tickets,
    mostrarAyuda = false,
    asistente = null,
}: {
    tickets: CasoConNotas[];
    /** Botón al centro de ayuda. Por ahora solo para el administrador de la clínica. */
    mostrarAyuda?: boolean;
    /** El asistente de soporte por Telegram; sin él (o apagado) no hay tarjeta. */
    asistente?: EstadoAsistente | null;
}) {
    const [isOpen, setIsOpen] = useState(false);

    const counts = useMemo(() => {
        return tickets.reduce(
            (acc, t) => {
                acc[t.status]++;
                return acc;
            },
            { OPEN: 0, IN_PROGRESS: 0, RESOLVED: 0 } as Record<string, number>,
        );
    }, [tickets]);

    return (
        <div className="space-y-6">
            <Encabezado
                icono={LifeBuoy}
                titulo="Soporte y ayuda"
                accion={
                <div className="flex flex-wrap items-center gap-2">
                    {mostrarAyuda && (
                        <Link
                            href="/dashboard/soporte/ayuda"
                            title="Guías de cada opción del menú, con buscador"
                            className={BOTON_SUAVE}
                        >
                            <BookOpen aria-hidden className="h-4 w-4" />
                            Ayuda
                        </Link>
                    )}
                    <button type="button" onClick={() => setIsOpen(true)} className={BOTON_LLENO}>
                        <Plus aria-hidden className="h-4 w-4" />
                        Reportar Falla / Nueva Solicitud
                    </button>
                </div>
                }
            >
                Reporta una falla o pídele algo al equipo técnico, y mira en qué va.
            </Encabezado>

            {asistente?.disponible && <AsistenteTelegramCard estadoInicial={asistente} />}

            <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {CUENTAS.map(({ estado, texto, icono, tono }) => (
                    <div key={estado} className={`${TARJETA} flex items-center gap-4 p-4`}>
                        <Cuadro icono={icono} className={TONOS[tono]} />
                        <div>
                            <p className="text-2xl font-bold leading-tight tabular-nums text-zinc-900">{counts[estado]}</p>
                            <p className="text-sm text-zinc-600">{texto}</p>
                        </div>
                    </div>
                ))}
            </section>

            <section>
                {tickets.length === 0 ? (
                    <div className={`${TARJETA} flex flex-col items-center p-10 text-center`}>
                        <span aria-hidden className={`mb-3 flex h-16 w-16 items-center justify-center rounded-full ${TONOS.azul}`}>
                            <LifeBuoy className="h-8 w-8" />
                        </span>
                        <h3 className="text-base font-semibold text-zinc-900">Aún no has reportado nada</h3>
                        <p className="text-sm text-zinc-500 mt-1 max-w-md mx-auto">
                            Si algo no funciona como esperas o necesitas apoyo del equipo técnico, abre tu primera
                            solicitud desde el botón de arriba.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {tickets.map((t) => (
                            <TicketCard key={t.id} ticket={t} />
                        ))}
                    </div>
                )}
            </section>

            <NewTicketModal isOpen={isOpen} onClose={() => setIsOpen(false)} />
        </div>
    );
}
