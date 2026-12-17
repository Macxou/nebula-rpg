export interface SaveEnvelope<TState> {
  schemaVersion: number;
  savedAt: number;
  state: TState;
}

export interface SaveRepository<TState> {
  load(): Promise<SaveEnvelope<TState> | null>;
  save(state: TState, schemaVersion?: number): Promise<void>;
  clear(): Promise<void>;
}

const DATABASE_NAME = "nebula-rpg";
const DATABASE_VERSION = 1;
const STORE_NAME = "game";
const SAVE_KEY = "current";

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is not available in this environment"));
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      resolve(database);
    };

    request.onerror = () => reject(request.error ?? new Error("Unable to open save database"));
    request.onblocked = () => reject(new Error("Save database upgrade is blocked by another open tab"));
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
  });
}

export function createIndexedDbSaveRepository<TState>(
  now: () => number = Date.now
): SaveRepository<TState> {
  return {
    async load() {
      const database = await openDatabase();
      try {
        const transaction = database.transaction(STORE_NAME, "readonly");
        const result = await requestResult<SaveEnvelope<TState> | undefined>(
          transaction.objectStore(STORE_NAME).get(SAVE_KEY)
        );
        if (!result) return null;
        if (
          !Number.isInteger(result.schemaVersion) ||
          result.schemaVersion < 1 ||
          !Number.isFinite(result.savedAt) ||
          result.state === undefined
        ) {
          throw new Error("Stored save is invalid");
        }
        return result;
      } finally {
        database.close();
      }
    },

    async save(state, schemaVersion = 1) {
      if (!Number.isInteger(schemaVersion) || schemaVersion < 1) {
        throw new RangeError("schemaVersion must be a positive integer");
      }
      const database = await openDatabase();
      try {
        const transaction = database.transaction(STORE_NAME, "readwrite");
        transaction.objectStore(STORE_NAME).put(
          { schemaVersion, savedAt: now(), state } satisfies SaveEnvelope<TState>,
          SAVE_KEY
        );
        await new Promise<void>((resolve, reject) => {
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error ?? new Error("Unable to save game"));
          transaction.onabort = () => reject(transaction.error ?? new Error("Game save was aborted"));
        });
      } finally {
        database.close();
      }
    },

    async clear() {
      const database = await openDatabase();
      try {
        const transaction = database.transaction(STORE_NAME, "readwrite");
        transaction.objectStore(STORE_NAME).delete(SAVE_KEY);
        await new Promise<void>((resolve, reject) => {
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error ?? new Error("Unable to clear game save"));
          transaction.onabort = () => reject(transaction.error ?? new Error("Clearing game save was aborted"));
        });
      } finally {
        database.close();
      }
    }
  };
}
