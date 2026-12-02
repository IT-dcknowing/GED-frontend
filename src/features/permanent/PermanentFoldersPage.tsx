import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { FolderOpen, Info, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { apiErrorMessage } from '@/api/client';
import { listPermanentFolders, type PermanentFilters } from '@/api/permanent';
import { FormAlert } from '@/components/form/FormAlert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Pagination } from '@/components/ui/Pagination';
import { formatDateTime } from '@/lib/format';

const th = 'border-b border-line bg-linear-to-b from-[#fffefa] to-naturel px-3 py-2.5 text-left text-[10.5px] font-bold tracking-[1.2px] whitespace-nowrap text-ink-3 uppercase';

/**
 * Dossiers permanents (maquette : vPermanent) : informations stables du client (RG-05), mises à
 * jour plutôt que recréées chaque année. Une rubrique vide est grisée.
 */
export function PermanentFoldersPage() {
    const [searchInput, setSearchInput] = useState('');
    const [filters, setFilters] = useState<PermanentFilters>({ search: '', inactive: false, page: 1 });
    const list = useQuery({ queryKey: ['permanent-folders', filters], queryFn: () => listPermanentFolders(filters), placeholderData: keepPreviousData });

    useEffect(() => {
        const timer = setTimeout(() => setFilters((c) => (c.search === searchInput.trim() ? c : { ...c, search: searchInput.trim(), page: 1 })), 300);

        return () => clearTimeout(timer);
    }, [searchInput]);

    const rows = list.data?.data ?? [];
    const meta = list.data?.meta;

    return (
        <div>
            <div className="mb-[18px] flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h1 className="text-[21px] font-extrabold tracking-[-0.2px]">Dossiers permanents</h1>
                    <p className="mt-[3px] max-w-[720px] text-[13px] text-ink-2">
                        Informations stables du client (RG-05) : le dossier 00_PERMANENT évolue rarement et est mis à jour, jamais recréé chaque année.
                    </p>
                </div>
                {meta && <Badge tone="sable">{`${meta.total} client${meta.total > 1 ? 's' : ''}`}</Badge>}
            </div>

            <div className="mb-3.5 flex gap-2 rounded-xl border border-contour/60 bg-sable px-3.5 py-2.5 text-[12.5px] text-ink-2">
                <Info aria-hidden="true" className="mt-px size-4 shrink-0 text-or-brun" />
                <span>
                    <strong className="font-semibold text-ebene">Contenu normalisé :</strong> 01 Juridique (statuts, RCCM, DFE, PV d'AG) · 02 Fiscal (régime, NCC, attestations) ·
                    03 Social (CNPS) · 04 Comptable · 05 Banques · 06 Relation cabinet (lettre de mission, KYC, honoraires, correspondance). Une rubrique sans document est grisée.
                </span>
            </div>

            <section aria-label="Dossiers permanents des clients" className="rounded-xl border border-line-soft bg-white shadow-[0_1px_2px_rgba(26,26,26,0.05),0_2px_8px_-4px_rgba(26,26,26,0.08)]">
                <div className="flex flex-wrap items-center gap-3 border-b border-line-soft px-3.5 py-3">
                    <div className="relative min-w-[220px] flex-1">
                        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-[11px] size-[14px] -translate-y-1/2 text-ink-3" />
                        <input
                            type="search"
                            value={searchInput}
                            onChange={(event) => setSearchInput(event.target.value)}
                            placeholder="Rechercher un client (nom, code)"
                            aria-label="Rechercher un client"
                            className="h-[38px] w-full rounded-[9px] border border-line bg-white pr-3 pl-[34px] text-[13.5px] placeholder:text-ink-3 focus:border-or focus:shadow-[0_0_0_3px_rgba(201,162,39,0.14)] focus:outline-none"
                        />
                    </div>
                    <label className="flex items-center gap-2 text-[13px] text-ink-2">
                        <input type="checkbox" className="accent-or" checked={filters.inactive} onChange={(event) => setFilters((c) => ({ ...c, inactive: event.target.checked, page: 1 }))} />
                        Inclure les clients inactifs
                    </label>
                </div>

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
                        Chargement des dossiers permanents
                    </p>
                )}
                {list.data && rows.length === 0 && (
                    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                        <span className="mb-2 flex size-16 items-center justify-center rounded-[18px] border border-dashed border-contour bg-linear-135 from-sable to-naturel text-or">
                            <FolderOpen aria-hidden="true" className="size-7" />
                        </span>
                        <h2 className="text-[15px] font-bold">Aucun client</h2>
                        <p className="max-w-[440px] text-[12.5px] text-ink-2">
                            {filters.search ? 'Aucun client ne correspond à votre recherche.' : 'Aucun client actif dans votre périmètre.'}
                        </p>
                    </div>
                )}

                {rows.length > 0 && (
                    <>
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-[13px]">
                                <thead>
                                    <tr>
                                        <th scope="col" className={th}>Code</th>
                                        <th scope="col" className={th}>Client</th>
                                        <th scope="col" className={`${th} hidden lg:table-cell`}>Rubriques</th>
                                        <th scope="col" className={`${th} text-right`}>Documents</th>
                                        <th scope="col" className={`${th} hidden md:table-cell`}>Dernière mise à jour</th>
                                        <th scope="col" className={th}><span className="sr-only">Action</span></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((row) => (
                                        <tr key={row.client.id} className="border-b border-line-soft last:border-b-0 hover:bg-sable/40">
                                            <td className="px-3 py-2.5">
                                                <span className="inline-flex h-6 items-center rounded-md bg-ebene px-2 font-mono text-[11.5px] font-semibold whitespace-nowrap text-or-clair">{row.client.code}</span>
                                            </td>
                                            <td className="px-3 py-2.5">
                                                <span className="block font-semibold text-ink">{row.client.name}</span>
                                                {!row.client.is_active && <span className="block text-[11.5px] text-ink-3">Client inactif</span>}
                                            </td>
                                            <td className="hidden px-3 py-2.5 lg:table-cell">
                                                <span className="flex flex-wrap gap-1.5">
                                                    {row.rubrics.map((r) => (
                                                        <span
                                                            key={r.id}
                                                            title={`${r.documents} document${r.documents > 1 ? 's' : ''}`}
                                                            className={`inline-flex h-6 items-center gap-1.5 rounded-md border px-2 text-[11.5px] font-semibold whitespace-nowrap ${r.documents > 0 ? 'border-contour/55 bg-sable text-or-brun' : 'border-transparent bg-[#f4f1ea] text-[#a39d8f]'}`}
                                                        >
                                                            {[r.code, r.name].filter(Boolean).join(' ')}
                                                            <span className="tabular-nums">{r.documents}</span>
                                                        </span>
                                                    ))}
                                                </span>
                                            </td>
                                            <td className="px-3 py-2.5 text-right tabular-nums">{row.documents}</td>
                                            <td className="hidden px-3 py-2.5 whitespace-nowrap text-ink-2 md:table-cell">{row.last_update ? formatDateTime(row.last_update) : '—'}</td>
                                            <td className="px-3 py-2 text-right">
                                                {row.folder_id && (
                                                    <Link
                                                        to={`/explorateur?client=${row.client.id}&folder=${row.folder_id}`}
                                                        className="inline-flex h-[30px] items-center gap-[7px] rounded-lg border border-line bg-white px-2.5 text-xs font-semibold text-ink hover:bg-sable"
                                                    >
                                                        <FolderOpen aria-hidden="true" className="size-3.5" /> Ouvrir
                                                        <span className="sr-only"> le dossier permanent de {row.client.name}</span>
                                                    </Link>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        {meta && (
                            <Pagination
                                page={meta.current_page}
                                lastPage={meta.last_page}
                                total={meta.total}
                                from={meta.from}
                                to={meta.to}
                                itemsLabel="clients"
                                onPageChange={(page) => setFilters((c) => ({ ...c, page }))}
                            />
                        )}
                    </>
                )}
            </section>
        </div>
    );
}
