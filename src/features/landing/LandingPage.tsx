import {
    ArrowRight,
    Check,
    ChevronRight,
    FileCheck,
    FileText,
    Folder,
    FolderOpen,
    FolderTree,
    Info,
    Lock,
    LogIn,
    MapPin,
    Menu,
    ShieldCheck,
    X,
    type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Link } from 'react-router';

import { APP_LOGO_URL, PLATFORM_NAME } from '@/lib/platform';

import {
    CABINET_TREE,
    CONVENTIONS,
    ENTREPRISE_TREE,
    FEATURES,
    MODULES,
    ROLES,
    SECURITY,
    type Card,
    type TreeNode,
} from './content';

/*
| Page de présentation publique (09/12/2026), adaptée de la maquette fournie : affichée à la racine
| du site aux visiteurs non connectés ; une personne connectée arrive sur son tableau de bord.
| Aucune ressource externe ni script intégré (politique de contenu du serveur) : polices, icônes
| et couleurs sont celles de l'application. DC-KNOWING y figure comme éditeur de la plateforme.
*/

const EDITOR = 'DC-KNOWING';

const cn = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(' ');

const NAV = [
    { id: 'fonctionnalites', label: 'Fonctionnalités' },
    { id: 'modules', label: 'Modules' },
    { id: 'roles', label: 'Rôles' },
    { id: 'arborescence', label: 'Arborescence' },
    { id: 'securite', label: 'Sécurité' },
] as const;

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/**
 * Défilement vers une section sans changer l'adresse de la page. Avec afterLayout, le défilement
 * attend la mise en page suivante (menu mobile refermé : le contenu est remonté).
 */
function scrollToSection(event: MouseEvent<HTMLAnchorElement>, id: string, afterLayout = false) {
    const target = document.getElementById(id);

    if (!target) return;
    event.preventDefault();
    const go = () => target.scrollIntoView?.({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });

    if (afterLayout) {
        requestAnimationFrame(() => requestAnimationFrame(go));
    } else {
        go();
    }
}

/** Apparition au défilement ; contenu visible d'emblée sans IntersectionObserver ou si les animations sont réduites. */
function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
    const ref = useRef<HTMLDivElement>(null);
    const [shown, setShown] = useState(() => typeof IntersectionObserver === 'undefined' || reducedMotion());

    useEffect(() => {
        const element = ref.current;

        if (shown || !element) return;

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry?.isIntersecting) {
                    setShown(true);
                    observer.disconnect();
                }
            },
            { threshold: 0.12 },
        );
        observer.observe(element);

        return () => observer.disconnect();
    }, [shown]);

    return (
        <div ref={ref} className={cn('reveal', shown && 'is-in', className)} style={delay ? { transitionDelay: `${delay * 0.08}s` } : undefined}>
            {children}
        </div>
    );
}

/** Compteur animé à la première apparition ; affiche directement la valeur sinon. */
function Counter({ value }: { value: number }) {
    const ref = useRef<HTMLSpanElement>(null);
    const [current, setCurrent] = useState(value);

    useEffect(() => {
        const element = ref.current;

        if (!element || typeof IntersectionObserver === 'undefined' || reducedMotion()) return;

        let frame = 0;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (!entry?.isIntersecting) return;
                observer.disconnect();
                const start = performance.now();
                const step = (now: number) => {
                    const progress = Math.min(1, (now - start) / 900);
                    setCurrent(Math.round(value * (1 - Math.pow(1 - progress, 3))));
                    if (progress < 1) frame = requestAnimationFrame(step);
                };
                setCurrent(0);
                frame = requestAnimationFrame(step);
            },
            { threshold: 0.6 },
        );
        observer.observe(element);

        return () => {
            observer.disconnect();
            cancelAnimationFrame(frame);
        };
    }, [value]);

    return <span ref={ref}>{current}</span>;
}

const BTN = 'inline-flex items-center gap-2 rounded-[11px] px-[22px] py-3 text-[15px] font-semibold whitespace-nowrap transition hover:-translate-y-px';
const BTN_PRIMARY = cn(BTN, 'bg-gradient-to-br from-or to-or-clair text-ebene shadow-[0_10px_24px_-10px_rgba(201,162,39,0.55)] hover:shadow-[0_14px_30px_-10px_rgba(201,162,39,0.7)]');
const BTN_GHOST = cn(BTN, 'border border-contour/40 text-[#f8f1dc] hover:border-or-clair hover:bg-or-clair/8');

