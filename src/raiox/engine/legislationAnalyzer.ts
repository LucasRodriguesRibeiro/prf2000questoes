import type { DispositivoLegalRegistro, QuestaoRaioX } from '../types';
import { filterOfficialValidatedQuestions } from './statsEngine';

export interface LegislationAnalysisReport {
  totalDispositivosUnicos: number;
  totalQuestoesComReferenciaLegal: number;
  totalQuestoesPotencialmenteDesatualizadas: number;
  tabelaDispositivos: Array<{
    id: string;
    legislacao: string;
    dispositivo: string;
    tipo: DispositivoLegalRegistro['tipo'];
    quantidadeQuestoes: number;
    concursosNomes: string[];
    statusVigencia: DispositivoLegalRegistro['statusVigencia'];
    notaAtualizacao?: string;
    questoesIds: string[];
  }>;
  questoesDesatualizadas: Array<{
    questaoId: string;
    nomeConcurso: string;
    ano: number;
    numero: number;
    disciplinaId: string;
    motivo: string;
    trecho: string;
  }>;
  temasJurisprudenciaIds: string[];
}

function inferDiplomaForDevice(device: string, q: QuestaoRaioX): { legislacao: string; tipo: DispositivoLegalRegistro['tipo'] } {
  const d = device.toLowerCase();
  if (d.startsWith('súmula') || d.startsWith('sumula')) {
    return { legislacao: 'Jurisprudência (STF / STJ)', tipo: 'sumula' };
  }
  if (d.startsWith('resolução') || d.startsWith('resolucao')) {
    return { legislacao: 'Resoluções do CONTRAN', tipo: 'resolucao' };
  }
  if (d.startsWith('decreto')) {
    return { legislacao: 'Decretos Federais', tipo: 'decreto' };
  }
  if (d.includes('ctb') || d.includes('9.503')) {
    return { legislacao: 'Código de Trânsito Brasileiro (Lei nº 9.503/1997)', tipo: 'lei' };
  }
  if (d.includes('constituição') || d.includes('cf/88')) {
    return { legislacao: 'Constituição Federal de 1988', tipo: 'lei' };
  }
  if (d.includes('código penal')) {
    return { legislacao: 'Código Penal (DL nº 2.848/1940)', tipo: 'lei' };
  }
  if (d.includes('processo penal') || d.includes('cpp')) {
    return { legislacao: 'Código de Processo Penal (DL nº 3.689/1941)', tipo: 'lei' };
  }
  if (d.startsWith('lei ')) {
    return { legislacao: 'Legislação Federal / Especial', tipo: 'lei' };
  }

  // Quando for "Art. X", associa ao diploma principal da disciplina da questão (nunca inventando lei!)
  const discDiploma: Record<string, string> = {
    'legislacao-de-transito': 'Código de Trânsito Brasileiro (Lei nº 9.503/1997)',
    'direito-constitucional': 'Constituição Federal de 1988',
    'direito-penal': 'Código Penal (DL nº 2.848/1940)',
    'direito-processual-penal': 'Código de Processo Penal (DL nº 3.689/1941)',
    'direito-administrativo': 'Legislação Administrativa / CF-88',
    'legislacao-especial': 'Legislação Penal Especial',
    'etica-e-cidadania': 'Código de Ética (Decreto nº 1.171/1994)',
    'direitos-humanos': 'Normativa de Direitos Humanos',
  };
  return {
    legislacao: discDiploma[q.disciplinaId] || 'Legislação citada no enunciado',
    tipo: 'artigo',
  };
}

export function analyzeLegislationAndJurisprudence(params: {
  questoes: QuestaoRaioX[];
  selectedProvaIds?: string[];
}): LegislationAnalysisReport {
  const validadas = filterOfficialValidatedQuestions(params.questoes, params.selectedProvaIds);

  const grouped = new Map<
    string,
    {
      legislacao: string;
      dispositivo: string;
      tipo: DispositivoLegalRegistro['tipo'];
      questoesIds: Set<string>;
      concursosNomes: Set<string>;
      hasOutdatedFlag: boolean;
      nota?: string;
    }
  >();

  let totalQuestoesComReferenciaLegal = 0;
  const questoesDesatualizadas: LegislationAnalysisReport['questoesDesatualizadas'] = [];
  const temasJurisprudenciaIds: string[] = [];

  for (const q of validadas) {
    if (q.profundidade.includes('jurisprudencia')) {
      temasJurisprudenciaIds.push(q.id);
    }

    if (q.alertaDesatualizacao?.potencialmenteDesatualizada) {
      questoesDesatualizadas.push({
        questaoId: q.id,
        nomeConcurso: q.nomeConcurso,
        ano: q.ano,
        numero: q.numero,
        disciplinaId: q.disciplinaId,
        motivo: q.alertaDesatualizacao.motivo,
        trecho: q.enunciadoOriginal.slice(0, 220) + (q.enunciadoOriginal.length > 220 ? '...' : ''),
      });
    }

    if (q.dispositivosLegais.length > 0) {
      totalQuestoesComReferenciaLegal++;
      for (const ref of q.dispositivosLegais) {
        const { legislacao, tipo } = inferDiplomaForDevice(ref, q);
        const key = `${legislacao}::${ref.toLowerCase()}`;
        let entry = grouped.get(key);
        if (!entry) {
          entry = {
            legislacao,
            dispositivo: ref,
            tipo,
            questoesIds: new Set(),
            concursosNomes: new Set(),
            hasOutdatedFlag: false,
          };
          grouped.set(key, entry);
        }
        entry.questoesIds.add(q.id);
        entry.concursosNomes.add(q.nomeConcurso);
        if (q.alertaDesatualizacao?.potencialmenteDesatualizada) {
          entry.hasOutdatedFlag = true;
          entry.nota = q.alertaDesatualizacao.motivo;
        }
      }
    }
  }

  const tabelaDispositivos = Array.from(grouped.entries())
    .map(([id, v]) => ({
      id,
      legislacao: v.legislacao,
      dispositivo: v.dispositivo,
      tipo: v.tipo,
      quantidadeQuestoes: v.questoesIds.size,
      concursosNomes: Array.from(v.concursosNomes).sort(),
      statusVigencia: (v.hasOutdatedFlag ? 'alterado_posteriormente' : 'vigente') as DispositivoLegalRegistro['statusVigencia'],
      notaAtualizacao: v.nota,
      questoesIds: Array.from(v.questoesIds),
    }))
    .sort((a, b) => b.quantidadeQuestoes - a.quantidadeQuestoes);

  return {
    totalDispositivosUnicos: tabelaDispositivos.length,
    totalQuestoesComReferenciaLegal,
    totalQuestoesPotencialmenteDesatualizadas: questoesDesatualizadas.length,
    tabelaDispositivos,
    questoesDesatualizadas: questoesDesatualizadas.sort((a, b) => b.ano - a.ano),
    temasJurisprudenciaIds,
  };
}
