'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useMobile, URL_APK } from '@/lib/useMobile';
import { garantirRoteiroPadrao } from '@/lib/firestore';

const ITENS = [
  { rota: '/agenda', rotulo: "Schedule" },
  { rota: '/vagas', rotulo: "Jobs" },
  { rota: '/definicoes', rotulo: "Settings" },
  { rota: '/roteiro', rotulo: "Interview guide" },
];

export default function LayoutApp({ children }: { children: React.ReactNode }) {
  const { usuario, carregando, sair } = useAuth();
  const router = useRouter();
  const caminho = usePathname();
  const mobile = useMobile();
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const atualizar = () => setOnline(navigator.onLine);
    atualizar();
    window.addEventListener('online', atualizar);
    window.addEventListener('offline', atualizar);
    return () => {
      window.removeEventListener('online', atualizar);
      window.removeEventListener('offline', atualizar);
    };
  }, []);

  useEffect(() => {
    if (!carregando && !usuario) router.replace('/');
  }, [carregando, usuario, router]);

  useEffect(() => {
    if (usuario?.uid) void garantirRoteiroPadrao(usuario.uid);
  }, [usuario?.uid]);

  if (carregando || !usuario) {
    return <main className="pagina">Loading…</main>;
  }

  return (
    <>
      <header className="cabecalho nao-imprimir">
        <nav className="nav">
          <Link href="/agenda" className="marca">
            EntrevistaMais
          </Link>
          {ITENS.map((item) => (
            <Link
              key={item.rota}
              href={item.rota}
              className={caminho.startsWith(item.rota) ? 'ativo' : ''}
            >
              {item.rotulo}
            </Link>
          ))}
          <span className="espaco" />
          {mobile && URL_APK && (
            <a className="botao" href={URL_APK} download style={{ padding: '6px 12px', fontSize: 13 }}>
              ⬇️ App
            </a>
          )}
          <button
            className="icone-botao"
            title={usuario.email ?? "Account"}
            onClick={() => void sair().then(() => router.replace('/'))}
          >
            Sign out
          </button>
        </nav>
      </header>
      {!online && (
        <div className="aviso-offline nao-imprimir">
          You are offline. Previously loaded data is available, and changes will sync when you reconnect.
        </div>
      )}
      <main className="pagina">{children}</main>
    </>
  );
}
