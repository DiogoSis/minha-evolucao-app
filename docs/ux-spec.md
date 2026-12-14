# Minha evolução: especificação de UX/UI

Versão 3 (13/12/2026). Público: engenheiro de frontend. Fonte de dados: `src/domain/` (`types.ts`, `series.ts`, `comparison.ts`, `goals.ts`, `insights.ts`, `body/`, `nutrition/`) (API em `docs/data-api.md`). Quando esta spec e o código atual divergirem nos textos da captura da balança, **vale o texto atual do `WeighCard`**.

**O que mudou da v1:** o app acompanha só **peso** (balança Yoda1) e **passos** (relógio, via Health Connect). Batimentos, repouso, HRV, estresse, sono e recuperação saíram da UI e do banco (migração v2). Entraram: onboarding de conexões, perfil opcional e métricas corporais derivadas (IMC, % gordura, massa magra, TMB) mostradas como evolução no tempo.

**O que mudou da v2:** nova aba **Nutrição** (§5.5) com calorias do dia, checklist "treinei hoje", registro de água, próximos horários, macronutrientes, prato em medidas caseiras e dicas. Ajustes ganhou a seção **"Nutrição e rotina"** (§5.4), e os lembretes de refeição e água viram notificações locais (§5.6). O banco passou para o schema v3 (tabela `daily_log`).

Pergunta central do app: **"como estou evoluindo?"**. A média de 7 dias e a variação no período vêm antes do valor do dia.

---

## 0. Regras gerais

- **Só tema claro nesta fase.** O `app.json` já fixa `userInterfaceStyle: "light"` e a `StatusBar` usa `style="dark"`. Os tokens abaixo foram validados só contra as superfícies claras. Um tema escuro exige outra rodada de validação; não inverta as cores automaticamente.
- **Idioma e números.** Use pt-BR e `toLocaleString('pt-BR')` sempre. O sinal negativo é `−` (U+2212) e o positivo é `+`. Separe valor e unidade com espaço fino normal (`81,20 kg`).
- **Sem vermelho/verde para dados.** Nenhuma cor diz "bom" ou "ruim". A direção em relação à meta é escrita em texto, com os tokens neutros do `TrendBadge` (§4.2). O token `danger` serve só para ações destrutivas, como o link "Excluir".
- **Métricas exibidas:**

| Chave UI | Fonte | Rótulo curto | Rótulo longo |
|---|---|---|---|
| `weight` | amostras `weight` (balança) | Peso | Peso |
| `steps` | amostras `steps` (agregado diário do Health Connect, `value` = passos do dia) | Passos | Passos |
| `bmi` | **derivada** de peso + altura (`body.ts`) | IMC | Índice de massa corporal (IMC) |
| `body_fat` | **derivada** de IMC + idade + sexo (Deurenberg) | % gordura | Gordura corporal (estimativa) |
| `lean_mass` | **derivada** de peso + altura + sexo (Boer) | Massa magra | Massa magra (estimativa) |
| `bmr` | **derivada** de peso + altura + idade + sexo (Mifflin-St Jeor) | TMB | Taxa metabólica basal (estimativa) |

  - As derivadas são calculadas na leitura, ponto a ponto, com a **idade na data de cada pesagem**. Não são gravadas e não têm meta nem histórico de registros.
  - Toda derivada mostra o aviso `ESTIMATE_DISCLAIMER` ("Estimativa por fórmula, erro de vários pontos percentuais. Não é diagnóstico."); o IMC mostra `BMI_DISCLAIMER`.
  - Distância (km), faixa de peso saudável e as referências (Devine, Mosteller, Tanaka, passada) são valores de apoio, não chips.
- **Conexões.** Cada métrica armazenada pertence a um dispositivo (`METRIC_DEVICE`: peso → balança, passos → relógio). O estado de cada cartão vem de `cardVisibility(conectado, temDados)`:
  - `active`: conectado; mostra ações (Pesar, Sincronizar).
  - `history`: desconectado mas com dados; mostra o histórico com a linha "Balança desconectada · histórico preservado" (ou "Relógio desconectado · histórico preservado") e sem ações de captura.
  - `hidden`: desconectado e sem dados; o cartão não aparece.
- **Perfil incompleto.** Derivada sem dado de perfil some e dá lugar ao texto de `missingText(missingFor(...))`, por exemplo "Informe altura e sexo em Ajustes › Perfil para ver.", com link para `Settings {section:'profile'}`. Menor de 18 anos: IMC e % gordura mostram "As faixas de IMC e a % de gordura são para adultos." no lugar da classificação.

---

## 1. Tokens de design (`src/ui/theme.ts`)

O arquivo exporta `colors`, `series`, `chart`, `type`, `space`, `radius` e `touch` como objetos `as const`. Todas as razões de contraste abaixo foram medidas.

### 1.1 Cores de interface (partem do `App.tsx`)

| Token | Hex | Uso | Contraste |
|---|---|---|---|
| `bg` | `#f3f6f2` | fundo das telas | — |
| `surface` | `#ffffff` | cartões e área dos gráficos | — |
| `surfaceMuted` | `#edf3ec` | botão secundário, segmento inativo, chips | — |
| `border` | `#e0e8df` | borda de cartão | — |
| `divider` | `#dde6dc` | linhas do histórico | — |
| `ink` | `#183e38` | títulos, valores | 10,8:1 em `bg` |
| `inkSecondary` | `#526d61` | mensagens, texto de apoio | 5,2:1 em `bg` |
| `inkMuted` | `#5f716a` | datas, rótulos, eixos, legenda, linha de meta | 4,75:1 em `bg`, 4,59:1 em `surfaceMuted` |
| `label` | `#60796e` | rótulos em caixa alta nos cartões | 4,7:1 em `surface` |
| `eyebrow` | `#55776d` | sobretítulo | 4,5:1 em `bg` |
| `primary` | `#205e4b` | botão primário, aba ativa, segmento ativo | 7,6:1 com branco |
| `onPrimary` | `#ffffff` | texto sobre `primary` | — |
| `towardBg` / `towardInk` | `#e3efe8` / `#205e4b` | `TrendBadge` "rumo à meta" | 6,4:1 |
| `neutralBg` / `neutralInk` | `#edf3ec` / `#5f716a` | `TrendBadge` "estável", "afastando da meta" ou "sem meta" | 4,6:1 |
| `demoBg` / `demoInk` | `#fff0cd` / `#73551c` | faixa de modo demonstração | 6,1:1 |
| `demoTag` | `#8b6b2d` | selo "SIMULAÇÃO" | 4,95:1 em `surface` |
| `danger` | `#8a5148` | só "Excluir" e "Remover" | 5,75:1 em `bg` |

- **Substituições em relação ao `App.tsx`:**
  - O texto cinza `#687b74` (4,1:1, abaixo de AA) passa a ser `inkMuted` `#5f716a`.
  - O rodapé `#7b8e81` (3,2:1) passa a ser `inkMuted`.
  - O resto mantém o mesmo hex.

### 1.2 Cores de série (validadas com a skill `dataviz`)

Cada gráfico mostra **uma métrica só**, nunca dois eixos. A cor serve para identificar a métrica e acompanha a métrica em todas as telas: cartão, gráfico, chip e legenda. O mapa fica em `metricColor: Record<AnyMetric, string>`.

| Métrica | Token |
|---|---|
| Peso | `series.weight` (`#2a78d6`) |
| Passos | `series.steps` |
| IMC | `metricColor.bmi` |
| % gordura | `metricColor.body_fat` |
| Massa magra | `metricColor.lean_mass` |
| TMB | `metricColor.bmr` |

