'use client';

import { displayRecruitingValue } from '@/lib/display-text';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import {
  observarEntrevista,
  observarRoteiros,
  observarPerguntas,
  observarRespostas,
  salvarResposta,
  atualizarEntrevista,
  salvarResumoCurriculo,
  reabrirEntrevista,
  observarVagas,
  anexarCurriculo,
  apagarCurriculoArquivo,
  urlDoCurriculo,
  observarExperiencias,
  salvarExperiencia,
  atualizarExperiencia,
  removerExperiencia,
} from '@/lib/firestore';
import type { Entrevista, Vaga, Roteiro, Pergunta, LinhaExperiencia } from '@/lib/tipos';
import { ROTULO_STATUS, ehFinalizado, StatusEntrevista, horarioDaVaga } from '@/lib/tipos';
import { minutosParaHora, formatarTelefone } from '@/lib/horario';

type Props = { params: Promise<{ id: string }> };

type AbaEntrevista = 'CURRICULO' | 'ROTEIRO';

export default function PaginaEntrevista({ params }: Props) {
  const { id } = use(params);
  const { usuario } = useAuth();
  const uid = usuario?.uid ?? '';
  const [carregando, setCarregando] = useState(true);
  const [entrevista, setEntrevista] = useState<Entrevista | null>(null);
  const [vagas, setVagas] = useState<Vaga[]>([]);
  const [roteiros, setRoteiros] = useState<Roteiro[]>([]);
  const [roteiro, setRoteiro] = useState<Roteiro | null>(null);
  const [perguntas, setPerguntas] = useState<Pergunta[]>([]);
  const [respostas, setRespostas] = useState<Record<string, string>>({});
  const [aba, setAba] = useState<AbaEntrevista>('CURRICULO');
  const [mensagem, setMensagem] = useState('');
  const [confirmarFinalizacao, setConfirmarFinalizacao] = useState(false);
  const [geradoEm, setGeradoEm] = useState('');
  const [imprimindo, setImprimindo] = useState(false);

  useEffect(() => {
    if (!imprimindo) return;
    const id = setTimeout(() => window.print(), 80);
    const fim = () => setImprimindo(false);
    window.addEventListener('afterprint', fim);
    return () => {
      clearTimeout(id);
      window.removeEventListener('afterprint', fim);
    };
  }, [imprimindo]);

  const exportarPdf = () => {
    setGeradoEm(new Date().toLocaleString("en-US"));
    setImprimindo(true);
  };

  useEffect(() => {
    if (!uid) return;
    setCarregando(true);

    return observarEntrevista(uid, id, (dados) => {
      setEntrevista(dados);
      setCarregando(false);
    });
  }, [uid, id]);

  useEffect(() => {
    if (!uid) return;
    return observarVagas(uid, setVagas);
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    return observarRoteiros(uid, setRoteiros);
  }, [uid]);

  useEffect(() => {
    if (!uid || roteiros.length === 0) return;
    const escolhido =
      roteiros.find((x) => x.vagaId === entrevista?.vagaId) ??
      roteiros.find((x) => x.padrao);
    setRoteiro(escolhido ?? null);
    if (!escolhido) {
      setPerguntas([]);
      return;
    }
    return observarPerguntas(uid, escolhido.id, setPerguntas);
  }, [uid, roteiros, entrevista?.vagaId]);

  useEffect(() => {
    if (!uid) return;
    return observarRespostas(uid, id, setRespostas);
  }, [uid, id]);

  if (carregando) return <p className="dica">Loading interview…</p>;

  if (!entrevista) {
    return (
      <div className="cartao">
        <strong>Interview not found.</strong>
        <p className="dica" style={{ margin: 0 }}>
          <Link href="/agenda">Back to schedule</Link>
        </p>
      </div>
    );
  }

  const vaga = vagas.find((v) => Number(v.id) === entrevista.vagaId);
  const finalizada = ehFinalizado(entrevista.status);
  const emAndamento = entrevista.status === 'EM_ANDAMENTO';

  const somenteLeitura = !emAndamento && entrevista.status !== 'AGENDADA';

  const acao = async (acaoInterna: () => Promise<void>, sucesso: string) => {
    try {
      await acaoInterna();
      setMensagem(sucesso);
    } catch {
      setMensagem("Could not complete the action. Try again.");
    }
  };

  const iniciar = () =>
    acao(
      async () => {

        await atualizarEntrevista(uid, id, {
          status: 'EM_ANDAMENTO',
          inicioReal: Date.now(),
        });
      },
      "Interview started.",
    );

  const finalizar = () =>
    acao(
      async () => {
        const agora = Date.now();
        await atualizarEntrevista(uid, id, {
          status: 'CONCLUIDA',

          inicioReal: entrevista.inicioReal ?? agora,
          fimReal: agora,
        });
      },
      "Interview completed.",
    );

  const decidir = (status: StatusEntrevista, sucesso: string) =>
    acao(() => atualizarEntrevista(uid, id, { status }), sucesso);

  const reabrir = () =>
    acao(
      () => reabrirEntrevista(uid, id),
      "Candidate reopened. You can update the answers and start again.",
    );

  const podeIniciar = !emAndamento && !finalizada;

  return (
    <div className="tela">
      <div className="cartao">
        <div className="secao-titulo">Candidate</div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
            marginBottom: 8,
          }}
        >
          <h1 className="titulo" style={{ margin: 0, flex: 1 }}>
            {entrevista.nome}
          </h1>
          <span className={`status ${entrevista.status.toLowerCase()}`}>
            {ROTULO_STATUS[entrevista.status]}
          </span>
          <button className="botao botao-secundario" onClick={exportarPdf}>
            Export PDF
          </button>
        </div>
        {entrevista.categoria && (
          <p className="dica" style={{ margin: 0 }}>
            Category: {entrevista.categoria}
          </p>
        )}
        <p className="dica" style={{ margin: 0 }}>
          {formatarTelefone(entrevista.telefone)}
        </p>
        <p className="dica" style={{ margin: 0 }}>
          {dataParaTexto(entrevista.data)} · {minutosParaHora(entrevista.inicioMinutos)} to{' '}
          {minutosParaHora(entrevista.inicioMinutos + entrevista.duracaoMinutos)}
        </p>
        {vaga ? (
          <p className="dica" style={{ margin: 0 }}>
            {vaga.titulo}
          </p>
        ) : null}
      </div>

      {emAndamento && (
        <CartaoCronometro
          inicioReal={entrevista.inicioReal}
          duracaoPrevistaMinutos={entrevista.duracaoMinutos}
        />
      )}

      {emAndamento && (
        <div className="cartao">
          <button className="botao" onClick={() => setConfirmarFinalizacao(true)}>
            Finish interview
          </button>
        </div>
      )}

      {podeIniciar && (
        <>
          <div className="cartao">
            <button className="botao" onClick={iniciar}>
              INICIAR
            </button>
          </div>
          <div className="cartao">
            <p className="dica" style={{ margin: 0 }}>
              Select Start to begin the timer and record the actual start time.
            </p>
          </div>
        </>
      )}

      {finalizada && (
        <ResumoFinalizado
          entrevista={entrevista}
          aoAprovar={() => decidir('APROVADO', "Candidate approved for the next stage.")}
          aoReprovar={() => decidir('REPROVADO', "Candidate rejected.")}
          aoEncerrar={() => decidir('ENCERRADA', "Candidate closed.")}
          aoReabrir={reabrir}
        />
      )}

      <Abas
        aba={aba}
        aoTrocar={setAba}
        habilitada={emAndamento || finalizada}
      />

      {aba === 'CURRICULO' ? (
        <BlocoCurriculo uid={uid} entrevista={entrevista} aoMensagem={setMensagem} />
      ) : (
        <AbaRoteiro
          uid={uid}
          entrevista={entrevista}
          roteiro={roteiro}
          perguntas={perguntas}
          respostas={respostas}
          vaga={vaga}
          somenteLeitura={somenteLeitura}
          aoAlterar={(perguntaId, valor) => {
            void salvarResposta(uid, id, perguntaId, valor);
          }}
        />
      )}

      {confirmarFinalizacao && (
        <Dialogo
          titulo="Finish interview?"
          texto="The total time and completed answers will be saved."
          confirmar="Finish"
          cancelar="Continue"
          aoConfirmar={() => {
            setConfirmarFinalizacao(false);
            void finalizar();
          }}
          aoCancelar={() => setConfirmarFinalizacao(false)}
        />
      )}

      {mensagem && (
        <div className="cartao" onClick={() => setMensagem('')}>
          <strong>{mensagem}</strong>
          <p className="dica" style={{ margin: 0 }}>
            Tap to close.
          </p>
        </div>
      )}

      <DocumentoImpressao
        uid={uid}
        entrevista={entrevista}
        vaga={vaga}
        roteiro={roteiro}
        perguntas={perguntas}
        respostas={respostas}
        geradoEm={geradoEm}
      />
    </div>
  );
}

