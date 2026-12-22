# Arquitetura — HyMax

**Versão:** 1.0 — 22/12/2026  
**Princípio:** o mais simples possível para operar e manter, com evolução planejada sem reescrita.

## 1. Visão geral

```
Notebook/PC da academia (Chrome)
  Dashboard HyMax (HTML/CSS/JS)
  Web Bluetooth -> pulseiras BLE 0x180D
  IndexedDB (snapshot + fila offline)
  Service Worker (app shell)
        |
        | HTTPS (mesma origem)
        v
VPS única
  Caddy (TLS/Let's Encrypt)
    -> PHP-FPM + Laravel monólito
         -> rotas web (dashboard)
         -> API /api/v1
         -> MySQL 8 local
        |
        +-- backup diario mysqldump para armazenamento externo
```

- Frontend e backend na mesma origem: sem CORS no MVP, sem subdomínios separados, sem deploy duplicado.
- O GitHub Pages permanece apenas como vitrine/demonstração do MVP; não faz parte da operação.
- Fase futura ANT+ adiciona um agente local (ex.: mini PC/notebook com dongle ANT+ e SQLite) que posta no mesmo endpoint `/api/v1/sessions/{id}/samples`. Nenhuma mudança de banco ou dashboard é necessária.

## 2. Stack

- **Backend:** Laravel (versão estável atual), PHP 8.3+, MySQL 8, Apache/Nginx/Caddy na VPS.
- **Frontend:** HTML, CSS e JavaScript vanilla já existentes, movidos para o `public/` do Laravel; sem framework SPA, sem bundler obrigatório.
- **Assíncrono:** fila `database` do Laravel ou execução síncrona; sem Redis no MVP.
- **HTTPS:** obrigatório para Web Bluetooth fora de `localhost`; Caddy com Let's Encrypt é a opção mais simples.
- **Hospedagem inicial:** Oracle Cloud Always Free (ARM 2 OCPU/12 GB RAM ou instâncias AMD micro) com cartão de verificação; ciência de risco de coleta de instância ociosa. Alternativas: Google Cloud e2-micro (free tier independente de Google One/Google+), ou VPS paga de baixo custo quando houver receita. TiDB Cloud Starter pode servir como banco MySQL-compatível se for necessário separar o banco no futuro, mas não é MySQL puro.

## 3. Multi-tenancy e white-label

- Toda tabela de domínio possui `box_id`, com escopo obrigatório por box em todas as consultas.
- `boxes` guarda `slug`, `name`, `status` e `theme` em JSON:
  - `brandName`, `logoUrl`, `primaryColor`, `secondaryColor`, `backgroundColor`, `accentColor`.
- O tema é exposto por endpoint público leve (`GET /api/v1/boxes/{slug}/theme`) e também pode ser embutido no HTML inicial para evitar flash de tema.
- O frontend aplica o tema via variáveis CSS; há fallback visual HyMax/Gama CF. Não há fork de código por cliente.

## 4. Modelo de dados inicial (MySQL)

Tabelas mínimas, todas com `id`, `created_at`, `updated_at`:

- `boxes`: `slug` único, `name`, `status`, `theme_json`.
- `users`: `box_id` (admin global opcional), `name`, `email` único, `password`, `role`.
- `students`: `box_id`, `name`, `birth_date` ou `age`, `active`.
- `bracelets`: `box_id`, `label`, `protocol` (`ble`/`ant`), `external_id`, `active`.
- `sessions`: `box_id`, `started_at`, `ended_at`, `status`, `created_by`.
- `session_students`: `session_id`, `student_id`, `bracelet_id`, `age_used`, `max_hr_used`.
- `bpm_samples`: `session_id`, `student_id`, `bracelet_id`, `source` (`ble`/`ant`/`sim`), `sample_uuid` único, `recorded_at`, `bpm`, `zone`.
- `session_reports`: `session_id` único, `payload_json` (kcal, BPM médio/pico, zona predominante, distribuição, duração).

Índices principais: `bpm_samples(session_id, student_id, recorded_at)`, `sample_uuid` único para idempotência, `sessions(box_id, started_at)`, `students(box_id, name)`.

Volume estimado: gravar amostras a cada 5 s em vez de 1 s reduz ~5x o volume e mantém precisão suficiente para zonas e debrief. Retenção e agregação podem ser definidas depois do piloto.

