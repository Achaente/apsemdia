// APS em Dia – Coletor do PEC (serviço de fundo)
// 1) diz a cada aba quem ela é (para só a aba da coleta trabalhar)
// 2) guarda os arquivos baixados do PEC em Downloads/APS em Dia/<data>/
chrome.runtime.onMessage.addListener((m, sender, responder) => {
  if (m && m.t === 'tab') { responder(sender.tab ? sender.tab.id : null); return; }
  if (m && m.t === 'abrir' && /^https?:\/\//.test(m.url || '')) chrome.tabs.create({ url: m.url });
  if (m && m.t === 'pasta') chrome.downloads.showDefaultFolder();
});

chrome.downloads.onDeterminingFilename.addListener((item, suggest) => {
  chrome.storage.local.get(['job', 'baixados']).then(({ job, baixados }) => {
    const doPec = s => !!(job && s && (s.startsWith(job.origin) || s.startsWith('blob:' + job.origin)));
    if (job && job.ativo && (doPec(item.url) || doPec(item.finalUrl) || doPec(item.referrer))) {
      const n = (baixados || 0) + 1;
      chrome.storage.local.set({ baixados: n });
      const nome = String(item.filename || 'relatorio.csv').split(/[\\/]/).pop().replace(/[\\/:*?"<>|]+/g, '_');
      suggest({ filename: `APS em Dia/${job.pasta}/${String(n).padStart(2, '0')}_${nome}`, conflictAction: 'uniquify' });
    } else suggest();
  }).catch(() => suggest());
  return true;
});
