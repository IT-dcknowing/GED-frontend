import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
    createCompany,
    createCompanyAdministrator,
    listCompanies,
    setCompanyActive,
    updateCompany,
    type CompanyAdministratorPayload,
    type CompanyFilters,
    type CompanyPayload,
} from '@/api/companies';

const KEYS = {
    all: ['companies'] as const,
    list: (filters: CompanyFilters) => ['companies', 'list', filters] as const,
};

export function useCompanies(filters: CompanyFilters, enabled = true) {
    return useQuery({ queryKey: KEYS.list(filters), queryFn: () => listCompanies(filters), enabled });
}

function useInvalidate() {
    const queryClient = useQueryClient();

    return () => queryClient.invalidateQueries({ queryKey: KEYS.all });
}

export function useCreateCompany() {
    const invalidate = useInvalidate();

    return useMutation({ mutationFn: (payload: CompanyPayload) => createCompany(payload), onSuccess: invalidate });
}

export function useUpdateCompany() {
    const invalidate = useInvalidate();

    return useMutation({
        mutationFn: ({ id, payload }: { id: number; payload: Omit<CompanyPayload, 'code'> }) => updateCompany(id, payload),
        onSuccess: invalidate,
    });
}

export function useSetCompanyActive() {
    const invalidate = useInvalidate();

    return useMutation({
        mutationFn: ({ id, active }: { id: number; active: boolean }) => setCompanyActive(id, active),
        onSuccess: invalidate,
    });
}

export function useCreateCompanyAdministrator() {
    const invalidate = useInvalidate();

    return useMutation({
        mutationFn: ({ companyId, payload }: { companyId: number; payload: CompanyAdministratorPayload }) =>
            createCompanyAdministrator(companyId, payload),
        onSuccess: invalidate,
    });
}