function SectionHead({ eyebrow, title, lead, dark = false }: { eyebrow: string; title: ReactNode; lead: string; dark?: boolean }) {
    return (
        <Reveal className="mx-auto mb-[52px] max-w-[700px] text-center">
            <p className={cn('mb-4 inline-flex items-center gap-2.5 text-xs font-bold tracking-[1.8px] uppercase', dark ? 'text-or-clair' : 'text-or-brun')}>
                <span aria-hidden="true" className="h-0.5 w-[26px] rounded bg-gradient-to-r from-or to-or-clair" />
                {eyebrow}
                <span aria-hidden="true" className="h-0.5 w-[26px] rounded bg-gradient-to-r from-or-clair to-or" />
            </p>
            <h2 className={cn('text-[26px] font-extrabold tracking-[-0.5px] md:text-[34px]', dark && 'text-[#f8f1dc]')}>{title}</h2>
            <p className={cn('mt-3.5 text-[16.5px] leading-[1.7]', dark ? 'text-[#a99f85]' : 'text-ink-2')}>{lead}</p>
        </Reveal>
    );
}

function IconBox({ icon: Icon, className, small = false }: { icon: LucideIcon; className?: string; small?: boolean }) {
    return (
        <span
            className={cn(
                'inline-flex shrink-0 items-center justify-center rounded-[13px] bg-gradient-to-br from-or to-or-clair text-ebene',
                small ? 'size-[42px]' : 'size-[46px]',
                className,
            )}
        >
            <Icon aria-hidden="true" className="size-5" />
        </span>
    );
}

function LoginLink({ className, children }: { className: string; children: ReactNode }) {
    return (
        <Link to="/connexion" className={className}>
            {children}
        </Link>
    );
}

/* ------------------------------------------------------------------ En-tête */

function Header() {
    const [scrolled, setScrolled] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 8);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });

        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    const navLink = (id: string, label: string, mobile = false) => (
        <a
            key={id}
            href={`#${id}`}
            onClick={(event) => {
                setMenuOpen(false);
                scrollToSection(event, id, mobile);
            }}
            className={
                mobile
                    ? 'border-b border-contour/10 px-1.5 py-3 text-[15px] font-medium text-[#d8d0b8]'
                    : 'rounded-[9px] px-3 py-2 text-sm font-medium text-[#c9c1ab] transition hover:bg-or-clair/9 hover:text-sable'
            }
        >
            {label}
        </a>
    );

    return (
        <header className={cn('bg-wood sticky top-0 z-50 border-b border-contour/16 transition-shadow', scrolled && 'shadow-[0_10px_30px_-12px_rgba(0,0,0,0.55)]')}>
            <div className="mx-auto flex h-[68px] max-w-[1180px] items-center gap-6 px-7">
                <Link to="/" className="flex items-center gap-3" aria-label={`${PLATFORM_NAME}, accueil`}>
                    <img src={APP_LOGO_URL} alt="" width={720} height={388} className="h-10 w-auto" />
                    {/* Signature : ce qu'est le produit, puis son éditeur (09/12/2026). */}
                    <span className="hidden border-l border-or/40 pl-3.5 sm:block">
                        <span className="block text-sm leading-tight font-semibold text-[#f8f1dc]">Gestion documentaire</span>
                        <span className="mt-1 block text-[11px] leading-tight text-or-clair">
                            par <b className="font-bold tracking-[1px]">{EDITOR}</b>
                        </span>
                    </span>
                </Link>

                <nav aria-label="Navigation principale" className="ml-auto hidden items-center gap-1 lg:flex">
                    {NAV.map(({ id, label }) => navLink(id, label))}
                </nav>

                <div className="ml-auto flex items-center gap-3 lg:ml-1.5">
                    <span className="hidden sm:block">
                        <LoginLink className="inline-flex items-center gap-2 rounded-[10px] bg-gradient-to-br from-or to-or-clair px-4 py-2 text-sm font-semibold whitespace-nowrap text-ebene shadow-[0_10px_24px_-10px_rgba(201,162,39,0.55)] transition hover:-translate-y-px">
                            <LogIn aria-hidden="true" className="size-4" />
                            Se connecter
                        </LoginLink>
                    </span>
                    <button
                        type="button"
                        onClick={() => setMenuOpen((open) => !open)}
                        aria-expanded={menuOpen}
                        aria-controls="landing-mobile-nav"
                        aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
                        className="inline-flex size-[42px] items-center justify-center rounded-[10px] border border-contour/16 bg-or-clair/6 text-sable lg:hidden"
                    >
                        {menuOpen ? <X aria-hidden="true" className="size-5" /> : <Menu aria-hidden="true" className="size-5" />}
                    </button>
                </div>
            </div>

            {menuOpen && (
                <nav id="landing-mobile-nav" aria-label="Navigation mobile" className="flex flex-col border-t border-contour/16 px-5 pt-2.5 pb-5 lg:hidden">
                    {NAV.map(({ id, label }) => navLink(id, label, true))}
                    <Link to="/connexion" className="px-1.5 py-3 text-[15px] font-semibold text-or-clair">
                        Se connecter →
                    </Link>
                </nav>
            )}
        </header>
    );
}

