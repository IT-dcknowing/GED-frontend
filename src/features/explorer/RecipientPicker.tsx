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

type PickerSource = { key: readonly unknown[]; load: () => Promise<{ data: ShareRecipient[]; max: number }> };

const SHARE_SOURCE: PickerSource = { key: ['shares', 'recipients'], load: fetchShareRecipients };

/** Libellés du sélecteur : collaborateurs du partage par défaut, valideurs au dépôt (09/12/2026). */
type PickerLabels = { selected: string; search: string; list: string; placeholder: string; loading: string; empty: string; noMatch: string; max: (max: number) => string };

const SHARE_LABELS: PickerLabels = {
    selected: 'Collaborateurs sélectionnés',
    search: 'Rechercher un collaborateur',
    list: "Collaborateurs de l'organisation",
    placeholder: 'Rechercher par nom, département ou rôle',
    loading: 'Chargement des collaborateurs',
    empty: 'Aucun autre collaborateur dans l’organisation.',
    noMatch: 'Aucun collaborateur ne correspond.',
    max: (max) => `${max} destinataires au plus`,
};

/**
 * Sélecteur de comptes (série 2, point 6.1) : recherche par nom, département ou rôle ; seuls les
 * comptes fournis par le serveur sont proposés (collaborateurs actifs pour un partage, valideurs
 * possibles pour un dépôt).
 */
export function RecipientPicker({
    value,
    onChange,
    enabled = true,
    exclude = NONE,
    source = SHARE_SOURCE,
    labels = SHARE_LABELS,
}: {
    value: number[];
    onChange: (ids: number[]) => void;
    enabled?: boolean;
    /** Comptes déjà destinataires : non proposés. */
    exclude?: number[];
    source?: PickerSource;
    labels?: PickerLabels;
}) {
    const recipients = useQuery({ queryKey: source.key, queryFn: source.load, enabled, staleTime: 5 * 60 * 1000 });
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
                <ul aria-label={labels.selected} className="flex flex-wrap gap-1.5">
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
                    aria-label={labels.search}
                    aria-controls={listId}
                    value={query}
                    disabled={!recipients.data || value.length >= max}
                    placeholder={recipients.isPending ? labels.loading : value.length >= max ? labels.max(max) : labels.placeholder}
                    onChange={(event) => setQuery(event.target.value)}
                    className="h-[38px] w-full rounded-[9px] border border-line bg-white pr-3 pl-8 text-[13.5px] placeholder:text-ink-3 focus:border-or focus:shadow-[0_0_0_3px_rgba(201,162,39,0.14)] focus:outline-none disabled:bg-naturel"
                />
            </div>
            {recipients.data && value.length < max && (
                <ul id={listId} aria-label={labels.list} className="max-h-[176px] overflow-y-auto rounded-[9px] border border-line-soft">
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
                    {matches.length === 0 && <li className="px-3 py-2 text-[12.5px] text-ink-3">{all.length === 0 ? labels.empty : labels.noMatch}</li>}
                </ul>
            )}
        </div>
    );
}
