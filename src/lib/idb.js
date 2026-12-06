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
