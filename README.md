# Gestão PRO

Suas finanças pessoais e as das suas empresas em um só lugar — **quanto você pode gastar hoje**, contas a pagar, dívidas, cartões, reserva de emergência, relatórios e um Conselheiro que responde com os seus números.

O site é feito só de arquivos simples (HTML, CSS e JavaScript) e fica no **GitHub Pages**. Os dados e o login ficam no **Firebase** (o seu projeto `gestaopro-dd3fb`). Dá para **instalar como aplicativo** no tablet ou celular.

> **Regra de ouro:** nunca coloque senha, chave secreta, número de cartão ou o arquivo `.json` de “conta de serviço” em nenhum arquivo do GitHub, nem mande em conversa. O app guarda só o **nome do banco e o limite** dos cartões — nunca número, senha ou CVV.

---

## 0. Começando do zero (repositório novo)

Use este passo a passo quando o site não está no ar e você vai criar um repositório. **Todos os arquivos vêm soltos** (sem pastas), então dá para subir tudo de uma vez.

1. Baixe o **.zip** e toque nele para **Extrair** (no app *Meus Arquivos*). Abra a pasta que aparecer.
2. No GitHub, toque no **+** (canto de cima) → **New repository**. Em *Repository name* escreva `gestao-pro`. Marque **Public** e não marque mais nada. Toque em **Create repository**.
3. Na tela do repositório vazio, toque em **uploading an existing file**.
4. Toque em **choose your files**, entre na pasta extraída e **selecione todos os arquivos** (são 59). Dica: toque e segure em um, depois toque em “Selecionar tudo”.
5. Espere terminar de carregar, role a página até o fim e toque em **Commit changes**.
6. Vá em **Settings → Pages**. Em *Source* deixe **Deploy from a branch**; em *Branch* escolha **main** e a pasta **/ (root)** → **Save**.
7. Espere 1 a 2 minutos e abra `https://freitasviga-dev.github.io/gestao-pro/`. Entre com seu e-mail e senha e, se quiser, instale pelo menu do navegador (*Adicionar à tela inicial* / *Instalar app*).

**No Firebase não precisa mexer em nada:** o domínio `freitasviga-dev.github.io` já está autorizado (vale para qualquer repositório) e seus dados e seu login continuam lá. O site funciona com **qualquer nome de repositório**; se usar outro, troque `gestao-pro` pelo seu nos endereços deste arquivo.

---

## 1. Atualizar o site depois (pelo tablet)

1. Baixe o **.zip** da versão nova e toque nele para **Extrair**.
2. No GitHub, abra o repositório **gestao-pro** → **Add file** → **Upload files**.
3. Toque em **choose your files**, entre na pasta extraída e **selecione todos os arquivos soltos**. Os que já existiam são substituídos.
4. Role a página até o fim e toque em **Commit changes**.
5. **Pastas opcionais** — só quando for ligar o lembrete diário ou a IA (partes 2 e 3). Suba uma de cada vez, abrindo o endereço abaixo no navegador e repetindo os passos 3–4:

   | Pasta | Endereço para abrir | O que subir lá dentro |
   |---|---|---|
   | `scripts` | `https://github.com/freitasviga-dev/gestao-pro/upload/main/scripts` | `reminder-logic.mjs` e `send-reminders.mjs` |
   | `.github/workflows` | `https://github.com/freitasviga-dev/gestao-pro/upload/main/.github/workflows` | `lembrete-diario.yml` |
   | `functions` *(só se for ligar a IA)* | `https://github.com/freitasviga-dev/gestao-pro/upload/main/functions` | `index.js` e `package.json` |

   Essas pastas **não vêm** no zip do repositório novo. Quando quiser ligar o lembrete ou a IA, peça um zip só com elas.
6. Espere 1 a 2 minutos e abra o site. Se aparecer **“Nova versão disponível”**, toque em **Atualizar agora**. Se continuar mostrando a tela antiga, feche o app por completo e abra de novo.

**Sobre as regras do banco:** elas já estão coladas no Firebase (aba *Regras* do Firestore) e **não mudaram** nesta versão. O arquivo `firestore.rules` do projeto é só uma cópia para guardar.

