import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { fetchJournalOptions, listJournal, type JournalFilters } from '@/api/journal';

export function useJournal(filters: JournalFilters) {
    // Période incohérente : pas de requête, l'écran affiche le message.
    const invalidPeriod = filters.from !== '' && filters.to !== '' && filters.to < filters.from;

    return useQuery({
        queryKey: ['journal', filters],
        queryFn: () => listJournal(filters),
        placeholderData: keepPreviousData,
        enabled: !invalidPeriod,
    });
}

export function useJournalOptions() {
    return useQuery({ queryKey: ['journal', 'options'], queryFn: fetchJournalOptions, staleTime: 5 * 60 * 1000 });
}
