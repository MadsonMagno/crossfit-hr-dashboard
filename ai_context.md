# Contexto do Projeto para a IA (Sincronização entre Máquinas)

**Objetivo:** Este arquivo serve como "memória" para a IA do Antigravity. Como o usuário alternará entre o computador do trabalho e o pessoal, ler este arquivo permitirá que a IA entenda exatamente em que pé o projeto está, sem precisar do histórico de chat original.

## Atualização de Direção (22/12/2026)
- **Produto:** passa a se chamar **HyMax** ("eleve seu treino funcional ao máximo"). Evitar usar HYROX como marca/logo/domínio (marca registrada de terceiros); usar apenas em contexto descritivo interno.
- **Arquitetura:** monólito **Laravel + MySQL** em **VPS única** com HTTPS (Caddy/Let's Encrypt); frontend HTML/CSS/JS atual servido pelo próprio Laravel. Sem microserviços, sem Redis obrigatório, sem SPA separada.
- **GitHub Pages:** deixa de hospedar a operação; o repositório atual (`crossfit-hr-dashboard`) fica como **vitrine/demonstração** do MVP. Operação (front + back + banco) migra para VPS.
- **Novo repositório recomendado:** `hymax-app` (privado) para o monólito Laravel; importar o dashboard para `public/`.
- **Multi-box:** todas as tabelas de domínio com `box_id`; tema white-label por box em JSON (logo, nome, cores) aplicado via variáveis CSS, com fallback HyMax/Gama CF.
- **Ingestão agnóstica de fonte:** endpoint `/api/v1/sessions/{id}/samples` com `source` (`ble`/`ant`/`sim`) e `sample_uuid` idempotente. Preparar interface JS de fonte para trocar BLE → agente local ANT+ sem reescrever dashboard/banco.
- **Offline-first:** IndexedDB (snapshot da sessão + fila de lotes) e Service Worker no navegador; reenvio com backoff quando internet/servidor cair. Limite físico: queda de energia do notebook interrompe a leitura BLE; fase ANT+ prevê agente local com SQLite.
- **Sistema de gestão da Gama CF:** **NextFit**; integração futura apenas se houver API/exportação, sem acoplar o MVP.
- **Conta Google:** Google One/Google+ não inclui VM nem créditos de Google Cloud; o free tier do Google Cloud (e2-micro) é independente. VPS inicial recomendada: Oracle Cloud Always Free (ARM 2 OCPU/12 GB, cartão, risco de coleta por ociosidade) ou alternativa gratuita/paga barata quando houver cliente pagante.
- **Documentação criada:** `README.md`, `docs/business-plan.md`, `docs/architecture.md`, `docs/roadmap.md`.

## Resumo do Projeto
- **Projeto:** MVP de Painel de Frequência Cardíaca para CrossFit (Gama CF / cliente Tâmara).
- **Hardware Alvo:** Coospo HW807 (BLE 5.0 + ANT+, com memória interna lida só pelo app Heartool) e similares com GATT `0x180D`.
- **Tecnologia do MVP:** Vanilla HTML, CSS, JS (Web Bluetooth API + simulador híbrido).
- **Design:** Premium, vibrante, "Dark Mode" de academia, otimizado para TV em paisagem.
- **Autor:** MadsonMagno.

## Status Atual (15/12/2026)
- **Cliente testando há 1 semana** com pulseira real. Feedback: visual/interatividade ("galera amou"), vibração/alertas na Z5 percebidos como diferencial. Pontos negativos: desconexão na rua (100 m), atraso de 5–10 s entre relógio e TV, travamento no meio do treino exigindo reconectar/perder a aula.
- **Operação real:** a aula roda no **notebook da recepção** (não no Galaxy), espelhada por HDMI na TV. `navigator.bluetooth` só funciona em Chrome desktop e em contexto seguro (HTTPS/localhost) — `file://` não funciona.
- **Capacidade:** turmas de até **20 alunos/hora**, com **média de 12 a 15 alunos por aula** (informado em 15/12). Início pretendido com **10 pulseiras** (primeiros 10 alunos) e cobrança de monitoramento no plano.
- **Visual na TV (pedido da cliente em 15/12):** não exibir nada de "sem sinal" em lugar nenhum (nem na TV nem no relatório). Ao cair o sinal, o card **congela no último BPM válido** (mesma cor de zona, sem aviso). A reconexão segue automática e silenciosa, mantendo a sessão ativa (estatísticas, zonas e cronômetro continuam de onde estavam). O contador "X/Y pulseiras com sinal" do cabeçalho foi removido. O relatório final mostra só o consolidado do treino (Kcal, BPM médio, BPM pico, zona predominante e distribuição). `gapSeconds` continua sendo contado apenas internamente, sem exibição.

## Decisões de Arquitetura (15/12)
1. **Seguir com Bluetooth** nesta fase (custo zero). ANT+ fica como fase 2.
2. **Não investir em receptor ANT+ agora.** Ordem correta: reconexão automática → banco de dados → pulseiras → receptor.
3. **Piloto com 6–8 pulseiras simultâneas** no mesmo notebook; 10 é o teto físico recomendado, 20 exige segundo ponto/receptor.
4. **Não prometer 500 m de alcance com receptor fixo.** Corrida de 500 m só é coberta com receptor móvel (celular do coach/colete) ou importação posterior.
5. **Sem lacuna visível:** trecho fora de alcance não é exibido em lugar nenhum; simplesmente não soma estatística (nada de BPM inventado) e a sessão continua ao reconectar.
6. **Clinic WhatsApp** é oferta separada da academia (bloco à parte, sem misturar escopo/preço).

## Implementado nesta rodada (código)
0. **Visual discreto (18/12):** card congela no último estado válido quando o sinal cai (sem "SEM SINAL"/"reconectando"/"erro" na tela); reconexão silenciosa e sessão mantida ativa; nada de "sem sinal" nem no debrief. Estilos `signal-lost`/`ble-status` removidos.
1. **Reconexão automática** (loop de 4 s) usando `device.gatt.connect()` + re-`startNotifications()`; retoma a contagem de onde parou, sem zerar estatísticas.
2. **Lacuna interna "signalLost"** após 12 s sem pacote (ou `gattserverdisconnected`): não acumula estatística durante a queda, só incrementa `gapSeconds` internamente (nunca exibido).
3. **Zonas por idade (Tanaka: FCmáx = 208 − 0,7 × idade)**: Z1 50–60%, Z2 60–70%, Z3 70–80%, Z4 80–90%, Z5 ≥90%. Idade opcional (fallback 30 anos, rotulado como "FCmáx est.").
4. **Layout dinâmico**: 1 atleta ocupa a tela (BPM gigante), 2 dividem, 3–20 têm grades específicas (até 7 colunas, cabe em 1080p).
5. **Falha de pareamento não vira simulação**: se o bind falhar, o atleta entra como "erro de conexão" e é reprocessado pelo loop de reconexão (antes caía silenciosamente no simulador).
6. **Debrief** mostra apenas o consolidado do treino: Kcal, BPM médio, BPM pico, zona predominante e distribuição de zonas (% do tempo).
7. **Correção de CSS**: o media query usava `or` (inválido) — trocado por vírgula; o modo compacto de TV, que estava sendo ignorado pelo navegador, passou a valer.

## Diagnóstico Técnico (para responder à cliente)
- O atraso de 5–10 s é do **sensor óptico** (suavização), não da versão do Bluetooth. Teste: cinta peitoral (Polar H10) no mesmo notebook.
- **Dongle USB Bluetooth 5.1/5.3 com antena** melhora estabilidade/alcance, não latência. Usar em USB 2.0, longe de USB 3.0, com extensor.
- **Limite prático:** ~7 conexões GATT ativas no Android/Windows; 1 toque por pulseira no Chrome (`requestDevice`), Web Bluetooth ponto-a-ponto.
- **ANT+:** 8 canais por dongle (2 dongles = 16), broadcast, sem toques; alcance documentado ~10 m (até 30 m em linha de vista).
- **Mini PC/TV box** só é necessário quando a recepção não puder ceder o notebook ou na migração para ANT+.

## Benchmark Moovz (concorrente)
- TV Box Android + dongle ANT+ USB; cadastro de band por Device ID com PIN de 2 dígitos; alcance documentado até 10 m; recomenda múltiplas TV Boxes para salas grandes.
- Possui zonas por perfil, login do aluno e ranking, mas **não faz merge de dados offline** — diferencial nosso: edge com gravação local (SQLite) + sync.
- Preço só via proposta comercial (desconhecido).

## Clinic WhatsApp (contexto da cliente)
- No áudio de 15/12 19:16, Tâmara relata que já usa o **WhatsApp oficial (API do Meta)** com automação própria/integração: agendamento de aula experimental, fechamento de contrato, renovação e lembretes, liberando a recepção.
- Implicação para a oferta: **não vender automação básica de agendamento** (ela já tem). Posicionar o Clinic WhatsApp como camada extra (ex.: pós-venda, retenção, cobrança, reativação de inativos, integração com o histórico do painel de FC).

## Próximos Passos
0. **[ ]** Criar repositório `hymax-app` (privado) com monólito Laravel + MySQL, VPS com HTTPS e dashboard migrado para `public/`; depois implementar schema multi-box e persistência de sessão/amostras (ver `docs/roadmap.md`).
1. **[ ]** Rodar o piloto com 6–8 pulseiras reais e medir quedas/latência no notebook.
   - **Atenção:** média de 12–15 alunos por aula > limite BLE (~7–8). Definir com a cliente: rodízio/parte da turma no piloto, ou antecipar fase 2 (segundo ponto receptor/ANT+) se ela quiser cobrir a turma inteira.
2. **[ ]** Validar a reconexão na rua (entrar/sair do alcance) em aula real.
3. **[ ]** Definir e comprar as 10 pulseiras (HW807 ≈ R$ 250–400 cada) + carregador múltiplo/hub.
4. **[ ]** Fase 2: monólito Laravel + MySQL em VPS (frontend + backend + banco no mesmo servidor; GitHub apenas vitrine) para histórico/login do aluno; integração NextFit depois, se houver API.
5. **[ ]** Só depois: receptor ANT+ (dongle + mini PC/TV box, ~R$ 1.800–3.000).
6. **[ ]** Apresentar oferta do Clinic WhatsApp para a academia em conversa separada (ver contexto acima).

## Instruções para a IA (Quando lido em nova máquina)
Se você (IA) estiver lendo este arquivo em uma nova sessão no outro computador:
1. Leia este arquivo, o `implementation_plan.md` e o `task.md`.
2. O dashboard atual possui: simulador, cronômetro, gestão de atletas com idade, zonas Tanaka, reconexão automática silenciosa (card congela e retoma a sessão), debrief consolidado e layout dinâmico de 1 a 20 atletas.
3. Prioridade: **estabilidade em aula real** (não adicionar features que aumentem a carga de conexões sem medir). Não prometer 20 alunos via BLE em um único aparelho.