- **Hex final em `src/ui/theme.ts`.** Reaproveitar a paleta já validada da v1 na **ordem dos chips** (Peso → Passos → IMC → % gordura → Massa magra → TMB) mantém os pares vizinhos que passaram (`#2a78d6`, `#eb6834`, `#1baf7a`, `#6250d6`, `#e87ba4`). A sexta cor (TMB) exige rodar de novo `validate_palette.js --mode light --surface #ffffff` nessa ordem antes de fechar.
- **Não mude a ordem dos chips** sem validar de novo.
- **Alívio para cores abaixo de 3:1.** Esses gráficos sempre mostram o rótulo direto do último valor e o resumo em texto. Além disso, a lista de histórico funciona como visão em tabela. Por isso, o texto nunca usa a cor da série: valores e rótulos usam `ink`/`inkMuted`.
- **Régua do IMC** (`BmiScale`, §4.10): as 6 faixas usam tons neutros em degradê de `surfaceMuted` a `inkMuted`, **nunca** vermelho/verde. A faixa "Peso normal" não é destacada por cor; o marcador do valor atual é `ink`.
### 1.3 Elementos do gráfico

| Token | Valor |
|---|---|
| `chart.grid` | `#e3eae2`, 1px, somente linhas horizontais (3 linhas) |
| `chart.baseline` | `#c9d4cb`, 1px |
| `chart.axisText` | `inkMuted`, 11sp, `tabular-nums` |
| `chart.goal` | `inkMuted`, 1,5px, tracejado `[6,4]` |
| `chart.lineWidth` | 2 |
| `chart.pointRadius` | 4 (diâmetro de 8), com anel de 2px em `surface` |
| `chart.rawOpacity` | 0,35 (pontos crus, atrás da média móvel) |
| `chart.barRadius` | 4 (só no topo) |
| `chart.barGap` | 2px de `surface` entre barras e entre segmentos |
| `chart.scrub` | `ink` a 1px (linha-guia ao arrastar) |

### 1.4 Tipografia (fonte do sistema e `allowFontScaling` padrão)

| Token | Tamanho/peso | Uso |
|---|---|---|
| `type.display` | 38/700, `ink` | título da tela |
| `type.hero` | 56/600, `ink`, `tabular-nums`, `maxFontSizeMultiplier` 1.3 | valor principal (peso na captura, cartão herói) |
| `type.value` | 28/600, `ink`, `maxFontSizeMultiplier` 1.5 | valor do `MetricCard` |
| `type.h2` | 22/600, `ink` | título de seção |
| `type.h3` | 17/600, `ink` | título de cartão ou de estado vazio |
| `type.body` | 15/400, lineHeight 23, `inkSecondary` | texto |
| `type.small` | 13/400, lineHeight 20, `inkMuted` | apoio, datas |
| `type.label` | 11/700, letterSpacing 1.5, caixa alta, `label` | rótulo de cartão |
| `type.eyebrow` | 10/700, letterSpacing 2, `eyebrow` | sobretítulo |
| `type.button` | 15/700 | botões |
| `type.mono` | 11, `monospace` | pacote hex de diagnóstico |

O `App.tsx` usa 64 para o peso da captura. Reduza para `hero` = 56, para caber com fonte ampliada.

### 1.5 Espaço, raio e toque

- `space`: `xs 4 · sm 8 · md 12 · lg 16 · xl 24 · xxl 32`. A margem lateral da tela é `xl` (24) e o espaço entre cartões é `lg`.
- `radius`: `sm 8 · md 14 (botão, faixa) · lg 24 (cartão) · pill 999`.
- `touch.min`: 48. Todo item tocável mede pelo menos 48×48dp; use `hitSlop` quando o visual for menor.

---

## 2. Navegação

- Use `@react-navigation/bottom-tabs` com 5 abas. A aba inicial é **Evolução**.
- **Onboarding condicional.** Enquanto `useConnections().data === null` (nada salvo em `settings.connections`), o app mostra só a tela `Onboarding` (§5.0), sem abas. Ao salvar, entra nas abas. Quem atualizou da v1 já tem conexões inferidas pela migração e não vê o onboarding.
- Ícones: `Ionicons` de `@expo/vector-icons` (já incluso no Expo Go; instale com `npx expo install @expo/vector-icons`). Use a variante preenchida quando a aba está ativa e `-outline` quando está inativa.

| Ordem | Rota | Rótulo | Ícone ativo / inativo |
|---|---|---|---|
| 1 | `Evolution` | Evolução | `trending-up` / `trending-up-outline` |
| 2 | `Today` | Hoje | `today` / `today-outline` |
| 3 | `Nutrition` | Nutrição | `nutrition` / `nutrition-outline` |
| 4 | `Metrics` | Métricas | `stats-chart` / `stats-chart-outline` |
| 5 | `Settings` | Ajustes | `settings` / `settings-outline` |

- **Barra de abas:**
  - fundo `surface`, borda superior `border`
  - ativo `primary`, inativo `inkMuted`
  - rótulo 12sp sempre visível
  - altura ≥ 56 + inset inferior
- **Sem cabeçalho nativo.** Cada tela desenha o próprio título dentro do `ScrollView`.
- **Parâmetros:**
  - `Metrics` recebe `{ metric?: AnyMetric; focusCapture?: boolean }`.
  - `Settings` recebe `{ section?: 'profile' | 'nutrition' | 'connections' | 'goals' | 'export'; request?: number }`, que rola até a seção pedida (`'sources'` da v1 virou `'connections'`).
- **Telas empilhadas** (stack dentro de Ajustes, ou modal): `GoalForm` (título "Nova meta" ou "Editar meta") e `Privacy`, com botão voltar nativo.
- **Período compartilhado.** Um contexto `PeriodContext` guarda `period: '7d' | '30d' | '90d' | 'all'`, com padrão `'30d'`. Evolução e Métricas usam o mesmo valor. Fica só em memória.

## 3. Formatação (`src/ui/format.ts`, funções puras e testadas)

| Função | Regra | Exemplos |
|---|---|---|
| `fmtWeight(kg)` | 2 casas fixas | `81,20 kg` |
| `fmtSteps(n)` | inteiro, separador de milhar | `8.432 passos` |
| `fmtKm(km)` | 1 casa | `5,2 km` |
| `fmtBmi(v)` | 1 casa, sem unidade | `24,3` |
| `fmtPercent(v)` | 1 casa | `22,4 %` |
| `fmtKcal(v)` | inteiro, separador de milhar | `1.650 kcal/dia` |
| massa magra | igual a `fmtWeight`, 1 casa | `58,1 kg` |
| `fmtDelta(metric, d)` | mesma unidade e casas da métrica, com sinal; vale para `MetricType` e `BodyMetric` | `−0,80 kg`, `+512 passos`, `−0,4` (IMC), `−0,6 %`, `+12 kcal/dia` |
| `fmtRate` | ritmo | `−0,40 kg/semana`, `+300 passos/semana` |
| `fmtDate` | relativo até 6 dias, depois data curta | `hoje, 08:12` · `ontem, 22:40` · `seg., 13 out.` · `13/10/2026` |
| `fmtLongDate` | data por extenso | `quinta-feira, 16 de outubro` |
| `barSummary(...)` | texto acessível do `BarChart` | ver §4.6 |

Rótulos falados (`METRIC_LABELS[m].unit`): "quilos", "passos", "pontos de IMC", "por cento", "quilocalorias por dia".

**Limiar "estável"** (|Δ| abaixo do limiar conta como estável):

| Métrica | Limiar |
|---|---|
| peso | 0,2 kg |
| passos (média/dia) | 300 passos |
| IMC | 0,1 |
| % gordura | 0,3 pt |
| massa magra | 0,2 kg |
| TMB | 10 kcal/dia |

---

## 4. Componentes (`src/ui/components/`)

Tipos `MetricType = 'weight' | 'steps'`, `BodyMetric = 'bmi' | 'bmr' | 'body_fat' | 'lean_mass'` e `Period = '7d' | '30d' | '90d' | 'all'`. Onde a spec diz `metric`, componentes de série (`MetricCard`, `LineChart`, `TrendBadge`, `MetricChips`) aceitam `AnyMetric` (`MetricType | BodyMetric`).

### 4.1 `Button` (extraído do `App.tsx`, sem mudar o comportamento)

```ts
{ title: string; onPress: () => void; disabled?: boolean; secondary?: boolean;
  icon?: keyof typeof Ionicons.glyphMap; accessibilityHint?: string }
```

- **Visual:**
  - primário: `primary`/`onPrimary`
  - secundário: `surfaceMuted`/`ink`
  - `radius.md`, padding 17, altura ≥ 48, `disabled` → opacidade 0,4
