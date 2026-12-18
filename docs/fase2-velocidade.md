# Fase 2 — Velocidade (preparado em 2026-12-18)

> **Não fazer deploy a partir deste repositório ainda.** A produção
> (`affinity-financial-staging`, v812) está à frente da `main` e a fonte
> atual não está no GitHub. Esta branch só entra em produção depois de
> sincronizar a fonte de onde o Rafael publica com wrangler.

## Já aplicado ao vivo via Cloudflare (sem tocar na produção)

- 0-RTT e Early Hints ligados na zona (Brotli e HTTP/3 já estavam).
- Smart Tiered Cache ligado.
- Regras de cache para `/assets/*`, `/media/*` e estáticos públicos
  (observação: respostas do Worker não são guardadas por regra de cache;
  o ganho real de vídeo veio do item abaixo).
- Worker `affinity-ga4-injector` estendido com rotas `/media/*` e
  `/assets/*`: vídeos agora respondem **206 Partial Content** com
  `Accept-Ranges` e `Cache-Control: public, max-age=2592000, immutable`
  (antes: 200 com o arquivo inteiro, sem range e `max-age=0`).
  Reversão: apagar as rotas do injetor.

## Nesta branch (exige a fonte sincronizada)

1. **Code-splitting** — `client/src/App.tsx`: todas as páginas internas
   (admin, agentes, afiliados, CRM) via `lazy()` + `Suspense`; a home não
   baixa mais o código dos portais. `vite.config.ts`: chunk `vendor`
   (react/react-dom/wouter) para cache longo.
2. **Vídeos comprimidos** — gerados e medidos em 2026-12-18
   (H.264 CRF 28, preset slow, AAC 96k, faststart), mesmos nomes em
   `client/public/media/`:
   - `Video1_fc21905a.mp4`: 13,9 MB → 4,2 MB
   - `Video2_6ce7e650.mp4`: 14,1 MB → 4,9 MB
   - `talita2_ba4e0112.mp4`: 20,1 MB → 8,0 MB
   - Total: **48,2 MB → 17,1 MB (−65%)**
   Os arquivos binários não vão nesta PR (limite da ferramenta de push);
   comando para reproduzir:
   `ffmpeg -i <in> -c:v libx264 -crf 28 -preset slow -profile:v high -pix_fmt yuv420p -c:a aac -b:a 96k -movflags +faststart <out>`
   Alternativa futura: Cloudflare Stream/R2 com poster e `preload="none"`.
3. **Pré-render da home** — plano: gerar HTML estático da home e das
   landings no build (ex.: `vite-plugin-ssg` ou script de prerender com
   Puppeteer no CI) mantendo a SPA para os portais. Não implementado aqui
   para não quebrar rotas internas sem a fonte atual para testar.
4. **Renomear "staging"** — plano, não executar isolado: criar Worker
   `affinity-financial` + D1 novo ou renomear via migração, mover rotas
   `affinityfc.org/*` e `www/*`, corrigir `ADMIN_EMAIL`
   (`preview@affinityfc.org` → caixa real) e só então aposentar o antigo.
   Renomear só no `wrangler.jsonc` criaria um Worker novo sem rotas.

## DMARC (verificado em 2026-12-18, sem mudança)

- Raiz: `v=DMARC1; p=none; rua=mailto:rafael.cunha@affinityfc.org; adkim=r; aspf=r`
- Remetentes alinhados encontrados: iCloud (SPF `include:icloud.com`,
  DKIM `sig1._domainkey` → iCloud) e Cloudflare (SPF
  `include:_spf.mx.cloudflare.net` em `team`/bounce, DKIM `cf2024-1`).
- Subdomínio `team` já está `p=reject`.
- **Não avançado** para quarantine/reject: falta ler os relatórios
  agregados (`rua`) na caixa do Rafael para comprovar que nenhum outro
  remetente legítimo usa o domínio. Próximo passo: revisar 2–4 semanas
  de relatórios e subir `p=quarantine; pct=25` → `p=reject`.