---

## 2. Lembrete diário grátis (aviso “Que tal anotar seus gastos de hoje?”)

Todo dia, no horário que você escolher em **Configurações → Lembrete diário**, o app avisa para anotar os gastos e lembra das contas que vencem hoje ou amanhã. Se você já anotou algo no dia e nada vence, ele fica quieto. Não precisa de cartão: quem envia é uma automação gratuita do GitHub (`.github/workflows/lembrete-diario.yml`).

**Faça uma vez:**

1. No **Firebase** → ⚙️ **Configurações do projeto** → aba **Contas de serviço** → **Gerar nova chave privada**. Vai baixar um arquivo `.json`.
2. Abra esse arquivo com um app de texto (se o tablet não abrir, renomeie para `.txt`) e **copie tudo**, da primeira `{` até a última `}`.
3. No **GitHub**, no repositório → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**.
   - Name: `FIREBASE_SERVICE_ACCOUNT`
   - Secret: cole o conteúdo copiado → **Add secret**.
4. Confirme que subiu as pastas `scripts` e `.github/workflows` (parte 1, passo 5) e o arquivo `package.json`.
5. Na aba **Actions** do repositório, abra **Lembrete diário** → **Run workflow** para testar. Ele deve terminar com ✔ verde.
6. No app: **Configurações → Lembrete diário → Ativar neste aparelho** → toque em **Permitir** → **Enviar teste agora**.

**Bom saber**

- O aviso sai na primeira rodada **depois** do horário escolhido (a automação roda a cada hora, no minuto 7) e até 3 horas depois, caso o GitHub atrase. Uma vez por dia.
- Se o repositório ficar **60 dias sem nenhuma alteração**, o GitHub pausa as automações. Basta abrir a aba **Actions** e tocar em **Enable workflow**.
- Enquanto o segredo `FIREBASE_SERVICE_ACCOUNT` não existir, a automação não faz nada e não dá erro.
- Cada aparelho precisa tocar em **Ativar neste aparelho** uma vez. No iPhone/iPad, o aviso só funciona com o app instalado na Tela de Início.
- Para mudar o texto das mensagens: `scripts/reminder-logic.mjs`, função `buildMessage`.

---

## 3. Chat com IA (opcional — pede cartão de crédito)

O **Conselheiro** já funciona **sem IA**: ele mostra a nota da sua saúde financeira, conselhos, simuladores (“posso comprar?”, “juntar dinheiro”, “quitar dívidas”) e responde as perguntas prontas e frases como *“dá pra comprar um celular de 1.200 em 10x?”* com os seus números.

O chat com IA de verdade (qualquer pergunta) só liga com o plano **Blaze** do Firebase (precisa de cartão, mas o uso pequeno costuma ficar dentro da cota grátis) e uma chave da **Anthropic**. Quem não tiver, pode ignorar esta parte.

1. No Firebase: ⚙️ → **Uso e faturamento** → mude para o plano **Blaze**.
2. Abra o **Google Cloud Shell** (`https://shell.cloud.google.com`, funciona no navegador do tablet) e rode, um comando por vez:
   ```
   git clone https://github.com/freitasviga-dev/gestao-pro
   cd gestao-pro
   firebase login --no-localhost
   firebase use gestaopro-dd3fb
   firebase functions:secrets:set ANTHROPIC_API_KEY
   firebase deploy --only functions
   ```
3. No comando `secrets:set`, o terminal pede a chave. **Cole a chave só ali, no terminal.** Nunca no chat, no GitHub ou em um arquivo.
4. Pronto: o chat do Conselheiro passa a responder qualquer pergunta. Há um limite de 60 perguntas por dia para proteger seu bolso (mude `DAILY_LIMIT` em `functions/index.js`).

---

## 4. Onde mexer (mapa dos arquivos)

