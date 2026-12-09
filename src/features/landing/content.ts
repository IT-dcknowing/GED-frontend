import {
    Archive,
    BookOpen,
    Briefcase,
    Building2,
    CalendarRange,
    Eye,
    FileCheck,
    FileLock2,
    FileSearch,
    FolderTree,
    GraduationCap,
    History,
    KeyRound,
    Layers,
    LayoutDashboard,
    LockKeyhole,
    ScrollText,
    Search,
    Settings,
    Share2,
    ShieldCheck,
    Stamp,
    UserCheck,
    UserCog,
    Users,
    type LucideIcon,
} from 'lucide-react';

/*
| Contenu de la page de présentation (09/12/2026). Chaque affirmation correspond à une fonction
| réellement disponible en production : rôles et descriptions officiels (RoleName côté serveur),
| menus de l'application, arborescences créées automatiquement (DocumentTree côté serveur).
| L'antivirus et l'OCR ne sont pas annoncés : ils dépendent de l'hébergement.
*/

export type Card = { icon: LucideIcon; title: string; text: string; tag?: string };

export const FEATURES: Card[] = [
    {
        icon: FolderTree,
        title: 'Centralisation totale',
        text: 'Un référentiel unique pour les documents internes et, pour un cabinet, les dossiers de chaque client : déposés une fois, retrouvés par tous ceux qui y ont droit.',
    },
    {
        icon: Layers,
        title: 'Arborescence normalisée',
        text: 'Rubriques numérotées créées automatiquement : Espace Cabinet ou Espace Entreprise, dossier client avec À classer, 00_PERMANENT et un dossier EX_AAAA par exercice.',
    },
    {
        icon: ShieldCheck,
        title: 'Droits par rôle et par périmètre',
        text: 'Huit rôles prédéfinis, un périmètre par département ou par accès nominatif, en consultation ou en dépôt : chacun ne voit que ce qui le concerne.',
    },
    {
        icon: Stamp,
        title: 'Circuits de validation',
        text: 'Un circuit par type de document, en une ou plusieurs étapes, avec des valideurs choisis au dépôt. Approbation ou refus motivé ; personne ne valide son propre dépôt.',
    },
    {
        icon: FileSearch,
        title: 'Recherche et partage',
        text: 'Recherche par nom, par métadonnées et dans le contenu des documents (« fact » trouve « facture ») ; partage nominatif en consultation avec un collègue.',
    },
    {
        icon: Archive,
        title: 'Archivage maîtrisé',
        text: 'Proposition d\'archivage d\'un exercice, confirmation manuelle, lecture seule, puis réouverture exceptionnelle toujours motivée et tracée.',
    },
];

export type Module = Card & { cabinetOnly?: boolean };

export const MODULES: Module[] = [
    { icon: LayoutDashboard, title: 'Tableau de bord', text: 'Indicateurs de l\'activité documentaire, alertes et documents à traiter.' },
    { icon: FolderTree, title: 'Explorateur documentaire', text: 'Espaces internes et dossiers clients : dépôt, classement, copier-coller, téléchargement ZIP.' },
    { icon: Search, title: 'Recherche', text: 'Nom, emplacement, métadonnées et contenu des documents, dans votre seul périmètre.' },
    { icon: Share2, title: 'Partagés avec moi', text: 'Documents qu\'un collègue vous a ouverts en consultation.' },
    { icon: Building2, title: 'Clients', text: 'Fiches clients, départements qui les suivent et dossiers documentaires.', cabinetOnly: true },
    { icon: Briefcase, title: 'Départements / Services', text: 'Organisation interne : équipes, responsables et affectations.' },
    { icon: BookOpen, title: 'Dossiers permanents', text: '00_PERMANENT de chaque client : juridique, fiscal, social, banques, relation cabinet.', cabinetOnly: true },
    { icon: CalendarRange, title: 'Exercices annuels', text: 'Un dossier EX_AAAA par exercice et par client, ouvert puis clôturé.', cabinetOnly: true },
    { icon: FileCheck, title: 'Validations', text: 'Documents à valider, approuvés ou refusés avec motif, étape par étape.' },
    { icon: Archive, title: 'Archives', text: 'Exercices archivés en lecture seule, réouverture exceptionnelle sur motif.', cabinetOnly: true },
    { icon: Users, title: 'Utilisateurs et rôles', text: 'Comptes, invitations par e-mail, rôles, droits et accès nominatifs.' },
    { icon: History, title: 'Journal d\'activité', text: 'Toutes les actions sensibles, filtrables et exportables.' },
    { icon: Settings, title: 'Paramètres', text: 'Types de documents, circuits de validation, formats autorisés, confidentialité des rubriques.' },
    { icon: UserCog, title: 'Mon profil', text: 'Photo, coordonnées et mot de passe de votre compte.' },
];

