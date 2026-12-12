'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth, guardarPerfil } from '@/context/AuthContext';
import { obterAuth } from '@/lib/firebase';

export default function PaginaLogin() {
  const { entrarEmail, entrarGoogle } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');

  const aoEntrar = async (evento: React.FormEvent) => {
    evento.preventDefault();
    setErro('');
    try {
      await entrarEmail(email, senha);
      const atual = obterAuth().currentUser;
      if (atual?.uid) void guardarPerfil(atual.uid, atual.displayName ?? '', email);
      router.push('/agenda');
    } catch (e) {
      setErro(erroDe(e));
    }
  };

  return (
    <main className="login-caixa">
      <h1>Sign in</h1>
      <p className="subtitulo">Use the same account as the Android app.</p>

      <button
        className="botao"
        style={{ width: '100%', margin: '12px 0' }}
        onClick={async () => {
          try {
            await entrarGoogle();
            const atual = obterAuth().currentUser;
            if (atual?.uid) {
              void guardarPerfil(atual.uid, atual.displayName ?? '', atual.email ?? '');
            }
            router.push('/agenda');
          } catch (e) {
            setErro(erroDe(e));
          }
        }}
      >
        Sign in with Google
      </button>

      <div style={{ textAlign: 'center', color: 'var(--texto-suave)', margin: '6px 0' }}>or</div>

      <form onSubmit={aoEntrar}>
        <input
          className="campo"
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          className="campo"
          type="password"
          placeholder="Password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          required
        />
        {erro && <p className="erro">{erro}</p>}
        <button className="botao" type="submit" style={{ width: '100%' }}>
          Sign in
        </button>
      </form>

      <p className="dica" style={{ textAlign: 'center', marginTop: 14 }}>
        New to EntrevistaMais? <Link href="/cadastro">Create an account</Link> ·{' '}
        <Link href="/">Back</Link>
      </p>
    </main>
  );
}

function erroDe(e: unknown): string {
  const codigo = (e as { code?: string })?.code ?? '';
  const mensagens: Record<string, string> = {
    'auth/invalid-credential': "Incorrect email or password.",
    'auth/user-not-found': "No account uses this email address.",
    'auth/wrong-password': "Incorrect password.",
    'auth/popup-closed-by-user': "Google sign-in was canceled.",
    'auth/popup-blocked': "Your browser blocked the Google sign-in window. Allow pop-ups and try again.",
  };
  return mensagens[codigo] ?? "Could not sign in. Try again.";
}
