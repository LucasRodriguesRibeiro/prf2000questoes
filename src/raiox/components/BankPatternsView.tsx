import React from 'react';
import { Brain, Eye, Info } from 'lucide-react';
import type { RaioXStore } from '../hooks/useRaioXStore';
import { HorizontalBarChart } from './shared/Charts';
import { RaioXEmptyState } from './shared/EmptyState';

interface BankPatternsViewProps {
  store: RaioXStore;
  onOpenEvidence: (title: string, subtitle: string, questoesIds: string[]) => void;
  onGoToUpload: () => void;
}

export const BankPatternsView: React.FC<BankPatternsViewProps> = ({
  store,
  onOpenEvidence,
  onGoToUpload,
}) => {
  const { behavior } = store;

  if (store.provas.length === 0) {
    return (
      <RaioXEmptyState
        onGoToUpload={onGoToUpload}
        onImportOfficial5={store.importOfficialPrf5Exams}
        importing={store.processing.active}
      />
    );
  }

  const structureCards = [
    {
      id: 'texto-base',
      label: 'Uso de texto-base',
      data: behavior.comTextoBase,
    },
    {
      id: 'situacao-hipotetica',
      label: 'Situações hipotéticas',
      data: behavior.situacoesHipoteticas,
    },
    {
      id: 'casos-praticos',
      label: 'Casos práticos / aplicação',
      data: behavior.casosPraticos,
    },
    {
      id: 'comandos-negativos',
      label: 'Comandos ou construções negativas',
      data: behavior.comandosNegativos,
    },
    {
      id: 'absolutas',
      label: 'Expressões absolutas / restritivas',
      data: behavior.expressoesAbsolutas,
    },
    {
      id: 'excecoes',
      label: 'Uso explícito de exceções (salvo/exceto)',
      data: behavior.usoExcecoes,
    },
    {
      id: 'condicionantes',
      label: 'Condicionantes (caso/se/desde que)',
      data: behavior.usoCondicionantes,
    },
    {
      id: 'tecnicos',
      label: 'Termos técnicos/jurídicos específicos',
      data: behavior.termosTecnicosJuridicos,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
          <Brain className="w-3.5 h-3.5" /> Laboratório Comportamental da Banca
        </div>
        <h2 className="text-xl font-bold text-neutral-900 dark:text-white mt-0.5">
          Como o Cebraspe Pensa?
        </h2>
        <p className="text-xs text-neutral-500">
          Padrões medidos diretamente nos {behavior.totalQuestoesAnalisadas} enunciados reais validados (sem regras genéricas ou achismos).
        </p>
      </div>

      {/* Comprimento médio + características estruturais */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70">
          <div className="text-[11px] text-neutral-500">Comprimento médio do enunciado</div>
          <div className="text-2xl font-extrabold text-neutral-900 dark:text-white mt-1">
            {behavior.comprimentoMedioPalavras} palavras
          </div>
          <div className="text-[11px] text-neutral-500">
            Média de {behavior.comprimentoMedioCaracteres} caracteres por questão
          </div>
        </div>
        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70">
          <div className="text-[11px] text-neutral-500">Base estrutural analisada</div>
          <div className="text-2xl font-extrabold text-neutral-900 dark:text-white mt-1">
            {behavior.totalQuestoesAnalisadas}
          </div>
          <div className="text-[11px] text-neutral-500">questões oficiais validadas</div>
        </div>
        <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70">
          <div className="text-[11px] text-neutral-500">Itens C/E com gabarito validado</div>
          <div className="text-2xl font-extrabold text-neutral-900 dark:text-white mt-1">
            {behavior.totalComGabaritoCE}
          </div>
          <div className="text-[11px] text-neutral-500">
            {behavior.totalComGabaritoCE === 0
              ? 'Associe os gabaritos para cruzar Certo × Errado'
              : 'Usados na análise de correlação C/E'}
          </div>
        </div>
      </div>

      {/* Gráfico de construção dos enunciados */}
      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5">
        <h3 className="text-sm font-bold text-neutral-900 dark:text-white mb-1">
          Análise da Construção dos Enunciados (Seção 7.1)
        </h3>
        <p className="text-[11px] text-neutral-500 mb-4">
          Clique em qualquer barra para abrir as questões reais correspondentes.
        </p>
        <HorizontalBarChart
          items={structureCards.map((c) => ({
            id: c.id,
            label: c.label,
            value: c.data.count,
            pct: c.data.pct,
          }))}
          onSelect={(id) => {
            const card = structureCards.find((c) => c.id === id);
            if (card) {
              onOpenEvidence(
                card.label,
                `${card.data.count} de ${behavior.totalQuestoesAnalisadas} questões (${card.data.pct}%)`,
                card.data.questoesIds
              );
            }
          }}
        />
      </div>

      {/* Aviso metodológico obrigatório (Seção 7.3) */}
      <div className="flex items-start gap-3 p-4 rounded-2xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs text-neutral-700 dark:text-neutral-300">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-neutral-900 dark:text-white" />
        <div>
          <strong>Regra metodológica obrigatória:</strong> correlação estatística não é regra determinística. Nenhuma palavra isolada (como “sempre”, “nunca” ou “apenas”) torna uma questão automaticamente certa ou errada — o Cebraspe frequentemente reproduz restrições literais da Constituição e do CTB em itens CERTOS.
        </div>
      </div>

      {/* Tabela de palavras e expressões recorrentes (Seção 7.3) */}
      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/70 p-5">
        <h3 className="text-sm font-bold text-neutral-900 dark:text-white mb-3">
          Palavras e Expressões Recorrentes na Banca
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 text-neutral-500">
                <th className="py-2 pr-3 font-semibold">Expressão</th>
                <th className="py-2 px-2 text-right font-semibold">Ocorrências</th>
                <th className="py-2 px-2 text-right font-semibold">% Amostra</th>
                <th className="py-2 px-2 text-right font-semibold">Com Gabarito C/E</th>
                <th className="py-2 px-2 text-right font-semibold">Certas</th>
                <th className="py-2 px-2 text-right font-semibold">Erradas</th>
                <th className="py-2 pl-2 text-right font-semibold">Amostra</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {behavior.expressoesRecorrentes.map((exp) => (
                <tr key={exp.expressao} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/40">
                  <td className="py-2.5 pr-3 font-semibold text-neutral-900 dark:text-white">
                    “{exp.expressao}”
                  </td>
                  <td className="py-2.5 px-2 text-right font-bold tabular-nums">{exp.ocorrencias}</td>
                  <td className="py-2.5 px-2 text-right tabular-nums">{exp.percentualAmostra}%</td>
                  <td className="py-2.5 px-2 text-right tabular-nums">{exp.comGabarito}</td>
                  <td className="py-2.5 px-2 text-right tabular-nums">
                    {exp.comGabarito > 0 ? `${exp.certas} (${exp.percentualCerto}%)` : '—'}
                  </td>
                  <td className="py-2.5 px-2 text-right tabular-nums">
                    {exp.comGabarito > 0 ? `${exp.erradas} (${exp.percentualErrado}%)` : '—'}
                  </td>
                  <td className="py-2.5 pl-2 text-right">
                    {exp.ocorrencias > 0 && (
                      <button
                        onClick={() =>
                          onOpenEvidence(
                            `Questões contendo “${exp.expressao}”`,
                            `${exp.ocorrencias} ocorrências reais (${exp.percentualAmostra}% da amostra)`,
                            exp.questoesIds
                          )
                        }
                        className="inline-flex items-center gap-1 font-semibold hover:underline"
                      >
                        <Eye className="w-3.5 h-3.5" /> Ver ({exp.ocorrencias})
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
