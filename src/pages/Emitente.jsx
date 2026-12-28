import municipios from './municipios.json';
import React, { useEffect, useState } from 'react';
import api from '../services/NfceService';


export function erroFiscal(error) {
  const status = error.response?.status;
  if (status === 401 || status === 403) return 'Sessão expirada ou acesso sem permissão. Entre novamente no GesteX.';
  if (status === 409) return 'Confira o vínculo da empresa, o CNPJ e a configuração de homologação antes de continuar.';
  if (status === 422) return 'Cadastro recusado. Confira os dados fiscais, a validade do certificado e a senha.';
  if (status === 503) return 'Cadastro fiscal temporariamente indisponível. Procure o suporte do GesteX.';
  if (status === 400) return 'Confira o CNPJ e os dados fiscais informados.';
  return 'Não foi possível concluir a solicitação. Confira a configuração fiscal e o status da nota antes de tentar novamente.';
}

export default function Emitente({ dados, atualizar }) {
  const [ibge, setIbge] = useState('');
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
    const form = new FormData(event.currentTarget);
    const arquivo = form.get('certificado');
    form.delete('certificado');
    const valores = Object.fromEntries(form);
    if (valores.ibge || !dados.vinculado) {
      const local = municipios[valores.ibge];
      if (!local) { setErro('Confira o código IBGE do município.'); return; }
      [valores.municipio, valores.uf] = local.split(' / ');
    }
    salvar(true);
    setErro('');
    try {
      if (arquivo) {
        if (arquivo.size === 0 || arquivo.size > 512000) {
          setErro('Selecione um certificado A1 de até 500 KB.');
          return;
        }
        valores.certificado = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.onerror = reject;
          reader.readAsDataURL(arquivo);
        });
      }
      atualizar(await api.configurar(dados.empresaId, valores));
      editar(false);
    } catch (e) {
      setErro(e.response ? erroFiscal(e) : "Não foi possível confirmar o cadastro. Atualize a página antes de tentar novamente.");
    } finally {
      salvar(false);
    }
  }

  return (
    <section className="form-section" style={{ color: '#e2e8f0' }}>
      <h2>DADOS DO EMITENTE</h2>
      {!dados && !erro && <p>Consultando a empresa autenticada…</p>}
      {erro && !editando && <p role="alert">{erro}</p>}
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
        {dados.configurar && dados.disponivel !== false && !editando &&
          <button type="button" onClick={() => {

            editar(true);
          }}>Configuração fiscal</button>}
        {editando && <form onSubmit={configurar} autoComplete="off">
          <p>{dados.vinculado ? 'Vamos habilitar este modelo para o emitente já vinculado ao GesteX.' :
            'O GesteX cadastrará sua empresa para emissão em homologação. Salvar não emite nota.'}</p>
          <div className="form-row">
            <div className="form-group"><label htmlFor="doc-fiscal">CNPJ da empresa</label>
              <input id="doc-fiscal" name="cnpj" required maxLength={18} defaultValue={dados.cnpj} readOnly={!!dados.cnpj}/></div>
            <div className="form-group"><label htmlFor="inscricao">Inscrição estadual (se aplicável)</label>
              <input id="inscricao" name="inscricao" maxLength={20} defaultValue={dados.inscricao || ''}/></div>
          </div>
          {!dados.vinculado && (<div className="form-row">
            <div className="form-group"><label htmlFor="razao">Razão social</label>
              <input id="razao" name="razaoSocial" required maxLength={200} defaultValue={dados.razaoSocial || ''}/></div>
            <div className="form-group"><label htmlFor="ibge">Código IBGE do município</label>
              <input id="ibge" name="ibge" required pattern="[0-9]{7}" value={ibge} onChange={e => setIbge(e.target.value)}/>
              {municipios[ibge]}</div>
          </div>)}
          {!dados.vinculado && <>
            <div className="form-row">
              <div className="form-group"><label htmlFor="fiscal-regime">Regime tributário</label>
                <select id="fiscal-regime" name="regimeFiscal" required defaultValue="" style={{padding:12,borderRadius:8}}>
                  <option value="">Selecione</option>
                  <option value="1">Simples Nacional</option>
                  <option value="2">Simples Nacional com excesso de sublimite</option>
                  <option value="3">Regime normal</option>
                  <option value="4">MEI</option>
                </select></div>
              <div className="form-group"><label htmlFor="email-fiscal">E-mail da empresa</label>
                <input id="email-fiscal" name="email" type="email" required maxLength={200}/></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label htmlFor="cep-fiscal">CEP (8 dígitos)</label>
                <input id="cep-fiscal" name="cep" inputMode="numeric" pattern="[0-9]{8}" required/></div>
              <div className="form-group"><label htmlFor="rua-fiscal">Logradouro</label>
                <input id="rua-fiscal" name="logradouro" maxLength={150} required/></div>
              <div className="form-group"><label htmlFor="numero-fiscal">Número</label>
                <input id="numero-fiscal" name="numero" maxLength={60} required/></div>
              <div className="form-group"><label htmlFor="bairro-fiscal">Bairro</label>
                <input id="bairro-fiscal" name="bairro" maxLength={100} required/></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label htmlFor="certificado">Certificado digital A1 (.pfx ou .p12)</label>
                <input id="certificado" type="file" name="certificado" required accept=".pfx,.p12"/></div>
              <div className="form-group"><label htmlFor="senha-cert">Senha do certificado</label>
                <input id="senha-cert" type="password" name="senha" autoComplete="new-password" required maxLength={255}/></div>
            </div>
          </>}
          <div className="form-row">
            <div className="form-group"><label htmlFor="id-csc">Identificador CSC da SEFAZ (se aplicável)</label>
              <input id="id-csc" name="idCsc" pattern="[0-9]{1,6}"/></div>
            <div className="form-group"><label htmlFor="csc">CSC da SEFAZ de homologação (se aplicável)</label>
              <input id="csc" name="csc" type="password" autoComplete="new-password" maxLength={255}/></div>
          </div>
          {erro && <p role="alert">{erro}</p>}
          <button type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar configuração'}</button>
          <button type="button" disabled={salvando} onClick={() => { editar(false); setErro(''); }}>Cancelar</button>
        </form>}
      </>}
    </section>
  );
}
