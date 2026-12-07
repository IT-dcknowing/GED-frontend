import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router';

import { createQueryClient } from '@/app/queryClient';
import { router } from '@/app/router';
import { ShareConfirmProvider } from '@/components/ui/ShareConfirm';
import { ToastProvider } from '@/components/ui/Toast';

const queryClient = createQueryClient({
    queries: {
        retry: 1,
        refetchOnWindowFocus: false,
        // Optimisation du 01/12/2026 : des données lues il y a moins de 30 s sont réaffichées sans
        // nouvel appel au serveur (retour sur une page, ouverture d'une fiche déjà vue). Toute
        // modification invalide immédiatement les données concernées.
        staleTime: 30 * 1000,
    },
});

export function App() {
    return (
        <QueryClientProvider client={queryClient}>
            <ToastProvider>
                <ShareConfirmProvider>
                    <RouterProvider router={router} />
                </ShareConfirmProvider>
            </ToastProvider>
        </QueryClientProvider>
    );
}
