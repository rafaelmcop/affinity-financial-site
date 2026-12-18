# Produção atual — fonte de verdade recuperada (2026-12-18)

Rafael decidiu em 2026-12-18 trocar a gestão do site do ChatGPT para o Muse.
Não há pasta-fonte acessível (buscas no Mac mini e no iCloud só acharam
snapshots de ago–out/2026). A fonte de verdade passa a ser a **produção
baixada do Cloudflare**, salva fora deste repo público em
`~/workspace/site-producao/` (bundle completo não vai para repo público:
é o código inteiro de portal/CRM/WhatsApp; varredura não achou segredo
literal, mas expõe arquitetura interna — destino certo é repo privado).

## Estado confirmado em 2026-12-18
- Worker de produção `affinity-financial-staging` **v812** (16/12/2026,
  100% do tráfego, via wrangler). Módulo compilado baixado e conferido
  byte a byte contra o backup anterior.
- Worker `affinity-ga4-injector` **v3** (18/12/2026, 100%): GA4
  `G-KMXEG8YX5T` só nas 3 páginas públicas de marketing + `/media/*` e
  `/assets/*` com Range 206 e cache imutável de 30 dias. Portais sem GA.
- Bindings de produção (só nomes/tipos): D1 `DB`, R2 `PUBLIC_MEDIA`,
  `ASSETS`, Workers AI, `CORPORATE_EMAIL` (send_email), `WHATSAPP_RELAY`
  (service), secrets `ADMIN_PASSWORD`, `JWT_SECRET`,
  `WHATSAPP_BRIDGE_SECRET` (valores nunca baixados/expostos).
- D1 `affinity-financial-staging-db` (~189 MiB, 225 tabelas — só schema
  inventariado, nenhuma linha de cliente lida). R2 `affinity-public-media`
  (1 vídeo) e `affinity-instagram-temp`. Sem KV/Queues/DO/Vectorize/Pages.
- Zona Free: SSL flexible (origem é o Worker), TLS mínimo 1.2, HSTS 1 ano,
  0-RTT/Early Hints/Brotli/HTTP3 on, redirect apex→www, 2 cache rules.
- Assets públicos inventariados: 99 entradas, todas 200; vídeos de
  depoimento 48,2 MB no total, comprimidos prontos somando 17,1 MB
  (-64,5%, durações equivalentes) aguardando troca nas mesmas URLs via
  R2 + injetor (plano com purge e rollback documentado no inventário).

## Regras
- **Nunca deploy a partir deste repo por cima da produção** até existir
  fonte editável equivalente verificada — a `main` é anterior à produção
  e um deploy regrediria rotas (/assistentes/, /preencher-aplicacao,
  /minha-apolice, landings).
- Reversão de produção: republicar a v812 (Cloudflare → Worker →
  Deployments). Reversão do injetor: apagar as rotas dele.
- Melhorias entram pela borda (injetor/zona) com rollback de um passo,
  ou pela fonte reconstruída depois de verificada fora de produção.

## Próximos passos
1. Repo **privado** para bundle + config sanitizada (ou tornar este privado).
2. Reconstruir fonte editável a partir do bundle/rotas/textos, em etapas
   verificáveis, sem tocar produção até equivalência comprovada.
3. Trocar vídeos pelos comprimidos nas mesmas URLs (R2 + injetor + purge).
4. DMARC `p=none` → quarantine/reject após ler relatórios agregados.
5. WAF gratuito pelo painel; renomear "staging" só com fonte reconstruída.
