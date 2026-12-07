import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { ChevronRight, Download, FolderOpen, Search, SearchX, X } from 'lucide-react';
import { useEffect, useId, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { apiErrorMessage } from '@/api/client';
import { downloadUrl } from '@/api/explorer';
import { explorerLink } from '@/api/header';
import { fetchSearchFilters, searchDocuments, type DateField, type DocumentSearchHit, type DocumentSearchParams } from '@/api/search';
import { FormAlert } from '@/components/form/FormAlert';
import { Select } from '@/components/form/SelectField';
import { Button } from '@/components/ui/Button';
import { isEnterprise, useCurrentUser } from '@/features/auth/useAuth';
import { FileBadge } from '@/features/explorer/DocumentsTable';
import { StatusBadge } from '@/features/validations/StatusBadge';
import { formatDate } from '@/lib/format';
import { useDebouncedValue } from '@/lib/useDebouncedValue';

const inputClass =
    'h-[38px] w-full rounded-[9px] border border-line bg-white px-3 text-[13.5px] text-ink placeholder:text-ink-3 focus:border-or focus:shadow-[0_0_0_3px_rgba(201,162,39,0.14)] focus:outline-none';
const labelClass = 'mb-[5px] block text-xs font-semibold tracking-[0.2px] text-ink-2';
const card = 'rounded-xl border border-line-soft bg-white shadow-[0_1px_2px_rgba(26,26,26,0.05),0_2px_8px_-4px_rgba(26,26,26,0.08)]';
const action = 'inline-flex size-[32px] items-center justify-center rounded-[7px] text-ink-3 hover:bg-sable hover:text-or-brun';

/** Paramètres d'adresse de la page (partageables, conservés au retour arrière). */
const KEYS = { q: 'q', type: 'type', format: 'format', client: 'client', date: 'date', from: 'du', to: 'au' } as const;

/** Une recherche part dès 2 caractères, ou dès qu'un filtre est choisi. */
function searchable(params: DocumentSearchParams): boolean {
    const { q, date_field: _dateField, ...filters } = params;

    return (q ?? '').trim().length >= 2 || Object.values(filters).some((v) => v !== undefined && v !== '');
}

/**
 * Recherche documentaire (série 2, point 20) : chaque mot est cherché dans le nom, le libellé, le
 * tiers, le type, le format, le dossier et ses parents, le client, le service, la date et le contenu
 * des fichiers. Seuls les documents que le compte peut consulter répondent (contrôle du serveur).
 */
export function SearchPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const { data: me } = useCurrentUser();
    const internalLabel = me?.company?.internal_space_label ?? (isEnterprise(me) ? 'Espace Entreprise' : 'Espace Cabinet');
    const ids = { q: useId(), type: useId(), format: useId(), client: useId(), date: useId(), from: useId(), to: useId() };

    const [text, setText] = useState(() => searchParams.get(KEYS.q) ?? '');
    const debounced = useDebouncedValue(text.trim(), 350);

    const setParam = (key: string, value: string) =>
        setSearchParams(
            (current) => {
                const next = new URLSearchParams(current);
                if (value) next.set(key, value);
                else next.delete(key);

                return next;
            },
            { replace: true },
        );

    // La saisie arrêtée met l'adresse à jour (sans empiler une entrée d'historique par frappe).
    useEffect(() => {
        setSearchParams(
            (current) => {
                const next = new URLSearchParams(current);
                if (debounced) next.set(KEYS.q, debounced);
                else next.delete(KEYS.q);

                return next;
            },
            { replace: true },
        );
    }, [debounced, setSearchParams]);

    const params: DocumentSearchParams = useMemo(() => {
        const number = (key: string) => (Number(searchParams.get(key)) > 0 ? Number(searchParams.get(key)) : undefined);

        return {
            q: searchParams.get(KEYS.q) ?? undefined,
            type_id: number(KEYS.type),
            extension: searchParams.get(KEYS.format) || undefined,
            client_id: number(KEYS.client),
            date_field: (searchParams.get(KEYS.date) as DateField | null) || undefined,
            from: searchParams.get(KEYS.from) || undefined,
            to: searchParams.get(KEYS.to) || undefined,
        };
    }, [searchParams]);
    const active = searchable(params);
    const filtered = Boolean(params.type_id || params.extension || params.client_id || params.from || params.to);

    const options = useQuery({ queryKey: ['document-search', 'filters'], queryFn: fetchSearchFilters, staleTime: 5 * 60 * 1000 });
    const results = useInfiniteQuery({
        queryKey: ['document-search', params],
        queryFn: ({ pageParam, signal }) => searchDocuments(params, pageParam, signal),
        initialPageParam: 1,
        getNextPageParam: (last) => (last.meta.has_more ? last.meta.page + 1 : undefined),
        enabled: active,
        staleTime: 30 * 1000,
    });
    const hits = results.data?.pages.flatMap((page) => page.data) ?? [];
    const total = results.data?.pages[0]?.meta.total ?? 0;

    const clearFilters = () =>
        setSearchParams(
            (current) => {
                const next = new URLSearchParams();
                const q = current.get(KEYS.q);
                if (q) next.set(KEYS.q, q);

                return next;
            },
            { replace: true },
        );

    return (
        <div>
            <div className="mb-[18px]">
                <h1 className="text-[21px] font-extrabold tracking-[-0.2px]">Recherche</h1>
                <p className="mt-[3px] max-w-[760px] text-[13px] text-ink-2">
                    Plusieurs mots se cherchent ensemble, chacun dans le nom, le type, le tiers, le dossier, le client, la date ou le contenu des fichiers. Par exemple : « facture
                    fournisseur janvier ».
                </p>
            </div>

            <section aria-label="Critères de recherche" className={`${card} mb-4 p-4`}>
                <label htmlFor={ids.q} className="sr-only">
                    Mots recherchés
                </label>
                <div className="relative">
                    <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
                    <input
                        id={ids.q}
                        type="search"
                        value={text}
                        onChange={(event) => setText(event.target.value)}
                        placeholder="Nom, référence, tiers, dossier, client, mot du contenu…"
                        autoComplete="off"
                        autoFocus
                        className={`${inputClass} h-[44px] pl-10 text-[14.5px]`}
                    />
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.3fr_0.8fr_1.2fr_1fr_0.9fr_0.9fr]">
                    <div>
                        <label htmlFor={ids.type} className={labelClass}>
                            Type de document
                        </label>
                        <Select id={ids.type} value={params.type_id ?? ''} onChange={(e) => setParam(KEYS.type, e.target.value)}>
                            <option value="">Tous les types</option>
                            {options.data?.types.map((t) => (
                                <option key={t.id} value={t.id}>
                                    {t.name}
                                </option>
                            ))}
                        </Select>
                    </div>
                    <div>
                        <label htmlFor={ids.format} className={labelClass}>
                            Format
                        </label>
                        <Select id={ids.format} value={params.extension ?? ''} onChange={(e) => setParam(KEYS.format, e.target.value)}>
                            <option value="">Tous</option>
                            {options.data?.extensions.map((ext) => (
                                <option key={ext} value={ext}>
                                    {ext.toUpperCase()}
                                </option>
                            ))}
                        </Select>
                    </div>
                    {(options.data?.clients.length ?? 0) > 0 ? (
                        <div>
                            <label htmlFor={ids.client} className={labelClass}>
                                Client
                            </label>
                            <Select id={ids.client} value={params.client_id ?? ''} onChange={(e) => setParam(KEYS.client, e.target.value)}>
                                <option value="">Tous les clients</option>
                                {options.data?.clients.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}
                                    </option>
                                ))}
                            </Select>
                        </div>
                    ) : (
                        <div className="hidden lg:block" />
                    )}
                    <div>
                        <label htmlFor={ids.date} className={labelClass}>
                            Période sur
                        </label>
                        <Select id={ids.date} value={params.date_field ?? 'depot'} onChange={(e) => setParam(KEYS.date, e.target.value === 'depot' ? '' : e.target.value)}>
                            <option value="depot">la date de dépôt</option>
                            <option value="document">la date du document</option>
                        </Select>
                    </div>
                    <div>
                        <label htmlFor={ids.from} className={labelClass}>
                            Du
                        </label>
                        <input id={ids.from} type="date" className={inputClass} value={params.from ?? ''} max={params.to} onChange={(e) => setParam(KEYS.from, e.target.value)} />
                    </div>
                    <div>
                        <label htmlFor={ids.to} className={labelClass}>
                            Au
                        </label>
                        <input id={ids.to} type="date" className={inputClass} value={params.to ?? ''} min={params.from} onChange={(e) => setParam(KEYS.to, e.target.value)} />
                    </div>
                </div>
                {filtered && (
                    <button type="button" onClick={clearFilters} className="mt-3 inline-flex items-center gap-1 text-[12.5px] font-semibold text-or-brun hover:underline">
                        <X aria-hidden="true" className="size-3.5" />
                        Effacer les filtres
                    </button>
                )}
            </section>

            <section aria-label="Résultats de la recherche" aria-busy={results.isFetching} className={card}>
                {!active && <p className="px-4 py-10 text-center text-[13px] text-ink-3">Saisissez au moins 2 caractères ou choisissez un filtre.</p>}
                {active && results.isError && (
                    <div className="p-4">
                        <FormAlert tone="error">{apiErrorMessage(results.error)}</FormAlert>
                        <Button variant="secondary" onClick={() => void results.refetch()}>
                            Réessayer
                        </Button>
                    </div>
                )}
                {active && results.isPending && (
                    <p className="px-4 py-10 text-center text-sm text-ink-3" role="status">
                        Recherche en cours
                    </p>
                )}
                {active && results.data && (
                    <>
                        <p className="border-b border-line-soft px-4 py-3 text-[12.5px] text-ink-2" role="status">
                            {total === 0 ? 'Aucun document ne correspond dans votre périmètre' : `${total} document${total > 1 ? 's' : ''} trouvé${total > 1 ? 's' : ''}`}
                        </p>
                        {total === 0 ? (
                            <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
                                <SearchX aria-hidden="true" className="size-8 text-ink-3" />
                                <p className="max-w-[460px] text-[12.5px] text-ink-2">Essayez moins de mots, le début d'un mot seulement, ou retirez un filtre.</p>
                            </div>
                        ) : (
                            <ul aria-label="Documents trouvés" className="divide-y divide-line-soft">
                                {hits.map((hit) => (
                                    <ResultItem key={hit.id} hit={hit} internalLabel={internalLabel} />
                                ))}
                            </ul>
                        )}
                        {results.hasNextPage && (
                            <div className="border-t border-line-soft p-3 text-center">
                                <Button variant="secondary" disabled={results.isFetchingNextPage} onClick={() => void results.fetchNextPage()}>
                                    {results.isFetchingNextPage ? 'Chargement…' : `Afficher plus de résultats (${total - hits.length} restants)`}
                                </Button>
                            </div>
                        )}
                    </>
                )}
            </section>
        </div>
    );
}

