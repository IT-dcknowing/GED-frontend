import { Download, History, RotateCcw } from 'lucide-react';
import { useState } from 'react';

import { apiErrorMessage } from '@/api/client';
import { EMPTY_FILTERS, journalExportUrl, type JournalEntry, type JournalFilters } from '@/api/journal';
import { FormAlert } from '@/components/form/FormAlert';
import { Select } from '@/components/form/SelectField';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Pagination } from '@/components/ui/Pagination';
import { useToast } from '@/components/ui/Toast';
import { JournalDetail } from '@/features/journal/JournalDetail';
import { useJournal, useJournalOptions } from '@/features/journal/useJournal';
import { formatDateTime } from '@/lib/format';

/** Couleur de l'action, comme la maquette (journalActionClass). */
function actionTone(entry: JournalEntry): 'green' | 'red' | 'ebene' | 'grey' {
    const key = entry.event.key;
    if (entry.result === 'failure' || /deleted|denied|locked|deactivated|revoked|failed|removed|rejected|refused/.test(key)) return 'red';
    if (/version_added|closed|reopened|archived|exported|taken_in_charge|archive.confirmed|archive.proposed/.test(key)) return 'ebene';
    if (/created|deposited|restored|activated|approved/.test(key)) return 'green';

    return 'grey';
}

const inputClass =
    'h-[38px] rounded-[9px] border border-line bg-white px-3 text-[13.5px] focus:border-or focus:shadow-[0_0_0_3px_rgba(201,162,39,0.14)] focus:outline-none';
const th = 'border-b border-line bg-linear-to-b from-[#fffefa] to-naturel px-3 py-2.5 text-left text-[10.5px] font-bold tracking-[1.2px] whitespace-nowrap text-ink-3 uppercase';

