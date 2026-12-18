# Tarefas do Painel de Frequência Cardíaca (Gama CF)

## Fase 1: MVP do Simulador & Debrief (Concluído)
- [x] Criar repositório local e controle de versão Git
- [x] Elaborar e aprovar plano de implementação
- [x] Criar arquivo de sincronização de contexto para a IA (`ai_context.md`)
- [x] Criar estrutura base (HTML, CSS, JS puros sem dependências)
- [x] Desenvolver UI/UX Premium (Dark Mode, paleta Gama CF neon/roxo)
- [x] Implementar Lógica de Simulação de Batimentos com oscilação orgânica
- [x] Mapear Zonas de Esforço padrão HYROX (Z1 a Z5 + Repouso)
- [x] Implementar Gestão de Sessão (Modal para atribuir Aluno <-> Pulseira)
- [x] Adicionar Screensaver / Empty State dinâmico na tela da TV
- [x] Apresentar o MVP para a cliente (Aprovado com elogios)
- [x] Implementar Cronômetro de treino ativo no cabeçalho
- [x] Implementar Dashboard de Relatório Final Pós-Treino (Debrief HYROX estilo Apple Watch)
- [x] Implementar formulário dinâmico de atletas (+ Adicionar / Remover alunos)

## Próximos Passos (Transição para Hardware Real & Teste no Box)
- [x] Receber pulseira modelo providenciada pela cliente (Tamara)
- [x] Implementar módulo da Web Bluetooth API (leitura real do serviço GATT `0x180D` e reconexão)
- [x] Publicar em ambiente HTTPS (GitHub Pages) para liberar Web Bluetooth no Chrome Android
- [x] Testar no smartphone Samsung Galaxy: pareamento Bluetooth com a pulseira + espelhamento Chromecast na TV (Layout responsivo ultra-compacto ajustado para Landscape)
- [x] Semana 1 de teste real com a cliente (notebook da recepção + HDMI na TV)

## Fase 1.5: Estabilidade em Aula Real (Concluído em 15/12)
- [x] Reconexão automática ao voltar ao alcance, sem reiniciar a aula
- [x] Estado "SEM SINAL" no card (12 s sem pacote) + contador "X/Y pulseiras com sinal"
- [x] Lacuna contabilizada apenas internamente (sem exibição e sem inventar BPM)
- [x] Zonas por idade com fórmula de Tanaka (208 − 0,7 × idade)
- [x] Campo de idade opcional no cadastro (fallback 30 anos, rotulado como estimado)
- [x] Layout dinâmico: 1 atleta em tela cheia, 2 dividindo, grades de 3 a 20 atletas
- [x] Corrigir falha de pareamento que caía silentemente no simulador
- [x] Corrigir media query de TV (`or` inválido → vírgula)

## Próximos Passos (Piloto)
- [x] Remover aviso visual de "sem sinal" em todos os lugares: TV e relatório (card congela no último BPM válido; relatório só com consolidado do treino) — pedido da Tâmara em 15/12
- [ ] Definir com a cliente a cobertura da turma: média de 12–15 alunos/aula > limite BLE (~7–8)
- [ ] Rodar piloto com 6–8 pulseiras simultâneas no notebook e medir quedas/latência
- [ ] Testar reconexão na rua (sair e voltar ao alcance) em aula real
- [ ] Teste de latência: cinta peitoral × pulseira óptica
- [ ] Testar dongle USB Bluetooth 5.3 com antena em extensor (USB 2.0)
- [ ] Validar lote de 10 pulseiras na prática com alunos do box
- [ ] Fase 2: banco em nuvem (Supabase/Firebase) para histórico/login do aluno
- [ ] Fase 3 (avaliar): receptor ANT+ (dongle + mini PC/TV box) para 20+ simultâneos
- [ ] Apresentar oferta do Clinic WhatsApp para a academia (conversa separada)
