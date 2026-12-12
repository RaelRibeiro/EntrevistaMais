package com.example.entrevistador.data.auth

import com.example.entrevistador.domain.model.Usuario
import com.google.firebase.auth.FirebaseAuthException
import kotlinx.coroutines.flow.Flow

interface AuthRepository {

    val usuarioAtual: Flow<Usuario?>

    suspend fun criarConta(nome: String, email: String, senha: String): ResultadoAuth

    suspend fun entrar(email: String, senha: String): ResultadoAuth

    suspend fun entrarComGoogle(idToken: String): ResultadoAuth

    suspend fun atualizarNome(nome: String): ResultadoAuth

    suspend fun sair()

    suspend fun redefinirSenha(email: String): ResultadoAuth
}

sealed interface ResultadoAuth {
    data object Sucesso : ResultadoAuth
    data class Erro(val mensagem: String) : ResultadoAuth
}

fun Throwable.paraErroAuth(): ResultadoAuth.Erro {
    val codigo = when (this) {
        is FirebaseAuthException -> errorCode.removePrefix("ERROR_").lowercase()
        else -> null
    }
    return ResultadoAuth.Erro(
        when (codigo) {
            "email_already_in_use" ->
                "This email address already has an account. Sign in with your existing password."
            "invalid_credential", "wrong_password", "user_not_found" ->
                "Incorrect email address or password."
            "weak_password" -> "The password is too weak."
            "invalid_email" -> "Invalid email address."
            "network_request_failed" ->
                "No internet connection. Check your network and try again."
            "too_many_requests" ->
                "Too many attempts. Wait a moment and try again."
            else -> message?.takeIf { it.isNotBlank() }
                ?: "Could not complete the action. Try again."
        }
    )
}
