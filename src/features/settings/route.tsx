import { FullPageStatus } from '@/components/ui/FullPageStatus';
import { hasPermission, useCurrentUser } from '@/features/auth/useAuth';
import { AccessDeniedPage } from '@/features/errors/AccessDeniedPage';
import { SettingsPage } from '@/features/settings/SettingsPage';

/**
 * Paramètres de la compagnie, chargés à la demande : Administrateur de compagnie (settings.manage)
 * ou Responsable GED (settings.documentary, sections documentaires). Contrôlé aussi par l'API.
 */
export function Component() {
    const { data: user, isPending } = useCurrentUser();

    if (isPending) return <FullPageStatus />;
    if (user?.company && !hasPermission(user, 'settings.manage') && !hasPermission(user, 'settings.documentary')) {
        return <AccessDeniedPage />;
    }

    return <SettingsPage />;
}
