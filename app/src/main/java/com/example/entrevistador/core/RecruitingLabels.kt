package com.example.entrevistador.core

private val recruitingLabels = mapOf(
    "CLT" to "Employment contract (CLT)",
    "PJ" to "Independent contractor (PJ)",
    "Sim" to "Yes",
    "Não" to "No",
    "Prestação de serviço" to "Service contract",
    "Estágio" to "Internship",
    "Temporário" to "Temporary",
    "Autônomo" to "Self-employed",
    "Pós-graduação" to "Postgraduate education",
    "Ensino fundamental completo" to "Primary education completed",
    "Ensino fundamental incompleto" to "Primary education incomplete",
    "Ensino médio completo" to "Secondary education completed",
    "Ensino médio incompleto" to "Secondary education incomplete",
    "Ensino superior completo" to "Higher education completed",
    "Ensino superior incompleto" to "Higher education incomplete",
    "Não exige escolaridade" to "No education requirement",
)

fun String.englishRecruitingLabel(): String = recruitingLabels[this] ?: this
