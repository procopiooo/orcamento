/**
 * ==========================================================================
 * GERADOR DE ORÇAMENTOS - PREZZOTO MARTELINHO DE OURO & FUNILARIA
 * Arquivo: script.js
 * ==========================================================================
 */

const CHAVE_RASCUNHO = 'prezzoto_orcamento_draft';
const CHAVE_HISTORICO = 'prezzoto_historico';
const CHAVE_ULTIMO_NUMERO = 'prezzoto_ultimo_numero';
const NUMERO_INICIAL = '#0024';

const TEXTO_PADRAO_LAUDO =
  'Preservação integral da originalidade da pintura de fábrica. Não há necessidade de substituição de componentes estruturais. Veículo liberado para polimento final após conferência das lâmpadas de reflexão.';

// Campos do formulário: chave usada no armazenamento -> id do input e valor de um orçamento novo
const CAMPOS = {
  numero: { id: 'inpNumero', padrao: NUMERO_INICIAL },
  data: { id: 'inpData', padrao: '' },
  validade: { id: 'inpValidade', padrao: '15' },
  clienteNome: { id: 'inpClienteNome', padrao: '' },
  clienteTelefone: { id: 'inpClienteTelefone', padrao: '' },
  clienteDoc: { id: 'inpClienteDoc', padrao: '' },
  clienteEndereco: { id: 'inpClienteEndereco', padrao: 'Goioerê - PR' },
  veiculoModelo: { id: 'inpVeiculoModelo', padrao: '' },
  veiculoPlaca: { id: 'inpVeiculoPlaca', padrao: '' },
  veiculoAno: { id: 'inpVeiculoAno', padrao: '' },
  veiculoCor: { id: 'inpVeiculoCor', padrao: '' },
  veiculoKm: { id: 'inpVeiculoKm', padrao: '' },
  pagamento: { id: 'inpPagamento', padrao: 'PIX / Cartão em até 10x sem juros' },
  prazo: { id: 'inpPrazo', padrao: '2 a 3 dias úteis após aprovação' },
  desconto: { id: 'inpDesconto', padrao: '0' },
  descontoTipo: { id: 'inpDescontoTipo', padrao: 'valor' },
  observacoes: { id: 'inpObservacoes', padrao: '' }
};

// Dados fictícios que a primeira versão trazia preenchidos (removidos de rascunhos antigos)
const EXEMPLOS_ANTIGOS = {
  clienteNome: 'João Pereira da Silva',
  clienteTelefone: '(44) 99876-5432',
  clienteDoc: '123.456.789-00',
  veiculoModelo: 'Toyota Corolla XEi 2.0',
  veiculoPlaca: 'BCK-4E89',
  veiculoAno: '2022/2023',
  veiculoCor: 'Prata Supernova',
  veiculoKm: '38.450 km',
  observacoes: TEXTO_PADRAO_LAUDO
};

let ultimoIdGerado = 0;
let itensOrcamento = [];
let orcamentoId = gerarId();
let telaAtual = 'formulario';
let convite = null; // evento do navegador que permite instalar o app com um toque

document.addEventListener('DOMContentLoaded', () => {
  carregarImagens();
  restaurarRascunho();
  renderizarItensForm();
  atualizarPreview();
  mostrarTela('formulario');
  encerrarAbertura();
  prepararInstalacao();

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      ['modalPartilha', 'modalPdfDownload', 'modalHistorico'].forEach(fecharModal);
    }
  });
});

/**
 * ==========================================================================
 * UTILITÁRIOS
 * ==========================================================================
 */

function el(id) {
  return document.getElementById(id);
}

function setText(id, valor) {
  const alvo = el(id);
  if (alvo) alvo.innerText = valor;
}

function valorCampo(chave) {
  return (el(CAMPOS[chave].id)?.value || '').trim();
}

function gerarId() {
  ultimoIdGerado = Math.max(Date.now(), ultimoIdGerado + 1);
  return ultimoIdGerado;
}

