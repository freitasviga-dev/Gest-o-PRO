# Gestão Financeira (com IA) — versão estática (HTML/CSS/JS)

Painel completo de gestão financeira pessoal e empresarial: dívidas fixas e
variáveis, reserva de emergência, orçamento diário, múltiplas empresas,
cartões de crédito e um assistente de IA (Claude) que usa seus dados reais
para dar sugestões. Instalável como app pelo navegador (PWA) e com lembrete
diário por notificação push.

Esta versão é **site estático puro** — sem Next.js, sem build, sem
`node_modules` no site em si. Só HTML, CSS e JavaScript (módulos ES, direto
no navegador), falando com o Firebase. Os arquivos ficam soltos na raiz do
repositório, prontos pra copiar um por um ou subir a pasta inteira.

## Stack

- **HTML + CSS + JavaScript puro** (sem framework, sem build)
- **Firebase Authentication** — login por e-mail/senha, multiusuário
- **Firestore** — banco de dados, com Security Rules isolando os dados de cada usuário
- **Cloud Functions** — roda a IA (Anthropic) com a chave protegida no servidor, e dispara o lembrete diário
- **Firebase Cloud Messaging (FCM)** — notificação diária, mesmo com o navegador fechado
- **PWA** — instalável pelo navegador no celular ou computador

## Por que Cloud Functions?

Um site estático não pode guardar segredos (qualquer um inspeciona o
código-fonte no navegador). A chave da Anthropic só pode ficar protegida
rodando num servidor — por isso ela mora numa Cloud Function
(`functions/index.js`), nunca nos arquivos `.html`/`.js` do site.

⚠️ **Cloud Functions exigem o plano "Blaze" (pré-pago) do Firebase.** Tem uma
camada gratuita generosa (milhões de chamadas/mês), mas é necessário
cadastrar um cartão. Sem isso, as páginas (dashboard, dívidas, reserva,
cartões, empresas, login) funcionam normalmente — só a parte da **IA** e do
**lembrete automático** dependem das Functions.

---

## 1. Criar o projeto Firebase

1. Acesse https://console.firebase.google.com e clique em **Adicionar projeto**.
2. **Build → Authentication → Get started** → habilite **E-mail/senha**.
3. **Build → Firestore Database → Create database** (modo produção).
4. **Configurações do projeto (⚙️) → Geral**, em "Seus apps", clique no
   ícone **Web `</>`**, dê um nome e copie o objeto `firebaseConfig`.
5. **Configurações → Cloud Messaging → Web Push certificates → Generate key pair.**
6. **Configurações → Contas de serviço → Generate new private key** (só será
   necessário se você quiser rodar scripts administrativos fora das
   Functions; para o uso normal do app, não precisa).
7. No canto superior esquerdo do Console, clique em **Upgrade** e mude o
   projeto para o plano **Blaze** (necessário para publicar as Cloud Functions).

## 2. Preencher a configuração do Firebase nos arquivos

Abra **`firebase-config.js`** e cole os valores do `firebaseConfig` do
passo 4, além da `VAPID_KEY` do passo 5.

Abra **`sw.js`** e cole **os mesmos valores** de `firebaseConfig` lá dentro
também (um service worker não consegue importar o `firebase-config.js`
como módulo, por isso precisa estar duplicado nesse arquivo).

## 3. Pegar a chave da IA (Anthropic)

1. Crie uma conta em https://console.anthropic.com
2. Gere uma chave em **Settings → API Keys**

Guarde essa chave — você vai usá-la no passo 5 (ela nunca vai para o
código, só para o Secret Manager do Firebase).

## 4. Instalar o Firebase CLI

```bash
npm install -g firebase-tools
firebase login
```

## 5. Configurar e publicar

Dentro da pasta do projeto:

```bash
firebase use --add        # selecione o projeto que você criou

# Guarda a chave da Anthropic de forma segura (não fica em nenhum arquivo)
firebase functions:secrets:set ANTHROPIC_API_KEY

# Publica tudo: hosting (os arquivos estáticos), as regras do Firestore
# e as Cloud Functions
firebase deploy
```

