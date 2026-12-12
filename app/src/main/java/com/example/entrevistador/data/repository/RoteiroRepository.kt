package com.example.entrevistador.data.repository

import com.example.entrevistador.data.local.dao.ExperienciaDao
import com.example.entrevistador.data.local.dao.PerguntaDao
import com.example.entrevistador.data.local.dao.RespostaDao
import com.example.entrevistador.data.local.dao.RoteiroDao
import com.example.entrevistador.data.local.dao.VagaDao
import com.example.entrevistador.data.local.entity.ExperienciaEntity
import com.example.entrevistador.data.local.entity.PerguntaEntity
import com.example.entrevistador.data.local.entity.RespostaEntity
import com.example.entrevistador.data.local.entity.RoteiroEntity
import com.example.entrevistador.data.local.entity.VagaEntity
import com.example.entrevistador.data.local.entity.paraDominio
import com.example.entrevistador.data.local.entity.paraEntidade
import com.example.entrevistador.domain.model.Experiencia
import com.example.entrevistador.domain.model.Pergunta
import com.example.entrevistador.domain.model.RespostaAutomatica
import com.example.entrevistador.domain.model.Roteiro
import com.example.entrevistador.domain.model.TipoResposta
import com.example.entrevistador.domain.model.Vaga
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map

