'use client';

import { useEffect, useState } from 'react';
import { waitForPendingWrites } from 'firebase/firestore';
import { firebaseConfigurado, obterDb } from '@/lib/firebase';

export function EstadoSincronizacao() {
  const [aviso, setAviso] = useState('');
  useEffect(() => {
    if (!firebaseConfigurado()) return;
    let rodada = 0;
    const offline = () => {
      rodada++;
      setAviso('Sem conexão. Verifique a sincronização ao voltar à rede.');
    };
    const online = async () => {
      const atual = ++rodada;
      setAviso('Sincronizando alterações pendentes…');
      try {
        await waitForPendingWrites(obterDb());
        if (atual === rodada) setAviso('');
      } catch {
        if (atual === rodada) setAviso('Confira as alterações da agenda ao entrar novamente.');
      }
    };
    if (!navigator.onLine) offline();
    window.addEventListener('offline', offline);
    window.addEventListener('online', online);
    return () => {
      rodada++;
      window.removeEventListener('offline', offline);
      window.removeEventListener('online', online);
    };
  }, []);
  return aviso ? <div role="status" style={{ padding: 12, background: '#fff2c9', color: '#593600' }}>{aviso}</div> : null;
}
