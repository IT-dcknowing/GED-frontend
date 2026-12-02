import { RequirePermission } from '@/app/guards';
import { CompaniesPage } from '@/features/admin/companies/CompaniesPage';

/**
 * Point d'entrée chargé à la demande, réservé au Super Administrateur de la plateforme
 * (companies.manage). L'API vérifie de son côté chaque requête.
 */
export function Component() {
    return (
        <RequirePermission permission="companies.manage">
            <CompaniesPage />
        </RequirePermission>
    );
}