/** Journal d'activité (maquette : vJournal) : filtres, tableau, détail d'une entrée, export CSV. */
export function JournalPage() {
    const toast = useToast();
    const [filters, setFilters] = useState<JournalFilters>(EMPTY_FILTERS);
    const [selected, setSelected] = useState<JournalEntry | null>(null);
    const journal = useJournal(filters);
    const options = useJournalOptions();

    const rows = journal.data?.data ?? [];
    const meta = journal.data?.meta;
    const opts = options.data;
    const filtered = JSON.stringify({ ...filters, page: 1 }) !== JSON.stringify(EMPTY_FILTERS);
    const set = (patch: Partial<JournalFilters>) => setFilters((current) => ({ ...current, ...patch, page: 1 }));
    const invalidPeriod = filters.from !== '' && filters.to !== '' && filters.to < filters.from;
    const events = (opts?.events ?? []).filter((e) => !filters.category || e.category === filters.category);

    return (
        <div>
            <div className="mb-[18px] flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h1 className="text-[21px] font-extrabold tracking-[-0.2px]">Journal d'activité</h1>
                    <p className="mt-[3px] max-w-[680px] text-[13px] text-ink-2">
                        Traçabilité des connexions, dépôts, modifications, changements de droits, suppressions logiques et restaurations.
                    </p>
                </div>
                <a
                    href={invalidPeriod ? undefined : journalExportUrl(filters)}
                    aria-disabled={invalidPeriod || undefined}
                    onClick={() => {
                        if (invalidPeriod) return;
                        toast({
                            tone: 'success',
                            title: 'Export lancé',
                            message: `Fichier CSV des entrées filtrées (${opts?.export_limit?.toLocaleString('fr-FR') ?? '10 000'} au plus). L'export est inscrit au journal.`,
                        });
                    }}
                    className="inline-flex h-[38px] items-center gap-2 rounded-[9px] border border-line bg-white px-3.5 text-[13px] font-semibold text-ink hover:bg-sable aria-disabled:pointer-events-none aria-disabled:opacity-50"
                >
                    <Download aria-hidden="true" className="size-[15px]" /> Exporter (CSV)
                </a>
            </div>

            <section
                aria-label="Entrées du journal"
                className="rounded-xl border border-line-soft bg-white shadow-[0_1px_2px_rgba(26,26,26,0.05),0_2px_8px_-4px_rgba(26,26,26,0.08)]"
            >
                <div className="flex flex-wrap items-center gap-2.5 border-b border-line-soft px-3.5 py-3">
                    {opts && opts.companies.length > 0 && (
                        <Select aria-label="Filtrer par compagnie" className="w-full sm:w-44" value={filters.company_id} onChange={(e) => set({ company_id: e.target.value })}>
                            <option value="">Toutes compagnies</option>
                            {opts.companies.map((c) => (
                                <option key={c.id} value={String(c.id)}>
                                    {c.code} · {c.name}
                                </option>
                            ))}
                        </Select>
                    )}
                    <Select aria-label="Filtrer par utilisateur" className="w-full sm:w-44" value={filters.user_id} onChange={(e) => set({ user_id: e.target.value })}>
                        <option value="">Tous utilisateurs</option>
                        {opts?.users.map((u) => (
                            <option key={u.id} value={String(u.id)}>
                                {u.name}
                            </option>
                        ))}
                    </Select>
                    <Select aria-label="Filtrer par catégorie" className="w-full sm:w-44" value={filters.category} onChange={(e) => set({ category: e.target.value, event: '' })}>
                        <option value="">Toutes catégories</option>
                        {opts?.categories.map((c) => (
                            <option key={c.key} value={c.key}>
                                {c.label}
                            </option>
                        ))}
                    </Select>
                    <Select aria-label="Filtrer par action" className="w-full sm:w-52" value={filters.event} onChange={(e) => set({ event: e.target.value })}>
                        <option value="">Toutes actions</option>
                        {events.map((e) => (
                            <option key={e.key} value={e.key}>
                                {e.label}
                            </option>
                        ))}
                    </Select>
                    <Select aria-label="Filtrer par résultat" className="w-full sm:w-36" value={filters.result} onChange={(e) => set({ result: e.target.value })}>
                        <option value="">Tous résultats</option>
                        <option value="success">Succès</option>
                        <option value="failure">Échec</option>
                    </Select>
                    <label className="flex items-center gap-1.5 text-xs text-ink-2">
                        Du
                        <input type="date" aria-label="Période : du" className={inputClass} value={filters.from} onChange={(e) => set({ from: e.target.value })} />
                    </label>
                    <label className="flex items-center gap-1.5 text-xs text-ink-2">
                        au
                        <input type="date" aria-label="Période : au" className={inputClass} value={filters.to} onChange={(e) => set({ to: e.target.value })} />
                    </label>
                    {filtered && (
                        <Button variant="ghost" size="sm" onClick={() => setFilters(EMPTY_FILTERS)} icon={<RotateCcw aria-hidden="true" className="size-3.5" />}>
                            Réinitialiser
                        </Button>
                    )}
                    {meta && (
                        <span className="ml-auto">
                            <Badge tone="sable">{`${meta.total.toLocaleString('fr-FR')} entrée${meta.total > 1 ? 's' : ''}`}</Badge>
                        </span>
                    )}
                </div>

                {invalidPeriod && (
                    <div className="px-4 pt-3">
                        <FormAlert tone="error">La date de fin doit suivre la date de début.</FormAlert>
                    </div>
                )}

                {journal.isError && !invalidPeriod && (
                    <div className="p-4">
                        <FormAlert tone="error">{apiErrorMessage(journal.error)}</FormAlert>
                        <Button variant="secondary" onClick={() => void journal.refetch()}>
                            Réessayer
                        </Button>
                    </div>
                )}

                {journal.isPending && !invalidPeriod && (
                    <p className="px-4 py-10 text-center text-sm text-ink-3" role="status">
                        Chargement du journal
                    </p>
                )}

                {journal.data && rows.length === 0 && (
                    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                        <span className="mb-2 flex size-16 items-center justify-center rounded-[18px] border border-dashed border-contour bg-linear-135 from-sable to-naturel text-or">
                            <History aria-hidden="true" className="size-7" />
                        </span>
                        <h2 className="text-[15px] font-bold">Aucune entrée</h2>
                        <p className="max-w-[440px] text-[12.5px] text-ink-2">
                            {filtered ? 'Aucune opération ne correspond aux filtres sélectionnés.' : 'Aucune opération n\'a encore été enregistrée.'}
                        </p>
                    </div>
                )}

                {rows.length > 0 && (
                    <>
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-[13px]">
                                <thead>
                                    <tr>
                                        <th scope="col" className={th}>Horodatage</th>
                                        <th scope="col" className={th}>Utilisateur</th>
                                        <th scope="col" className={th}>Action</th>
                                        <th scope="col" className={th}>Objet concerné</th>
                                        <th scope="col" className={th}>Résultat</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((entry) => (
                                        <tr
                                            key={entry.id}
                                            onClick={() => setSelected(entry)}
                                            className="cursor-pointer border-b border-line-soft last:border-b-0 hover:bg-sable/40"
                                        >
                                            <td className="px-3 py-2.5 whitespace-nowrap tabular-nums text-ink-2">{formatDateTime(entry.occurred_at)}</td>
                                            <td className="px-3 py-2.5">
                                                <button
                                                    type="button"
                                                    onClick={(event) => {
                                                        event.stopPropagation();
                                                        setSelected(entry);
                                                    }}
                                                    className="text-left font-semibold text-ink hover:text-or-brun"
                                                    aria-label={`Détail de l'entrée ${entry.event.label} du ${formatDateTime(entry.occurred_at)}`}
                                                >
                                                    {entry.actor?.name ?? entry.user?.name ?? entry.email ?? 'Compte inconnu'}
                                                </button>
                                            </td>
                                            <td className="px-3 py-2.5">
                                                <Badge tone={actionTone(entry)}>{entry.event.label}</Badge>
                                            </td>
                                            <td className="max-w-[420px] px-3 py-2.5">
                                                <span className="block truncate font-medium text-ink" title={entry.target ?? undefined}>
                                                    {entry.target ?? ''}
                                                </span>
                                                <span className="block text-[11.5px] text-ink-3">{entry.category.label}</span>
                                            </td>
                                            <td className="px-3 py-2.5">
                                                {entry.result === 'success' ? <Badge tone="green">Succès</Badge> : <Badge tone="red">Échec</Badge>}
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
                                itemsLabel="entrées"
                                onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
                            />
                        )}
                    </>
                )}
            </section>

            <JournalDetail entry={selected} onClose={() => setSelected(null)} />
        </div>
    );
}
