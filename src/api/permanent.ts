import { api } from '@/api/client';
import type { Paginated } from '@/api/admin';

/*
| Dossiers permanents (maquette : vPermanent) : une ligne par client du périmètre, rubriques de
| 00_PERMANENT avec leur nombre de documents visibles.
*/

export type PermanentFolderRow = {
    client: { id: number; code: string; name: string; is_active: boolean };
    folder_id: number | null;
    rubrics: { id: number; code: string | null; name: string; documents: number }[];
    documents: number;
    last_update: string | null;
};

export type PermanentFilters = { search: string; inactive: boolean; page: number };

export async function listPermanentFolders(filters: PermanentFilters): Promise<Paginated<PermanentFolderRow>> {
    const { data } = await api.get<Paginated<PermanentFolderRow>>('/permanent-folders', {
        params: {
            search: filters.search || undefined,
            inactive: filters.inactive ? 1 : undefined,
            page: filters.page > 1 ? filters.page : undefined,
        },
    });

    return data;
}
