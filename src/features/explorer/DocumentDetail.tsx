import { ArrowRightLeft, Download, Eye, GitBranch, Pencil, Share2, ShieldAlert, Sparkles, Stamp, Trash2, X } from 'lucide-react';

import { apiErrorMessage } from '@/api/client';
import { useToast } from '@/components/ui/Toast';
import { useUpdateMetadata } from '@/features/explorer/useExplorer';

import { downloadUrl, formatAmount, formatSize, type ExplorerDocument } from '@/api/explorer';
import { StatusBadge } from '@/features/validations/StatusBadge';
import { Button } from '@/components/ui/Button';
import { FileBadge } from '@/features/explorer/DocumentsTable';
import { VersionHistory } from '@/features/explorer/VersionDialogs';
import { formatDate, formatDateTime } from '@/lib/format';

const SCAN: Record<string, string> = {
    non_analyse: 'Non analysé (antivirus indisponible, nouvel essai automatique)',
    en_analyse: 'En analyse',
    sain: 'Analysé, aucun virus',
    infecte: 'Virus détecté : fichier bloqué',
};

/** Recherche dans le contenu (étape 3, T3). */
const TEXT: Record<string, string> = {
    en_attente: 'Indexation en attente',
    indexe: 'Contenu indexé',
    sans_texte: 'Aucun texte détecté',
    ocr_indisponible: 'Non indexé (OCR indisponible)',
    conversion_indisponible: 'Non indexé (conversion indisponible)',
    trop_volumineux: 'Non indexé (fichier trop volumineux)',
    erreur: 'Échec de l\'indexation',
};

/**
 * Valeurs détectées dans le texte du document (étape 3, décision T4) : jamais appliquées sans
 * l'accord de l'utilisateur ; l'acceptation passe par la modification des informations, journalisée.
 */
function Suggestions({ document, onApplied }: { document: ExplorerDocument; onApplied: (doc: ExplorerDocument) => void }) {
    const toast = useToast();
    const update = useUpdateMetadata();
    const s = document.suggestions;
    if (!s) return null;

    const items: [string, string][] = [
        ...(s.document_date ? [['Date du document', formatDate(s.document_date)] as [string, string]] : []),
        ...(s.tiers ? [['Tiers', s.tiers] as [string, string]] : []),
        ...(s.amount !== undefined ? [['Montant', formatAmount(s.amount)] as [string, string]] : []),
    ];

    const apply = () =>
        update.mutate(
            {
                id: document.id,
                fromSuggestions: true,
                payload: {
                    document_date: s.document_date ?? document.document_date ?? '',
                    tiers: s.tiers ?? document.tiers ?? '',
                    label: document.label,
                    amount: String(s.amount ?? document.amount ?? ''),
                },
            },
            {
                onSuccess: (doc) => {
                    toast({ tone: 'success', title: 'Valeurs appliquées', message: doc.name });
                    onApplied(doc);
                },
                onError: (error) => toast({ tone: 'error', title: 'Modification impossible', message: apiErrorMessage(error) }),
            },
        );

    return (
        <section aria-label="Valeurs détectées" className="mx-4 mb-4 rounded-[10px] border border-contour bg-sable px-3 py-2.5">
            <h3 className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-or-brun">
                <Sparkles aria-hidden="true" className="size-3.5" />
                Valeurs détectées dans le document
            </h3>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[12.5px]">
                {items.map(([label, value]) => (
                    <div key={label} className="contents">
                        <dt className="text-ink-3">{label}</dt>
                        <dd className="font-medium text-ink">{value}</dd>
                    </div>
                ))}
            </dl>
            <p className="mt-1.5 text-[11.5px] text-ink-3">Proposées par lecture automatique : vérifiez-les avant de les appliquer.</p>
            {document.can.edit && (
                <Button size="sm" className="mt-2" onClick={apply} loading={update.isPending}>
                    Appliquer
                </Button>
            )}
        </section>
    );
}

/**
 * Fiche du document (maquette : .detail) : aperçu, actions, informations. La durée de
 * conservation n'est pas affichée tant que le cabinet n'a pas transmis ses règles (X6).
 */