- **A11y:**
  - `accessibilityRole="button"` e `accessibilityState={{disabled, busy}}`
  - `busy` vale `true` quando o título termina em "…"; aceita a prop `busy?: boolean`

### 4.2 `TrendBadge`

```ts
{ metric: MetricType; delta: number | null; direction: 'toward' | 'away' | 'stable' | 'none';
  compareLabel: string /* ex.: 'vs. 30 dias anteriores' */ }
```

- **Conteúdo:** glifo + delta + estado. Exemplos:
  - `↓ −0,80 kg · rumo à meta`
  - `↓ −1.200 passos · afastando da meta`
  - `→ estável`
- **Sem meta:** só `↓ −0,80 kg`, com estilo neutro.
- **Glifos:** `↑` (Δ>0), `↓` (Δ<0), `→` (estável).
- **Cores:**
  - `toward` → `towardBg`/`towardInk`
  - `away`, `stable` e `none` → `neutralBg`/`neutralInk`
  - **nunca vermelho**
- **`delta === null`:** não renderiza nada.
- **A11y:** um único texto, por exemplo `accessibilityLabel="Queda de 0,80 quilo vs. 30 dias anteriores, rumo à meta"`. Os glifos ficam fora do rótulo falado.

### 4.3 `MetricCard`

```ts
{ metric: MetricType; title: string; value: string | null /* já formatado */; unit?: string;
  caption: string /* ex.: 'Média de 7 dias' */; trend?: TrendBadgeProps; sparkline?: {x: number; y: number}[];
  footnote?: string; variant?: 'hero' | 'default'; onPress?: () => void; state?: 'ok' | 'loading' | 'empty';
  emptyText?: string }
```

- **Layout:**
  1. Faixa de 4×16 na cor da série + `title` (`type.label`).
  2. `value` + unidade (`hero`: `type.hero`; `default`: `type.value`).
  3. `caption` (`type.small`).
  4. `TrendBadge`.
  5. Sparkline de 40dp de altura: linha de 2px na cor da série, sem eixo, último ponto marcado.
- **Cartão:** `surface`, borda `border`, `radius.lg`, padding `xl`.
- **Estados:**
  - `loading`: blocos cinza `surfaceMuted` no lugar do valor e da sparkline. Sem spinner por cartão.
  - `empty`: valor `—` + `emptyText`.
- **Estimativas (derivadas):**
  - `title` com sufixo, por exemplo "% GORDURA · ESTIMATIVA"
  - `footnote` = `ESTIMATE_DISCLAIMER`
- **Desconectado (`history`):** `footnote` = "Balança desconectada · histórico preservado" ou "Relógio desconectado · histórico preservado", sem botões de ação.
- **A11y:**
  - Com `onPress`: `accessibilityRole="button"` e `accessibilityHint="Abre o detalhe da métrica"`.
  - Use `accessible` no cartão inteiro, com o rótulo resumindo título, valor, legenda e tendência.
  - A sparkline é `importantForAccessibility="no"`, porque o texto já está no rótulo.

### 4.4 `PeriodSelector`

```ts
{ value: Period; onChange: (p: Period) => void }
```

- **Controle segmentado** com 4 segmentos de mesma largura: `7 dias` · `30 dias` · `90 dias` · `Tudo`.
  - Segmento ativo: `primary`/`onPrimary`.
  - Inativo: `surfaceMuted`/`ink`.
  - Altura 48, `radius.md`.
- **A11y:**
  - O contêiner tem `accessibilityRole="tablist"`.
  - Cada segmento tem `role="tab"`, `accessibilityState={{selected}}` e rótulo "Últimos 7 dias", "Últimos 30 dias", "Últimos 90 dias" ou "Todo o período".

### 4.5 `LineChart` (SVG próprio com `react-native-svg`)

```ts
{ metric: MetricType; points: {t: number; v: number}[] /* valores crus */;
  movingAvg?: {t: number; v: number}[]; goal?: number; height?: number /* 200 */;
  formatValue: (v: number) => string; summary: string /* resumo para leitor de tela */ }
```

- **Marcas:**
  - Pontos crus: círculos de 8dp na cor da série com opacidade `rawOpacity`.
  - Média móvel: linha de 2px na cor da série, `strokeLinejoin="round"`.
  - Último ponto da média: marcador de 8dp com anel de 2px em `surface`, mais o **rótulo direto** do valor em `ink` 13/600.
  - Com mais de 120 pontos, omita os pontos crus e mostre só a média.
- **Linha de meta:** horizontal, `chart.goal`, com o rótulo "Meta 78,00 kg" na ponta direita em `inkMuted`. Entra no cálculo do domínio Y.
- **Eixo Y:**
  - 3 marcações "redondas" à esquerda, com grade horizontal.
  - Não começa em zero, porque é linha.
  - Domínio = mín./máx. dos dados ± 10%.
- **Eixo X:**
  - 3 rótulos: início, meio e fim.
  - Formato `13 out.`; em `all` com mais de 1 ano, `out. 2025`.
- **Arraste (camada de toque, padrão):**
  - Pressionar e arrastar mostra a linha-guia `chart.scrub` e um balão em `surface`/`border` com a data, a média 7 d e o valor do dia, por exemplo: "13 out. · média 81,35 kg · dia 81,10 kg".
  - Ao soltar, o balão some.
  - Use `onResponderMove` do RN; não precisa de lib de gesto.
- **Menos de 2 pontos:** não desenha o gráfico. O pai mostra o `EmptyState`.
- **A11y:**
  - `accessibilityRole="image"` e `accessibilityLabel={summary}`.
  - Exemplo de `summary`: "Peso, últimos 30 dias: média de 7 dias foi de 82,10 para 81,30 quilos, queda de 0,80. Meta 78 quilos."
  - O arraste não é a única forma de ler os valores: o histórico em lista é a visão em tabela.

### 4.6 `BarChart` (genérico; usado por Passos)

```ts
{ metric: MetricType; bars: { date: string; value: number; partial?: boolean }[]; weekly: boolean;
  goal?: number; height?: number /* 180 */; formatValue: (v: number) => string; summary: string }
```

- **Barras:**
  - Uma barra por dia, eixo Y começando em **0** (`countScale(max)` dá o máximo e 3 marcações).
  - Topo arredondado com raio 4, 2px de espaço entre as barras, cor da série.
  - Com mais de 45 dias, `weeklyMeans` agrega por semana (média de dias completos) e o subtítulo diz "média semanal".
  - Dia sem dado: sem barra (não é zero).
  - **Hoje (`partial`)**: barra em contorno de 1,5px na cor da série, sem preenchimento, e rótulo "hoje (parcial)" no balão.
- **Linha de meta:** igual à do `LineChart`, com rótulo "Meta 8.000 passos".
- **Toque numa barra:** balão com a data e o valor, por exemplo "seg., 13 out. · 8.432 passos · 3,5 km". A área de toque é a coluna inteira.
- **A11y:**
  - `accessibilityRole="image"` e `summary` (gerado por `barSummary`).
  - Exemplo: "Passos, últimos 30 dias: média 7.840 por dia, mínimo 3.120, máximo 12.410. Meta 8.000."
### 4.7 `GoalProgress`

```ts
{ goal: Goal; metricLabel: string; startValue: number; currentValue: number; percent: number /* 0–100, de evolution.ts */;
  ratePerWeek: number | null; projectedAt: string | null; formatValue: (v: number) => string; onEdit?: () => void }
```

- **Layout:**
  1. Título "Meta de peso: 78,00 kg".
  2. Barra de 8dp: trilho `surfaceMuted`, preenchimento `primary`, `radius.pill`.
  3. Texto "62% · de 84,00 kg para 78,00 kg · agora 80,30 kg".
  4. Linha de projeção.
- **Projeção:**
  - Com data: "No ritmo atual (−0,40 kg/semana), você chega à meta por volta de 12 de dez."
  - Sem data (ritmo nulo ou no sentido oposto): "No ritmo atual, ainda não dá para projetar uma data."
  - Com prazo, mais uma linha: "Prazo: 31 de dez."
