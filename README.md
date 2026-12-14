# Minha evolução

Aplicativo pessoal Android em React Native + TypeScript, com Expo development build. Acompanha a **evolução diária** de duas coisas:

- **Peso**, pela balança Yoda1 (anúncios BLE, sem GATT).
- **Passos**, pelo relógio, lidos do Health Connect como **total por dia**.

A partir do peso e de um perfil opcional (altura, data de nascimento, sexo), o app calcula métricas derivadas ao longo do tempo: IMC e faixa, faixa de peso saudável, TMB, % de gordura estimado, massa magra e distância pelos passos. Com esses dados, a aba **Nutrição** mostra quantas calorias comer no dia para ir em direção à faixa saudável do IMC, os macronutrientes, um prato em medidas caseiras por refeição, dicas do que preferir e evitar, a meta de água com registro de copos e um checklist "treinei hoje", que soma o gasto do treino. Lembretes de refeição e de água chegam como notificações locais. Tudo fica só no celular (SQLite), sem conta e sem internet.

Batimentos, batimento em repouso, HRV, estresse, sono e recuperação **saíram do app**. Quem atualiza de uma versão anterior tem esses dados apagados pela migração v2 do banco (veja **Dados**).

## Testar no Expo Go (sem compilar)

```bash
cd /home/diogo/Code/apps/android
npm run start:go
```

Conecte computador e celular à mesma rede Wi-Fi. No Expo Go para Android, escolha **Scan QR code** e leia o QR exibido no terminal. Mantenha o terminal aberto. Use o Expo Go compatível com o SDK 57; atualize o aplicativo se ele informar incompatibilidade.

O app reconhece o Expo Go e abre em **Modo demonstração**. No primeiro uso aparece a tela **"O que você vai usar?"**: escolha Balança, Relógio ou Os dois, preencha o perfil (ou toque em **Pular**) e toque em **Começar**. A demonstração gera 90 dias determinísticos de pesagens e de passos (6 a 10 mil por dia, alguns dias vazios, hoje parcial). Dados de um dispositivo não conectado são descartados, então escolher só "Relógio" mostra só passos.

Na aba Métricas › Peso, toque em **Simular pesagem**, aguarde dois segundos e salve os 73,85 kg de exemplo. O peso é simulado; não existe captura Bluetooth nem Health Connect neste modo. Não é necessário Java, adb ou cabo USB para esse teste.

A demonstração usa `pesagens-demo.db` e marca os registros como simulação (`source: 'demo'`). A versão nativa usa `pesagens.db`, a captura BLE e o Health Connect. Os módulos nativos (BLE e Health Connect) só são carregados fora do Expo Go.

## Executar com Bluetooth e Health Connect reais

Pré-requisitos: Node LTS compatível com o Expo SDK 57 (mínimo 22.13; os testes pedem 22.18 ou superior por causa do `node:sqlite`), JDK e Android SDK configurados para esse SDK; celular Android com depuração USB e Health Connect instalado (já vem no Android 14+). Expo Go não suporta os módulos nativos.

```bash
cd /home/diogo/Code/apps/android
npm ci
adb devices
npx expo prebuild --platform android --clean
npx expo run:android --device
```

Nas próximas execuções:

```bash
npm start
```

Se houver alterações em dependências nativas ou `app.json` (por exemplo, permissões), rode o `prebuild --clean` e compile novamente. O código nativo é gerado pelo Expo dentro de `android/`, portanto o caminho completo dessa pasta gerada será `code/apps/android/android/`. Confira no `android/app/src/main/AndroidManifest.xml` que a única permissão do Health Connect é `android.permission.health.READ_STEPS`.

## Uso

### Primeiro uso e conexões

1. Na tela **"O que você vai usar?"**, escolha **Balança**, **Relógio** ou **Os dois**.
2. Opcional: preencha altura, data de nascimento (DD/MM/AAAA) e sexo (Masculino, Feminino ou **Prefiro não informar**). Dá para **Pular** e preencher depois.
3. Toque em **Começar**. Se escolheu o relógio, o Health Connect pede acesso a **Passos**, e só a isso.

Depois, em **Ajustes › Conexões**, dá para conectar ou desconectar a balança e o relógio a qualquer momento. Desconectar **não apaga nada**: o histórico continua visível (marcado como desconectado), só param a captura (balança) ou a sincronização (relógio). Reconectar o relógio continua de onde parou.

