// Armazenamento no aparelho com IndexedDB (aguenta fotos e assinaturas; o localStorage não). Um único documento.
const DB = 'prumo'
const STORE = 'estado'

const abre = () => new Promise((res, rej) => {
  if (typeof indexedDB === 'undefined') return rej(new Error('IndexedDB indisponível'))
  const r = indexedDB.open(DB, 1)
  r.onupgradeneeded = () => r.result.createObjectStore(STORE)
  r.onsuccess = () => res(r.result)
  r.onerror = () => rej(r.error)
})

export async function ler(chave = 'doc') {
  const db = await abre()
  return new Promise((res, rej) => {
    const q = db.transaction(STORE).objectStore(STORE).get(chave)
    q.onsuccess = () => res(q.result ?? null)
    q.onerror = () => rej(q.error)
  })
}

export async function gravar(valor, chave = 'doc') {
  const db = await abre()
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(valor, chave)
    tx.oncomplete = () => res()
    tx.onerror = () => rej(tx.error)
  })
}

export async function apagar(chave = 'doc') {
  const db = await abre()
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(chave)
    tx.oncomplete = () => res()
    tx.onerror = () => rej(tx.error)
  })
}

// Grava e apaga várias chaves numa transação só. entradas: [[chave, valor], ...]
export async function gravarLote(entradas, apagarChaves = []) {
  const db = await abre()
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite')
    const st = tx.objectStore(STORE)
    for (const [k, v] of entradas) st.put(v, k)
    for (const k of apagarChaves) st.delete(k)
    tx.oncomplete = () => res()
    tx.onerror = () => rej(tx.error)
  })
}

// Lê as chaves dadas e devolve { chave: valor }.
export async function lerChaves(chaves) {
  const db = await abre()
  const st = db.transaction(STORE).objectStore(STORE)
  const pares = await Promise.all(chaves.map((k) => new Promise((res, rej) => { const q = st.get(k); q.onsuccess = () => res([k, q.result]); q.onerror = () => rej(q.error) })))
  return Object.fromEntries(pares)
}

// Apaga tudo (restaurar demonstração).
export async function apagarTudo() {
  const db = await abre()
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).clear()
    tx.oncomplete = () => res()
    tx.onerror = () => rej(tx.error)
  })
}
