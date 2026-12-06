// Foto e assinatura são texto grande (base64). Para não regravar tudo a cada clique, o documento vai sem elas
// e cada imagem fica na própria chave do IndexedDB, gravada uma vez. Na memória o estado continua completo.
export function separa(state) {
  const blobs = {}
  const tira = (item, chave) => {
    if (!item || !item.dataUrl) return item
    blobs[chave] = item.dataUrl
    return { ...item, dataUrl: null, ref: chave }
  }
  const os = state.os.map((o) => ({
    ...o,
    fotos: (o.fotos || []).map((f) => tira(f, `f:${f.id}`)),
    assinaturas: Object.fromEntries(Object.entries(o.assinaturas || {}).map(([q, a]) => [q, tira(a, `a:${o.id}:${q}:${a?.em}`)])),
  }))
  return { doc: { ...state, os }, blobs }
}

export const refsDoDoc = (doc) => doc.os.flatMap((o) => [...(o.fotos || []), ...Object.values(o.assinaturas || {})]).map((x) => x?.ref).filter(Boolean)

export function junta(doc, blobs) {
  const poe = (x) => (x?.ref ? { ...x, dataUrl: blobs[x.ref] ?? null } : x)
  return { ...doc, os: doc.os.map((o) => ({ ...o, fotos: (o.fotos || []).map(poe), assinaturas: Object.fromEntries(Object.entries(o.assinaturas || {}).map(([q, a]) => [q, poe(a)])) })) }
}
