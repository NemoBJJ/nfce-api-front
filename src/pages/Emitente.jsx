import municipios from './municipios.json';
import React, { useEffect, useState } from 'react';
import api from '../services/NfceService';


const estados = [...new Set(Object.values(municipios).map(local => local.split(' / ')[1]))].sort();
const pendente = 'Este CNPJ precisa de habilitação para emitir. Solicite a ativação ao suporte do GesteX.';

export function erroFiscal(error) {
  const status = error.response?.status;
  if (status === 401 || status === 403) return 'Sessão expirada ou acesso sem permissão. Entre novamente no GesteX.';
  if (status === 424) return pendente;
  if (status === 409) return 'O CNPJ não corresponde ao cadastro autorizado. Confira a empresa selecionada.';
  if (status === 422) return 'Cadastro recusado. Confira os dados fiscais, a validade do certificado e a senha.';
  if (status === 503) return 'Cadastro fiscal temporariamente indisponível. Procure o suporte do GesteX.';
  if (status === 400) return 'Confira o CNPJ e os dados fiscais informados.';
  return 'Não foi possível concluir a solicitação. Confira a configuração fiscal e o status da nota antes de tentar novamente.';
}

export default function Emitente({ dados, atualizar }) {
  const [uf, setUf] = useState('');
  const [ibge, setIbge] = useState('');
  const [erro, setErro] = useState('');
  const [editando, editar] = useState(false);
  const [salvando, salvar] = useState(false);


  useEffect(() => {
    let ativo = true;
    api.emitente().then(info => {
      if (ativo) {
        atualizar(info);
        setUf(municipios[info.ibge]?.split(' / ')[1] || '');
        setIbge(info.ibge || '');
        editar(!!info.configurar && !info.habilitada && info.disponivel !== false);
      }
    }).catch(e => { if (ativo) setErro(erroFiscal(e)); });
    return () => { ativo = false; };
  }, [atualizar]);

  async function configurar(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const arquivo = form.get('certificado');
    form.delete('certificado');
    const valores = Object.fromEntries(form);
    if (dados.disponivel !== false && (valores.ibge || !dados.vinculado)) {
      const local = municipios[valores.ibge];
      if (!local) { setErro('Confira o código IBGE do município.'); return; }
      [valores.municipio, valores.uf] = local.split(' / ');
    }
    salvar(true);
    setErro('');
    try {
      if (dados.disponivel === false) {
        const cnpj = valores.cnpj.replace(/[^0-9]/g, '');
        if (cnpj.length !== 14) { setErro('Confira o CNPJ informado.'); return; }
        const atual = await api.emitente();
        if (atual.empresaId !== dados.empresaId || (atual.cnpj && atual.cnpj !== valores.cnpj.replace(/[^0-9]/g,''))) {
          setErro('O CNPJ não corresponde à empresa autenticada.');
          return;
        }
        atualizar(atual);
        if (atual.habilitada) editar(false);
        else setErro(atual.mensagem || pendente);
        return;
      }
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
      const resposta = await api.configurar(dados.empresaId, valores);
      atualizar(resposta);
      editar(false);
    } catch (e) {
      setErro(e.response ? erroFiscal(e) : "Não foi possível confirmar o cadastro. Atualize a página antes de tentar novamente.");
    } finally {
      salvar(false);
    }
  }

  return (
    <section className="form-section" style={{ color: '#e2e8f0' }}>
      <h2>Dados do emitente</h2>
      {!dados && !erro && <p>Consultando a empresa autenticada…</p>}
      {erro && !editando && <p role="alert">{erro}</p>}
      {!dados && erro && <a style={{ color: '#93c5fd' }} href="https://gestex.neemindev.com/">Entrar no GesteX</a>}
      {dados && <>
        {!editando && <>
        <div className="form-row">
          <div className="form-group"><label>Empresa</label><strong>{dados.nomeEmpresa}</strong></div>
          <div className="form-group"><label>CNPJ</label><strong>{dados.cnpj || 'Não informado'}</strong></div>

        </div>
        <div className="form-row">
          <div className="form-group"><label>Inscrição estadual</label>{dados.inscricao || 'Não informada'}</div>

          <div className="form-group"><label>Ambiente</label>Homologação</div>
        </div>
        </>}
        {!dados.habilitada && <p role="status">{dados.mensagem}</p>}
        {dados.configurar && !editando &&
          <button type="button" onClick={() => {

            editar(true);
          }}>Preencher dados do emitente</button>}
        {editando && <form onSubmit={configurar} autoComplete="off">
          <p>{dados.disponivel === false ? 'Confira apenas o CNPJ. Os demais campos são opcionais e não serão salvos nesta etapa.' :
            'Confira os dados da empresa. A emissão é feita separadamente.'}</p>
          <div className="form-row">
            <div className="form-group"><label htmlFor="doc-fiscal">CNPJ da empresa</label>
              <input id="doc-fiscal" name="cnpj" required maxLength={18} defaultValue={dados.cnpj} readOnly={!!dados.cnpj}/></div>
            <div className="form-group"><label htmlFor="inscricao">Inscrição estadual (se aplicável)</label>
              <input id="inscricao" name="inscricao" maxLength={20} defaultValue={dados.inscricao || ''}/></div>
          </div>
          {(!dados.vinculado || !dados.disponivel) && (<div className="form-row">
            <div className="form-group"><label htmlFor="razao">Razão social</label>
              <input id="razao" name="razaoSocial" required={dados.disponivel !== false} maxLength={200} defaultValue={dados.razaoSocial || dados.nomeEmpresa || ''}/></div>
            <div className="form-group"><label htmlFor="uf-emitente">UF</label>
              <select id="uf-emitente" required={dados.disponivel !== false} value={uf} style={{padding:12,borderRadius:8}}
                onChange={e => { setUf(e.target.value); setIbge(''); }}>
                <option value="">Selecione</option>
                {estados.map(sigla => <option key={sigla}>{sigla}</option>)}
              </select>
            </div>
            <div className="form-group"><label htmlFor="ibge">Município</label>
              <select id="ibge" name="ibge" required={dados.disponivel !== false} value={ibge} onChange={e => setIbge(e.target.value)}
                style={{padding:12,borderRadius:8,maxWidth:'100%'}}>
                <option value="">Selecione</option>
                {uf && Object.entries(municipios).filter(([,local]) => local.endsWith(' / ' + uf))
                  .sort((a,b) => a[1].localeCompare(b[1],'pt-BR'))
                  .map(([codigo,local]) => <option key={codigo} value={codigo}>{local.split(' / ')[0]}</option>)}
              </select>
            </div>
          </div>)}
          {(!dados.vinculado || !dados.disponivel) && <>
            <div className="form-row">
              <div className="form-group"><label htmlFor="fiscal-regime">Regime tributário</label>
                <select id="fiscal-regime" name="regimeFiscal" required={dados.disponivel !== false} defaultValue="" style={{padding:12,borderRadius:8}}>
                  <option value="">Selecione</option>
                  <option value="1">Simples Nacional</option>
                  <option value="2">Simples Nacional com excesso de sublimite</option>
                  <option value="3">Regime normal</option>
                  <option value="4">MEI</option>
                </select></div>
              <div className="form-group"><label htmlFor="email-fiscal">E-mail da empresa</label>
                <input id="email-fiscal" name="email" type="email" required={dados.disponivel !== false} maxLength={200}/></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label htmlFor="cep-fiscal">CEP (8 dígitos)</label>
                <input id="cep-fiscal" name="cep" inputMode="numeric" pattern="[0-9]{8}" required={dados.disponivel !== false}/></div>
              <div className="form-group"><label htmlFor="rua-fiscal">Logradouro</label>
                <input id="rua-fiscal" name="logradouro" maxLength={150} required={dados.disponivel !== false}/></div>
              <div className="form-group"><label htmlFor="numero-fiscal">Número</label>
                <input id="numero-fiscal" name="numero" maxLength={60} required={dados.disponivel !== false}/></div>
              <div className="form-group"><label htmlFor="bairro-fiscal">Bairro</label>
                <input id="bairro-fiscal" name="bairro" maxLength={100} required={dados.disponivel !== false}/></div>
            </div>
            {dados.disponivel !== false && <div className="form-row">
              <div className="form-group"><label htmlFor="certificado">Certificado digital A1 (.pfx ou .p12)</label>
                <input id="certificado" type="file" name="certificado" required={dados.disponivel !== false} accept=".pfx,.p12"/></div>
              <div className="form-group"><label htmlFor="senha-cert">Senha do certificado</label>
                <input id="senha-cert" type="password" name="senha" autoComplete="new-password" required={dados.disponivel !== false} maxLength={255}/></div>
            </div>}
          </>}
          {dados.disponivel !== false && <div className="form-row">
            <div className="form-group"><label htmlFor="id-csc">Identificador CSC da SEFAZ (se aplicável)</label>
              <input id="id-csc" name="idCsc" pattern="[0-9]{1,6}"/></div>
            <div className="form-group"><label htmlFor="csc">CSC da SEFAZ de homologação (se aplicável)</label>
              <input id="csc" name="csc" type="password" autoComplete="new-password" maxLength={255}/></div>
          </div>}
          {erro && <p role="alert">{erro}</p>}
          <button type="submit" disabled={salvando}>{salvando ? 'Aguarde…' : dados.disponivel === false ? 'Verificar habilitação' : 'Salvar emitente'}</button>
          <button type="button" disabled={salvando} onClick={() => { editar(false); setErro(''); }}>Cancelar</button>
        </form>}
      </>}
    </section>
  );
}
