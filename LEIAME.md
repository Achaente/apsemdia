# APS em Dia: versão para a Vercel

Site estático de um arquivo só. Não tem servidor nem banco de dados, e não precisa de build.

## Arquivos

| Arquivo | Para que serve |
|---|---|
| `index.html` | O site inteiro (cópia de `aps_em_dia.html`). |
| `coletor-pec.zip` | Extensão do Chrome que gera e baixa os 9 relatórios do PEC. O site oferece o download na janela "Baixar do PEC automaticamente". |
| `vercel.json` | Cabeçalhos de segurança e privacidade (detalhes abaixo). |

## Como publicar

### Opção A: pelo GitHub (sem instalar nada)
1. Crie um repositório **privado** no GitHub.
2. Clique em **Add file → Upload files** e envie `index.html`, `coletor-pec.zip` e `vercel.json`.
3. Na Vercel, abra **Add New… → Project**, escolha o repositório e clique em **Deploy**.
   - Framework Preset: **Other**.
   - Build Command e Output Directory: deixe em branco.
4. Para atualizar, envie os arquivos novos ao repositório. A Vercel publica sozinha.

### Opção B: pela linha de comando (exige Node.js)
```
npm i -g vercel
cd "APS EM DIA/vercel"
vercel --prod
```

## Privacidade (LGPD)
- **Nenhum dado de paciente vai para a Vercel.** A Vercel só entrega os arquivos do site. As planilhas do PEC são lidas no navegador de quem usa.
- Os dados carregados ficam guardados **só naquele navegador** (IndexedDB) até alguém clicar em *Apagar dados deste computador*.
- O cabeçalho `Content-Security-Policy` só permite conexões com `script.google.com` e `script.googleusercontent.com`. É por aí que a aba **Recepção** conversa com a planilha Google **da própria unidade**. Qualquer outro envio de dados é bloqueado pelo navegador. `form-action 'none'` continua bloqueando formulários.
- A Recepção não envia os relatórios do PEC. Ela envia só o que a pessoa digita no pedido: nome, CPF/CNS, micro área, tipo, observação e datas.
- `X-Robots-Tag: noindex` impede o Google de indexar o endereço.
- `frame-ancestors 'none'` impede que outro site abra o painel dentro dele.

**Atenção:** o endereço `*.vercel.app` fica público para quem tiver o link, mesmo sem dados dentro. Os ACS abrem o site pelo celular com o link da Recepção. Por isso, **não ligue** uma proteção da Vercel que exija login na Vercel, porque ela bloquearia os celulares. O acesso aos pedidos já é controlado pela chave que vai no link da Recepção.

## Manter atualizado
Este `index.html` é uma cópia. Sempre que o site principal (`aps_em_dia.html`) mudar, copie de novo para cá com o nome `index.html` e publique. Faça o mesmo com o `coletor-pec.zip` quando o coletor mudar.
