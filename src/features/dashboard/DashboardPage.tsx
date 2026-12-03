import { useQuery } from '@tanstack/react-query';
import {
    AlertTriangle,
    Archive,
    ArrowRight,
    Bell,
    Briefcase,
    Building,
    CircleCheck,
    CircleX,
    Clock,
    FileSignature,
    FileText,
    FolderOpen,
    History,
    Info,
    Key,
    Layers,
    Lock,
    Shield,
    Upload,
    User,
    Users,
    type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';

import { fetchDashboard, type DashboardKpi, type DashboardTone } from '@/api/dashboard';
import { apiErrorMessage } from '@/api/client';
import { FormAlert } from '@/components/form/FormAlert';
import { useCurrentUser } from '@/features/auth/useAuth';
import { formatDate } from '@/lib/format';

const ICONS: Record<string, LucideIcon> = {
    archive: Archive,
    briefcase: Briefcase,
    building: Building,
    'circle-x': CircleX,
    clock: Clock,
    'file-signature': FileSignature,
    'file-text': FileText,
    key: Key,
    layers: Layers,
    lock: Lock,
    shield: Shield,
    upload: Upload,
    user: User,
    users: Users,
};

const cardClass = 'rounded-xl border border-line-soft bg-white shadow-[0_1px_2px_rgba(26,26,26,0.05),0_2px_8px_-4px_rgba(26,26,26,0.08)]';

const KPI_ICON_TONE: Record<DashboardTone, string> = {
    gold: 'border-contour/45 bg-sable text-or-brun',
    red: 'border-danger/30 bg-danger-bg text-danger',
    green: 'border-ok/30 bg-ok-bg text-ok',
};

const ALERT_TONE: Record<DashboardTone, string> = { gold: 'text-or-brun', red: 'text-danger', green: 'text-ok' };

function initials(name: string): string {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]!.toUpperCase())
        .join('');
}

function Card({ title, icon: Icon, action, children }: { title: string; icon: LucideIcon; action?: ReactNode; children: ReactNode }) {
    return (
        <section aria-label={title} className={cardClass}>
            <div className="flex items-center justify-between gap-3 border-b border-line-soft px-4 py-3.5">
                <h2 className="flex items-center gap-2 text-[14.5px] font-bold">
                    <Icon aria-hidden="true" className="size-4 text-or-brun" /> {title}
                </h2>
                {action}
            </div>
            <div className="p-4">{children}</div>
        </section>
    );
}

