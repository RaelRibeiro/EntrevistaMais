'use client';

import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useMobile, URL_APK } from '@/lib/useMobile';

const RECURSOS = [
  {
    icone: '⏱',
    titulo: "Automatic time slots",
    texto:
      "Set the start time, duration, and break. Each candidate gets the next available slot. If an interview runs late, the rest of the day adjusts.",
  },
  {
    icone: '🗂',
    titulo: "Reusable job details",
    texto:
      "Save pay, hours, location, and benefits once. The details appear in each interview for that role.",
  },
  {
    icone: '📋',
    titulo: "Guides with prefilled answers",
    texto:
      "Follow questions in order, with the date, time, candidate name, and job details already filled in. Review and edit as needed.",
  },
  {
    icone: '🎯',
    titulo: "From booking to decision",
    texto:
      "Track scheduled and ongoing interviews, record a decision, and close candidates when finished.",
  },
  {
    icone: '📎',
    titulo: "Résumés attached to interviews",
    texto:
      "Keep the candidate’s PDF or image and résumé notes with the interview, available on Android and the web.",
  },
  {
    icone: '🔒',
    titulo: "Private recruiter accounts",
    texto:
      "Each recruiter can access only their own candidates, jobs, and interview guides.",
  },
];

const PASSOS = [
  {
    titulo: "Set your interview hours",
    texto:
      "Set a start time, interview length, breaks, and the daily limit.",
  },
  {
    titulo: "Add a candidate",
    texto:
      "Enter the name, phone number, job, and résumé. The proposed time is ready to use or adjust.",
  },
  {
    titulo: "Follow your interview guide",
    texto:
      "Open the candidate’s record, follow the questions, and record your decision. You can reopen the interview later.",
  },
];

const FILA = [
  { hora: '09:00', nome: 'Marina Souza', status: "Approved", classe: 'aprovado' },
  { hora: '09:45', nome: 'João Pereira', status: "In progress", classe: 'em_andamento' },
  { hora: '10:30', nome: 'Ana Beatriz', status: "Scheduled", classe: 'agendada' },
  { hora: '11:15', nome: 'Carlos Lima', status: "Scheduled", classe: 'agendada' },
];

export default function PaginaInicial() {
  const { usuario, carregando } = useAuth();
  const mobile = useMobile();

  const acoes = !carregando && (
    <>
      {usuario ? (
        <Link className="botao lp-botao" href="/agenda">
          Open schedule
        </Link>
      ) : mobile && URL_APK ? (
        <a className="botao lp-botao" href={URL_APK} download>
          Download the app
        </a>
      ) : (
        <>
          <Link className="botao lp-botao" href="/cadastro">
            Create a free account
          </Link>
          <Link className="botao botao-secundario lp-botao" href="/login">
            Sign in
          </Link>
        </>
      )}
    </>
  );

  return (
    <main className="pagina pagina-inicial">
      <header className="cabecalho">
        <nav className="nav">
          <span className="marca">EntrevistaMais</span>
          <span className="espaco" />
          {!carregando &&
            (usuario ? (
              <Link href="/agenda" className="ativo">
                Open schedule
              </Link>
            ) : (
              <>
                <Link href="/login">Sign in</Link>
                <Link href="/cadastro" className="ativo">
                  Create account
                </Link>
              </>
            ))}
        </nav>
      </header>

      <section className="lp-hero">
        <div className="lp-hero-texto">
          <span className="lp-selo">Interview scheduling for recruiters</span>

          <h1 className="lp-titulo">
            Your interview schedule,{' '}
            <span className="lp-grifo">planned for you</span>
          </h1>

          <p className="lp-subtitulo">
            Set your hours and daily limit. EntrevistaMais assigns each candidate a time, tracks remaining slots, and puts your question guide inside the interview.
          </p>

          <div className="lp-acoes">{acoes}</div>

          <ul className="lp-notas">
            <li>Free to use</li>
            <li>One account on Android and the web</li>
            <li>Android 7 or later</li>
          </ul>

          {mobile && (
            <p className="lp-aviso">
              {URL_APK ? (
                <>
                  Prefer the app? Download{' '}
                  <strong>EntrevistaMais</strong> on your phone or keep using the web app here.
                </>
              ) : (
                <>The web app also works on your phone with the same account.</>
              )}
            </p>
          )}
        </div>

        <div className="lp-preview" aria-hidden>
          <div className="lp-preview-topo">
            <strong>Today, Thursday</strong>
            <span className="lp-vagas">
              <span className="lp-vagas-barra">
                <span className="lp-vagas-preenchido" style={{ width: '60%' }} />
              </span>
              3 of 5 slots
            </span>
          </div>

          {FILA.map((item) => (
            <div className="lp-linha" key={item.hora}>
              <span className="lp-linha-hora">{item.hora}</span>
              <span className="lp-linha-nome">{item.nome}</span>
              <span className={`status ${item.classe}`}>{item.status}</span>
            </div>
          ))}

          <div className="lp-preview-pe">
            <span className="lp-pe-bolha">↻</span>
            <span>Need to undo a time change? Restore the suggested slot with one tap.</span>
          </div>
        </div>
      </section>

      <section className="lp-secao">
        <p className="secao-titulo">What you can do</p>
        <div className="lp-grade">
          {RECURSOS.map((r) => (
            <article className="lp-cartao" key={r.titulo}>
              <span className="lp-icone" aria-hidden>
                {r.icone}
              </span>
              <h3>{r.titulo}</h3>
              <p>{r.texto}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="lp-secao">
        <p className="secao-titulo">How scheduling works</p>
        <ol className="lp-passos">
          {PASSOS.map((p, i) => (
            <li key={p.titulo}>
              <span className="lp-numero">{i + 1}</span>
              <h3>{p.titulo}</h3>
              <p>{p.texto}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="lp-rodape-cta">
        <div>
          <h2>Schedule your first interview</h2>
          <p>
            Create an account and add your first candidate. A suggested time will be ready.
          </p>
        </div>
        <div className="lp-acoes">{acoes}</div>
      </section>

      <footer className="lp-rodape">
        <span className="marca">EntrevistaMais</span>
        <span className="lp-rodape-legal">
          One account that keeps your data private and synced across Android and the web.
        </span>
      </footer>
    </main>
  );
}
