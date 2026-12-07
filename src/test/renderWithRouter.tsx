import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';

import { createQueryClient } from '@/app/queryClient';
import { routes } from '@/app/router';
import { ShareConfirmProvider } from '@/components/ui/ShareConfirm';
import { ToastProvider } from '@/components/ui/Toast';

/** Affiche l'application complète (routes réelles) à l'adresse donnée. */
export function renderApp(initialPath = '/') {
    // Même client que l'application (notifications globales des erreurs), sans nouvel essai.
    const queryClient = createQueryClient({ queries: { retry: false }, mutations: { retry: false } });
    const router = createMemoryRouter(routes, { initialEntries: [initialPath] });

    const result = render(
        <QueryClientProvider client={queryClient}>
            <ToastProvider>
                <ShareConfirmProvider>
                    <RouterProvider router={router} />
                </ShareConfirmProvider>
            </ToastProvider>
        </QueryClientProvider>,
    );

    return { ...result, router, queryClient };
}