class RoteiroRepository(
    private val dao: RoteiroDao,
    private val perguntaDao: PerguntaDao,
) {

    fun observarTodos(): Flow<List<Roteiro>> =
        combine(dao.observarTodos(), perguntaDao.observarTodos()) { roteiros, perguntas ->
            val porRoteiro = perguntas.groupBy { it.roteiroId }
            roteiros.map { roteiro ->
                roteiro.paraDominio().copy(perguntas = porRoteiro[roteiro.id].orEmpty().map { it.paraDominio() })
            }
        }

    fun observarPadrao(): Flow<Roteiro?> = combine(
        dao.observarPadrao(),
        perguntaDao.observarTodos(),
    ) { roteiro, perguntas ->
        roteiro?.paraDominio()?.copy(
            perguntas = perguntas.filter { it.roteiroId == roteiro.id }.map { it.paraDominio() }
        )
    }

    suspend fun obterPadrao(): Roteiro? {
        val roteiro = dao.buscarPadrao() ?: return null
        return roteiro.paraDominio().copy(
            perguntas = perguntaDao.listarDoRoteiro(roteiro.id).map { it.paraDominio() }
        )
    }

    suspend fun salvar(roteiro: Roteiro): Long {
        val id = if (roteiro.id == 0L) {
            dao.inserir(roteiro.paraEntidade())
        } else {
            dao.atualizar(roteiro.paraEntidade())
            roteiro.id
        }
        return id
    }

    suspend fun salvarPerguntas(roteiroId: Long, perguntas: List<Pergunta>) {
        perguntaDao.excluirDoRoteiro(roteiroId)
        if (perguntas.isEmpty()) return
        perguntaDao.inserirTodas(perguntas.map { it.paraEntidade().copy(roteiroId = roteiroId) })
    }

    suspend fun excluir(id: Long) {
        perguntaDao.excluirDoRoteiro(id)
        dao.excluirPorId(id)
    }

    suspend fun obterParaVaga(vagaId: Long): Roteiro? {
        val roteiro = dao.buscarDaVaga(vagaId) ?: return null
        return roteiro.paraDominio().copy(
            perguntas = perguntaDao.listarDoRoteiro(roteiro.id).map { it.paraDominio() }
        )
    }

    fun observarParaVaga(vagaId: Long): Flow<Roteiro?> = combine(
        dao.observarDaVaga(vagaId),
        perguntaDao.observarTodos(),
    ) { roteiro, perguntas ->
        roteiro?.paraDominio()?.copy(
            perguntas = perguntas.filter { it.roteiroId == roteiro.id }.map { it.paraDominio() }
        )
    }

    suspend fun obterParaEntrevista(vagaId: Long?): Roteiro? =
        vagaId?.let { obterParaVaga(it) } ?: obterPadrao()

    suspend fun copiarDoPadraoParaVaga(vagaId: Long, titulo: String? = null): Long {
        dao.buscarDaVaga(vagaId)?.let { existente ->
            return existente.id
        }
        val padrao = dao.buscarPadrao()
        val perguntas = padrao
            ?.let { perguntaDao.listarDoRoteiro(it.id).map { p -> p.paraDominio() } }
            .orEmpty()
        val id = dao.inserir(
            RoteiroEntity(
                titulo = titulo ?: padrao?.titulo ?: "Job interview guide",
                conteudo = CONTEUDO_PADRAO,
                ordem = 0,
                padrao = false,
                vagaId = vagaId,
            )
        )
        salvarPerguntas(id, perguntas)
        return id
    }

    suspend fun salvarParaVaga(
        vagaId: Long,
        titulo: String,
        perguntas: List<Pergunta>,
    ): Long {
        val existente = dao.buscarDaVaga(vagaId)
        val id = if (existente == null) {
            copiarDoPadraoParaVaga(vagaId, titulo)
        } else {
            dao.atualizar(existente.copy(titulo = titulo))
            existente.id
        }
        salvarPerguntas(id, perguntas)
        return id
    }

    suspend fun voltarAoRoteiroPadrao(vagaId: Long) {
        val roteiro = dao.buscarDaVaga(vagaId) ?: return
        perguntaDao.excluirDoRoteiro(roteiro.id)
        dao.excluirPorId(roteiro.id)
    }

    suspend fun garantirPadrao() {
        if (dao.contar() == 0) {
            val id = dao.inserir(
                RoteiroEntity(
                    titulo = "Interview guide",
                    conteudo = CONTEUDO_PADRAO,
                    ordem = 0,
                    padrao = true,
                )
            )
            salvarPerguntas(id, perguntasPadrao(id))
        } else {
            val roteiro = dao.buscarPadrao() ?: return
            if (perguntaDao.listarDoRoteiro(roteiro.id).isEmpty()) {
                salvarPerguntas(roteiro.id, perguntasPadrao(roteiro.id))
            }
        }
    }

    companion object {
        val CONTEUDO_PADRAO = "Default interview guide"

        fun perguntasPadrao(roteiroId: Long): List<Pergunta> = listOf(
            secao("Identification", roteiroId, 0),
            pergunta(
                titulo = "Date and time",
                roteiroId = roteiroId,
                ordem = 1,
                automatica = RespostaAutomatica.DIA_E_HORA,
            ),
            pergunta(
                titulo = "Name",
                roteiroId = roteiroId,
                ordem = 2,
                automatica = RespostaAutomatica.NOME_CANDIDATO,
            ),
            pergunta(
                titulo = "How did you find this job?",
                roteiroId = roteiroId,
                ordem = 3,
                dica = "Referral, job board, or other source",
            ),

            secao("Personal information", roteiroId, 4),
            pergunta("Age", roteiroId, 5, TipoResposta.NUMERO),
            pergunta("Education", roteiroId, 6),
            pergunta("Do you have a driver’s license?", roteiroId, 7, TipoResposta.SIM_NAO),
            pergunta("Are you married?", roteiroId, 8, TipoResposta.SIM_NAO),
            pergunta("What does your spouse do for work?", roteiroId, 9),
            pergunta("Do you have children?", roteiroId, 10, TipoResposta.SIM_NAO),
            pergunta("How many children do you have?", roteiroId, 11, TipoResposta.NUMERO),

            secao("Housing and family", roteiroId, 12),
            pergunta("Are you from Barbacena?", roteiroId, 13, TipoResposta.SIM_NAO),
            pergunta("Which neighborhood do you live in?", roteiroId, 14),
            pergunta("Who do you currently live with?", roteiroId, 15, TipoResposta.TEXTO_LONGO),
            pergunta("How would you describe your relationship with your family?", roteiroId, 16, TipoResposta.SIM_NAO),

            secao("Health", roteiroId, 17),
            pergunta(
                titulo = "Do you take any medication, drink alcohol, or smoke?",
                roteiroId = roteiroId,
                ordem = 18,
                tipo = TipoResposta.TEXTO_LONGO,
            ),
            pergunta(
                titulo = "Have you been hospitalized in the past few years?",
                roteiroId = roteiroId,
                ordem = 19,
                tipo = TipoResposta.SIM_NAO,
            ),
            pergunta(
                titulo = "Are you currently working?",
                roteiroId = roteiroId,
                ordem = 20,
                tipo = TipoResposta.SIM_NAO,
            ),

            secao("Interpersonal skills", roteiroId, 21),
            pergunta(
                titulo = "How do you work with a team?",
                roteiroId = roteiroId,
                ordem = 22,
                tipo = TipoResposta.TEXTO_LONGO,
            ),

            secao("Compensation", roteiroId, 23),
            pergunta(
                titulo = "What was your last salary and what compensation are you looking for?",
                roteiroId = roteiroId,
                ordem = 24,
                tipo = TipoResposta.TEXTO_LONGO,
            ),

            secao("Work experience", roteiroId, 25),
            pergunta(
                titulo = "Describe where you worked, " +
                    "how long you stayed, and why you left.",
                roteiroId = roteiroId,
                ordem = 26,
                tipo = TipoResposta.TABELA_EXPERIENCIAS,
            ),

            secao("Job details", roteiroId, 27),
            pergunta(
                titulo = "Work hours, pay and benefits, required experience, " +
                    "education, driver’s license, and key responsibilities",
                roteiroId = roteiroId,
                ordem = 28,
                automatica = RespostaAutomatica.DADOS_DA_VAGA,
                tipo = TipoResposta.TEXTO_LONGO,
            ),
        )

        private fun pergunta(
            titulo: String,
            roteiroId: Long,
            ordem: Int,
            tipo: TipoResposta = TipoResposta.TEXTO,
            automatica: RespostaAutomatica? = null,
            dica: String = "",
        ) = Pergunta(
            roteiroId = roteiroId,
            ordem = ordem,
            titulo = titulo,
            tipo = tipo,
            obrigatoria = false,
            dica = dica,
            respostaAutomatica = automatica,
        )

        private fun secao(titulo: String, roteiroId: Long, ordem: Int) = pergunta(
            titulo = titulo,
            roteiroId = roteiroId,
            ordem = ordem,
            tipo = TipoResposta.SECAO,
        )
    }
}

