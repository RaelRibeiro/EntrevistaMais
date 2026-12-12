package com.example.entrevistador.ui.auth

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.entrevistador.data.auth.AuthRepository
import com.example.entrevistador.data.auth.ResultadoAuth
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class EstadoAuth(
    val nome: String = "",
    val email: String = "",
    val senha: String = "",
    val confirmarSenha: String = "",
    val erroNome: String? = null,
    val erroEmail: String? = null,
    val erroSenha: String? = null,
    val erroConfirmarSenha: String? = null,
    val erroGeral: String? = null,
    val carregando: Boolean = false,
    val dicaSenha: String = "At least 6 characters",
) {
    val podeEnviar: Boolean
        get() = email.isNotBlank() && senha.isNotBlank() && !carregando
}

class AuthViewModel(private val authRepository: AuthRepository) : ViewModel() {

    private val _estado = MutableStateFlow(EstadoAuth())
    val estado: StateFlow<EstadoAuth> = _estado.asStateFlow()

    fun aoAlterarNome(valor: String) = _estado.update {
        it.copy(nome = valor, erroNome = null, erroGeral = null)
    }

    fun aoAlterarEmail(valor: String) = _estado.update {
        it.copy(email = valor, erroEmail = null, erroGeral = null)
    }

    fun aoAlterarSenha(valor: String) = _estado.update {
        it.copy(senha = valor, erroSenha = null, erroGeral = null)
    }

    fun aoAlterarConfirmarSenha(valor: String) = _estado.update {
        it.copy(confirmarSenha = valor, erroConfirmarSenha = null, erroGeral = null)
    }

    fun entrar() {
        val atual = _estado.value
        if (!atual.podeEnviar) return

        val erroEmail = if (atual.email.matches(REGEX_EMAIL)) null else "Invalid email address."
        val erroSenha = if (atual.senha.length >= MINIMO_SENHA) null else "Password is too short."
        if (erroEmail != null || erroSenha != null) {
            _estado.update { it.copy(erroEmail = erroEmail, erroSenha = erroSenha) }
            return
        }

        _estado.update { it.copy(carregando = true, erroGeral = null) }
        viewModelScope.launch {
            when (val resultado = authRepository.entrar(atual.email, atual.senha)) {
                is ResultadoAuth.Erro ->
                    _estado.update { it.copy(carregando = false, erroGeral = resultado.mensagem) }

                ResultadoAuth.Sucesso ->

                    _estado.update { it.copy(carregando = false) }
            }
        }
    }

    fun criarConta() {
        val atual = _estado.value
        if (atual.carregando) return

        val erroNome = if (atual.nome.isNotBlank()) null else "Enter your name."
        val erroEmail = if (atual.email.matches(REGEX_EMAIL)) null else "Invalid email address."
        val erroSenha = if (atual.senha.length >= MINIMO_SENHA) null else "Use at least $MINIMO_SENHA characters."
        val erroConfirmar = if (atual.senha == atual.confirmarSenha) null else "The passwords do not match."

        if (erroNome != null || erroEmail != null || erroSenha != null || erroConfirmar != null) {
            _estado.update {
                it.copy(
                    erroNome = erroNome,
                    erroEmail = erroEmail,
                    erroSenha = erroSenha,
                    erroConfirmarSenha = erroConfirmar,
                )
            }
            return
        }

        _estado.update { it.copy(carregando = true, erroGeral = null) }
        viewModelScope.launch {
            when (
                val resultado = authRepository.criarConta(atual.nome, atual.email, atual.senha)
            ) {
                is ResultadoAuth.Erro ->
                    _estado.update { it.copy(carregando = false, erroGeral = resultado.mensagem) }

                ResultadoAuth.Sucesso ->
                    _estado.update { it.copy(carregando = false) }
            }
        }
    }

    fun entrarComGoogle(idToken: String) {
        if (idToken.isBlank()) return
        _estado.update { it.copy(carregando = true, erroGeral = null) }
        viewModelScope.launch {
            when (val resultado = authRepository.entrarComGoogle(idToken)) {
                is ResultadoAuth.Erro ->
                    _estado.update { it.copy(carregando = false, erroGeral = resultado.mensagem) }

                ResultadoAuth.Sucesso ->
                    _estado.update { it.copy(carregando = false) }
            }
        }
    }

    fun esquecerSenha() {
        val email = _estado.value.email
        if (!email.matches(REGEX_EMAIL)) {
            _estado.update { it.copy(erroEmail = "Enter your email address to reset the password.") }
            return
        }
        _estado.update { it.copy(carregando = true) }
        viewModelScope.launch {
            val resultado = authRepository.redefinirSenha(email)
            _estado.update {
                it.copy(
                    carregando = false,
                    erroGeral = when (resultado) {
                        is ResultadoAuth.Erro -> resultado.mensagem
                        ResultadoAuth.Sucesso -> "If the account exists, you will receive a password reset email."
                    },
                )
            }
        }
    }

    fun sair() {
        viewModelScope.launch { authRepository.sair() }
    }

    fun limparErroGeral() = _estado.update { it.copy(erroGeral = null) }

    companion object {
        const val MINIMO_SENHA = 6
        val REGEX_EMAIL = Regex("^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$")
    }
}
