import {
  STORE_NAMES,
  type StoreName,
  type Concurso,
  type Prova,
  type DocumentoProva,
  type GabaritoRegistro,
  type QuestaoRaioX,
  type DisciplinaRaioX,
  type AssuntoRaioX,
  type SubassuntoRaioX,
  type QuestaoClassificacao,
  type PadraoCobranca,
  type ArmadilhaRegistro,
  type DispositivoLegalRegistro,
  type EditalRegistro,
  type EditalConteudo,
  type AnaliseRegistro,
  type SimuladoRaioX,
  type SimuladoQuestao,
  type ResolucaoRaioX,
  type RevisaoHistorico,
  type HistoricoProcessamento,
} from '../types';

const DB_NAME = 'prf_raiox_cebraspe_db';
const DB_VERSION = 1;

export interface StoreTypeMap {
  concursos: Concurso;
  provas: Prova;
  documentos: DocumentoProva;
  gabaritos: GabaritoRegistro;
  questoes: QuestaoRaioX;
  disciplinas: DisciplinaRaioX;
  assuntos: AssuntoRaioX;
  subassuntos: SubassuntoRaioX;
  questao_classificacoes: QuestaoClassificacao;
  padroes_cobranca: PadraoCobranca;
  armadilhas: ArmadilhaRegistro;
  dispositivos_legais: DispositivoLegalRegistro;
  edital: EditalRegistro;
  edital_conteudos: EditalConteudo;
  analises: AnaliseRegistro;
  simulados: SimuladoRaioX;
  simulados_questoes: SimuladoQuestao;
  resolucoes: ResolucaoRaioX;
  revisoes: RevisaoHistorico;
  historico_processamento: HistoricoProcessamento;
}

let dbPromise: Promise<IDBDatabase> | null = null;

export function openRaioXDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = () => {
      const db = req.result;
      for (const name of STORE_NAMES) {
        if (!db.objectStoreNames.contains(name)) {
          const store = db.createObjectStore(name, { keyPath: 'id' });
          // Índices relacionais para consultas rápidas e integridade
          if (name === 'provas') {
            store.createIndex('by_concurso', 'concursoId', { unique: false });
            store.createIndex('by_ano', 'ano', { unique: false });
          } else if (name === 'documentos') {
            store.createIndex('by_prova', 'provaId', { unique: false });
            store.createIndex('by_tipo', 'tipo', { unique: false });
          } else if (name === 'gabaritos') {
            store.createIndex('by_prova', 'provaId', { unique: false });
          } else if (name === 'questoes') {
            store.createIndex('by_prova', 'provaId', { unique: false });
            store.createIndex('by_disciplina', 'disciplinaId', { unique: false });
            store.createIndex('by_assunto', 'assuntoId', { unique: false });
            store.createIndex('by_ano', 'ano', { unique: false });
          } else if (name === 'assuntos') {
            store.createIndex('by_disciplina', 'disciplinaId', { unique: false });
          } else if (name === 'subassuntos') {
            store.createIndex('by_assunto', 'assuntoId', { unique: false });
            store.createIndex('by_disciplina', 'disciplinaId', { unique: false });
          } else if (name === 'edital_conteudos') {
            store.createIndex('by_edital', 'editalId', { unique: false });
            store.createIndex('by_disciplina', 'disciplinaId', { unique: false });
          } else if (name === 'simulados_questoes') {
            store.createIndex('by_simulado', 'simuladoId', { unique: false });
          } else if (name === 'resolucoes') {
            store.createIndex('by_questao', 'questaoId', { unique: false });
          } else if (name === 'revisoes') {
            store.createIndex('by_questao', 'questaoId', { unique: false });
          } else if (name === 'historico_processamento') {
            store.createIndex('by_prova', 'provaId', { unique: false });
          }
        }
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });

  return dbPromise;
}

export async function dbGetAll<K extends StoreName>(storeName: K): Promise<StoreTypeMap[K][]> {
  const db = await openRaioXDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result as StoreTypeMap[K][]);
    req.onerror = () => reject(req.error);
  });
}

export async function dbGet<K extends StoreName>(
  storeName: K,
  id: string
): Promise<StoreTypeMap[K] | undefined> {
  const db = await openRaioXDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(id);
    req.onsuccess = () => resolve(req.result as StoreTypeMap[K] | undefined);
    req.onerror = () => reject(req.error);
  });
}

export async function dbPut<K extends StoreName>(
  storeName: K,
  record: StoreTypeMap[K]
): Promise<void> {
  const db = await openRaioXDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbPutMany<K extends StoreName>(
  storeName: K,
  records: StoreTypeMap[K][]
): Promise<void> {
  if (!records.length) return;
  const db = await openRaioXDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const r of records) {
      store.put(r);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbDelete<K extends StoreName>(storeName: K, id: string): Promise<void> {
  const db = await openRaioXDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbDeleteByIndex<K extends StoreName>(
  storeName: K,
  indexName: string,
  keyValue: IDBValidKey
): Promise<number> {
  const db = await openRaioXDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const index = store.index(indexName);
    const req = index.openCursor(IDBKeyRange.only(keyValue));
    let deleted = 0;
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor) {
        cursor.delete();
        deleted++;
        cursor.continue();
      }
    };
    tx.oncomplete = () => resolve(deleted);
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbClearStore<K extends StoreName>(storeName: K): Promise<void> {
  const db = await openRaioXDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function dbClearAll(): Promise<void> {
  const db = await openRaioXDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([...STORE_NAMES], 'readwrite');
    for (const name of STORE_NAMES) {
      tx.objectStore(name).clear();
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// Excluir prova e todos os registros associados mantendo integridade referencial
export async function deleteProvaCascade(provaId: string): Promise<void> {
  const questoes = (await dbGetAll('questoes')).filter((q) => q.provaId === provaId);
  const qIds = new Set(questoes.map((q) => q.id));

  await dbDelete('provas', provaId);
  await dbDeleteByIndex('documentos', 'by_prova', provaId);
  await dbDeleteByIndex('gabaritos', 'by_prova', provaId);
  await dbDeleteByIndex('questoes', 'by_prova', provaId);

  if (qIds.size > 0) {
    const classificacoes = await dbGetAll('questao_classificacoes');
    for (const c of classificacoes) {
      if (qIds.has(c.questaoId)) await dbDelete('questao_classificacoes', c.id);
    }
  }
}

// Exporta snapshot completo do Raio-X (sem blobs binários pesados para manter JSON portátil)
export async function exportRaioXBackup(): Promise<string> {
  const snapshot: Record<string, unknown[]> = {};
  for (const name of STORE_NAMES) {
    const rows = await dbGetAll(name);
    if (name === 'documentos') {
      snapshot[name] = (rows as DocumentoProva[]).map((d) => {
        const { blob: _omit, ...rest } = d;
        return rest;
      });
    } else {
      snapshot[name] = rows;
    }
  }
  return JSON.stringify(
    {
      schema: 'prf_raiox_cebraspe_v1',
      exportedAt: new Date().toISOString(),
      stores: snapshot,
    },
    null,
    2
  );
}

// Restaura backup validando formato
export async function importRaioXBackup(jsonText: string): Promise<boolean> {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || parsed.schema !== 'prf_raiox_cebraspe_v1' || !parsed.stores) return false;
    for (const name of STORE_NAMES) {
      const items = parsed.stores[name];
      if (Array.isArray(items) && items.length > 0) {
        await dbPutMany(name, items);
      }
    }
    return true;
  } catch {
    return false;
  }
}
