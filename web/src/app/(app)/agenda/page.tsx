'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  observarEntrevistas,
  adicionarEntrevista,
  atualizarStatus,
  atualizarEntrevista,
  removerEntrevista,
  moverEntrevista,
  anexarCurriculo,
  recalcularHorariosDoDia,
  encerrarAvaliados,
  voltarHorarioPadrao,
  observarVagas,
  proximoHorarioMinutos,
} from '@/lib/firestore';
import type { Entrevista, StatusEntrevista, TipoCurriculo, Vaga } from '@/lib/tipos';
import { ROTULO_STATUS, ehDecidido, ehEncerravel } from '@/lib/tipos';
import {
  hojeIso,
  minutosParaHora,
  horaParaMinutos,
  paraTituloAgenda,
  somarDias,
} from '@/lib/horario';

function aplicarMascaraTelefone(entrada: string): string {
  const digitos = entrada.replace(/\D/g, '').slice(0, 11);
  if (digitos.length <= 2) return digitos.length ? `(${digitos}` : '';
  if (digitos.length <= 7) return `(${digitos.slice(0, 2)}) ${digitos.slice(2)}`;
  return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7)}`;
}

const SEM_AUTOFILL = {
  autoComplete: 'off' as const,
  'data-1p-ignore': true,
  'data-lpignore': 'true',
  'data-form-type': 'other',
};

export default function PaginaAgenda() {
  const { usuario } = useAuth();
  const uid = usuario?.uid ?? '';
  const router = useRouter();
  const [entrevistas, setEntrevistas] = useState<Entrevista[]>([]);
  const [vagas, setVagas] = useState<Vaga[]>([]);
  const [data, setData] = useState(hojeIso());
  const [formAberto, setFormAberto] = useState(false);
  const [mostrarEncerradas, setMostrarEncerradas] = useState(false);
  const [confirmarEncerramento, setConfirmarEncerramento] = useState(false);
  const [confirmarRemocao, setConfirmarRemocao] = useState<Entrevista | null>(null);
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [categoria, setCategoria] = useState('');
  const [busca, setBusca] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState('');
  const [vagaId, setVagaId] = useState('');
  const [modoCurriculo, setModoCurriculo] = useState<'RESUMO' | 'ANEXO'>('RESUMO');
  const [resumoCurriculo, setResumoCurriculo] = useState('');
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [horaManual, setHoraManual] = useState<number | null>(null);
  const [horarioCalculado, setHorarioCalculado] = useState<number | null>(null);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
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

  const tituloDaVaga = (vagaId: number | null) =>
    vagas.find((v) => String(v.id) === String(vagaId))?.titulo ?? '—';

  useEffect(() => {
    if (!uid) return;
    return observarEntrevistas(uid, data, setEntrevistas);
  }, [uid, data]);

  useEffect(() => {
    if (!uid) return;
    return observarVagas(uid, setVagas);
  }, [uid]);

  const semEncerradas = mostrarEncerradas
    ? entrevistas
    : entrevistas.filter((e) => e.status !== 'ENCERRADA');
  const encerradas = entrevistas.filter((e) => e.status === 'ENCERRADA').length;
  const encerraveis = entrevistas.filter((e) => ehEncerravel(e.status)).length;

  const categorias = Array.from(
    new Set(entrevistas.map((e) => e.categoria).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b, "en-US"));

  const termo = busca.trim().toLowerCase();
  const visiveis = semEncerradas.filter((e) => {
    if (filtroCategoria && e.categoria !== filtroCategoria) return false;
    if (termo && !e.nome.toLowerCase().includes(termo)) return false;
    return true;
  });
  const filtrando = Boolean(termo || filtroCategoria);

  const abrirFormulario = async () => {
    if (!uid) return;
    const seguinte = await proximoHorarioMinutos(uid, data);
    setHorarioCalculado(seguinte);
    setHoraManual(seguinte);
    setErro('');
    setFormAberto(true);
  };

  const adicionar = async () => {
    if (salvando) return;
    setSalvando(true);
    setErro('');
    try {
      let anexo: { caminhoCurriculo: string; tipoCurriculo: TipoCurriculo } | null = null;
      if (modoCurriculo === 'ANEXO' && arquivo) {
        try {
          anexo = await anexarCurriculo(uid, arquivo);
        } catch {
          setErro("Could not upload the résumé. Please try again.");
          return;
        }
      }
      const inicioMinutos = horaManual ?? horarioCalculado;
      await adicionarEntrevista(uid, {
        nome,
        telefone,
        categoria,
        data,
        vagaId: vagaId ? Number(vagaId) : null,
        curriculo: modoCurriculo === 'RESUMO' ? resumoCurriculo : undefined,
        tipoCurriculo: anexo?.tipoCurriculo,
        caminhoCurriculo: anexo?.caminhoCurriculo,
        nomeArquivoCurriculo: arquivo?.name ?? '',
        inicioMinutos: inicioMinutos ?? null,
      });
      setNome('');
      setTelefone('');
      setCategoria('');
      setVagaId('');
      setModoCurriculo('RESUMO');
      setResumoCurriculo('');
      setArquivo(null);
      setHoraManual(null);
      setHorarioCalculado(null);
      setFormAberto(false);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Could not reserve the time slot.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="tela">
      <div className="cabecalho-agenda">
        <button
          className="icone-botao"
          onClick={() => setData(somarDias(data, -1))}
          title="Previous day"
        >
          ‹
        </button>
        <h1 className="titulo" style={{ margin: 0, flex: 1, textAlign: 'center' }}>
          <input
            type="date"
            className="campo"
            style={{ width: 'auto', margin: 0, display: 'inline-block' }}
            value={data}
            onChange={(e) => setData(e.target.value)}
            title={paraTituloAgenda(data)}
          />
        </h1>
        <button
          className="icone-botao"
          onClick={() => setData(somarDias(data, 1))}
          title="Next day"
        >
          ›
        </button>
      </div>
      <p className="titulo" style={{ textAlign: 'center', margin: '4px 0 12px' }}>
        {paraTituloAgenda(data)}
      </p>

      <div className="linha-dia">
        <div className="barra-vagas">
          <div
            className="barra-vagas-preenchida"
            style={{
              width: vagas.length
                ? `${Math.min(100, (entrevistas.length / vagas.length) * 100)}%`
                : '0%',
            }}
          />
        </div>
        <span className="dica" style={{ margin: 0, whiteSpace: 'nowrap' }}>
          {entrevistas.length} of {vagas.length}
        </span>
        <button className="botao botao-texto" onClick={() => setData(hojeIso())}>
          Today
        </button>
        {entrevistas.length > 0 && (
          <button className="botao botao-texto" onClick={exportarPdf}>
            Export PDF
          </button>
        )}
      </div>

      {(encerraveis > 0 || encerradas > 0) && (
        <div className="linha-acoes-dia">
          {encerraveis > 0 && (
            <button
              className="botao botao-secundario"
              onClick={() => setConfirmarEncerramento(true)}
            >
              {encerraveis === 1
                ? "Close 1 reviewed candidate"
                : `Close ${encerraveis} reviewed candidates`}
            </button>
          )}
          {encerradas > 0 && (
            <button
              className="botao botao-texto"
              onClick={() => setMostrarEncerradas((v) => !v)}
            >
              {mostrarEncerradas
                ? "Hide closed candidates"
                : `Show ${encerradas} closed candidates`}
            </button>
          )}
        </div>
      )}

      {entrevistas.length > 0 && (
        <div className="filtros">
          <input
            className="campo filtro-busca"
            type="search"
            placeholder="Search by name"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
          {categorias.length > 0 && (
            <div className="chips">
              <button
                type="button"
                className={`chip ${filtroCategoria === '' ? 'selecionado' : ''}`}
                onClick={() => setFiltroCategoria('')}
              >
                All categories
              </button>
              {categorias.map((c) => (
                <button
                  type="button"
                  key={c}
                  className={`chip ${filtroCategoria === c ? 'selecionado' : ''}`}
                  onClick={() => setFiltroCategoria(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {visiveis.length === 0 && (
        <p className="dica" style={{ marginTop: 18 }}>
          {filtrando
            ? "No candidates match this filter on this day"
            : "No interviews on this day"}
        </p>
      )}

      {erro && <p className="erro">{erro}</p>}

      {visiveis.map((e) => (
        <CartaoCandidato
          key={e.id}
          entrevista={e}
          aoAbrir={() => router.push(`/entrevista/${e.id}`)}
          aoSubir={() => moverEntrevista(uid, e.id, -1)}
          aoDescer={() => moverEntrevista(uid, e.id, 1)}
          aoRemover={() => setConfirmarRemocao(e)}
          aoCancelar={() => atualizarStatus(uid, e.id, 'CANCELADA')}
          aoNaoCompareceu={() => atualizarStatus(uid, e.id, 'NAO_COMPARECEU')}
          aoReabrir={() => atualizarStatus(uid, e.id, 'AGENDADA')}
          aoAprovar={() => atualizarStatus(uid, e.id, 'APROVADO')}
          aoReprovar={() => atualizarStatus(uid, e.id, 'REPROVADO')}
          aoEncerrar={() => atualizarStatus(uid, e.id, 'ENCERRADA')}
          aoAlterarHorario={() => {
            const hora = prompt(
              `Change the time for ${e.nome} (HH:MM). The suggested schedule will no longer change this candidate’s time.`,
              minutosParaHora(e.inicioMinutos),
            );
            if (!hora) return;
            const minutos = horaParaMinutos(hora.trim());
            if (Number.isFinite(minutos)) {
              atualizarEntrevista(uid, e.id, {
                inicioMinutos: minutos,
                inicioManual: true,
              });
            }
          }}
          aoVoltarHorarioPadrao={() => voltarHorarioPadrao(uid, e.id)}
        />
      ))}

      {!formAberto && (
        <button className="botao" style={{ width: '100%' }} onClick={abrirFormulario}>
          Add candidate
        </button>
      )}

      {formAberto && (
        <div className="fundo-dialogo">
          <div className="dialogo">
            <strong>New candidate</strong>
            <p className="dica">
              The time is based on the daily schedule. You can change it here if needed.
            </p>

            {horarioCalculado === null ? (
              <p className="erro" style={{ margin: '0 0 10px' }}>
                No slots left today
              </p>
            ) : (
              <>
                <div className="campo-hora">
                  <select
                    className="campo"
                    value={Math.floor((horaManual ?? horarioCalculado) / 60)}
                    onChange={(e) => {
                      const minuto = (horaManual ?? horarioCalculado) % 60;
                      setHoraManual(Number(e.target.value) * 60 + minuto);
                    }}
                  >
                    {Array.from({ length: 24 }, (_, h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, '0')}
                      </option>
                    ))}
                  </select>
                  <strong>:</strong>
                  <select
                    className="campo"
                    value={(() => {
                      const minuto = (horaManual ?? horarioCalculado) % 60;
                      return minuto % 10 === 0 ? minuto / 10 : Math.round(minuto / 10);
                    })()}
                    onChange={(e) => {
                      const hora = Math.floor((horaManual ?? horarioCalculado) / 60);
                      setHoraManual(hora * 60 + Number(e.target.value) * 10);
                    }}
                  >
                    {Array.from({ length: 6 }, (_, i) => (
                      <option key={i} value={i}>
                        {String(i * 10).padStart(2, '0')}
                      </option>
                    ))}
                  </select>
                  {horaManual !== horarioCalculado && (
                    <button
                      className="botao botao-texto"
                      onClick={() => setHoraManual(horarioCalculado)}
                    >
                      Use suggested time
                    </button>
                  )}
                </div>
              </>
            )}

<label className="rotulo">
              Name
              <input
                className="campo"
                name="candidato_nome"
                {...SEM_AUTOFILL}
                value={nome}
                onChange={(e) => setNome(e.target.value)}
              />
            </label>
            <label className="rotulo">
              Phone number
              <input
                className="campo"
                name="candidato_telefone"
                {...SEM_AUTOFILL}
                value={telefone}
                onChange={(e) => setTelefone(aplicarMascaraTelefone(e.target.value))}
              />
            </label>

            <div className="abas-curriculo">
              <button
                type="button"
                className={modoCurriculo === 'RESUMO' ? 'selecionado' : ''}
                onClick={() => setModoCurriculo('RESUMO')}
              >
                Summary
              </button>
              <button
                type="button"
                className={modoCurriculo === 'ANEXO' ? 'selecionado' : ''}
                onClick={() => setModoCurriculo('ANEXO')}
              >
                Attach
              </button>
            </div>

            <label className="rotulo">
              Category
              <input
                className="campo"
                name="candidato_categoria"
                list="categorias-existentes"
                placeholder="Optional, for example Sales or Internship"
                {...SEM_AUTOFILL}
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
              />
            </label>
            {categorias.length > 0 && (
              <datalist id="categorias-existentes">
                {categorias.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            )}

            {modoCurriculo === 'RESUMO' ? (
              <label className="rotulo">
                Résumé summary
                <textarea
                  className="campo"
                  rows={3}
                  name="candidato_resumo"
                  {...SEM_AUTOFILL}
                  placeholder="Candidate’s education, experience, and goals."
                  value={resumoCurriculo}
                  onChange={(e) => setResumoCurriculo(e.target.value)}
                />
              </label>
            ) : arquivo ? (
              <div className="anexo-escolhido">
                <span className="anexo-nome">{arquivo.name}</span>
                <button
                  type="button"
                  className="botao botao-texto"
                  onClick={() => setArquivo(null)}
                >
                  Replace
                </button>
              </div>
            ) : (
              <>
                <label className="botao botao-secundario" style={{ width: '100%' }}>
                  Choose PDF or image
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => setArquivo(e.target.files?.[0] ?? null)}
                  />
                </label>
                <p className="dica" style={{ margin: '6px 0 0' }}>
                  The file is stored with the candidate’s record.
                </p>
              </>
            )}

            {vagas.length > 0 && (
              <label className="rotulo">
                Job
                <select
                  className="campo"
                  value={vagaId}
                  onChange={(e) => setVagaId(e.target.value)}
                >
                  <option value="">No job selected</option>
                  {vagas.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.titulo}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {erro && <p className="erro">{erro}</p>}

            <div className="acoes">
              <button className="botao" onClick={adicionar} disabled={salvando}>
                {salvando ? "Saving…" : "Add"}
              </button>
              <button
                className="botao botao-secundario"
                onClick={() => setFormAberto(false)}
                disabled={salvando}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmarEncerramento && (
        <div className="fundo-dialogo">
          <div className="dialogo">
            <strong>Close reviewed candidates?</strong>
            <p className="dica">
              {encerraveis === 1
                ? "The candidate leaves the daily list. Their record, answers, and résumé are kept."
                : `The ${encerraveis} reviewed candidates leave the daily list. Their records, answers, and résumés are kept.`}
            </p>
            <div className="acoes">
              <button
                className="botao"
                onClick={() => {
                  setConfirmarEncerramento(false);
                  void encerrarAvaliados(uid, data);
                }}
              >
                Close
              </button>
              <button
                className="botao botao-secundario"
                onClick={() => setConfirmarEncerramento(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmarRemocao && (
        <div className="fundo-dialogo">
          <div className="dialogo">
            <strong>Remove candidate?</strong>
            <p className="dica">
              {confirmarRemocao.nome} will be removed from the schedule, and the remaining slots will adjust.
            </p>
            <div className="acoes">
              <button
                className="botao botao-perigo"
                onClick={() => {
                  removerEntrevista(uid, confirmarRemocao.id);
                  setConfirmarRemocao(null);
                }}
              >
                Remove
              </button>
              <button
                className="botao botao-secundario"
                onClick={() => setConfirmarRemocao(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="documento-print">
        <div className="doc-cabecalho">
          <h1>Interview schedule</h1>
          <p className="doc-linha-info">{paraTituloAgenda(data)}</p>
          <p className="doc-linha-info">
            {entrevistas.length} of {vagas.length} slots used
          </p>
        </div>

        {visiveis.length === 0 ? (
          <p className="doc-par">No interviews on this day.</p>
        ) : (
          <table className="doc-tabela">
            <thead>
              <tr>
                <th>Time</th>
                <th>Candidate</th>
                <th>Category</th>
                <th>Job</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {visiveis.map((e) => (
                <tr key={e.id}>
                  <td>{minutosParaHora(e.inicioMinutos)}</td>
                  <td>
                    {e.nome}
                    {e.telefone ? ` — ${e.telefone}` : ''}
                  </td>
                  <td>{e.categoria || '—'}</td>
                  <td>{tituloDaVaga(e.vagaId)}</td>
                  <td>{ROTULO_STATUS[e.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <p className="doc-rodape">EntrevistaMais — generated on {geradoEm}</p>
      </div>
    </div>
  );
}

function CartaoCandidato({
  entrevista: e,
  aoAbrir,
  aoSubir,
  aoDescer,
  aoRemover,
  aoCancelar,
  aoNaoCompareceu,
  aoReabrir,
  aoAprovar,
  aoReprovar,
  aoEncerrar,
  aoAlterarHorario,
  aoVoltarHorarioPadrao,
}: {
  entrevista: Entrevista;
  aoAbrir: () => void;
  aoSubir: () => void;
  aoDescer: () => void;
  aoRemover: () => void;
  aoCancelar: () => void;
  aoNaoCompareceu: () => void;
  aoReabrir: () => void;
  aoAprovar: () => void;
  aoReprovar: () => void;
  aoEncerrar: () => void;
  aoAlterarHorario: () => void;
  aoVoltarHorarioPadrao: () => void;
}) {
  const [menuAberto, setMenuAberto] = useState(false);
  const emAndamento = e.status === 'EM_ANDAMENTO';
  const concluida = e.status === 'CONCLUIDA';
  const decidida = ehDecidido(e.status);
  const encerrada = e.status === 'ENCERRADA';

  const acaoPrincipal = emAndamento ? (
    <button className="botao" onClick={(ev) => { ev.stopPropagation(); aoAbrir(); }}>
      Open
    </button>
  ) : concluida ? (
    <span className="acoes" style={{ borderTop: 'none', paddingTop: 0 }}>
      <button
        className="icone-botao"
        onClick={(ev) => { ev.stopPropagation(); aoReprovar(); }}
        title="Reject for the next stage"
      >
        ✕
      </button>
      <button
        className="botao"
        onClick={(ev) => { ev.stopPropagation(); aoAprovar(); }}
      >
        Approve
      </button>
    </span>
  ) : decidida ? (
    <span className="acoes" style={{ borderTop: 'none', paddingTop: 0 }}>
      <button
        className="icone-botao"
        onClick={(ev) => { ev.stopPropagation(); aoReabrir(); }}
        title="Return to completed"
      >
        ↺
      </button>
      {e.status === 'APROVADO' ? (
        <button
          className="botao botao-secundario"
          style={{ padding: '6px 14px', fontSize: 13 }}
          onClick={(ev) => { ev.stopPropagation(); aoReprovar(); }}
        >
          Reject
        </button>
      ) : (
        <button
          className="botao"
          style={{ padding: '6px 14px', fontSize: 13 }}
          onClick={(ev) => { ev.stopPropagation(); aoAprovar(); }}
        >
          Approve
        </button>
      )}
    </span>
  ) : encerrada ? (
    <button
      className="icone-botao"
      onClick={(ev) => { ev.stopPropagation(); aoAbrir(); }}
      title="Reopen closed candidate"
    >
      ↺
    </button>
  ) : e.status === 'CANCELADA' || e.status === 'NAO_COMPARECEU' ? (
    <button
      className="botao botao-secundario"
      style={{ padding: '6px 14px', fontSize: 13 }}
      onClick={(ev) => { ev.stopPropagation(); aoReabrir(); }}
    >
      Reopen
    </button>
  ) : (
    <button
      className="botao"
      onClick={(ev) => { ev.stopPropagation(); aoAbrir(); }}
    >
      Start
    </button>
  );

  const itens: { texto: string; ativo: boolean; acao: () => void }[] = [
    { texto: "Move up", ativo: !emAndamento, acao: aoSubir },
    { texto: "Move down", ativo: !emAndamento, acao: aoDescer },
    {
      texto: "Approve for the next stage",
      ativo: (concluida || decidida) && e.status !== 'APROVADO',
      acao: aoAprovar,
    },
    {
      texto: "Reject",
      ativo: (concluida || decidida) && e.status !== 'REPROVADO',
      acao: aoReprovar,
    },
    {
      texto: e.inicioManual ? "Edit adjusted time" : "Change time",
      ativo: !emAndamento,
      acao: aoAlterarHorario,
    },
    {
      texto: "Restore the suggested time",
      ativo: !emAndamento && e.inicioManual,
      acao: aoVoltarHorarioPadrao,
    },
    {
      texto: "Close candidate",
      ativo: !emAndamento && ehEncerravel(e.status),
      acao: aoEncerrar,
    },
    {
      texto: "No-show",
      ativo: !emAndamento && !ehEncerravel(e.status),
      acao: aoNaoCompareceu,
    },
    {
      texto: "Cancel interview",
      ativo: !emAndamento && !ehEncerravel(e.status),
      acao: aoCancelar,
    },
    {
      texto: "Reopen",
      ativo: !emAndamento && (concluida || decidida || encerrada || e.status !== 'AGENDADA'),
      acao: aoReabrir,
    },
    { texto: "Remove candidate", ativo: !emAndamento, acao: aoRemover },
  ];

  return (
    <div className="cartao candidato">
      <div className="hora">{minutosParaHora(e.inicioMinutos)}</div>
      <div className="candidato-nome" onClick={aoAbrir} style={{ cursor: 'pointer' }}>
        {e.nome}
        {e.inicioManual && <div className="dica hora-alterada">Adjusted time</div>}
        {e.categoria && <span className="tag-categoria">{e.categoria}</span>}
        <span className={`status ${e.status.toLowerCase()}`}>
          {ROTULO_STATUS[e.status]}
        </span>
      </div>
      <span onClick={(ev) => ev.stopPropagation()}>{acaoPrincipal}</span>
      <span className="menu-acoes">
        <button
          className="icone-botao"
          onClick={() => setMenuAberto((v) => !v)}
          title="More actions"
        >
          ⋮
        </button>
        {menuAberto && (
          <div className="menu-lista">
            {itens.map((item) => (
              <button
                key={item.texto}
                className="menu-item"
                disabled={!item.ativo}
                onClick={() => {
                  setMenuAberto(false);
                  item.acao();
                }}
              >
                {item.texto}
              </button>
            ))}
          </div>
        )}
      </span>
    </div>
  );
}
