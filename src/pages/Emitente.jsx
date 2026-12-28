import React, { useEffect, useState } from 'react';
import api from '../services/NfceService';


export function erroFiscal(error) {
  const status = error.response?.status;
  if (status === 401 || status === 403) return 'Sessão expirada ou acesso sem permissão. Entre novamente no GesteX.';
  if (status === 409) return 'Confira o vínculo da empresa, o CNPJ e a configuração de homologação antes de continuar.';
  if (status === 400) return 'Confira o CNPJ e os dados fiscais informados.';
  return 'Não foi possível concluir a solicitação. Confira a configuração na Focus e o status da nota antes de tentar novamente.';
}

export default function Emitente({ dados, atualizar }) {
  const [erro, setErro] = useState('');
  const [editando, editar] = useState(false);
  const [salvando, salvar] = useState(false);


  useEffect(() => {
    let ativo = true;
    api.emitente().then(info => {
      if (ativo) atualizar(info);
    }).catch(e => { if (ativo) setErro(erroFiscal(e)); });
    return () => { ativo = false; };
  }, [atualizar]);

  async function configurar(event) {
    event.preventDefault();
    const valores = Object.fromEntries(new FormData(event.currentTarget));

    salvar(true);
    setErro('');
    try {
      atualizar(await api.configurar(dados.empresaId, valores));
      editar(false);
    } catch (e) {
      setErro(erroFiscal(e));
    } finally {
      salvar(false);
    }
  }

  return (
    <section className="form-section" style={{ color: '#e2e8f0' }}>
      <h2>DADOS DO EMITENTE</h2>
      {!dados && !erro && <p>Consultando a empresa autenticada…</p>}
      {erro && <p role="alert">{erro}</p>}
      {!dados && erro && <a style={{ color: '#93c5fd' }} href="https://gestex.neemindev.com/">Entrar no GesteX</a>}
      {dados && <>
        <div className="form-row">
          <div className="form-group"><label>Empresa</label><strong>{dados.nomeEmpresa}</strong></div>
          <div className="form-group"><label>CNPJ</label><strong>{dados.cnpj || 'Não informado'}</strong></div>

        </div>
        <div className="form-row">
          <div className="form-group"><label>Inscrição estadual</label>{dados.inscricao || 'Não informada'}</div>

          <div className="form-group"><label>Ambiente</label>Homologação</div>
        </div>
        {!dados.habilitada && <p role="status">{dados.mensagem}</p>}
        {dados.configurar && !editando &&
          <button type="button" onClick={() => {

            editar(true);
          }}>Configuração fiscal</button>}
        {editando && <form onSubmit={configurar} autoComplete="off">
          <p>Cadastre o emitente na <a style={{color:'#93c5fd'}} target="_blank" rel="noreferrer" href="https://doc.focusnfe.com.br/docs/como-cadastrar-uma-empresa">Focus NF-e</a> e informe o token de homologação deste CNPJ. Salvar não emite nota.</p>
          <div className="form-row">
            <div className="form-group"><label htmlFor="doc-fiscal">CNPJ da empresa</label>
              <input id="doc-fiscal" name="cnpj" required maxLength={18} defaultValue={dados.cnpj} readOnly={!!dados.cnpj}/></div>
            <div className="form-group"><label htmlFor="inscricao">Inscrição estadual (se aplicável)</label>
              <input id="inscricao" name="inscricao" maxLength={20} defaultValue={dados.inscricao || ''}/></div>
          </div>

          <div className="form-group"><label htmlFor="token-hml">Token de homologação da Focus</label>
            <input id="token-hml" type="password" autoComplete="new-password" name="token" minLength={16} maxLength={255} required/></div>
          <button type="submit" disabled={salvando}>Salvar configuração</button>
          <button type="button" disabled={salvando} onClick={() => { editar(false); setErro(''); }}>Cancelar</button>
        </form>}
      </>}
    </section>
  );
}
