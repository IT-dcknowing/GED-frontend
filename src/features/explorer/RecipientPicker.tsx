import { useQuery } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { useId, useMemo, useState } from 'react';

import { apiErrorMessage } from '@/api/client';
import { fetchShareRecipients, type ShareRecipient } from '@/api/shares';

const NONE: number[] = [];

const normalize = (value: string) =>
    value
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase();

/**
 * Sélecteur de collaborateurs (série 2, point 6.1) : recherche par nom, département ou rôle ;
 * seuls les comptes actifs de l'organisation sont proposés (liste fournie par le serveur).
 */
export function RecipientPicker({
    value,
    onChange,
    enabled = true,
    exclude = NONE,
}: {
    value: number[];
    onChange: (ids: number[]) => void;
    enabled?: boolean;
    /** Comptes déjà destinataires : non proposés. */
    exclude?: number[];
}) {
    const recipients = useQuery({ queryKey: ['shares', 'recipients'], queryFn: fetchShareRecipients, enabled, staleTime: 5 * 60 * 1000 });
    const [query, setQuery] = useState('');
    const listId = useId();
    const all = useMemo(() => recipients.data?.data ?? [], [recipients.data]);
    const max = recipients.data?.max ?? 20;
    const selected = value.map((id) => all.find((r) => r.id === id)).filter((r): r is ShareRecipient => Boolean(r));

    const matches = useMemo(() => {
        const q = normalize(query.trim());
        const pool = all.filter((r) => !value.includes(r.id) && !exclude.includes(r.id));

        return (q ? pool.filter((r) => normalize(`${r.name} ${r.department ?? ''} ${r.role ?? ''}`).includes(q)) : pool).slice(0, 8);
    }, [all, query, value, exclude]);

    if (recipients.isError) {
        return <p className="text-[12.5px] text-danger">{apiErrorMessage(recipients.error)}</p>;
    }

    return (
        <div className="grid gap-2">
            {selected.length > 0 && (
                <ul aria-label="Collaborateurs sélectionnés" className="flex flex-wrap gap-1.5">
                    {selected.map((r) => (
                        <li key={r.id} className="inline-flex items-center gap-1 rounded-full border border-contour/60 bg-sable py-0.5 pr-1 pl-2.5 text-[12px] font-semibold text-ebene">
                            {r.name}
                            <button
                                type="button"
                                aria-label={`Retirer ${r.name}`}
                                onClick={() => onChange(value.filter((id) => id !== r.id))}
                                className="inline-flex size-5 items-center justify-center rounded-full text-ink-3 hover:bg-white hover:text-danger"
                            >
                                <X aria-hidden="true" className="size-3" />
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            <div className="relative">
                <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-ink-3" />
                <input
                    type="search"
                    aria-label="Rechercher un collaborateur"
                    aria-controls={listId}
                    value={query}
                    disabled={!recipients.data || value.length >= max}
                    placeholder={recipients.isPending ? 'Chargement des collaborateurs' : value.length >= max ? `${max} destinataires au plus` : 'Rechercher par nom, département ou rôle'}
                    onChange={(event) => setQuery(event.target.value)}
                    className="h-[38px] w-full rounded-[9px] border border-line bg-white pr-3 pl-8 text-[13.5px] placeholder:text-ink-3 focus:border-or focus:shadow-[0_0_0_3px_rgba(201,162,39,0.14)] focus:outline-none disabled:bg-naturel"
                />
            </div>
            {recipients.data && value.length < max && (
                <ul id={listId} aria-label="Collaborateurs de l'organisation" className="max-h-[176px] overflow-y-auto rounded-[9px] border border-line-soft">
                    {matches.map((r) => (
                        <li key={r.id}>
                            <button
                                type="button"
                                onClick={() => {
                                    onChange([...value, r.id]);
                                    setQuery('');
                                }}
                                className="flex w-full items-center gap-2 border-b border-line-soft px-3 py-1.5 text-left text-[13px] last:border-b-0 hover:bg-sable/50"
                            >
                                <span className="font-semibold text-ink">{r.name}</span>
                                <span className="truncate text-[11.5px] text-ink-3">{[r.department, r.role].filter(Boolean).join(' · ')}</span>
                            </button>
                        </li>
                    ))}
                    {matches.length === 0 && <li className="px-3 py-2 text-[12.5px] text-ink-3">{all.length === 0 ? 'Aucun autre collaborateur dans l’organisation.' : 'Aucun collaborateur ne correspond.'}</li>}
                </ul>
            )}
        </div>
    );
}