export function DocumentDetail({
    document,
    folderPath,
    onClose,
    onView,
    onMove,
    onNewVersion,
    onReview,
    onEdit,
    onDelete,
    onShare,
    onUpdated,
}: {
    document: ExplorerDocument;
    folderPath: string;
    onClose: () => void;
    onView: () => void;
    onMove: () => void;
    onNewVersion: () => void;
    onReview: () => void;
    onEdit: () => void;
    onDelete: () => void;
    /** Partage nominatif en consultation (série 2, point 6.1). */
    onShare?: () => void;
    /** Fiche modifiée depuis la fiche elle-même (valeurs détectées appliquées). */
    onUpdated?: (doc: ExplorerDocument) => void;
}) {
    const rows: [string, string | null][] = [
        [document.space === 'cabinet' ? 'Espace' : 'Client', document.space === 'cabinet' ? 'Cabinet' : (document.client ? `${document.client.code} · ${document.client.name}` : null)],
        ['Dossier', folderPath],
        ['Type', document.type ? `${document.type.name} (${document.type.code})` : null],
        ['Date du document', formatDate(document.document_date)],
        ['Tiers', document.tiers],
        ['Montant', document.amount !== null ? formatAmount(document.amount) : null],
        ['Libellé', document.label],
        ['Déposé par', document.depositor ? `${document.depositor}, le ${formatDateTime(document.deposited_at)}` : formatDateTime(document.deposited_at)],
        ['Fichier d\'origine', document.file?.original_name ?? null],
        ['Taille', document.file ? formatSize(document.file.size_bytes) : null],
        ['Version', `v${document.versions_count}`],
        ['Antivirus', document.file ? (SCAN[document.file.scan_status] ?? document.file.scan_status) : null],
        ['Recherche', document.file?.text_status ? (TEXT[document.file.text_status] ?? document.file.text_status) : null],
        ['Aperçu', document.file?.preview_converted ? 'Converti en PDF pour la visionneuse' : null],
    ];
    const infected = document.file?.scan_status === 'infecte';

    return (
        <aside aria-label="Fiche du document" className="flex min-h-0 w-full flex-col border-l border-line-soft bg-white xl:w-[330px] xl:shrink-0">
            <div className="flex items-start gap-2.5 border-b border-line-soft p-4">
                <FileBadge extension={document.file?.extension ?? 'pdf'} />
                <p className="min-w-0 flex-1 font-mono text-[12px] font-semibold break-all text-ebene">{document.name}</p>
                <button type="button" onClick={onClose} aria-label="Fermer la fiche" className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-ink-3 hover:bg-sable hover:text-or-brun">
                    <X aria-hidden="true" className="size-4" />
                </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
                <button
                    type="button"
                    onClick={onView}
                    className="group relative mx-4 mt-3.5 block h-[170px] w-[calc(100%-32px)] overflow-hidden rounded-[8px] border border-line bg-naturel"
                    aria-label="Ouvrir le document"
                >
                    <span className="absolute top-3.5 left-1/2 h-[150px] w-[112px] -translate-x-1/2 rounded-sm bg-white p-2.5 shadow-[0_2px_8px_rgba(0,0,0,0.12)]">
                        <span className="mb-3 block h-1.5 w-3/5 rounded-sm bg-contour" />
                        {[100, 100, 70, 100, 100, 50].map((w, i) => (
                            <span key={i} className="mb-1.5 block h-1 rounded-sm bg-line" style={{ width: `${w}%` }} />
                        ))}
                    </span>
                    <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-ebene/70 to-transparent p-1.5 text-[11.5px] text-white opacity-0 transition-opacity group-hover:opacity-100">
                        Ouvrir le document
                    </span>
                </button>
                {infected && (
                    <p role="alert" className="mx-4 mt-3.5 flex items-start gap-2 rounded-lg border border-danger/25 bg-danger-bg px-3 py-2 text-[12px] text-danger">
                        <ShieldAlert aria-hidden="true" className="mt-px size-4 shrink-0" />
                        <span>
                            <strong>Virus détecté.</strong> Le fichier est bloqué : il ne peut être ni affiché ni téléchargé. Le Responsable GED a été prévenu.
                        </span>
                    </p>
                )}
                <div className="flex flex-wrap gap-2 px-4 py-3.5">
                    <Button size="sm" onClick={onView} icon={<Eye aria-hidden="true" className="size-3.5" />}>
                        Voir
                    </Button>
                    {document.can.download && !infected && (
                        <a
                            href={downloadUrl(document.id)}
                            className="inline-flex h-[30px] items-center gap-[7px] rounded-lg border border-line bg-white px-2.5 text-xs font-semibold text-ink hover:bg-sable"
                        >
                            <Download aria-hidden="true" className="size-3.5" /> Télécharger
                        </a>
                    )}
                    {document.can.move && (
                        <Button size="sm" variant="secondary" onClick={onMove} icon={<ArrowRightLeft aria-hidden="true" className="size-3.5" />}>
                            Déplacer
                        </Button>
                    )}
                    {document.can.edit && (
                        <Button size="sm" variant="secondary" onClick={onEdit} icon={<Pencil aria-hidden="true" className="size-3.5" />}>
                            Modifier
                        </Button>
                    )}
                    {document.can.add_version && (
                        <Button size="sm" variant="secondary" onClick={onNewVersion} icon={<GitBranch aria-hidden="true" className="size-3.5" />}>
                            Nouvelle version
                        </Button>
                    )}
                    {document.can.share && onShare && (
                        <Button size="sm" variant="secondary" onClick={onShare} icon={<Share2 aria-hidden="true" className="size-3.5" />}>
                            Partager
                        </Button>
                    )}
                    {document.can.delete && (
                        <Button size="sm" variant="secondary" onClick={onDelete} icon={<Trash2 aria-hidden="true" className="size-3.5" />}>
                            Supprimer
                        </Button>
                    )}
                </div>
                <dl className="mx-4 mb-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-[7px] text-[12.5px]">
                    {rows
                        .filter(([, value]) => value)
                        .map(([label, value]) => (
                            <div key={label} className="contents">
                                <dt className="text-ink-3">{label}</dt>
                                <dd className="font-medium break-words text-ink">{value}</dd>
                            </div>
                        ))}
                </dl>
                <div className="mx-4 mb-4 flex flex-wrap items-center gap-2">
                    <StatusBadge document={document} />
                    {document.validation?.validator && <span className="text-[12px] text-ink-3">Valideur : {document.validation.validator}</span>}
                    {document.validation && (
                        <Button size="sm" variant={document.can.validate || document.can.submit ? 'primary' : 'secondary'} onClick={onReview} icon={<Stamp aria-hidden="true" className="size-3.5" />}>
                            {document.can.validate ? 'Examiner' : document.can.submit ? 'Soumettre' : 'Suivi de validation'}
                        </Button>
                    )}
                    {document.status === 'rejete' && document.validation?.reject_reason && (
                        <p className="w-full rounded-lg border border-danger/25 bg-danger-bg px-3 py-2 text-[12px] text-danger">
                            <strong>Rejeté, motif :</strong> {document.validation.reject_reason}
                        </p>
                    )}
                </div>
                <Suggestions document={document} onApplied={(doc) => onUpdated?.(doc)} />
                <VersionHistory document={document} />
            </div>
        </aside>
    );
}
