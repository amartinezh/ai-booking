'use client';

import { useTransition } from 'react';
import { LogOut } from 'lucide-react';
import { logoutUser } from '@/app/actions/auth';

export default function LogoutButton({ variant = 'sidebar' }: { variant?: 'sidebar' | 'mobile' }) {
    const [pending, startTransition] = useTransition();

    const handleLogout = () => {
        startTransition(async () => {
            await logoutUser();
            window.location.href = '/login';
        });
    };

    if (variant === 'mobile') {
        return (
            <button
                onClick={handleLogout}
                disabled={pending}
                className="p-2 flex items-center justify-center text-red-600 bg-red-50 rounded-lg dark:text-red-400 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors disabled:opacity-50"
                title="Cerrar Sesión"
                aria-label="Cerrar Sesión"
            >
                <LogOut aria-hidden className="h-5 w-5" />
            </button>
        );
    }

    return (
        <button
            onClick={handleLogout}
            disabled={pending}
            title="Cerrar Sesión"
            className="w-full flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-red-600 bg-red-50 hover:bg-red-100 dark:text-red-400 dark:bg-red-900/20 dark:hover:bg-red-900/40 rounded-xl transition-colors disabled:opacity-50"
        >
            <LogOut aria-hidden className="h-4 w-4 shrink-0" />
            <span className="group-data-[recogida]/barra:sr-only">{pending ? 'Cerrando...' : 'Cerrar Sesión'}</span>
        </button>
    );
}
