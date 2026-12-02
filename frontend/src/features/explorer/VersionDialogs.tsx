import { Download, GitBranch, History, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState, type DragEvent } from 'react';

import { apiErrorMessage } from '@/api/client';
import { formatSize, versionDownloadUrl, type DocumentVersionItem, type ExplorerDocument } from '@/api/explorer';
import { FormAlert } from '@/components/form/FormAlert';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { FileBadge } from '@/features/explorer/DocumentsTable';
import { useDocumentVersions, useRestoreVersion } from '@/features/explorer/useExplorer';
import { serverFieldErrors } from '@/lib/serverErrors';
import { formatDateTime } from '@/lib/format';

const extensionOf = (name: string) => (name.match(/\.([^.]+)$/)?.[1] ?? '').toLowerCase();

/**
 * Nouvelle version d'un document (première maquette, « Nouvelle version », RG-09) : un fichier et
 * une note obligatoire. La version précédente reste dans l'historique ; la fiche ne change pas.
 */
export function NewVersionDialog({
    document,
    loading,
    error,
    onSubmit,
    onClose,
}: {
    document: ExplorerDocument | null;
    loading: boolean;
    error: string | null;
    onSubmit: (file: File, note: string) => void;
    onClose: () => void;
}) {
    const [file, setFile] = useState<File | null>(null);
    const [note, setNote] = useState('');
    const [over, setOver] = useState(false);
    const [local, setLocal] = useState<string | null>(null);
    const input = useRef<HTMLInputElement>(null);

    useEffect(() => {
        setFile(null);
        setNote('');
        setLocal(null);
    }, [document]);

    if (!document) return null;

    const current = document.versions_count;
    const next = current + 1;
    const currentExt = document.file?.extension ?? '';
    const formatChange = file !== null && currentExt !== '' && extensionOf(file.name) !== currentExt;

    const pick = (list: FileList | null) => {
        if (list && list.length > 0) {
            setFile(list[0]!);
            setLocal(null);
        }
    };

    const onDrop = (event: DragEvent) => {
        event.preventDefault();
        setOver(false);
        pick(event.dataTransfer.files);
    };

    const submit = () => {
        if (!file) return setLocal('Choisissez le fichier de la nouvelle version.');
        if (note.trim().length < 5) return setLocal('Décrivez brièvement la modification apportée (5 caractères au moins).');
        setLocal(null);
        onSubmit(file, note);
    };

    return (
        <Modal
            open
            onClose={onClose}
            icon={GitBranch}
            tone="gold"
            title={`Nouvelle version v${next}`}
            subtitle={document.name}
            note={`Version v${current} conservée dans l'historique.`}
            footer={
                <>
                    <Button variant="secondary" onClick={onClose} disabled={loading}>
                        Annuler
                    </Button>
                    <Button onClick={submit} loading={loading} icon={<Upload aria-hidden="true" className="size-3.5" />}>
                        Enregistrer la version v{next}
                    </Button>
                </>
            }
        >
            {(local ?? error) && <FormAlert tone="error">{local ?? error}</FormAlert>}
            <p className="mb-3 text-[13px] leading-relaxed text-ink-2">
                Le document n'est pas écrasé : la version v{current} reste consultable et téléchargeable dans l'historique. Le type, la date, le tiers et le
                libellé du document ne changent pas.
            </p>
            {file ? (
                <div className="mb-3 flex items-center gap-2.5 rounded-[8px] border border-line bg-naturel px-3 py-2">
                    <FileBadge extension={extensionOf(file.name) || 'pdf'} />
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold text-ink">{file.name}</span>
                        <span className="block text-[11.5px] text-ink-3">{formatSize(file.size)}</span>
                    </span>
                    <button
                        type="button"
                        onClick={() => setFile(null)}
                        aria-label="Retirer le fichier"
                        className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-ink-3 hover:bg-white hover:text-or-brun"
                    >
                        <X aria-hidden="true" className="size-4" />
                    </button>
                </div>
            ) : (
                <button
                    type="button"
                    onClick={() => input.current?.click()}
                    onDragOver={(event) => {
                        event.preventDefault();
                        setOver(true);
                    }}
                    onDragLeave={() => setOver(false)}
                    onDrop={onDrop}
                    className={`mb-3 w-full rounded-[8px] border-[1.5px] border-dashed p-4 text-center text-[13px] ${over ? 'border-or bg-sable text-or-brun' : 'border-contour bg-naturel text-ink-2'}`}
                >
                    <Upload aria-hidden="true" className="mr-1 inline size-3.5 align-[-2px]" />
                    <b className="text-ink">Choisir le fichier corrigé</b> ou le glisser ici
                </button>
            )}
            <input ref={input} type="file" hidden onChange={(event) => { pick(event.target.files); event.target.value = ''; }} />
            {formatChange && (
                <p className="mb-3 text-[12px] text-ink-3">
                    Format différent : le nom du document prendra l'extension .{extensionOf(file.name)}.
                </p>
            )}
            <label className="block">
                <span className="mb-[5px] block text-xs font-semibold text-ink-2">
                    Note de version <b className="text-danger">*</b>
                </span>
                <textarea
                    value={note}
                    maxLength={500}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="ex. Correction du montant HT après revue"
                    className="min-h-[70px] w-full rounded-[9px] border border-line bg-white px-3 py-2 text-[13.5px] placeholder:text-ink-3 focus:border-or focus:shadow-[0_0_0_3px_rgba(201,162,39,0.14)] focus:outline-none"
                />
            </label>
        </Modal>
    );
}

