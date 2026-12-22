# Plano de Negócio — HyMax

**Nome:** HyMax  
**Posicionamento:** eleve seu treino funcional ao máximo.  
**Versão do documento:** 1.0 — 22/12/2026  
**Status:** hipóteses iniciais para validação no piloto com a Gama CF; valores financeiros são estimativas, não compromissos comerciais.

## 1. Sumário executivo

HyMax é um painel de frequência cardíaca em tempo real para boxes e academias de treino funcional. O sistema lê pulseiras cardíacas BLE pelo navegador, exibe zona de esforço, BPM, calorias e cronômetro na TV da academia e gera um relatório consolidado ao final da aula.

O MVP já foi validado em uso real na Gama CF (notebook da recepção espelhado por HDMI na TV, pulseira Coospo HW807). O produto entra agora em uma fase de estruturação: monólito simples em Laravel + MySQL em VPS, histórico de aulas, identidade visual por cliente e preparação para escalar de 1 box piloto para 20+ boxes e de ~7 pulseiras BLE para turmas de 20+ alunos com receptor ANT+.

O modelo de receita inicial é assinatura mensal por box, com hardware de pulseiras vendido ou indicado à parte. A oferta Clinic WhatsApp fica em linha separada, sem misturar escopo ou preço.

## 2. Problema e oportunidade

- Aulas de treino funcional e intervalado (CrossFit, HYROX-style, HIIT) precisam acompanhar intensidade individual e coletiva em tempo real.
- A academia já possui TV e notebook/tablet, mas não tem uma solução simples, sem instalar app, para transformar os batimentos dos alunos em informação visual durante a aula.
- Soluções existentes no mercado (ex.: Moovz) dependem de hardware dedicado caro, TV box e dongle ANT+, e não resolvem bem histórico offline/edge.
- Aumento de retenção e percepção de valor: alunos veem esforço na TV e levam um relatório pós-treino; o coach ganha um diferencial de aula e um argumento para planos de monitoramento.

## 3. Proposta de valor e diferenciais

- **Zero instalação de app:** roda no Chrome via Web Bluetooth em contexto HTTPS, no notebook/tablet/PC conectado à TV.
- **Tempo real na TV:** BPM, zona, cronômetro, layout dinâmico para 1 a 20 atletas por tela.
- **Debrief consolidado:** kcal, BPM médio e pico, zona predominante e distribuição de zonas, pronto para foto e divulgação.
- **Operação resiliente:** card congela no último BPM válido sem ruído visual; reconexão silenciosa; fila local no navegador (IndexedDB) para internet/servidor fora do ar.
- **White-label por box:** logo, nome e cores próprios por cliente no mesmo código.
- **Evolução sem troca de produto:** BLE agora, agente local ANT+ depois, usando a mesma API de ingestão e o mesmo banco.
- **Privacidade e LGPD:** dados mínimos necessários, consentimento do aluno, acesso restrito por box.

## 4. Produto e roadmap

### Fase 0 — Documentação e fundação (em andamento)
- Plano de negócio, arquitetura e roadmap versionados no repositório.
- Decisão por monólito Laravel + MySQL em VPS; GitHub mantido como vitrine.