export const ROLES: Card[] = [
    {
        icon: KeyRound,
        title: 'Super Administrateur',
        text: 'Administre la plateforme : organisations, administrateurs et supervision technique, sans accès au contenu documentaire.',
        tag: 'Plateforme',
    },
    {
        icon: Settings,
        title: 'Administrateur de compagnie',
        text: 'Paramètre son organisation : comptes, départements, clients, référentiels et droits, dans la limite de sa compagnie.',
        tag: 'Paramétrage',
    },
    {
        icon: Briefcase,
        title: 'Directeur du Cabinet',
        text: 'Vision transversale, supervision des départements et des clients, indicateurs et arbitrages.',
        tag: 'Vision globale',
    },
    {
        icon: Layers,
        title: 'Responsable GED',
        text: 'Organisation documentaire, contrôle du classement, suivi des anomalies et administration des archives.',
        tag: 'Gouvernance documentaire',
    },
    {
        icon: Users,
        title: 'Responsable de Département',
        text: 'Gère les collaborateurs de son département, suit les clients affectés et valide les documents de son périmètre.',
        tag: 'Périmètre département',
    },
    {
        icon: UserCheck,
        title: 'Collaborateur',
        text: 'Dépose, consulte et modifie les documents autorisés dans les espaces qui lui sont affectés.',
        tag: 'Dépôt et consultation',
    },
    {
        icon: GraduationCap,
        title: 'Stagiaire',
        text: 'Accès limité aux dossiers et actions explicitement autorisés, sans validation ni administration.',
        tag: 'Accès nominatif',
    },
    {
        icon: Eye,
        title: 'Auditeur / Lecteur',
        text: 'Consultation seule des espaces et documents explicitement ouverts à son profil.',
        tag: 'Lecture seule',
    },
];

export const SECURITY: Card[] = [
    {
        icon: FileLock2,
        title: 'Fichiers chiffrés',
        text: 'Chaque fichier est chiffré (AES-256) avec sa propre clé, stocké hors du site public, et son intégrité est vérifiée à chaque ouverture.',
    },
    {
        icon: Building2,
        title: 'Organisations étanches',
        text: 'Les données de chaque organisation sont séparées ; l\'administration de la plateforme n\'a pas accès au contenu des documents.',
    },
    {
        icon: ShieldCheck,
        title: 'Droits vérifiés par le serveur',
        text: 'Rôle, périmètre et mode d\'accès contrôlés à chaque requête : un accès en consultation ne permet ni de modifier, ni de déplacer, ni de partager.',
    },
    {
        icon: ScrollText,
        title: 'Journal horodaté',
        text: 'Connexions, dépôts, consultations, validations et suppressions sont enregistrés, filtrables et exportables ; les éléments confidentiels restent masqués.',
    },
    {
        icon: LockKeyhole,
        title: 'Connexion protégée',
        text: 'Invitation par e-mail avec un mot de passe temporaire valable 10 minutes, verrouillage après échecs répétés, déconnexion après une heure d\'inactivité.',
    },
    {
        icon: Stamp,
        title: 'Validation avant diffusion',
        text: 'Les types de documents sensibles suivent un circuit de validation avant d\'être considérés comme approuvés.',
    },
    {
        icon: Archive,
        title: 'Archives verrouillées',
        text: 'Les exercices archivés passent en lecture seule ; toute réouverture exceptionnelle est motivée et tracée.',
    },
    {
        icon: FileCheck,
        title: 'Fichiers contrôlés au dépôt',
        text: 'Le type réel de chaque fichier est vérifié ; un contenu actif (HTML, SVG) n\'est jamais exécuté dans le navigateur.',
    },
];