Ao final, o terminal mostra a URL pública do seu site (algo como
`https://SEU-PROJETO.web.app`), já em HTTPS — obrigatório para PWA e
notificações push.

## 6. Subir para o GitHub

```bash
git init
git add .
git commit -m "Gestão financeira - versão estática"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/SEU_REPOSITORIO.git
git push -u origin main
```

(Crie antes um repositório vazio em github.com/new. Se preferir, também dá
pra criar os arquivos manualmente pelo site do GitHub: **Add file → Create
new file**, digitando o nome de cada um e colando o conteúdo.)

> Toda vez que você quiser atualizar o site publicado depois de alterar
> algo, rode `firebase deploy` de novo (e também `git push` para manter o
> GitHub atualizado — são duas coisas independentes: o GitHub guarda o
> código, o `firebase deploy` é quem coloca no ar).

## 7. "Baixar o app pelo navegador" (instalar o PWA)

Depois de publicado:

- **Android/Chrome**: abra o site → menu (⋮) → **Instalar app**.
- **iPhone/Safari**: abra o site → ícone de compartilhar → **Adicionar à Tela de Início**.
- **Desktop (Chrome/Edge)**: ícone de instalação (⊕) na barra de endereço → **Instalar**.

## 8. Ativar o lembrete diário

Dentro do app, vá em **Configurações**, defina o horário desejado e clique
em **Ativar lembrete diário** (o navegador vai pedir permissão). A partir
daí, a Cloud Function `dailyReminder` roda a cada hora e envia o aviso no
horário escolhido, via Firebase Cloud Messaging, mesmo com o app fechado.

---

## Estrutura do projeto

```
index.html, index-relacionados    → landing + login
cadastro.html                     → criar conta
dashboard.html / dashboard.js     → painel pessoal (orçamento diário, resumo)
dividas.html / dividas.js         → dívidas fixas e variáveis + estratégia da IA
reserva.html / reserva.js         → reserva de emergência
empresas.html / empresas.js       → lista de empresas
empresa.html / empresa.js         → painel de UMA empresa (?slug=nome-da-empresa)
cartoes.html / cartoes.js         → cartões de crédito e compras
assistente.html / assistente.js   → chat livre com a IA
configuracoes.html / configuracoes.js → dados do perfil e notificações

firebase-config.js   → inicializa o Firebase no navegador (preencha os valores)
finance.js           → cálculos financeiros puros (orçamento diário, meta de reserva...)
nav.js               → menu lateral/inferior + proteção de login (requireAuth)
notifications.js     → liga o botão de notificação (FCM)
ai-client.js          → chama a Cloud Function "askAI"
style.css            → todo o visual do app
manifest.json, sw.js, icons/ → PWA + notificações

firestore.rules, firestore.indexes.json, storage.rules → segurança do Firebase
firebase.json         → configuração do projeto Firebase (hosting + functions + regras)
functions/            → Cloud Functions (IA + lembrete diário) — único lugar com "pastas",
                         porque o Firebase exige essa estrutura para as functions
```

### Como os dados ficam organizados no Firestore

```
users/{uid}
  (campos: fullName, monthlyIncome, monthEndGoal, notifDailyEnabled,
   notifDailyTime, fcmTokens[])
  /debts/{id}
  /expenses/{id}
  /incomes/{id}
  /emergencyFund/main
  /emergencyFundMoves/{id}
  /companies/{id}
    /partners/{id}
    /entries/{id}
  /creditCards/{id}
  /cardPurchases/{id}
  /aiMessages/{id}
```

## Segurança e privacidade

- As **Firestore Security Rules** garantem, no próprio banco, que um usuário
  nunca leia ou escreva dados de outro usuário.
- Dos cartões de crédito, o sistema guarda **apenas** apelido, banco,
  bandeira, limite e (opcionalmente) os 4 últimos dígitos. **Nunca** número
  completo, CVV ou senha.
- A chave da Anthropic vive só no Secret Manager do Firebase, usada pela
  Cloud Function — nunca aparece em nenhum arquivo do site.

## Próximos passos possíveis

- Convites de acesso por empresa, para sócios/funcionários.
- Gráficos de evolução de gastos/dívidas ao longo dos meses.
- Importação automática de extratos (open finance).
