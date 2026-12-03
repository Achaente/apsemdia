// Janela do ícone: escolhe os relatórios e inicia a coleta na aba do PEC.
const LISTAS = [
  ['vinculo', 'Cidadãos vinculados'], ['geral', 'Geral'], ['has', 'Hipertensão'], ['dm', 'Diabetes'],
  ['gestacao', 'Gestação e puerpério'], ['crianca', 'Desenv. infantil'], ['idoso', 'Pessoa idosa'],
  ['mulher', 'Saúde da mulher'], ['bucal', 'Saúde bucal'],
];
const $ = id => document.getElementById(id);
const msg = (t, ok) => { $('msg').textContent = t; $('msg').className = 'msg' + (ok ? ' ok' : ''); };
$('lst').innerHTML = LISTAS.map(([v, t]) => `<label><input type="checkbox" value="${v}" checked> ${t}</label>`).join('');

let aba = null;
chrome.tabs.query({ active: true, currentWindow: true }).then(([t]) => { aba = t; });
chrome.storage.local.get(['job', 'site']).then(({ job, site }) => {
  if (site) $('site').value = site;
  if (job && job.ativo) {
    $('andamento').hidden = false;
    $('estado').textContent = job.fase === 'fim' ? 'Última coleta concluída. Veja o painel na aba do PEC.' : `Coleta em andamento (${job.fase === 'baixar' ? 'baixando os arquivos' : 'gerando ' + (job.i + 1) + ' de ' + job.itens.length}).`;
  }
});
$('site').onchange = () => chrome.storage.local.set({ site: $('site').value.trim() });
$('parar').onclick = async () => {
  const { job } = await chrome.storage.local.get('job');
  if (job) { job.ativo = false; await chrome.storage.local.set({ job }); }
  msg('Coleta parada.', true); $('andamento').hidden = true;
};

$('ini').onclick = async () => {
  msg('');
  if (!aba || !/^https?:/.test(aba.url || '')) { msg('Abra o PEC nesta aba primeiro.'); return; }
  const u = new URL(aba.url);
  const origin = u.origin;
  // pede permissão só para o endereço do PEC aberto (precisa ser a 1ª coisa do clique)
  let ok = false;
  try { ok = await chrome.permissions.request({ origins: [origin + '/*'] }); } catch (e) { msg('Não foi possível pedir permissão: ' + e.message); return; }
  if (!ok) { msg('Sem a permissão o coletor não consegue clicar no PEC.'); return; }
  if (!/esus|pec|saude|aps/i.test(u.hostname + u.pathname) && !confirm('Este endereço não parece o PEC (' + u.hostname + '). Continuar mesmo assim?')) return;
  const itens = [...document.querySelectorAll('#lst input:checked')].map(c => c.value);
  if (!itens.length) { msg('Marque pelo menos um relatório.'); return; }
  // registra o script para continuar sozinho quando a página do PEC recarregar
  const id = 'pec_' + u.host.replace(/[^a-z0-9]/gi, '_');
  try { await chrome.scripting.unregisterContentScripts({ ids: [id] }); } catch (e) { }
  await chrome.scripting.registerContentScripts([{ id, matches: [origin + '/*'], js: ['content.js'], runAt: 'document_idle', persistAcrossSessions: true }]);
  const d = new Date();
  const pasta = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  // a ordem é sempre: vínculo primeiro, depois as listas temáticas
  itens.sort((a, b) => (a !== 'vinculo') - (b !== 'vinculo'));
  const job = { ativo: true, tabId: aba.id, origin, inicio: Date.now(), pasta, itens, i: 0, fase: 'gerar', bx: 0, bxDesde: 0, clicados: [], pausa: null, avisos: [] };
  await chrome.storage.local.set({ job, baixados: 0, site: $('site').value.trim() });
  await chrome.scripting.executeScript({ target: { tabId: aba.id }, files: ['content.js'] });
  window.close();
};
