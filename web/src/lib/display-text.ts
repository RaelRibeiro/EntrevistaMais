const recruitingLabels = new Map([
  ["CLT", "Employment contract (CLT)"],
  ["PJ", "Independent contractor (PJ)"],
  ["Sim", "Yes"],
  ["Não", "No"],
  ["Prestação de serviço", "Service contract"],
  ["Estágio", "Internship"],
  ["Temporário", "Temporary"],
  ["Autônomo", "Self-employed"],
  ["Ensino fundamental completo", "Primary education completed"],
  ["Ensino fundamental incompleto", "Primary education incomplete"],
  ["Ensino médio completo", "Secondary education completed"],
  ["Ensino médio incompleto", "Secondary education incomplete"],
  ["Ensino superior completo", "Higher education completed"],
  ["Ensino superior incompleto", "Higher education incomplete"],
  ["Pós-graduação", "Postgraduate education"],
  ["Não exige escolaridade", "No education requirement"],
]);

export function displayRecruitingValue(value: string): string {
  return recruitingLabels.get(value) ?? value;
}
