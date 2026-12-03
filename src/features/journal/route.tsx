import { RequirePermission } from '@/app/guards';
import { JournalPage } from '@/features/journal/JournalPage';

/** Journal d'activité, chargé à la demande (permission journal.view, contrôlée aussi par l'API). */
export function Component() {
    return (
        <RequirePermission permission="journal.view">
            <JournalPage />
        </RequirePermission>
    );
}
