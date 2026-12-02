import {
    Briefcase,
    Building,
    Building2,
    FolderOpen,
    FolderTree,
    Archive,
    ChevronDown,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
    History,
    KeyRound,
    LayoutDashboard,
    Layers,
    LogOut,
    Menu,
    Settings,
    Stamp,
    Users,
    X,
} from 'lucide-react';
import { useEffect, useId, useRef, useState, type ComponentType } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';

import type { CurrentUser } from '@/api/auth';
import { canViewDepartments } from '@/api/departments';
import { BrandMark, brandInitials } from '@/components/ui/BrandMark';
import { hasOrganizationModule, hasPermission, isEnterprise, useCurrentUser, useLogout } from '@/features/auth/useAuth';
import { useArchivesSummary } from '@/features/archives/useArchives';
import { GlobalSearch } from '@/features/header/GlobalSearch';
import { NotificationBell } from '@/features/header/NotificationBell';
import { useValidationSummary } from '@/features/validations/useValidations';
import { PLATFORM_NAME } from '@/lib/platform';

type NavItem = {
    to: string;
    label: string;
    icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>;
    /** Permission requise pour voir l'entrée (le serveur contrôle de son côté chaque requête). */
    permission?: string;
    /** Règle d'affichage propre au module, quand l'accès ne dépend pas d'une seule permission. */
    visible?: (user: CurrentUser | null | undefined) => boolean;
    /** Pastille de compteur (validations à traiter ou dépôts à suivre). */
    badge?: 'validations' | 'archives';
    /** Module du type d'organisation requis (02/12/2026). */
    module?: string;
    /** Libellé pour une entreprise, quand il diffère. */
    enterpriseLabel?: string;
};

type NavGroup = { label: string | null; items: NavItem[] };

const canSeeArchives = (user: CurrentUser | null | undefined) =>
    Boolean(user?.company) && hasOrganizationModule(user, 'archives') && ['archives.propose', 'archives.confirm', 'archives.reopen'].some((p) => hasPermission(user, p));

/**
 * Seuls les modules réellement disponibles figurent dans le menu, regroupés comme dans la maquette.
 * Les autres (explorateur, validations…) seront ajoutés au fil de leur développement.
 */
const NAV_GROUPS: NavGroup[] = [
    // Groupes de la maquette : Pilotage, Documents, Traitement (validations, archives), Administration.
    { label: 'Pilotage', items: [{ to: '/', label: 'Tableau de bord', icon: LayoutDashboard }] },
    {
        label: 'Documents',
        items: [
            { to: '/explorateur', label: 'Explorateur documentaire', icon: FolderTree, visible: (user) => Boolean(user?.company) },
            { to: '/clients', label: 'Clients', icon: Building2, module: 'clients' },
            { to: '/departements', label: 'Départements', enterpriseLabel: 'Services', icon: Briefcase, visible: canViewDepartments },
            {
                to: '/dossiers-permanents',
                label: 'Dossiers permanents',
                module: 'permanent',
                icon: FolderOpen,
                // Comme la maquette : pas pour les profils nominatifs (Stagiaire, Auditeur).
                visible: (user) => Boolean(user?.company) && user?.role?.scope !== 'nominatif' && !['stagiaire', 'auditeur'].includes(user?.role?.key ?? ''),
            },
            { to: '/exercices', label: 'Exercices annuels', icon: Layers, module: 'exercises' },
        ],
    },
    {
        label: 'Traitement',
        items: [
            {
                to: '/validations',
                label: 'Validations',
                icon: Stamp,
                badge: 'validations',
                // Comptes de compagnie qui valident ou soumettent (pas l'Auditeur, comme la maquette).
                visible: (user) => Boolean(user?.company) && (hasPermission(user, 'documents.validate') || hasPermission(user, 'documents.submit')),
            },
            {
                to: '/archives',
                label: 'Archives',
                icon: Archive,
                badge: 'archives',
                // Proposer, confirmer ou rouvrir (Directeur, Responsable GED, Administrateur de compagnie).
                visible: canSeeArchives,
            },
        ],
    },
    {
        label: 'Administration',
        items: [
            { to: '/administration/compagnies', label: 'Compagnies', icon: Building, permission: 'companies.manage' },
            { to: '/administration/utilisateurs', label: 'Utilisateurs et rôles', icon: Users, permission: 'users.manage' },
            { to: '/journal', label: 'Journal d\'activité', icon: History, permission: 'journal.view' },
            {
                to: '/parametres',
                label: 'Paramètres',
                icon: Settings,
                // Réglages d'une compagnie : Administrateur (tout) ou Responsable GED (sections documentaires).
                visible: (user) => Boolean(user?.company) && (hasPermission(user, 'settings.manage') || hasPermission(user, 'settings.documentary')),
            },
        ],
    },
];