- **`direction: 'keep'`:**
  - Sem barra.
  - Texto "Manter 78,00 kg ± 1,00 kg · agora 78,40 kg · dentro da faixa" ou "fora da faixa".
  - Faixa: peso ±1 kg, passos ±500.
- **Meta atingida:** "Meta atingida em 3 de out." com ícone `checkmark-circle` em `primary`.
- **A11y:**
  - `accessibilityRole="progressbar"` e `accessibilityValue={{min:0,max:100,now:percent}}`.
  - O rótulo inclui o texto da projeção.

### 4.8 `EmptyState`

```ts
{ title: string; text: string; action?: { title: string; onPress: () => void }; tone?: 'neutral' | 'error' }
```

- **Visual:** sem ilustração. `type.h3` + `type.body` + `Button` secundário opcional, com padding vertical 28 (igual ao vazio atual).
- **`error`:** texto em `inkSecondary`, botão "Tentar novamente".
- **A11y:**
  - Título com `accessibilityRole="header"`.
  - Com `tone="error"`, o texto usa `accessibilityLiveRegion="polite"`.

### 4.9 Componentes menores

- **`DemoBanner`:** a faixa atual, com textos que variam por contexto (§5).
- **`SectionHeader`:** `{ title; trailing?: string }`, igual a "Histórico · N registros". O título tem `role="header"`.
- **`MetricChips`:** fila horizontal rolável de chips (altura 40 + `hitSlop` até 48) na ordem e com as cores de §1.2.
  - Chip ativo: fundo `ink` e texto branco.
  - Inativo: fundo `surfaceMuted`, faixa de 3dp na cor da série à esquerda, texto `ink`.
  - A11y: `role="tab"` e `selected`.

### 4.10 `BmiScale` (Métricas › Peso e Métricas › IMC)

```ts
{ value: number; category: BmiCategory; healthy: { min: number; max: number } /* kg */; adult: boolean | null }
```

- **Régua horizontal** de 12dp de `BMI_SCALE[0]` (15) a `BMI_SCALE[1]` (42), dividida nas 6 faixas da OMS (`BMI_CATEGORIES`), tons neutros (§1.2), separadas por 2px de `surface`.
- **Marcador:** triângulo/linha `ink` em `bmiScalePosition(value)` (valores fora da régua ficam presos às pontas).
- **Abaixo:** marcações 18,5 · 25 · 30 · 35 · 40 em `inkMuted` 11sp; depois o texto "IMC 24,3 · Peso normal" (`type.h3`) e "Faixa de peso saudável para sua altura: 56,7 a 76,3 kg" (`type.small`); por fim `BMI_DISCLAIMER`.
- **Menor de 18 (`adult === false`):** régua oculta; texto "As faixas de IMC são para adultos." mais o valor.
- **A11y:** um nó só, `accessibilityRole="image"`, rótulo por extenso sem depender da cor: "Índice de massa corporal 24,3, faixa peso normal, entre 18,5 e 24,9. Peso saudável para sua altura: de 56,7 a 76,3 quilos." Os rótulos das faixas também aparecem em texto, nunca só pela posição.

### 4.11 `BmiLine`

```ts
{ kg: number | null; profile: Profile; at?: Date }
```

- Uma linha em `type.small`: "IMC 24,3 · Peso normal". Sem altura: "Informe a altura em Ajustes › Perfil para ver o IMC." (link → `Settings {section:'profile'}`). Menor de 18: "IMC 19,8 · faixas de adulto não se aplicam".
- A11y: texto simples; o link tem `accessibilityRole="link"`.

### 4.12 `ProfileForm` (Onboarding e Ajustes › Perfil)

```ts
{ value: Profile; onChange: (p: Profile) => void; showAge?: boolean }
```

- **Altura** (`TextInput keyboardType="decimal-pad"`, placeholder "175", sufixo "cm"): `parseHeightCm` aceita `175`, `175,5` e `1,75`; erro de `validateHeight` ("Use uma altura entre 100 e 250 cm.").
- **Data de nascimento** (`TextInput keyboardType="number-pad"`, placeholder "DD/MM/AAAA"): `maskBirthDate` insere as barras ao digitar; `parseBirthDate` + `validateBirthDate` (1900…hoje, idade 10–120). Sem seletor de data nativo. Com `showAge`, mostra "34 anos" ao lado.
- **Sexo** (segmentado): "Masculino" · "Feminino" · "Prefiro não informar" (`null`). Ajuda: "Usado só nas fórmulas de TMB, % gordura, massa magra, peso ideal e passada."
- Todos os campos são opcionais; campo vazio = `null`. Erros em `small` abaixo do campo, com live region.
- Rodapé: "Seu perfil fica só neste celular."

---

### 4.13 `ChipGroup`

Escolha múltipla em chips que quebram linha, com 48dp de altura e raio `pill`. Desmarcado: fundo `surfaceMuted`, texto `ink`. Marcado: fundo `primary`, texto `onPrimary` e ícone `checkmark`, para não depender só da cor. Cada chip usa `accessibilityRole="checkbox"` + `checked`. Usado em Ajustes (esportes, restrições, alergias, condições) e no "Treinei hoje".

### 4.14 `SwitchRow`

Rótulo (`body`, `ink`) + hint opcional (`small`) e um `Switch` nativo (trilho `primary` ligado e `border` desligado). O `Switch` recebe o rótulo e o hint como `accessibilityLabel`/`accessibilityHint`. Usado nos lembretes.

## 5. Telas

### Estados globais (valem para todas as telas)

| Estado | Comportamento |
|---|---|
| Carregando (1ª leitura do SQLite) | cartões em `loading` (§4.3); nunca tela branca |
| Erro no banco | `EmptyState` com `tone="error"`: **"Não foi possível abrir seus dados"** · "Tente novamente." · botão **"Tentar novamente"** |
| Modo demo (`isDemo`) | `DemoBanner` logo abaixo do título |
| Sincronizando (só com relógio conectado) | texto `small`, com `accessibilityLiveRegion`, **"Sincronizando com o Health Connect…"** no rodapé de Hoje e em Ajustes |

- **Faixa do modo demo:**
  - Título: **"Modo demonstração · Expo Go"**
  - Em Evolução, Hoje e Métricas: "Dados simulados de 90 dias para testar as telas. Nada vem da balança nem do relógio."
  - Em Métricas > Peso: o texto atual, "Peso simulado para testar as telas e o histórico. Nenhum dado vem da balança."

### 5.0 Onboarding (primeiro uso)

**Objetivo.** Escolher o que conectar e, se quiser, preencher o perfil. Aparece só quando não há `connections` salvo (§2).

**Passo 1: conexões.**
1. Sobretítulo **"BEM-VINDO"**, título **"O que você vai usar?"** e texto "Dá para mudar depois em Ajustes › Conexões."
2. Três opções grandes (cartões tocáveis, `accessibilityRole="radio"`, `accessibilityState={{checked}}`), cada uma com ícone, título e uma linha:
   - **Balança** (`scale-outline`): "Peso pela balança Yoda1, via Bluetooth."
   - **Relógio** (`watch-outline`): "Passos do dia, lidos do Health Connect."
   - **Os dois**: "Peso e passos."
3. Botão primário **"Continuar"** (desabilitado sem escolha).

**Passo 2: perfil (opcional).**
1. Título **"Sobre você"** e texto "Opcional. Com altura, idade e sexo o app calcula IMC, gasto em repouso e distância. Fica só neste celular."
2. `ProfileForm` (§4.12).
3. Botões: primário **"Começar"** e secundário **"Pular"** (salva conexões com o perfil vazio).

**Ao começar:** salva `connections` (e o perfil, se houver). Se o relógio foi escolhido, chama `connectWatch()`, que abre o pedido de permissão do Health Connect só para **Passos**. Permissão negada não bloqueia: o app abre e Ajustes › Conexões mostra "Sem permissão de leitura." No modo demo, o pedido de permissão é pulado.

**A11y:** o grupo de opções tem `accessibilityRole="radiogroup"`; o título de cada passo recebe o foco ao trocar de passo.

### 5.1 Evolução (aba inicial)

**Objetivo.** Responder "como estou evoluindo?" no período escolhido.

