import { fireEvent, render, screen } from '@testing-library/react';
import Emissao from './EmissaoNfce';
import api from '../services/NfceService';

jest.mock('../services/NfceService', () => ({
  emitente: jest.fn(), configurar: jest.fn(), emitirNota: jest.fn()
}));

const empresa = {empresaId: 38, nomeEmpresa: 'Loja exemplo', cnpj:'11222333000181',
  ibge:'2408102', configurar:true, habilitada:true};
beforeEach(() => jest.clearAllMocks());

test('carrega o emitente sem emitir', async () => {
  api.emitente.mockResolvedValue(empresa);
  render(<Emissao/>);
  await screen.findByText('Loja exemplo');
  expect(screen.getByText(empresa.cnpj)).toBeTruthy();

  expect(screen.getByRole('button',{name:/Emitir/}).disabled).toBe(false);
  expect(api.emitirNota).not.toHaveBeenCalled();
});

test('falta de configuração bloqueia emissão e permite abrir e cancelar cadastro', async () => {
  api.emitente.mockResolvedValue({...empresa, habilitada:false, mensagem:'Configuração pendente'});
  render(<Emissao/>);
  await screen.findByText('Configuração pendente');
  expect(screen.getByRole('button',{name:/Emitir/}).disabled).toBe(true);
  fireEvent.click(screen.getByText('Cancelar'));
  expect(api.configurar).not.toHaveBeenCalled();
  expect(api.emitirNota).not.toHaveBeenCalled();
});

test('sessão inválida mantém a emissão bloqueada', async () => {
  api.emitente.mockRejectedValue({response:{status:401}});
  render(<Emissao/>);
  await screen.findByText(/Sessão expirada/);
  expect(screen.getByRole('button',{name:/Emitir/}).disabled).toBe(true);
  expect(api.emitirNota).not.toHaveBeenCalled();
});

test('cadastro integrado solicita o certificado sem conta ou credencial externa', async () => {
  api.emitente.mockResolvedValue({...empresa, habilitada:false, disponivel:true});
  render(<Emissao/>);
  await screen.findByText('Salvar emitente');
  expect(screen.getByLabelText(/Certificado digital/)).toBeTruthy();
  expect(document.querySelector('input[name=token],a[href*="focusnfe"]')).toBeNull();
  expect(screen.queryByText(/Focus/i)).toBeNull();
});

test('vínculo existente dispensa reenvio do certificado', async () => {
  api.emitente.mockResolvedValue({...empresa, habilitada:false, vinculado:true, disponivel:true});
  render(<Emissao/>);
  await screen.findByText('Salvar emitente');
  expect(screen.queryByLabelText(/Certificado digital/)).toBeNull();
  expect(api.configurar).not.toHaveBeenCalled();
});

test('CNPJ pendente não exige certificado nem credenciais', async () => {
  api.emitente.mockResolvedValue({...empresa, habilitada:false, disponivel:false, mensagem:'Solicite a ativação ao suporte do GesteX.'});
  render(<Emissao/>);
  fireEvent.click(await screen.findByText('Preencher dados do emitente'));
  expect(screen.getByLabelText('Razão social')).toBeTruthy();
  expect(screen.getByLabelText('Município')).toBeTruthy();
  expect(screen.getByLabelText('Logradouro')).toBeTruthy();
  expect(screen.queryByLabelText(/Certificado digital/)).toBeNull();
  expect(screen.getByRole('button',{name:/Emitir/}).disabled).toBe(true);
  expect(api.emitirNota).not.toHaveBeenCalled();
});