Quem atualiza de uma versão anterior não vê o onboarding: a migração infere as conexões pelos dados existentes (pesagens da balança → balança; dados ou cursor do Health Connect → relógio). Sem nenhum dos dois, o onboarding aparece.

### Pesar (balança)

1. Feche o OKOK e deixe o Bluetooth ligado.
2. Em Hoje, toque em **Pesar** (ou abra Métricas › Peso), inicie a captura e conceda a permissão solicitada. Em Android antigo, habilite também o serviço de localização.
3. Suba na balança Yoda1 e aguarde o peso estável.
4. Compare com o visor e toque em **Salvar pesagem**.
5. Para salvar novamente, inicie outra captura. O mesmo peso é permitido em sessões diferentes.

A captura para ao colocar o app em segundo plano, desligar Bluetooth, salvar ou atingir 90 segundos. Leituras com mais de oito segundos não podem ser salvas.

### Passos (relógio)

O relógio (Samsung Health, Fitbit, etc.) grava passos no Health Connect; o app lê de lá. A sincronização roda ao abrir o app e ao voltar para ele quando a última foi há mais de 15 minutos, sempre só com o relógio conectado; há também o botão **Sincronizar** em Hoje e em Ajustes. A primeira sincronização busca até 90 dias.

**Por que o total diário e não os registros brutos.** O celular e o relógio contam passos ao mesmo tempo e os dois gravam no Health Connect. Somar os registros brutos contaria a mesma caminhada duas vezes. O app pede ao Health Connect o **agregado diário** (`aggregateGroupByPeriod`, período de 1 dia, tipo `Steps`): o próprio Health Connect remove a sobreposição usando a prioridade de apps definida pelo usuário, e o total bate com o que o Samsung Health/Health Connect mostram. Detalhes:

- Uma amostra por dia, com id `hc:steps:YYYY-MM-DD`; a janela começa à meia-noite local.
- O dia de hoje cresce ao longo do dia: a gravação é um **upsert** (atualiza só se o valor ou o fim mudou).
- Dias sem nenhuma origem nem contagem não viram 0; ficam sem dado.
- Hoje é parcial: aparece no cartão "Passos hoje" e no gráfico, mas fica fora de médias, comparações e metas.
- Sem `READ_HEALTH_DATA_HISTORY`, o Health Connect só devolve cerca de 30 dias anteriores à primeira permissão.

Depois de atualizar, as permissões antigas (batimentos, HRV, sono) podem continuar concedidas no Health Connect sem uso. Para revogá-las: Health Connect › Permissões de apps › Minha evolução.

## Perfil e métricas derivadas

O perfil é opcional e fica só no celular (Ajustes › Perfil). Validação: altura de 100 a 250 cm (aceita `175`, `175,5` ou `1,75`); nascimento entre 1900 e hoje, com idade de 10 a 120 anos.

As métricas derivadas **não são gravadas**: são calculadas na leitura, a partir da série de peso e do perfil. Por isso, mudar a altura ou o sexo recalcula todo o histórico, e a idade usada é a **idade na data de cada pesagem**, o que mantém a evolução correta ao longo dos anos. Código puro e testado em `src/domain/body/`.

| Métrica | Fórmula | Precisa de |
|---|---|---|
| IMC | peso (kg) ÷ altura (m)² | altura |
| Categoria (OMS) | < 18,5 abaixo do peso · 18,5–24,9 normal · 25–29,9 sobrepeso · 30–34,9 obesidade I · 35–39,9 obesidade II · ≥ 40 obesidade III | altura, adulto |
| Faixa de peso saudável | 18,5 × altura² … 24,9 × altura² | altura |
| TMB (Mifflin-St Jeor) | 10 × peso + 6,25 × altura (cm) − 5 × idade + 5 (homem) ou − 161 (mulher), em kcal/dia | altura, idade, sexo |
| % gordura (Deurenberg) | 1,2 × IMC + 0,23 × idade − 10,8 × sexo − 5,4 (sexo = 1 homem, 0 mulher) | altura, idade, sexo, adulto |
| Massa magra (Boer) | homem: 0,407 × peso + 0,267 × altura (cm) − 19,2 · mulher: 0,252 × peso + 0,473 × altura (cm) − 48,3 | altura, sexo |
| Distância | passos × passada; passada = 0,415 × altura (homem) ou 0,413 × altura (mulher); sem sexo, média 0,414 | altura |

