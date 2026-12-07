import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router';

import { router } from '@/app/router';
import { ShareConfirmProvider } from '@/components/ui/ShareConfirm';
import { ToastProvider } from '@/components/ui/Toast';

const queryClient: QueryClient = new QueryClient({
    // Après toute modification réussie, toutes les données sont marquées périmées sans être
    // rechargées sur-le-champ : un autre écran (Validations, Tableau de bord...) les relira à son
    // ouverture, même dans le délai de fraîcheur ci-dessous. Chaque module recharge déjà lui-même
    // les données affichées qu'il modifie.
    mutationCache: new MutationCache({
        onSuccess: () => {
            void queryClient.invalidateQueries({ refetchType: 'none' });
        },
    }),
    defaultOptions: {
        queries: {
            retry: 1,
            refetchOnWindowFocus: false,
            // Optimisation du 01/12/2026 : des données lues il y a moins de 30 s sont réaffichées sans
            // nouvel appel au serveur (retour sur une page, ouverture d'une fiche déjà vue). Toute
            // modification invalide immédiatement les données concernées.
            staleTime: 30 * 1000,
        },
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