**Hierarquia:**
1. Sobretítulo **"SEU ACOMPANHAMENTO PESSOAL"**, título **"Minha evolução"** e subtítulo dinâmico:
   - "Como você está evoluindo nos últimos 30 dias." (7, 30 ou 90 dias)
   - "Como você está evoluindo desde o início." (tudo)
2. `DemoBanner` (no modo demo).
3. `PeriodSelector`.
4. **Cartão herói de Peso** (`MetricCard variant="hero"`, conforme `cardVisibility`):
   - valor = média de 7 dias no fim do período; `caption` "Média de 7 dias"
   - `BmiLine` (§4.11) com a média de 7 dias
   - "Faixa saudável para sua altura: 56,7 a 76,3 kg" (`small`; só com altura)
   - `TrendBadge` com a variação da média entre o início e o fim do período, `compareLabel` "no período"
   - `LineChart` compacto (altura 140) com a média móvel e a meta
   - `GoalProgress` de peso, se houver meta
5. **Cartão "Composição estimada"** (só com pesagens no período):
   - Título "COMPOSIÇÃO ESTIMADA" e uma linha por derivada, na ordem IMC, % gordura, Massa magra, TMB:
     - rótulo · valor atual (último ponto de `bodySeries`) · variação no período (`fmtDelta`) · sparkline de 32dp na cor da derivada.
   - Derivada sem dado de perfil: a linha mostra o `missingText` no lugar do valor (uma vez só, agrupando os campos que faltam).
   - Rodapé: `ESTIMATE_DISCLAIMER`.
   - Toque numa linha → `Metrics {metric}`.
   - Sem altura: o cartão vira "Informe sua altura em Ajustes › Perfil para ver IMC e composição estimada." + link.
6. **Cartão Passos** (conforme `cardVisibility`):
   - valor = média por dia no período (só dias completos); `caption` "Média por dia"
   - linhas de apoio: "Distância total: 132,4 km" (com altura) e `TrendBadge` período atual vs. anterior de mesmo tamanho (`compareLabel` "vs. 30 dias anteriores"; em "Tudo", "vs. primeiras 4 semanas")
   - sparkline das médias semanais
   - toque → `Metrics {metric:'steps'}`
7. **Seção "Metas"**: um `GoalProgress` para cada meta além do peso (hoje, a de passos).
   - Sem nenhuma meta: `EmptyState` "Nenhuma meta definida" · "Defina uma meta para ver o progresso e uma projeção de quando você chega lá." · **"Criar meta"** → `GoalForm`.
8. **Seção "Observações"** (só com os dois dispositivos com dados): até 3 itens de `stepsWeightObservations`, em texto.
   - Exemplo: "Nas semanas com média acima de 8.000 passos, seu peso médio caiu 0,30 kg; nas outras, subiu 0,10 kg."
   - Rodapé fixo (`small`): **"Observações mostram coincidências nos seus dados, não causa e efeito."**
   - Vazio: "As observações aparecem depois de 4 semanas com peso e passos registrados."
9. **Seção "Marcos"**: lista com ícone `flag-outline` (`inkMuted`) + texto + data. Exemplos:
   - "Primeira pesagem · 2 de jul."
   - "14 dias seguidos registrando peso"
   - "Metade da meta de peso alcançada · 9 de out."
   - Some quando estiver vazia.

**Estados específicos:**

| Situação | Comportamento |
|---|---|
| Sem nenhum dado, só balança | `EmptyState` "Sua evolução começa aqui" · "Faça a primeira pesagem para começar." · **"Pesar agora"** (→ Métricas > Peso) |
| Sem nenhum dado, só relógio | `EmptyState` "Sua evolução começa aqui" · "Sincronize para trazer seus passos do Health Connect." · **"Sincronizar"** |
| Sem nenhum dado, os dois | "Faça a primeira pesagem ou sincronize seus passos." · **"Pesar agora"** |
| Métrica sem dados no período | cartão `empty` com "Sem dados nos últimos 30 dias." |
| Relógio conectado sem permissão | cartão Passos `empty` com "Permita o acesso a Passos no Health Connect em Ajustes." + toque → `Settings {section:'connections'}` |
| Relógio conectado, mas nada recebido | "Nenhum passo recebido ainda. Confira se o app do relógio grava no Health Connect." |
| Dispositivo desconectado com dados | cartão em `history` (§0) |

### 5.2 Hoje

**Objetivo.** Ver rapidamente o dia e pesar.

**Hierarquia:**
1. Título **"Hoje"** + subtítulo `fmtLongDate` ("quinta-feira, 16 de outubro").
2. `DemoBanner`.
3. **Cartão Peso** (`hero`, se a balança estiver `active` ou `history`):
   - Com pesagem hoje:
     - valor do dia
     - `caption` "Pesado às 07:42"
     - texto "Média de 7 dias: 81,30 kg"
   - Sem pesagem hoje:
     - valor `—`
     - `caption` "Sem pesagem hoje · última: 81,20 kg, ontem"
     - sem nenhuma pesagem: "Nenhuma pesagem ainda"
   - `BmiLine` com o último peso.
   - Balança conectada: botão primário **"Pesar"** (`icon="scale-outline"`) → `Metrics {metric:'weight', focusCapture:true}`. A captura **não** começa sozinha.
   - Balança desconectada: sem botão; "Balança desconectada · histórico preservado".
4. **Cartão "PASSOS HOJE"** (se o relógio estiver `active` ou `history`):
   - valor `fmtSteps(today)` (`type.value`); `caption` "Atualizado às 14:05"
   - "Média de 7 dias: 7.840 passos" (dias completos)
   - "Distância: 5,2 km" (com altura; sem altura, omitido)
   - com meta: barra fina de progresso + "65% da meta de 8.000"
   - sem passos hoje: valor `—` e "Nenhum passo recebido hoje."
   - nota `small`: "Total do dia somado pelo Health Connect, sem contar o celular e o relógio duas vezes."
   - toque → `Metrics {metric:'steps'}`
5. **Rodapé** (só com relógio conectado):
   - "Última sincronização: hoje, 08:12" + `Button` secundário **"Sincronizar"** ("Sincronizando…" quando ocupado)
   - No modo demo: "Dados de demonstração · Salvo neste celular", sem botão
   - Erro de sincronização: "Não foi possível sincronizar. Tente novamente." (live region)

### 5.3 Métricas

**Objetivo.** Detalhe de cada métrica, comparação de períodos e histórico.

**Hierarquia comum:**
1. Título **"Métricas"**.
2. `MetricChips`: **Peso**, **Passos**, **IMC**, **% gordura**, **Massa magra**, **TMB**. Peso some sem balança nem pesagens; Passos some sem relógio nem passos; derivadas somem sem pesagens. Derivada com perfil incompleto continua no chip, mas a tela mostra o `missingText` no lugar do gráfico. Padrão: o parâmetro recebido ou o primeiro chip.
3. `DemoBanner`.
4. **[Só Peso, balança conectada] Cartão de captura** (§6).
5. **[Só Peso] Cartão IMC** com `BmiScale` (§4.10), usando o último peso. Sem altura: "Informe a altura em Ajustes › Perfil para ver o IMC."
6. `PeriodSelector`.
7. **Gráfico:**
   - Peso: `LineChart` com média móvel e meta.
   - Passos: `BarChart` (§4.6) com linha da meta; diário até 45 dias, semanal acima.
   - Derivadas: `LineChart` da série `bodySeries(pesos, perfil, métrica)` com média móvel de 7 dias; sem meta. Abaixo, `ESTIMATE_DISCLAIMER` (IMC: `BMI_DISCLAIMER`).
8. **Linha de resumo:** 4 colunas com valores em `type.h3` `tabular-nums`:
   - Peso e derivadas: "Média", "Mín.", "Máx." e "Variação".
   - Passos: "Média/dia", "Mín.", "Máx." e "Distância" (total do período; sem altura, "Variação"). Só dias completos.
9. **"Comparações":** 3 linhas no formato `rótulo` · `valor atual` · `TrendBadge`:
   - "Esta semana vs. anterior"
   - "Este mês vs. anterior"
   - "Desde o início" (primeira semana vs. última semana)
   - Com dado insuficiente: "—" + "Dados insuficientes".
