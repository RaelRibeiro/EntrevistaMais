'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import {
  observarRoteiros,
  observarPerguntas,
  salvarRoteiro,
  apagarRoteiro,
  ROTEIRO_PADRAO_INICIAL,
  garantirRoteiroPadrao,
  observarVagas,
} from '@/lib/firestore';
import type { Roteiro, Pergunta, Vaga, TipoResposta, RespostaAutomatica } from '@/lib/tipos';
import { ROTULO_TIPO, ROTULO_AUTOMATICA } from '@/lib/tipos';

export default function PaginaRoteiro() {
  const { usuario } = useAuth();
  const uid = usuario?.uid ?? '';
  const [roteiros, setRoteiros] = useState<Roteiro[]>([]);
  const [perguntas, setPerguntas] = useState<Record<string, Pergunta[]>>({});
  const [vagas, setVagas] = useState<Vaga[]>([]);
  const [alvo, setAlvo] = useState<{ roteiro: Roteiro | null; vagaId: string | null } | null>(null);

  useEffect(() => {
    if (!uid) return;
    return observarRoteiros(uid, setRoteiros);
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    return observarVagas(uid, setVagas);
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    void garantirRoteiroPadrao(uid);
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    const desativar: (() => void)[] = [];
    roteiros.forEach((roteiro) => {
      desativar.push(
        observarPerguntas(uid, roteiro.id, (lista) =>
          setPerguntas((atual) => ({ ...atual, [roteiro.id]: lista })),
        ),
      );
    });
    return () => desativar.forEach((d) => d());
  }, [uid, roteiros]);

  const padrao = roteiros.find((r) => r.padrao);
  const porVaga = roteiros.filter((r) => !r.padrao);

  return (
    <div>
      <h1 className="titulo">Interview guide</h1>
      <p className="subtitulo">
        Jobs use the default questions unless they have a custom interview guide.
      </p>

      <div className="cartao">
        <strong>Default interview guide</strong>
        {padrao && (
          <div className="dica">
            {perguntas[padrao.id]?.length ?? 0} questions
          </div>
        )}
        <div className="acoes">
          <button
            className="botao"
            onClick={() =>
              setAlvo({
                roteiro: padrao ?? null,
                vagaId: null,
              })
            }
          >
            {padrao ? "Edit default guide" : "Create default guide"}
          </button>
        </div>
      </div>

      {vagas.map((vaga) => {
        const roteiroDaVaga = porVaga.find((r) => r.vagaId === Number(vaga.id));
        return (
          <div className="cartao" key={vaga.id}>
            <strong>Job guide — {vaga.titulo}</strong>
            <div className="dica">
              {roteiroDaVaga
                ? `${perguntas[roteiroDaVaga.id]?.length ?? 0} custom questions`
                : "Uses the default guide until customized"}
            </div>
            <div className="acoes">
              <button
                className="botao"
                onClick={() =>
                  setAlvo({
                    roteiro: roteiroDaVaga ?? null,
                    vagaId: vaga.id,
                  })
                }
              >
                {roteiroDaVaga ? "Edit" : "Create a guide for this job"}
              </button>
              {roteiroDaVaga && (
                <button
                  className="botao botao-secundario"
                  onClick={() => {
                    if (
                      confirm(
                        "Restore the default guide? This job’s custom guide will be removed.",
                      )
                    ) {
                      apagarRoteiro(uid, roteiroDaVaga.id).then(() =>
                        setPerguntas((atual) => {
                          const { [roteiroDaVaga.id]: _, ...resto } = atual;
                          return resto;
                        }),
                      );
                    }
                  }}
                >
                  Restore default guide
                </button>
              )}
            </div>
          </div>
        );
      })}

      {alvo && (
        <EditorRoteiro
          uid={uid}
          roteiroId={alvo.roteiro?.id ?? null}
          tituloBase={
            alvo.vagaId
              ? alvo.roteiro
                ? `Job guide — ${vagas.find((v) => v.id === alvo.vagaId)?.titulo ?? ''}`
                : `${padrao?.titulo ?? "Default guide"} — ${vagas.find((v) => v.id === alvo.vagaId)?.titulo ?? ''}`
              : "Default guide"
          }
          vagaId={alvo.vagaId}
          perguntasIniciais={
            alvo.roteiro
              ? perguntas[alvo.roteiro.id] ?? []
              : alvo.vagaId
                ? (perguntas[padrao?.id ?? ''] ?? []).map((p) => ({ ...p, id: '' }))
                : []
          }
          aoFechar={() => setAlvo(null)}
        />
      )}
    </div>
  );
}