Seção **Referências** (Ajustes, valores atuais, rotulados como referência e não como meta):

| Referência | Fórmula | Precisa de |
|---|---|---|
| Peso ideal (Devine) | 50 (homem) ou 45,5 (mulher) + 0,9055 × (altura cm − 152,4) | altura, sexo |
| Superfície corporal (Mosteller) | √(altura cm × peso kg ÷ 3600), em m² | altura |
| FC máxima (Tanaka) | 208 − 0,7 × idade, em bpm | idade |

Exemplo: 70 kg, 175 cm, 30 anos, homem → IMC 22,9 (normal), TMB 1.648,75 kcal/dia.

Faltando dado, a métrica some e aparece um aviso como "Informe altura e sexo em Ajustes › Perfil para ver." Sem altura, só o peso aparece. Com "Prefiro não informar", ficam ocultas TMB, % gordura, massa magra e peso ideal.

**Limitações.** São estimativas populacionais, não medições:

- O IMC não distingue gordura de músculo; atletas e idosos podem ser mal classificados.
- % gordura por Deurenberg tem erro de vários pontos percentuais; o campo elétrico (impedância) da balança **não** é usado, porque não foi validado.
- As fórmulas valem para **adultos**. Com menos de 18 anos, o app mostra um aviso no lugar da classificação de IMC e da % de gordura.
- A passada por altura é aproximada; a distância do relógio pode diferir.
- Nada disso é diagnóstico. O app mostra o aviso "Estimativa por fórmula, erro de vários pontos percentuais. Não é diagnóstico." junto das estimativas.

## Nutrição

Ajustes › **Nutrição e rotina** pergunta:
- rotina do dia a dia e esportes praticados, entre eles musculação, funcional, crossfit e as lutas (boxe, muay thai, jiu-jitsu, judô, caratê, taekwondo, capoeira, MMA);
- treinos por semana, duração e objetivo;
- restrições, alergias e condições de saúde;
- horários de acordar e dormir, número de refeições, tamanho do copo e lembretes.

Tudo é salvo na hora. O plano é **calculado na leitura** (`src/domain/nutrition/`, puro e testado) e nunca gravado:

| Parte | Regra |
|---|---|
| Gasto do dia | TMB (Mifflin-St Jeor) × fator de atividade + treino marcado hoje |
| Fator | média de passos dos 7 dias completos anteriores, só com o relógio conectado (< 5 mil 1,2 · < 7,5 mil 1,375 · < 10 mil 1,45 · ≥ 10 mil 1,55); sem relógio, a rotina (1,2 / 1,375 / 1,55) |
| Treino | (MET − 1) × kg × horas (Compendium of Physical Activities). Lutas usam a média de uma aula inteira (6,5–8,0) |
| Objetivo automático | meta de peso, se houver; senão IMC < 18,5 ganhar, 18,5–24,9 manter, ≥ 25 perder |
| Perder | déficit de min(500, 20 % do gasto), nunca abaixo da TMB nem de 1.200 kcal (mulher) / 1.500 kcal (homem) |
| Ganhar | +300 kcal (+400 abaixo do peso) |
| Só manutenção | menor de 18, doença renal, gestação ou amamentação; abaixo do peso nunca recebe déficit |
| Macros | proteína 1,6 g/kg para quem treina, 1,2 sem treino, 0,8 com doença renal (com obesidade, sobre o limite superior da faixa saudável); gordura com 25 % e piso de 0,6 g/kg; carboidrato completa |
| Prato | almoço e jantar em conchas de arroz e feijão, palmas de proteína, metade do prato de salada e azeite; café e lanches com ideias próximas das kcal da refeição; restrições e alergias filtram tudo |
| Água | 35 ml/kg + 500 ml por hora de treino marcada no dia |

Exemplo: homem, 30 anos, 175 cm, 90 kg, 6.000 passos/dia → TMB 1.849, gasto 2.542, **2.040 kcal** (déficit de 500) e 3.150 ml de água. Com 1 h de musculação marcada: 2.400 kcal e 3.650 ml.