export const CONVENTIONS: { title: string; text: string; codes: string[] }[] = [
    {
        title: 'Rubriques numérotées',
        text: 'L\'espace interne est créé avec ses rubriques, dans un ordre fixe : de 01 Direction à 09 Partagés avec tous pour un cabinet, de 01 Direction générale à 11 Partagés avec tous pour une entreprise, avec un dossier par service.',
        codes: ['01 Direction', '09 Partagés avec tous'],
    },
    {
        title: 'Un dossier par client',
        text: 'Chaque client « CODE NOM » reçoit À classer, 00_PERMANENT (juridique, fiscal, social, comptable, banques, relation cabinet) et un dossier par exercice (pièces, fiscal, social, travaux cabinet, états financiers, échanges).',
        codes: ['00_PERMANENT', 'EX_2026'],
    },
    {
        title: 'Rubriques protégées',
        text: 'Direction, Ressources humaines, Archives clients et KYC / LBC-FT sont réservées aux rôles autorisés : les autres ne les voient pas. Les autres rubriques sont ouvertes à tous ou restreintes selon le réglage de l\'organisation.',
        codes: ['KYC / LBC-FT'],
    },
];

export type TreeNode = { name: string; locked?: boolean; open?: boolean; ghost?: boolean; children?: TreeNode[] };

const leaf = (name: string, locked = false): TreeNode => ({ name, locked });

/** Arborescence d'un cabinet : Espace Cabinet et un dossier client (noms fictifs). */
export const CABINET_TREE: TreeNode[] = [
    {
        name: 'Espace Cabinet',
        open: true,
        children: [
            leaf('01 Direction', true),
            leaf('02 Ressources humaines', true),
            leaf('03 Finance cabinet'),
            leaf('04 Qualité et conformité'),
            leaf('05 Modèles'),
            leaf('06 Documentation'),
            leaf('07 Commercial'),
            leaf('08 Archives clients', true),
            leaf('09 Partagés avec tous'),
        ],
    },
    {
        name: 'Espace Clients',
        open: true,
        children: [
            {
                name: 'CLI-0001 CLIENT EXEMPLE SA',
                open: true,
                children: [
                    leaf('À classer'),
                    {
                        name: '00_PERMANENT',
                        open: false,
                        children: [
                            leaf('01 Juridique'),
                            leaf('02 Fiscal'),
                            leaf('03 Social'),
                            leaf('04 Comptable'),
                            leaf('05 Banques'),
                            {
                                name: '06 Relation cabinet',
                                children: [leaf('01 Lettre de mission'), leaf('02 KYC / LBC-FT', true), leaf('03 Honoraires'), leaf('04 Correspondances')],
                            },
                        ],
                    },
                    {
                        name: 'EX_2026',
                        open: false,
                        children: [
                            {
                                name: '01 Pièces comptables',
                                children: [leaf('01 Achats'), leaf('02 Ventes'), leaf('03 Banques'), leaf('04 Caisse'), leaf('05 Notes de frais'), leaf('06 Autres pièces')],
                            },
                            {
                                name: '02 Fiscal',
                                children: [leaf('01 TVA'), leaf('02 Retenues et impôts sur salaires'), leaf('03 Acomptes, patente, foncier'), leaf('04 DSF / liasse fiscale'), leaf('05 Avis, contrôles, contentieux')],
                            },
                            {
                                name: '03 Social',
                                children: [leaf('01 Bulletins de paie'), leaf('02 Déclarations CNPS'), leaf('03 Déclarations annuelles'), leaf('04 Entrées / sorties')],
                            },
                            {
                                name: '04 Travaux cabinet',
                                children: [leaf('01 Balances et grands livres'), leaf('02 Rapprochements bancaires'), leaf('03 Révision par cycle'), leaf('04 Note de synthèse')],
                            },
                            leaf('05 États financiers'),
                            leaf('06 Échanges'),
                        ],
                    },
                    {
                        name: 'EX_2025',
                        children: ['01 Pièces comptables', '02 Fiscal', '03 Social', '04 Travaux cabinet', '05 États financiers', '06 Échanges'].map((n) => leaf(n)),
                    },
                ],
            },
            { name: '… autres dossiers clients', ghost: true },
        ],
    },
];

/** Arborescence d'une entreprise : Espace Entreprise, un dossier par service (noms d'exemple). */
export const ENTREPRISE_TREE: TreeNode[] = [
    {
        name: 'Espace Entreprise',
        open: true,
        children: [
            leaf('01 Direction générale', true),
            leaf('02 Administratif'),
            leaf('03 Finances et comptabilité'),
            leaf('04 Juridique'),
            leaf('05 Commercial'),
            leaf('06 Ressources humaines', true),
            leaf('07 Contrats'),
            leaf('08 Qualité et conformité'),
            leaf('09 Modèles'),
            { name: '10 Services', open: true, children: [leaf('Achats'), leaf('Comptabilité'), leaf('Informatique'), { name: '… un dossier par service', ghost: true }] },
            leaf('11 Partagés avec tous'),
        ],
    },
];