10. **Meta** (só Peso e Passos): `GoalProgress` com `onEdit`, ou o link-botão **"Definir meta para peso"** / **"Definir meta de passos"** → `GoalForm {metric}`.
11. **"Histórico · N registros"**, do mais recente para o mais antigo, carregando 50 por vez com o botão **"Mostrar mais"**.
    - Peso: valor (`type.h3`) + data + selo "SIMULAÇÃO" para `source='demo'` + origem ("Balança", "Manual").
    - Passos: uma linha por dia, "8.432 passos · 3,5 km" + data; hoje aparece como "hoje (parcial)". Origem: nomes dos apps em `data.origins` (mapear `com.sec.android.app.shealth` → "Samsung Health"; senão, mostrar o pacote).
    - **Excluir** só aparece para `source` igual a `scale`, `manual` ou `demo`. O texto e o Alert são os atuais:
      - Alert: título "Excluir pesagem?", mensagem "81,20 kg será removido do histórico." e botões "Cancelar"/"Excluir".
      - Em passos de demo: "Excluir registro?" / "{valor} será removido do histórico."
    - Para passos do Health Connect, rodapé da lista: "Passos vêm do Health Connect; edite no app de origem. Excluir aqui faria eles voltarem na próxima sincronização."
    - Derivadas não têm histórico de registros; mostre "Valores calculados por pesagem" com data + valor, só leitura.

**Estados:**

| Situação | Comportamento |
|---|---|
| Métrica sem dados | gráfico substituído por `EmptyState`. Peso: "Sua primeira pesagem começa aqui" · "Inicie a captura, confira o peso e toque em salvar." (texto atual). Passos: "Nenhum passo ainda" · "Sincronize com o Health Connect." · **"Sincronizar"** |
| Período com 1 ponto | "Poucos dados neste período. Escolha um período maior." + o valor isolado |
| Relógio sem permissão | `EmptyState` "Sem acesso ao Health Connect" · "Permita a leitura de Passos para ver esta métrica." · **"Permitir acesso"** (chama `requestPermissions()`) |
| Derivada sem perfil | `EmptyState` com `missingText` (ex.: "Informe a data de nascimento e o sexo em Ajustes › Perfil para ver.") · **"Abrir perfil"** → `Settings {section:'profile'}` |
| Menor de 18 (IMC, % gordura) | gráfico mantido, sem faixas; aviso "As faixas de IMC e a % de gordura são para adultos." |

### 5.4 Ajustes

**Hierarquia:**
1. **"Perfil"**: `ProfileForm` (§4.12) com `showAge` ("34 anos") + botão primário **"Salvar perfil"**. Ao salvar: "Perfil salvo. Os cálculos foram atualizados para todo o histórico." (live region).
2. **"Nutrição e rotina"** (§5.4.1). Cada toque salva na hora, sem botão; "Salvando…" aparece numa live region enquanto grava.
3. **"Referências"**: valores atuais, em `type.body`, rotulados como referência (não metas). Cada linha some e dá lugar ao `missingText` se faltar dado:
   - "Peso ideal (Devine): 70,5 kg"
   - "Superfície corporal (Mosteller): 1,85 m²"
   - "Frequência cardíaca máxima (Tanaka): 187 bpm"
   - "Passada estimada: 73 cm"
   - Rodapé `small`: "Fórmulas populacionais para adultos. Servem de referência, não de meta nem diagnóstico."
4. **"Conexões"**: uma linha por dispositivo, com status em texto + ícone, nunca só cor, e um botão **"Conectar"** / **"Desconectar"**.
   - **Balança Yoda1:**
     - Conectada: "Pronta" se o BLE estiver disponível; "Bluetooth desligado" quando for o caso; "Última pesagem: ontem, 07:40"
     - Modo demo: "Modo demonstração: a balança não é usada no Expo Go."
     - Desconectada: "Desconectada · 214 pesagens preservadas"
   - **Relógio (Health Connect)**, com estes estados:

| Estado | Texto | Ação |
|---|---|---|
| Desconectado | "Desconectado · histórico de passos preservado" | **"Conectar"** (`connectWatch()`) |
| Expo Go | "Indisponível no Expo Go. Usando dados de demonstração." | **"Desconectar"** |
| Não instalado | "Health Connect não encontrado neste celular." | **"Instalar Health Connect"** (abre a loja) |
| Sem permissão | "Sem permissão de leitura de Passos." | **"Permitir acesso"** |
| Conectado sem dados | "Conectado, mas nenhum passo recebido. Confira se o app do relógio grava no Health Connect." | **"Sincronizar"** |
| Conectado | "Conectado · Última sincronização: hoje, 08:12" | **"Sincronizar"** · **"Desconectar"** |

   - Abaixo do relógio conectado: "Recebido: Passos · Samsung Health · último hoje, 08:00" ou "Passos · nada recebido".
   - **Desconectar** abre um Alert: título "Desconectar a balança?" (ou "o relógio"), mensagem **"Seus dados já salvos continuam no app. Só a captura (ou sincronização) para."**, botões "Cancelar" / "Desconectar". Não apaga amostras nem o cursor de sync.
   - É permitido desconectar as duas: o app continua mostrando só o histórico.
   - Dica `small` (só no build nativo): "Permissões antigas de batimentos, HRV ou sono não são mais usadas. Para tirá-las: Health Connect › Permissões de apps › Minha evolução."
5. **"Metas"**: uma linha por meta, por exemplo "Peso · diminuir para 78,00 kg · até 31 de dez." ou "Passos · aumentar para 8.000 passos" + chevron → `GoalForm`. Depois, o botão secundário **"Nova meta"**.
6. **"Exportar"** (§7.2).
7. **"Dados de demonstração"** (só quando houver amostras `demo`): "142 registros simulados." + botão secundário **"Apagar dados de demonstração"**.
8. **"Privacidade"**: "Seus dados e seu perfil ficam só neste celular. Nada é enviado para a internet." + link "Como o app usa seus dados" → `Privacy`. Mais a versão do app em `small`.

#### 5.4.1 Nutrição e rotina (`NutritionSection` → `RoutineSection`, `FoodSection`, `RemindersSection`)

Texto de abertura: "Com estas respostas a aba Nutrição ajusta as calorias, o prato e os lembretes. Tudo é salvo na hora e fica neste celular."

1. **Rotina do dia a dia**: `Segmented` Sentado / Em pé / Pesado. Hint `small` com o rótulo longo e, com o relógio conectado, "o app usa a média dos seus passos no lugar da rotina"; sem relógio, "Conecte o relógio para o app usar seus passos reais".
2. **Esportes e treinos que você pratica**: `ChipGroup` (§4.13) em grupos:
   - Academia e treino: Musculação, Funcional, Crossfit;
   - Lutas: Boxe, Muay thai, Jiu-jitsu, Judô, Caratê, Taekwondo, Capoeira, MMA;
   - Esportes e aeróbicos: Corrida, Caminhada, Ciclismo, Natação, Futebol, Dança, Yoga/pilates;
   - Outros: Outro.

   Sem esporte: "Não treina? Tudo bem, deixe em branco." Com esporte, aparecem **Treinos por semana** (`Segmented` 1×–7×; o primeiro esporte começa em 3×) e **Duração típica do treino** (30/45/60/90 min).
3. **Objetivo**: `Segmented` Automático / Perder / Manter / Ganhar, com hint (`GOAL_MODE_HINTS`). Automático segue a meta de peso, se houver; senão, a categoria do IMC.
4. **Restrições alimentares** (Vegetariano, Vegano, Sem lactose, Sem glúten), **Alergias** (Amendoim, Castanhas, Frutos do mar, Ovo, Leite, Soja) e **Condições de saúde** (Diabetes, Hipertensão, Doença renal, Gestante ou amamentando): `ChipGroup`. Doença renal e gestação mostram `LOCK_NOTICES.condition`; diabetes e hipertensão, `CONDITION_NOTICE`.
5. **Acordo às / Durmo às**: dois campos HH:MM com máscara (`maskTime`). Salvam quando os dois estão completos e válidos (de 8 a 20 h acordado; dormir depois da meia-noite é válido). O erro aparece em live region só com os dois campos completos.
6. **Refeições por dia** (3–6), com os horários calculados em `small` ("Café da manhã 07:30 · Almoço 12:30 · Lanche da tarde 16:15 · Jantar 20:00"), e **Tamanho do seu copo** (200/250/300/500 ml).
7. **Lembretes**: dois `SwitchRow` (§4.14), "Avisar a hora de comer" e "Avisar para beber água", este com o hint "Água: a cada 2 h, das 08:00 às 22:00 (8 lembretes). Param no dia em que você bate a meta." Ver §5.6.

