import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Building2, FileText, Folder, Search } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router';

import { explorerLink, searchGlobal } from '@/api/header';

/**
 * Recherche globale de l'en-tête (maquette : .g-search) : documents, clients et dossiers du
 * périmètre, tous clients confondus. Documents : chaque mot dans les métadonnées, l'emplacement ou
 * le contenu (série 2, point 20) ; Entrée ou « Voir les N documents trouvés » ouvre la page Recherche.
 */
export function GlobalSearch() {
    const navigate = useNavigate();
    const listId = useId();
    const [value, setValue] = useState('');
    const [q, setQ] = useState('');
    const [open, setOpen] = useState(false);
    const box = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const timer = setTimeout(() => setQ(value.trim()), 250);

        return () => clearTimeout(timer);
    }, [value]);

    useEffect(() => {
        const onDown = (event: MouseEvent) => {
            if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
        };
        document.addEventListener('mousedown', onDown);

        return () => document.removeEventListener('mousedown', onDown);
    }, []);

    const results = useQuery({ queryKey: ['search', q], queryFn: () => searchGlobal(q), enabled: q.length >= 2, staleTime: 30 * 1000 });
    const data = results.data;
    const total = data ? data.documents.length + data.clients.length + data.folders.length : 0;

    const go = (to: string) => {
        setOpen(false);
        setValue('');
        navigate(to);
    };

    const hit = 'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-sable focus-visible:bg-sable focus-visible:outline-none';
    const label = 'px-2.5 pt-2.5 pb-1 text-[10px] font-bold tracking-[1.4px] text-ink-3 uppercase';

    return (
        <div ref={box} className="relative hidden w-[300px] md:block xl:w-[400px]">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-[15px] -translate-y-1/2 text-ink-3" />
            <input
                type="search"
                value={value}
                onChange={(event) => {
                    setValue(event.target.value);
                    setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                onKeyDown={(event) => {
                    if (event.key === 'Escape') setOpen(false);
                    if (event.key === 'Enter' && value.trim().length >= 2) go(`/recherche?q=${encodeURIComponent(value.trim())}`);
                }}
                placeholder="Rechercher un document, un client, un dossier"
                aria-label="Recherche globale"
                aria-controls={listId}
                aria-expanded={open && q.length >= 2}
                autoComplete="off"
                className="h-[38px] w-full rounded-[10px] border border-line bg-naturel pr-3 pl-9 text-[13px] placeholder:text-ink-3 focus:border-or focus:bg-white focus:shadow-[0_0_0_3px_rgba(201,162,39,0.14)] focus:outline-none"
            />
            {open && q.length >= 2 && (
                <div
                    id={listId}
                    role="region"
                    aria-label="Résultats de la recherche"
                    className="absolute top-[calc(100%+6px)] left-0 z-50 max-h-[70vh] w-full min-w-[340px] overflow-y-auto rounded-xl border border-line bg-white p-1.5 shadow-[0_24px_60px_-20px_rgba(26,26,26,0.35)]"
                >
                    {results.isPending && <p className="px-3 py-3 text-[12.5px] text-ink-3">Recherche en cours</p>}
                    {data && total === 0 && <p className="px-3 py-3 text-[12.5px] text-ink-3">Aucun résultat pour « {data.q} » dans votre périmètre</p>}
                    {data && data.documents.length > 0 && (
                        <>
                            <p className={label}>Documents</p>
                            {data.documents.map((d) => (
                                <button
                                    key={`d${d.id}`}
                                    type="button"
                                    className={hit}
                                    onClick={() => go(d.shared || d.folder_id === null ? '/partages' : explorerLink({ space: d.space, clientId: d.client?.id, folderId: d.folder_id, documentId: d.id }))}
                                >
                                    <FileText aria-hidden="true" className="size-4 shrink-0 text-or-brun" />
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-[13px] font-semibold text-ink">{d.label}</span>
                                        <span className="block truncate text-[11px] text-ink-3">
                                            {d.client?.name ?? 'Espace Cabinet'} · {d.status_label}
                                            {d.in_content ? ' · trouvé dans le contenu' : ''}
                                            {d.shared ? ' · partagé avec vous' : ''}
                                        </span>
                                    </span>
                                </button>
                            ))}
                        </>
                    )}
                    {data && (
                        <button type="button" className={`${hit} justify-center text-[12.5px] font-semibold text-or-brun`} onClick={() => go(`/recherche?q=${encodeURIComponent(data.q)}`)}>
                            <Search aria-hidden="true" className="size-3.5" />
                            {(data.documents_total ?? 0) > data.documents.length ? `Voir les ${data.documents_total} documents trouvés` : 'Recherche avancée et filtres'}
                        </button>
                    )}
                    {data && data.clients.length > 0 && (
                        <>
                            <p className={label}>Clients</p>
                            {data.clients.map((c) => (
                                <button key={`c${c.id}`} type="button" className={hit} onClick={() => go(explorerLink({ space: 'client', clientId: c.id }))}>
                                    <Building2 aria-hidden="true" className="size-4 shrink-0 text-or-brun" />
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-[13px] font-semibold text-ink">{c.name}</span>
                                        <span className="block text-[11px] text-ink-3">
                                            {c.code}
                                            {c.is_active ? '' : ' · inactif'}
                                        </span>
                                    </span>
                                    <ArrowRight aria-hidden="true" className="size-3.5 text-ink-3" />
                                </button>
                            ))}
                        </>
                    )}
                    {data && data.folders.length > 0 && (
                        <>
                            <p className={label}>Dossiers</p>
                            {data.folders.map((f) => (
                                <button key={`f${f.id}`} type="button" className={hit} onClick={() => go(explorerLink({ space: f.space, clientId: f.client?.id, folderId: f.id }))}>
                                    <Folder aria-hidden="true" className="size-4 shrink-0 text-or-brun" />
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-[13px] font-semibold text-ink">{f.name}</span>
                                        <span className="block truncate text-[11px] text-ink-3">{f.client?.name ?? 'Espace Cabinet'} · {f.path}</span>
                                    </span>
                                    <ArrowRight aria-hidden="true" className="size-3.5 text-ink-3" />
                                </button>
                            ))}
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
