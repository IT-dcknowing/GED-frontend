import { CircleAlert, Eye, Inbox, Info, Stamp } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { apiErrorMessage } from '@/api/client';
import type { ExplorerDocument } from '@/api/explorer';
import type { BlockedDocuments, ValidationTab } from '@/api/validations';
import { FormAlert } from '@/components/form/FormAlert';
import { Button } from '@/components/ui/Button';
import { Pagination } from '@/components/ui/Pagination';
import { FileBadge } from '@/features/explorer/DocumentsTable';
import { ReviewDialog } from '@/features/validations/ReviewDialog';
import { StatusBadge } from '@/features/validations/StatusBadge';
import { useValidationList } from '@/features/validations/useValidations';
import { formatDateTime } from '@/lib/format';

const TAB_LABELS: Record<ValidationTab, { validator: string; depositor: string }> = {
    mes: { validator: 'À suivre', depositor: 'À suivre' },
    attente: { validator: 'En attente', depositor: 'En attente' },
    verification: { validator: 'En cours de vérification', depositor: 'En vérification' },
    valide: { validator: 'Validés', depositor: 'Validés' },
    correction: { validator: 'À corriger', depositor: 'À corriger' },
    rejete: { validator: 'Rejetés', depositor: 'Rejetés' },
    brouillon: { validator: 'Mes brouillons', depositor: 'Brouillons' },
};

const th = 'border-b border-line bg-linear-to-b from-[#fffefa] to-naturel px-3 py-2.5 text-left text-[10.5px] font-bold tracking-[1.2px] whitespace-nowrap text-ink-3 uppercase';

/**
 * Validations (maquette : vValidations). Un valideur voit les documents de son périmètre ;
 * les autres comptes suivent leurs propres dépôts (« Mes dépôts et validations »).
 */
