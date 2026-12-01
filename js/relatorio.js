(() => {
  'use strict';

  /*
   * RELATÓRIO DA ESCOLA (01/12/2026)
   * A escola gera, sozinha, o relatório dos certificados 2026 do seu pessoal:
   * lista da Etapa II × certificado e os demais certificados de cada pessoa.
   * A SEMEC escolhe a escola. Sem CPF. Nada de dados pessoais na URL.
   */

  const painel = document.querySelector('[data-re-relatorio]');
  if (!painel || !window.CENTRAL_BACKEND) return;

  const backend = new window.CENTRAL_BACKEND.BridgeClient();
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const btGerar = $('[data-re-gerar]');
  const btImprimir = $('[data-re-imprimir]');
  const selEscola = $('[data-re-escola]');
  let semec = false;
  let dadosAtuais = null;

  async function chamar(acao, dados) {
    const r = await backend.request(acao, dados || {});
    if (!r || r.ok === false) throw new Error((r && (r.mensagem || r.erro)) || 'A Central não concluiu agora. Tente de novo.');
    const x = r.resultado || r;
    if (x.ok === false) throw new Error(x.mensagem || x.erro || 'A Central não concluiu agora. Tente de novo.');
    return x;
  }

  function mensagem(texto) {
    $('[data-re-msg]').innerHTML = texto ? '<p class="re-msg">' + esc(texto) + '</p>' : '';
  }

  async function gerar() {
    if (semec && !selEscola.value) { mensagem('Escolha a escola.'); selEscola.focus(); return; }
    mensagem('');
    btGerar.disabled = true;
    btGerar.textContent = 'Gerando… (pode levar alguns segundos)';
    try {
      const r = await chamar('RELATORIO_ESCOLA', semec ? { idEscola: selEscola.value } : {});
      if (r.escolher) {
        semec = true;
        $('[data-re-escola-campo]').hidden = false;
        selEscola.innerHTML = '<option value="">Escolha a escola…</option>' +
          (r.escolas || []).map((e) => '<option value="' + esc(e.idEscola) + '">' + esc(e.nome) + '</option>').join('');
        btGerar.textContent = 'Gerar relatório';
        btGerar.disabled = false;
        return;
      }
      dadosAtuais = r;
      desenhar(r);
    } catch (e) {
      mensagem(e.message);
    }
    btGerar.disabled = false;
    btGerar.textContent = 'Gerar relatório';
  }

  function desenhar(r) {
    painel.hidden = false;
    btImprimir.hidden = false;
    document.title = 'Relatório — ' + (r.escola.nome || 'Escola') + ' | Portal SEMEC';
    $('[data-re-titulo]').textContent = 'Certificados 2026 — ' + (r.escola.nome || '');
    $('[data-re-gerado]').textContent = 'Gerado em ' + r.geradoEm + ' com os dados da Central nesse momento.';
    const s = r.resumo;
    const card = (n, t) => '<div class="re-card"><b>' + esc(n) + '</b><span>' + esc(t) + '</span></div>';
    $('[data-re-cards]').innerHTML =
      card(s.pessoas, 'pessoas no relatório') +
      card(s.comCertificado, 'com algum certificado') +
      card(s.semCertificado, 'sem certificado em 2026') +
      card(s.etapa2Lista, 'na lista da Etapa II') +
      card(s.etapa2Emitidos, 'certificados da Etapa II') +
      card(s.etapa2Integral, 'Etapa II com 100%') +
      card(s.etapa1, 'com certificado da Etapa I');
    desenharEtapa2(r);
    desenharPessoas();
    painel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function desenharEtapa2(r) {
    const lista = r.pessoas.filter((p) => p.etapa2.naLista);
    if (!lista.length) {
      $('[data-re-e2]').innerHTML = '<p class="re-vazio">A lista da Etapa II desta escola está vazia ou ainda não chegou à Central. Sem lista, os certificados da Etapa II não são gerados.</p>';
      return;
    }
    const enc = r.encontros || [];
    const cab = '<tr><th>Nome</th>' +
      enc.map((e) => '<th class="c" title="' + esc(e.tema) + '">E' + e.n + (e.data ? '<br><small>' + esc(e.data) + '</small>' : '') + (e.ch ? '<br><small>' + esc(String(e.ch).replace('.', ',')) + ' h</small>' : '') + '</th>').join('') +
      '<th class="c">Lista</th><th class="c">Certificado</th></tr>';
    const linhas = lista.map((p) => {
      const c = p.etapa2.certificado;
      const alerta = !c || (p.avisos || []).some((a) => /Etapa II/.test(a));
      return '<tr' + (alerta ? ' class="re-alerta"' : '') + '><td>' + esc(p.nome) + avisosE2(p) + '</td>' +
        enc.map((e, i) => '<td class="c">' + (p.etapa2.marcas[i] ? '<span class="re-sim" aria-label="participou">✓</span>' : '<span class="re-nao" aria-label="não marcado">–</span>') + '</td>').join('') +
        '<td class="c">' + horas(p.etapa2.horasLista) + '</td>' +
        '<td class="c">' + (c ? esc(c.ch) + (c.percentual ? '<br><small>' + esc(c.percentual) + '</small>' : '') : '<strong>não saiu</strong>') + '</td></tr>';
    }).join('');
    $('[data-re-e2]').innerHTML = '<div class="re-tabela-wrap"><table class="re-tabela"><thead>' + cab + '</thead><tbody>' + linhas + '</tbody></table></div>' +
      '<p class="re-legenda">' + enc.map((e) => 'E' + e.n + ': ' + esc(e.tema || 'encontro')).join(' · ') + '</p>';
  }

  function avisosE2(p) {
    return (p.avisos || []).filter((a) => /Etapa II/.test(a)).map((a) => '<span class="re-aviso">' + esc(a) + '</span>').join('');
  }

  function desenharPessoas() {
    const r = dadosAtuais;
    if (!r) return;
    const termo = norm($('[data-re-busca]').value);
    const soAvisos = $('[data-re-so-avisos]').checked;
    const lista = r.pessoas.filter((p) => (!termo || termo.split(' ').every((t) => norm(p.nome).includes(t))) && (!soAvisos || (p.avisos || []).length));
    if (!lista.length) { $('[data-re-pessoas]').innerHTML = '<p class="re-vazio">Ninguém com esse filtro.</p>'; return; }
    const linhas = lista.map((p) => {
      const c = p.etapa2.certificado;
      const outros = [].concat(
        (p.programas || []).map((x) => x.nome + ' (' + x.ch + ')'),
        (p.formador || []).map((x) => x.nome + ' (' + x.ch + ')')
      );
      return '<tr' + ((p.avisos || []).length ? ' class="re-alerta"' : '') + '><td>' + esc(p.nome) +
          (p.avisos || []).map((a) => '<span class="re-aviso">' + esc(a) + '</span>').join('') + '</td>' +
        '<td class="c">' + (p.etapa1 ? esc(p.etapa1) : '–') + '</td>' +
        '<td class="c">' + (c ? esc(c.ch) + (c.percentual ? ' <small>(' + esc(c.percentual) + ')</small>' : '') : '–') + '</td>' +
        '<td class="c">' + (p.etapa3.qtd ? p.etapa3.qtd + ' <small>(' + horas(p.etapa3.horas) + ')</small>' : '–') + '</td>' +
        '<td>' + (outros.length ? outros.map(esc).join('<br>') : '–') + '</td>' +
        '<td class="c">' + p.total + '</td></tr>';
    }).join('');
    $('[data-re-pessoas]').innerHTML = '<div class="re-tabela-wrap"><table class="re-tabela"><thead><tr><th>Nome</th><th class="c">Etapa I</th><th class="c">Etapa II</th><th class="c">Etapa III</th><th>Programas e outros</th><th class="c">Total</th></tr></thead><tbody>' +
      linhas + '</tbody></table></div><p class="re-legenda">' + lista.length + ' pessoa(s).</p>';
  }

  function horas(n) {
    if (n == null || n === '') return '–';
    return String(Math.round(Number(n) * 100) / 100).replace('.', ',') + ' h';
  }
  function norm(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
  }

  btGerar.addEventListener('click', gerar);
  btImprimir.addEventListener('click', () => {
    $('[data-re-busca]').value = '';
    $('[data-re-so-avisos]').checked = false;
    desenharPessoas();
    window.print();
  });
  $('[data-re-busca]').addEventListener('input', desenharPessoas);
  $('[data-re-so-avisos]').addEventListener('change', desenharPessoas);

  // Escola: já gera. SEMEC: a primeira resposta traz a lista de escolas.
  gerar();
})();
