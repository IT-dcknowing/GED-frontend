import { Pencil, Power, PowerOff, UserPlus } from 'lucide-react';

import type { Company } from '@/api/companies';
import { formatSize } from '@/api/explorer';
import { Badge } from '@/components/ui/Badge';

type CompaniesTableProps = {
    companies: Company[];
    onEdit: (company: Company) => void;
    onAddAdministrator: (company: Company) => void;
    onToggleActive: (company: Company) => void;
};

const headerClass =
    'sticky top-0 border-b border-line bg-linear-to-b from-[#fffefa] to-naturel px-3 py-2.5 text-left text-[10.5px] font-bold tracking-[1.2px] whitespace-nowrap text-ink-3 uppercase';
const iconButton =
    'inline-flex size-[30px] items-center justify-center rounded-lg border border-transparent text-ink-2 hover:border-line hover:bg-sable hover:text-or-brun';

/** Tableau des compagnies (étape A), construit avec les composants de la maquette (.tbl, .code-chip). */
export function CompaniesTable({ companies, onEdit, onAddAdministrator, onToggleActive }: CompaniesTableProps) {
    return (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-[13px]">
                <thead>
                    <tr>
                        <th scope="col" className={headerClass}>Code</th>
                        <th scope="col" className={headerClass}>Compagnie</th>
                        <th scope="col" className={headerClass}>Type</th>
                        <th scope="col" className={headerClass}>Administrateurs</th>
                        <th scope="col" className={`${headerClass} text-right`}>Comptes</th>
                        <th scope="col" className={`${headerClass} text-right`}>Stockage</th>
                        <th scope="col" className={headerClass}>Statut</th>
                        <th scope="col" className={`${headerClass} text-right`}>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    {companies.map((company) => {
                        const contact = [company.email, company.phone].filter(Boolean).join(' · ');
                        const administrators = company.administrators ?? [];

                        return (
                            <tr key={company.id} className="border-b border-line-soft last:border-b-0 hover:bg-sable/45">
                                <td className="px-3 py-2.5 align-top whitespace-nowrap">
                                    <span className="inline-flex rounded-md bg-ebene px-2 py-[3px] font-mono text-[11px] tracking-[0.3px] text-or-clair">
                                        {company.code}
                                    </span>
                                </td>
                                <td className="px-3 py-2.5 align-top">
                                    <span className="block text-[13.5px] font-semibold text-ebene">{company.name}</span>
                                    {contact && <span className="mt-0.5 block text-[11.5px] text-ink-3">{contact}</span>}
                                </td>
                                <td className="px-3 py-2.5 align-top text-[12.5px] whitespace-nowrap text-ink-2">{company.type_label ?? 'Cabinet'}</td>
                                <td className="px-3 py-2.5 align-top text-[12.5px]">
                                    {administrators.length === 0 ? (
                                        <span className="text-ink-3">Aucun administrateur</span>
                                    ) : (
                                        <ul className="space-y-0.5">
                                            {administrators.map((admin) => (
                                                <li key={admin.id} className={admin.is_active ? 'text-ink' : 'text-ink-3'}>
                                                    {admin.name}
                                                    <span className="ml-1 text-[11.5px] text-ink-3">{admin.email}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </td>
                                <td className="px-3 py-2.5 text-right align-top text-[12.5px] text-ink-2 tabular-nums">{company.users_count ?? 0}</td>
                                <td className="px-3 py-2.5 text-right align-top text-[12.5px] whitespace-nowrap text-ink-2 tabular-nums">
                                    {formatSize(company.storage_used_bytes ?? 0)}
                                    <span className="block text-[11.5px] text-ink-3">{company.storage_quota_gb ? `sur ${company.storage_quota_gb} Go` : 'illimité'}</span>
                                </td>
                                <td className="px-3 py-2.5 align-top">
                                    {company.is_active ? <Badge tone="green">Active</Badge> : <Badge tone="grey">Désactivée</Badge>}
                                </td>
                                <td className="px-3 py-2.5 text-right align-top whitespace-nowrap">
                                    <span className="inline-flex items-center gap-0.5">
                                        <button type="button" onClick={() => onEdit(company)} aria-label={`Modifier ${company.name}`} title="Modifier" className={iconButton}>
                                            <Pencil aria-hidden="true" className="size-[15px]" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => onAddAdministrator(company)}
                                            aria-label={`Ajouter un administrateur à ${company.name}`}
                                            title="Ajouter un administrateur"
                                            className={iconButton}
                                        >
                                            <UserPlus aria-hidden="true" className="size-[15px]" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => onToggleActive(company)}
                                            aria-label={`${company.is_active ? 'Désactiver' : 'Réactiver'} ${company.name}`}
                                            title={company.is_active ? 'Désactiver' : 'Réactiver'}
                                            className={iconButton}
                                        >
                                            {company.is_active ? <PowerOff aria-hidden="true" className="size-[15px]" /> : <Power aria-hidden="true" className="size-[15px]" />}
                                        </button>
                                    </span>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}