## 5. API de ingestão e abstração de fonte

Todas as rotas sob `/api/v1`, autenticadas por sessão do usuário ou token por box para agentes locais.

`POST /api/v1/sessions/{id}/samples` aceita lote JSON:

```json
{
  "source": "ble",
  "samples": [
    {
      "sample_uuid": "9f1c2a7e-4b1d-4f4e-9d8a-2a6f0f6c9a11",
      "student_id": 12,
      "bracelet_id": 3,
      "recorded_at": "2026-12-22T19:30:05-03:00",
      "bpm": 164,
      "zone": 4
    }
  ]
}
```

- `sample_uuid` é gerado no cliente; reenvios repetidos são ignorados (`upsert`/ignorar duplicado).
- `source` é apenas metadado: BLE, simulador e agente ANT+ usam o mesmo contrato.
- No JS, o dashboard deve evoluir para uma interface única de fonte (`SimulatorSource`, `BleSource`, futura `AntAgentSource`) emitindo o mesmo evento normalizado `{deviceId, bpm, timestamp}`.
- Em fase ANT+, o agente local roda ao lado do receptor, com SQLite próprio para buffer offline e envio em lote para o mesmo endpoint.

## 6. Operação offline e recuperação

- **Durante a aula:** leituras BLE são acumuladas em memória e persistidas periodicamente no IndexedDB (snapshot da sessão + lote de amostras pendentes).
- **Sincronização:** envio em lote a cada ~5 s; em falha de rede ou servidor, os lotes ficam na fila local e são reenviados com backoff exponencial.
- **Idempotência:** `sample_uuid` evita duplicação em reenvios.
- **Service Worker:** cacheia o app shell (HTML/CSS/JS) para permitir recarregar a página sem internet; a sessão ativa é restaurada do IndexedDB.
- **Limite físico:** se o notebook desligar ou ficar sem energia, o Web Bluetooth para de ler; a HW807 não expõe memória via Web Bluetooth. Para continuidade nesse cenário, a fase ANT+ pode usar agente local com SQLite. Recomenda-se no-break para o notebook na operação.
- **Reinício do Chrome:** após fechar completamente o navegador, o Chrome pode exigir um gesto do usuário para reconectar dispositivos BLE; documentar no guia do coach.

## 7. Segurança e LGPD

- HTTPS obrigatório em produção; cookies de sessão `Secure`, `HttpOnly`, `SameSite=Lax`.
- Hash de senha padrão do Laravel, CSRF nas rotas web, rate limit no login e na ingestão.
- Tokens de agente por box, armazenados com hash e revogáveis.
- Isolamento por `box_id` em todas as consultas; testes cobrindo acesso cruzado entre boxes.
- Dados de saúde: consentimento do aluno/responsável, minimização, retenção definida e processo de exclusão.
- Segredos apenas em `.env` no servidor e no cofre local, nunca no Git.
- Backup diário com `mysqldump`, cópia externa criptografada e teste periódico de restauração.

## 8. Deploy e manutenção

- VPS Ubuntu 24.04 (ARM ou x64), Caddy, PHP 8.3+, MySQL 8 e cron do Laravel.
- Deploy inicial por `git pull` + `composer install --no-dev` + migrations; opcionalmente GitHub Actions com SSH para automatizar.
- Monitoramento simples de disponibilidade (ex.: endpoint `/health` com status do banco) e alerta por e-mail/Telegram.
- Um único servidor e um único banco até existir gargalo medido. Escala futura: VPS maior, MySQL gerenciado, réplicas de leitura, armazenamento de objetos para backups e relatórios, sem quebrar o monólito.

## 9. Estratégia de repositórios

- **`crossfit-hr-dashboard` (atual):** mantido como vitrine/demonstração do MVP no GitHub Pages e histórico das fases 1 e 1.5.
- **Novo repositório `hymax-app` (recomendado, privado):** monólito Laravel + MySQL, com o dashboard importado para `public/dashboard/`, migrations, testes e deploy. Criar com o nome HyMax para separar produto de vitrine e evitar misturar código legado com a aplicação comercial.
- O GitHub continua sendo a fonte de verdade do código; dados de produção ficam apenas no MySQL da VPS e nunca são versionados.