class EntrevistaFormularioRepository(
    private val respostaDao: RespostaDao,
    private val experienciaDao: ExperienciaDao,
) {

    fun observarRespostas(entrevistaId: Long): Flow<Map<Long, String>> =
        respostaDao.observarDaEntrevista(entrevistaId)
            .map { lista -> lista.associate { it.perguntaId to it.texto } }

    fun observarExperiencias(entrevistaId: Long): Flow<List<Experiencia>> =
        experienciaDao.observarDaEntrevista(entrevistaId).map { lista -> lista.map { it.paraDominio() } }

    suspend fun obterExperiencias(entrevistaId: Long): List<Experiencia> =
        experienciaDao.listarDaEntrevista(entrevistaId).map { it.paraDominio() }

    suspend fun salvarResposta(entrevistaId: Long, perguntaId: Long, texto: String) {
        if (texto.isBlank()) {
            return
        }
        respostaDao.salvar(RespostaEntity(entrevistaId, perguntaId, texto))
    }

    suspend fun limparResposta(entrevistaId: Long, perguntaId: Long) {
        respostaDao.salvar(RespostaEntity(entrevistaId, perguntaId, ""))
    }

    suspend fun salvarExperiencia(experiencia: Experiencia): Long {
        return if (experiencia.id == 0L) {
            experienciaDao.inserir(experiencia.paraEntidade().copy(entrevistaId = experiencia.entrevistaId))
        } else {
            experienciaDao.atualizar(experiencia.paraEntidade())
            experiencia.id
        }
    }

    suspend fun removerExperiencia(experiencia: Experiencia) {
        if (experiencia.id != 0L) {
            experienciaDao.excluir(experiencia.paraEntidade().copy(id = experiencia.id))
        }
    }

    suspend fun apagarDadosDaEntrevista(entrevistaId: Long) {
        respostaDao.excluirDaEntrevista(entrevistaId)
        experienciaDao.excluirDaEntrevista(entrevistaId)
    }
}

class VagaRepository(
    private val dao: VagaDao,
    private val entrevistaRepository: EntrevistaRepository? = null,
) {

    fun observarTodas(): Flow<List<Vaga>> = dao.observarTodas().map { lista -> lista.map { it.paraDominio() } }

    suspend fun buscarPorId(id: Long): Vaga? = dao.buscarPorId(id)?.paraDominio()

    suspend fun contarCandidatos(vagaId: Long): Int = entrevistaRepository?.contarCandidatosDaVaga(vagaId) ?: 0

    fun observarContagemPorVaga(): Flow<Map<Long, Int>> =
        entrevistaRepository?.observarContagemPorVaga() ?: flowOf(emptyMap())

    suspend fun salvar(vaga: Vaga): Long {
        if (vaga.titulo.isBlank()) return 0L
        return if (vaga.id == 0L) dao.inserir(vaga.paraEntidade()) else {
            dao.atualizar(vaga.paraEntidade())
            vaga.id
        }
    }

    suspend fun excluir(id: Long) = dao.excluirPorId(id)
}
