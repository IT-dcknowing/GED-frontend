import { Archive, CircleCheck, Clock, Layers, Lock, LockOpen, ShieldCheck, Undo2, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import type { ArchiveAction, ArchiveExercise } from '@/api/archives';
import { apiErrorMessage } from '@/api/client';
import { FormAlert } from '@/components/form/FormAlert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { ConfirmArchiveDialog, ReasonDialog, type ReasonKind } from '@/features/archives/ArchiveDialogs';
import { useArchiveAction, useArchives } from '@/features/archives/useArchives';
import { formatDate } from '@/lib/format';

const th = 'border-b border-line bg-linear-to-b from-[#fffefa] to-naturel px-3 py-2.5 text-left text-[10.5px] font-bold tracking-[1.2px] whitespace-nowrap text-ink-3 uppercase';

function Card({ icon, title, badge, children }: { icon: ReactNode; title: string; badge: ReactNode; children: ReactNode }) {
    return (
        <section aria-label={title} className="mb-4 rounded-xl border border-line-soft bg-white shadow-[0_1px_2px_rgba(26,26,26,0.05),0_2px_8px_-4px_rgba(26,26,26,0.08)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft px-4 py-3">
                <h2 className="flex items-center gap-2 text-[14.5px] font-bold">
                    {icon}
                    {title}
                </h2>
                {badge}
            </div>
            <div className="overflow-x-auto">{children}</div>
        </section>
    );
}

function ClientCell({ exercise }: { exercise: ArchiveExercise }) {
    return (
        <td className="px-3 py-2.5">
            <span className="block font-semibold text-ink">{exercise.client?.name ?? ''}</span>
            <span className="block text-[11.5px] text-ink-3">{exercise.client?.code ?? ''}</span>
        </td>
    );
}

function Empty({ colSpan, title, text }: { colSpan: number; title: string; text: string }) {
    return (
        <tr>
            <td colSpan={colSpan} className="px-6 py-10 text-center">
                <span className="mx-auto mb-2 flex size-14 items-center justify-center rounded-[16px] border border-dashed border-contour bg-linear-135 from-sable to-naturel text-or">
                    <Archive aria-hidden="true" className="size-6" />
                </span>
                <p className="text-[14.5px] font-bold">{title}</p>
                <p className="mx-auto max-w-[460px] text-[12.5px] text-ink-2">{text}</p>
            </td>
        </tr>
    );
}

/**
 * Archives (maquette : vArchives) : archivage contrôlé, jamais automatique. Proposition, puis
 * confirmation par un autre compte habilité ; lecture seule ; réouverture exceptionnelle motivée.
 */
export function ArchivesPage() {
    const toast = useToast();
    const archives = useArchives();
    const action = useArchiveAction();
    const [confirming, setConfirming] = useState<ArchiveExercise | null>(null);
    const [reasonFor, setReasonFor] = useState<{ kind: ReasonKind; exercise: ArchiveExercise } | null>(null);
    const [dialogError, setDialogError] = useState<string | null>(null);
    const [pageError, setPageError] = useState<string | null>(null);

    const run = (exercise: ArchiveExercise, kind: ArchiveAction, reason?: string, close?: () => void) => {
        setDialogError(null);
        setPageError(null);
        action.mutate(
            { id: exercise.id, action: kind, reason },
            {
                onSuccess: (result) => {
                    close?.();
                    toast({ tone: 'success', title: result.message, message: `Exercice ${exercise.year} · ${exercise.client?.name ?? ''}` });
                },
                onError: (error) => (close ? setDialogError(apiErrorMessage(error)) : setPageError(apiErrorMessage(error))),
            },
        );
    };

    const data = archives.data;
    const pending = (id: number) => action.isPending && action.variables?.id === id;

    return (
        <div>
            <div className="mb-[18px]">
                <h1 className="text-[21px] font-extrabold tracking-[-0.2px]">Archives</h1>
                <p className="mt-[3px] max-w-[720px] text-[13px] text-ink-2">
                    Archivage contrôlé : proposition, confirmation manuelle par un autre compte habilité, lecture seule et réouverture exceptionnelle motivée.
                </p>
            </div>

            <div className="mb-3.5 flex gap-2 rounded-xl border border-contour/60 bg-sable px-3.5 py-2.5 text-[12.5px] text-ink-2">
                <ShieldCheck aria-hidden="true" className="mt-px size-4 shrink-0 text-or-brun" />
                <span>
                    <strong className="font-semibold text-ebene">L'archivage n'est jamais automatique.</strong> Il ne se déclenche qu'après une proposition puis une confirmation
                    explicite par un autre utilisateur autorisé. Un exercice qui contient des documents non finalisés ne peut pas être proposé. Après confirmation, le
                    dossier reste en lecture seule (RG-11).
                </span>
            </div>

            {pageError && <FormAlert tone="error">{pageError}</FormAlert>}
            {archives.isError && <FormAlert tone="error">{apiErrorMessage(archives.error)}</FormAlert>}
            {archives.isPending && (
                <p className="px-4 py-10 text-center text-sm text-ink-3" role="status">
                    Chargement des archives
                </p>
            )}

            {data && (
                <>
                    <Card
                        icon={<Layers aria-hidden="true" className="size-4 text-or-brun" />}
                        title="Exercices clôturés, candidats à l'archivage"
                        badge={<Badge tone="sable">{`${data.candidates.length} exercice${data.candidates.length > 1 ? 's' : ''}`}</Badge>}
                    >
                        <table className="w-full border-collapse text-[13px]">
                            <thead>
                                <tr>
                                    <th scope="col" className={th}>Client</th>
                                    <th scope="col" className={th}>Exercice</th>
                                    <th scope="col" className={`${th} text-right`}>Documents</th>
                                    <th scope="col" className={`${th} hidden md:table-cell`}>Clôturé le</th>
                                    <th scope="col" className={th}>Proposition d'archivage</th>
                                    <th scope="col" className={th}><span className="sr-only">Actions</span></th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.candidates.length === 0 && (
                                    <Empty colSpan={6} title="Aucun exercice clôturé" text="Aucun exercice clôturé dans votre périmètre n'attend de proposition d'archivage." />
                                )}
                                {data.candidates.map((e) => (
                                    <tr key={e.id} className="border-b border-line-soft last:border-b-0">
                                        <ClientCell exercise={e} />
                                        <td className="px-3 py-2.5 font-bold">{e.year}</td>
                                        <td className="px-3 py-2.5 text-right tabular-nums">
                                            {e.documents}
                                            {e.unfinished > 0 && <span className="block text-[11.5px] text-danger">{e.unfinished} non finalisé(s)</span>}
                                        </td>
                                        <td className="hidden px-3 py-2.5 whitespace-nowrap text-ink-2 md:table-cell">{formatDate(e.closed_on)}</td>
                                        <td className="px-3 py-2.5">
                                            {e.proposal ? (
                                                <Badge tone="gold" icon={<Clock aria-hidden="true" className="size-3" />}>
                                                    {`En attente, ${e.proposal.by ?? 'compte supprimé'}, ${formatDate(e.proposal.at)}`}
                                                </Badge>
                                            ) : (
                                                <Badge tone="grey">Aucune proposition</Badge>
                                            )}
                                        </td>
                                        <td className="px-3 py-2 text-right whitespace-nowrap">
                                            <span className="inline-flex flex-wrap justify-end gap-1.5">
                                                {e.can.propose && (
                                                    <Button size="sm" variant="secondary" onClick={() => run(e, 'propose')} loading={pending(e.id)} icon={<Archive aria-hidden="true" className="size-3.5" />}>
                                                        Proposer
                                                    </Button>
                                                )}
                                                {e.can.withdraw && (
                                                    <Button size="sm" variant="secondary" onClick={() => { setDialogError(null); setReasonFor({ kind: 'withdraw', exercise: e }); }} icon={<Undo2 aria-hidden="true" className="size-3.5" />}>
                                                        Retirer
                                                    </Button>
                                                )}
                                                {e.can.confirm && (
                                                    <>
                                                        <Button size="sm" variant="secondary" onClick={() => { setDialogError(null); setReasonFor({ kind: 'refuse', exercise: e }); }} icon={<X aria-hidden="true" className="size-3.5" />}>
                                                            Refuser
                                                        </Button>
                                                        <Button size="sm" onClick={() => { setDialogError(null); setConfirming(e); }} icon={<CircleCheck aria-hidden="true" className="size-3.5" />}>
                                                            Confirmer
                                                        </Button>
                                                    </>
                                                )}
                                                {e.proposal?.own && !e.can.confirm && data.can.confirm && (
                                                    <span className="self-center text-[11.5px] text-ink-3">À confirmer par un autre compte</span>
                                                )}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </Card>

                    <Card
                        icon={<Archive aria-hidden="true" className="size-4 text-or-brun" />}
                        title="Dossiers archivés, conservation contrôlée"
                        badge={<Badge tone="grey">{`${data.archived.length} exercice${data.archived.length > 1 ? 's' : ''} archivé${data.archived.length > 1 ? 's' : ''}`}</Badge>}
                    >
                        <table className="w-full border-collapse text-[13px]">
                            <thead>
                                <tr>
                                    <th scope="col" className={th}>Client</th>
                                    <th scope="col" className={th}>Exercice</th>
                                    <th scope="col" className={th}>Archivé le</th>
                                    <th scope="col" className={`${th} hidden md:table-cell`}>Par</th>
                                    <th scope="col" className={th}>État</th>
                                    <th scope="col" className={th}><span className="sr-only">Actions</span></th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.archived.length === 0 && (
                                    <Empty colSpan={6} title="Aucun dossier archivé" text="Les exercices archivés apparaîtront ici, en lecture seule." />
                                )}
                                {data.archived.map((e) => (
                                    <tr key={e.id} className="border-b border-line-soft last:border-b-0">
                                        <ClientCell exercise={e} />
                                        <td className="px-3 py-2.5 font-bold">{e.year}</td>
                                        <td className="px-3 py-2.5 whitespace-nowrap text-ink-2">{formatDate(e.archived_at)}</td>
                                        <td className="hidden px-3 py-2.5 md:table-cell">{e.archived_by ?? ''}</td>
                                        <td className="px-3 py-2.5">
                                            <Badge tone="grey" icon={<Lock aria-hidden="true" className="size-3" />}>
                                                Lecture seule
                                            </Badge>
                                        </td>
                                        <td className="px-3 py-2 text-right">
                                            {e.can.reopen && (
                                                <Button size="sm" variant="secondary" onClick={() => { setDialogError(null); setReasonFor({ kind: 'reopen', exercise: e }); }} icon={<LockOpen aria-hidden="true" className="size-3.5" />}>
                                                    Rouvrir
                                                </Button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </Card>
                </>
            )}

            <ConfirmArchiveDialog
                exercise={confirming}
                loading={action.isPending}
                error={dialogError}
                onClose={() => setConfirming(null)}
                onConfirm={() => confirming && run(confirming, 'confirm', undefined, () => setConfirming(null))}
            />
            <ReasonDialog
                kind={reasonFor?.kind ?? 'withdraw'}
                exercise={reasonFor?.exercise ?? null}
                loading={action.isPending}
                error={dialogError}
                onClose={() => setReasonFor(null)}
                onConfirm={(reason) => reasonFor && run(reasonFor.exercise, reasonFor.kind, reason, () => setReasonFor(null))}
            />
        </div>
    );
}