### Fase 1 — Monólito base
- Novo repositório HyMax com Laravel, MySQL e dashboard atual servido pela aplicação.
- HTTPS em VPS (Caddy + Let's Encrypt), domínio ou subdomínio inicial.
- Login de admin/coach, cadastro de box, tema white-label e alunos.

### Fase 2 — Persistência de aulas
- Criar sessão, vincular alunos/pulseiras, receber amostras de BPM em lote, encerrar treino e salvar relatório.
- Cache offline no navegador (IndexedDB + Service Worker) com reenvio idempotente.
- Histórico simples por aula/aluno e exportação CSV.

### Fase 3 — Piloto Gama CF
- Rodar com 6 a 8 pulseiras reais no notebook; medir quedas, latência e operação.
- Validar reconexão fora do alcance e debrief salvo no banco.
- Ajustar preço e oferta com dados reais de uso.

### Fase 4 — Multi-box e white-label
- Onboarding de novos boxes, tema por cliente, usuários por box e relatórios históricos.
- Backup automático, monitoramento de disponibilidade e rotina de suporte.

### Fase 5 — ANT+ e turmas de 20+
- Agente local com dongle ANT+ e buffer SQLite postando na mesma API.
- Suporte a 20+ alunos simultâneos e receptor móvel/segundo ponto se necessário.

### Fase 6 — Integrações e expansão
- Integração com NextFit (sistema de gestão da Gama CF) apenas se houver API/exportação; possibilidade de importar alunos/turmas.
- Exportação, webhooks e integrações futuras (WhatsApp, pagamentos) em linha separada.
- Eventual oferta Clinic WhatsApp (automação pós-venda, retenção, reativação), sem misturar com o painel de FC.

## 5. Modelo de negócio e receita (hipóteses a validar)

- **Setup + assinatura mensal por box:** implantação inicial e mensalidade por acesso ao painel/histórico.
- **Hardware à parte:** pulseiras (HW807 ou similar, ~R$250–400 cada conforme contexto do projeto) e hub/carregador. Pode ser vendido pela HyMax ou comprado pelo cliente.
- **Piloto Gama CF:** condição especial de case (desconto ou cortesia temporária em troca de feedback, depoimento e autorização de uso de imagem).
- **Faixas sugeridas para teste comercial:**
  - Piloto/Validação: gratuita ou valor simbólico por tempo limitado.
  - Essencial: R$149/mês por box, até 10 pulseiras, histórico de aulas e relatórios.
  - Profissional: R$249/mês por box, até 20 alunos com ANT+ e white-label completo.
  - Multiunidade/Enterprise: sob consulta.
- **Clinic WhatsApp:** oferta separada, com escopo e preço próprios, pois a Gama CF já usa WhatsApp oficial com automação.

## 6. Mercado e concorrência

- **Público-alvo inicial:** boxes de CrossFit/treino funcional e estúdios HIIT com 1 a 5 turmas por dia e 10 a 30 alunos por turma.
- **Concorrentes diretos/indiretos:** Moovz (TV Box + ANT+, cadastro por PIN, zonas e ranking), planilhas manuais, relógios individuais e apps de academia.
- **Vantagem competitiva:** custo de entrada baixo (usa notebook/TV existentes e BLE), debrief visual forte, operação offline-first e caminho gradual para ANT+ sem trocar de plataforma.
- **Limitação atual:** Web Bluetooth é ponto a ponto e na prática suporta ~7–8 conexões simultâneas estáveis; turmas de 12–20 alunos exigem ANT+ ou segundo ponto de leitura.

## 7. Arquitetura e operação enxuta

- Um único monólito Laravel serve frontend, API e regras de negócio; MySQL único no mesmo servidor.
- Sem microserviços, sem Kubernetes, sem Redis obrigatório, sem app mobile nativo nesta fase.
- GitHub Pages permanece apenas como vitrine/demonstração do MVP; a operação acontece em VPS com HTTPS.
- Início em camada gratuita (Oracle Cloud Always Free ou alternativa), com ciência de que free tier não tem SLA; migrar para VPS paga barata quando houver cliente pagante.
- Conta Google One/Google+ não concede VM; o free tier do Google Cloud é independente e pode ser usado como alternativa.
- Sistema de gestão da Gama CF (NextFit) não é dependência do MVP; integração fica para quando existir API/exportação.

Detalhes técnicos em [architecture.md](architecture.md) e fases em [roadmap.md](roadmap.md).

## 8. Vendas e marketing

- Case inicial: Gama CF, com fotos da TV, depoimento da Tâmara e números do piloto.
- Prospecção local: boxes da região, indicação de alunos e coaches, parcerias com distribuidores de pulseiras.
- Conteúdo: bastidores do piloto, antes/depois de retenção, demonstração do debrief em redes sociais.
- Material comercial deve evitar usar a marca HYROX como marca do produto (ver riscos) e vender a categoria "treino funcional/intervalado de alta intensidade".

## 9. Riscos e mitigação

| Risco | Impacto | Mitigação |
|---|---|---|
| Uso da marca HYROX em nome/logo/domínio | Jurídico/marca | Manter HyMax como marca; usar HYROX apenas em contexto descritivo interno; evitar no marketing e domínio. |
| Limite BLE (~7–8 conexões) | Turmas grandes | Piloto 6–8 pulseiras; comunicar limite; fase ANT+ para 20+. |
| Custo/atraso das pulseiras | Caixa e prazo | Iniciar com 10 unidades; cliente pode comprar direto; testar modelos compatíveis. |
| Free tier sem SLA ou recolhimento de VM ociosa | Aula indisponível | Backup diário fora do servidor; monitoramento; plano de migração para VPS paga. |
| Queda de internet ou do servidor durante a aula | Perda de dados | IndexedDB + Service Worker; sincronização idempotente; debrief local. |
| Queda de energia do notebook | Aula interrompida | Documentar limite; fase ANT+ com agente local/SQLite; no-break como recomendação operacional. |
| Dados de saúde e menores de idade (LGPD) | Multa/reputação | Consentimento, minimização, retenção definida, acesso por box, contrato de tratamento. |
| Dependência de um único cliente | Receita | Formalizar piloto, buscar 2–3 boxes pagantes após validação. |
| Complexidade técnica prematura | Atraso | Monólito e banco único; integrações e receptor só quando houver demanda medida. |

## 10. Financeiro inicial (cenários ilustrativos)

### Custos iniciais estimados
- Pulseiras: 10 × R$250–400 = R$2.500–4.000 (se compradas pela HyMax).
- Hub/carregador e acessórios: R$150–300.
- VPS inicial: R$0 em free tier; alternativa paga ~R$30–60/mês.
- Domínio: ~R$40–70/ano (opcional no começo).
- Total de entrada: ~R$2.700–4.400 com hardware próprio; menor se o cliente comprar as pulseiras.

### Cenários de receita mensal (hipótese de R$149–249/box)
| Cenário | Boxes pagantes | MRR ilustrativo | Observação |
|---|---:|---:|---|
| Piloto | 1 (Gama CF) | R$0–149 | Validação e case |
| Tração inicial | 5 | R$745–1.245 | Indicação local |
| Pequena operação | 20 | R$2.980–4.980 | Exige onboarding e suporte |
| Escala | 50 | R$7.450–12.450 | Avaliar VPS paga, backup e suporte |

Break-even operacional simples: com custo de infraestrutura paga de R$50–100/mês, 1 assinatura Essencial já cobre a operação; o maior custo inicial é hardware e tempo de suporte.

## 11. Aspectos legais, contratos e LGPD

- Termo de uso e contrato de assinatura por box, com escopo, SLA simples, suporte e cancelamento.
- Dados de frequência cardíaca podem ser considerados dados sensíveis de saúde sob a LGPD: registrar consentimento do aluno ou responsável (menores), finalidade, tempo de retenção e canal de exclusão.
- Definir controlador/operador entre HyMax e academia no contrato de tratamento de dados.
- Não expor dados de alunos entre boxes; acesso autenticado e isolamento por `box_id`.
- Credenciais e segredos somente em arquivos fora do Git (`.env` no servidor).
- Validar contratos e política de privacidade com apoio jurídico antes de cobrar de terceiros.

## 12. Plano de 90 dias e métricas

### Primeiros 30 dias
- Criar repositório HyMax e subir monólito base na VPS com HTTPS.
- Migrar dashboard para o Laravel e persistir uma aula completa no MySQL.
- Definir tema white-label e login.

### 31–60 dias
- Piloto com 6–8 pulseiras na Gama CF, medindo quedas, latência e recuperação offline.
- Salvar histórico e debrief; validar backup diário.
- Formalizar proposta comercial e contrato do piloto.

### 61–90 dias
- Fechar 2–3 boxes pagantes para validação de preço.
- Iniciar estudo do agente ANT+ e integração NextFit (se API disponível).
- Revisar infraestrutura: migrar para VPS paga se houver cliente pagante ou instabilidade do free tier.

### Métricas
- Aulas realizadas por semana e nº de pulseiras conectadas por aula;
- Taxa de reconexão e tempo de atraso percebido;
- Retenção de boxes após 60 dias;
- MRR, CAC inicial (tempo/deslocamento) e NPS do coach;
- Disponibilidade do servidor e sucesso de backups.

## 13. Anexos

- [Arquitetura técnica](architecture.md)
- [Roadmap](roadmap.md)
- `ai_context.md` — histórico e decisões resumidas do projeto.
