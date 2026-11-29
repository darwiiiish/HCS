'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import Image from 'next/image';
import { Icon } from '@/components/icons';
import { ErrorText, Field, Input } from '@/components/ui';
import { signIn } from '@/lib/api';
import { useSession } from '@/lib/session';
import styles from './login.module.css';

export default function LoginPage() {
  const router = useRouter();
  const session = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (session === 'signedIn') router.replace('/overview');
  }, [session, router]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await signIn(email, password);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.frame}>
        <section className={styles.visual} aria-label="Horse Care Solutions">
          <Image
            src="/images/login-horse.webp"
            alt="A bay horse standing in a sunlit stone stable"
            fill
            priority
            sizes="(max-width: 767px) 100vw, (max-width: 1280px) 50vw, 600px"
            className={styles.horse}
          />
          <div className={styles.visualShade} />
          <div className={styles.visualHeader}>
            <span className={styles.visualLabel}>HORSE CARE SOLUTIONS</span>
          </div>
          <div className={styles.visualCopy}>
            <span className={styles.eyebrow}>A LITTLE CLOSER. EVERY DAY.</span>
            <h2>Exceptional horses.<br />Thoughtful care.</h2>
            <p>A quieter way to keep an eye on everything that matters.</p>
            <div className={styles.visualFooter}>
              <span><Icon name="horse" size={20} /> Made for life at the stable</span>
              <span className={styles.visualRule} aria-hidden="true" />
            </div>
          </div>
        </section>

        <section className={styles.panel} aria-labelledby="login-title">
          <header className={styles.header}>
            <div className={styles.brand} aria-label="HCS — Horse Care Solutions">
              <span className={styles.wordmark}>HCS</span>
              <span className={styles.brandName}>HORSE CARE<br />SOLUTIONS</span>
            </div>
          </header>

          <div className={styles.content}>
            <div className={styles.intro}>
              <p className={styles.eyebrow}>YOUR STABLE, CONNECTED</p>
              <h1 id="login-title">Welcome back.</h1>
              <p>Good care starts with a clear view.</p>
            </div>

            <form onSubmit={submit} className={styles.form} aria-busy={busy}>
              <div className={styles.field}>
                <Field label="Email address">
                  <Input
                    type="email"
                    autoComplete="username"
                    placeholder="you@example.com"
                    required
                    disabled={busy}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </Field>
              </div>
              <div className={styles.field}>
                <label htmlFor="admin-password" className={styles.passwordLabel}>Password</label>
                <div className={styles.passwordControl}>
                  <Input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    required
                    disabled={busy}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className={styles.passwordToggle}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((visible) => !visible)}
                  >
                    <Icon name="eye" size={18} />
                  </button>
                </div>
              </div>
              <ErrorText error={error} />
              <button type="submit" disabled={busy} className={styles.submit}>
                <span role="status">{busy ? 'Signing in…' : 'Sign in'}</span>
                {!busy && <Icon name="next" size={18} />}
              </button>
            </form>

            <p className={styles.accessNote}>Need access? Contact your stable administrator.</p>
          </div>

          <footer className={styles.footer}>
            <span className={styles.footerLine} aria-hidden="true" />
            <Icon name="horse" size={18} />
            <span>Every horse. Every moment.</span>
            <span className={styles.footerLine} aria-hidden="true" />
          </footer>
        </section>
      </div>
    </main>
  );
}
