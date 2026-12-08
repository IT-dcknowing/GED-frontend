import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';

import { GuestOnly, RequireAuth, RequireModule, RequirePasswordChange } from '@/app/guards';
import { AppLayout } from '@/app/layout/AppLayout';
import { RootLayout } from '@/app/RootLayout';
import { FullPageStatus } from '@/components/ui/FullPageStatus';
import { FirstLoginPage } from '@/features/auth/FirstLoginPage';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';
import { LoginPage } from '@/features/auth/LoginPage';
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage';
import { AccessDeniedPage } from '@/features/errors/AccessDeniedPage';
import { NotFoundPage } from '@/features/errors/NotFoundPage';
import { RouteErrorPage } from '@/features/errors/RouteErrorPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';

export const routes: RouteObject[] = [
    {
        element: <RootLayout />,
        errorElement: <RouteErrorPage />,
        // Affiché pendant le chargement initial d'un module chargé à la demande.
        hydrateFallbackElement: <FullPageStatus />,
        children: [
            {
                element: <GuestOnly />,
                children: [
                    { path: '/connexion', element: <LoginPage /> },
                    { path: '/mot-de-passe-oublie', element: <ForgotPasswordPage /> },
                ],
            },
            // Accessible avec ou sans session : le lien arrive par e-mail.
            { path: '/reinitialisation', element: <ResetPasswordPage /> },
            {
                element: <RequirePasswordChange />,
                children: [{ path: '/premiere-connexion', element: <FirstLoginPage /> }],
            },
            {
                element: <RequireAuth />,
                children: [
                    {
                        element: <AppLayout />,
                        children: [
                            { path: '/', element: <DashboardPage /> },
                            // Mon profil (08/12/2026) : photo, informations et sécurité ; l'ancienne adresse y mène.
                            { path: '/profil', lazy: () => import('@/features/profile/route') },
                            { path: '/profil/mot-de-passe', element: <Navigate to="/profil" replace /> },
                            { path: '/acces-refuse', element: <AccessDeniedPage /> },
                            // Module chargé à la demande : son code n'est téléchargé qu'à l'ouverture.
                            { path: '/administration/utilisateurs', lazy: () => import('@/features/admin/users/route') },
                            { path: '/administration/compagnies', lazy: () => import('@/features/admin/companies/route') },
                            { path: '/explorateur', lazy: () => import('@/features/explorer/route') },
                            { path: '/partages', lazy: () => import('@/features/shares/route') },
                            { path: '/recherche', lazy: () => import('@/features/search/route') },
                            { element: <RequireModule module="clients" />, children: [{ path: '/clients', lazy: () => import('@/features/clients/route') }] },
                            { path: '/departements', lazy: () => import('@/features/departments/route') },
                            { element: <RequireModule module="exercises" />, children: [{ path: '/exercices', lazy: () => import('@/features/exercises/route') }] },
                            { path: '/parametres', lazy: () => import('@/features/settings/route') },
                            { path: '/journal', lazy: () => import('@/features/journal/route') },
                            { path: '/validations', lazy: () => import('@/features/validations/route') },
                            { element: <RequireModule module="archives" />, children: [{ path: '/archives', lazy: () => import('@/features/archives/route') }] },
                            { element: <RequireModule module="permanent" />, children: [{ path: '/dossiers-permanents', lazy: () => import('@/features/permanent/route') }] },
                        ],
                    },
                ],
            },
            { path: '*', element: <NotFoundPage /> },
        ],
    },
];

export const router = createBrowserRouter(routes);
