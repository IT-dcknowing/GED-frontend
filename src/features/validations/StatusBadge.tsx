import type { ExplorerDocument } from '@/api/explorer';
import { Badge } from '@/components/ui/Badge';

const TONES: Record<string, 'grey' | 'gold' | 'ebene' | 'green' | 'red' | 'sable'> = {
    depose: 'grey',
    brouillon: 'grey',
    attente: 'gold',
    verification: 'ebene',
    valide: 'green',
    rejete: 'red',
    correction: 'sable',
};

const LABELS: Record<string, string> = {
    depose: 'Déposé',
    brouillon: 'Brouillon',
    attente: 'En attente',
    verification: 'En cours de vérification',
    valide: 'Validé',
    rejete: 'Rejeté',
    correction: 'À corriger',
};

/** Statut d'un document (maquette : statusChip). */
export function StatusBadge({ document }: { document: Pick<ExplorerDocument, 'status' | 'status_label'> }) {
    return <Badge tone={TONES[document.status] ?? 'grey'}>{document.status_label ?? LABELS[document.status] ?? document.status}</Badge>;
}
