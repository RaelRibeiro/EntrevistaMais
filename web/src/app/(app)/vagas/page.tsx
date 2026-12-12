'use client';

import { displayRecruitingValue } from '@/lib/display-text';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import {
  observarVagas,
  criarVaga,
  atualizarVaga,
  removerVaga,
  contarCandidatos,
} from '@/lib/firestore';
import type { Vaga } from '@/lib/tipos';
import { horarioDaVaga } from '@/lib/tipos';
import { minutosParaHora, horaParaMinutos } from '@/lib/horario';

const VAZIA: Omit<Vaga, 'id' | 'criadoEm'> = {
  titulo: '',
  empresa: '',
  tipoContrato: '',
  horarioTrabalho: '',
  entradaMinutos: -1,
  saidaMinutos: -1,
  salarioBeneficios: '',
  tempoExperiencia: '',
  escolaridade: '',
  exigeHabilitacao: '',
  resumoAtividades: '',
  limiteCandidatos: 0,
};

const OPCOES_CONTRATO = [
  'CLT',
  'PJ',
  'Prestação de serviço',
  'Estágio',
  'Temporário',
  'Autônomo',
];

const OPCOES_ESCOLARIDADE = [
  'Ensino fundamental completo',
  'Ensino fundamental incompleto',
  'Ensino médio completo',
  'Ensino médio incompleto',
  'Ensino superior completo',
  'Ensino superior incompleto',
  'Pós-graduação',
  'Não exige escolaridade',
];

const OPCOES_SIM_NAO = ['Sim', 'Não'];

export default function PaginaVagas() {
  const { usuario } = useAuth();
  const uid = usuario?.uid ?? '';
  const [vagas, setVagas] = useState<Vaga[]>([]);
  const [contagem, setContagem] = useState<Record<string, number>>({});
  const [formulario, setFormulario] = useState<Vaga | null>(null);
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    if (!uid) return;
    return observarVagas(uid, setVagas);
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    let ativo = true;
    void contarCandidatos(uid).then((c) => {
      if (ativo) setContagem(c);
    });
    return () => {
      ativo = false;
    };
  }, [uid, vagas.length, formulario]);

  const salvar = async () => {
    if (!formulario || !uid) return;
    if (!formulario.titulo.trim()) {
      setAviso("Enter the job title.");
      return;
    }
    const normalizaHora = (m: number) => (Number.isFinite(m) && m >= 0 ? m : -1);
    const final = {
      titulo: formulario.titulo.trim(),
      empresa: formulario.empresa.trim(),
      tipoContrato: formulario.tipoContrato,
      horarioTrabalho: formulario.horarioTrabalho.trim(),
      entradaMinutos: normalizaHora(formulario.entradaMinutos),
      saidaMinutos: normalizaHora(formulario.saidaMinutos),
      salarioBeneficios: formulario.salarioBeneficios.trim(),
      tempoExperiencia: formulario.tempoExperiencia.trim(),
      escolaridade: formulario.escolaridade,
      exigeHabilitacao: formulario.exigeHabilitacao,
      resumoAtividades: formulario.resumoAtividades.trim(),
      limiteCandidatos: formulario.limiteCandidatos || 0,
    } as Omit<Vaga, 'id' | 'criadoEm'>;
    if (formulario.id) {
      await atualizarVaga(uid, formulario.id, final);
    } else {
      await criarVaga(uid, final);
    }
    setFormulario(null);
    setAviso('');
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <h1 className="titulo" style={{ flex: 1, marginBottom: 0 }}>
          Jobs
        </h1>
        <button className="botao" onClick={() => setFormulario({ ...VAZIA, id: '' } as Vaga)}>
          New job
        </button>
      </div>

      {vagas.length === 0 && (
        <p className="dica" style={{ marginTop: 18 }}>
          Save job details once to show them at the beginning of every linked interview.
        </p>
      )}

      {vagas.map((vaga) => (
        <div
          className="cartao"
          key={vaga.id}
          style={{ cursor: 'pointer' }}
          onClick={() => setFormulario(vaga)}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ flex: 1 }}>
              <strong>{vaga.titulo}</strong>
              <div className="dica" style={{ margin: 0 }}>
                {[vaga.empresa, horarioDaVaga(vaga), displayRecruitingValue(vaga.tipoContrato)]
                  .filter(Boolean)
                  .join(' · ')}
                {vaga.limiteCandidatos > 0 &&
                  ` · ${contagem[vaga.id] ?? 0} of ${vaga.limiteCandidatos} candidates`}
              </div>
            </div>
            <button
              className="icone-botao"
              title="Delete job"
              onClick={(ev) => {
                ev.stopPropagation();
                if (confirm(`Delete the job "${vaga.titulo}"?`)) removerVaga(uid, vaga.id);
              }}
            >
              🗑
            </button>
          </div>
        </div>
      ))}

      {formulario && (
        <FormularioVaga
          vaga={formulario}
          aoAlterar={setFormulario}
          aoSalvar={salvar}
          aoFechar={() => setFormulario(null)}
          aviso={aviso}
        />
      )}
    </div>
  );
}

