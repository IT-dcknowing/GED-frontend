import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
    createRole,
    customizeRole,
    deleteRole,
    resetRoleCustomization,
    createUser,
    listLoginRules,
    listRoleMembers,
    updateRole,
    updateUserPermissions,
    type RolePayload,
    getUser,
    listDepartments,
    listRoles,
    listUsers,
    resetUserPassword,
    setUserActive,
    transferPrimary,
    unlockUser,
    updateUser,
    type UserFilters,
    type UserPayload,
} from '@/api/admin';

const KEYS = {
    users: ['admin', 'users'] as const,
    user: (id: number) => ['admin', 'users', 'detail', id] as const,
    roles: ['admin', 'roles'] as const,
    departments: ['admin', 'departments'] as const,
};

export function useUsers(filters: UserFilters) {
    return useQuery({
        queryKey: [...KEYS.users, 'list', filters],
        queryFn: () => listUsers(filters),
        placeholderData: keepPreviousData,
    });
}

export function useUser(id: number | null) {
    return useQuery({
        queryKey: KEYS.user(id ?? 0),
        queryFn: () => getUser(id as number),
        enabled: id !== null,
    });
}

export function useRoles() {
    return useQuery({ queryKey: KEYS.roles, queryFn: listRoles, staleTime: 5 * 60 * 1000 });
}

export function useDepartments() {
    return useQuery({ queryKey: KEYS.departments, queryFn: listDepartments, staleTime: 5 * 60 * 1000 });
}

/** Après chaque action : la liste, les fiches et le nombre de comptes par rôle sont rechargés. */
function useInvalidate() {
    const queryClient = useQueryClient();

    return () => Promise.all([
        queryClient.invalidateQueries({ queryKey: KEYS.users }),
        queryClient.invalidateQueries({ queryKey: KEYS.roles }),
    ]);
}

export function useCreateUser() {
    const invalidate = useInvalidate();

    return useMutation({ mutationFn: createUser, onSuccess: invalidate });
}

export function useUpdateUser() {
    const invalidate = useInvalidate();

    return useMutation({
        mutationFn: ({ id, payload }: { id: number; payload: Partial<UserPayload> }) => updateUser(id, payload),
        onSuccess: invalidate,
    });
}

export function useSetUserActive() {
    const invalidate = useInvalidate();

    return useMutation({
        mutationFn: ({ id, active }: { id: number; active: boolean }) => setUserActive(id, active),
        onSuccess: invalidate,
    });
}

export function useResetUserPassword() {
    const invalidate = useInvalidate();

    return useMutation({ mutationFn: resetUserPassword, onSuccess: invalidate });
}

export function useUnlockUser() {
    const invalidate = useInvalidate();

    return useMutation({ mutationFn: unlockUser, onSuccess: invalidate });
}

/** Étape B : transmission du statut de compte principal ; le profil connecté est rechargé. */
export function useTransferPrimary() {
    const invalidate = useInvalidate();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, currentPassword }: { id: number; currentPassword: string }) => transferPrimary(id, currentPassword),
        onSuccess: async () => {
            await invalidate();
            await queryClient.invalidateQueries({ queryKey: ['auth'] });
        },
    });
}

/* Étape D : groupes, membres, habilitations supplémentaires, règles de connexion. */

export function useRoleMembers(roleId: number | null) {
    return useQuery({
        queryKey: [...KEYS.roles, 'members', roleId ?? 0],
        queryFn: () => listRoleMembers(roleId as number),
        enabled: roleId !== null,
    });
}

export function useCreateRole() {
    const invalidate = useInvalidate();

    return useMutation({ mutationFn: (payload: RolePayload) => createRole(payload), onSuccess: invalidate });
}

export function useUpdateRole() {
    const invalidate = useInvalidate();

    return useMutation({
        mutationFn: ({ id, payload }: { id: number; payload: Partial<RolePayload> }) => updateRole(id, payload),
        onSuccess: invalidate,
    });
}

export function useCustomizeRole() {
    const invalidate = useInvalidate();

    return useMutation({
        mutationFn: ({ id, permissions }: { id: number; permissions: string[] }) => customizeRole(id, permissions),
        onSuccess: invalidate,
    });
}

export function useResetRoleCustomization() {
    const invalidate = useInvalidate();

    return useMutation({ mutationFn: (id: number) => resetRoleCustomization(id), onSuccess: invalidate });
}

export function useDeleteRole() {
    const invalidate = useInvalidate();

    return useMutation({
        mutationFn: ({ id, replacement }: { id: number; replacement?: string }) => deleteRole(id, replacement),
        onSuccess: invalidate,
    });
}

export function useUpdateUserPermissions() {
    const invalidate = useInvalidate();

    return useMutation({
        mutationFn: ({ id, permissions }: { id: number; permissions: string[] }) => updateUserPermissions(id, permissions),
        onSuccess: invalidate,
    });
}

export function useLoginRules() {
    return useQuery({ queryKey: ['admin', 'login-rules'], queryFn: listLoginRules, staleTime: 10 * 60 * 1000 });
}
