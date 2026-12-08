// APS em Dia – Coletor do PEC: roda dentro da aba do PEC e clica nos mesmos botões que a pessoa clicaria.
// Fluxo: Cidadãos vinculados › Buscar › Exportar CSV; Condições de saúde › cada Lista temática › Buscar › Exportar CSV;
// depois abre "relatórios recentes", espera ficarem prontos e clica em baixar.
// Quando algo não sai como esperado, pausa e mostra o que fazer à mão (e continua depois).
(() => {
  if (window.__apsColetor) return; window.__apsColetor = true;

  const LISTAS = {
    vinculo: 'Cidadãos vinculados', geral: 'Geral', has: 'Hipertensão', dm: 'Diabetes', gestacao: 'Gestação e puerpério',
    crianca: 'Desenvolvimento infantil', idoso: 'Pessoa idosa', mulher: 'Saúde da mulher', bucal: 'Saúde bucal',
  };
  const P_VINC = '/acompanhamentos/cidadaos-vinculados', P_COND = '/acompanhamentos/condicoes-saude';
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const vis = el => !!(el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
  const txt = el => norm(el.innerText || el.textContent || el.getAttribute('aria-label') || el.title || '');
  const desab = b => !!(b.disabled || b.getAttribute('aria-disabled') === 'true');
  const botao = re => [...document.querySelectorAll('button,[role=button],a')].filter(vis).find(b => re.test(txt(b)) || re.test(norm(b.getAttribute('aria-label') || b.title || '')));
  const corpo = () => norm(document.body ? document.body.innerText : '');
  class Pausa extends Error { }
  let parar = false, rodando = false, JOB = null;

  const ler = async () => (await chrome.storage.local.get('job')).job;
  const salvar = async job => { JOB = job; await chrome.storage.local.set({ job }); };
  const checar = () => { if (parar) throw new Error('parado'); };

  // ---------------- painel no canto da tela ----------------
  let host = null, sh = null, passo = '', baixados = 0;
  function painel() {
    const job = JOB; if (!job || !job.ativo) { if (host) host.remove(); host = null; return; }
    if (!host) {
      host = document.createElement('div');
      host.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647';
      sh = host.attachShadow({ mode: 'open' });
      sh.addEventListener('click', clique);
      document.documentElement.appendChild(host);
    }
    const st = (id, k) => job.fase !== 'gerar' || k < job.i ? '✓' : k === job.i ? '⏳' : '·';
    const fim = job.fase === 'fim';
    sh.innerHTML = `<style>
      .p{width:320px;font:13px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:#fff;color:#0f172a;border:1px solid #cbd5e1;border-radius:12px;box-shadow:0 10px 30px rgba(15,23,42,.25);overflow:hidden}
      .h{background:#0284c7;color:#fff;padding:9px 12px;font-weight:700;display:flex;align-items:center}
      .h span{flex:1}.b{padding:10px 12px}
      ol{list-style:none;margin:0 0 8px;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:2px 8px;font-size:12.5px}
      li i{display:inline-block;width:16px;font-style:normal}
      .ps{background:#f1f5f9;border-radius:8px;padding:7px 9px;font-size:12.5px}
      .pz{background:#fef3c7;border:1px solid #f59e0b;border-radius:8px;padding:8px 9px;margin-top:8px;font-size:12.5px}
      .ok{background:#dcfce7;border:1px solid #22c55e;border-radius:8px;padding:8px 9px;font-size:12.5px}
      .r{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
      button{font:inherit;font-weight:600;border-radius:8px;padding:5px 9px;border:1px solid #cbd5e1;background:#fff;cursor:pointer}
      button.pri{background:#0284c7;border-color:#0284c7;color:#fff}
      .m{color:#64748b;font-size:11.5px;margin-top:8px}
    </style>
    <div class="p"><div class="h"><span>APS em Dia · Coletor</span></div><div class="b">
      ${fim ? `<div class="ok"><b>Pronto!</b> ${baixados} arquivo(s) em <b>Downloads › APS em Dia › ${job.pasta}</b>.<br>No APS em Dia: <i>Carregar planilhas › 📁 Escolher pasta do coletor</i> e selecione essa pasta.</div>
        ${job.avisos && job.avisos.length ? `<div class="pz">${job.avisos.map(a => '⚠ ' + esc(a)).join('<br>')}</div>` : ''}
        <div class="r"><button data-a="pasta">📂 Abrir Downloads</button><button data-a="site" class="pri">Abrir o APS em Dia</button><button data-a="fechar">Fechar</button></div>`
      : `<ol>${job.itens.map((id, k) => `<li><i>${st(id, k)}</i>${esc(LISTAS[id])}</li>`).join('')}</ol>
        <div class="ps">${esc(passo || 'Trabalhando…')}</div>
        ${job.pausa ? `<div class="pz"><b>Preciso da sua ajuda:</b> ${esc(job.pausa)}<div class="r"><button data-a="tentar" class="pri">↻ Tentar de novo</button><button data-a="pular">Já fiz à mão / pular</button></div></div>` : ''}
        <div class="r"><button data-a="parar">■ Parar</button><button data-a="diag" title="Copia a lista de botões desta tela (sem dados de pacientes) para ajustar o coletor">Copiar diagnóstico</button></div>
        <div class="m">Baixados até agora: ${baixados}. Pode usar outras abas; não feche esta.</div>`}
    </div></div>`;
  }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const setPasso = t => { passo = t; painel(); };
  chrome.storage.onChanged.addListener(ch => { if (ch.baixados) { baixados = ch.baixados.newValue || 0; painel(); } });

  async function clique(e) {
    const a = e.target.closest('[data-a]'); if (!a) return;
    const job = await ler(); if (!job) return;
    const acao = a.dataset.a;
    if (acao === 'parar' || acao === 'fechar') { parar = true; job.ativo = false; await salvar(job); painel(); return; }
    if (acao === 'pasta') { chrome.runtime.sendMessage({ t: 'pasta' }); return; }
    if (acao === 'site') { const { site } = await chrome.storage.local.get('site'); if (site) chrome.runtime.sendMessage({ t: 'abrir', url: site }); else alert('Informe o endereço do APS em Dia clicando no ícone do coletor.'); return; }
    if (acao === 'diag') { diagnostico(); return; }
    if (acao === 'tentar' || acao === 'pular') {
      if (acao === 'pular') { if (job.fase === 'gerar') job.i++; else if (job.fase === 'baixar') { job.bx++; job.bxDesde = 0; } }
      job.pausa = null; await salvar(job); parar = false; principal();
    }
  }
  function diagnostico() {
    const fora = el => !el.closest('table,[role=table],[role=grid]');
    const lista = sel => [...new Set([...document.querySelectorAll(sel)].filter(vis).filter(fora).map(el => txt(el).slice(0, 50)).filter(Boolean))].slice(0, 80);
    const radios = [...document.querySelectorAll('input[type=radio],[role=radio]')].filter(fora).slice(0, 20).map(r => { const l = rotuloDe(r) || r; return { tag: r.tagName.toLowerCase() + (r.getAttribute('role') ? '[' + r.getAttribute('role') + ']' : ''), texto: limpa(norm(l.innerText || r.getAttribute('aria-label') || r.value || '')).slice(0, 40), marcado: !!(r.checked || r.getAttribute('aria-checked') === 'true'), visivel: vis(r), rotulo: l.tagName.toLowerCase() }; });
    const c = corpo(), m = c.match(/lista tematica: [^|]{0,40}/);
    const ex = botao(/exportar csv/);
    const d = { versao: chrome.runtime.getManifest().version, caminho: location.pathname, botoes: lista('button,[role=button]'), rotulos: lista('label,legend,h1,h2,h3'), radios, resultado: m ? m[0] : '', processando: c.includes('e possivel cancelar'), exportar: ex ? (desab(ex) ? 'desabilitado' : 'habilitado') : 'não achado', dialogos: document.querySelectorAll('[role=dialog],dialog').length, linhasTabela: document.querySelectorAll('tr,[role=row]').length };
    navigator.clipboard.writeText(JSON.stringify(d, null, 1)).then(() => alert('Diagnóstico copiado. Cole na conversa com quem mantém o APS em Dia.'), () => prompt('Copie o diagnóstico:', JSON.stringify(d)));
  }

  // ---------------- passos ----------------
  function ir(job, path) { setPasso('Abrindo ' + path + '…'); location.assign(job.origin + path); return 'nav'; }

  // ---- lista temática: acha a opção, clica como um mouse de verdade e confere se ficou marcada ----
  const limpa = t => String(t || '').replace(/\b60\s*\+/, '').trim();
  const rotuloDe = r => r.closest('label') || (r.id && document.querySelector(`label[for="${CSS.escape(r.id)}"]`)) || r.closest('[role=radio]') || r.parentElement;
  function alvosLista(nome) {
    const alvo = norm(nome), ok = [];
    for (const el of document.querySelectorAll('label,[role=radio],input[type=radio]')) {
      const t = el.tagName === 'INPUT' ? limpa(norm(el.getAttribute('aria-label') || el.value || (rotuloDe(el) ? rotuloDe(el).innerText : ''))) : limpa(txt(el));
      if ((t === alvo || t.startsWith(alvo + ' ')) && (el.tagName === 'INPUT' || vis(el))) ok.push(el);
    }
    if (!ok.length) for (const el of document.querySelectorAll('span,div,p')) { // texto solto: sobe até o elemento clicável
      if (!vis(el) || el.children.length > 3) continue;
      if (limpa(txt(el)) === alvo) ok.push(el.closest('label,[role=radio],button,[tabindex]') || el);
    }
    return ok;
  }
  function marcada(nome) {
    const alvo = norm(nome);
    for (const r of document.querySelectorAll('input[type=radio]:checked,[role=radio][aria-checked="true"]')) {
      const l = rotuloDe(r) || r;
      if (limpa(norm((l.innerText || '') + ' ' + (r.getAttribute('aria-label') || '') + ' ' + (r.value || ''))).includes(alvo)) return true;
    }
    return false;
  }
  function clicar(el) {
    try { el.scrollIntoView({ block: 'center' }); } catch (e) { }
    const o = { bubbles: true, cancelable: true, view: window };
    try { el.dispatchEvent(new PointerEvent('pointerdown', o)); } catch (e) { }
    el.dispatchEvent(new MouseEvent('mousedown', o));
    try { el.dispatchEvent(new PointerEvent('pointerup', o)); } catch (e) { }
    el.dispatchEvent(new MouseEvent('mouseup', o));
    el.click();
  }
  async function selecionarLista(nome) {
    for (let t = 0; t < 4; t++) {
      if (marcada(nome)) return 'ok';
      const els = alvosLista(nome); if (!els.length) { await sleep(1500); continue; }
      for (const el of els) {
        const inp = el.tagName === 'INPUT' ? el : el.querySelector('input[type=radio]');
        for (const x of [el, inp, el.closest('label')].filter(Boolean)) { clicar(x); await sleep(500); if (marcada(nome)) return 'ok'; }
      }
      await sleep(1200);
    }
    return marcada(nome) ? 'ok' : (alvosLista(nome).length ? 'incerto' : 'nao-achou');
  }

  async function gerar(job, id) {
    const nome = LISTAS[id];
    setPasso(`Gerando: ${nome}`);
    // uma busca anterior ainda rodando (ex.: depois de "pular") prende o botão Buscar: cancela antes
    const cb = botao(/^cancelar busca$/); if (cb) { setPasso('Cancelando a busca anterior…'); cb.click(); await sleep(3000); }
    await esperar(() => botao(/^buscar( cidadaos)?$/), 90000, 'A tela do PEC não mostrou o botão "Buscar" (pode estar processando outra busca). Espere terminar ou clique em "Cancelar busca" no PEC e depois em "Tentar de novo".');
    if (id !== 'vinculo') {
      setPasso(`Marcando a lista ${nome}…`);
      const sel = await selecionarLista(nome);
      if (sel === 'nao-achou') throw new Pausa(`Não achei a lista temática "${nome}" na tela. Marque-a à mão e clique em "Tentar de novo" (ou use "Copiar diagnóstico" e mande para quem mantém o APS em Dia).`);
      await sleep(800);
    }
    const obrigAntes = (corpo().match(/obrigatorio/g) || []).length;
    // "Tentar de novo" com a busca desta lista já na tela: só continua esperando (não começa outra busca)
    const jaNaTela = id !== 'vinculo' ? corpo().includes('lista tematica: ' + norm(nome)) : (corpo().includes('resultados encontrados') && processando());
    if (!jaNaTela) {
      botao(/^buscar( cidadaos)?$/).click();
      setPasso(`Buscando ${nome} no PEC (pode levar alguns minutos)…`);
      await sleep(2500);
      if ((corpo().match(/obrigatorio/g) || []).length > obrigAntes) throw new Pausa('O PEC pediu um campo obrigatório (geralmente a equipe responsável). Preencha e clique em "Tentar de novo".');
    }
    const t0 = Date.now(); let viuProc = false, travado = 0, outra = 0;
    while (true) {
      checar();
      const c = corpo();
      const proc = processando();
      if (proc) viuProc = true;
      const ex = botao(/exportar csv/);
      const listaOk = id === 'vinculo' || c.includes('lista tematica: ' + norm(nome));
      // o resultado é de outra lista: a opção não foi marcada
      const mOutra = id !== 'vinculo' && !listaOk && !proc && c.match(/lista tematica: ([^|]{1,40})/);
      if (mOutra) { if (!outra) outra = Date.now(); else if (Date.now() - outra > 12000) throw new Pausa(`O PEC mostrou a lista "${mOutra[1].trim()}" em vez de "${nome}": não consegui marcar a opção. Marque "${nome}" à mão e clique em "Tentar de novo".`); } else outra = 0;
      if (!proc && listaOk && ex && !desab(ex) && (viuProc || Date.now() - t0 > 8000)) {
        ex.click(); const tp = id === 'vinculo' ? 'vinc' : 'cond'; job.exp = job.exp || {}; job.exp[tp] = (job.exp[tp] || 0) + 1; break;
      }
      if (!proc && listaOk && (viuProc || Date.now() - t0 > 8000) && (!ex || desab(ex))) {
        // o PEC às vezes segura o "Exportar" enquanto gera o arquivo anterior: com aviso de "aguarde/processamento", espera até 15 min
        const pecOcupado = /aguarde|em processamento|sendo gerado|gerando relatorio/.test(c);
        if (!travado) travado = Date.now();
        else if (Date.now() - travado > (pecOcupado ? 15 * 60000 : 180000)) throw new Pausa(`O PEC ainda não liberou "Exportar CSV" de ${nome}. Se ainda estiver carregando, clique em "Tentar de novo" (continua esperando a mesma busca). Se a lista estiver vazia, clique em "Já fiz / pular".`);
      } else travado = 0;
      if (Date.now() - t0 > 30 * 60000) throw new Pausa(`A busca de ${nome} passou de 30 minutos. Clique em "Tentar de novo" ou exporte à mão.`);
      setPasso(`Buscando ${nome} no PEC… ${Math.round((Date.now() - t0) / 1000)} s${id === 'geral' ? ' (a lista Geral é a maior e costuma levar vários minutos; não pule)' : ''}`);
      await sleep(1000);
    }
    setPasso(`Pedindo o arquivo de ${nome}…`);
    await sleep(2500);
    // se o PEC abrir uma confirmação, confirma; depois fecha avisos que ficaram abertos
    const conf = [...document.querySelectorAll('[role=dialog] button,[role=alertdialog] button,dialog button')].filter(vis).find(b => /^(exportar|confirmar|gerar|ok|sim)\b/.test(txt(b)));
    if (conf) { conf.click(); await sleep(2000); }
    fecharAvisos();
    // 1.2: depois de exportar uma lista temática, a tela fica com o resultado e o formulário não volta ao estado
    // inicial (era aqui que travava depois da "Geral"). A próxima lista começa com a página recarregada, limpa.
    if (id !== 'vinculo') job.recarregar = true;
  }
  function fecharAvisos() {
    for (const b of [...document.querySelectorAll('[role=dialog] button,[role=alertdialog] button,dialog button')].filter(vis)) {
      if (/^(fechar|ok|entendi|continuar|concluir)\b/.test(txt(b)) || /^(fechar|close)$/.test(norm(b.getAttribute('aria-label') || ''))) { try { b.click(); } catch (e) { } }
    }
  }

  // o PEC ainda está buscando? (texto "É possível cancelar", botão "Cancelar busca" ou indicador de carregamento)
  function processando() {
    const c = corpo();
    if (c.includes('e possivel cancelar') || botao(/^cancelar busca$/)) return true;
    return [...document.querySelectorAll('[aria-busy="true"],[role=progressbar]')].some(vis);
  }
  async function esperar(fn, ms, msgPausa) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { checar(); const v = fn(); if (v) return v; await sleep(700); }
    throw new Pausa(msgPausa);
  }

  function linhasRecentes(inicio) {
    const lim = Math.floor(inicio / 60000) * 60000 - 60000;
    const out = [];
    for (const r of [...document.querySelectorAll('tr,[role=row]')].filter(vis)) {
      const t = txt(r); const m = t.match(/(\d{2})\/(\d{2})\/(\d{4})\D{1,8}(\d{2}):(\d{2})/); if (!m) continue;
      const ts = new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]).getTime(); if (ts < lim) continue;
      const bs = [...r.querySelectorAll('button,a')].filter(vis);
      out.push({ ts, base: m[0], proc: /processamento|processando|aguardando|gerando/.test(t), erro: /erro|falha/.test(t), botao: bs[bs.length - 1] || null });
    }
    out.forEach((l, i) => { l.chave = l.base + '#' + out.slice(0, i).filter(x => x.base === l.base).length; });
    return out;
  }

  async function baixar(job) {
    const pgs = [];
    // espera pelo menos os arquivos que o coletor pediu (listas puladas não contam; exportadas à mão também são baixadas)
    const exp = job.exp || {};
    const temCond = job.itens.some(x => x !== 'vinculo'), temVinc = job.itens.includes('vinculo');
    if (temCond) pgs.push({ path: P_COND + '/relatorios-recentes', n: exp.cond || 0, nome: 'Condições de saúde' });
    if (temVinc) pgs.push({ path: P_VINC + '/relatorios-recentes', n: exp.vinc || 0, nome: 'Cidadãos vinculados' });
    while (job.bx < pgs.length) {
      const pg = pgs[job.bx];
      if (location.pathname.replace(/\/$/, '') !== pg.path) return ir(job, pg.path);
      if (!job.bxDesde) { job.bxDesde = Date.now(); await salvar(job); }
      const t0 = Date.now(); let linhas = [];
      while (true) {
        checar();
        for (let k = 0; k < 10; k++) { const mm = botao(/^mostrar mais$/); if (!mm) break; mm.click(); await sleep(900); }
        linhas = linhasRecentes(job.inicio);
        const prontas = linhas.filter(l => !l.proc);
        setPasso(`${pg.nome}: ${prontas.length} de ${pg.n} arquivo(s) prontos no PEC…`);
        if (linhas.length >= pg.n && prontas.length === linhas.length && (linhas.length || Date.now() - job.bxDesde > 20000)) break;
        if (Date.now() - job.bxDesde > 45 * 60000) throw new Pausa(`O PEC ainda não terminou os arquivos de ${pg.nome}. Baixe à mão os que estiverem prontos e clique em "Já fiz / pular", ou "Tentar de novo".`);
        if (Date.now() - t0 > 45000) { setPasso('Atualizando a lista do PEC…'); location.reload(); return 'nav'; }
        await sleep(3000);
      }
      for (const l of linhas) {
        checar();
        const ch = pg.path + '|' + l.chave;
        if (job.clicados.includes(ch)) continue;
        if (l.erro) { job.avisos.push(`${pg.nome}: o PEC marcou um relatório com erro (${l.base}). Gere esse de novo à mão.`); job.clicados.push(ch); await salvar(job); continue; }
        if (!l.botao || desab(l.botao)) throw new Pausa(`Não achei o botão de download em ${pg.nome}. Clique à mão nos downloads de hoje e depois em "Já fiz / pular".`);
        setPasso(`Baixando ${pg.nome}…`);
        l.botao.click(); job.clicados.push(ch); await salvar(job); await sleep(2500);
      }
      job.bx++; job.bxDesde = 0; await salvar(job);
    }
    // fecha o modal de relatórios recentes, se houver
    job.fase = 'fim'; await salvar(job); return 'fim';
  }

  async function principal() {
    if (rodando) return; rodando = true;
    try {
      const job = await ler(); JOB = job;
      if (!job || !job.ativo) return;
      const eu = await chrome.runtime.sendMessage({ t: 'tab' });
      if (eu !== job.tabId || location.origin !== job.origin) return;
      baixados = (await chrome.storage.local.get('baixados')).baixados || 0;
      painel();
      if (job.pausa || job.fase === 'fim') return;
      await sleep(1500);
      while (job.fase === 'gerar' && job.i < job.itens.length) {
        const id = job.itens[job.i];
        const path = id === 'vinculo' ? P_VINC : P_COND;
        if (location.pathname.replace(/\/$/, '') !== path) { job.recarregar = false; await salvar(job); ir(job, path); return; }
        if (job.recarregar) { job.recarregar = false; await salvar(job); setPasso(`Recarregando a tela para ${LISTAS[id]}…`); location.reload(); return; }
        await gerar(job, id);
        job.i++; await salvar(job); painel();
      }
      if (job.fase === 'gerar') { job.fase = 'baixar'; job.bx = 0; job.bxDesde = 0; await salvar(job); }
      if (job.fase === 'baixar') { const r = await baixar(job); if (r === 'nav') return; }
      painel();
    } catch (e) {
      if (e && e.message === 'parado') return;
      const job = await ler(); if (!job || !job.ativo) return;
      job.pausa = e instanceof Pausa ? e.message : 'Algo inesperado aconteceu (' + (e && e.message) + '). Faça o passo à mão e clique em "Já fiz / pular", ou "Tentar de novo".';
      await salvar(job); painel();
    } finally { rodando = false; }
  }
  principal();
})();
