import { History } from 'lucide-react';

import type { JournalEntry } from '@/api/journal';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { formatDateTime } from '@/lib/format';

/** Libellés des informations enregistrées ; une clé inconnue s'affiche telle quelle. */
const LABELS: Record<string, string> = {
    document: 'Document',
    folder: 'Dossier',
    client: 'Client',
    department: 'Département',
    company: 'Compagnie',
    exercise: 'Exercice',
    role: 'Groupe ou rôle',
    reason: 'Motif',
    note: 'Note de version',
    version: 'Version',
    from: 'Depuis',
    to: 'Vers',
    before: 'Avant',
    after: 'Après',
    fields: 'Champs modifiés',
    added: 'Ajouté',
    removed: 'Retiré',
    type: 'Type de document',
    size_bytes: 'Taille (octets)',
    parent: 'Dossier parent',
    email: 'E-mail',
    attempts: 'Tentatives',
    locked_until: 'Verrouillé jusqu\'au',
    sessions_closed: 'Sessions fermées',
    other_sessions_closed: 'Autres sessions fermées',
    first_login: 'Première connexion',
    account_found: 'Compte trouvé',
    link_sent: 'Lien envoyé',
    permissions: 'Permissions',
    departments: 'Départements',
    grant: 'Droit d\'accès',
    mode: 'Mode',
    scope: 'Portée',
    count: 'Entrées exportées',
    truncated: 'Export limité',
    filters: 'Filtres',
    message: 'Message',
    via: 'Par',
};

function formatValue(value: unknown): string {
    if (value === null || value === undefined || value === '') return 'Non renseigné';
    if (typeof value === 'boolean') return value ? 'Oui' : 'Non';
    if (Array.isArray(value)) return value.map(formatValue).join(', ');
    if (typeof value === 'object') {
        const ref = value as Record<string, unknown>;
        // Référence d'un objet : chemin, ou code et nom.
        if (typeof ref.path === 'string') return ref.path;
        if (typeof ref.name === 'string') return [ref.code, ref.name].filter(Boolean).join(' · ');
        return Object.entries(ref)
            .map(([key, inner]) => `${LABELS[key] ?? key} : ${formatValue(inner)}`)
            .join(' ; ');
    }

    return String(value);
}

export function JournalDetail({ entry, onClose }: { entry: JournalEntry | null; onClose: () => void }) {
    if (!entry) return null;

    const author = entry.actor?.name ?? entry.user?.name ?? entry.email ?? 'Compte inconnu';
    const rows: [string, string][] = [
        ['Horodatage', formatDateTime(entry.occurred_at)],
        ['Catégorie', entry.category.label],
        ['Auteur', author],
        ...(entry.user && entry.user.id !== entry.actor?.id ? ([['Compte concerné', entry.user.name]] as [string, string][]) : []),
        ...(entry.email ? ([['E-mail', entry.email]] as [string, string][]) : []),
        ['Objet concerné', entry.target ?? 'Non renseigné'],
        ['Adresse IP', entry.ip ?? 'Non renseignée'],
        ['Navigateur', entry.user_agent || 'Non renseigné'],
    ];
    const details = Object.entries(entry.details ?? {});

    return (
        <Modal open onClose={onClose} size="drawer" icon={History} title={entry.event.label} subtitle={`Entrée n° ${entry.id}`}>
            <div className="mb-4">
                {entry.result === 'success' ? <Badge tone="green">Succès</Badge> : <Badge tone="red">Échec</Badge>}
            </div>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 text-[12.5px]">
                {rows.map(([label, value]) => (
                    <div key={label} className="contents">
                        <dt className="text-ink-3">{label}</dt>
                        <dd className="font-medium break-words text-ink">{value}</dd>
                    </div>
                ))}
            </dl>
            <h3 className="mt-5 mb-2 border-t border-line-soft pt-3 text-[10.5px] font-bold tracking-[1.2px] text-ink-3 uppercase">Informations enregistrées</h3>
            {details.length === 0 ? (
                <p className="text-[12.5px] text-ink-3">Aucune information complémentaire.</p>
            ) : (
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 text-[12.5px]">
                    {details.map(([key, value]) => (
                        <div key={key} className="contents">
                            <dt className="text-ink-3">{LABELS[key] ?? key}</dt>
                            <dd className="font-medium break-words text-ink">{formatValue(value)}</dd>
                        </div>
                    ))}
                </dl>
            )}
            <p className="mt-5 text-[11.5px] text-ink-3">Le journal est en ajout seul : une entrée ne peut être ni modifiée ni supprimée.</p>
        </Modal>
    );
}
