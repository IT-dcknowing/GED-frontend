import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Share2, X } from 'lucide-react';
import { useEffect, useState } from 'react';

import { apiErrorMessage } from '@/api/client';
import type { ExplorerDocument } from '@/api/explorer';
import { listDocumentShares, revokeShare, shareDocument } from '@/api/shares';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { RecipientPicker } from '@/features/explorer/RecipientPicker';
import { formatDateTime } from '@/lib/format';

/**
 * Partage d'un document déjà déposé (série 2, point 6.1) : collaborateurs de l'organisation, en
 * consultation seule. Le partage ne transmet pas le document pour validation.
 */
export function ShareDialog({ document, onClose }: { document: ExplorerDocument | null; onClose: () => void }) {
    const toast = useToast();
    const client = useQueryClient();
    const [picked, setPicked] = useState<number[]>([]);
    const [error, setError] = useState<string | null>(null);
    const id = document?.id ?? 0;
    const key = ['shares', 'document', id];

    useEffect(() => {
        setPicked([]);
        setError(null);
    }, [id]);

    const shares = useQuery({ queryKey: key, queryFn: () => listDocumentShares(id), enabled: document !== null });

    const add = useMutation({
        mutationFn: () => shareDocument(id, picked),
        onSuccess: (message) => {
            setPicked([]);
            setError(null);
            void client.invalidateQueries({ queryKey: key });
            toast({ tone: 'success', title: 'Document partagé', message });
        },
        onError: (e) => setError(apiErrorMessage(e)),
    });

    const remove = useMutation({
        mutationFn: (userId: number) => revokeShare(id, userId),
        onSuccess: (message) => {
            void client.invalidateQueries({ queryKey: key });
            toast({ tone: 'success', title: message });
        },
        onError: (e) => setError(apiErrorMessage(e)),
    });

    const current = shares.data ?? [];

    return (
        <Modal
            open={document !== null}
            onClose={onClose}
            icon={Share2}
            title="Partager le document"
            subtitle={document?.name}
            footer={
                <>
                    <Button variant="secondary" onClick={onClose}>
                        Fermer
                    </Button>
                    <Button onClick={() => add.mutate()} disabled={picked.length === 0} loading={add.isPending}>
                        Partager
                    </Button>
                </>
            }
        >
            <div className="grid gap-4">
                <p className="rounded-lg border border-line-soft bg-naturel px-3 py-2 text-[12.5px] text-ink-2">
                    Les collaborateurs choisis pourront <strong>consulter</strong> le document (fiche, aperçu, téléchargement selon leur profil). Ils ne pourront ni le modifier, ni le
                    déplacer, ni le valider : la validation suit toujours le circuit du type de document.
                </p>

                <section aria-label="Ajouter des collaborateurs" className="grid gap-2">
                    <h3 className="text-[12.5px] font-bold text-ebene">Ajouter des collaborateurs</h3>
                    <RecipientPicker value={picked} onChange={setPicked} enabled={document !== null} exclude={current.map((s) => s.id)} />
                </section>

                {error && (
                    <p role="alert" className="rounded-lg border border-danger/25 bg-danger-bg px-3 py-2 text-[12.5px] text-danger">
                        {error}
                    </p>
                )}

                <section aria-label="Déjà partagé avec" className="grid gap-2">
                    <h3 className="text-[12.5px] font-bold text-ebene">Déjà partagé avec</h3>
                    {shares.isPending && <p className="text-[12.5px] text-ink-3">Chargement…</p>}
                    {shares.isError && <p className="text-[12.5px] text-danger">{apiErrorMessage(shares.error)}</p>}
                    {shares.data && current.length === 0 && <p className="text-[12.5px] text-ink-3">Ce document n’est partagé avec personne.</p>}
                    {current.length > 0 && (
                        <ul className="rounded-[9px] border border-line-soft">
                            {current.map((s) => (
                                <li key={s.id} className="flex items-center gap-2 border-b border-line-soft px-3 py-2 text-[13px] last:border-b-0">
                                    <span className="min-w-0 flex-1">
                                        <span className="font-semibold text-ink">{s.name}</span>
                                        <span className="block truncate text-[11.5px] text-ink-3">
                                            {[s.department, s.role].filter(Boolean).join(' · ')}
                                            {s.shared_by ? ` — partagé par ${s.shared_by}, le ${formatDateTime(s.shared_at)}` : ''}
                                        </span>
                                    </span>
                                    <button
                                        type="button"
                                        aria-label={`Retirer le partage avec ${s.name}`}
                                        disabled={remove.isPending}
                                        onClick={() => remove.mutate(s.id)}
                                        className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-ink-3 hover:bg-danger-bg hover:text-danger disabled:opacity-50"
                                    >
                                        <X aria-hidden="true" className="size-3.5" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </Modal>
    );
}
