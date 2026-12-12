import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  orderBy,
  where,
  runTransaction,
  writeBatch,
  Timestamp,
  deleteField,
  type DocumentSnapshot,
} from 'firebase/firestore';
import { obterDb } from './firebase';
import type {
  Entrevista,
  Vaga,
  Roteiro,
  Pergunta,
  Definicoes,
  LinhaExperiencia,
  TipoCurriculo,
} from './tipos';
import { TipoCurriculo as TipoCurriculoEnum, ehEncerravel } from './tipos';
import { numero } from './horario';
import { calcularHorarios, paraAgenda, MINUTOS_NO_DIA } from './agenda';

const LONGO_EPOCA = 1704067200000;

function novoId(): number {
  return ((Date.now() - LONGO_EPOCA) * 4096 + Math.floor(Math.random() * 4096)) %
    Number.MAX_SAFE_INTEGER;
}

const colecoes = (uid: string) => ({
  vagas: collection(obterDb(), 'usuarios', uid, 'vagas'),
  entrevistas: collection(obterDb(), 'usuarios', uid, 'entrevistas'),
  roteiros: collection(obterDb(), 'usuarios', uid, 'roteiros'),
  perguntas: collection(obterDb(), 'usuarios', uid, 'perguntas'),
  respostas: collection(obterDb(), 'usuarios', uid, 'respostas'),
  experiencias: collection(obterDb(), 'usuarios', uid, 'experiencias'),
});

const documentos = (uid: string) => ({
  definicoes: doc(obterDb(), 'usuarios', uid, 'definicoes', 'padrao'),
  vaga: (id: string) => doc(obterDb(), 'usuarios', uid, 'vagas', id),
  entrevista: (id: string) => doc(obterDb(), 'usuarios', uid, 'entrevistas', id),
  roteiro: (id: string) => doc(obterDb(), 'usuarios', uid, 'roteiros', id),
});

const idDeResposta = (entrevistaId: number, perguntaId: number): string =>
  `${entrevistaId}-${perguntaId}`;

const lerDocumento = <T>(snap: DocumentSnapshot, padrao: Partial<T>): T => {
  const dados = snap.data();
  return { ...padrao, ...dados, id: snap.id } as T;
};

export const DEFINICOES_PADRAO: Definicoes = {
  horarioInicioMinutos: 9 * 60,
  almocoInicioMinutos: 12 * 60,
  almocoFimMinutos: 13 * 60,
  quantidadePorDia: 6,
  duracaoMinutos: 45,
  intervaloMinutos: 0,
};