const EXTRA_CRUMBS: Record<string, string> = {
    '/profil/mot-de-passe': 'Modifier mon mot de passe',
    '/acces-refuse': 'Accès refusé',
};

const COLLAPSE_KEY = 'ged.sidebar.collapsed';

function readCollapsed(): boolean {
    try {
        return window.localStorage.getItem(COLLAPSE_KEY) === '1';
    } catch {
        return false;
    }
}

export function AppLayout() {
    const [mobileNavOpen, setMobileNavOpen] = useState(false);
    const [collapsed, setCollapsed] = useState(readCollapsed);
    const location = useLocation();

    const toggleCollapsed = () =>
        setCollapsed((value) => {
            try {
                window.localStorage.setItem(COLLAPSE_KEY, value ? '0' : '1');
            } catch {
                // Préférence non mémorisée : sans conséquence.
            }
            return !value;
        });

    useEffect(() => {
        setMobileNavOpen(false);
    }, [location.pathname]);

    useEffect(() => {
        if (!mobileNavOpen) return;
        const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setMobileNavOpen(false);
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [mobileNavOpen]);

    return (
        <div className="min-h-screen lg:flex">
            <Sidebar className="hidden lg:flex" collapsed={collapsed} onToggleCollapsed={toggleCollapsed} />

            {mobileNavOpen && (
                <div className="fixed inset-0 z-40 lg:hidden">
                    <button
                        type="button"
                        aria-label="Fermer le menu"
                        className="absolute inset-0 bg-ebene/45"
                        onClick={() => setMobileNavOpen(false)}
                    />
                    <Sidebar className="relative z-10 flex h-full w-72 max-w-[85vw]" onClose={() => setMobileNavOpen(false)} />
                </div>
            )}

            <div className="flex min-w-0 flex-1 flex-col">
                <Topbar onOpenNav={() => setMobileNavOpen(true)} />
                <main id="contenu" className="mx-auto w-full max-w-[1560px] flex-1 px-4 py-6 sm:px-6">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}

type SidebarProps = { className?: string; onClose?: () => void; collapsed?: boolean; onToggleCollapsed?: () => void };

function Sidebar({ className = '', onClose, collapsed = false, onToggleCollapsed }: SidebarProps) {
    const { data: user } = useCurrentUser();
    const logoutMutation = useLogout();
    const navigate = useNavigate();
    const summary = useValidationSummary(Boolean(user?.company) && (hasPermission(user, 'documents.validate') || hasPermission(user, 'documents.submit')));
    const archivesSummary = useArchivesSummary(canSeeArchives(user) && hasPermission(user, 'archives.confirm'));
    const badgeCounts = { validations: summary.data?.count ?? 0, archives: archivesSummary.data?.count ?? 0 };

    return (
        <aside
            className={`bg-wood sticky top-0 h-screen shrink-0 flex-col border-r border-or/20 transition-[width] duration-200 lg:flex ${collapsed ? 'w-[78px]' : 'w-64'} ${className}`}
            aria-label="Navigation principale"
        >
            <div className={`flex min-h-16 items-center gap-3 border-b border-contour/15 ${collapsed ? 'justify-center px-0' : 'px-4'}`}>
                <BrandMark logoUrl={user?.company?.logo_url ?? null} initials={brandInitials(user?.company?.name ?? PLATFORM_NAME)} />
                <div className={`min-w-0 flex-1 ${collapsed ? 'hidden' : ''}`}>
                    <p className="truncate font-display text-sm font-extrabold tracking-wide text-[#f6efdd]" title={user?.company?.name}>
                        {user?.company ? user.company.short_name || user.company.name : user ? `Plateforme ${PLATFORM_NAME}` : PLATFORM_NAME}
                    </p>
                    <p className="text-[10.5px] tracking-[0.16em] text-contour uppercase">{user?.company?.type === 'entreprise' ? 'GED · Entreprise' : user?.company ? 'GED · Cabinet' : 'Gestion documentaire'}</p>
                </div>
                {onClose && (
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Fermer le menu"
                        className="inline-flex size-8 items-center justify-center rounded-lg text-contour hover:bg-contour/10"
                    >
                        <X aria-hidden="true" className="size-4" />
                    </button>
                )}
            </div>
            <nav className="flex-1 overflow-y-auto px-2.5 py-3">
                {NAV_GROUPS.map((group) => {
                    const items = group.items.filter(
                        (item) =>
                            (!item.permission || hasPermission(user, item.permission)) &&
                            (!item.module || hasOrganizationModule(user, item.module)) &&
                            (!item.visible || item.visible(user)),
                    ).map((item) => (item.enterpriseLabel && isEnterprise(user) ? { ...item, label: item.enterpriseLabel } : item));
                    if (items.length === 0) return null;

                    return (
                        <div key={group.label ?? 'principal'}>
                            {group.label && !collapsed && (
                                <p className="px-2.5 pt-3.5 pb-1.5 text-[10px] tracking-[1.8px] text-contour/70 uppercase">{group.label}</p>
                            )}
                            {collapsed && <div className="mx-3 my-2.5 border-t border-contour/15" aria-hidden="true" />}
                            <ul className="space-y-0.5">
                                {items.map(({ to, label, icon: Icon, badge }) => (
                                    <li key={to}>
                                        <NavLink
                                            to={to}
                                            end
                                            title={collapsed ? label : undefined}
                                            aria-label={collapsed ? label : undefined}
                                            className={({ isActive }) =>
                                                `relative flex items-center gap-3 rounded-lg text-sm font-medium transition-colors ${collapsed ? 'justify-center py-[11px]' : 'px-2.5 py-2'} ${
                                                    isActive
                                                        ? 'bg-or/15 text-[#f8f1dc] before:absolute before:inset-y-2 before:-left-2.5 before:w-[3px] before:rounded-sm before:bg-or'
                                                        : 'text-[#cfc6ae] hover:bg-contour/10 hover:text-[#f1e9d2]'
                                                }`
                                            }
                                        >
                                            <Icon aria-hidden="true" className="size-[17px] shrink-0 text-contour" />
                                            {!collapsed && label}
                                            {badge && badgeCounts[badge] > 0 && (
                                                <span
                                                    className={`rounded-full bg-or px-[7px] py-px text-[11px] font-bold tabular-nums text-ebene ${collapsed ? 'absolute top-1 right-2' : 'ml-auto'}`}
                                                >
                                                    <span aria-hidden="true">{badgeCounts[badge]}</span>
                                                    <span className="sr-only">{`, ${badgeCounts[badge]} à traiter`}</span>
                                                </span>
                                            )}
                                        </NavLink>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    );
                })}
            </nav>

            {/* Pied de la barre latérale (maquette : .sidebar-foot) : profil, déconnexion, réduction du menu. */}
            {user && (
                <div className={`flex items-center gap-2.5 border-t border-contour/15 p-3 ${collapsed ? 'flex-col' : ''}`}>
                    <span
                        aria-hidden="true"
                        className="inline-flex size-[30px] shrink-0 items-center justify-center rounded-[9px] border border-or-brun/35 bg-linear-135 from-sable to-contour text-[11px] font-bold text-ebene"
                    >
                        {initials(user.name)}
                    </span>
                    {!collapsed && (
                        <div className="min-w-0 flex-1">
                            <b className="block truncate text-[12.5px] font-semibold text-[#EFE7D0]">{user.name}</b>
                            <span className="block truncate text-[11px] text-contour/75">{user.role?.label ?? 'Aucun rôle'}</span>
                        </div>
                    )}
                    <button
                        type="button"
                        title="Se déconnecter"
                        aria-label="Se déconnecter"
                        disabled={logoutMutation.isPending}
                        onClick={() => logoutMutation.mutate(undefined, { onSettled: () => navigate('/connexion', { replace: true }) })}
                        className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-contour/20 text-contour/80 hover:bg-contour/10 hover:text-or-clair"
                    >
                        <LogOut aria-hidden="true" className="size-[15px]" />
                    </button>
                    {onToggleCollapsed && (
                        <button
                            type="button"
                            title={collapsed ? 'Déplier le menu' : 'Réduire le menu'}
                            aria-label={collapsed ? 'Déplier le menu' : 'Réduire le menu'}
                            onClick={onToggleCollapsed}
                            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-contour/20 text-contour/80 hover:bg-contour/10 hover:text-or-clair"
                        >
                            {collapsed ? <ChevronsRight aria-hidden="true" className="size-[15px]" /> : <ChevronsLeft aria-hidden="true" className="size-[15px]" />}
                        </button>
                    )}
                </div>
            )}
        </aside>
    );
}

/** Fil d'Ariane (maquette : .crumbs) : nom de la GED puis la page courante. */
function Breadcrumbs() {
    const { data: user } = useCurrentUser();
    const { pathname } = useLocation();
    const current =
        NAV_GROUPS.flatMap((group) => group.items).find((item) => item.to === pathname)?.label ?? EXTRA_CRUMBS[pathname] ?? null;
    const root = user?.company ? `GED ${user.company.short_name || user.company.name}` : 'Plateforme GED';

    return (
        <nav aria-label="Fil d'Ariane" className="hidden min-w-0 flex-1 items-center gap-1 sm:flex">
            <Link to="/" className={`rounded-md px-1.5 py-1 text-[13px] whitespace-nowrap hover:bg-sable hover:text-or-brun ${current === null || pathname === '/' ? 'font-semibold text-ebene' : 'text-ink-2'}`}>
                {root}
            </Link>
            {current && pathname !== '/' && (
                <>
                    <ChevronRight aria-hidden="true" className="size-3 shrink-0 text-contour" />
                    <span aria-current="page" className="truncate px-1.5 py-1 text-[13px] font-semibold text-ebene">
                        {current}
                    </span>
                </>
            )}
        </nav>
    );
}

/** Recherche globale et cloche (maquette : .g-search, notifications) : comptes de compagnie. */
function HeaderTools() {
    const { data: user } = useCurrentUser();
    if (!user?.company) return null;

    return (
        <>
            <GlobalSearch />
            <NotificationBell />
        </>
    );
}

function Topbar({ onOpenNav }: { onOpenNav: () => void }) {
    return (
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-white/90 px-4 backdrop-blur sm:px-6">
            <button
                type="button"
                onClick={onOpenNav}
                aria-label="Ouvrir le menu"
                className="inline-flex size-9 items-center justify-center rounded-lg border border-line bg-white text-ink-2 hover:bg-sable lg:hidden"
            >
                <Menu aria-hidden="true" className="size-4" />
            </button>

            <Breadcrumbs />

            <div className="ml-auto flex min-w-0 items-center gap-2.5">
                <HeaderTools />
                <UserMenu />
            </div>
        </header>
    );
}

function initials(name: string): string {
    const words = name.trim().split(/\s+/);

    return ((words[0]?.charAt(0) ?? '?') + (words[1]?.charAt(0) ?? '')).toUpperCase();
}

/** Bloc du profil (maquette : .user-chip) avec son menu : mot de passe et déconnexion. */
function UserMenu() {
    const { data: user } = useCurrentUser();
    const logoutMutation = useLogout();
    const navigate = useNavigate();
    const location = useLocation();
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const menuId = useId();

    useEffect(() => {
        setOpen(false);
    }, [location.pathname]);

    useEffect(() => {
        if (!open) return;
        const onPointer = (event: MouseEvent) => {
            if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
        };
        const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
        document.addEventListener('mousedown', onPointer);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onPointer);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    if (!user) return null;

    const onLogout = () => {
        logoutMutation.mutate(undefined, {
            onSettled: () => navigate('/connexion', { replace: true }),
        });
    };

    const itemClass =
        'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-ink hover:bg-sable hover:text-or-brun';

    return (
        <div ref={containerRef} className="relative">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={open}
                aria-controls={open ? menuId : undefined}
                aria-label={`Menu du profil de ${user.name}`}
                className="flex items-center gap-[9px] rounded-[11px] border border-line bg-white py-[5px] pr-2.5 pl-1.5 hover:bg-sable"
            >
                <span
                    aria-hidden="true"
                    className="inline-flex size-[30px] shrink-0 items-center justify-center rounded-[9px] border border-or-brun/35 bg-linear-135 from-sable to-contour text-[11px] font-bold tracking-[0.4px] text-ebene"
                >
                    {initials(user.name)}
                </span>
                <span className="hidden min-w-0 text-left leading-[1.15] sm:block">
                    <span className="block max-w-[160px] truncate text-[12.5px] font-semibold text-ebene">{user.name}</span>
                    <span className="block text-[10.5px] font-semibold text-or-brun">
                        {user.role?.label ?? 'Aucun rôle attribué'}
                    </span>
                </span>
                <ChevronDown aria-hidden="true" className="size-3.5 text-ink-2" />
            </button>

            {open && (
                <div
                    id={menuId}
                    role="menu"
                    aria-label="Profil"
                    className="absolute top-[calc(100%+8px)] right-0 z-40 w-64 overflow-hidden rounded-[14px] border border-line bg-white/96 p-1.5 shadow-[0_24px_60px_-20px_rgba(26,26,26,0.35)] backdrop-blur"
                >
                    <div className="border-b border-line-soft px-3 pt-1.5 pb-2.5">
                        <p className="truncate text-[13px] font-semibold text-ebene">{user.name}</p>
                        <p className="truncate text-[11.5px] text-ink-3">{user.email}</p>
                    </div>
                    <div className="pt-1.5">
                        <Link role="menuitem" to="/profil/mot-de-passe" className={itemClass}>
                            <KeyRound aria-hidden="true" className="size-4 text-or-brun" />
                            Modifier mon mot de passe
                        </Link>
                        <button
                            type="button"
                            role="menuitem"
                            onClick={onLogout}
                            disabled={logoutMutation.isPending}
                            className={itemClass}
                        >
                            <LogOut aria-hidden="true" className="size-4 text-or-brun" />
                            {logoutMutation.isPending ? 'Déconnexion en cours' : 'Se déconnecter'}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
