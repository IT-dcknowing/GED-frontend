import { Building, Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';

import { apiErrorMessage } from '@/api/client';
import type { Company, CompanyFilters } from '@/api/companies';
import { FormAlert } from '@/components/form/FormAlert';
import { Select } from '@/components/form/SelectField';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Pagination } from '@/components/ui/Pagination';
import { useToast } from '@/components/ui/Toast';
import { CompaniesTable } from '@/features/admin/companies/CompaniesTable';
import { CompanyAdministratorDialog } from '@/features/admin/companies/CompanyAdministratorDialog';
import { CompanyFormDialog } from '@/features/admin/companies/CompanyFormDialog';
import { useCompanies, useSetCompanyActive } from '@/features/admin/companies/useCompaniesModule';
import { TemporaryPasswordDialog } from '@/features/admin/users/TemporaryPasswordDialog';

type TemporaryPassword = { name: string; email: string; password: string; context: 'created' | 'reset'; mustChange?: boolean };

/** Module « Compagnies » du Super Administrateur (étape A, décision M1). */
export function CompaniesPage() {
    const toast = useToast();

    const [searchInput, setSearchInput] = useState('');
    const [filters, setFilters] = useState<CompanyFilters>({ search: '', status: '', page: 1 });
    const companies = useCompanies(filters);
    const activeMutation = useSetCompanyActive();

    const [formCompany, setFormCompany] = useState<Company | null | undefined>(undefined);
    const [adminFor, setAdminFor] = useState<Company | null>(null);
    const [toToggle, setToToggle] = useState<Company | null>(null);
    const [temporary, setTemporary] = useState<TemporaryPassword | null>(null);

    useEffect(() => {
        const timer = setTimeout(
            () => setFilters((current) => (current.search === searchInput.trim() ? current : { ...current, search: searchInput.trim(), page: 1 })),
            300,
        );

        return () => clearTimeout(timer);
    }, [searchInput]);

    const rows = companies.data?.data ?? [];
    const meta = companies.data?.meta;
    const filtered = filters.search !== '' || filters.status !== '';

    const confirmToggle = () => {
        if (!toToggle) return;
        const active = !toToggle.is_active;
        activeMutation.mutate(
            { id: toToggle.id, active },
            {
                onSuccess: (company) => {
                    setToToggle(null);
                    toast({
                        tone: 'success',
                        title: active ? 'Compagnie réactivée' : 'Compagnie désactivée',
                        message: active ? `${company.name} : ses comptes peuvent de nouveau se connecter.` : `${company.name} : ses comptes ont été déconnectés.`,
                    });
                },
                onError: (error) => {
                    setToToggle(null);
                    toast({ tone: 'error', title: 'Action impossible', message: apiErrorMessage(error) });
                },
            },
        );
    };

    return (
        <div>
            <div className="mb-[18px] flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h1 className="text-[21px] font-extrabold tracking-[-0.2px]">Compagnies</h1>
                    <p className="mt-[3px] max-w-[680px] text-[13px] text-ink-2">
                        Une compagnie est une organisation qui utilise la plateforme GED : un cabinet ou une entreprise. Elle dispose de ses propres comptes, départements ou services, paramètres et documents, isolés des autres compagnies. Les clients, eux, sont créés par chaque cabinet dans son module Clients.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {meta && <Badge tone="sable">{`${meta.total} compagnie${meta.total > 1 ? 's' : ''}`}</Badge>}
                    <Button onClick={() => setFormCompany(null)} icon={<Plus aria-hidden="true" className="size-[15px]" />}>
                        Nouvelle compagnie
                    </Button>
                </div>
            </div>

            <section
                aria-label="Compagnies"
                className="rounded-xl border border-line-soft bg-white shadow-[0_1px_2px_rgba(26,26,26,0.05),0_2px_8px_-4px_rgba(26,26,26,0.08)]"
            >
                <div className="flex flex-wrap gap-2.5 border-b border-line-soft px-3.5 py-3">
                    <div className="relative min-w-[220px] flex-1">
                        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-[11px] size-[14px] -translate-y-1/2 text-ink-3" />
                        <input
                            type="search"
                            value={searchInput}
                            onChange={(event) => setSearchInput(event.target.value)}
                            placeholder="Rechercher une compagnie (nom ou code)"
                            aria-label="Rechercher une compagnie"
                            className="h-[38px] w-full rounded-[9px] border border-line bg-white pr-3 pl-[34px] text-[13.5px] placeholder:text-ink-3 focus:border-or focus:shadow-[0_0_0_3px_rgba(201,162,39,0.14)] focus:outline-none"
                        />
                    </div>
                    <Select
                        aria-label="Filtrer par statut"
                        className="w-full sm:w-48"
                        value={filters.status ?? ''}
                        onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value as CompanyFilters['status'], page: 1 }))}
                    >
                        <option value="">Tous les statuts</option>
                        <option value="active">Actives</option>
                        <option value="inactive">Désactivées</option>
                    </Select>
                </div>

                {companies.isError && (
                    <div className="p-4">
                        <FormAlert tone="error">{apiErrorMessage(companies.error)}</FormAlert>
                        <Button variant="secondary" onClick={() => void companies.refetch()}>
                            Réessayer
                        </Button>
                    </div>
                )}

                {companies.isPending && (
                    <p className="px-4 py-10 text-center text-sm text-ink-3" role="status">
                        Chargement des compagnies
                    </p>
                )}

                {companies.data && rows.length === 0 && (
                    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                        <span className="mb-2 flex size-16 items-center justify-center rounded-[18px] border border-dashed border-contour bg-linear-135 from-sable to-naturel text-or">
                            <Building aria-hidden="true" className="size-7" />
                        </span>
                        <h2 className="text-[15px] font-bold">Aucune compagnie</h2>
                        <p className="max-w-[440px] text-[12.5px] text-ink-2">
                            {filtered ? 'Aucune compagnie ne correspond à votre recherche ou au filtre choisi.' : 'Créez la première compagnie, puis son administrateur.'}
                        </p>
                    </div>
                )}

                {rows.length > 0 && (
                    <>
                        <CompaniesTable companies={rows} onEdit={setFormCompany} onAddAdministrator={setAdminFor} onToggleActive={setToToggle} />
                        {meta && (
                            <Pagination
                                page={meta.current_page}
                                lastPage={meta.last_page}
                                total={meta.total}
                                from={meta.from}
                                to={meta.to}
                                itemsLabel="compagnies"
                                onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
                            />
                        )}
                    </>
                )}
            </section>

            <CompanyFormDialog
                company={formCompany}
                onClose={() => setFormCompany(undefined)}
                onSaved={(company, created) => {
                    setFormCompany(undefined);
                    toast({ tone: 'success', title: created ? 'Compagnie créée' : 'Compagnie modifiée', message: `${company.code} · ${company.name}` });
                    if (created) setAdminFor(company);
                }}
            />

            <CompanyAdministratorDialog
                company={adminFor}
                onClose={() => setAdminFor(null)}
                onCreated={(user, password, mustChange) => {
                    setAdminFor(null);
                    if (password) {
                        setTemporary({ name: user.name, email: user.email, password, context: 'created', mustChange });
                    } else {
                        toast({ tone: 'success', title: 'Administrateur créé', message: `${user.name} se connecte avec le mot de passe défini.` });
                    }
                }}
            />

            <ConfirmDialog
                open={toToggle !== null}
                title={toToggle?.is_active ? 'Désactiver la compagnie' : 'Réactiver la compagnie'}
                subtitle={toToggle ? `${toToggle.code} · ${toToggle.name}` : undefined}
                confirmLabel={toToggle?.is_active ? 'Désactiver' : 'Réactiver'}
                danger={toToggle?.is_active ?? false}
                loading={activeMutation.isPending}
                onConfirm={confirmToggle}
                onCancel={() => setToToggle(null)}
            >
                {toToggle?.is_active
                    ? 'Tous les comptes de cette compagnie seront déconnectés et ne pourront plus se connecter. Aucune donnée n’est supprimée.'
                    : 'Les comptes actifs de cette compagnie pourront de nouveau se connecter.'}
            </ConfirmDialog>

            <TemporaryPasswordDialog data={temporary} onClose={() => setTemporary(null)} />
        </div>
    );
}