export const ROTEIRO_PADRAO_INICIAL = [
  { titulo: "Identification", tipo: 'SECAO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "Date and time", tipo: 'TEXTO', dica: '', respostaAutomatica: 'DIA_E_HORA' },
  { titulo: "Name", tipo: 'TEXTO', dica: '', respostaAutomatica: 'NOME_CANDIDATO' },
  { titulo: "How did you find this job?", tipo: 'TEXTO', dica: "Referral, job board, or other source", respostaAutomatica: 'NENHUMA' },
  { titulo: "Personal information", tipo: 'SECAO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "Age", tipo: 'NUMERO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "Education", tipo: 'TEXTO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "Do you have a driver’s license?", tipo: 'SIM_NAO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "Are you married?", tipo: 'SIM_NAO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "What does your spouse do for work?", tipo: 'TEXTO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "Do you have children?", tipo: 'SIM_NAO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "How many children do you have?", tipo: 'NUMERO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "Housing and family", tipo: 'SECAO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "Are you from Barbacena?", tipo: 'SIM_NAO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "Which neighborhood do you live in?", tipo: 'TEXTO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "Who do you currently live with?", tipo: 'TEXTO_LONGO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "How would you describe your relationship with your family?", tipo: 'SIM_NAO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "Health", tipo: 'SECAO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "Do you take any medication, drink alcohol, or smoke?", tipo: 'TEXTO_LONGO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "Have you been hospitalized in the past few years?", tipo: 'SIM_NAO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "Are you currently working?", tipo: 'SIM_NAO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "Interpersonal skills", tipo: 'SECAO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "How do you work with a team?", tipo: 'TEXTO_LONGO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "Compensation", tipo: 'SECAO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "What was your last salary and what compensation are you looking for?", tipo: 'TEXTO_LONGO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "Work experience", tipo: 'SECAO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "Describe where you worked, how long you stayed, and why you left.", tipo: 'TABELA_EXPERIENCIAS', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "Job details", tipo: 'SECAO', dica: '', respostaAutomatica: 'NENHUMA' },
  { titulo: "Work hours, pay and benefits, required experience, education, driver’s license, and key responsibilities", tipo: 'TEXTO_LONGO', dica: '', respostaAutomatica: 'DADOS_DA_VAGA' },
] as const;

export async function garantirRoteiroPadrao(uid: string): Promise<void> {
  const docs = await getDocs(query(colecoes(uid).roteiros, where('padrao', '==', true)));
  const confiavel = docs.docs.find((d) => typeof d.data().id === 'number');
  if (confiavel) return;

  let roteiroId: number;
  const antigo = docs.docs[0];
  if (antigo) {
    roteiroId = novoId();
    await setDoc(documentos(uid).roteiro(String(roteiroId)), {
      ...antigo.data(),
      id: roteiroId,
      vagaId: null,
    });
    await deleteDoc(antigo.ref);
  } else {
    roteiroId = novoId();
    await setDoc(documentos(uid).roteiro(String(roteiroId)), {
      titulo: "Interview guide",
      conteudo: "Default interview guide",
      ordem: 0,
      padrao: true,
      vagaId: null,
      id: roteiroId,
    });
  }

  const existentes = await getDocs(
    query(colecoes(uid).perguntas, where('roteiroId', '==', roteiroId)),
  );
  for (const antiga of existentes.docs) await deleteDoc(antiga.ref);

  for (const [indice, pergunta] of ROTEIRO_PADRAO_INICIAL.entries()) {
    const id = novoId();
    await setDoc(doc(colecoes(uid).perguntas, String(id)), {
      id,
      roteiroId,
      titulo: pergunta.titulo,
      tipo: pergunta.tipo,
      ordem: indice,
      dica: pergunta.dica,
      respostaAutomatica: pergunta.respostaAutomatica,
      obrigatoria: false,
    });
  }
}

const TAMANHO_MAXIMO = 5 * 1024 * 1024;

const TAMANHO_PARTE = 500_000;

const nomeDaParte = (indice: number): string => String(indice).padStart(6, '0');

const caminhoCurriculoDe = (uid: string, arquivo: File): string => {
  const limpo = arquivo.name.replace(/[^\p{L}\p{N}._-]/gu, '_');
  const base = limpo.replace(/\.[^.]+$/, '');
  const ext = arquivo.name.match(/\.[^.]+$/)?.[0]?.toLowerCase() ?? '';
  return `usuarios/${uid}/curriculos/${Date.now()}_${base}${ext}`;
};

const tipoCurriculoDe = (arquivo: File): TipoCurriculo => {
  const nome = arquivo.name.toLowerCase();
  return nome.endsWith('.pdf') ? 'PDF' : 'IMAGEM';
};

function paraBase64(bytes: Uint8Array): string {
  const pedacos = 0x8000;
  let binario = '';
  for (let i = 0; i < bytes.length; i += pedacos) {
    binario += String.fromCharCode(
      ...Array.from(bytes.subarray(i, i + pedacos)),
    );
  }
  return btoa(binario);
}

function deBase64(texto: string): Uint8Array<ArrayBuffer> {
  const binario = atob(texto);
  const bytes = new Uint8Array(new ArrayBuffer(binario.length));
  for (let i = 0; i < binario.length; i += 1) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

const colecaoDeCurriculos = (uid: string, docId: string) =>
  doc(obterDb(), 'usuarios', uid, 'curriculos', docId);

function partesDoCaminho(caminho: string): { uid: string; docId: string } | null {
  const pedacos = caminho.split('/');
  if (pedacos.length < 4 || pedacos[0] !== 'usuarios') return null;
  return { uid: pedacos[1], docId: pedacos[3].replace(/\.[^.]+$/, '') };
}

export async function anexarCurriculo(
  uid: string,
  arquivo: File,
): Promise<{ caminhoCurriculo: string; tipoCurriculo: TipoCurriculo }> {
  const caminho = caminhoCurriculoDe(uid, arquivo);
  const { docId } = partesDoCaminho(caminho)!;
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  if (bytes.length > TAMANHO_MAXIMO) {
    throw new Error(
      `Résumé exceeds ${TAMANHO_MAXIMO / (1024 * 1024)} MB.`,
    );
  }

  const texto = paraBase64(bytes);
  const total = texto.length;
  const quantidade = total === 0 ? 1 : Math.ceil(total / TAMANHO_PARTE);

  const documento = colecaoDeCurriculos(uid, docId);
  const lote = writeBatch(obterDb());
  lote.set(documento, {
    id: Date.now(),
    nome: arquivo.name,
    ext: arquivo.name.match(/\.[^.]+$/)?.[0]?.toLowerCase() ?? '',
    partes: quantidade,
    bytes: bytes.length,
  });
  for (let indice = 0; indice < quantidade; indice += 1) {
    lote.set(doc(documento, 'partes', nomeDaParte(indice)), {
      dados: texto.slice(indice * TAMANHO_PARTE, (indice + 1) * TAMANHO_PARTE),
    });
  }
  await lote.commit();

  return { caminhoCurriculo: caminho, tipoCurriculo: tipoCurriculoDe(arquivo) };
}

export async function urlDoCurriculo(caminho: string): Promise<string> {
  const partes = partesDoCaminho(caminho);
  if (!partes) throw new Error("Invalid résumé address.");

  const referencia = colecaoDeCurriculos(partes.uid, partes.docId);
  const documento = await getDoc(referencia);
  if (!documento.exists()) throw new Error("Résumé not found.");

  const peca = await getDocs(query(collection(referencia, 'partes')));
  const texto = peca.docs.map((item) => String(item.data().dados ?? '')).join('');

  const dados = documento.data();
  const nome = String(dados?.nome ?? partes.docId);
  const ext = String(dados?.ext ?? '').replace(/^\./, '');
  const tipo = ext === 'pdf' ? 'application/pdf' : `image/${ext || 'jpeg'}`;
  return URL.createObjectURL(new Blob([deBase64(texto)], { type: tipo }));
}

export async function apagarCurriculoArquivo(caminho: string): Promise<void> {
  try {
    const partes = partesDoCaminho(caminho);
    if (!partes) return;
    const referencia = colecaoDeCurriculos(partes.uid, partes.docId);

    const peca = await getDocs(query(collection(referencia, 'partes')));
    const lote = writeBatch(obterDb());
    for (const item of peca.docs) lote.delete(item.ref);
    lote.delete(referencia);
    await lote.commit();
  } catch {

  }
}

function lerDefinicoesLidas(dados: Record<string, unknown>): Definicoes {
  return {
    horarioInicioMinutos: numero(dados.horarioInicioMinutos),
    almocoInicioMinutos: numero(dados.almocoInicioMinutos),
    almocoFimMinutos: numero(dados.almocoFimMinutos),
    quantidadePorDia: numero(dados.quantidadePorDia),
    duracaoMinutos: numero(dados.duracaoMinutos),
    intervaloMinutos: numero(dados.intervaloMinutos),
  };
}

export function observarDefinicoes(
  uid: string,
  aoAtualizar: (definicoes: Definicoes) => void,
): () => void {
  return onSnapshot(documentos(uid).definicoes, (snap) => {
    const dados = snap.data();
    if (!dados) {
      aoAtualizar(DEFINICOES_PADRAO);
      return;
    }
    aoAtualizar(lerDefinicoesLidas(dados));
  });
}

export async function salvarDefinicoes(uid: string, valores: Definicoes): Promise<void> {
  await setDoc(documentos(uid).definicoes, {
    ...valores,
    atualizadoEm: Timestamp.now(),
  });
}

async function lerDefinicoes(uid: string): Promise<Definicoes> {
  const snap = await getDoc(documentos(uid).definicoes);
  const dados = snap.data();
  if (!dados) return DEFINICOES_PADRAO;
  return lerDefinicoesLidas(dados);
}

function vagaDoDocumento(snap: DocumentSnapshot): Vaga {
  return lerDocumento<Vaga>(snap, {
    id: '',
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
    criadoEm: 0,
  });
}

export function observarVagas(uid: string, aoAtualizar: (vagas: Vaga[]) => void): () => void {

  return onSnapshot(
    query(colecoes(uid).vagas, orderBy('titulo', 'asc')),
    (snap) => aoAtualizar(snap.docs.map(vagaDoDocumento)),
  );
}

export async function criarVaga(uid: string, vaga: Omit<Vaga, 'id' | 'criadoEm'>): Promise<string> {
  const id = novoId();
  await setDoc(documentos(uid).vaga(String(id)), {
    ...vaga,
    id,
    ativa: true,
    criadoEm: Timestamp.now(),
  });
  return String(id);
}

export async function atualizarVaga(uid: string, id: string, vaga: Omit<Vaga, 'id' | 'criadoEm'>): Promise<void> {
  await setDoc(documentos(uid).vaga(id), { ...vaga, id: Number(id) }, { merge: true });
}

export async function removerVaga(uid: string, id: string): Promise<void> {
  await deleteDoc(documentos(uid).vaga(id));
}

export async function contarCandidatos(uid: string): Promise<Record<string, number>> {
  const consulta = await getDocs(colecoes(uid).entrevistas);
  const mapa: Record<string, number> = {};
  consulta.docs.forEach((snap) => {
    const vagaId = snap.data().vagaId;
    if (typeof vagaId === 'number') {
      const chave = String(vagaId);
      mapa[chave] = (mapa[chave] ?? 0) + 1;
    }
  });
  return mapa;
}

function entrevistaDoDocumento(snap: DocumentSnapshot): Entrevista {
  return lerDocumento<Entrevista>(snap, {
    id: '',
    nome: '',
    telefone: '',
    categoria: '',
    data: '',
    inicioMinutos: 0,
    duracaoMinutos: 45,
    status: 'AGENDADA',
    ordem: 0,
    vagaId: null,
    inicioManual: false,
    curriculo: '',
    tipoCurriculo: 'RESUMO',
    caminhoCurriculo: '',
    nomeArquivoCurriculo: '',
    inicioReal: null,
    fimReal: null,
    criadoEm: 0,
  });
}

export function observarEntrevistas(
  uid: string,
  data: string,
  aoAtualizar: (entrevistas: Entrevista[]) => void,
): () => void {
  return onSnapshot(colecoes(uid).entrevistas, (snap) => {
    const todas = snap.docs.map(entrevistaDoDocumento);
    aoAtualizar(todas.filter((e) => e.data === data).sort((a, b) => a.ordem - b.ordem));
  });
}

export async function adicionarEntrevista(
  uid: string,
  dados: Pick<Entrevista, 'nome' | 'telefone' | 'data' | 'vagaId'> & {
    categoria?: string;
    curriculo?: string;
    tipoCurriculo?: TipoCurriculo;
    caminhoCurriculo?: string;
    nomeArquivoCurriculo?: string;

    inicioMinutos?: number | null;
  },
): Promise<string> {
  const nome = dados.nome.trim();
  const telefone = dados.telefone.trim();
  const resumo = dados.curriculo?.trim() ?? '';
  const tipoCurriculo = dados.tipoCurriculo ?? TipoCurriculoEnum.RESUMO;

  if (!nome) throw new Error("Enter the candidate’s name.");
  if (telefone && telefone.replace(/\D/g, '').length < 10) {
    throw new Error("Enter the complete phone number, including the area code.");
  }
  if (tipoCurriculo === TipoCurriculoEnum.RESUMO && !resumo) {
    throw new Error("Write a résumé summary or attach a PDF or image.");
  }
  if (tipoCurriculo !== TipoCurriculoEnum.RESUMO && !dados.caminhoCurriculo) {
    throw new Error("Attach the résumé file.");
  }

  const definicoes = await lerDefinicoes(uid);
  const consulta = await getDocs(colecoes(uid).entrevistas);

  const lista = consulta.docs
    .map(entrevistaDoDocumento)
    .filter((e) => e.data === dados.data)
    .sort((a, b) => a.ordem - b.ordem);

  if (lista.length >= definicoes.quantidadePorDia) {
    throw new Error(`The day already has ${definicoes.quantidadePorDia} interviews, which is the daily limit.`);
  }

  if (dados.inicioMinutos !== undefined && dados.inicioMinutos !== null) {
    if (dados.inicioMinutos < 0 || dados.inicioMinutos >= MINUTOS_NO_DIA) {
      throw new Error("Invalid time.");
    }
    if (dados.inicioMinutos + definicoes.duracaoMinutos >= MINUTOS_NO_DIA) {
      throw new Error("An interview starting at this time cannot finish before midnight.");
    }
  }

  const calculado = calcularHorarios(
    {
      inicioMinutos: definicoes.horarioInicioMinutos,
      almocoInicioMinutos: definicoes.almocoInicioMinutos,
      almocoFimMinutos: definicoes.almocoFimMinutos,
      intervaloMinutos: definicoes.intervaloMinutos,
      duracaoMinutos: definicoes.duracaoMinutos,
      quantidadePorDia: definicoes.quantidadePorDia,
    },
    [...lista, { id: 'novo', nome }],
  );

  const inicio = calculado.find((c) => c.candidato.id === 'novo');
  const id = novoId();
  await setDoc(documentos(uid).entrevista(String(id)), {
    id,
    nome,
    telefone,
    categoria: dados.categoria?.trim() ?? '',
    data: dados.data,
    vagaId: dados.vagaId ?? null,
    duracaoMinutos: definicoes.duracaoMinutos,
    inicioMinutos: dados.inicioMinutos ?? inicio?.inicioMinutos ?? 0,
    ordem: lista.length,
    status: 'AGENDADA',
    inicioManual: dados.inicioMinutos !== undefined && dados.inicioMinutos !== null,
    curriculo: resumo,
    tipoCurriculo,
    caminhoCurriculo: dados.caminhoCurriculo ?? '',
    nomeArquivoCurriculo: dados.nomeArquivoCurriculo ?? '',
    criadoEm: Timestamp.now(),
  });
  return String(id);
}

export async function proximoHorarioMinutos(
  uid: string,
  data: string,
): Promise<number | null> {
  const definicoes = await lerDefinicoes(uid);
  const consulta = await getDocs(colecoes(uid).entrevistas);
  const existentes = consulta.docs
    .map(entrevistaDoDocumento)
    .filter((e) => e.data === data)
    .sort((a, b) => a.ordem - b.ordem);

  const calculados = calcularHorarios(
    paraAgenda(definicoes),
    [...existentes.map((e) => ({ id: e.id, nome: e.nome })), { id: 'novo', nome: '' }],
  );
  return calculados.find((c) => c.candidato.id === 'novo')?.inicioMinutos ?? null;
}

export async function encerrarAvaliados(uid: string, data: string): Promise<number> {
  const consulta = await getDocs(colecoes(uid).entrevistas);
  const candidatos = consulta.docs
    .map(entrevistaDoDocumento)
    .filter((e) => e.data === data && ehEncerravel(e.status));
  if (candidatos.length === 0) return 0;
  await Promise.all(
    candidatos.map((e) =>
      updateDoc(documentos(uid).entrevista(e.id), { status: 'ENCERRADA' }),
    ),
  );
  return candidatos.length;
}

export async function voltarHorarioPadrao(uid: string, id: string): Promise<void> {
  await updateDoc(documentos(uid).entrevista(id), { inicioManual: false });
  await recalcularHorariosDoDia(uid, (await getDoc(documentos(uid).entrevista(id))).data()?.data as string);
}

export async function atualizarEntrevista(
  uid: string,
  id: string,
  campos: Partial<
    Pick<
      Entrevista,
      | 'status'
      | 'inicioReal'
      | 'fimReal'
      | 'curriculo'
      | 'tipoCurriculo'
      | 'caminhoCurriculo'
      | 'nomeArquivoCurriculo'
      | 'inicioManual'
      | 'inicioMinutos'
    >
  >,
): Promise<void> {
  await updateDoc(documentos(uid).entrevista(id), campos);
}

export async function reabrirEntrevista(uid: string, id: string): Promise<void> {
  await updateDoc(documentos(uid).entrevista(id), {
    status: 'AGENDADA',
    inicioReal: deleteField(),
    fimReal: deleteField(),
  });
}

export async function salvarResumoCurriculo(
  uid: string,
  id: string,
  curriculo: string,
): Promise<void> {
  await atualizarEntrevista(uid, id, { curriculo, tipoCurriculo: 'RESUMO' });
}

export async function recalcularHorariosDoDia(uid: string, data: string): Promise<void> {
  const definicoes = await lerDefinicoes(uid);
  const consulta = await getDocs(colecoes(uid).entrevistas);

  const pendentes = consulta.docs
    .map(entrevistaDoDocumento)
    .filter((e) => e.data === data && e.status !== 'ENCERRADA')
    .sort((a, b) => a.ordem - b.ordem);

  let cursor = definicoes.horarioInicioMinutos;
  const promessas: Promise<void>[] = [];
  for (const e of pendentes) {
    if (e.inicioManual || e.status === 'EM_ANDAMENTO') {
      cursor = e.inicioMinutos + e.duracaoMinutos + definicoes.intervaloMinutos;
      continue;
    }
    if (cursor < definicoes.almocoInicioMinutos && e.inicioMinutos >= definicoes.almocoInicioMinutos) {
      cursor = definicoes.almocoFimMinutos;
    }
    const duracao = e.duracaoMinutos || definicoes.duracaoMinutos;
    promessas.push(
      updateDoc(documentos(uid).entrevista(e.id), {
        inicioMinutos: cursor,
        duracaoMinutos: duracao,
      }),
    );
    cursor += duracao + definicoes.intervaloMinutos;
  }
  await Promise.all(promessas);
}

export function observarEntrevista(
  uid: string,
  id: string,
  aoAtualizar: (entrevista: Entrevista | null) => void,
): () => void {
  return onSnapshot(documentos(uid).entrevista(id), (snap) => {
    aoAtualizar(snap.exists() ? entrevistaDoDocumento(snap) : null);
  });
}

export async function atualizarStatus(
  uid: string,
  id: string,
  status: Entrevista['status'],
): Promise<void> {
  await updateDoc(documentos(uid).entrevista(id), { status });
}

export async function moverEntrevista(uid: string, id: string, direcao: -1 | 1): Promise<void> {
  runTransaction(obterDb(), async (transacao) => {
    const consulta = await getDocs(query(colecoes(uid).entrevistas, orderBy('ordem', 'asc')));
    const todas = consulta.docs.map(entrevistaDoDocumento);
    const indice = todas.findIndex((e) => e.id === id);
    if (indice < 0) return;

    const alvo = todas[indice + direcao];
    if (!alvo) return;

    transacao.update(documentos(uid).entrevista(id), { ordem: alvo.ordem });
    transacao.update(documentos(uid).entrevista(alvo.id), { ordem: todas[indice].ordem });
  });
}

export async function removerEntrevista(uid: string, id: string): Promise<void> {
  const snap = await getDoc(documentos(uid).entrevista(id));
  const dados = snap.data();
  const caminho = dados?.caminhoCurriculo as string | undefined;
  if (caminho) void apagarCurriculoArquivo(caminho);

  const entrevistaId = Number(id);
  const respostas = await getDocs(
    query(colecoes(uid).respostas, where('entrevistaId', '==', entrevistaId)),
  );
  for (const resposta of respostas.docs) await deleteDoc(resposta.ref);

  const experiencias = await getDocs(
    query(colecoes(uid).experiencias, where('entrevistaId', '==', entrevistaId)),
  );
  for (const linha of experiencias.docs) await deleteDoc(linha.ref);

  await deleteDoc(documentos(uid).entrevista(id));
}

export async function alterarHorario(
  uid: string,
  id: string,
  inicioMinutos: number,
): Promise<string | null> {
  const snapEntrevista = await getDoc(documentos(uid).entrevista(id));
  const entrevista = snapEntrevista.data();
  if (!entrevista) return "Interview not found.";

  const consulta = await getDocs(colecoes(uid).entrevistas);
  const mesmaData = consulta.docs
    .map(entrevistaDoDocumento)
    .filter((e) => e.data === entrevista.data && e.id !== id);
  const duracao = numero(entrevista.duracaoMinutos) || 45;

  const choca = mesmaData.find(
    (outra) =>
      inicioMinutos < outra.inicioMinutos + outra.duracaoMinutos &&
      outra.inicioMinutos < inicioMinutos + duracao,
  );

  await updateDoc(documentos(uid).entrevista(id), {
    inicioMinutos,
    inicioManual: true,
  });

  return choca ? `Time updated, but it overlaps with ${choca.nome}.` : null;
}

export async function voltarAoHorarioCalculado(uid: string, id: string): Promise<void> {
  await updateDoc(documentos(uid).entrevista(id), { inicioManual: false });
}

export function observarRoteiros(uid: string, aoAtualizar: (roteiros: Roteiro[]) => void): () => void {
  return onSnapshot(
    query(colecoes(uid).roteiros, orderBy('ordem', 'asc')),
    (snap) => aoAtualizar(snap.docs.map((doc) => lerDocumento<Roteiro>(doc, {
      id: '', titulo: '', conteudo: '', ordem: 0, padrao: true, vagaId: null,
    }))),
  );
}

export function observarPerguntas(
  uid: string,
  roteiroId: string,
  aoAtualizar: (perguntas: Pergunta[]) => void,
): () => void {
  return onSnapshot(
    query(colecoes(uid).perguntas, where('roteiroId', '==', Number(roteiroId))),
    (snap) => aoAtualizar(snap.docs.map((doc) => lerDocumento<Pergunta>(doc, {
      id: '', roteiroId: Number(roteiroId), titulo: '', tipo: 'TEXTO', ordem: 0, dica: '', respostaAutomatica: 'NENHUMA',
    })).sort((a, b) => a.ordem - b.ordem)),
  );
}

export async function salvarRoteiro(
  uid: string,
  roteiro: Omit<Roteiro, 'id'>,
  perguntas: Omit<Pergunta, 'id' | 'roteiroId' | 'ordem'>[],
  id?: string,
): Promise<string> {
  const roteiroId = id ? Number(id) : novoId();
  const docId = id ?? String(roteiroId);
  await setDoc(documentos(uid).roteiro(docId), {
    ...roteiro,
    id: roteiroId,
    vagaId: roteiro.vagaId ?? null,
  });

  const existentes = await getDocs(
    query(colecoes(uid).perguntas, where('roteiroId', '==', roteiroId)),
  );
  for (const antiga of existentes.docs) await deleteDoc(antiga.ref);

  for (const [indice, pergunta] of perguntas.entries()) {
    const idPergunta = novoId();
    await setDoc(doc(colecoes(uid).perguntas, String(idPergunta)), {
      id: idPergunta,
      roteiroId,
      titulo: pergunta.titulo,
      tipo: pergunta.tipo,
      dica: pergunta.dica,
      respostaAutomatica: pergunta.respostaAutomatica,
      ordem: indice,
      obrigatoria: false,
    });
  }
  return docId;
}

export async function apagarRoteiro(uid: string, id: string): Promise<void> {
  const perguntas = await getDocs(
    query(colecoes(uid).perguntas, where('roteiroId', '==', Number(id))),
  );
  for (const pergunta of perguntas.docs) await deleteDoc(pergunta.ref);
  await deleteDoc(documentos(uid).roteiro(id));
}

export function observarRespostas(
  uid: string,
  entrevistaId: string,
  aoAtualizar: (respostas: Record<string, string>) => void,
): () => void {

  return onSnapshot(
    query(colecoes(uid).respostas, where('entrevistaId', '==', Number(entrevistaId))),
    (snap) => {
      const mapa: Record<string, string> = {};
      for (const doc of snap.docs) {
        const dados = doc.data();
        const perguntaId = dados.perguntaId;
        const texto = dados.texto;
        if (typeof perguntaId === 'number' && typeof texto === 'string') {
          mapa[String(perguntaId)] = texto;
        }
      }
      aoAtualizar(mapa);
    },
  );
}

export async function salvarResposta(
  uid: string,
  entrevistaId: string,
  perguntaId: string,
  valor: string,
): Promise<void> {
  const nEntrevista = Number(entrevistaId);
  const nPergunta = Number(perguntaId);

  if (valor.trim() === '') {
    await deleteDoc(doc(colecoes(uid).respostas, idDeResposta(nEntrevista, nPergunta)));
    return;
  }
  await setDoc(doc(colecoes(uid).respostas, idDeResposta(nEntrevista, nPergunta)), {
    entrevistaId: nEntrevista,
    perguntaId: nPergunta,
    texto: valor,
  });
}

export async function salvarExperiencia(
  uid: string,
  entrevistaId: string,
  linha: Omit<LinhaExperiencia, 'id' | 'entrevistaId'>,
): Promise<void> {
  const id = novoId();
  await setDoc(doc(colecoes(uid).experiencias, String(id)), {
    id,
    entrevistaId: Number(entrevistaId),
    ...linha,
  });
}

export function observarExperiencias(
  uid: string,
  entrevistaId: string,
  aoAtualizar: (linhas: LinhaExperiencia[]) => void,
): () => void {
  return onSnapshot(
    query(colecoes(uid).experiencias, where('entrevistaId', '==', Number(entrevistaId))),
    (snap) =>
      aoAtualizar(
        snap.docs
          .map((doc) =>
            lerDocumento<LinhaExperiencia>(doc, {
              id: '',
              entrevistaId: Number(entrevistaId),
              local: '',
              ano: '',
              duracao: '',
              cargo: '',
              motivoSaida: '',
              ordem: 0,
            }),
          )
          .sort((a, b) => a.ordem - b.ordem),
      ),
  );
}

export async function atualizarExperiencia(
  uid: string,
  entrevistaId: string,
  id: string,
  campos: Partial<Omit<LinhaExperiencia, 'id' | 'entrevistaId'>>,
): Promise<void> {
  await updateDoc(doc(colecoes(uid).experiencias, id), campos);
}

export async function removerExperiencia(
  uid: string,
  entrevistaId: string,
  id: string,
): Promise<void> {
  await deleteDoc(doc(colecoes(uid).experiencias, id));
}
