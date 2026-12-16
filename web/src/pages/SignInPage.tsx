import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { ApiFailure } from '../lib/api';
import { signIn } from '../lib/session';

export function SignInPage() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      const me = await signIn(String(form.get('email')), String(form.get('password')));
      qc.setQueryData(['me'], me);
    } catch (err) {
      setError(
        err instanceof ApiFailure && err.status === 401
          ? 'That email and password do not match.'
          : 'Could not reach the server. Try again.',
      );
      setBusy(false);
    }
  };

  return (
    <main className="auth">
      <span className="mark">
        <img src="/icon-192.png" alt="" />
      </span>
      <h1>SIPp harness</h1>
      <p className="s">Sign in to build scenarios and run calls from the lab.</p>
      <form onSubmit={submit} className="stack">
        <Credentials />
        {error && (
          <div className="err" role="alert">
            {error}
          </div>
        )}
        <button className="btn" disabled={busy}>
          {busy ? 'Signing in' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}

function Credentials() {
  return (
    <>
      <label className="field">
        <span>Email</span>
        <input
          className="input"
          name="email"
          type="email"
          autoComplete="username"
          required
          autoFocus
        />
      </label>
      <label className="field">
        <span>Password</span>
        <input
          className="input"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </label>
    </>
  );
}
