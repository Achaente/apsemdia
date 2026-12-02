# APS em Dia: versão para a Vercel

Site estático de um arquivo só. Não tem servidor nem banco de dados, e não precisa de build.

## Arquivos

| Arquivo | Para que serve |
|---|---|
| `index.html` | O site inteiro (cópia de `aps_em_dia_equipe407.html`). |
| `vercel.json` | Cabeçalhos de segurança e privacidade (detalhes abaixo). |

## Como publicar

### Opção A: pelo GitHub (sem instalar nada)
1. Crie um repositório **privado** no GitHub.
2. Clique em **Add file → Upload files** e envie `index.html` e `vercel.json`.
3. Na Vercel, abra **Add New… → Project**, escolha o repositório e clique em **Deploy**.
   - Framework Preset: **Other**.
   - Build Command e Output Directory: deixe em branco.
4. Para atualizar, envie um novo `index.html` ao repositório. A Vercel publica sozinha.

### Opção B: pela linha de comando (exige Node.js)
```
npm i -g vercel
cd "APS EM DIA/vercel"
vercel --prod
```

## Privacidade (LGPD)
- **Nenhum dado de paciente vai para a Vercel.** A Vercel só entrega o arquivo do site. As planilhas são lidas no navegador de quem usa.
- Os dados carregados ficam guardados **só naquele navegador** (IndexedDB) até alguém clicar em *Apagar dados deste computador*.
- O cabeçalho `Content-Security-Policy` traz `connect-src 'none'` e `form-action 'none'`. Com isso, o navegador **bloqueia qualquer envio de dados** pela página, mesmo que alguém altere o código por engano.
- `X-Robots-Tag: noindex` impede o Google de indexar o endereço.
- `frame-ancestors 'none'` impede que outro site abra o painel dentro dele.

**Atenção:** o endereço `*.vercel.app` fica público para quem tiver o link, mesmo sem dados dentro. Para restringir o acesso à equipe, veja em **Settings → Deployment Protection**, na Vercel, quais opções o seu plano oferece (login ou senha).

## Manter atualizado
Este `index.html` é uma cópia. Sempre que o site principal (`aps_em_dia_equipe407.html`) mudar, copie de novo para cá com o nome `index.html` e publique.
