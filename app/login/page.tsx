'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { authClient, signIn, signOut, useSession, getSession } from '@/lib/auth-client';
import { Eye, EyeOff, Loader2, X } from 'lucide-react';

/**
 * Ornement géométrique sobre inspiré de l'art Zafimaniry (filets 1px).
 */
function ZafimaniryRule() {
  return (
    <svg
      width="44"
      height="12"
      viewBox="0 0 44 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      aria-hidden="true"
      className="text-[#4A6741] dark:text-[#6B9E61]"
    >
      <polygon points="16,6 22,1 28,6 22,11" />
      <line x1="0" y1="6" x2="16" y2="6" />
      <line x1="28" y1="6" x2="44" y2="6" />
    </svg>
  );
}

/**
 * Formulaire d'authentification administrateur :
 * connexion, vérification stricte du rôle ADMIN et récupération de mot de passe.
 */
function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, isPending: isSessionLoading } = useSession();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isForgotMode, setIsForgotMode] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Détection du mode "Mot de passe oublié" via l'URL (?mode=forgot ou ?forgot=1)
  useEffect(() => {
    const mode = searchParams.get('mode');
    const forgot = searchParams.get('forgot');
    if (mode === 'forgot' || forgot === '1' || forgot === 'true') {
      setIsForgotMode(true);
    }
  }, [searchParams]);

  // Décompte pour le renvoi d'email
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Redirection automatique si une session ADMIN est déjà active
  useEffect(() => {
    if (!isSessionLoading && session?.user) {
      const role = (session.user as { role?: string }).role?.toUpperCase();
      if (role === 'ADMIN') {
        router.replace('/');
      }
    }
  }, [session, isSessionLoading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await signIn.email({ email: email.trim().toLowerCase(), password });
      if (res?.error) {
        setErrorMessage(res.error.message || 'Identifiants invalides ou mot de passe incorrect.');
        setIsLoading(false);
        return;
      }

      // Vérification stricte du rôle ADMIN
      const userFromSignIn = (res?.data?.user as { role?: string } | undefined)?.role?.toUpperCase();
      let userRole = userFromSignIn;

      if (!userRole) {
        const freshSession = await getSession();
        userRole = (freshSession?.data?.user as { role?: string } | undefined)?.role?.toUpperCase();
      }

      if (userRole !== 'ADMIN') {
        await signOut();
        setErrorMessage(
          `Accès restreint. Le compte "${email.trim().toLowerCase()}" possède le rôle "${userRole || 'USER'}" et ne dispose pas des privilèges administrateur.`,
        );
        setIsLoading(false);
        return;
      }

      router.replace('/');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Une erreur de communication est survenue.';
      setErrorMessage(msg);
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!email.trim()) {
      setErrorMessage('Veuillez renseigner votre adresse email administrateur.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const redirectTo = origin ? `${origin}/reset-password` : '/reset-password';
      const res = await authClient.requestPasswordReset(
        {
          email: email.trim().toLowerCase(),
          redirectTo,
        },
        {
          headers: {
            'x-client-context': 'admin',
          },
        },
      );

      if (res?.error) {
        setErrorMessage(
          res.error.message ||
            "Une erreur est survenue lors de l'envoi de l'email de réinitialisation."
        );
      } else {
        setSuccessMessage(
          'Un lien de réinitialisation sécurisé vient de vous être expédié par email.'
        );
        setResendCooldown(60);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Une erreur réseau est survenue lors de l'envoi.";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const resetToLogin = () => {
    setIsForgotMode(false);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  return (
    <div className="min-h-screen flex bg-[#F5F4F0] text-[#161614] dark:bg-[#0D0D0B] dark:text-[#F0EFEA] selection:bg-[#4A6741]/20">
      {/* ── Colonne éditoriale gauche (tablette md+ et desktop) ─────────── */}
      <aside className="hidden md:flex flex-col justify-between md:w-[40%] lg:w-[42%] max-w-[520px] shrink-0 md:p-10 lg:p-14 xl:p-16 bg-[#FAF9F6] dark:bg-[#121210] border-r border-[#E4E1D8] dark:border-[#24231E]">
        <div className="flex items-baseline justify-between">
          <span className="text-[15px] font-bold tracking-tight text-[#161614] dark:text-[#F0EFEA]">
            kanto<span className="text-[#4A6741] dark:text-[#6B9E61]">.mg</span>
          </span>
          <span className="text-[11px] uppercase tracking-[0.12em] font-medium text-[#7A766E] dark:text-[#86837A]">
            Administration
          </span>
        </div>

        <div className="space-y-6 my-auto">
          <ZafimaniryRule />

          <h2 className="text-3xl xl:text-[34px] font-semibold tracking-tight leading-[1.18] text-[#161614] dark:text-[#F0EFEA]">
            Ny teny malagasy,
            <br />
            <span className="text-[#4A6741] dark:text-[#6B9E61]">lova velona.</span>
          </h2>

          <p className="text-sm leading-relaxed text-[#57544D] dark:text-[#9E9B92] max-w-sm">
            Espace de gouvernance du patrimoine, des archives culturelles et de la modération Kanto MG.
          </p>
        </div>

        <div className="pt-6 border-t border-[#E8E5DC] dark:border-[#24231E] flex items-center justify-between text-[11px] text-[#7A766E] dark:text-[#7E7B72]">
          <span>Accès administrateur · RBAC</span>
          <span>© {new Date().getFullYear()} Kanto MG</span>
        </div>
      </aside>

      {/* ── Zone centrale d'authentification ─────────────────────────── */}
      <main className="flex-1 flex flex-col justify-between px-6 py-8 sm:px-10 md:px-12 lg:px-16">
        {/* En-tête mobile uniquement */}
        <header className="flex items-baseline justify-between md:hidden">
          <span className="text-[15px] font-bold tracking-tight text-[#161614] dark:text-[#F0EFEA]">
            kanto<span className="text-[#4A6741] dark:text-[#6B9E61]">.mg</span>
          </span>
          <span className="text-[11px] uppercase tracking-[0.12em] font-medium text-[#7A766E] dark:text-[#86837A]">
            Administration
          </span>
        </header>

        <div className="w-full max-w-[380px] mx-auto my-auto py-8">
          {/* Alerte Erreur sobre */}
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-3 p-3.5 rounded-lg border border-[#E6C5C0] bg-[#FAF1F0] text-[#7A2319] dark:border-[#4A2521] dark:bg-[#231412] dark:text-[#F2ACA5] text-xs mb-6"
            >
              <div className="flex-1 leading-relaxed font-medium">{errorMessage}</div>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="p-0.5 rounded text-current opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
                aria-label="Fermer l'alerte"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* ── Mode 1 : Confirmation d'envoi de réinitialisation ───── */}
          {isForgotMode && successMessage ? (
            <div className="space-y-6">
              <div className="space-y-2">
                <p className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#4A6741] dark:text-[#6B9E61]">
                  Instructions envoyées
                </p>
                <h1 className="text-2xl font-semibold tracking-tight text-[#161614] dark:text-[#F0EFEA]">
                  Vérifiez votre boîte email
                </h1>
                <p className="text-sm leading-relaxed text-[#57544D] dark:text-[#9E9B92]">
                  Si l&apos;adresse <span className="font-semibold text-[#161614] dark:text-[#F0EFEA]">{email}</span> est
                  associée à un compte administrateur, un lien de réinitialisation valable 1 heure vient de vous être envoyé.
                </p>
              </div>

              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  disabled={isLoading || resendCooldown > 0}
                  onClick={() => handleForgotPassword()}
                  className="w-full h-11 px-4 rounded-lg text-sm font-medium border border-[#D8D4CA] dark:border-[#2C2A24] bg-white dark:bg-[#161613] text-[#161614] dark:text-[#F0EFEA] hover:bg-[#FAF9F6] dark:hover:bg-[#1D1C18] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {resendCooldown > 0
                    ? `Renvoyer un email (${resendCooldown}s)`
                    : "Renvoyer l'email de réinitialisation"}
                </button>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={resetToLogin}
                    className="text-xs font-medium text-[#6D6A62] dark:text-[#9E9B92] hover:text-[#161614] dark:hover:text-[#F0EFEA] transition-colors cursor-pointer"
                  >
                    ← Retour à la connexion
                  </button>
                </div>
              </div>
            </div>
          ) : isForgotMode ? (
            /* ── Mode 2 : Formulaire Mot de passe oublié ─────────────── */
            <div>
              <div className="mb-7 space-y-2">
                <p className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#4A6741] dark:text-[#6B9E61]">
                  Accès administrateur
                </p>
                <h1 className="text-2xl font-semibold tracking-tight text-[#161614] dark:text-[#F0EFEA]">
                  Récupération de compte
                </h1>
                <p className="text-sm leading-relaxed text-[#57544D] dark:text-[#9E9B92]">
                  Saisissez votre adresse email administrateur pour recevoir un lien de réinitialisation.
                </p>
              </div>

              <form onSubmit={handleForgotPassword} className="space-y-5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="forgot-email"
                    className="text-xs font-semibold block text-[#161614] dark:text-[#F0EFEA]"
                  >
                    Adresse Email Administrateur
                  </label>
                  <input
                    id="forgot-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@kanto.mg"
                    autoComplete="email"
                    className="w-full h-11 px-3.5 rounded-lg text-sm bg-white dark:bg-[#161613] border border-[#DDD9D0] dark:border-[#2C2A24] text-[#161614] dark:text-[#F0EFEA] placeholder:text-[#9E9A90] dark:placeholder:text-[#5F5D55] outline-none focus:border-[#4A6741] dark:focus:border-[#6B9E61] transition-colors"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-11 px-4 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 bg-[#4A6741] hover:bg-[#3A5332] dark:bg-[#4A6741] dark:hover:bg-[#56794C] text-[#FAF9F6] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isLoading ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Transmission en cours...</span>
                    </>
                  ) : (
                    <span>Envoyer les instructions de réinitialisation</span>
                  )}
                </button>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={resetToLogin}
                    className="text-xs font-medium text-[#6D6A62] dark:text-[#9E9B92] hover:text-[#161614] dark:hover:text-[#F0EFEA] transition-colors cursor-pointer"
                  >
                    ← Retour à la page de connexion
                  </button>
                </div>
              </form>
            </div>
          ) : (
            /* ── Mode 3 : Formulaire Connexion Principale ────────────── */
            <div>
              <div className="mb-8 space-y-2">
                <p className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#4A6741] dark:text-[#6B9E61]">
                  Portail sécurisé
                </p>
                <h1 className="text-2xl font-semibold tracking-tight text-[#161614] dark:text-[#F0EFEA]">
                  Connexion Administrateur
                </h1>
                <p className="text-sm leading-relaxed text-[#57544D] dark:text-[#9E9B92]">
                  Identifiez-vous pour accéder au conservatoire.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="login-email"
                    className="text-xs font-semibold block text-[#161614] dark:text-[#F0EFEA]"
                  >
                    Adresse Email
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@kanto.mg"
                    autoComplete="username"
                    className="w-full h-11 px-3.5 rounded-lg text-sm bg-white dark:bg-[#161613] border border-[#DDD9D0] dark:border-[#2C2A24] text-[#161614] dark:text-[#F0EFEA] placeholder:text-[#9E9A90] dark:placeholder:text-[#5F5D55] outline-none focus:border-[#4A6741] dark:focus:border-[#6B9E61] transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="login-password"
                      className="text-xs font-semibold block text-[#161614] dark:text-[#F0EFEA]"
                    >
                      Mot de Passe
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsForgotMode(true);
                        setErrorMessage(null);
                        setSuccessMessage(null);
                      }}
                      className="text-xs font-medium text-[#4A6741] dark:text-[#6B9E61] hover:underline cursor-pointer"
                    >
                      Mot de passe oublié ?
                    </button>
                  </div>

                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      autoComplete="current-password"
                      className="w-full h-11 pl-3.5 pr-11 rounded-lg text-sm bg-white dark:bg-[#161613] border border-[#DDD9D0] dark:border-[#2C2A24] text-[#161614] dark:text-[#F0EFEA] placeholder:text-[#9E9A90] dark:placeholder:text-[#5F5D55] outline-none focus:border-[#4A6741] dark:focus:border-[#6B9E61] transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-[#7A766E] hover:text-[#161614] dark:text-[#86837A] dark:hover:text-[#F0EFEA] transition-colors cursor-pointer"
                      aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                      title={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-11 px-4 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 bg-[#4A6741] hover:bg-[#3A5332] dark:bg-[#4A6741] dark:hover:bg-[#56794C] text-[#FAF9F6] transition-colors cursor-pointer disabled:opacity-50 mt-2"
                >
                  {isLoading ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Vérification...</span>
                    </>
                  ) : (
                    <span>Accéder au Conservatoire</span>
                  )}
                </button>
              </form>
            </div>
          )}
        </div>

        {/* Pied de page mobile */}
        <footer className="text-center text-[11px] text-[#7A766E] dark:text-[#7E7B72] md:hidden">
          © {new Date().getFullYear()} Kanto MG · Accès Administrateurs
        </footer>
      </main>
    </div>
  );
}

/**
 * Page d'authentification enveloppée dans un Suspense boundary
 * pour sécuriser l'utilisation de useSearchParams en SSR Next.js.
 */
export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F5F4F0] dark:bg-[#0D0D0B]">
          <Loader2 size={24} className="animate-spin text-[#4A6741] dark:text-[#6B9E61]" />
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
