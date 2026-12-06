// Fotos da OS: câmera traseira no celular, redimensionadas no aparelho (até 1024 px, JPEG 0,7) antes de gravar.
import { useCallback, useState } from 'react'
import { Camera } from 'lucide-react'
import { useStore } from '../../lib/store.jsx'
import { dimensoesFoto } from '../../domain/model.js'
import { dataHora } from '../../lib/format.js'
import { Dialogo, Campo } from '../../ui/kit.jsx'
import { Secao } from './comum.jsx'

const LIMITE = 8

// Arquivo de imagem → dataUrl JPEG reduzido. O navegador aplica a orientação EXIF ao desenhar no canvas.
function reduzir(arquivo) {
  return new Promise((ok, falha) => {
    const url = URL.createObjectURL(arquivo)
    const img = new Image()
    img.onload = () => {
      const { w, h } = dimensoesFoto(img.naturalWidth, img.naturalHeight)
      const c = document.createElement('canvas')
      c.width = w; c.height = h
      c.getContext('2d').drawImage(img, 0, 0, w, h)
      URL.revokeObjectURL(url)
      w ? ok(c.toDataURL('image/jpeg', 0.7)) : falha(new Error('imagem vazia'))
    }
    img.onerror = () => { URL.revokeObjectURL(url); falha(new Error('imagem ilegível')) }
    img.src = url
  })
}

export default function Fotos({ o, podeAdicionar, podeRemover }) {
  const { act, avisar } = useStore()
  const [nova, setNova] = useState(null) // { dataUrl, legenda }
  const [ver, setVer] = useState(null)
  const [lendo, setLendo] = useState(false)
  const [confirma, setConfirma] = useState(false)
  const fecharVer = useCallback(() => { setVer(null); setConfirma(false) }, [])
  const fotos = o.fotos || []
  const cheio = fotos.length >= LIMITE

  const escolher = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (!f.type.startsWith('image/')) { avisar('Escolha um arquivo de imagem', 'erro'); return }
    setLendo(true)
    try { setNova({ dataUrl: await reduzir(f), legenda: '' }) } catch { avisar('Não foi possível ler esta imagem. Tente outra foto.', 'erro') }
    setLendo(false)
  }
  const salvar = () => {
    act('os/foto/add', { id: o.id, dataUrl: nova.dataUrl, legenda: nova.legenda.trim() })
    setNova(null)
    avisar('Foto anexada')
  }

  return (
    <Secao id="sec-fotos" titulo="Fotos" sub={`${fotos.length} de ${LIMITE}`}>
      {fotos.length ? (
        <ul className="os-fotos">
          {fotos.map((f, i) => (
            <li key={f.id}>
              <button type="button" className="os-foto" onClick={() => setVer(f)} aria-label={`Ver foto ${i + 1}${f.legenda ? `: ${f.legenda}` : ''}`}>
                <img src={f.dataUrl} alt="" />
              </button>
              <span className="os-quem">{f.legenda || 'Sem legenda'}</span>
            </li>
          ))}
        </ul>
      ) : <p className="os-vazio">Nenhuma foto. Fotografe o defeito antes e o serviço depois: vale mais que texto longo.</p>}

      {podeAdicionar && !nova ? (
        cheio ? <p className="os-ajuda os-mt">Limite de {LIMITE} fotos atingido. Remova uma para anexar outra.</p> : (
          <label className="btn os-noprint os-mt os-file">
            <Camera aria-hidden="true" />{lendo ? 'Preparando a foto…' : 'Tirar ou anexar foto'}
            <input type="file" accept="image/*" capture="environment" className="sr" onChange={escolher} disabled={lendo} />
          </label>
        )
      ) : null}

      {nova ? (
        <div className="os-form os-foto-nova">
          <img src={nova.dataUrl} alt="Prévia da foto a anexar" />
          <Campo rotulo="Legenda">
            {(id) => <input id={id} className="input" value={nova.legenda} placeholder="Ex.: mordente com o teflon gasto" onChange={(e) => setNova({ ...nova, legenda: e.target.value })} />}
          </Campo>
          <div className="os-linha-form">
            <button type="button" className="btn" onClick={salvar}>Anexar foto</button>
            <button type="button" className="btn ghost" onClick={() => setNova(null)}>Descartar</button>
          </div>
        </div>
      ) : null}

      {ver ? (
        <Dialogo titulo={ver.legenda || 'Foto da OS'} onClose={fecharVer} largo rodape={podeRemover(ver) ? (
          // Dois toques para remover: o foco inicial do diálogo cai neste botão.
          <button type="button" className="btn danger" onClick={() => {
            if (!confirma) { setConfirma(true); return }
            act('os/foto/remover', { id: o.id, fotoId: ver.id }); fecharVer(); avisar('Foto removida')
          }}>{confirma ? 'Confirmar remoção' : 'Remover foto'}</button>
        ) : null}>
          <img className="os-foto-grande" src={ver.dataUrl} alt={ver.legenda || 'Foto anexada à OS'} />
          <p className="os-quem">{ver.por || 'Autor não registrado'}{ver.em ? ` · ${dataHora(Date.parse(ver.em))}` : ''}</p>
        </Dialogo>
      ) : null}
    </Secao>
  )
}
