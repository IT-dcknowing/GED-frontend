import { useState } from 'react';
import { useNavigate } from 'react-router';

import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useLogout } from '@/features/auth/useAuth';

/**
 * Déconnexion confirmée : chaque bouton « Se déconnecter » ouvre d'abord une fenêtre
 * « Voulez-vous vraiment vous déconnecter ? » avec « Oui » et « Non ».
 */
export function useLogoutConfirm() {
    const [open, setOpen] = useState(false);
    const logoutMutation = useLogout();
    const navigate = useNavigate();

    const confirm = () =>
        logoutMutation.mutate(undefined, {
            onSettled: () => {
                setOpen(false);
                navigate('/connexion', { replace: true });
            },
        });

    const dialog = (
        <ConfirmDialog
            open={open}
            title="Déconnexion"
            confirmLabel="Oui"
            cancelLabel="Non"
            loading={logoutMutation.isPending}
            onConfirm={confirm}
            onCancel={() => setOpen(false)}
        >
            Voulez-vous vraiment vous déconnecter ?
        </ConfirmDialog>
    );

    return { request: () => setOpen(true), pending: logoutMutation.isPending, dialog };
}
