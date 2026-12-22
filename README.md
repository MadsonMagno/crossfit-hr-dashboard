# HyMax

**HyMax — eleve seu treino funcional ao máximo.**

Painel de frequência cardíaca em tempo real para boxes e academias de treino funcional, com leitura de pulseiras BLE (Web Bluetooth), visualização em TV, debrief pós-treino e histórico na nuvem em um único monólito Laravel + MySQL.

## Origem e estado atual

Este repositório guarda o MVP validado do painel (antes chamado Gama CF Dashboard), mantido como **vitrines/demonstração** no GitHub Pages. A operação real e a evolução do produto HyMax migram para um monólito Laravel + MySQL hospedado em VPS própria, com HTTPS obrigatório para Web Bluetooth.

O MVP atual já entrega:
- Leitura real via Web Bluetooth (GATT `0x180D`, característica `0x2A37`) com reconexão automática e silenciosa;
- Simulador híbrido para testes sem pulseira;
- Zonas de esforço por idade (fórmula de Tanaka, fallback 30 anos);
- Layout dinâmico para 1 a 20 atletas em TV;
- Cronômetro de treino, gestão de turma e debrief consolidado;
- Card congelado no último BPM válido quando o sinal cai (sem avisos de "sem sinal").

## Decisões de arquitetura

- **Produto:** HyMax, multi-box desde o primeiro schema (`box_id`).
- **Backend:** Laravel monólito, PHP 8.3+, MySQL 8, sem microserviços, sem Redis obrigatório, sem SPA separada.
- **Frontend:** HTML/CSS/JS vanilla servido pelo próprio Laravel; Web Bluetooth roda no navegador do aparelho próximo aos alunos.
- **Hospedagem:** frontend + backend + banco na mesma VPS, com HTTPS via Caddy; GitHub Pages fica apenas como vitrine do MVP.
- **Fonte de batimento agnóstica:** BLE (Web Bluetooth), simulador e, no futuro, agente local ANT+ postando no mesmo endpoint de ingestão.
- **Offline-first no navegador:** IndexedDB + Service Worker para a aula não parar quando a internet ou o servidor cai.
- **Visual por cliente:** tema white-label (logo, cores, nome) em JSON por box, aplicado por variáveis CSS.
- **Sistema de gestão da Gama CF:** NextFit; integração futura apenas se houver API/exportação, sem acoplar o MVP.
- **Conta Google:** Google One/Google+ não inclui VM ou créditos de Google Cloud; o free tier do Google Cloud (e2-micro) é independente da assinatura.

## Estrutura

```
index.html, css/, js/   Dashboard estático do MVP (vitrine/demonstração)
docs/                   Plano de negócio, arquitetura e roadmap do HyMax
ai_context.md           Memória do projeto entre máquinas/sessões
task.md                 Checklist de tarefas
implementation_plan.md  Plano original do MVP e redirecionamento atual
```

## Documentação

- [Plano de Negócio](docs/business-plan.md)
- [Arquitetura](docs/architecture.md)
- [Roadmap](docs/roadmap.md)

## Próximo repositório

Recomendação: criar um novo repositório **HyMax** (ex.: `hymax-app`, privado) para o monólito Laravel + MySQL, importando o dashboard atual para o `public/` e mantendo este repositório como vitrine pública do MVP.
