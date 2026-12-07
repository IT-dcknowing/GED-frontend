import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Download, Eye, Inbox, Share2 } from 'lucide-react';
import { useState } from 'react';

import { apiErrorMessage } from '@/api/client';
import { downloadUrl, type ExplorerDocument } from '@/api/explorer';
import { listSharedWithMe } from '@/api/shares';
import { FormAlert } from '@/components/form/FormAlert';
import { Button } from '@/components/ui/Button';
import { Pagination } from '@/components/ui/Pagination';
import { DocumentViewer } from '@/features/explorer/DocumentViewer';
import { FileBadge } from '@/features/explorer/DocumentsTable';
import { StatusBadge } from '@/features/validations/StatusBadge';
import { formatDateTime } from '@/lib/format';

const th = 'border-b border-line bg-linear-to-b from-[#fffefa] to-naturel px-3 py-2.5 text-left text-[10.5px] font-bold tracking-[1.2px] whitespace-nowrap text-ink-3 uppercase';

/**
 * Partagés avec moi (série 2, point 6.1) : documents qu'un collaborateur a partagés nommément avec le
 * compte, en consultation seule (aperçu et téléchargement selon le profil). Le dossier d'origine
 * n'est pas ouvert pour autant.
 */
export function SharedPage() {
    const [page, setPage] = useState(1);
    const [viewing, setViewing] = useState<ExplorerDocument | null>(null);
    const list = useQuery({ queryKey: ['shares', 'mine', page], queryFn: () => listSharedWithMe(page), placeholderData: keepPreviousData });
    const rows = list.data?.data ?? [];
    const meta = list.data?.meta;

    return (
        <div>
            <div className="mb-[18px]">
                <h1 className="text-[21px] font-extrabold tracking-[-0.2px]">Partagés avec moi</h1>
                <p className="mt-[3px] max-w-[680px] text-[13px] text-ink-2">
                    Documents que des collaborateurs ont partagés avec vous, en consultation seule. Un partage ne vous demande aucune validation.
                </p>
            </div>

            <section aria-label="Documents partagés" className="rounded-xl border border-line-soft bg-white shadow-[0_1px_2px_rgba(26,26,26,0.05),0_2px_8px_-4px_rgba(26,26,26,0.08)]">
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
                        <h2 className="text-[15px] font-bold">Aucun document partagé avec vous</h2>
                        <p className="max-w-[440px] text-[12.5px] text-ink-2">Quand un collaborateur partagera un document avec vous, il apparaîtra ici.</p>
                    </div>
                )}
                {rows.length > 0 && (
                    <>
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-[13px]">
                                <thead>
                                    <tr>
                                        <th scope="col" className={th}>Document</th>
                                        <th scope="col" className={`${th} hidden md:table-cell`}>Client ou espace</th>
                                        <th scope="col" className={th}>Partagé par</th>
                                        <th scope="col" className={`${th} hidden lg:table-cell`}>Statut</th>
                                        <th scope="col" className={th}><span className="sr-only">Actions</span></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map(({ document: doc, shared_by, shared_at }) => (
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
                                            <td className="hidden px-3 py-2.5 text-ink-2 md:table-cell">{doc.client?.name ?? 'Espace interne'}</td>
                                            <td className="px-3 py-2.5">
                                                <span className="block font-semibold text-ink">{shared_by ?? ''}</span>
                                                <span className="block text-[11.5px] text-ink-3">{formatDateTime(shared_at)}</span>
                                            </td>
                                            <td className="hidden px-3 py-2.5 lg:table-cell">
                                                <StatusBadge document={doc} />
                                            </td>
                                            <td className="px-3 py-2 text-right whitespace-nowrap">
                                                <Button size="sm" variant="secondary" onClick={() => setViewing(doc)} icon={<Eye aria-hidden="true" className="size-3.5" />}>
                                                    Ouvrir<span className="sr-only"> {doc.name}</span>
                                                </Button>
                                                {doc.can.download && (
                                                    <a
                                                        href={downloadUrl(doc.id)}
                                                        aria-label={`Télécharger ${doc.name}`}
                                                        className="ml-1.5 inline-flex size-[30px] items-center justify-center rounded-[7px] text-ink-3 align-middle hover:bg-sable hover:text-or-brun"
                                                    >
                                                        <Download aria-hidden="true" className="size-3.5" />
                                                    </a>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        {meta && <Pagination page={meta.current_page} lastPage={meta.last_page} total={meta.total} from={meta.from} to={meta.to} itemsLabel="documents" onPageChange={setPage} />}
                    </>
                )}
            </section>
            <p className="mt-3 flex items-center gap-1.5 text-[12px] text-ink-3">
                <Share2 aria-hidden="true" className="size-3.5" /> Les partages sont enregistrés dans le journal d'activité.
            </p>

            {viewing && <DocumentViewer document={viewing} onClose={() => setViewing(null)} />}
        </div>
    );
}
