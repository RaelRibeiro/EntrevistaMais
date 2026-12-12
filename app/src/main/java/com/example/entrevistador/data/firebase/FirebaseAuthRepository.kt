package com.example.entrevistador.data.firebase

import com.example.entrevistador.data.auth.AuthRepository
import com.example.entrevistador.data.auth.ResultadoAuth
import com.example.entrevistador.data.auth.paraErroAuth
import com.example.entrevistador.domain.model.Usuario
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.auth.UserProfileChangeRequest
import com.google.firebase.firestore.SetOptions
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await

class FirebaseAuthRepository(
    private val auth: FirebaseAuth,
    private val firestore: com.google.firebase.firestore.FirebaseFirestore,
) : AuthRepository {

    override val usuarioAtual: Flow<Usuario?> = callbackFlow {
        val ouvinte = FirebaseAuth.AuthStateListener { authFirebase ->
            trySend(mapaDe(authFirebase.currentUser))
        }
        auth.addAuthStateListener(ouvinte)
        trySend(mapaDe(auth.currentUser))
        awaitClose { auth.removeAuthStateListener(ouvinte) }
    }

    private fun mapaDe(usuario: FirebaseUser?): Usuario? = usuario?.let {
        Usuario(uid = it.uid, nome = it.displayName.orEmpty(), email = it.email.orEmpty())
    }

    override suspend fun criarConta(nome: String, email: String, senha: String): ResultadoAuth = try {
        auth.createUserWithEmailAndPassword(email.trim(), senha).await()
        auth.currentUser?.updateProfile(
            UserProfileChangeRequest.Builder().setDisplayName(nome.trim()).build()
        )?.await()
        gravarPerfil(nome.trim(), email.trim())
        ResultadoAuth.Sucesso
    } catch (e: Exception) {
        e.paraErroAuth()
    }

    override suspend fun entrar(email: String, senha: String): ResultadoAuth {
        return try {
            val resultado = auth.signInWithEmailAndPassword(email.trim(), senha).await()
            val usuario = resultado.user ?: return ResultadoAuth.Erro("Account not found.")
            gravarPerfil(usuario.displayName.orEmpty(), usuario.email.orEmpty())
            ResultadoAuth.Sucesso
        } catch (e: Exception) {
            e.paraErroAuth()
        }
    }

    override suspend fun entrarComGoogle(idToken: String): ResultadoAuth {
        return try {
            val credencial = GoogleAuthProvider.getCredential(idToken, null)
            val usuario = auth.signInWithCredential(credencial).await().user
                ?: return ResultadoAuth.Erro("Could not sign in with your Google account.")
            gravarPerfil(usuario.displayName.orEmpty(), usuario.email.orEmpty())
            ResultadoAuth.Sucesso
        } catch (e: Exception) {
            e.paraErroAuth()
        }
    }

    override suspend fun atualizarNome(nome: String): ResultadoAuth {
        return try {
            if (nome.isBlank()) return ResultadoAuth.Erro("Enter a name.")
            val usuario = auth.currentUser ?: return ResultadoAuth.Erro("Session expired.")
            usuario.updateProfile(
                UserProfileChangeRequest.Builder().setDisplayName(nome.trim()).build()
            )?.await()
            gravarPerfil(nome.trim(), usuario.email.orEmpty())
            ResultadoAuth.Sucesso
        } catch (e: Exception) {
            e.paraErroAuth()
        }
    }

    override suspend fun sair() {
        auth.signOut()
    }

    override suspend fun redefinirSenha(email: String): ResultadoAuth = try {
        auth.sendPasswordResetEmail(email.trim()).await()
        ResultadoAuth.Sucesso
    } catch (e: Exception) {
        e.paraErroAuth()
    }

    private suspend fun gravarPerfil(nome: String, email: String) {
        val uid = auth.currentUser?.uid ?: return
        val campos = mutableMapOf<String, Any>()
        if (nome.isNotBlank()) campos["nome"] = nome.trim()
        if (email.isNotBlank()) campos["email"] = email.trim()

        firestore.collection("usuarios").document(uid)
            .set(campos, SetOptions.merge())
            .await()
    }
}