**Lembretes.** São notificações locais (`expo-notifications`) para os próximos 7 dias, reagendadas quando algo muda e sempre que o app volta para a frente. Os de água param no dia em que a meta é batida. Ligar um lembrete pede a permissão `POST_NOTIFICATIONS`. Não funcionam no Expo Go.

São estimativas por fórmula, não orientação individual: o app mostra o aviso "Não substitui a orientação de um nutricionista ou médico." e trava o plano em manutenção nos casos acima.

## Dados

SQLite no celular (`pesagens.db`; `pesagens-demo.db` no Expo Go). Desinstalar o aplicativo apaga esses dados. Tabelas: `samples` (peso e passos), `goals`, `sync_state` (cursor por fonte), `settings` e `daily_log` (água e treinos de cada dia).

**Schema v2** (`PRAGMA user_version = 2`, em `src/data/migrations.ts`), aplicado numa transação, nesta ordem:

1. `CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`: chave/valor com JSON. Chaves: `connections` (`{ "scale": true, "watch": false }`) e `profile` (`{ "heightCm": 175, "birthDate": "1990-05-02", "sex": "male" }`, `sex` pode ser `null`).
2. Inferir `connections` de quem atualiza (pesagem com `source='scale'` → balança; amostra ou cursor `health_connect` → relógio). Sem nenhum, não grava nada e o app mostra o onboarding.
3. `DELETE FROM samples` e `DELETE FROM goals` para os tipos `heart_rate`, `resting_heart_rate`, `hrv`, `stress` e `sleep`.
4. `DELETE FROM sync_state`, para que os passos façam o backfill de 90 dias.

**Schema v3** (`PRAGMA user_version = 3`): `CREATE TABLE daily_log (day TEXT PRIMARY KEY, water_ml INTEGER NOT NULL DEFAULT 0, activities TEXT NOT NULL DEFAULT '[]')`. Nada mais muda, e os dados existentes são preservados. As preferências de nutrição ficam em `settings`, na chave `nutrition`.

As migrações são idempotentes. `saveSamples` passou a ser **upsert**: atualiza a linha só se `value` ou `endAt` mudou e retorna quantas linhas mudaram.

Exportação: CSV por métrica (`peso`, `passos`); o CSV de peso traz também IMC, TMB, % gordura e massa magra calculados. O backup JSON (schema 2) inclui amostras, metas, `connections` e `profile`; as preferências de nutrição e o registro diário ainda não entram.

## Protocolo da balança

- Peso convertido para kg, data/hora de recebimento, histórico e exclusão com confirmação.
- Pacote bruto, dispositivo, versão do parser e campo elétrico bruto preservados em cada registro.
- Apenas a balança cujo endereço embutido é `50:E4:52:70:E3:BA` é aceita. Para outra balança, ajuste `SCALE_ADDRESS` em `src/domain/scale/protocol.ts` após confirmar a captura.
- Sem conexão GATT: leitura de anúncios BLE em primeiro plano.

Entrada do parser: exatamente 15 bytes de manufacturerData, incluindo os dois bytes do identificador. O primeiro byte é C0; o segundo varia. O pacote de referência é:

```
C0 35 1C D9 13 88 00 00 25 50 E4 52 70 E3 BA
```

Resultado: 73,85 kg, estável. `impedanceRaw` guarda 5000, sem converter nem apresentar como medição corporal. Unidades kg, jin, lb e st:lb são normalizadas para kg; resolução reservada é rejeitada. Conferir os bytes recebidos no celular antes de ampliar o suporte.

Referência de formato consultada: https://github.com/oliexdev/openScale/blob/master/android_app/app/src/main/java/com/health/openscale/core/bluetooth/scales/OkOkHandler.kt . Implementação TypeScript própria, sem portar biblioteca de composição corporal.

## Releases (APK no GitHub)

Ao enviar uma tag de versão, o workflow `.github/workflows/release.yml` roda typecheck, lint e testes. Depois compila o APK de release, assina com a mesma chave dos builds do EAS e publica em **Releases** com o `.apk` anexado. Em repositório público, o GitHub Actions não cobra pelos runners padrão.

### Configurar uma vez: a chave de assinatura

O Android só instala uma atualização por cima do app se o APK estiver assinado com a **mesma chave** do instalado. Com chave diferente, ele exige desinstalar, e desinstalar **apaga todo o histórico** (`pesagens.db`). Por isso o workflow usa a chave que o EAS já usa:

