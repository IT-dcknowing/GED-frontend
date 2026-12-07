import { api } from '@/api/client';

/*
| Recherche documentaire avancée (série 2, point 20) : mots et filtres, résultats page par page.
*/

export type DateField = 'depot' | 'document';

export type DocumentSearchParams = {
    q?: string;
    type_id?: number;
    extension?: string;
    client_id?: number;
    space?: 'client' | 'cabinet';
    folder_id?: number;
    date_field?: DateField;
    from?: string;
    to?: string;
};

/** Morceau d'extrait : texte du document, mot trouvé ou non (affiché sans HTML). */
export type ExcerptPart = { text: string; hit: boolean };

export type DocumentSearchHit = {
    id: number;
    name: string;
    label: string | null;
    tiers: string | null;
    status: string;
    status_label: string;
    type: { id: number; code: string; name: string } | null;
    extension: string | null;
    document_date: string | null;
    deposited_at: string | null;
    depositor: string | null;
    space: 'client' | 'cabinet';
    client: { id: number; code: string; name: string } | null;
    /** Partagé avec le compte, hors de son périmètre : le dossier n'est pas indiqué. */
    shared: boolean;
    folder: { id: number; name: string; path: string[] } | null;
    /** Informations où les mots ont été trouvés : Nom, Contenu, Dossier, Client… */
    matches: string[];
    excerpt: ExcerptPart[] | null;
    can: { download: boolean };
};

export type DocumentSearchPage = {
    q: string;
    data: DocumentSearchHit[];
    meta: { total: number; page: number; per_page: number; has_more: boolean };
};

export type SearchFilterOptions = {
    types: { id: number; code: string; name: string }[];
    extensions: string[];
    clients: { id: number; code: string; name: string }[];
};

export async function searchDocuments(params: DocumentSearchParams, page: number, signal?: AbortSignal): Promise<DocumentSearchPage> {
    const { data } = await api.get<DocumentSearchPage>('/search/documents', { params: { ...params, page }, signal });

    return data;
}

export async function fetchSearchFilters(): Promise<SearchFilterOptions> {
    const { data } = await api.get<SearchFilterOptions>('/search/documents/filters');

    return data;
}
