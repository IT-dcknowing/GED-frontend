import { api } from '@/api/client';

/*
| Tableau de bord (étape E), route GET /api/v1/dashboard.
| Le serveur calcule chaque indicateur dans le périmètre du compte ; null = module pas encore livré.
*/

export type DashboardTone = 'gold' | 'red' | 'green';

export type DashboardKpi = {
    key: string;
    label: string;
    value: number | null;
    icon: string;
    link: string | null;
    hint: string | null;
    tone: DashboardTone | null;
};

export type DashboardAlert = { tone: DashboardTone; icon: string; message: string; link: string | null };

export type DashboardActivity = {
    id: number;
    occurred_at: string;
    event: string;
    label: string;
    success: boolean;
    who: string;
    target: string | null;
};

export type DashboardData = {
    scope: 'company' | 'platform';
    kpis: DashboardKpi[];
    /** Présent pour un compte d'organisation (02/12/2026). */
    organization_type?: 'cabinet' | 'entreprise';
    /**
     * Cabinet : clients par département ; entreprise : documents par service ; plateforme : comptes
     * actifs par compagnie (champ clients).
     */
    departments: { id: number; code: string | null; name: string; clients?: number; documents?: number }[];
    /** null sans la permission journal.view. */
    activity: DashboardActivity[] | null;
    alerts: DashboardAlert[];
};

export async function fetchDashboard(): Promise<DashboardData> {
    const { data } = await api.get<{ data: DashboardData }>('/dashboard');

    return data.data;
}
