// Reduz a foto no aparelho antes de guardar: no máximo `max` px de lado, JPEG. Foto de celular tem 3 a 8 MB; guardamos ~80 KB.
export async function reduzirImagem(arquivo, max = 1024, qualidade = 0.7) {
  const url = URL.createObjectURL(arquivo)
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Não foi possível abrir a imagem')); i.src = url })
    const esc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(img.naturalWidth * esc))
    c.height = Math.max(1, Math.round(img.naturalHeight * esc))
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', qualidade)
  } finally {
    URL.revokeObjectURL(url)
  }
}
