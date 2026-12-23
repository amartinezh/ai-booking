'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { formatAppointmentShort } from '@/lib/date';
import { cambiarAsistenteIaAction, cambiarMedicoEnEnsayoAction, type EstadoAtencionMedica } from '@/app/actions/atencion-medica';

const NOMBRE = {
    DIAGNOSTICO: 'Diagnósticos',
    MEDICAMENTO: 'Medicamentos',
    SERVICIO: 'Exámenes y servicios',
    ESPECIALIDAD: 'Especialidades',
} as const;
const NOMBRE_IA: Record<string, string> = { GEMINI: 'Gemini, de Google', CHATGPT: 'ChatGPT, de OpenAI', CLAUDE: 'Claude, de Anthropic; no recibe voz' };

/** Qué médicos pueden escribir atenciones de ensayo (docs/PLAN_ATENCION_MEDICA.md, Fase 2). */
export default function AtencionEnEnsayo({ estado }: { estado: EstadoAtencionMedica }) {
    const router = useRouter();
    const [guardando, startGuardando] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const [elegido, setElegido] = useState('');
    const dentro = estado.medicos.filter((m) => m.enEnsayo);

    const cambiar = (id: string, entra: boolean) => {
        setError(null);
        startGuardando(async () => {
            const r = await cambiarMedicoEnEnsayoAction(id, entra);
            if (!r.success) return setError(r.error);
            setElegido('');
            router.refresh();
        });
    };

    const cambiarAsistente = () => {
        setError(null);
        startGuardando(async () => {
            const r = await cambiarAsistenteIaAction(!estado.asistenteIa);
            if (!r.success) return setError(r.error);
            router.refresh();
        });
    };

    return (
        <section className="mt-8 rounded-xl border border-zinc-200 p-5 dark:border-zinc-700">
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">Atención médica en AgenIA (ensayo)</h2>
            <p className="mt-1 max-w-3xl text-sm text-zinc-600 dark:text-zinc-300">
                Los médicos de esta lista ven «Atender (ensayo)» en sus citas y pueden llenar la consulta con los campos del
                hospital. Lo que escriben queda solo en AgenIA: no es la historia clínica, no llega al hospital y no cambia
                la cita. La atención se sigue haciendo en el sistema del hospital.
            </p>
            {dentro.length === 0 ? (
                <p className="mt-3 text-sm text-zinc-700 dark:text-zinc-200">
                    <strong>Apagada</strong>: no hay ningún médico en el ensayo.
                </p>
            ) : (
                <ul className="mt-3 divide-y divide-zinc-100 dark:divide-zinc-800">
                    {dentro.map((m) => (
                        <li key={m.id} className="flex items-center justify-between gap-3 py-2 text-sm text-zinc-800 dark:text-zinc-100">
                            <span>
                                {m.nombre}
                                {m.servicio && <span className="text-zinc-500 dark:text-zinc-400"> · {m.servicio}</span>}
                            </span>
                            <button
                                type="button"
                                disabled={guardando}
                                onClick={() => cambiar(m.id, false)}
                                aria-label={`Sacar a ${m.nombre} del ensayo`}
                                className="rounded-md px-2 py-1 font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:text-red-300 dark:hover:bg-red-900/20"
                            >
                                Sacar
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            <div className="mt-3 flex flex-wrap items-end gap-2">
                <label className="text-sm text-zinc-700 dark:text-zinc-200">
                    <span className="block font-medium">Agregar un médico</span>
                    <select
                        value={elegido}
                        onChange={(e) => setElegido(e.target.value)}
                        className="mt-1 w-72 max-w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-600 dark:bg-zinc-900"
                    >
                        <option value="">Elija…</option>
                        {estado.medicos
                            .filter((m) => !m.enEnsayo)
                            .map((m) => (
                                <option key={m.id} value={m.id}>
                                    {m.nombre}
                                    {m.servicio ? ` · ${m.servicio}` : ''}
                                </option>
                            ))}
                    </select>
                </label>
                <button
                    type="button"
                    disabled={!elegido || guardando}
                    onClick={() => cambiar(elegido, true)}
                    className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-600 dark:text-zinc-100 dark:hover:bg-zinc-800"
                >
                    {guardando ? 'Guardando…' : 'Agregar'}
                </button>
            </div>
            {error && (
                <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">
                    {error}
                </p>
            )}
            <div className="mt-5 rounded-lg bg-zinc-50 p-4 dark:bg-zinc-800/50">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-semibold text-zinc-900 dark:text-white">
                        Asistente de IA para esos médicos: {estado.asistenteIa ? 'encendido' : 'apagado'}
                    </h3>
                    <button
                        type="button"
                        disabled={guardando || (!estado.asistenteIa && !estado.proveedorIa)}
                        onClick={cambiarAsistente}
                        className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
                    >
                        {estado.asistenteIa ? 'Apagar el asistente' : 'Encender el asistente'}
                    </button>
                </div>
                <p className="mt-2 max-w-3xl text-sm text-zinc-600 dark:text-zinc-300">
                    El médico dicta la consulta y se llenan los campos, y puede pedir un análisis del caso. Para eso salen datos de
                    salud hacia el proveedor de IA de la clínica{estado.proveedorIa ? ` (${NOMBRE_IA[estado.proveedorIa] ?? estado.proveedorIa})` : ''}:
                    lo dictado, lo escrito en la consulta, la edad, el sexo, y las alergias, los exámenes, los diagnósticos y las fórmulas de la historia. El nombre, el
                    documento y el teléfono se quitan del texto, pero no del audio. Antes de encenderlo, confirme que la cuenta de IA es
                    de pago y no usa los datos para entrenar, y que la política de datos lo cubre.
                </p>
                {!estado.proveedorIa && (
                    <p className="mt-2 text-sm font-medium text-amber-800 dark:text-amber-300">
                        Falta configurar la IA en Configuración → Canales e IA.
                    </p>
                )}
            </div>
            <p className="mt-4 text-sm text-zinc-700 dark:text-zinc-200">
                Atenciones de ensayo: {estado.empezadas} sin terminar · {estado.terminadas} terminadas
            </p>
            {dentro.length > 0 && (
                <ul className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
                    {estado.catalogos.map((c) => (
                        <li key={c.catalogo}>
                            {NOMBRE[c.catalogo]}:{' '}
                            {c.leidoIso
                                ? `${c.renglones} traídos del hospital · ${formatAppointmentShort(c.leidoIso)}`
                                : 'todavía no llegan del hospital; el médico los escribe a mano'}
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
