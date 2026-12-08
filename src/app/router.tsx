import { lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { createBrowserRouter, createHashRouter, Outlet, type RouteObject } from 'react-router';
import { env } from '@/lib/env';
import { SiteLayout } from '@/components/layout/SiteLayout';
import { ScrollManager } from '@/components/layout/ScrollManager';
import { Spinner } from '@/components/ui/States';
import RouteError from '@/pages/RouteError';

function page(loader: () => Promise<{ default: ComponentType }>) {
  const Component = lazy(loader);
  return <Component />;
}

function PageFallback() {
  return (
    <div className="flex min-h-[60svh] items-center justify-center">
      <Spinner />
    </div>
  );
}

function Root({ children }: { children?: ReactNode }) {
  return (
    <>
      <ScrollManager />
      <Suspense fallback={<PageFallback />}>{children ?? <Outlet />}</Suspense>
    </>
  );
}

const legal = () => import('@/pages/Legal');

export const routes: RouteObject[] = [
  {
    element: <Root />,
    errorElement: <RouteError />,
    children: [
      {
        element: <SiteLayout />,
        children: [
          { index: true, element: page(() => import('@/pages/Home')) },
          { path: 'skilltwin', element: page(() => import('@/pages/SkillTwinLanding')) },
          { path: 'privacy', element: page(() => legal().then((m) => ({ default: m.PrivacyPolicy }))) },
          { path: 'terms', element: page(() => legal().then((m) => ({ default: m.TermsOfService }))) },
          { path: 'refunds', element: page(() => legal().then((m) => ({ default: m.RefundPolicy }))) },
          { path: '*', element: page(() => import('@/pages/NotFound')) },
        ],
      },
      {
        path: 'skilltwin',
        element: page(() => import('@/pages/auth/AuthLayout')),
        children: [
          { path: 'signin', element: page(() => import('@/pages/auth/SignIn')) },
          { path: 'signup', element: page(() => import('@/pages/auth/SignUp')) },
          { path: 'forgot-password', element: page(() => import('@/pages/auth/ForgotPassword')) },
          { path: 'reset-password', element: page(() => import('@/pages/auth/ResetPassword')) },
          { path: 'auth/callback', element: page(() => import('@/pages/auth/AuthCallback')) },
        ],
      },
      {
        path: 'app',
        element: page(() => import('@/pages/app/AppLayout')),
        children: [
          { index: true, element: page(() => import('@/pages/app/Dashboard')) },
          { path: 'onboarding', element: page(() => import('@/pages/app/Onboarding')) },
          { path: 'assessment', element: page(() => import('@/pages/app/Assessment')) },
          { path: 'simulator', element: page(() => import('@/pages/app/Simulator')) },
          { path: 'roadmap', element: page(() => import('@/pages/app/Roadmap')) },
          { path: 'skills', element: page(() => import('@/pages/app/Skills')) },
          { path: 'assistant', element: page(() => import('@/pages/app/Assistant')) },
          { path: 'assistant/:conversationId', element: page(() => import('@/pages/app/Assistant')) },
          { path: 'resume', element: page(() => import('@/pages/app/Resume')) },
          { path: 'profile', element: page(() => import('@/pages/app/Profile')) },
          { path: 'billing', element: page(() => import('@/pages/app/Billing')) },
        ],
      },
    ],
  },
];

export const router = env.routerMode === 'hash' ? createHashRouter(routes) : createBrowserRouter(routes);
