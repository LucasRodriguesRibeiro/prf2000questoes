import type { AnaliseRegistro, QuestaoRaioX, RaioXSettings } from '../types';

export interface AiAnalysisResponse {
  fatosEstatisticos: string[];
  padroesObservados: string[];
  interpretacaoIA: string[];
  hipoteses: string[];
  recomendacoes: string[];
}

// Camada de IA opcional (BYOK — Gemini ou OpenAI) respeitando estritamente as Regras 1 a 8 da Seção 16
export async function generateGroundedAiAnalysis(params: {
  settings: RaioXSettings;
  escopo: AnaliseRegistro['escopo'];
  tituloContexto: string;
  fatosDeterminísticos: string[];
  amostraQuestoes: QuestaoRaioX[];
}): Promise<{ ok: boolean; data?: AiAnalysisResponse; error?: string }> {
  const { settings, tituloContexto, fatosDeterminísticos, amostraQuestoes } = params;

  if (settings.aiProvider === 'none' || !settings.aiApiKey?.trim()) {
    return {
      ok: false,
      error:
        'Nenhum provedor de IA configurado. Configure uma chave Gemini ou OpenAI nas Configurações do Raio-X para habilitar interpretação assistida (todos os cálculos estatísticos continuam funcionando 100% offline).',
    };
  }

  const evidenceSummary = amostraQuestoes.slice(0, 20).map((q) => ({
    id: q.id,
    prova: q.nomeConcurso,
    ano: q.ano,
    numero: q.numeroLabel,
    pagina: q.paginaOrigem,
    gabarito: q.gabaritoDefinitivo || q.gabaritoPreliminar || 'Pendente',
    trecho: q.enunciadoOriginal.slice(0, 220),
  }));

  const systemPrompt = `Você é um analista de dados educacionais especialista em provas da banca CEBRASPE/CESPE para a PRF.
REGRAS OBRIGATÓRIAS:
1. NUNCA invente números, percentuais, artigos de lei ou tendências sem evidência nos dados fornecidos.
2. SEMPRE cite os IDs/provas reais das questões que sustentam suas observações.
3. SEPARE estritamente em JSON com 5 arrays de strings:
   - "fatosEstatisticos": apenas números verificáveis presentes nos fatos enviados.
   - "padroesObservados": padrões concretos nas questões fornecidas.
   - "interpretacaoIA": análise qualitativa claramente marcada como interpretação.
   - "hipoteses": hipóteses cautelosas (nunca afirmar certeza sobre próxima prova).
   - "recomendacoes": recomendações práticas de estudo para PRF (nunca descartar assunto do edital por baixa incidência).
4. Responda EXCLUSIVAMENTE com JSON válido sem markdown.`;

  const userPrompt = JSON.stringify({
    contexto: tituloContexto,
    fatosCalculadosPeloBackend: fatosDeterminísticos,
    evidenciasReais: evidenceSummary,
  });

  try {
    let rawText = '';

    if (settings.aiProvider === 'gemini') {
      const model = settings.aiModel || 'gemini-2.0-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(settings.aiApiKey.trim())}`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${systemPrompt}\n\nDADOS:\n${userPrompt}` }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
        }),
      });
      if (!resp.ok) throw new Error(`Gemini HTTP ${resp.status}`);
      const json = await resp.json();
      rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } else if (settings.aiProvider === 'openai') {
      const model = settings.aiModel || 'gpt-4o-mini';
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${settings.aiApiKey.trim()}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (!resp.ok) throw new Error(`OpenAI HTTP ${resp.status}`);
      const json = await resp.json();
      rawText = json?.choices?.[0]?.message?.content || '';
    }

    const parsed = JSON.parse(rawText.replace(/^```json\s*|\s*```$/g, '').trim());
    return {
      ok: true,
      data: {
        fatosEstatisticos: Array.isArray(parsed.fatosEstatisticos) ? parsed.fatosEstatisticos : fatosDeterminísticos,
        padroesObservados: Array.isArray(parsed.padroesObservados) ? parsed.padroesObservados : [],
        interpretacaoIA: Array.isArray(parsed.interpretacaoIA) ? parsed.interpretacaoIA : [],
        hipoteses: Array.isArray(parsed.hipoteses) ? parsed.hipoteses : [],
        recomendacoes: Array.isArray(parsed.recomendacoes) ? parsed.recomendacoes : [],
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: `Falha ao consultar o provedor de IA: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