/** Data de hoje no fuso do aparelho (toISOString usaria UTC e viraria o dia às 21h) */
function dataHojeIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatarMoeda(valor) {
  return Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatarDataBR(dataIso) {
  if (!dataIso) return '';
  const partes = dataIso.split('-');
  return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : dataIso;
}

/** Prevenção de XSS ao renderizar dados do usuário no HTML */
function escapeHtml(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/** Número não negativo; qualquer entrada inválida vira 0 */
function numeroPositivo(valor) {
  const n = parseFloat(valor);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function arredondar(valor) {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

/** As imagens vêm embutidas (imagens.js): em file:// o navegador bloqueia o PDF com imagens externas */
function carregarImagens() {
  document.querySelectorAll('[data-imagem]').forEach((alvo) => {
    const src = window.IMAGENS[alvo.dataset.imagem];
    if (alvo.tagName === 'IMG') alvo.src = src;
    else alvo.style.backgroundImage = `url("${src}")`;
  });
}

/** Mostra a tela de carregamento e espera ela aparecer antes de seguir com o trabalho pesado */
function mostrarCarregando(texto) {
  setText('textoCarregando', texto);
  el('telaCarregando').classList.remove('abertura', 'voando', 'oculta');
  return new Promise((pronto) => setTimeout(pronto, 300));
}

function esconderCarregando() {
  el('telaCarregando').classList.add('oculta');
}

/** Espera a animação de abertura terminar; um toque na tela pula direto para o app */
async function encerrarAbertura() {
  const tela = el('telaCarregando');
  tela.addEventListener('click', () => tela.classList.contains('abertura') && esconderCarregando());
  const animacao = tela.querySelector('.abertura-logo').getAnimations?.()[0];
  await animacao?.finished.catch(() => {}); // rejeita quando a abertura é pulada
  // Se a abertura foi pulada ou um PDF já começou a ser gerado, não há mais o que animar
  if (!tela.classList.contains('abertura') || tela.classList.contains('oculta')) return;
  const voo = animacao && (await levarLogoAoTopo(tela));
  if (tela.classList.contains('abertura')) esconderCarregando();
  voo?.cancel(); // devolve o logo ao centro para a tela de "Gerando PDF"
}

/** Move o logo da abertura até a posição e o tamanho exatos do logo do cabeçalho */
async function levarLogoAoTopo(tela) {
  const logo = tela.querySelector('.abertura-logo');
  const destino = el('logoTopo');
  const de = logo.getBoundingClientRect();
  const para = destino.getBoundingClientRect();
  const x = para.left + para.width / 2 - (de.left + de.width / 2);
  const y = para.top + para.height / 2 - (de.top + de.height / 2);

  destino.style.visibility = 'hidden';
  tela.classList.add('voando');
  const voo = logo.animate(
    [{ transform: 'none' }, { transform: `translate(${x}px, ${y}px) scale(${para.width / de.width})` }],
    { duration: 700, easing: 'cubic-bezier(0.65, 0, 0.25, 1)', fill: 'forwards' }
  );
  await voo.finished.catch(() => {});
  destino.style.visibility = '';
  return voo;
}

function abrirModal(id) {
  el(id)?.classList.replace('hidden', 'flex');
}

function fecharModal(id) {
  el(id)?.classList.replace('flex', 'hidden');
}

/**
 * ==========================================================================
 * NAVEGAÇÃO ENTRE TELAS (formulario -> orcamento -> comprovante)
 * ==========================================================================
 */

function mostrarTela(tela) {
  telaAtual = tela;
  document.body.dataset.tela = tela; // usado pelas regras de impressão

  const secoes = { formulario: 'formSection', orcamento: 'previewSection', comprovante: 'comprovanteSection' };
  Object.entries(secoes).forEach(([nome, id]) => {
    el(id).classList.toggle('hidden', nome !== tela);
    el(id).classList.toggle('fade-in', nome === tela);
  });

  const emDocumento = tela !== 'formulario';
  el('navBtnConcluir').classList.toggle('hidden', emDocumento);
  el('navBtnVoltar').classList.toggle('hidden', !emDocumento);
  el('navBtnImprimir').classList.toggle('hidden', !emDocumento);
  el('navBtnPartilharPdf').classList.toggle('hidden', !emDocumento);
  el('navBtnPartilhar').classList.toggle('hidden', tela !== 'orcamento');

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function concluirEVisualizarPDF() {
  if (!valorCampo('clienteNome') || !valorCampo('veiculoModelo')) {
    alert('Por favor, informe ao menos o Nome do Cliente e o Modelo do Veículo para gerar o orçamento.');
    el(valorCampo('clienteNome') ? 'inpVeiculoModelo' : 'inpClienteNome').focus();
    return;
  }

  const repetido = lerHistorico().find((o) => o.id !== orcamentoId && o.numero === valorCampo('numero'));
  if (repetido && !confirm(`O número ${repetido.numero} já foi usado no orçamento de ${repetido.clienteNome}. Deseja usar o mesmo número assim mesmo?`)) {
    el('inpNumero').focus();
    return;
  }

  atualizarPreview();
  salvarNoHistorico();
  mostrarTela('orcamento');
}

function voltarParaEdicao() {
  mostrarTela('formulario');
}

function voltarParaOrcamento() {
  mostrarTela('orcamento');
}

function imprimirDocumento() {
  window.print();
}

/**
 * ==========================================================================
 * ITENS DO ORÇAMENTO
 * ==========================================================================
 */

function subtotalItem(item) {
  return arredondar(item.quantidade * item.valorUnitario);
}

function renderizarItensForm() {
  const container = el('listaItensForm');
  container.innerHTML = '';

  if (itensOrcamento.length === 0) {
    container.innerHTML = `
      <div class="py-6 px-4 text-center border border-dashed border-[#282e42] rounded-xl text-xs text-gray-400">
        <p class="font-medium text-gray-300">Nenhum serviço adicionado.</p>
        <p class="text-[11px] text-gray-500 mt-1">Utilize os atalhos rápidos acima ou clique no botão abaixo para incluir um serviço.</p>
      </div>
    `;
    return;
  }

  const classeInput = 'w-full bg-[#151926] border border-[#2b324a] rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500';

  itensOrcamento.forEach((item, index) => {
    const row = document.createElement('div');
    row.className = 'bg-[#0e111a] border border-[#23293c] rounded-lg p-3 space-y-2.5';
    row.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <span class="text-[11px] font-semibold text-amber-400">#${index + 1}</span>
        <button type="button" onclick="removerItem(${item.id})" class="text-xs text-rose-400 hover:text-rose-300 px-2 py-0.5 rounded hover:bg-rose-500/10 transition" title="Remover item">
          Remover
        </button>
      </div>
      <div>
        <input type="text" id="itemDescricao${item.id}" aria-label="Descrição do item ${index + 1}" value="${escapeHtml(item.descricao)}" oninput="atualizarItemTexto(${item.id}, this.value)" placeholder="Descrição do serviço ou peça" class="${classeInput}" />
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 items-center">
        <div>
          <label for="itemQtd${item.id}" class="block text-[10px] text-gray-400 mb-0.5">Qtd</label>
          <input type="number" id="itemQtd${item.id}" min="0" step="any" inputmode="decimal" value="${item.quantidade}" onfocus="this.select()" oninput="atualizarItemNumero(${item.id}, 'quantidade', this.value)" class="${classeInput}" />
        </div>
        <div>
          <label for="itemValor${item.id}" class="block text-[10px] text-gray-400 mb-0.5">Valor Unitário (R$)</label>
          <input type="number" id="itemValor${item.id}" min="0" step="any" inputmode="decimal" value="${item.valorUnitario}" onfocus="this.select()" oninput="atualizarItemNumero(${item.id}, 'valorUnitario', this.value)" class="${classeInput}" />
        </div>
        <div class="col-span-2 sm:col-span-1 text-right">
          <span class="block text-[10px] text-gray-400 mb-0.5">Subtotal</span>
          <span id="itemSubtotal${item.id}" class="text-xs font-semibold text-amber-400">${formatarMoeda(subtotalItem(item))}</span>
        </div>
      </div>
    `;
    container.appendChild(row);
  });
}

function atualizarItemTexto(id, valor) {
  const item = itensOrcamento.find((i) => i.id === id);
  if (!item) return;
  item.descricao = valor;
  atualizarPreview();
}

/** Atualiza só o subtotal da linha: redesenhar a lista tiraria o foco do campo a cada tecla */
function atualizarItemNumero(id, campo, valor) {
  const item = itensOrcamento.find((i) => i.id === id);
  if (!item) return;
  item[campo] = numeroPositivo(valor);
  setText(`itemSubtotal${id}`, formatarMoeda(subtotalItem(item)));
  atualizarPreview();
}

function adicionarItemRapido(descricao, quantidade, valorUnitario) {
  const id = gerarId();
  itensOrcamento.push({ id, descricao, quantidade, valorUnitario });
  renderizarItensForm();
  atualizarPreview();
  return id;
}

function adicionarNovoItem() {
  const id = adicionarItemRapido('', 1, 0);
  el(`itemDescricao${id}`).focus();
}

function removerItem(id) {
  itensOrcamento = itensOrcamento.filter((i) => i.id !== id);
  renderizarItensForm();
  atualizarPreview();
}

/** Garante itens válidos ao ler do armazenamento local */
function normalizarItens(itens) {
  if (!Array.isArray(itens)) return [];
  return itens.map((i) => ({
    id: gerarId(),
    descricao: String(i.descricao ?? ''),
    quantidade: numeroPositivo(i.quantidade),
    valorUnitario: numeroPositivo(i.valorUnitario)
  }));
}

/**
 * ==========================================================================
 * CÁLCULO E DOCUMENTOS
 * ==========================================================================
 */

/** Única fonte dos totais, usada pelo orçamento, comprovante, WhatsApp e histórico */
function calcularTotais() {
  const subtotal = arredondar(itensOrcamento.reduce((soma, item) => soma + subtotalItem(item), 0));
  const informado = numeroPositivo(valorCampo('desconto'));
  const percentual = valorCampo('descontoTipo') === 'percentual' ? Math.min(informado, 100) : null;
  const desconto = Math.min(subtotal, arredondar(percentual === null ? informado : (subtotal * percentual) / 100));
  return { subtotal, desconto, percentual, total: arredondar(subtotal - desconto) };
}

function rotuloPercentual({ percentual }) {
  return percentual === null ? '' : ` (${percentual.toLocaleString('pt-BR')}%)`;
}

/** Preenche subtotal, desconto e total de um documento; prefixo: 'prev' ou 'comp' */
function preencherTotais(prefixo, idTotal, totais) {
  setText(`${prefixo}Subtotal`, formatarMoeda(totais.subtotal));
  setText(`${prefixo}Desconto`, '- ' + formatarMoeda(totais.desconto));
  setText(`${prefixo}DescontoPercentual`, rotuloPercentual(totais));
  setText(idTotal, formatarMoeda(totais.total));
  el(`${prefixo}LinhaDesconto`).style.display = totais.desconto > 0 ? 'flex' : 'none';
}

function preencherTabela(idTabela, comUnitario) {
  const tabela = el(idTabela);
  if (itensOrcamento.length === 0) {
    tabela.innerHTML = `
      <tr>
        <td colspan="${comUnitario ? 5 : 4}" class="py-5 px-3 text-center text-gray-400 italic text-xs">
          Nenhum serviço ou peça adicionado.
        </td>
      </tr>`;
    return;
  }

  tabela.innerHTML = itensOrcamento
    .map((item, index) => `
      <tr class="${index % 2 === 0 ? 'bg-white' : 'bg-gray-50/60'}">
        <td class="py-2 px-3 text-center text-gray-500 font-mono text-[11px]">${String(index + 1).padStart(2, '0')}</td>
        <td class="py-2 px-3 font-medium text-gray-900">${escapeHtml(item.descricao || 'Item de serviço')}</td>
        <td class="py-2 px-3 text-center text-gray-700">${item.quantidade.toLocaleString('pt-BR')}</td>
        ${comUnitario ? `<td class="py-2 px-3 text-right text-gray-700">${formatarMoeda(item.valorUnitario)}</td>` : ''}
        <td class="py-2 px-3 text-right font-semibold text-gray-900">${formatarMoeda(subtotalItem(item))}</td>
      </tr>`)
    .join('');
}

/** Atualiza a folha A4 do orçamento e salva o rascunho */
function atualizarPreview() {
  setText('prevNumeroDoc', valorCampo('numero') || '---');
  setText('prevDataDoc', formatarDataBR(valorCampo('data')));
  setText('prevValidadeDoc', `${valorCampo('validade') || 15} dias`);

  setText('prevClienteNome', valorCampo('clienteNome') || 'Não informado');
  setText('prevClienteTelefone', valorCampo('clienteTelefone') || 'Não informado');
  setText('prevClienteDoc', valorCampo('clienteDoc') || 'Não informado');
  setText('prevClienteEndereco', valorCampo('clienteEndereco') || 'Não informado');
  setText('prevAssinaturaCliente', valorCampo('clienteNome') || 'Cliente');

  setText('prevVeiculoModelo', valorCampo('veiculoModelo') || 'Não informado');
  setText('prevVeiculoPlacaBadge', valorCampo('veiculoPlaca').toUpperCase() || '---');
  setText('prevVeiculoAno', valorCampo('veiculoAno') || '---');
  setText('prevVeiculoCor', valorCampo('veiculoCor') || '---');
  setText('prevVeiculoKm', valorCampo('veiculoKm') || '---');

  preencherTabela('prevTabelaItens', true);
  const totais = calcularTotais();
  preencherTotais('prev', 'prevTotalGeral', totais);
  setText('formTotal', formatarMoeda(totais.total));

  setText('prevCondPagamento', valorCampo('pagamento') || 'A combinar');
  setText('prevPrazoEntrega', valorCampo('prazo') || 'A combinar');
  setText('prevObservacoes', valorCampo('observacoes') || 'Nenhuma observação informada.');

  salvarRascunho();
}

/** Menus de pagamento e prazo: o valor fica no input, que só aparece em "Outro (digitar)..." */
function escolherOpcao(nome) {
  const opcao = el(`sel${nome}`).value;
  const input = el(`inp${nome}`);
  input.value = opcao === 'outro' ? '' : opcao;
  input.classList.toggle('hidden', opcao !== 'outro');
  if (opcao === 'outro') input.focus();
  atualizarPreview();
}

/** Ajusta o menu ao valor carregado; textos fora da lista aparecem em "Outro" */
function sincronizarMenu(nome) {
  const menu = el(`sel${nome}`);
  const input = el(`inp${nome}`);
  const naLista = [...menu.options].some((o) => o.value === input.value);
  menu.value = naLista ? input.value : 'outro';
  input.classList.toggle('hidden', naLista);
}

function inserirLaudoPadrao() {
  const campo = el('inpObservacoes');
  campo.value = campo.value.trim() ? `${campo.value.trim()}\n${TEXTO_PADRAO_LAUDO}` : TEXTO_PADRAO_LAUDO;
  atualizarPreview();
}

function abrirComprovante() {
  const totais = calcularTotais();
  if (totais.total <= 0) {
    alert('Adicione ao menos um serviço com valor antes de emitir o comprovante.');
    return;
  }

  const cliente = valorCampo('clienteNome');

  const documento = valorCampo('clienteDoc') || 'Não informado';
  const modelo = valorCampo('veiculoModelo');
  const placa = valorCampo('veiculoPlaca').toUpperCase() || '---';
  const agora = new Date();

  setText('compNumeroDoc', valorCampo('numero') || '---');
  setText('compDataEmissao', `${agora.toLocaleDateString('pt-BR')} às ${agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`);
  setText('compDeclCliente', cliente);
  setText('compDeclDoc', documento);
  setText('compDeclVeiculo', modelo);
  setText('compDeclPlaca', placa);
  setText('compDeclValor', formatarMoeda(totais.total));

  setText('compClienteNome', cliente);
  setText('compClienteDoc', documento);
  setText('compClienteTel', valorCampo('clienteTelefone') || 'Não informado');
  setText('compClienteEnd', valorCampo('clienteEndereco') || 'Não informado');
  setText('compAssinaturaCliente', cliente);

  setText('compVeiculoModelo', modelo);
  setText('compVeiculoPlaca', placa);
  setText('compVeiculoAnoCor', `${valorCampo('veiculoAno') || '---'} • ${valorCampo('veiculoCor') || '---'}`);
  setText('compPagamento', valorCampo('pagamento') || 'A combinar');

  preencherTabela('compTabelaItens', false);
  preencherTotais('comp', 'compTotalPago', totais);

  mostrarTela('comprovante');
}

/**
 * ==========================================================================
 * GERAÇÃO E PARTILHA DO PDF
 * ==========================================================================
 */

/**
 * Gera o PDF do documento visível. Em celulares abre a partilha nativa;
 * nos demais casos baixa o arquivo.
 */
async function compartilharPdf(btnElement) {
  const ehComprovante = telaAtual === 'comprovante';
  const tipo = ehComprovante ? 'Comprovante' : 'Orçamento';

  if (typeof html2pdf === 'undefined') {
    alert('O gerador de PDF não foi carregado. Verifique se a pasta "vendor" está junto do index.html.');
    return;
  }

  const numero = valorCampo('numero').replace(/[^a-zA-Z0-9_-]/g, '');
  const cliente = valorCampo('clienteNome').replace(/[^a-zA-Z0-9À-ÿ\s_-]/g, '').replace(/\s+/g, '_');
  const nomeArquivo = `${ehComprovante ? 'Comprovante' : 'Orcamento'}_PREZZOTO_${numero}_${cliente}.pdf`;

  if (btnElement) btnElement.disabled = true;
  await mostrarCarregando('Gerando PDF...');

  try {
    // A classe modo-pdf fixa o layout de A4 mesmo em telas pequenas
    const folha = el(ehComprovante ? 'printAreaComprovante' : 'printArea').cloneNode(true);
    folha.classList.add('modo-pdf');

    const pdfBlob = await html2pdf()
      .set({
        margin: 4,
        filename: nomeArquivo,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, logging: false, scrollY: 0 },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'], avoid: ['tr', '.bloco-inteiro'] }
      })
      .from(folha)
      .outputPdf('blob');

    esconderCarregando();

    const arquivo = new File([pdfBlob], nomeArquivo, { type: 'application/pdf' });
    if (navigator.canShare?.({ files: [arquivo] })) {
      try {
        await navigator.share({ files: [arquivo], title: `${tipo} ${numero} - Prezzoto Martelinho de Ouro` });
        return;
      } catch (erro) {
        if (erro.name === 'AbortError') return; // usuário cancelou
        console.warn('Partilha nativa indisponível, baixando o arquivo:', erro);
      }
    }
    baixarArquivo(pdfBlob, nomeArquivo);
    setText('lblNomeArquivoPdf', nomeArquivo);
    el('btnWhatsappPosPdf').classList.toggle('hidden', ehComprovante);
    abrirModal('modalPdfDownload');
  } catch (erro) {
    esconderCarregando();
    console.error('Erro ao gerar PDF:', erro);
    alert('Não foi possível gerar o PDF: ' + erro.message);
  } finally {
    if (btnElement) btnElement.disabled = false;
  }
}

function baixarArquivo(blob, nome) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/**
 * ==========================================================================
 * WHATSAPP
 * ==========================================================================
 */

function montarMensagemWhatsapp() {
  const totais = calcularTotais();
  const placa = valorCampo('veiculoPlaca').toUpperCase();
  const servicos = itensOrcamento.length
    ? itensOrcamento.map((i) => `• ${i.quantidade.toLocaleString('pt-BR')}x ${i.descricao || 'Item de serviço'} — ${formatarMoeda(subtotalItem(i))}`)
    : ['• (Nenhum serviço discriminado)'];

  return [
    '*PREZZOTO MARTELINHO DE OURO & FUNILARIA*',
    '_Celso Prezzoto Filho • Goioerê/PR_',
    '',
    `Olá, *${valorCampo('clienteNome')}*! Segue a proposta detalhada do seu veículo:`,
    '',
    `📄 *Orçamento:* ${valorCampo('numero')}`,
    `🚗 *Veículo:* ${valorCampo('veiculoModelo')}${placa ? ` (Placa: ${placa})` : ''}`,
    '',
    '🛠️ *SERVIÇOS INCLUSOS:*',
    ...servicos,
    '',
    ...(totais.desconto > 0 ? [`🏷️ *Desconto${rotuloPercentual(totais)}:* - ${formatarMoeda(totais.desconto)}`] : []),
    `💰 *VALOR TOTAL:* ${formatarMoeda(totais.total)}`,
    `💳 *Condição:* ${valorCampo('pagamento') || 'A combinar'}`,
    `⏳ *Prazo de Execução:* ${valorCampo('prazo') || 'A combinar'}`,
    '📍 *Endereço:* Av. Santos Dumont, 100 - Goioerê/PR',
    '',
    'Qualquer dúvida estamos à inteira disposição para agendarmos o seu atendimento!'
  ].join('\n');
}

function partilharOrcamento() {
  el('txtMensagemWhatsapp').value = montarMensagemWhatsapp();
  abrirModal('modalPartilha');
}

async function copiarMensagemWhatsapp() {
  const textarea = el('txtMensagemWhatsapp');
  textarea.select();
  try {
    await navigator.clipboard.writeText(textarea.value);
  } catch {
    document.execCommand('copy');
  }
  setText('labelCopiarTexto', 'Copiado com Sucesso!');
  setTimeout(() => setText('labelCopiarTexto', 'Copiar Texto'), 2000);
}

function abrirNoWhatsapp() {
  const telefone = valorCampo('clienteTelefone').replace(/\D/g, '');
  const mensagem = encodeURIComponent(montarMensagemWhatsapp());

  let url = `https://api.whatsapp.com/send?text=${mensagem}`;
  if (telefone.length >= 10) {
    // Só é DDI quando sobra um número completo depois do 55 (55 também é DDD no RS)
    const temDdi = telefone.startsWith('55') && telefone.length >= 12;
    url = `https://api.whatsapp.com/send?phone=${temDdi ? '' : '55'}${telefone}&text=${mensagem}`;
  }
  window.open(url, '_blank');
}

function abrirWhatsAppComAviso() {
  fecharModal('modalPdfDownload');
  abrirNoWhatsapp();
}

/**
 * ==========================================================================
 * RASCUNHO, NUMERAÇÃO E HISTÓRICO (localStorage)
 * ==========================================================================
 */

function coletarDados() {
  const dados = { versao: 2, id: orcamentoId };
  Object.keys(CAMPOS).forEach((chave) => {
    dados[chave] = el(CAMPOS[chave].id).value;
  });
  dados.itens = itensOrcamento.map(({ descricao, quantidade, valorUnitario }) => ({ descricao, quantidade, valorUnitario }));
  return dados;
}

/** Preenche o formulário; campos ausentes recebem o valor padrão */
function aplicarDados(dados) {
  Object.entries(CAMPOS).forEach(([chave, { id, padrao }]) => {
    el(id).value = dados[chave] ?? padrao;
  });
  if (!el('inpData').value) el('inpData').value = dataHojeIso();
  ['Pagamento', 'Prazo'].forEach(sincronizarMenu);
  orcamentoId = dados.id || gerarId();
  itensOrcamento = normalizarItens(dados.itens);
  renderizarItensForm();
  atualizarPreview();
}

function salvarRascunho() {
  try {
    localStorage.setItem(CHAVE_RASCUNHO, JSON.stringify(coletarDados()));
  } catch (e) {
    console.warn('Não foi possível salvar o rascunho:', e);
  }
}

function restaurarRascunho() {
  let dados = {};
  try {
    dados = JSON.parse(localStorage.getItem(CHAVE_RASCUNHO)) || {};
  } catch (e) {
    console.warn('Erro ao restaurar rascunho:', e);
  }
  if (!dados.versao) {
    Object.entries(EXEMPLOS_ANTIGOS).forEach(([chave, exemplo]) => {
      if (dados[chave] === exemplo) dados[chave] = '';
    });
  }
  aplicarDados(dados);
}

function lerHistorico() {
  try {
    const lista = JSON.parse(localStorage.getItem(CHAVE_HISTORICO));
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

function gravarHistorico(lista) {
  try {
    localStorage.setItem(CHAVE_HISTORICO, JSON.stringify(lista));
  } catch (e) {
    console.error(e);
    alert('Não foi possível salvar o histórico neste navegador. Guarde o PDF deste orçamento.');
  }
}

/** Valor do último grupo de dígitos: "#0024" -> 24 */
function sequencial(numero) {
  const m = String(numero || '').match(/(\d+)\D*$/);
  return m ? parseInt(m[1], 10) : 0;
}

function proximoNumero() {
  const ultimo = localStorage.getItem(CHAVE_ULTIMO_NUMERO);
  // Nada concluído ainda: o número atual não foi usado
  if (!ultimo) return valorCampo('numero') || NUMERO_INICIAL;
  return ultimo.replace(/(\d+)(\D*)$/, (_, n, resto) => String(parseInt(n, 10) + 1).padStart(n.length, '0') + resto);
}

function salvarNoHistorico() {
  const registro = { ...coletarDados(), total: calcularTotais().total };
  gravarHistorico([registro, ...lerHistorico().filter((o) => o.id !== registro.id)]);

  const ultimo = localStorage.getItem(CHAVE_ULTIMO_NUMERO);
  if (sequencial(registro.numero) > sequencial(ultimo)) {
    try {
      localStorage.setItem(CHAVE_ULTIMO_NUMERO, registro.numero);
    } catch (e) {
      console.warn(e);
    }
  }
}

/** Há dados digitados que ainda não foram concluídos (e portanto não estão no histórico)? */
function temAlteracoesNaoSalvas() {
  const atual = coletarDados();
  const salvo = lerHistorico().find((o) => o.id === orcamentoId);
  if (salvo) {
    const { total, ...dadosSalvos } = salvo;
    return JSON.stringify(dadosSalvos) !== JSON.stringify(atual);
  }
  return Boolean(atual.clienteNome || atual.clienteTelefone || atual.clienteDoc || atual.veiculoModelo || atual.veiculoPlaca || atual.observacoes || atual.itens.length);
}

function podeDescartarAtual() {
  return !temAlteracoesNaoSalvas() || confirm('O orçamento atual tem dados que ainda não foram concluídos e serão perdidos. Deseja continuar?');
}

function novoOrcamento() {
  if (!podeDescartarAtual()) return;
  aplicarDados({ numero: proximoNumero() });
  mostrarTela('formulario');
}

function abrirHistorico() {
  el('inpBuscaHistorico').value = '';
  renderizarHistorico();
  abrirModal('modalHistorico');
}

function renderizarHistorico() {
  const busca = el('inpBuscaHistorico').value.trim().toLowerCase();
  const lista = lerHistorico().filter((o) =>
    [o.numero, o.clienteNome, o.veiculoModelo, o.veiculoPlaca].join(' ').toLowerCase().includes(busca)
  );

  if (lista.length === 0) {
    el('listaHistorico').innerHTML = `<p class="py-8 text-center text-xs text-gray-400">${busca ? 'Nenhum orçamento encontrado.' : 'Os orçamentos concluídos aparecem aqui.'}</p>`;
    return;
  }

  const classeBotao = 'px-2.5 py-1 text-[11px] font-semibold rounded-md border transition';
  el('listaHistorico').innerHTML = lista
    .map((o) => `
      <div class="bg-[#0e111a] border border-[#23293c] rounded-lg p-3 flex flex-wrap items-center justify-between gap-3">
        <div class="min-w-0">
          <p class="text-xs font-semibold text-white"><span class="text-amber-400">${escapeHtml(o.numero)}</span> ${escapeHtml(o.clienteNome)}</p>
          <p class="text-[11px] text-gray-400">${escapeHtml(o.veiculoModelo)} ${escapeHtml((o.veiculoPlaca || '').toUpperCase())} • ${escapeHtml(formatarDataBR(o.data))} • ${formatarMoeda(o.total)}</p>
        </div>
        <div class="flex gap-1.5">
          <button type="button" onclick="abrirDoHistorico(${Number(o.id)})" class="${classeBotao} text-amber-400 border-amber-500/30 hover:bg-amber-500/10">Abrir</button>
          <button type="button" onclick="duplicarDoHistorico(${Number(o.id)})" class="${classeBotao} text-gray-300 border-[#2f374e] hover:bg-white/5">Duplicar</button>
          <button type="button" onclick="excluirDoHistorico(${Number(o.id)})" class="${classeBotao} text-rose-400 border-rose-500/30 hover:bg-rose-500/10">Excluir</button>
        </div>
      </div>`)
    .join('');
}

function carregarDoHistorico(id, alteracoes) {
  const registro = lerHistorico().find((o) => o.id === id);
  if (!registro || !podeDescartarAtual()) return;
  aplicarDados({ ...registro, ...alteracoes });
  fecharModal('modalHistorico');
  mostrarTela('formulario');
}

function abrirDoHistorico(id) {
  carregarDoHistorico(id, {});
}

function duplicarDoHistorico(id) {
  carregarDoHistorico(id, { id: gerarId(), numero: proximoNumero(), data: dataHojeIso() });
}

function excluirDoHistorico(id) {
  const registro = lerHistorico().find((o) => o.id === id);
  if (!registro || !confirm(`Excluir o orçamento ${registro.numero} de ${registro.clienteNome}? Esta ação não pode ser desfeita.`)) return;
  gravarHistorico(lerHistorico().filter((o) => o.id !== id));
  renderizarHistorico();
}

/**
 * ==========================================================================
 * INSTALAÇÃO COMO APP (PWA)
 * ==========================================================================
 */

function prepararInstalacao() {
  // Aberto como arquivo local (file://) não há instalação
  if (!location.protocol.startsWith('http')) return;

  const manifesto = document.createElement('link');
  manifesto.rel = 'manifest';
  manifesto.href = './manifest.webmanifest';
  document.head.appendChild(manifesto);

  navigator.serviceWorker?.register('./sw.js').catch((e) => console.warn('Modo offline indisponível:', e));

  window.addEventListener('beforeinstallprompt', (evento) => {
    evento.preventDefault();
    convite = evento;
    el('navBtnInstalar').classList.remove('hidden');
  });
  window.addEventListener('appinstalled', () => el('navBtnInstalar').classList.add('hidden'));

  // O iPhone/iPad não oferece instalação automática: o botão mostra o passo a passo
  if (ehAppleMovel() && !navigator.standalone) el('navBtnInstalar').classList.remove('hidden');
}

function ehAppleMovel() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

async function instalarApp() {
  if (!convite) {
    alert('Para instalar no iPhone ou iPad:\n\n1. Abra esta página no Safari\n2. Toque em Compartilhar (quadrado com a seta para cima)\n3. Escolha "Adicionar à Tela de Início"');
    return;
  }
  convite.prompt();
  await convite.userChoice;
  convite = null; // o convite só pode ser usado uma vez
  el('navBtnInstalar').classList.add('hidden');
}