function DocumentoImpressao({
  uid,
  entrevista,
  vaga,
  roteiro,
  perguntas,
  respostas,
  geradoEm,
}: {
  uid: string;
  entrevista: Entrevista;
  vaga?: Vaga | null;
  roteiro: Roteiro | null;
  perguntas: Pergunta[];
  respostas: Record<string, string>;
  geradoEm: string;
}) {
  const [experiencias, setExperiencias] = useState<LinhaExperiencia[]>([]);

  useEffect(() => {
    if (!uid) return;
    return observarExperiencias(uid, entrevista.id, setExperiencias);
  }, [uid, entrevista.id]);

  const respondidas = perguntas.filter(
    (p) =>
      p.tipo !== 'SECAO' &&
      p.tipo !== 'TABELA_EXPERIENCIAS' &&
      (respostas[String(p.id)] ?? '').trim() !== '',
  );

  return (
    <div className="documento-print">
      <div className="doc-cabecalho">
        <h1>{entrevista.nome}</h1>
        {entrevista.categoria && (
          <p className="doc-linha-info">Category: {entrevista.categoria}</p>
        )}
        <p className="doc-linha-info">Phone: {formatarTelefone(entrevista.telefone)}</p>
        <p className="doc-linha-info">
          Interview: {dataParaTexto(entrevista.data)} ·{' '}
          {minutosParaHora(entrevista.inicioMinutos)} to{' '}
          {minutosParaHora(entrevista.inicioMinutos + entrevista.duracaoMinutos)}
        </p>
        <p className="doc-linha-info">Status: {ROTULO_STATUS[entrevista.status]}</p>
      </div>

      {vaga && (
        <>
          <h2>Job</h2>
          <p className="doc-par">
            {vaga.titulo}
            {vaga.empresa ? ` — ${vaga.empresa}` : ''}
          </p>
          <p className="doc-resposta">
            {[
              vaga.tipoContrato && `Contract: ${displayRecruitingValue(vaga.tipoContrato)}`,
              horarioDaVaga(vaga) && `Work hours: ${horarioDaVaga(vaga)}`,
              vaga.salarioBeneficios && `Pay and benefits: ${vaga.salarioBeneficios}`,
              vaga.tempoExperiencia && `Experience: ${vaga.tempoExperiencia}`,
              vaga.escolaridade && `Education: ${displayRecruitingValue(vaga.escolaridade)}`,
              vaga.exigeHabilitacao && `Driver’s license: ${displayRecruitingValue(vaga.exigeHabilitacao)}`,
              vaga.resumoAtividades && `Responsibilities: ${vaga.resumoAtividades}`,
            ]
              .filter(Boolean)
              .join('\n')}
          </p>
        </>
      )}

      <h2>Résumé</h2>
      {entrevista.curriculo.trim() ? (
        <p className="doc-resposta">{entrevista.curriculo}</p>
      ) : (
        <p className="doc-par">No written résumé summary.</p>
      )}
      {entrevista.nomeArquivoCurriculo && (
        <p className="doc-par">Attachment: {entrevista.nomeArquivoCurriculo}</p>
      )}

      {experiencias.length > 0 && (
        <>
          <h2>Work experience</h2>
          <table className="doc-tabela">
            <thead>
              <tr>
                <th>Employer</th>
                <th>Year</th>
                <th>Duration</th>
                <th>Role</th>
                <th>Reason for leaving</th>
              </tr>
            </thead>
            <tbody>
              {experiencias.map((linha) => (
                <tr key={linha.id}>
                  <td>{linha.local || '—'}</td>
                  <td>{linha.ano || '—'}</td>
                  <td>{linha.duracao || '—'}</td>
                  <td>{linha.cargo || '—'}</td>
                  <td>{linha.motivoSaida || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <h2>{roteiro?.titulo ?? "Interview guide"}</h2>
      {respondidas.length === 0 ? (
        <p className="doc-par">No answers recorded for this guide.</p>
      ) : (
        respondidas.map((p) => (
          <div key={p.id}>
            <p className="doc-par">{p.titulo}</p>
            <p className="doc-resposta">{respostas[String(p.id)]}</p>
          </div>
        ))
      )}

      <p className="doc-rodape">EntrevistaMais — generated on {geradoEm}</p>
    </div>
  );
}

function dataParaTexto(data: string): string {
  const [ano, mes, dia] = data.split('-');
  if (!ano || !mes || !dia) return data;
  return `${dia}/${mes}/${ano}`;
}

function formatarDuracao(milissegundos: number): string {
  const total = Math.max(0, Math.floor(milissegundos / 1000));
  const horas = Math.floor(total / 3600);
  const minutos = Math.floor((total % 3600) / 60);
  const segundos = total % 60;
  return [horas, minutos, segundos].map((n) => String(n).padStart(2, '0')).join(':');
}

function CartaoCronometro({
  inicioReal,
  duracaoPrevistaMinutos,
}: {
  inicioReal: number | null;
  duracaoPrevistaMinutos: number;
}) {
  const [, forcar] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => forcar((n) => n + 1), 250);
    return () => clearInterval(timer);
  }, []);

  if (!inicioReal) return null;
  const decorrido = Date.now() - inicioReal;
  const tempoExcedido = decorrido > duracaoPrevistaMinutos * 60_000;

  return (
    <div className="cartao">
      <div style={{ fontSize: 26, fontWeight: 700, fontFamily: 'monospace' }}>
        {formatarDuracao(decorrido)}
      </div>
      <p className="dica" style={{ margin: 0 }}>
        {tempoExcedido
          ? `Exceeded the scheduled ${duracaoPrevistaMinutos} min`
          : `Scheduled duration: ${duracaoPrevistaMinutos} min`}
      </p>
    </div>
  );
}

function Abas({
  aba,
  aoTrocar,
  habilitada,
}: {
  aba: AbaEntrevista;
  aoTrocar: (aba: AbaEntrevista) => void;
  habilitada: boolean;
}) {
  const opcoes: [AbaEntrevista, string][] = [
    ['CURRICULO', "Résumé"],
    ['ROTEIRO', "Interview guide"],
  ];
  return (
    <div className="fieldset" style={{ marginBottom: 12 }}>
      {opcoes.map(([chave, rotulo]) => (
        <span
          key={chave}
          className={aba === chave ? 'selecionado' : ''}
          style={habilitada ? undefined : { opacity: 0.5 }}
          onClick={() => {
            if (habilitada) aoTrocar(chave);
          }}
        >
          {rotulo}
        </span>
      ))}
    </div>
  );
}

function ResumoFinalizado({
  entrevista,
  aoAprovar,
  aoReprovar,
  aoEncerrar,
  aoReabrir,
}: {
  entrevista: Entrevista;
  aoAprovar: () => void;
  aoReprovar: () => void;
  aoEncerrar: () => void;
  aoReabrir: () => void;
}) {
  const status = entrevista.status;
  const encerrada = status === 'ENCERRADA';
  const decidido = status === 'APROVADO' || status === 'REPROVADO';
  const duracao =
    entrevista.inicioReal !== null && entrevista.fimReal !== null
      ? formatarDuracao(entrevista.fimReal - entrevista.inicioReal)
      : null;

  return (
    <div className="cartao">
      <strong>
        {encerrada
          ? "Candidate closed"
          : status === 'APROVADO'
            ? "Candidate approved"
            : status === 'REPROVADO'
              ? "Candidate rejected"
              : "Interview completed"}
      </strong>
      {duracao ? (
        <p className="dica" style={{ margin: 0 }}>
          Actual duration: {duracao}
        </p>
      ) : null}

      <div className="acoes">
        {!decidido && !encerrada && (
          <>
            <button className="botao botao-perigo" onClick={aoReprovar}>
              Reject
            </button>
            <button className="botao" onClick={aoAprovar}>
              Approve
            </button>
          </>
        )}
        {!encerrada && decidido && (
          <button className="botao" onClick={aoEncerrar}>
            Close
          </button>
        )}
      </div>

      <p className="dica">
        {encerrada
          ? "The record, answers, and résumé are kept. Select Reopen to interview the candidate again."
          : decidido
            ? "You can change the decision, close the candidate, or reopen the interview at any time."
            : "You can approve, reject, or close this candidate."}
      </p>

      <button className="botao botao-secundario" onClick={aoReabrir}>
        Reopen candidate
      </button>
      <p className="dica" style={{ margin: 0 }}>
        Existing answers and the résumé are kept.
      </p>
    </div>
  );
}

function Dialogo({
  titulo,
  texto,
  confirmar,
  cancelar,
  aoConfirmar,
  aoCancelar,
}: {
  titulo: string;
  texto: string;
  confirmar: string;
  cancelar: string;
  aoConfirmar: () => void;
  aoCancelar: () => void;
}) {
  return (
    <div className="fundo-dialogo" onClick={aoCancelar}>
      <div className="dialogo" onClick={(ev) => ev.stopPropagation()}>
        <strong>{titulo}</strong>
        <p className="dica">{texto}</p>
        <div className="acoes">
          <button className="botao" onClick={aoConfirmar}>
            {confirmar}
          </button>
          <button className="botao botao-secundario" onClick={aoCancelar}>
            {cancelar}
          </button>
        </div>
      </div>
    </div>
  );
}

function BlocoCurriculo({
  uid,
  entrevista: e,
  aoMensagem,
}: {
  uid: string;
  entrevista: Entrevista;
  aoMensagem: (mensagem: string) => void;
}) {
  const temArquivo = Boolean(e.caminhoCurriculo);
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(e.curriculo);
  const [erroAnexo, setErroAnexo] = useState('');

  useEffect(() => {
    if (!editando) setTexto(e.curriculo);
  }, [e.curriculo, editando]);

  const abrirCurriculo = async () => {
    if (!e.caminhoCurriculo) return;
    try {
      const url = await urlDoCurriculo(e.caminhoCurriculo);
      const novaAba = window.open(url, '_blank');

      if (!novaAba) setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      setErroAnexo("Could not load this résumé.");
    }
  };

  const trocarArquivo = async (novo: File) => {
    try {
      const anexo = await anexarCurriculo(uid, novo);
      if (e.caminhoCurriculo) void apagarCurriculoArquivo(e.caminhoCurriculo);
      await atualizarEntrevista(uid, e.id, {
        caminhoCurriculo: anexo.caminhoCurriculo,
        tipoCurriculo: anexo.tipoCurriculo,
        nomeArquivoCurriculo: novo.name,
      });
      setErroAnexo('');
      aoMensagem("Résumé attached.");
    } catch (erro) {
      const detalhe = erro instanceof Error ? erro.message : '';
      setErroAnexo(`Could not upload the résumé. ${detalhe}`.trim());
    }
  };

  const salvar = async () => {
    await salvarResumoCurriculo(uid, e.id, texto);
    setEditando(false);
    aoMensagem("Résumé updated.");
  };

  return (
    <div className="cartao">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div className="secao-titulo" style={{ flex: 1, margin: 0 }}>
          Résumé
        </div>
        {!editando && (
          <button className="botao botao-secundario" onClick={() => setEditando(true)}>
            Edit
          </button>
        )}
      </div>

      {temArquivo && (
        <div
          className="cartao"
          style={{ padding: 12, marginTop: 12, cursor: 'pointer' }}
          onClick={() => void abrirCurriculo()}
        >
          <div>{e.nomeArquivoCurriculo}</div>
          <div className="dica" style={{ margin: 0 }}>
            {e.tipoCurriculo === 'PDF' ? "PDF attached · tap to open" : "Image attached"}
          </div>
        </div>
      )}

      {!temArquivo && !editando && (
        <label className="campo arquivo" style={{ marginTop: 12, display: 'block' }}>
          Attach a PDF or image
          <input
            type="file"
            accept=".pdf,image/*"
            style={{ display: 'none' }}
            onChange={(ev) => {
              const arquivo = ev.target.files?.[0];
              if (arquivo) void trocarArquivo(arquivo);
            }}
          />
        </label>
      )}

      {erroAnexo && (
        <p className="dica" style={{ color: 'var(--erro, #c0392b)' }}>
          {erroAnexo}
        </p>
      )}

      {editando ? (
        <>
          <div style={{ marginTop: 12 }}>
            <span className="dica">Résumé summary</span>
            <div className="dica">If the candidate submitted a file, record the key details here.</div>
            <textarea
              className="campo"
              rows={8}
              value={texto}
              {...SEM_AUTOFILL}
              onChange={(ev) => setTexto(ev.target.value)}
            />
          </div>
          <div className="acoes">
            <button className="botao" onClick={() => void salvar()}>
              Save
            </button>
            <button
              className="botao botao-secundario"
              onClick={() => {
                setTexto(e.curriculo);
                setEditando(false);
              }}
            >
              Cancel
            </button>
          </div>
        </>
      ) : e.curriculo.trim() === '' && !temArquivo ? (
        <p className="dica" style={{ marginBottom: 0 }}>
          No résumé for this candidate. Attach a PDF or image, or select Edit to write a summary.
        </p>
      ) : (
        <p style={{ marginBottom: 0 }}>{e.curriculo}</p>
      )}
    </div>
  );
}

function AbaRoteiro({
  uid,
  entrevista,
  roteiro,
  perguntas,
  respostas,
  vaga,
  somenteLeitura,
  aoAlterar,
}: {
  uid: string;
  entrevista: Entrevista;
  roteiro: Roteiro | null;
  perguntas: Pergunta[];
  respostas: Record<string, string>;
  vaga: Vaga | undefined;
  somenteLeitura: boolean;
  aoAlterar: (perguntaId: string, valor: string) => void;
}) {
  if (!roteiro) {
    return (
      <div className="cartao">
        <p className="dica" style={{ margin: 0 }}>
          No interview guide saved.
        </p>
      </div>
    );
  }

  const diaEHora = `${dataParaTexto(entrevista.data)} to ${String(
    Math.floor(entrevista.inicioMinutos / 60),
  ).padStart(2, '0')}h${String(entrevista.inicioMinutos % 60).padStart(2, '0')}`;

  const automaticos: Record<string, string> = {
    DIA_E_HORA: diaEHora,
    NOME_CANDIDATO: entrevista.nome,
    TELEFONE_CANDIDATO: formatarTelefone(entrevista.telefone),
    DADOS_DA_VAGA: vaga
      ? [vaga.horarioTrabalho, vaga.salarioBeneficios].filter(Boolean).join(' · ')
      : '',
  };

  return (
    <div>
      <div className="secao-titulo">{roteiro.titulo}</div>

      {somenteLeitura && (
        <div className="cartao">
          <strong>Saved answers</strong>
          <p className="dica" style={{ margin: 0 }}>
            This interview is complete. The answers below are the final record and are read-only.
          </p>
        </div>
      )}

      <BlocoVaga vaga={vaga} />

      {perguntas.map((pergunta) => {
        if (pergunta.tipo === 'SECAO') {
          return (
            <div className="secao-titulo" key={pergunta.id}>
              {pergunta.titulo}
            </div>
          );
        }

        if (pergunta.tipo === 'TABELA_EXPERIENCIAS') {
          return (
            <TabelaExperiencias
              key={pergunta.id}
              uid={uid}
              entrevistaId={entrevista.id}
              pergunta={pergunta}
              somenteLeitura={somenteLeitura}
            />
          );
        }

        return (
          <CampoPergunta
            key={pergunta.id}
            pergunta={pergunta}
            valor={respostas[pergunta.id] ?? ''}
            automatico={automaticos[pergunta.respostaAutomatica] ?? ''}
            somenteLeitura={somenteLeitura}
            aoAlterar={(valor) => aoAlterar(pergunta.id, valor)}
          />
        );
      })}
    </div>
  );
}

function BlocoVaga({ vaga }: { vaga: Vaga | undefined }) {
  if (!vaga) {
    return (
      <div className="cartao">
        <strong>Job details</strong>
        <p className="dica" style={{ margin: 0 }}>
          No job is linked to this interview. Add a job and link it to show its details here.
        </p>
      </div>
    );
  }

  return (
    <div className="cartao">
      <strong>Job details</strong>
      <p className="titulo" style={{ fontSize: 18, margin: '4px 0 0' }}>
        {vaga.titulo}
      </p>
      <ItemDaVaga rotulo="Work hours" valor={vaga.horarioTrabalho} />
      <ItemDaVaga rotulo="Pay and benefits" valor={vaga.salarioBeneficios} />
      <ItemDaVaga rotulo="Experience required" valor={vaga.tempoExperiencia} />
      <ItemDaVaga rotulo="Education" valor={displayRecruitingValue(vaga.escolaridade)} />
      <ItemDaVaga rotulo="Driver’s license required" valor={displayRecruitingValue(vaga.exigeHabilitacao)} />
      <ItemDaVaga rotulo="Key responsibilities" valor={vaga.resumoAtividades} />
    </div>
  );
}

function ItemDaVaga({ rotulo, valor }: { rotulo: string; valor: string }) {
  if (!valor || !valor.trim()) return null;
  return (
    <div style={{ marginTop: 6 }}>
      <div className="dica" style={{ margin: 0 }}>
        {rotulo}
      </div>
      <div>{valor}</div>
    </div>
  );
}

function CampoPergunta({
  pergunta,
  valor,
  automatico,
  somenteLeitura,
  aoAlterar,
}: {
  pergunta: Pergunta;
  valor: string;
  automatico: string;
  somenteLeitura: boolean;
  aoAlterar: (valor: string) => void;
}) {
  const preenchidoPeloApp = valor === '' && automatico !== '';
  const dica = preenchidoPeloApp
    ? "Prefilled. Edit if needed."
    : pergunta.dica || null;

  if (pergunta.tipo === 'SIM_NAO') {
    const selecionado = valor || (preenchidoPeloApp ? automatico : '');
    return (
      <div className="cartao">
        <div className="dica" style={{ margin: 0 }}>
          {pergunta.titulo}
        </div>
        {dica && (
          <div className="dica" style={{ fontSize: 12 }}>
            {dica}
          </div>
        )}
        <div className="fieldset">
          {['Sim', 'Não'].map((opcao) => (
            <span
              key={opcao}
              className={displayRecruitingValue(selecionado) === displayRecruitingValue(opcao) ? 'selecionado' : ''}
              style={somenteLeitura ? { opacity: 0.6 } : undefined}
              onClick={() => {
                if (!somenteLeitura) aoAlterar(opcao);
              }}
            >
              {displayRecruitingValue(opcao)}
            </span>
          ))}
        </div>
      </div>
    );
  }

  const umaLinha = pergunta.tipo !== 'TEXTO_LONGO';
  return (
    <div className="cartao">
      <div className="dica" style={{ margin: 0 }}>
        {pergunta.titulo}
      </div>
      {dica && (
        <div className="dica" style={{ fontSize: 12 }}>
          {dica}
        </div>
      )}
      <Campo
        valor={valor || (preenchidoPeloApp ? automatico : '')}
        aoAlterar={aoAlterar}
        somenteLeitura={somenteLeitura}
        numerico={pergunta.tipo === 'NUMERO'}
        umaLinha={umaLinha}
      />
    </div>
  );
}

const SEM_AUTOFILL = {
  autoComplete: 'off' as const,
  'data-1p-ignore': true,
  'data-lpignore': 'true',
  'data-form-type': 'other',
};

function Campo({
  valor,
  aoAlterar,
  somenteLeitura,
  numerico,
  umaLinha,
}: {
  valor: string;
  aoAlterar: (valor: string) => void;
  somenteLeitura: boolean;
  numerico: boolean;
  umaLinha: boolean;
}) {
  if (numerico) {
    return (
      <input
        className="campo"
        type="number"
        value={valor}
        readOnly={somenteLeitura}
        {...SEM_AUTOFILL}
        onChange={(ev) => aoAlterar(ev.target.value)}
      />
    );
  }
  if (umaLinha) {
    return (
      <input
        className="campo"
        value={valor}
        readOnly={somenteLeitura}
        {...SEM_AUTOFILL}
        onChange={(ev) => aoAlterar(ev.target.value)}
      />
    );
  }
  return (
    <textarea
      className="campo"
      rows={4}
      value={valor}
      readOnly={somenteLeitura}
      {...SEM_AUTOFILL}
      onChange={(ev) => aoAlterar(ev.target.value)}
    />
  );
}

function TabelaExperiencias({
  uid,
  entrevistaId,
  pergunta,
  somenteLeitura,
}: {
  uid: string;
  entrevistaId: string;
  pergunta: Pergunta;
  somenteLeitura: boolean;
}) {
  const [linhas, setLinhas] = useState<LinhaExperiencia[]>([]);

  useEffect(() => {
    if (!uid) return;
    return observarExperiencias(uid, entrevistaId, setLinhas);
  }, [uid, entrevistaId]);

  const colunas: [keyof LinhaExperiencia, string][] = [
    ['local', "Employer"],
    ['ano', "Year"],
    ['duracao', "Duration"],
    ['cargo', "Role"],
    ['motivoSaida', "Reason for leaving"],
  ];

  const adicionar = async () => {
    await salvarExperiencia(uid, entrevistaId, {
      local: '',
      ano: '',
      duracao: '',
      cargo: '',
      motivoSaida: '',
      ordem: linhas.length,
    });
  };

  const alterar = (linha: LinhaExperiencia, campo: keyof LinhaExperiencia, valor: string) => {
    setLinhas((atuais) =>
      atuais.map((l) => (l.id === linha.id ? { ...l, [campo]: valor } : l)),
    );
    void atualizarExperiencia(uid, entrevistaId, linha.id, {
      [campo]: valor,
      ordem: linha.ordem,
    });
  };

  return (
    <div className="cartao">
      <div className="secao-titulo" style={{ margin: 0 }}>
        Previous employers
      </div>
      {pergunta.dica && (
        <div className="dica" style={{ fontSize: 12 }}>
          {pergunta.dica}
        </div>
      )}

      <div className="tabela-envolve">
        <table className="tabela">
          <thead>
            <tr>
              {colunas.map(([, rotulo]) => (
                <th key={rotulo}>{rotulo}</th>
              ))}
              {linhas.length > 1 && <th />}
            </tr>
          </thead>
          <tbody>
            {linhas.map((linha) => (
              <tr key={linha.id}>
                {colunas.map(([campo, rotulo]) => (
                  <td key={rotulo} data-rotulo={rotulo}>
                    <input
                      className="campo"
                      value={linha[campo]}
                      readOnly={somenteLeitura}
                      {...SEM_AUTOFILL}

                      name={`exp_${linha.id}_${campo}`}
                      aria-label={rotulo}

                      title={String(linha[campo] ?? '')}
                      onChange={(ev) => alterar(linha, campo, ev.target.value)}
                    />
                  </td>
                ))}
                {linhas.length > 1 && (
                  <td>
                    {!somenteLeitura && (
                      <button
                        className="icone-botao"
                        title="Remove row"
                        aria-label="Remove row"
                        onClick={() => void removerExperiencia(uid, entrevistaId, linha.id)}
                      >
                        🗑
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!somenteLeitura && (
        <button className="botao botao-secundario" onClick={() => void adicionar()}>
          Add employer
        </button>
      )}
    </div>
  );
}