1. `eas credentials -p android` › perfil de build › **Keystore: Manage everything needed to build your project** › **Download existing keystore**. Guarde o `.jks` e anote a senha da keystore, o alias e a senha da chave que o comando mostra.
2. Converta para base64: `base64 -w0 sua-chave.jks > keystore.txt`
3. No GitHub, em **Settings › Secrets and variables › Actions › New repository secret**, crie:
   - `ANDROID_KEYSTORE_BASE64`: o conteúdo de `keystore.txt`
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS`
   - `ANDROID_KEY_PASSWORD`
4. Apague o `keystore.txt` e guarde o `.jks` fora do repositório. Nunca faça commit da chave.

### Publicar uma versão

```bash
git tag v0.2.0
git push origin v0.2.0
```

A tag define a versão: `v1.2.3` vira `version` 1.2.3 e `versionCode` 10203 (`scripts/set-version.mjs`). O `versionCode` precisa ser **maior** que o do app instalado, senão o Android recusa a atualização. Confira o do último build do EAS com `eas build:version:get -p android`. O progresso aparece na aba **Actions**, e o APK sai em **Releases** em cerca de 15 minutos.

Para instalar no celular, abra a release, baixe o `.apk` e permita a instalação de fontes desconhecidas para o navegador. Como a chave é a mesma, o app é atualizado e os dados ficam.

## Validação

```bash
npm test
npm run typecheck
npx expo install --check
npx expo-doctor
npx expo export --platform android --output-dir /tmp/meu-peso-bundle
```

Testes automatizados cobrem o protocolo da balança, a validade da sessão, o mapeamento do agregado de passos do Health Connect, a migração v1→v2 (inferência das conexões, deleções e reexecução), a migração v2→v3, o registro diário de água e treinos, o plano de nutrição (fatores, pisos, travas, macros, prato, filtros por restrição, água e horários), o upsert, as fronteiras do IMC, cada fórmula com valores conhecidos, a idade na data e a máscara de data.

Checklist no celular:

- Instalação nova: onboarding aparece; escolher só "Relógio" mostra só passos; adicionar a balança em Ajustes faz o peso aparecer.
- Atualização: sem onboarding, pesagens preservadas, dados antigos do relógio apagados.
- O Health Connect pede só Passos; o total diário confere com o Samsung Health/Health Connect (sem contagem dupla celular + relógio).
- Preencher o perfil faz aparecer IMC, faixa saudável, composição e TMB com séries ao longo do tempo; "Prefiro não informar" oculta as que dependem do sexo, com aviso.
- Desconectar o relógio mantém o histórico marcado como desconectado e some o botão de sincronizar.
- Três pesagens correspondem ao visor e geram um registro cada após confirmação; anúncios repetidos não salvam sozinhos; duplo toque não duplica; nova sessão permite salvar o mesmo peso.
- Leitura instável/expirada e captura interrompida não permitem salvar.
- Histórico permanece após encerrar e reabrir o app.
- Permissão negada, Bluetooth desligado e ausência da balança produzem orientação.
- Exclusão remove somente o registro escolhido.
- Nutrição: sem perfil, pede o perfil; sem pesagem, pede para pesar. Marcar um treino sobe na hora as kcal e a água; restrições e alergias mudam o prato e as dicas.
- Lembretes: ligar pede a permissão (negar mantém desligado e oferece abrir as configurações); a notificação chega no horário; bater a meta de água para os avisos de água do dia; reiniciar o celular mantém os agendamentos.
- Atualização para o schema v3: histórico de peso, passos, metas e perfil preservados.

A compilação nativa, instalação, persistência após reiniciar, recepção real de BLE e leitura do Health Connect exigem Android SDK/JDK e o celular; testes unitários ou exportação Metro não substituem essa validação.

## Histórico

Primeira versão (só balança): TypeScript, testes de protocolo e Expo Doctor aprovados; prebuild e bundle Metro/Hermes aprovados; APK e validação física pendentes naquela execução. `npm audit` apontava 22 ocorrências (7 moderadas, 15 altas) na árvore de dependências do template, relacionadas a braces, node-forge e uuid; não foi aplicado `audit fix --force`. Revisar atualizações compatíveis antes de distribuir o app.

Para executar testes TypeScript diretamente, prefira Node 24 LTS ou superior (Node 22 exige 22.18+ para type stripping e `node:sqlite`).
