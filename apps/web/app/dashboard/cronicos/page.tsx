import { redirect } from 'next/navigation';
import { listadosCronicosAction, seguimientoCronicosAction } from '@/app/actions/cronicos';
import { getSession } from '@/lib/session';
import CronicosClient from './components/CronicosClient';

export const dynamic = 'force-dynamic';

/**
 * 🫀 Seguimiento de crónicos (docs/PLAN_CRONICOS.md): a quién se le pasó el
 * control y a quién le faltan exámenes. Solo el administrador.
 */
export default async function CronicosPage({ searchParams }: { searchParams: Promise<{ lista?: string }> }) {
    const session = await getSession();
    if (!session) redirect('/login');
    const listados = await listadosCronicosAction();
    if (!listados.success && ['Acceso denegado.', 'Sin permisos.'].includes(listados.error)) redirect('/dashboard');
    const { lista } = await searchParams;
    const elegida = listados.success
        ? (listados.datos.find((l) => l.id === lista) ?? listados.datos[0] ?? null)
        : null;
    const seguimiento = elegida ? await seguimientoCronicosAction(elegida.id) : null;
    const error = !listados.success ? listados.error : seguimiento && !seguimiento.success ? seguimiento.error : null;
    return (
        <CronicosClient
            key={elegida?.id ?? 'ninguno'}
            listados={listados.success ? listados.datos : []}
            seguimiento={seguimiento?.success ? seguimiento.datos : null}
            error={error}
        />
    );
}
