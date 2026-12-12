import React from 'react';
import { FileUp, Database, ShieldCheck } from 'lucide-react';

interface EmptyStateProps {
  title?: string;
  description?: string;
  onGoToUpload: () => void;
  onImportOfficial5: () => void;
  importing?: boolean;
}

export const RaioXEmptyState: React.FC<EmptyStateProps> = ({
  title = 'Nenhuma prova oficial processada ainda',
  description = 'O Raio-X Cebraspe nunca utiliza dados fictícios. Envie os PDFs das provas e gabaritos anteriores da PRF ou importe imediatamente as 5 provas oficiais já enviadas (2002, 2004, 2008, 2013 e 2019).',
  onGoToUpload,
  onImportOfficial5,
  importing,
}) => {
  return (
    <div className="rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900/60 p-8 sm:p-10 text-center max-w-2xl mx-auto my-6">
      <div className="w-12 h-12 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 flex items-center justify-center mx-auto mb-4">
        <ShieldCheck className="w-6 h-6" />
      </div>
      <h3 className="text-lg font-bold text-neutral-900 dark:text-white">{title}</h3>
      <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2 leading-relaxed">
        {description}
      </p>
      <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
        <button
          onClick={onImportOfficial5}
          disabled={importing}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-sm font-semibold hover:opacity-90 disabled:opacity-50 transition"
        >
          <Database className="w-4 h-4" />
          {importing ? 'Importando provas reais...' : 'Importar 5 Provas Oficiais PRF (2002–2019)'}
        </button>
        <button
          onClick={onGoToUpload}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white text-sm font-semibold hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
        >
          <FileUp className="w-4 h-4" />
          Enviar PDFs em Provas e Documentos
        </button>
      </div>
      <p className="text-[11px] text-neutral-500 mt-4">
        678 questões reais extraídas dos cadernos oficiais PRF 2002, 2004, 2008, 2013 e 2019 • Todos os dados ficam salvos localmente no seu navegador (IndexedDB).
      </p>
    </div>
  );
};
