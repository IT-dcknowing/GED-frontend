import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { logout, type CurrentUser } from '@/api/auth';
import { api } from '@/api/client';
import { listNotifications } from '@/api/header';
import { onAuthEvent } from '@/app/authEvents';
import { IdleSession } from '@/features/auth/IdleSession';
import { CURRENT_USER_KEY } from '@/features/auth/useAuth';
import { BACKGROUND_HEADER, markActivity, setIdleLimit, startIdleTracking, stopIdleTracking } from '@/lib/idle';

vi.mock('@/api/auth', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/api/auth')>()),
    logout: vi.fn().mockResolvedValue(undefined),
}));

const MINUTE = 60 * 1000;
const calls: InternalAxiosRequestConfig[] = [];
const adapter: AxiosAdapter = async (config) => {
    calls.push(config);

    return { data: { data: [], unread: 0 }, status: 200, statusText: 'OK', headers: {}, config };
};

const USER = { id: 1, name: 'Awa Koné', email: 'a.kone@exemple.test', role: null, permissions: [], department: null, session_idle_minutes: 30 } as unknown as CurrentUser;

let original: typeof api.defaults.adapter;

beforeEach(() => {
    original = api.defaults.adapter;
    api.defaults.adapter = adapter;
    calls.length = 0;
    window.localStorage.clear();
    setIdleLimit(30);
    vi.mocked(logout).mockClear();
});

afterEach(() => {
    api.defaults.adapter = original;
    stopIdleTracking();
    vi.useRealTimers();
});

describe('Inactivité (règle E1)', () => {
    it('marque les rafraîchissements automatiques pour qu’ils ne prolongent pas la session', async () => {
        await listNotifications();
        expect(calls[0]!.headers.get(BACKGROUND_HEADER)).toBe('1');
    });

    it('n’envoie plus de requête après le délai : la session est fermée sans appel refusé', async () => {
        const events: string[] = [];
        const off = onAuthEvent((event) => events.push(event));
        startIdleTracking();
        markActivity(Date.now() - 31 * MINUTE);

        await expect(api.get('/explorer/tree')).rejects.toMatchObject({ name: 'CanceledError' });
        await vi.waitFor(() => expect(events).toContain('session-expired'));
        expect(calls.map((c) => c.url)).toEqual(['/auth/logout']);
        off();
    });

    it('prévient deux minutes avant, permet de rester connecté, puis ferme la session', async () => {
        vi.useFakeTimers({ shouldAdvanceTime: false });
        const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
        client.setQueryData(CURRENT_USER_KEY, USER);
        const events: string[] = [];
        const off = onAuthEvent((event) => events.push(event));
        render(
            <QueryClientProvider client={client}>
                <IdleSession />
            </QueryClientProvider>,
        );

        await act(async () => vi.advanceTimersByTime(28.5 * MINUTE));
        expect(screen.getByRole('dialog', { name: 'Votre session va expirer' })).toBeInTheDocument();

        // Les mouvements de souris ne suffisent plus : il faut choisir « Rester connecté ».
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Rester connecté' }));
            await vi.advanceTimersByTimeAsync(10);
        });
        expect(screen.queryByRole('dialog', { name: 'Votre session va expirer' })).not.toBeInTheDocument();
        expect(calls.map((c) => c.url)).toContain('/auth/me');

        await act(async () => vi.advanceTimersByTime(30.5 * MINUTE));
        expect(logout).toHaveBeenCalled();
        await act(async () => {
            await Promise.resolve();
        });
        expect(events).toContain('session-expired');
        off();
    });
});