/** Historique des versions dans la fiche (lot 3.3) : la plus récente en premier. */
export function VersionHistory({ document }: { document: ExplorerDocument }) {
    const { data, isLoading, isError } = useDocumentVersions(document.id);
    const [restoring, setRestoring] = useState<DocumentVersionItem | null>(null);
    const canRestore = Boolean(document.can.add_version);

    return (
        <section aria-label="Historique des versions" className="mx-4 mb-4">
            <h3 className="mb-2 border-t border-line-soft pt-3 text-[10.5px] font-bold tracking-[1.2px] text-ink-3 uppercase">Historique des versions</h3>
            {isLoading && <p className="text-[12.5px] text-ink-3">Chargement de l'historique</p>}
            {isError && <p className="text-[12.5px] text-danger">L'historique n'a pas pu être chargé.</p>}
            <ol className="flex flex-col gap-2">
                {data?.map((version) => (
                    <li key={version.id} className="flex items-start gap-2.5 text-[12.5px]">
                        <span
                            className={`mt-px inline-flex h-[20px] min-w-[30px] shrink-0 items-center justify-center rounded-[5px] px-1 text-[11px] font-bold ${version.current ? 'bg-or text-ebene' : 'bg-sable text-or-brun'}`}
                        >
                            v{version.number}
                        </span>
                        <span className="min-w-0 flex-1">
                            <span className="block text-ink">
                                <b className="font-semibold">{version.uploader ?? 'Compte supprimé'}</b>
                                {version.note ? ` : ${version.note}` : ' : dépôt initial'}
                            </span>
                            <span className="block text-[11px] text-ink-3">
                                {formatDateTime(version.created_at)} · {version.extension.toUpperCase()} · {formatSize(version.size_bytes)}
                                {version.current ? ' · version courante' : ''}
                            </span>
                        </span>
                        {canRestore && !version.current && (
                            <button
                                type="button"
                                onClick={() => setRestoring(version)}
                                aria-label={`Restaurer la version v${version.number}`}
                                title={`Restaurer la version v${version.number}`}
                                className="inline-flex size-[26px] shrink-0 items-center justify-center rounded-[7px] text-ink-3 hover:bg-sable hover:text-or-brun"
                            >
                                <History aria-hidden="true" className="size-3.5" />
                            </button>
                        )}
                        {document.can.download && (
                            <a
                                href={versionDownloadUrl(document.id, version.id)}
                                aria-label={`Télécharger la version v${version.number}`}
                                title={`Télécharger la version v${version.number}`}
                                className="inline-flex size-[26px] shrink-0 items-center justify-center rounded-[7px] text-ink-3 hover:bg-sable hover:text-or-brun"
                            >
                                <Download aria-hidden="true" className="size-3.5" />
                            </a>
                        )}
                    </li>
                ))}
            </ol>
            <RestoreVersionDialog document={document} version={restoring} onClose={() => setRestoring(null)} />
        </section>
    );
}

/**
 * Restauration d'une ancienne version (étape 2, décision B3) : elle devient une nouvelle version,
 * l'historique reste intact. Commentaire facultatif, ajouté à la note automatique.
 */
function RestoreVersionDialog({ document, version, onClose }: { document: ExplorerDocument; version: DocumentVersionItem | null; onClose: () => void }) {
    const toast = useToast();
    const restore = useRestoreVersion();
    const [comment, setComment] = useState('');
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        setComment('');
        setError(null);
    }, [version]);

    const submit = () =>
        version &&
        restore.mutate(
            { id: document.id, versionId: version.id, comment },
            {
                onSuccess: (result) => {
                    toast({ tone: 'success', title: result.message, message: result.document.name });
                    onClose();
                },
                onError: (failure) => {
                    const fields = serverFieldErrors(failure);
                    setError(fields ? Object.values(fields)[0]! : apiErrorMessage(failure));
                },
            },
        );

    return (
        <Modal
            open={version !== null}
            onClose={onClose}
            icon={History}
            title={`Restaurer la version v${version?.number ?? ''}`}
            subtitle={document.name}
            footer={
                <>
                    <Button variant="secondary" onClick={onClose} disabled={restore.isPending}>
                        Annuler
                    </Button>
                    <Button onClick={submit} loading={restore.isPending} data-autofocus>
                        Restaurer
                    </Button>
                </>
            }
        >
            {error && <FormAlert tone="error">{error}</FormAlert>}
            <p className="text-[13.5px] leading-relaxed text-ink-2">
                Le contenu de la version v{version?.number} devient une nouvelle version ; les versions existantes restent dans l'historique. Un document validé ou rejeté repasse en attente de validation.
            </p>
            <label className="mt-3 block">
                <span className="mb-[5px] block text-xs font-semibold text-ink-2">Commentaire (facultatif)</span>
                <textarea
                    value={comment}
                    maxLength={300}
                    onChange={(event) => setComment(event.target.value)}
                    placeholder="ex. Retour au relevé initial après erreur de dépôt"
                    className="min-h-[64px] w-full rounded-[9px] border border-line bg-white px-3 py-2 text-[13.5px] placeholder:text-ink-3 focus:border-or focus:outline-none"
                />
            </label>
        </Modal>
    );
}
