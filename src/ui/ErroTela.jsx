import { Component } from 'react'
import { ler, apagarTudo } from '../lib/idb.js'
import { baixar } from '../lib/exportar.js'

// Última rede de segurança: se uma tela quebrar, o usuário ainda consegue salvar os dados e recomeçar.
export default class ErroTela extends Component {
  state = { erro: null }
  static getDerivedStateFromError(erro) { return { erro } }
  salvar = async () => {
    try { baixar('prumo-backup-recuperado.json', JSON.stringify(await ler()), 'application/json') } catch { /* sem dados legíveis */ }
  }
  restaurar = async () => {
    if (!window.confirm('Apagar os dados deste aparelho e voltar à demonstração? Salve o backup antes.')) return
    try { await apagarTudo() } catch { /* ignora */ }
    window.location.hash = '#/'
    window.location.reload()
  }
  render() {
    if (!this.state.erro) return this.props.children
    return (
      <div className="boot" role="alert" style={{ display: 'grid', gap: 12, justifyItems: 'center', textAlign: 'center', padding: 24 }}>
        <b>Algo deu errado nesta tela.</b>
        <span className="muted">Seus dados continuam no aparelho. Salve uma cópia e recarregue.</span>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button className="btn" onClick={() => window.location.reload()}>Recarregar</button>
          <button className="btn" onClick={this.salvar}>Salvar cópia dos dados</button>
          <button className="btn" onClick={this.restaurar}>Restaurar demonstração</button>
        </div>
      </div>
    )
  }
}
