import { API_BASE_URL, api } from '@/api/client';
import type { Paginated } from '@/api/admin';

/*
| Journal d'activité (maquette : vJournal), permission journal.view. Lecture seule.
*/

export type JournalCategory = 'auth' | 'accounts' | 'organisation' | 'documents' | 'company' | 'journal';

export type JournalEntry = {
    id: number;
    occurred_at: string;
    event: { key: string; label: string };
    category: { key: JournalCategory; label: string };
    result: 'success' | 'failure';
    email: string | null;
    user: { id: number; name: string } | null;
    actor: { id: number; name: string } | null;
    target: string | null;
    company_id: number | null;
    ip: string | null;
    user_agent: string | null;
    details: Record<string, unknown> | null;
};

export type JournalFilters = {
    category: string;
    event: string;
    user_id: string;
    result: string;
    from: string;
    to: string;
    company_id: string;
    page: number;
};

export const EMPTY_FILTERS: JournalFilters = { category: '', event: '', user_id: '', result: '', from: '', to: '', company_id: '', page: 1 };

export type JournalOptions = {
    categories: { key: JournalCategory; label: string }[];
    events: { key: string; label: string; category: JournalCategory }[];
    users: { id: number; name: string; email: string }[];
    companies: { id: number; code: string; name: string }[];
    export_limit: number;
};

/** Paramètres de requête : seuls les filtres renseignés sont envoyés. */
export function journalParams(filters: JournalFilters, withPage = true): Record<string, string | number> {
    const params: Record<string, string | number> = {};
    (['category', 'event', 'user_id', 'result', 'from', 'to', 'company_id'] as const).forEach((key) => {
        if (filters[key]) params[key] = filters[key];
    });
    if (withPage && filters.page > 1) params.page = filters.page;

    return params;
}

export async function listJournal(filters: JournalFilters): Promise<Paginated<JournalEntry>> {
    const { data } = await api.get<Paginated<JournalEntry>>('/admin/audit-logs', { params: journalParams(filters) });

    return data;
}

export async function fetchJournalOptions(): Promise<JournalOptions> {
    const { data } = await api.get<JournalOptions>('/admin/audit-logs/options');

    return data;
}

/** Adresse de l'export CSV des entrées filtrées (cookie de session). */
export function journalExportUrl(filters: JournalFilters): string {
    const query = new URLSearchParams(Object.entries(journalParams(filters, false)).map(([k, v]) => [k, String(v)])).toString();

    return `${API_BASE_URL}/admin/audit-logs/export${query ? `?${query}` : ''}`;
}
