import axios from 'axios';

const api = axios.create({
  baseURL: 'https://nfce-container.neemindev.com/api/nfce',
  withCredentials: true
});

const NfceService = {
  emitente: async () => (await api.get('/emitente')).data,
  configurar: async (empresaId, dados) => (await api.post('/configuracao', dados, {
    headers: { 'X-Empresa-Id': String(empresaId) }
  })).data,
  emitirNota: async (emitente, nota) => (await api.post('/emitir/' + emitente.empresaId, nota, {
    headers: { 'X-Emitente': emitente.cnpj }
  })).data,
};

export default NfceService;
