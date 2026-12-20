'use client';

// L'app originale era una SPA che legge localStorage/window già al primo render:
// le viste vengono quindi renderizzate solo nel browser (niente SSR) per restare identiche.
import dynamic from 'next/dynamic';

const loading = () => <main className="app-shell"><div className="wrap" role="status">Caricamento…</div></main>;

export const HomeView = dynamic(() => import('@/App').then((m) => m.HomeForIdentity), { ssr: false, loading });
export const SignInView = dynamic(() => import('@/App').then((m) => m.SignInPage), { ssr: false, loading });
export const SignUpView = dynamic(() => import('@/App').then((m) => m.SignUpPage), { ssr: false, loading });
export const AdminView = dynamic(() => import('@/views/admin'), { ssr: false, loading });
export const PrivacyView = dynamic(() => import('@/views/privacy').then((m) => m.PrivacyPage), { ssr: false, loading });
export const ResetPasswordView = dynamic(() => import('@/components/auth-forms').then((m) => function ResetPasswordPage() {
  return <div className="auth-page"><m.ResetPasswordForm /></div>;
}), { ssr: false, loading });
export const AuthErrorView = dynamic(() => import('@/components/auth-forms').then((m) => function AuthErrorPage() {
  return <div className="auth-page"><m.AuthErrorCard /></div>;
}), { ssr: false, loading });
