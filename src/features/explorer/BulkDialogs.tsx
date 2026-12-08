import { useMutation } from '@tanstack/react-query';
import { ArrowRightLeft, CircleAlert, Download, FileArchive, Send, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import { apiErrorMessage } from '@/api/client';
import { checkZip, formatSize, zipUrl, type BulkResult } from '@/api/explorer';
import { FormAlert } from '@/components/form/FormAlert';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { serverFieldErrors } from '@/lib/serverErrors';

export type BulkCan = { download: boolean; move: boolean; submit: boolean; delete: boolean };

/**
 * Barre de sélection multiple (maquette : .bulkbar, étape 2, décision B1). Un bouton n'apparaît
 * que si au moins un document coché permet l'action ; le serveur contrôle chaque document.
 */
export function BulkBar({
    count,
    can,
    onZip,
    onMove,
    onSubmit,
    onTrash,
    onClear,
    hint,
}: {
    count: number;
    can: BulkCan;
    /** Rappel des raccourcis (copier, couper). */
    hint?: string;
    onZip: () => void;
    onMove: () => void;
    onSubmit: () => void;
    onTrash: () => void;
    onClear: () => void;
}) {
    return (
        <div role="toolbar" aria-label="Actions sur la sélection" className="mb-3 flex flex-wrap items-center gap-2.5 rounded-[11px] bg-ebene px-3.5 py-[9px] text-[#f1e9d2] shadow-[0_8px_24px_-12px_rgba(26,26,26,0.45)]">
            <b className="text-[13px] text-or-clair" aria-live="polite">
                {count} élément{count > 1 ? 's' : ''} sélectionné{count > 1 ? 's' : ''}
            </b>
            <button type="button" onClick={onClear} className="h-[30px] rounded-lg px-2.5 text-xs font-semibold text-[#cbc2ab] hover:bg-white/10 hover:text-white">
                Désélectionner
            </button>
            {hint && <span className="hidden text-[11.5px] text-[#cbc2ab] md:inline">{hint}</span>}
            <span className="flex-1" />
            {can.download && (
                <Button size="sm" variant="secondary" onClick={onZip} icon={<Download aria-hidden="true" className="size-3.5" />}>
                    Télécharger
                </Button>
            )}
            {can.move && (
                <Button size="sm" variant="secondary" onClick={onMove} icon={<ArrowRightLeft aria-hidden="true" className="size-3.5" />}>
                    Déplacer
                </Button>
            )}
            {can.submit && (
                <Button size="sm" variant="secondary" onClick={onSubmit} icon={<Send aria-hidden="true" className="size-3.5" />}>
                    Soumettre
                </Button>
            )}
            {can.delete && (
                <Button size="sm" variant="danger" onClick={onTrash} icon={<Trash2 aria-hidden="true" className="size-3.5" />}>
                    Supprimer
                </Button>
            )}
        </div>
    );
}

/** Corbeille groupée (maquette : bulkDelete) : motif unique si la sélection contient un document validé (L3). */
export function BulkTrashDialog({
    count,
    reasonRequired,
    loading,
    error,
    onConfirm,
    onClose,
}: {
    count: number | null;
    reasonRequired: boolean;
    loading: boolean;
    error: string | null;
    onConfirm: (reason: string) => void;
    onClose: () => void;
}) {
    const [reason, setReason] = useState('');

    useEffect(() => setReason(''), [count]);

    return (
        <Modal
            open={count !== null}
            onClose={onClose}
            icon={Trash2}
            tone="danger"
            title={`Supprimer ${count ?? 0} document${(count ?? 0) > 1 ? 's' : ''} ?`}
            subtitle="Suppression logique"
            footer={
                <>
                    <Button variant="secondary" onClick={onClose} disabled={loading}>
                        Annuler
                    </Button>
                    <Button variant="danger" onClick={() => onConfirm(reason)} loading={loading} data-autofocus>
                        Supprimer tout
                    </Button>
                </>
            }
        >
            {error && <FormAlert tone="error">{error}</FormAlert>}
            <p className="text-[13.5px] leading-relaxed text-ink-2">
                Les documents sélectionnés partent dans la corbeille, d'où ils peuvent être restaurés ; chaque suppression est journalisée. Ceux que vous ne pouvez pas supprimer sont ignorés et listés.
            </p>
            {reasonRequired && (
                <label className="mt-3 block">
                    <span className="mb-[5px] block text-xs font-semibold text-ink-2">Motif (obligatoire pour les documents validés)</span>
                    <textarea
                        value={reason}
                        maxLength={300}
                        onChange={(event) => setReason(event.target.value)}
                        placeholder="10 caractères au moins, inscrit au journal"
                        className="min-h-[64px] w-full rounded-[9px] border border-line bg-white px-3 py-2 text-[13.5px] placeholder:text-ink-3 focus:border-or focus:outline-none"
                    />
                </label>
            )}
        </Modal>
    );
}

function SkippedList({ skipped }: { skipped: BulkResult['skipped'] }) {
    return (
        <ul className="mt-2 grid max-h-[40vh] gap-1.5 overflow-y-auto rounded-[10px] border border-line-soft p-2">
            {skipped.map((item) => (
                <li key={`${item.type ?? 'document'}-${item.id}`} className="text-[12.5px]">
                    <span className="block truncate font-mono text-[12px] text-ebene">{item.name ?? `${item.type === 'folder' ? 'Dossier' : 'Document'} n° ${item.id}`}</span>
                    <span className="block text-ink-3">{item.reason}</span>
                </li>
            ))}
        </ul>
    );
}

/** Bilan d'une action groupée quand des documents ont été ignorés. */
export function BulkResultDialog({ result, onClose }: { result: BulkResult | null; onClose: () => void }) {
    return (
        <Modal
            open={result !== null}
            onClose={onClose}
            icon={CircleAlert}
            tone="gold"
            title={result?.message ?? ''}
            subtitle={`${result?.skipped.length ?? 0} ${result?.skipped.some((item) => item.type === 'folder') ? 'élément(s)' : 'document(s)'} ignoré(s)`}
            footer={
                <Button onClick={onClose} data-autofocus>
                    Fermer
                </Button>
            }
        >
            <p className="text-[13px] text-ink-2">{result?.skipped.some((item) => item.type === 'folder') ? "Ces éléments n'ont pas été traités :" : "Ces documents n'ont pas été traités :"}</p>
            {result && <SkippedList skipped={result.skipped} />}
        </Modal>
    );
}

/**
 * Téléchargement groupé (décision B2) : contrôle préalable (documents retenus, taille, écartés),
 * puis téléchargement natif du ZIP produit en flux par le serveur.
 */
export function ZipDialog({ ids, onClose }: { ids: number[] | null; onClose: () => void }) {
    const check = useMutation({ mutationFn: (selection: number[]) => checkZip(selection) });
    const { mutate, reset } = check;

    useEffect(() => {
        if (ids) mutate(ids);
        else reset();
    }, [ids, mutate, reset]);

    const plan = check.data;
    const fields = check.error ? serverFieldErrors(check.error) : null;
    const error = check.error ? (fields ? Object.values(fields)[0]! : apiErrorMessage(check.error)) : null;

    return (
        <Modal
            open={ids !== null}
            onClose={onClose}
            icon={FileArchive}
            title="Télécharger la sélection"
            subtitle="Archive ZIP des versions courantes"
            footer={
                <>
                    <Button variant="secondary" onClick={onClose}>
                        Fermer
                    </Button>
                    {plan && plan.count > 0 && (
                        <a
                            href={zipUrl(plan.ids)}
                            onClick={() => setTimeout(onClose, 300)}
                            data-autofocus
                            className="inline-flex h-9 items-center justify-center gap-[7px] rounded-[10px] bg-or px-3.5 text-[13px] font-semibold whitespace-nowrap text-ebene shadow-[0_2px_10px_-4px_rgba(201,162,39,0.7)] hover:bg-[#b8921f]"
                        >
                            <Download aria-hidden="true" className="size-4" />
                            Télécharger le ZIP
                        </a>
                    )}
                </>
            }
        >
            {check.isPending && (
                <p className="text-[13px] text-ink-3" role="status">
                    Préparation de l'archive
                </p>
            )}
            {error && <FormAlert tone="error">{error}</FormAlert>}
            {plan && (
                <>
                    <p className="text-[13.5px] text-ink-2">
                        {plan.count > 0 ? (
                            <>
                                <b className="text-ink">{plan.count} document{plan.count > 1 ? 's' : ''}</b>, {formatSize(plan.total_bytes)} avant compression. Les fichiers sont rangés par client et par dossier ; chaque téléchargement est journalisé.
                            </>
                        ) : (
                            'Aucun document de la sélection ne peut être téléchargé.'
                        )}
                    </p>
                    {plan.skipped.length > 0 && (
                        <>
                            <p className="mt-3 text-[13px] font-semibold text-ink">Écartés de l'archive</p>
                            <SkippedList skipped={plan.skipped} />
                        </>
                    )}
                </>
            )}
        </Modal>
    );
}