/* ------------------------------------------------------------------ Accueil */

const STATS = [
    { value: 8, suffix: '', label: 'rôles prédéfinis, ajustables' },
    { value: 2, suffix: '', label: 'types d\'organisation : cabinet ou entreprise' },
    { value: 256, suffix: '', label: 'bits : chiffrement AES de chaque fichier' },
    { value: 100, suffix: ' %', label: 'des accès contrôlés par le serveur' },
];

function AppPreview() {
    const row = 'flex items-center gap-2 rounded-lg py-1.5 pr-2 text-[13px]';

    return (
        <div className="relative">
            <div
                role="img"
                aria-label="Aperçu de l'explorateur documentaire : un dossier client avec À classer, 00_PERMANENT et l'exercice 2026"
                className="overflow-hidden rounded-2xl border border-contour/28 bg-white shadow-[0_24px_60px_-20px_rgba(26,26,26,0.35)]"
            >
                <div className="flex items-center gap-3 border-b border-contour/16 bg-[#23211e] px-4 py-[11px]">
                    <span aria-hidden="true" className="flex gap-1.5">
                        <i className="block size-[11px] rounded-full bg-or" />
                        <i className="block size-[11px] rounded-full bg-[#3a362f]" />
                        <i className="block size-[11px] rounded-full bg-[#3a362f]" />
                    </span>
                    <span className="truncate text-[12.5px] font-medium text-[#b7ad92]">{PLATFORM_NAME} — Explorateur documentaire</span>
                    <span className="ml-auto hidden rounded-full border border-contour/30 px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap text-or-clair sm:inline">
                        Rôle : Responsable GED
                    </span>
                </div>
                <div className="flex bg-naturel">
                    <div className="min-w-0 flex-1 px-3 pt-3.5 pb-4">
                        <p className={cn(row, 'font-bold text-ebene')}>
                            <FolderOpen className="size-4 shrink-0 text-or" />
                            <span className="truncate">CLI-0001 CLIENT EXEMPLE SA</span>
                        </p>
                        <p className={cn(row, 'pl-[22px] text-ink')}>
                            <Folder className="size-3.5 shrink-0 text-or-brun" />
                            <span className="truncate">À classer</span>
                            <span className="ml-auto text-[11px] font-semibold text-ink-3">3</span>
                        </p>
                        <p className={cn(row, 'pl-[22px] text-ink')}>
                            <FolderOpen className="size-3.5 shrink-0 text-or-brun" />
                            <span className="truncate">00_PERMANENT</span>
                        </p>
                        <p className={cn(row, 'pl-[42px] text-ink')}>
                            <Folder className="size-3.5 shrink-0 text-or-brun" />
                            <span className="truncate">01 Juridique</span>
                        </p>
                        <p className={cn(row, 'pl-[42px] text-ink-2')}>
                            <Lock className="size-3.5 shrink-0 text-or-brun" />
                            <span className="truncate">06 Relation cabinet › KYC</span>
                            <span className="shrink-0 rounded-full border border-or/28 bg-or/12 px-[7px] py-px text-[9.5px] font-bold tracking-[0.4px] text-or-brun uppercase">
                                Restreint
                            </span>
                        </p>
                        <p className={cn(row, 'pl-[22px] text-ink')}>
                            <FolderOpen className="size-3.5 shrink-0 text-or-brun" />
                            <span className="truncate">EX_2026</span>
                        </p>
                        <p className={cn(row, 'pl-[42px] text-ink')}>
                            <Folder className="size-3.5 shrink-0 text-or-brun" />
                            <span className="truncate">01 Pièces comptables</span>
                        </p>
                        <p className="mt-0.5 ml-[62px] inline-flex max-w-[calc(100%-62px)] items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1 text-[11.5px] font-medium text-ink-2">
                            <FileText className="size-3.5 shrink-0 text-or-brun" />
                            <span className="truncate">Facture-fournisseur-mars.pdf</span>
                            <b className="text-[10.5px] font-bold tracking-[0.3px] text-ok">APPROUVÉ</b>
                        </p>
                        <p className={cn(row, 'pl-[42px] text-ink')}>
                            <Folder className="size-3.5 shrink-0 text-or-brun" />
                            <span className="truncate">05 États financiers</span>
                        </p>
                    </div>
                    <div className="hidden w-[148px] shrink-0 border-l border-line-soft bg-white p-3.5 sm:block">
                        {[
                            { label: 'Documents', value: '126' },
                            { label: 'À valider', value: '14', bar: 38 },
                            { label: 'Déposés ce mois', value: '52', bar: 72 },
                            { label: 'Refusés', value: '3', bar: 8 },
                        ].map((kpi) => (
                            <div key={kpi.label} className="mb-3.5">
                                <p className="text-[10px] font-semibold tracking-[0.8px] text-ink-3 uppercase">{kpi.label}</p>
                                <p className="font-display text-xl font-extrabold text-ebene">{kpi.value}</p>
                                {kpi.bar !== undefined && (
                                    <span className="mt-1 block h-1.5 overflow-hidden rounded-md bg-line-soft">
                                        <span className="block h-full rounded-md bg-gradient-to-r from-or to-or-clair" style={{ width: `${kpi.bar}%` }} />
                                    </span>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
                <div className="flex items-center gap-2.5 border-t border-line-soft bg-white px-4 py-2 text-[11.5px] text-ink-3">
                    <Check aria-hidden="true" className="size-3.5 text-ok" />
                    <span>Exemple fictif, à titre d&apos;illustration</span>
                </div>
            </div>
            <div aria-hidden="true" className="absolute right-2.5 -bottom-4 flex items-center gap-3 rounded-[13px] border border-contour/35 bg-[#23211e] px-4 py-3 shadow-[0_24px_60px_-20px_rgba(26,26,26,0.35)] lg:-right-3.5">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-gradient-to-br from-or to-or-clair text-ebene">
                    <FileCheck className="size-[18px]" />
                </span>
                <span>
                    <span className="block text-[13px] leading-tight font-semibold text-sable">Circuit de validation</span>
                    <span className="block text-[11px] text-[#a99f85]">Dépôt → étapes de validation → approuvé ou refusé avec motif</span>
                </span>
            </div>
        </div>
    );
}

function Hero() {
    return (
        <section className="bg-wood relative overflow-hidden text-[#ede7d3]">
            <div className="mx-auto grid grid-cols-1 max-w-[1180px] items-center gap-[54px] px-5 pt-16 pb-[90px] sm:px-7 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:pt-[84px] lg:pb-24">
                <div className="min-w-0">
                    <p className="inline-flex items-center gap-2 rounded-full border border-contour/35 bg-or-clair/7 px-3.5 py-[7px] text-[12.5px] font-semibold tracking-[1.4px] text-or-clair uppercase">
                        <ShieldCheck aria-hidden="true" className="size-3.5" /> Cabinets et entreprises
                    </p>
                    <h1 className="mt-[22px] text-[34px] leading-[1.14] font-extrabold tracking-[-0.8px] text-[#f8f1dc] md:text-[46px] lg:text-[52px]">
                        Centralisez, classez et sécurisez <em className="text-or-clair not-italic">tous vos documents</em> en une seule GED
                    </h1>
                    <p className="mt-[18px] max-w-[560px] text-[16.5px] leading-[1.7] text-[#b7ad92]">
                        {PLATFORM_NAME} est la Gestion Électronique des Documents des cabinets d&apos;expertise comptable et des
                        entreprises : une arborescence normalisée adaptée à votre organisation, des droits par rôle et par
                        périmètre, des circuits de validation et une traçabilité complète, du dépôt à l&apos;archivage.
                    </p>
                    <div className="mt-8 flex flex-wrap gap-3.5">
                        <LoginLink className={BTN_PRIMARY}>
                            Se connecter
                            <ArrowRight aria-hidden="true" className="size-[17px]" />
                        </LoginLink>
                        <a href="#modules" onClick={(event) => scrollToSection(event, 'modules')} className={BTN_GHOST}>
                            Découvrir les modules
                        </a>
                    </div>
                    <dl className="mt-11 grid grid-cols-2 gap-x-6 gap-y-[22px] sm:w-fit sm:grid-cols-4 sm:gap-[34px]">
                        {STATS.map((stat) => (
                            <div key={stat.label} className="relative min-w-0 pl-4">
                                <span aria-hidden="true" className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded bg-gradient-to-b from-or to-or-clair" />
                                <dt className="sr-only">{stat.label}</dt>
                                <dd className="font-display text-[26px] leading-[1.1] font-extrabold text-sable">
                                    <Counter value={stat.value} />
                                    {stat.suffix}
                                </dd>
                                <dd aria-hidden="true" className="mt-[3px] text-[12.5px] leading-[1.4] text-[#a99f85] sm:max-w-[140px]">
                                    {stat.label}
                                </dd>
                            </div>
                        ))}
                    </dl>
                </div>
                <Reveal className="max-w-[620px] lg:max-w-none">
                    <AppPreview />
                </Reveal>
            </div>
            <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 -bottom-px h-[90px] bg-gradient-to-t from-naturel to-transparent" />
        </section>
    );
}

function Strip() {
    return (
        <div className="border-b border-line-soft bg-white">
            <p className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-center gap-3.5 px-7 py-[18px] text-[13.5px] text-ink-2">
                <b className="font-semibold text-ebene">Une arborescence adaptée à votre organisation :</b>
                <span>Cabinets — clients, dossiers permanents, exercices annuels</span>
                <span aria-hidden="true" className="size-[5px] rounded-full bg-or" />
                <span>Entreprises — services, contrats, rubriques internes</span>
            </p>
        </div>
    );
}

/* ------------------------------------------------------------------ Sections */

function Features() {
    return (
        <section id="fonctionnalites" className="scroll-mt-[76px] bg-naturel py-16 md:py-[88px]">
            <div className="mx-auto max-w-[1180px] px-7">
                <SectionHead
                    eyebrow={`Pourquoi ${PLATFORM_NAME}`}
                    title={
                        <>
                            Une GED complète, <em className="text-or-brun not-italic">pensée pour votre organisation</em>
                        </>
                    }
                    lead="Fini les dossiers dispersés sur les disques partagés et les boîtes mail : la documentation de l'organisation et de ses clients est structurée selon des règles claires que chacun comprend."
                />
                <div className="grid grid-cols-1 gap-[22px] sm:grid-cols-2 lg:grid-cols-3">
                    {FEATURES.map((feature, index) => (
                        <Reveal key={feature.title} delay={index % 3}>
                            <article className="h-full rounded-[14px] border border-line bg-white px-6 py-[26px] transition hover:-translate-y-1 hover:border-contour hover:shadow-[0_2px_4px_rgba(26,26,26,0.04),0_14px_34px_-16px_rgba(26,26,26,0.2)]">
                                <IconBox icon={feature.icon} className="mb-[18px]" />
                                <h3 className="mb-2 text-[17px] font-bold">{feature.title}</h3>
                                <p className="text-sm leading-[1.65] text-ink-2">{feature.text}</p>
                            </article>
                        </Reveal>
                    ))}
                </div>
            </div>
        </section>
    );
}

function Modules() {
    return (
        <section id="modules" className="scroll-mt-[76px] border-y border-line-soft bg-white py-16 md:py-[88px]">
            <div className="mx-auto max-w-[1180px] px-7">
                <SectionHead
                    eyebrow={`${MODULES.length} modules`}
                    title={
                        <>
                            Du tableau de bord <em className="text-or-brun not-italic">à l&apos;archive</em>, tout est couvert
                        </>
                    }
                    lead="Le menu s'adapte au rôle connecté et au type d'organisation : chaque module ne s'affiche que si vous y êtes autorisé."
                />
                <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {MODULES.map((module, index) => (
                        <li key={module.title}>
                            <Reveal delay={index % 3} className="h-full">
                                <ModuleCard {...module} />
                            </Reveal>
                        </li>
                    ))}
                    <li>
                        <Reveal delay={2} className="h-full">
                            <div className="flex h-full items-start gap-4 rounded-[14px] border border-ebene bg-ebene p-5">
                                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-[11px] border border-contour/35 bg-or-clair/10 text-or-clair">
                                    <LogIn aria-hidden="true" className="size-[19px]" />
                                </span>
                                <div>
                                    <h3 className="mb-1 text-[15px] font-bold text-[#f8f1dc]">Votre menu, selon votre rôle</h3>
                                    <p className="text-[13px] leading-[1.55] text-[#a99f85]">Connectez-vous pour retrouver les modules ouverts à votre profil.</p>
                                    <Link to="/connexion" className="mt-2.5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-or-clair">
                                        Se connecter <ArrowRight aria-hidden="true" className="size-3.5" />
                                    </Link>
                                </div>
                            </div>
                        </Reveal>
                    </li>
                </ul>
            </div>
        </section>
    );
}

function ModuleCard({ icon: Icon, title, text, cabinetOnly }: Card & { cabinetOnly?: boolean }) {
    return (
        <article className="flex h-full items-start gap-4 rounded-[14px] border border-line bg-naturel p-5 transition hover:-translate-y-[3px] hover:border-contour hover:bg-white hover:shadow-[0_2px_4px_rgba(26,26,26,0.04),0_14px_34px_-16px_rgba(26,26,26,0.2)]">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-[11px] border border-contour bg-sable text-or-brun">
                <Icon aria-hidden="true" className="size-[19px]" />
            </span>
            <div>
                <h3 className="mb-1 flex flex-wrap items-center gap-2 text-[15px] font-bold">
                    {title}
                    {cabinetOnly && (
                        <span className="rounded-full border border-or/28 bg-or/12 px-2 py-px text-[9.5px] font-bold tracking-[0.4px] text-or-brun uppercase">Cabinet</span>
                    )}
                </h3>
                <p className="text-[13px] leading-[1.55] text-ink-2">{text}</p>
            </div>
        </article>
    );
}

function Roles() {
    return (
        <section id="roles" className="bg-wood scroll-mt-[76px] py-16 text-[#d8d0b8] md:py-[88px]">
            <div className="mx-auto max-w-[1180px] px-7">
                <SectionHead
                    dark
                    eyebrow="Accès et permissions"
                    title={
                        <>
                            {ROLES.length} rôles, <em className="text-or-clair not-italic">un périmètre</em> pour chacun
                        </>
                    }
                    lead="La sécurité commence par la visibilité : chaque rôle dispose d'un menu, d'espaces et d'actions qui lui sont propres, de l'administration de la plateforme à la simple lecture d'audit."
                />
                <ul className="grid grid-cols-1 gap-[18px] sm:grid-cols-2 lg:grid-cols-4">
                    {ROLES.map(({ icon: Icon, title, text, tag }, index) => (
                        <li key={title}>
                            <Reveal delay={index % 4} className="h-full">
                                <article className="h-full rounded-[14px] border border-contour/16 bg-[#23211e] px-5 py-[22px] transition hover:-translate-y-1 hover:border-contour/45 hover:bg-[#2e2b26]">
                                    <span className="mb-[15px] inline-flex size-[42px] items-center justify-center rounded-xl border border-contour/30 bg-or-clair/10 text-or-clair">
                                        <Icon aria-hidden="true" className="size-[19px]" />
                                    </span>
                                    <h3 className="mb-1.5 text-[15.5px] font-bold text-[#f8f1dc]">{title}</h3>
                                    <p className="text-[13px] leading-[1.6] text-[#a99f85]">{text}</p>
                                    {tag && (
                                        <span className="mt-[13px] inline-block rounded-full border border-contour/30 bg-or-clair/6 px-2.5 py-[3px] text-[10.5px] font-bold tracking-[0.5px] text-or-clair uppercase">
                                            {tag}
                                        </span>
                                    )}
                                </article>
                            </Reveal>
                        </li>
                    ))}
                </ul>
                <Reveal className="mt-[34px]">
                    <p className="flex items-start gap-3 rounded-xl border border-dashed border-contour/30 px-[18px] py-[15px] text-[13.5px] text-[#a99f85]">
                        <Info aria-hidden="true" className="mt-0.5 size-[17px] shrink-0 text-or-clair" />
                        <span>
                            Les droits de chaque rôle sont ajustables par l&apos;administrateur de l&apos;organisation, dans la limite de ses
                            propres droits. Les accès sont ouverts par l&apos;administrateur : il n&apos;existe pas d&apos;inscription libre.
                        </span>
                    </p>
                </Reveal>
            </div>
        </section>
    );
}

function TreeBranch({ node, depth }: { node: TreeNode; depth: number }) {
    const [open, setOpen] = useState(Boolean(node.open));
    const hasChildren = Boolean(node.children?.length);
    const padding = { paddingLeft: `${depth * 18 + 4}px` };

    if (node.ghost) {
        return (
            <li className="flex items-center gap-2 py-1.5 text-[13.5px] text-ink-3 italic" style={padding}>
                <span className="w-4" />
                <Folder aria-hidden="true" className="size-[15px]" />
                {node.name}
            </li>
        );
    }

    const icon = node.locked ? (
        <Lock aria-hidden="true" className="size-3.5 shrink-0 text-or-brun" />
    ) : hasChildren && open ? (
        <FolderOpen aria-hidden="true" className={cn('size-4 shrink-0', depth === 0 ? 'text-or' : 'text-or-brun')} />
    ) : (
        <Folder aria-hidden="true" className={cn('size-4 shrink-0', depth === 0 ? 'text-or' : 'text-or-brun')} />
    );
    const content = (
        <>
            <span aria-hidden="true" className="inline-flex w-4 shrink-0 text-ink-3">
                {hasChildren && <ChevronRight className={cn('size-[13px] transition-transform', open && 'rotate-90')} />}
            </span>
            {icon}
            <span className={cn('truncate', node.locked && 'text-ink-2')}>{node.name}</span>
            {node.locked && (
                <span className="shrink-0 rounded-full border border-or/28 bg-or/12 px-[7px] py-px text-[9.5px] font-bold tracking-[0.4px] text-or-brun uppercase">
                    Restreint
                </span>
            )}
            {hasChildren && <span className="ml-auto shrink-0 text-[11px] font-semibold text-ink-3">{node.children?.length}</span>}
        </>
    );
    const rowClass = cn(
        'flex w-full items-center gap-2 rounded-lg py-1.5 pr-2 text-left',
        depth === 0 ? 'text-sm font-bold text-ebene' : 'text-[13.5px] text-ink',
    );

    return (
        <li>
            {hasChildren ? (
                <button type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)} className={cn(rowClass, 'cursor-pointer hover:bg-sable')} style={padding}>
                    {content}
                </button>
            ) : (
                <span className={rowClass} style={padding}>
                    {content}
                </span>
            )}
            {hasChildren && open && (
                <ul>
                    {node.children?.map((child) => (
                        <TreeBranch key={child.name} node={child} depth={depth + 1} />
                    ))}
                </ul>
            )}
        </li>
    );
}

function Tree() {
    const [kind, setKind] = useState<'cabinet' | 'entreprise'>('cabinet');
    const tree = kind === 'cabinet' ? CABINET_TREE : ENTREPRISE_TREE;

    return (
        <section id="arborescence" className="scroll-mt-[76px] bg-naturel py-16 md:py-[88px]">
            <div className="mx-auto grid grid-cols-1 max-w-[1180px] items-center gap-11 px-7 lg:grid-cols-[0.92fr_1.08fr] lg:gap-[54px]">
                <Reveal>
                    <p className="mb-4 inline-flex items-center gap-2.5 text-xs font-bold tracking-[1.8px] text-or-brun uppercase">
                        <span aria-hidden="true" className="h-0.5 w-[26px] rounded bg-gradient-to-r from-or to-or-clair" />
                        Arborescence normalisée
                    </p>
                    <h2 className="text-[26px] font-extrabold tracking-[-0.5px] md:text-[34px]">
                        Une structure <em className="text-or-brun not-italic">unique et explicite</em>
                    </h2>
                    <p className="mt-3.5 text-[16.5px] leading-[1.7] text-ink-2">
                        L&apos;arborescence est créée automatiquement selon le type d&apos;organisation : chaque rubrique porte un numéro
                        qui indique sa place. Dépliez les dossiers de l&apos;aperçu pour explorer.
                    </p>
                    <div className="mt-[26px] flex flex-col gap-4">
                        {CONVENTIONS.map((convention) => (
                            <div key={convention.title} className="flex items-start gap-3.5">
                                <span className="inline-flex size-[38px] shrink-0 items-center justify-center rounded-[11px] border border-contour bg-sable text-or-brun">
                                    <FolderTree aria-hidden="true" className="size-[17px]" />
                                </span>
                                <div>
                                    <h3 className="mb-[3px] text-[15px] font-bold">{convention.title}</h3>
                                    <p className="text-[13.5px] leading-[1.6] text-ink-2">{convention.text}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </Reveal>
                <Reveal delay={1}>
                    <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-[0_2px_4px_rgba(26,26,26,0.04),0_14px_34px_-16px_rgba(26,26,26,0.2)]">
                        <div className="flex flex-wrap items-center gap-2.5 bg-ebene px-4 py-3 text-[12.5px] font-semibold tracking-[0.3px] text-sable">
                            <FolderTree aria-hidden="true" className="size-[15px] text-or-clair" />
                            Aperçu de l&apos;arborescence
                            <div role="group" aria-label="Type d'organisation" className="ml-auto flex gap-1 rounded-lg bg-white/6 p-0.5">
                                {(['cabinet', 'entreprise'] as const).map((value) => (
                                    <button
                                        key={value}
                                        type="button"
                                        aria-pressed={kind === value}
                                        onClick={() => setKind(value)}
                                        className={cn(
                                            'rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition',
                                            kind === value ? 'bg-or text-ebene' : 'text-[#c9c1ab] hover:text-sable',
                                        )}
                                    >
                                        {value === 'cabinet' ? 'Cabinet' : 'Entreprise'}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <ul key={kind} aria-label={`Arborescence d'exemple : ${kind}`} className="max-h-[520px] overflow-auto px-3.5 pt-3.5 pb-[18px]">
                            {tree.map((node) => (
                                <TreeBranch key={node.name} node={node} depth={0} />
                            ))}
                        </ul>
                    </div>
                </Reveal>
            </div>
        </section>
    );
}

function Security() {
    return (
        <section id="securite" className="scroll-mt-[76px] border-y border-line-soft bg-white py-16 md:py-[88px]">
            <div className="mx-auto max-w-[1180px] px-7">
                <SectionHead
                    eyebrow="Sécurité et conformité"
                    title={
                        <>
                            Contrôler sans freiner <em className="text-or-brun not-italic">le quotidien</em>
                        </>
                    }
                    lead="Les garde-fous sont intégrés au flux de travail : ils protègent les documents sans ralentir les équipes."
                />
                <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                    {SECURITY.map((item, index) => (
                        <li key={item.title}>
                            <Reveal delay={index % 4} className="h-full">
                                <article className="h-full rounded-[14px] border border-line bg-naturel px-[22px] py-6 transition hover:-translate-y-1 hover:border-contour hover:shadow-[0_2px_4px_rgba(26,26,26,0.04),0_14px_34px_-16px_rgba(26,26,26,0.2)]">
                                    <IconBox icon={item.icon} small />
                                    <h3 className="mt-[15px] mb-[7px] text-[15.5px] font-bold">{item.title}</h3>
                                    <p className="text-[13.5px] leading-[1.65] text-ink-2">{item.text}</p>
                                </article>
                            </Reveal>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}

function CallToAction() {
    return (
        <section className="bg-gradient-to-r from-or via-or-clair to-[#f0d579] py-[74px]">
            <Reveal className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-center gap-[34px] px-7 text-center md:justify-between md:text-left">
                <div>
                    <h2 className="max-w-[620px] text-2xl font-extrabold tracking-[-0.4px] md:text-[32px]">Prêt à structurer la documentation de votre organisation ?</h2>
                    <p className="mt-2.5 max-w-[560px] text-[15.5px] text-ebene/75">
                        Connectez-vous avec le compte créé par l&apos;administrateur de votre organisation. Pas encore d&apos;accès ?
                        Rapprochez-vous de lui ou de l&apos;équipe {EDITOR}.
                    </p>
                </div>
                <div className="flex flex-wrap justify-center gap-3">
                    <LoginLink className={cn(BTN, 'bg-ebene text-sable hover:bg-[#26241f]')}>
                        Se connecter
                        <ArrowRight aria-hidden="true" className="size-[17px]" />
                    </LoginLink>
                    <a href="#modules" onClick={(event) => scrollToSection(event, 'modules')} className={cn(BTN, 'border-[1.5px] border-ebene/28 text-ebene hover:border-ebene hover:bg-ebene/4')}>
                        Revoir les modules
                    </a>
                </div>
            </Reveal>
        </section>
    );
}

function Footer() {
    return (
        <footer className="bg-wood pt-[60px] text-[#b7ad92]">
            <div className="mx-auto max-w-[1180px] px-7">
                <div className="grid grid-cols-1 gap-[34px] pb-11 md:grid-cols-2 md:gap-11 lg:grid-cols-[1.4fr_1fr_1fr]">
                    <div>
                        <img src={APP_LOGO_URL} alt={PLATFORM_NAME} width={720} height={388} className="h-12 w-auto" />
                        <p className="mt-4 max-w-[380px] text-sm leading-[1.7]">
                            La Gestion Électronique des Documents des cabinets et des entreprises : centraliser, classer, contrôler
                            et archiver, dans une arborescence unique et sécurisée.
                        </p>
                    </div>
                    <div>
                        <h2 className="mb-4 font-sans text-xs font-bold tracking-[1.6px] text-or-clair uppercase">Plateforme</h2>
                        <ul className="flex flex-col gap-2.5 text-sm">
                            {NAV.map(({ id, label }) => (
                                <li key={id}>
                                    <a href={`#${id}`} onClick={(event) => scrollToSection(event, id)} className="text-[#b7ad92] hover:text-sable">
                                        {label}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div>
                        <h2 className="mb-4 font-sans text-xs font-bold tracking-[1.6px] text-or-clair uppercase">Accès</h2>
                        <ul className="flex flex-col gap-3 text-sm">
                            <li className="flex items-start gap-2.5">
                                <LogIn aria-hidden="true" className="mt-[3px] size-[15px] shrink-0 text-or-clair" />
                                <Link to="/connexion" className="text-[#b7ad92] hover:text-sable">
                                    Se connecter
                                </Link>
                            </li>
                            <li className="flex items-start gap-2.5">
                                <MapPin aria-hidden="true" className="mt-[3px] size-[15px] shrink-0 text-or-clair" />
                                <span>{EDITOR} — Abidjan, Côte d&apos;Ivoire</span>
                            </li>
                            <li className="flex items-start gap-2.5">
                                <Lock aria-hidden="true" className="mt-[3px] size-[15px] shrink-0 text-or-clair" />
                                <span>Accès réservé aux personnes autorisées.</span>
                            </li>
                        </ul>
                    </div>
                </div>
                <div className="flex flex-wrap justify-between gap-3.5 border-t border-contour/16 py-5 text-[12.5px] text-[#8d8470]">
                    <span>
                        © {new Date().getFullYear()} {EDITOR} — Tous droits réservés.
                    </span>
                    <span>{PLATFORM_NAME} · Gestion Électronique des Documents</span>
                </div>
            </div>
        </footer>
    );
}

export function LandingPage() {
    useEffect(() => {
        const previous = document.title;
        document.title = `${PLATFORM_NAME} — Gestion électronique des documents des cabinets et des entreprises`;

        return () => {
            document.title = previous;
        };
    }, []);

    return (
        <div className="min-h-screen bg-naturel">
            <a href="#contenu" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[60] focus:rounded-md focus:bg-white focus:px-3 focus:py-2">
                Aller au contenu
            </a>
            <Header />
            <main id="contenu">
                <Hero />
                <Strip />
                <Features />
                <Modules />
                <Roles />
                <Tree />
                <Security />
                <CallToAction />
            </main>
            <Footer />
        </div>
    );
}

export default LandingPage;