/** Un résultat : nom, type, emplacement, dates, informations trouvées et extrait du contenu. */
function ResultItem({ hit, internalLabel }: { hit: DocumentSearchHit; internalLabel: string }) {
    const titleId = useId();
    const open = hit.shared || !hit.folder ? '/partages' : explorerLink({ space: hit.space, clientId: hit.client?.id, folderId: hit.folder.id, documentId: hit.id });
    const location = hit.folder ? [hit.space === 'client' ? (hit.client?.name ?? '') : internalLabel, ...hit.folder.path] : [];
    const details = [
        hit.type?.name,
        hit.tiers,
        hit.document_date ? `Daté du ${formatDate(hit.document_date)}` : null,
        hit.deposited_at ? `Déposé le ${formatDate(hit.deposited_at)}` : null,
    ].filter(Boolean);

    return (
        <li aria-labelledby={titleId} className="flex gap-3 px-4 py-3.5">
            <FileBadge extension={hit.extension ?? '?'} size="lg" />
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <Link id={titleId} to={open} title={hit.name} className="min-w-0 truncate font-mono text-[13px] font-semibold text-ebene hover:text-or-brun hover:underline">
                        {hit.name}
                    </Link>
                    {hit.status !== 'depose' && <StatusBadge document={hit} />}
                    {hit.shared && <span className="rounded-full bg-sable px-2 py-0.5 text-[10.5px] font-semibold text-or-brun">Partagé avec vous</span>}
                </div>
                <p className="mt-0.5 text-[12px] text-ink-2">{details.join(' · ')}</p>
                {location.length > 0 && (
                    <p className="mt-1 flex flex-wrap items-center gap-1 text-[11.5px] text-ink-3">
                        <span className="sr-only">Emplacement : </span>
                        {location.map((part, index) => (
                            <span key={`${part}-${index}`} className="inline-flex items-center gap-1">
                                {index > 0 && <ChevronRight aria-hidden="true" className="size-3" />}
                                {part}
                            </span>
                        ))}
                    </p>
                )}
                {hit.excerpt && (
                    <p className="mt-1.5 rounded-lg bg-naturel px-2.5 py-1.5 text-[12px] leading-relaxed text-ink-2">
                        <span className="sr-only">Extrait du contenu : </span>
                        {hit.excerpt.map((part, index) =>
                            part.hit ? (
                                <mark key={index} className="rounded-[3px] bg-or/25 px-0.5 font-semibold text-ink">
                                    {part.text}
                                </mark>
                            ) : (
                                <span key={index}>{part.text}</span>
                            ),
                        )}
                    </p>
                )}
                {hit.matches.length > 0 && <p className="mt-1.5 text-[11px] text-ink-3">Trouvé dans : {hit.matches.join(', ')}</p>}
            </div>
            <div className="flex shrink-0 items-start gap-1">
                {hit.folder && !hit.shared && (
                    <Link to={explorerLink({ space: hit.space, clientId: hit.client?.id, folderId: hit.folder.id })} aria-label={`Ouvrir le dossier de ${hit.name}`} title="Ouvrir le dossier" className={action}>
                        <FolderOpen aria-hidden="true" className="size-4" />
                    </Link>
                )}
                {hit.can.download && (
                    <a href={downloadUrl(hit.id)} aria-label={`Télécharger ${hit.name}`} title="Télécharger" className={action}>
                        <Download aria-hidden="true" className="size-4" />
                    </a>
                )}
            </div>
        </li>
    );
}