function Seletor({
  rotulo,
  opcoes,
  valor,
  aoEscolher,
}: {
  rotulo: string;
  opcoes: string[];
  valor: string;
  aoEscolher: (v: string) => void;
}) {
  return (
    <label>
      <span className="dica" style={{ display: 'block', marginBottom: 2 }}>
        {rotulo}
      </span>
      <select
        className="campo"
        value={valor}
        onChange={(e) => aoEscolher(e.target.value)}
      >
        <option value="" disabled>
          Select an option
        </option>
        {opcoes.map((opcao) => (
          <option key={opcao} value={opcao}>
            {displayRecruitingValue(opcao)}
          </option>
        ))}
      </select>
    </label>
  );
}

function FormularioVaga({
  vaga,
  aoAlterar,
  aoSalvar,
  aoFechar,
  aviso,
}: {
  vaga: Vaga;
  aoAlterar: (vaga: Vaga) => void;
  aoSalvar: () => void;
  aoFechar: () => void;
  aviso: string;
}) {
  const campo = (chave: keyof Vaga) => ({
    value: String(vaga[chave] ?? ''),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      aoAlterar({
        ...vaga,
        [chave]: chave === 'limiteCandidatos'
          ? Number.parseInt(e.target.value, 10) || 0
          : e.target.value,
      }),
  });

  const horaDe = (minutos: number) =>
    Number.isFinite(minutos) && minutos >= 0 ? minutosParaHora(minutos) : '';

  const definirHora = (chave: 'entradaMinutos' | 'saidaMinutos', valor: string) =>
    aoAlterar({
      ...vaga,
      [chave]: valor ? horaParaMinutos(valor) : NaN,
    });

  return (
    <div className="cartao" style={{ marginTop: 18 }}>
      <strong>{vaga.id ? "Edit job" : "New job"}</strong>
      <input className="campo" placeholder="Job title" {...campo('titulo')} />
      <input className="campo" placeholder="Company name" {...campo('empresa')} />
      <Seletor
        rotulo="Contract type"
        opcoes={OPCOES_CONTRATO}
        valor={vaga.tipoContrato}
        aoEscolher={(tipoContrato) => aoAlterar({ ...vaga, tipoContrato })}
      />
      <div>
        <span className="dica" style={{ display: 'block', marginBottom: 2 }}>
          Work hours
        </span>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            className="campo"
            type="time"
            style={{ margin: 0 }}
            value={horaDe(vaga.entradaMinutos)}
            onChange={(e) => definirHora('entradaMinutos', e.target.value)}
            title="Start"
          />
          <span>to</span>
          <input
            className="campo"
            type="time"
            style={{ margin: 0 }}
            value={horaDe(vaga.saidaMinutos)}
            onChange={(e) => definirHora('saidaMinutos', e.target.value)}
            title="End"
          />
        </div>
      </div>
      <textarea
        className="campo"
        rows={3}
        placeholder="Pay and benefits"
        {...campo('salarioBeneficios')}
      />
      <input
        className="campo"
        placeholder="Experience required"
        {...campo('tempoExperiencia')}
      />
      <Seletor
        rotulo="Education"
        opcoes={OPCOES_ESCOLARIDADE}
        valor={vaga.escolaridade}
        aoEscolher={(escolaridade) => aoAlterar({ ...vaga, escolaridade })}
      />
      <Seletor
        rotulo="Is a driver’s license required?"
        opcoes={OPCOES_SIM_NAO}
        valor={vaga.exigeHabilitacao}
        aoEscolher={(exigeHabilitacao) => aoAlterar({ ...vaga, exigeHabilitacao })}
      />
      <textarea
        className="campo"
        rows={4}
        placeholder="Key responsibilities"
        {...campo('resumoAtividades')}
      />
      <input
        className="campo"
        type="number"
        min={0}
        placeholder="Candidate limit (0 means unlimited)"
        {...campo('limiteCandidatos')}
      />
      {aviso && (
        <p className="dica" style={{ color: 'var(--erro, #c0392b)' }}>
          {aviso}
        </p>
      )}
      <div className="acoes">
        <button className="botao" onClick={aoSalvar}>Save</button>
        <button className="botao botao-secundario" onClick={aoFechar}>Cancel</button>
      </div>
    </div>
  );
}