export function ValidationsPage() {
    const [tab, setTab] = useState<ValidationTab | null>(null);
    const [page, setPage] = useState(1);
    const [reviewing, setReviewing] = useState<ExplorerDocument | null>(null);
    const list = useValidationList(tab, page);

    const meta = list.data?.meta;
    const rows = list.data?.data ?? [];
    const validator = meta?.mode === 'validator';
    const current = tab ?? meta?.tab ?? null;
    const tabs = meta ? (Object.keys(meta.counts) as ValidationTab[]) : [];

    return (
        <div>
            <div className="mb-[18px]">
                <h1 className="text-[21px] font-extrabold tracking-[-0.2px]">{meta && !validator ? 'Mes dépôts et validations' : 'Validations'}</h1>
                <p className="mt-[3px] max-w-[680px] text-[13px] text-ink-2">
                    {meta && !validator
                        ? 'Suivi de vos documents déposés et de leur cycle de vie.'
                        : 'Documents à examiner dans votre périmètre : approbation ou rejet motivé.'}
                </p>
            </div>

            {meta && (
                <div className={`mb-3.5 flex gap-2 rounded-xl border px-3.5 py-2.5 text-[12.5px] text-ink-2 ${validator ? 'border-contour/60 bg-sable' : 'border-line-soft bg-naturel'}`}>
                    {validator ? <Stamp aria-hidden="true" className="mt-px size-4 shrink-0 text-or-brun" /> : <Info aria-hidden="true" className="mt-px size-4 shrink-0 text-ink-3" />}
                    <span>
                        {validator ? (
                            <>
                                <strong className="font-semibold text-ebene">Circuit :</strong> chaque type suit son circuit, étape par étape. À chaque étape : approuver, demander une correction ou
                                rejeter (motif obligatoire). Chaque décision est historisée avec son auteur et sa date. Personne ne valide son propre dépôt.
                            </>
                        ) : (
                            <>
                                <strong className="font-semibold text-ebene">Suivi de vos dépôts.</strong> Vous n'avez pas le droit de valider : cette vue vous permet de suivre vos soumissions, de
                                soumettre vos brouillons et de corriger un document à corriger ou rejeté.
                            </>
                        )}
                    </span>
                </div>
            )}

            {meta?.blocked && meta.blocked.count > 0 && <BlockedNotice blocked={meta.blocked} />}

            {meta && (
                <div role="tablist" aria-label="États des documents" className="mb-3.5 flex flex-wrap border-b border-line">
                    {tabs.map((key) => (
                        <button
                            key={key}
                            type="button"
                            role="tab"
                            aria-selected={current === key}
                            onClick={() => {
                                setTab(key);
                                setPage(1);
                            }}
                            className={`-mb-px flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-[13px] font-semibold whitespace-nowrap transition-colors ${current === key ? 'border-or text-ebene' : 'border-transparent text-ink-3 hover:text-ink'}`}
                        >
                            {TAB_LABELS[key][validator ? 'validator' : 'depositor']}
                            <span className={`rounded-full px-[7px] py-px text-[11px] tabular-nums ${current === key ? 'bg-ebene text-or-clair' : 'bg-[#f1ede2] text-[#5f5949]'}`}>
                                {meta.counts[key] ?? 0}
                            </span>
                        </button>
                    ))}
                </div>
            )}

            <section
                aria-label="Documents"
                className="rounded-xl border border-line-soft bg-white shadow-[0_1px_2px_rgba(26,26,26,0.05),0_2px_8px_-4px_rgba(26,26,26,0.08)]"
            >
                {list.isError && (
                    <div className="p-4">
                        <FormAlert tone="error">{apiErrorMessage(list.error)}</FormAlert>
                        <Button variant="secondary" onClick={() => void list.refetch()}>
                            Réessayer
                        </Button>
                    </div>
                )}

                {list.isPending && (
                    <p className="px-4 py-10 text-center text-sm text-ink-3" role="status">
                        Chargement des documents
                    </p>
                )}

                {list.data && rows.length === 0 && (
                    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                        <span className="mb-2 flex size-16 items-center justify-center rounded-[18px] border border-dashed border-contour bg-linear-135 from-sable to-naturel text-or">
                            <Inbox aria-hidden="true" className="size-7" />
                        </span>
                        <h2 className="text-[15px] font-bold">{current === 'rejete' ? 'Aucun document rejeté' : current === 'correction' ? 'Aucun document à corriger' : 'Aucun document à afficher'}</h2>
                        <p className="max-w-[440px] text-[12.5px] text-ink-2">
                            {validator
                                ? 'Aucun document dans cet état dans votre périmètre.'
                                : "Aucun document dans cet état pour vos dépôts. Déposez un document depuis l'explorateur pour le suivre ici."}
                        </p>
                    </div>
                )}

                {rows.length > 0 && (
                    <>
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-[13px]">
                                <thead>
                                    <tr>
                                        <th scope="col" className={th}>Document</th>
                                        <th scope="col" className={th}>Client ou espace</th>
                                        <th scope="col" className={`${th} hidden lg:table-cell`}>Département</th>
                                        <th scope="col" className={`${th} hidden md:table-cell`}>Déposant</th>
                                        <th scope="col" className={`${th} hidden md:table-cell`}>Dépôt</th>
                                        <th scope="col" className={th}>Statut</th>
                                        <th scope="col" className={th}><span className="sr-only">Action</span></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((doc) => (
                                        <tr key={doc.id} className="border-b border-line-soft last:border-b-0 hover:bg-sable/40">
                                            <td className="max-w-[380px] px-3 py-2.5">
                                                <span className="flex min-w-0 items-center gap-2.5">
                                                    <FileBadge extension={doc.file?.extension ?? 'pdf'} />
                                                    <span className="min-w-0">
                                                        <b className="block truncate font-semibold text-ink">{doc.label}</b>
                                                        <span className="block truncate font-mono text-[11px] text-ink-3" title={doc.name}>
                                                            {doc.name}
                                                        </span>
                                                    </span>
                                                </span>
                                            </td>
                                            <td className="px-3 py-2.5">
                                                {doc.client ? (
                                                    <>
                                                        <span className="block font-semibold text-ink">{doc.client.name}</span>
                                                        <span className="block text-[11.5px] text-ink-3">{doc.client.code}</span>
                                                    </>
                                                ) : (
                                                    <span className="text-ink-2">Espace Cabinet</span>
                                                )}
                                            </td>
                                            <td className="hidden px-3 py-2.5 text-ink-2 lg:table-cell">{doc.client?.departments?.join(', ') ?? ''}</td>
                                            <td className="hidden px-3 py-2.5 md:table-cell">{doc.depositor ?? ''}</td>
                                            <td className="hidden px-3 py-2.5 whitespace-nowrap tabular-nums text-ink-2 md:table-cell">
                                                {formatDateTime(doc.validation?.submitted_at ?? doc.deposited_at)}
                                            </td>
                                            <td className="px-3 py-2.5">
                                                <StatusBadge document={doc} />
                                                <StepHint document={doc} />
                                            </td>
                                            <td className="px-3 py-2 text-right">
                                                <Button size="sm" variant="secondary" onClick={() => setReviewing(doc)} icon={<Eye aria-hidden="true" className="size-3.5" />}>
                                                    {doc.can.validate ? 'Examiner' : 'Détails'}
                                                    <span className="sr-only"> {doc.name}</span>
                                                </Button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        {meta && (
                            <Pagination page={meta.current_page} lastPage={meta.last_page} total={meta.total} from={meta.from} to={meta.to} itemsLabel="documents" onPageChange={setPage} />
                        )}
                    </>
                )}
            </section>

            <ReviewDialog document={reviewing} onClose={() => setReviewing(null)} />
        </div>
    );
}

/**
 * Documents en attente que personne ne peut valider (déposant exclu) : signalés à l'administrateur,
 * qui doit désigner un valideur. Seuls les documents qu'il peut consulter sont nommés.
 */
function BlockedNotice({ blocked }: { blocked: BlockedDocuments }) {
    const hidden = blocked.count - blocked.documents.length;

    return (
        <section aria-label="Documents sans valideur" className="mb-3.5 flex gap-2 rounded-xl border border-danger/35 bg-danger-bg px-3.5 py-3 text-[12.5px] text-ink-2">
            <CircleAlert aria-hidden="true" className="mt-px size-4 shrink-0 text-danger" />
            <div className="min-w-0">
                <p>
                    <strong className="font-semibold text-danger">
                        {blocked.count} document{blocked.count > 1 ? 's' : ''} en attente que personne ne peut valider.
                    </strong>{' '}
                    Personne ne valide son propre dépôt, et aucun autre compte n'a le droit de valider ces documents. Créez un compte Directeur ou Responsable de département,
                    ou donnez le droit de valider à un rôle dans les habilitations.
                </p>
                {blocked.documents.length > 0 && (
                    <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
                        {blocked.documents.map((doc) => (
                            <li key={doc.id}>
                                <b className="font-semibold text-ink">{doc.label}</b>
                                {doc.depositor ? ` · déposé par ${doc.depositor}` : ''}
                                {doc.submitted_at ? ` le ${formatDateTime(doc.submitted_at)}` : ''}
                            </li>
                        ))}
                    </ul>
                )}
                {hidden > 0 && <p className="mt-1">Et {hidden} autre{hidden > 1 ? 's' : ''} dans un espace qui ne vous est pas ouvert.</p>}
                <Link to="/administration/utilisateurs" className="mt-1.5 inline-block font-semibold text-or-brun underline underline-offset-2 hover:text-ebene">
                    Gérer les utilisateurs
                </Link>
            </div>
        </section>
    );
}

/** Étape en cours d'un circuit à plusieurs étapes (« Étape 2/3 · Visa de la Direction »). */
export function StepHint({ document }: { document: ExplorerDocument }) {
    const v = document.validation;
    if (!v?.step || !['attente', 'verification'].includes(document.status)) return null;
    const total = v.steps?.length ?? 0;
    if (total < 2 && !v.step_fallback) return null;

    return (
        <span className="mt-1 block text-[11px] whitespace-nowrap text-ink-3">
            {total > 1 ? `Étape ${v.step}/${total}` : 'Étape unique'}
            {v.step_label ? ` · ${v.step_label}` : ''}
            {v.step_fallback ? ' (Direction)' : ''}
        </span>
    );
}
