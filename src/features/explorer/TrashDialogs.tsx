import { RotateCcw, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import { apiErrorMessage } from '@/api/client';
import type { ExplorerDocument, Space } from '@/api/explorer';
import { FormAlert } from '@/components/form/FormAlert';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { FileBadge } from '@/features/explorer/DocumentsTable';
import { useTrash } from '@/features/explorer/useExplorer';
import { formatDateTime } from '@/lib/format';

/**
 * Confirmation de suppression (maquette : « Supprimer le document ? ») : suppression logique,
 * motif facultatif inscrit au journal, restauration possible depuis la corbeille.
 */
export function DeleteDocumentDialog({
    document,
    loading,
    error,
    onConfirm,
    onClose,
}: {
    document: ExplorerDocument | null;
    loading: boolean;
    error: string | null;
    onConfirm: (reason: string) => void;
    onClose: () => void;
}) {
    const [reason, setReason] = useState('');
    // Document validé (L3) : motif obligatoire, 10 caractères au moins.
    const required = Boolean(document?.can.reason_required);

    useEffect(() => setReason(''), [document]);

    return (
        <Modal
            open={document !== null}
            onClose={onClose}
            icon={Trash2}
            tone="danger"
            title="Supprimer le document ?"
            subtitle={document?.name}
            footer={
                <>
                    <Button variant="secondary" onClick={onClose} disabled={loading}>
                        Annuler
                    </Button>
                    <Button variant="danger" onClick={() => onConfirm(reason)} loading={loading} disabled={required && reason.trim().length < 10}>
                        Supprimer
                    </Button>
                </>
            }
        >
            {error && <FormAlert tone="error">{error}</FormAlert>}
            <p className="mb-3 text-[13px] leading-relaxed text-ink-2">
                Le document est <strong>placé dans la corbeille</strong> : il disparaît de l'explorateur, son fichier est conservé et il peut être restauré
                dans son dossier d'origine. L'opération est inscrite au journal d'activité.
            </p>
            <label className="block">
                <span className="mb-[5px] block text-xs font-semibold text-ink-2">
                    {required ? (
                        <>
                            Motif (obligatoire, document validé) <b className="text-danger">*</b>
                        </>
                    ) : (
                        'Motif (facultatif)'
                    )}
                </span>
                <textarea
                    value={reason}
                    maxLength={300}
                    onChange={(event) => setReason(event.target.value)}
                    placeholder="ex. Doublon détecté lors de la revue du classement"
                    className="min-h-[70px] w-full rounded-[9px] border border-line bg-white px-3 py-2 text-[13.5px] placeholder:text-ink-3 focus:border-or focus:shadow-[0_0_0_3px_rgba(201,162,39,0.14)] focus:outline-none"
                />
            </label>
        </Modal>
    );
}

/** Corbeille d'un client ou de l'Espace Cabinet (lot 3.6) : documents supprimés et restauration. */
export function TrashDialog({
    open,
    space,
    clientId,
    title,
    folderPath,
    restoringId,
    error,
    onRestore,
    onClose,
}: {
    open: boolean;
    space: Space;
    clientId: number | null;
    title: string;
    folderPath: (folderId: number) => string;
    restoringId: number | null;
    error: string | null;
    onRestore: (document: ExplorerDocument) => void;
    onClose: () => void;
}) {
    const trash = useTrash(space, clientId, open);
    const documents = trash.data ?? [];

    return (
        <Modal
            open={open}
            onClose={onClose}
            icon={Trash2}
            size="lg"
            title="Corbeille"
            subtitle={title}
            note="Aucune suppression définitive tant que les durées de conservation ne sont pas fixées par le cabinet."
            footer={
                <Button variant="secondary" onClick={onClose}>
                    Fermer
                </Button>
            }
        >
            {error && <FormAlert tone="error">{error}</FormAlert>}
            {trash.isError && <FormAlert tone="error">{apiErrorMessage(trash.error)}</FormAlert>}
            {trash.isPending && (
                <p className="py-8 text-center text-sm text-ink-3" role="status">
                    Chargement de la corbeille
                </p>
            )}
            {trash.data && documents.length === 0 && <p className="py-8 text-center text-[13px] text-ink-3">La corbeille est vide.</p>}
            {documents.length > 0 && (
                <ul aria-label="Documents supprimés" className="divide-y divide-line-soft rounded-[10px] border border-line-soft">
                    {documents.map((doc) => (
                        <li key={doc.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                            <FileBadge extension={doc.file?.extension ?? 'pdf'} />
                            <div className="min-w-0 flex-1">
                                <p className="truncate font-mono text-[12px] font-semibold text-ebene" title={doc.name}>
                                    {doc.name}
                                </p>
                                <p className="truncate text-[11.5px] text-ink-3">
                                    {folderPath(doc.folder_id)} · supprimé {doc.deleted_by ? `par ${doc.deleted_by} ` : ''}le {formatDateTime(doc.deleted_at ?? null)}
                                </p>
                            </div>
                            {doc.can.restore && (
                                <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => onRestore(doc)}
                                    loading={restoringId === doc.id}
                                    icon={<RotateCcw aria-hidden="true" className="size-3.5" />}
                                >
                                    Restaurer
                                </Button>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </Modal>
    );
}