function Empty({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
    return (
        <div className="px-3.5 py-10 text-center text-[12.5px] text-ink-3">
            <Icon aria-hidden="true" className="mx-auto mb-2.5 size-[22px] text-contour" />
            <p>{children}</p>
        </div>
    );
}

function Kpi({ kpi }: { kpi: DashboardKpi }) {
    const Icon = ICONS[kpi.icon] ?? Info;
    const content = (
        <>
            <span className={`mb-2.5 inline-flex size-[34px] items-center justify-center rounded-[10px] border ${KPI_ICON_TONE[kpi.tone ?? 'gold']}`}>
                <Icon aria-hidden="true" className="size-[17px]" />
            </span>
            <div className="text-[26px] leading-none font-extrabold tracking-[-0.5px] text-ebene tabular-nums">{kpi.value ?? '—'}</div>
            <div className="mt-1 text-[11.5px] font-medium text-ink-2">{kpi.label}</div>
            {kpi.value === null && kpi.hint && <div className="mt-1.5 text-[11px] text-or-brun">{kpi.hint}</div>}
        </>
    );
    const base = `group relative block overflow-hidden ${cardClass} px-4 py-3.5 text-left`;

    if (!kpi.link) {
        return (
            <div className={base} aria-label={`${kpi.label} : ${kpi.value ?? 'non disponible'}`}>
                {content}
            </div>
        );
    }

    return (
        <Link
            to={kpi.link}
            className={`${base} transition-[transform,box-shadow,border-color] duration-150 after:absolute after:inset-y-0 after:left-0 after:w-[3px] after:bg-or after:opacity-0 after:transition-opacity hover:-translate-y-0.5 hover:border-contour hover:shadow-[0_6px_18px_-8px_rgba(26,26,26,0.18)] hover:after:opacity-100`}
        >
            {content}
        </Link>
    );
}

/**
 * Tableau de bord (étape E, maquette « vDashboard ») : accueil, six indicateurs, activité récente,
 * derniers documents, répartition et alertes. Tous les chiffres viennent du serveur, dans le périmètre du compte.
 */
export function DashboardPage() {
    const navigate = useNavigate();
    const { data: me } = useCurrentUser();
    const dashboard = useQuery({ queryKey: ['dashboard'], queryFn: fetchDashboard, staleTime: 60 * 1000 });

    if (!me) return null;

    const data = dashboard.data;
    const platform = data?.scope === 'platform';
    const enterprise = data?.organization_type === 'entreprise';
    const barValue = (d: { clients?: number; documents?: number }) => (enterprise ? (d.documents ?? 0) : (d.clients ?? 0));
    const maxBar = Math.max(1, ...(data?.departments ?? []).map(barValue));
    const hasClients = me?.company?.modules ? me.company.modules.includes('clients') : true;
    const barTitle = platform ? 'Comptes actifs par compagnie' : enterprise ? 'Documents par service' : 'Clients par département';
    const firstName = me.name.split(/\s+/)[0] ?? me.name;

    return (
        <div>
            <h1 className="sr-only">Tableau de bord</h1>

            <div className={`relative mb-[18px] flex flex-wrap items-center gap-4 overflow-hidden ${cardClass} px-5 py-[18px] before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-linear-to-b before:from-or before:to-or-brun`}>
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-ebene text-[15px] font-bold text-or-clair" aria-hidden="true">
                    {initials(me.name)}
                </span>
                <div className="min-w-0">
                    <h2 className="text-[17px] font-extrabold">Bonjour, {firstName}</h2>
                    <div className="mt-0.5 text-[12.5px] text-ink-2">
                        {me.role?.label ?? 'Aucun rôle'}
                        {me.department ? ` — ${me.department.name}` : me.company ? ` — ${me.company.name}` : ' — Plateforme GED'} · {formatDate(new Date().toISOString())}
                    </div>
                </div>
                {!platform && (
                    <div className="ml-auto flex flex-wrap items-center gap-2">
                        {hasClients ? (
                            <Link
                                to="/clients"
                                className="inline-flex h-[30px] items-center gap-[7px] rounded-lg bg-or px-2.5 text-xs font-semibold text-ebene hover:bg-or-brun hover:text-white"
                            >
                                <Building aria-hidden="true" className="size-3.5" /> Ouvrir les clients
                            </Link>
                        ) : (
                            <Link
                                to="/explorateur"
                                className="inline-flex h-[30px] items-center gap-[7px] rounded-lg bg-or px-2.5 text-xs font-semibold text-ebene hover:bg-or-brun hover:text-white"
                            >
                                <FolderOpen aria-hidden="true" className="size-3.5" /> Ouvrir les documents
                            </Link>
                        )}
                    </div>
                )}
            </div>

            {dashboard.isError && <FormAlert tone="error">{apiErrorMessage(dashboard.error)}</FormAlert>}
            {dashboard.isPending && (
                <p className="py-10 text-center text-sm text-ink-3" role="status">
                    Chargement du tableau de bord
                </p>
            )}

            {data && (
                <>
                    <div className="mb-[18px] grid grid-cols-2 gap-3.5 md:grid-cols-3 2xl:grid-cols-6">
                        {data.kpis.map((kpi) => (
                            <Kpi key={kpi.key} kpi={kpi} />
                        ))}
                    </div>

                    <div className="grid items-start gap-4 xl:grid-cols-[1.55fr_1fr]">
                        <div className="flex min-w-0 flex-col gap-4">
                            <Card title={platform ? 'Activité récente de la plateforme' : 'Activité récente'} icon={History}>
                                {data.activity === null ? (
                                    <Empty icon={Lock}>Le journal d'activité est réservé aux profils autorisés.</Empty>
                                ) : data.activity.length === 0 ? (
                                    <Empty icon={History}>Aucune activité enregistrée dans votre périmètre.</Empty>
                                ) : (
                                    <ul>
                                        {data.activity.map((entry) => (
                                            <li key={entry.id} className="flex items-start gap-[11px] border-b border-line-soft px-1 py-2.5 last:border-b-0">
                                                <span
                                                    className={`flex size-[30px] shrink-0 items-center justify-center rounded-[9px] ${entry.success ? 'border border-contour/50 bg-sable text-or-brun' : 'bg-danger-bg text-danger'}`}
                                                >
                                                    {entry.success ? <CircleCheck aria-hidden="true" className="size-3.5" /> : <AlertTriangle aria-hidden="true" className="size-3.5" />}
                                                </span>
                                                <span className="min-w-0 flex-1 text-[12.5px] leading-[1.45] text-ink">
                                                    <b className="font-semibold">{entry.who}</b> — {entry.label}
                                                    {entry.target && <span className="block truncate text-[11px] text-ink-3">{entry.target}</span>}
                                                </span>
                                                <time dateTime={entry.occurred_at} className="shrink-0 text-[11px] whitespace-nowrap text-ink-3">
                                                    {new Date(entry.occurred_at).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                                                </time>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </Card>

                            {!platform && (
                                <Card title="Derniers documents déposés" icon={Upload}>
                                    <Empty icon={FileText}>Les derniers dépôts apparaîtront ici avec la mise en service du module Documents.</Empty>
                                </Card>
                            )}
                        </div>

                        <div className="flex min-w-0 flex-col gap-4">
                            <Card title={barTitle} icon={platform ? Building : Briefcase}>
                                {data.departments.length === 0 ? (
                                    <Empty icon={Info}>{platform ? 'Aucune compagnie active.' : enterprise ? 'Aucun service actif.' : 'Aucun département actif.'}</Empty>
                                ) : (
                                    <ul aria-label={barTitle}>
                                        {data.departments.map((d) => (
                                            <li key={d.id} className="flex items-center gap-2.5 py-[7px]">
                                                <span className="w-[150px] shrink-0 truncate text-xs font-semibold text-ink-2" title={d.name}>
                                                    {d.name}
                                                </span>
                                                <span className="h-[9px] flex-1 overflow-hidden rounded-full border border-line-soft bg-naturel">
                                                    <span
                                                        className="block h-full min-w-1 rounded-full bg-linear-to-r from-or-brun to-or"
                                                        style={{ width: `${Math.round((barValue(d) / maxBar) * 100)}%` }}
                                                    />
                                                </span>
                                                <span className="w-[34px] text-right text-xs font-bold text-ebene tabular-nums">{barValue(d)}</span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </Card>

                            <Card title="Alertes et notifications" icon={Bell}>
                                {data.alerts.length === 0 ? (
                                    <Empty icon={CircleCheck}>Aucune alerte : tout est à jour dans votre périmètre.</Empty>
                                ) : (
                                    <ul>
                                        {data.alerts.map((alert) => {
                                            const Icon = ICONS[alert.icon] ?? Info;
                                            const body = (
                                                <>
                                                    <Icon aria-hidden="true" className={`mt-px size-[17px] shrink-0 ${ALERT_TONE[alert.tone]}`} />
                                                    <p className="text-[12.5px] leading-[1.45] text-ink">{alert.message}</p>
                                                    {alert.link && <ArrowRight aria-hidden="true" className="mt-0.5 ml-auto size-3.5 shrink-0 text-ink-3" />}
                                                </>
                                            );

                                            return (
                                                <li key={alert.message} className="border-b border-dashed border-line-soft last:border-b-0">
                                                    {alert.link ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => void navigate(alert.link!)}
                                                            className="flex w-full items-start gap-[11px] px-1 py-2.5 text-left hover:bg-[#FDF9EC]"
                                                        >
                                                            {body}
                                                        </button>
                                                    ) : (
                                                        <div className="flex items-start gap-[11px] px-1 py-2.5">{body}</div>
                                                    )}
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </Card>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
