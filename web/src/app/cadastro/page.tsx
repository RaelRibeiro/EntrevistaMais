'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth, guardarPerfil } from '@/context/AuthContext';
import { obterAuth } from '@/lib/firebase';

export default function PaginaCadastro() {
  const { criarConta } = useAuth();
  const router = useRouter();
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirma, setConfirma] = useState('');
  const [erro, setErro] = useState('');

  const aoCadastrar = async (evento: React.FormEvent) => {
    evento.preventDefault();
    setErro('');
    if (senha.length < 6) {
      setErro("The password must be at least 6 characters long.");
      return;
    }
    if (senha !== confirma) {
      setErro("The passwords do not match.");
      return;
    }
    try {
      await criarConta(nome, email, senha);
      const atual = obterAuth().currentUser;
      if (atual?.uid) {
        await guardarPerfil(atual.uid, nome, email);
      }
      router.push('/agenda');
    } catch (e) {
      setErro(erroDe(e));
    }
  };

  return (
    <main className="login-caixa">
      <h1>Create account</h1>
      <p className="subtitulo">
        Use the same account on the web and in the app.
      </p>

      <form onSubmit={aoCadastrar}>
        <input
          className="campo"
          placeholder="Your name"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          required
        />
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
          placeholder="Password (at least 6 characters)"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          required
        />
        <input
          className="campo"
          type="password"
          placeholder="Confirm password"
          value={confirma}
          onChange={(e) => setConfirma(e.target.value)}
          required
        />
        {erro && <p className="erro">{erro}</p>}
        <button className="botao" type="submit" style={{ width: '100%' }}>
          Create account
        </button>
      </form>

      <p className="dica" style={{ textAlign: 'center', marginTop: 14 }}>
        Already have an account? <Link href="/login">Sign in</Link> ·{' '}
        <Link href="/">Back</Link>
      </p>
    </main>
  );
}

function erroDe(e: unknown): string {
  const codigo = (e as { code?: string })?.code ?? '';
  const mensagens: Record<string, string> = {
    'auth/email-already-in-use': "This email address already has an account.",
    'auth/invalid-email': "Enter a valid email address.",
    'auth/weak-password': "Use a stronger password with at least 6 characters.",
  };
  return mensagens[codigo] ?? "Could not create the account. Try again.";
}
