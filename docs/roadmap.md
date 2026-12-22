# Roadmap — HyMax

**Atualizado em:** 22/12/2026

## Fase 0 — Documentação e decisões (concluída)
- [x] Definir nome e posicionamento HyMax.
- [x] Decidir monólito Laravel + MySQL em VPS, sem microserviços.
- [x] Definir GitHub Pages apenas como vitrine; operação com frontend + backend na VPS.
- [x] Definir multi-box por `box_id` e tema white-label por JSON.
- [x] Definir ingestão agnóstica de fonte (BLE/simulador/ANT+).
- [x] Documentar plano de negócio, arquitetura e roadmap.
- [x] Registrar NextFit como sistema de gestão da Gama CF e integração futura opcional.
- [x] Registrar que Google One/Google+ não concede VM; avaliar free tier do Google Cloud separadamente.

## Fase 1 — Fundação do monólito
- [ ] Criar repositório `hymax-app` (privado) com Laravel e MySQL.
- [ ] Configurar VPS (Oracle Always Free ou alternativa) com HTTPS via Caddy.
- [ ] Mover dashboard atual para o Laravel mantendo o comportamento validado.
- [ ] Criar migrations iniciais: boxes, users, students, bracelets, sessions, session_students, bpm_samples, session_reports.
- [ ] Implementar login admin/coach e escopo por box.
- [ ] Implementar tema white-label por box com fallback HyMax.

## Fase 2 — Persistência de aulas e offline
- [ ] Criar/encerrar sessão e salvar debrief no MySQL.
- [ ] Implementar endpoint de ingestão em lote com `sample_uuid` idempotente.
- [ ] Adicionar IndexedDB + Service Worker no dashboard para snapshot e fila offline.
- [ ] Implementar retry com backoff e indicador discreto de sincronização.
- [ ] Tela simples de histórico por aula/aluno e exportação CSV.
- [ ] Backup diário do MySQL com cópia externa e teste de restauração.
- [ ] Endpoint `/health` e monitoramento de disponibilidade.

## Fase 3 — Piloto Gama CF com BLE
- [ ] Rodar piloto com 6 a 8 pulseiras reais no notebook da recepção.
- [ ] Medir quedas de conexão, latência e recuperação ao sair/voltar ao alcance.
- [ ] Validar reconexão silenciosa, debrief e histórico persistido.
- [ ] Recomendar no-break para o notebook e documentar guia rápido do coach.
- [ ] Formalizar contrato/termos do piloto e consentimento LGPD dos alunos.
- [ ] Coletar depoimento, fotos e números para o case.

## Fase 4 — Comercial e multi-box
- [ ] Fechar 2 a 3 boxes pagantes e validar preço (hipóteses: R$149/R$249 por mês).
- [ ] Onboarding de box com tema e usuários próprios.
- [ ] Migrar para VPS paga se houver cliente pagante ou instabilidade do free tier.
- [ ] Definir suporte, SLA simples e rotina de manutenção.
- [ ] Validar integração NextFit somente se houver API/exportação disponível.

## Fase 5 — Escala para 20+ alunos (ANT+)
- [ ] Especificar agente local com dongle ANT+ e buffer SQLite.
- [ ] Implementar envio do agente para o mesmo endpoint de ingestão.
- [ ] Testar 8 canais por dongle, 2 dongles para 16+, e receptor móvel/segundo ponto.
- [ ] Validar turmas de 20+ alunos e layout correspondente.

## Fase 6 — Expansão e integrações
- [ ] Avaliar evolução de infraestrutura com 20+ boxes (MySQL gerenciado, agregações, réplicas).
- [ ] Integrações via API/webhooks/exportação.
- [ ] Oferta Clinic WhatsApp em conversa e escopo separados.
- [ ] Estudar pagamentos recorrentes e portal do cliente quando houver demanda.

## Próximas ações imediatas
1. Criar o repositório privado `hymax-app` no GitHub.
2. Provisionar a VPS (avaliar Oracle Cloud Always Free e Google Cloud e2-micro).
3. Subir Laravel + MySQL + Caddy com HTTPS e importar o dashboard.
4. Implementar o schema inicial e a persistência de uma aula completa.