### 5.5 Nutrição

**Objetivo.** Saber quanto comer hoje, o que pôr no prato e quanta água beber, a partir do peso, do perfil, dos passos e do treino do dia.

Tudo é **calculado na leitura** por `nutritionPlan` (`src/domain/nutrition/plan.ts`) e nunca gravado. O que fica no banco é só o que a pessoa registra no dia: água e treinos (`daily_log`).

**Estados:**
- Perfil sem altura, nascimento ou sexo: `EmptyState` "Complete seu perfil" + `missingText` + **"Completar perfil em Ajustes"** → `Settings {section:'profile'}`.
- Sem pesagem: `EmptyState` "Pese-se para começar" + **"Pesar"** → `Metrics {metric:'weight', focusCapture:true}`.
- Erro de leitura: `ErrorState`. Primeira leitura: `Skeleton` (recargas não mostram o esqueleto).

**Hierarquia:**
1. Título **"Nutrição"** + subtítulo "Calorias, prato e água do dia, a partir do seu peso e do seu treino." + `DemoBanner`.
2. **"CALORIAS PARA HOJE"**:
   - valor `type.hero` + "kcal";
   - `h3` "Déficit de 500 kcal para perder peso", "Superávit de 300 kcal para ganhar peso" ou "Calorias para manter o peso";
   - "Gasto estimado: 2.542 kcal = TMB 1.849 × 1,375 (passos) + treino 360";
   - "IMC 29,4 · Sobrepeso" (sem a categoria abaixo de 18 anos);
   - "Rumo a 76,3 kg: cerca de 31 semanas neste ritmo (estimativa)." (só quando há peso-alvo);
   - avisos `small`: trava (`LOCK_NOTICES`: menor de idade, condição ou abaixo do peso), piso (`FLOOR_NOTICE`), condição (`CONDITION_NOTICE`);
   - sempre `NUTRITION_DISCLAIMER`.
3. **"TREINEI HOJE"**: `ChipGroup` com os esportes de Ajustes, os já marcados hoje e "Outro". Cada esporte marcado ganha um `Segmented` de duração (30/45/60/90 min; o padrão vem de Ajustes). O resumo diz "Musculação 60 min · +360 kcal no dia". Sem esportes cadastrados, aparece o link "Escolher seus esportes em Ajustes". Marcar ou desmarcar atualiza na hora as calorias, a proteína e a água.
4. **"ÁGUA HOJE"**: `type.value` "1.250 de 3.150 ml" (ao bater a meta: "3.300 ml · meta de 3.150 ml batida") em live region, barra `progressbar`, "5 de 13 copos de 250 ml", botão primário **"Bebi um copo (250 ml)"** e link **"Desfazer um copo"** (só com água registrada). Nota: "Meta: 35 ml por kg, mais 500 ml por hora de treino marcada hoje."
5. **"PRÓXIMOS HORÁRIOS"**: até 4 linhas (ícone + hora + texto), como "12:30 Almoço · cerca de 710 kcal" ou "14:00 Água · 1 copo de 250 ml", mostradas mesmo com os lembretes desligados. A água some quando a meta do dia é batida. No fim do dia: "Por hoje é só. Amanhã a rotina recomeça." Rodapé com o estado dos lembretes (`remindersStatus`) e o link "Horários e lembretes em Ajustes".
6. **"MACRONUTRIENTES DO DIA"**: barra empilhada da fatia de kcal (tons neutros `primary`, `inkMuted`, `divider`; sem vermelho/verde) e as linhas Proteína / Carboidrato / Gordura em gramas.
7. **"Refeições do dia"** (`SectionHeader`): um cartão por refeição, com título, "Cerca de 710 kcal · 38 g de proteína" e:
   - almoço e jantar: o prato em medidas caseiras ("3 conchas cheias de arroz", "1 concha de feijão", "1 palma da mão de frango grelhado", "Metade do prato de salada e legumes", "1 colher de chá de azeite") e "Para variar a proteína: peixe assado ou carne magra.";
   - café da manhã e lanches: "OPÇÕES" com até 3 ideias próximas das kcal da refeição.

   Rodapé: "Medidas caseiras aproximadas: uma concha cheia de arroz tem cerca de 100 g. Salada e legumes podem ser à vontade."
8. **"Dicas"**: listas "PREFIRA" e "EVITE", já filtradas por restrições, alergias, objetivo, condições e treino do dia, com a nota "Baseado no Guia Alimentar para a População Brasileira."
9. Rodapé: "Calculado neste celular. Nada é enviado para a internet."

**Regras do cálculo** (detalhes e testes em `src/domain/nutrition/` e `tests/nutrition.test.ts`):
- TMB Mifflin-St Jeor × fator: os passos dos 7 dias completos anteriores (só com o relógio conectado: < 5 mil 1,2 · < 7,5 mil 1,375 · < 10 mil 1,45 · ≥ 10 mil 1,55) ou a rotina (1,2 / 1,375 / 1,55).
- Treino: (MET − 1) × kg × horas. Lutas usam a média de uma aula inteira (6,5–8,0), entre os valores "ritmo lento" e "moderado" do Compendium.
- Perder: déficit de min(500, 20 % do gasto), nunca abaixo da TMB nem de 1.200 kcal (mulher) / 1.500 kcal (homem). Ganhar: +300 (+400 abaixo do peso). Menor de 18, doença renal ou gestação: só manutenção. Abaixo do peso: nunca déficit.
- Proteína 1,6 g/kg para quem treina, 1,2 g/kg sem treino, 0,8 g/kg com doença renal. Com obesidade, usa o limite superior da faixa saudável como peso de referência. Gordura com 25 % das kcal e piso de 0,6 g/kg; carboidrato completa o resto.

### 5.6 Lembretes (notificações locais)

- `useReminderSync` (montado no `TabsNavigator`) agenda notificações únicas para os próximos 7 dias e reagenda tudo:
  - quando mudam os interruptores, horários, refeições ou copo;
  - quando mudam as kcal do dia;
  - quando a meta de água é batida (os lembretes de água restantes do dia saem);
  - na virada do dia e ao voltar o app para a frente.
- Títulos: "Hora do almoço" (corpo: "Cerca de 710 kcal. Veja o prato sugerido na aba Nutrição.") e "Hora de beber água" ("Um copo de 250 ml ajuda a chegar na meta do dia."). Canal Android "Lembretes", com importância padrão.
- Tocar num lembrete abre a aba **Nutrição** (`useReminderOpen` no `TabsNavigator`), inclusive quando o toque é que abre o app. O toque que abriu o app é tratado uma vez só.
- Ligar um interruptor pede a permissão de notificação. Negada: o interruptor fica desligado e um Alert "Notificações bloqueadas" oferece **"Abrir configurações"**.
- Expo Go: os interruptores ficam desativados, com `REMINDERS_UNAVAILABLE` ("só funcionam no app instalado, não no Expo Go").

---

## 6. Fluxo de captura da balança (Métricas > Peso)

O conteúdo e a lógica do `App.tsx` original vão sem mudanças de comportamento para o cartão de captura (`src/screens/Metrics/WeighCard.tsx`). O cartão só aparece com a **balança conectada**; desconectada, Métricas › Peso mostra o histórico e a linha "Balança desconectada · histórico preservado" com o link "Conectar em Ajustes" → `Settings {section:'connections'}`.