| Quero mudar… | Arquivo |
|---|---|
| Cores, fontes, tamanhos, o “visual” inteiro | `style.css` (as variáveis estão no topo) e `auth.css` (telas de login) |
| Nome do app, versão, ligar o login com Google | `app-config.js` (e `version.json` — precisam ter o mesmo número) |
| Itens do menu lateral e da barra de baixo | `nav.js` (lista `NAV`) |
| Categorias de gastos, de despesas fixas e de empresas | `finance.js` (`EXPENSE_CATEGORIES`, `FIXED_CATEGORIES`…) |
| Como o “quanto posso gastar hoje” e a nota de saúde são calculados | `finance.js` (`summarizeMonth`) |
| Os conselhos automáticos | `insights.js` |
| O formulário “Novo lançamento” | `quickadd.js` |
| Textos e botões de cada tela | `dashboard.js`, `extrato.js`, `agenda.js`, `despesas-fixas.js`, `dividas.js`, `cartoes.js`, `reserva.js`, `empresas.js`, `empresa.js`, `relatorios.js`, `assistente.js`, `configuracoes.js` |
| Tela de entrar / criar conta | `index.html`, `cadastro.html`, `auth.js` |
| Ícone do app | `icon-192.png`, `icon-512.png` e `apple-touch-icon.png` |
| Textos do lembrete diário | `scripts/reminder-logic.mjs` |

**Sempre que subir uma versão nova:** troque o número em `app-config.js` **e** em `version.json` (ex.: `2.0.1`). Quem estiver com o app aberto vê o aviso “Nova versão disponível”.

---

## 5. Como o app calcula

- **Orçamento do dia** = (renda do mês + rendas extras − contas do mês − meta de sobra − o que já gastou no dia a dia) ÷ dias que faltam, contando hoje.
- **Contas do mês** = despesas fixas + parcelas das dívidas + faturas dos cartões. “Gastos do dia a dia” são só os lançamentos avulsos (mercado, lazer…); contas pagas pela Agenda não contam duas vezes.
- Contas com vencimento **antes do dia em que você começou a usar o app** aparecem como “Anterior ao uso do app” e não viram atraso.
- **Empresas:** *bruto* = o que os clientes já pagaram no mês; *custo* = material dos serviços + despesas (inclui os custos fixos que você marca como pagos); *líquido* = bruto − custo. Depois saem salários e retiradas dos sócios, e o que sobra é o saldo final. “Fiado” é serviço feito e ainda não recebido — dá para cobrar pelo WhatsApp com um toque.

---

## 6. Problemas comuns

| O que aconteceu | O que fazer |
|---|---|
| Entra, mas **nada salva** | Firebase → Firestore → **Regras**: cole o conteúdo de `firestore.rules` e toque em **Publicar**. |
| Erro ao entrar: *domínio não autorizado* | Firebase → Authentication → Configurações → **Domínios autorizados** → adicione `freitasviga-dev.github.io`. |
| O endereço mostra **“There isn't a GitHub Pages site here”** (ou erro 404) | Settings → Pages → *Source* = **Deploy from a branch**, *Branch* = **main** e **/ (root)** → **Save**. Espere 2 minutos. Confira também se o repositório está como **Public**. |
| Continua aparecendo a **tela antiga** | Aguarde 2 minutos depois do commit, feche o app por completo e abra de novo, ou toque em **Atualizar agora** (Configurações → Procurar atualização). |
| **Não chega** o lembrete | Configurações → Lembrete diário: o cartão mostra o que falta (permissão bloqueada, aparelho não ativado…). Veja também se a aba **Actions** do GitHub está com ✔ e se o segredo existe. |
| **Esqueci o PIN** | Na tela do PIN, toque em *Sair da conta* e entre de novo com e-mail e senha (o PIN é apagado). |
| Quero **apagar tudo** e recomeçar | Configurações → Zona de perigo (baixe o backup antes). |

---

## 7. Segurança e privacidade

- Cada pessoa só enxerga os **próprios** dados (regras do Firestore).
- O PIN tranca o app **no aparelho**; ele não vai para a internet.
- Cartões de crédito: só apelido, banco, bandeira, limite, dias de fechamento/vencimento e (opcional) os 4 últimos dígitos.
- **Backup:** Configurações → Seus dados → *Baixar backup completo* (arquivo `.json` com tudo). Guarde em local seguro.
- A cota grátis do Firebase (50 mil leituras por dia) é mais que suficiente para uso pessoal e de uma pequena empresa.