function EditorRoteiro({
  uid,
  roteiroId,
  tituloBase,
  vagaId,
  perguntasIniciais,
  aoFechar,
}: {
  uid: string;
  roteiroId: string | null;
  tituloBase: string;
  vagaId: string | null;
  perguntasIniciais: Pergunta[];
  aoFechar: () => void;
}) {
  const [titulo, setTitulo] = useState(tituloBase);
  const [lista, setLista] = useState<
    { titulo: string; tipo: TipoResposta; dica: string; respostaAutomatica: RespostaAutomatica }[]
  >(
    perguntasIniciais.map((p) => ({
      titulo: p.titulo,
      tipo: p.tipo,
      dica: p.dica,
      respostaAutomatica: p.respostaAutomatica,
    })),
  );

  const salvar = async () => {
    await salvarRoteiro(
      uid,
      {
        titulo: titulo.trim() || tituloBase,
        conteudo: '',
        ordem: vagaId ? 1 : 0,
        padrao: !vagaId,
        vagaId: vagaId ? Number(vagaId) : null,
      },
      lista.filter((p) => p.titulo.trim()),
      roteiroId ?? undefined,
    );
    aoFechar();
  };

  const vaiTerConteudo = lista.length === 0;

  return (
    <div className="cartao" style={{ marginTop: 18 }}>
      <strong>{vagaId ? "Job interview guide" : "Default guide"}</strong>
      <input
        className="campo"
        value={titulo}
        onChange={(e) => setTitulo(e.target.value)}
        placeholder="Guide title"
      />
      <p className="dica">
        {lista.length} questions. A job without a custom guide follows the default. Saving here creates a custom guide.
      </p>

      {vaiTerConteudo && (
        <button
          className="botao botao-secundario"
          onClick={() =>
            setLista(
              ROTEIRO_PADRAO_INICIAL.map((p) => ({
                ...p,
                tipo: p.tipo as TipoResposta,
                respostaAutomatica: p.respostaAutomatica as RespostaAutomatica,
              })),
            )
          }
        >
          Use starter questions
        </button>
      )}

      {!vaiTerConteudo && !vagaId && roteiroId && (
        <button
          className="botao botao-secundario"
          onClick={() => {
            if (!confirm("Restore the original default questions?")) return;
            setLista(
              ROTEIRO_PADRAO_INICIAL.map((p) => ({
                ...p,
                tipo: p.tipo as TipoResposta,
                respostaAutomatica: p.respostaAutomatica as RespostaAutomatica,
              })),
            );
          }}
        >
          Restore original questions
        </button>
      )}

      {lista.map((pergunta, indice) => (
        <PerguntaEditavel
          key={indice}
          indice={indice}
          pergunta={pergunta}
          aoAlterar={(novo) =>
            setLista((atual) => atual.map((p, i) => (i === indice ? novo : p)))
          }
          aoSubir={() =>
            indice > 0 &&
            setLista((atual) => {
              const copia = [...atual];
              [copia[indice - 1], copia[indice]] = [copia[indice], copia[indice - 1]];
              return copia;
            })
          }
          aoDescer={() =>
            indice < lista.length - 1 &&
            setLista((atual) => {
              const copia = [...atual];
              [copia[indice + 1], copia[indice]] = [copia[indice], copia[indice + 1]];
              return copia;
            })
          }
          aoRemover={() => setLista((atual) => atual.filter((_, i) => i !== indice))}
        />
      ))}

      <button
        className="botao botao-secundario"
        onClick={() =>
          setLista((atual) => [
            ...atual,
            { titulo: '', tipo: 'TEXTO', dica: '', respostaAutomatica: 'NENHUMA' },
          ])
        }
      >
        Add question
      </button>

      <div className="acoes">
        <button className="botao" onClick={salvar}>
          Save guide
        </button>
        <button className="botao botao-secundario" onClick={aoFechar}>
          Cancel
        </button>
      </div>
    </div>
  );
}

type PerguntaEditavelDados = {
  titulo: string;
  tipo: TipoResposta;
  dica: string;
  respostaAutomatica: RespostaAutomatica;
};

function PerguntaEditavel({
  indice,
  pergunta,
  aoAlterar,
  aoSubir,
  aoDescer,
  aoRemover,
}: {
  indice: number;
  pergunta: PerguntaEditavelDados;
  aoAlterar: (pergunta: PerguntaEditavelDados) => void;
  aoSubir: () => void;
  aoDescer: () => void;
  aoRemover: () => void;
}) {
  return (
    <div className="cartao" style={{ padding: 12, marginBottom: 10 }}>
      <div className="dica" style={{ marginBottom: 4 }}>
        Question {indice + 1}
      </div>
      <input
        className="campo"
        placeholder="Question text"
        value={pergunta.titulo}
        onChange={(e) => aoAlterar({ ...pergunta, titulo: e.target.value })}
      />
      <div className="fieldset">
        {(Object.keys(ROTULO_TIPO) as TipoResposta[]).map((tipo) => (
          <span
            key={tipo}
            className={pergunta.tipo === tipo ? 'selecionado' : ''}
            onClick={() => aoAlterar({ ...pergunta, tipo })}
          >
            {ROTULO_TIPO[tipo]}
          </span>
        ))}
      </div>
      <div className="fieldset">
        {(Object.keys(ROTULO_AUTOMATICA) as RespostaAutomatica[]).map((auto) => (
          <span
            key={auto}
            className={pergunta.respostaAutomatica === auto ? 'selecionado' : ''}
            onClick={() => aoAlterar({ ...pergunta, respostaAutomatica: auto })}
          >
            {ROTULO_AUTOMATICA[auto]}
          </span>
        ))}
      </div>
      <div className="acoes">
        <button className="icone-botao" onClick={aoSubir}>
          ↑
        </button>
        <button className="icone-botao" onClick={aoDescer}>
          ↓
        </button>
        <button className="icone-botao" onClick={aoRemover}>
          🗑
        </button>
      </div>
    </div>
  );
}