- Se mantêm: `useScale`, `canSave`, a trava `savingLock`, a leitura estável travada na sessão (`mergeSample`; só leituras instáveis expiram em 8 s, via `fresh`), o relógio de 1 s e o pacote de diagnóstico hex.
- **Textos idênticos:**
  - rótulos: "PESAGEM SIMULADA" / "CAPTURA EM ANDAMENTO" / "BALANÇA YODA1"
  - "Leitura expirada. Aguarde um novo sinal da balança."
  - "Salvar pesagem" / "Salvando…"
  - "Iniciar captura" / "Parar captura" / "Simular pesagem" / "Parar simulação" / "Preparando…"
  - "Salvando pesagem…" / "Pesagem salva. Seu histórico está atualizado."
  - Alert "Não foi possível salvar" · "Inicie uma nova captura e tente novamente."
  - "PACOTE DE EXEMPLO" / "ÚLTIMO PACOTE RECEBIDO"
- **O que muda:**
  - O título "Meu peso" e o subtítulo saem: a tela já é "Métricas".
  - O histórico abaixo passa a ser o histórico de §5.3.
  - Depois de salvar, atualiza os dados compartilhados (contexto ou evento) para que **Hoje** e **Evolução** reflitam a pesagem sem reabrir o app.
  - O rodapé "Salvo neste celular · Peso, data e hora" / "Histórico de demonstração · Salvo neste celular" fica no fim da lista.
  - O pacote de diagnóstico fica recolhido sob **"Detalhes técnicos"**, um toggle que começa fechado.
- **Atalho "Pesar" (Hoje):**
  - Navega para `Metrics {metric:'weight', focusCapture:true}`.
  - A tela rola até o cartão de captura e move o foco de acessibilidade para ele (`AccessibilityInfo.setAccessibilityFocus`).
  - O usuário ainda toca "Iniciar captura". É a mesma lógica de hoje e evita pedido de permissão BLE inesperado.
- **A11y:** a mensagem mantém `accessibilityLiveRegion="polite"`, e o valor tem `accessibilityLabel` "Peso atual 81,20 quilos" (ou "Sem leitura").

---

## 7. Metas e exportação

### 7.1 Metas (`GoalForm`)

- **Regra.** No máximo uma meta por métrica. Ao tocar "Definir meta" numa métrica que já tem meta, abre a edição.
- **Métricas permitidas** (`GOAL_METRICS`): Peso e Passos. Derivadas (IMC, % gordura, massa magra, TMB) não entram, por serem estimativas.

**Campos:**
1. **Métrica** (`MetricChips`): bloqueado na edição.
2. **Objetivo** (segmentado): "Diminuir", "Aumentar" ou "Manter". Padrão por métrica:
   - Peso: Diminuir
   - Passos: Aumentar
3. **Valor alvo:**
   - Peso: `TextInput keyboardType="decimal-pad"`, aceita vírgula, kg com 2 casas.
   - Passos: `keyboardType="number-pad"`, inteiro, placeholder "8000".
   - Ajuda: "Agora: 80,30 kg (média de 7 dias)" ou "Agora: 7.840 passos (média de 7 dias)" (passos: só dias completos).
4. **Prazo** (segmentado, sem seletor de data): "Sem prazo", "1 mês", "3 meses" ou "6 meses".
   - `deadline` = `startAt` + o intervalo.
   - Na edição, um prazo existente aparece como "Até 31 de dez." com a opção de trocar.

**Validação** (mensagem em `small` abaixo do campo, com live region):
- vazio ou não numérico: "Digite um número."
- fora da faixa: "Use um valor entre 30 e 300 kg." Faixas (`GOAL_RANGE`): peso 30–300 kg, passos 1.000–50.000.
- "Diminuir" com alvo ≥ atual: "Para diminuir, o alvo precisa ser menor que o valor atual (80,30 kg)." "Aumentar" usa a regra espelhada.

**Progresso de passos:** usa a média de 7 dias de dias completos; hoje (parcial) não conta.

**Ações:**
- **"Salvar meta"** (primário) grava `startAt` = agora e volta. O valor inicial do progresso é a média de 7 dias em `startAt`, calculada em `evolution.ts`.
- **"Remover meta"** (texto `danger`, só na edição) abre um Alert:
  - título "Remover meta?"
  - mensagem "A meta de peso será removida. Seus registros continuam salvos."
  - botões **"Cancelar"** / **"Remover"** (destrutivo)
- Erro ao salvar: Alert "Não foi possível salvar a meta" · "Tente novamente."

### 7.2 Exportação (`src/domain/export.ts` + `expo-file-system` + `expo-sharing`)

Seção "Exportar" em Ajustes:

- **Uma linha por métrica com dados** (`weight`, `steps`): "Peso · 214 registros" / "Passos · 90 dias" + botão secundário **"CSV"**.
  - Métrica sem dados: botão desabilitado, com o texto "Sem registros".
- **"Backup completo (JSON)"** + botão **"Exportar backup"**, com o texto "Todas as métricas, metas, conexões e perfil, para guardar ou restaurar depois."
- **Fluxo:**
  1. Toque: o botão vira "Gerando…" (`busy`).
  2. O arquivo é escrito no cache.
  3. `Sharing.shareAsync(uri, { mimeType, dialogTitle: 'Exportar dados' })`.
  4. Ao voltar, o botão é restaurado.
- **Erro:** Alert "Não foi possível exportar" · "Tente novamente." Se `Sharing.isAvailableAsync()` for falso: "Compartilhamento indisponível neste celular."
- **CSV:**
  - UTF-8 com BOM, separador `;`, decimal com vírgula, datas ISO 8601 locais.
  - Colunas: `inicio;fim;valor;unidade;fonte;origem`.
  - Peso acrescenta colunas de IMC, TMB, % gordura e massa magra (nomes em `export.ts`), calculadas com o perfil atual e a idade na data (vazios se faltar dado).
  - Nome: `minha-evolucao_peso_2026-10-16.csv`. Slugs: `peso`, `passos`.
- **JSON:**
  - Nome: `minha-evolucao_backup_2026-10-16.json`.
  - Conteúdo: `{ app: 'minha-evolucao', schema: 2, exportedAt, samples: HealthSample[], goals: Goal[], connections: Connections | null, profile: Profile }`.
  - Inclui as amostras `demo` (identificadas por `source`).

---

## 8. Acessibilidade: checklist por componente

| Componente / tela | Regras |
|---|---|
| Todos os tocáveis | ≥ 48×48dp; `accessibilityRole` correto; ação destrutiva sempre confirmada em Alert |
| Texto | fonte escalável (sem `allowFontScaling={false}`); só `hero`/`value` têm `maxFontSizeMultiplier`; layouts com `flexWrap` para não cortar em 200% |
| Cor | nenhum estado só por cor: tendência com glifo + texto, status de fonte com texto, série com rótulo/legenda; texto nunca na cor da série |
| `MetricCard` | um nó acessível com rótulo completo; sparkline oculta para leitores de tela |
| `LineChart` / `BarChart` | `role="image"` + `summary` textual com período, início, fim, variação e meta; histórico em lista como alternativa tabular |
| `PeriodSelector` / `MetricChips` | `tablist`/`tab` + `selected` |
| `GoalProgress` | `progressbar` + `accessibilityValue` |
| `TrendBadge` | rótulo falado sem glifos ("queda de", "alta de", "estável") |
| Mensagens dinâmicas (captura, sincronização, erros de formulário) | `accessibilityLiveRegion="polite"` |
| Títulos de tela e de seção | `accessibilityRole="header"` |
| Estimativas (derivadas, `BmiScale`) | o rótulo falado sempre diz "estimativa"; faixas do IMC em texto, nunca só por cor ou posição |
| Navegação por abas | rótulos visíveis; ao trocar de métrica, o foco vai para o título do gráfico |
| Onboarding | opções com `radiogroup`/`radio` + `checked`; foco no título ao trocar de passo; "Pular" sempre disponível |
| `ChipGroup` | `checkbox` + `checked`; ícone de check além da cor |
| `SwitchRow` | `Switch` com rótulo e hint falados |
| Nutrição | número de kcal num nó acessível com o ajuste; água em live region + `progressbar`; o aviso de estimativa sempre visível |
| `ProfileForm` | cada campo com rótulo visível e `accessibilityLabel`; erros em live region; data com formato falado "dia, mês e ano" no hint |
