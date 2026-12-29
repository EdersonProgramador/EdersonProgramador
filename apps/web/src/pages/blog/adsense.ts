/**
 * Google AdSense — estrutura pronta, aguardando o publisher ID real.
 *
 * COMO ATIVAR (quando Ederson criar a conta em adsense.google.com e
 * adicionar edersonprogramador.com.br):
 * 1. Cole o publisher ID abaixo, no formato "ca-pub-XXXXXXXXXXXXXXXX".
 *    O script de verificação/anúncios passa a ser injetado nas páginas
 *    do blog e da página Sobre automaticamente (componente AdSenseSlot
 *    e hook useAdSenseScript em AgencyBlogPage.tsx).
 * 2. Crie o arquivo apps/web/public/ads.txt com a linha que o painel do
 *    AdSense fornecer: google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0
 *    (NÃO publicar ads.txt sem o ID real — por isso ele não existe ainda.)
 * 3. Libere os domínios do AdSense na CSP dos dois vercel.json (raiz e
 *    apps/web): script-src https://pagead2.googlesyndication.com,
 *    frame-src https://googleads.g.doubleclick.net https://tpc.googlesyndication.com,
 *    img-src/connect-src conforme o painel indicar. Sem isso o navegador
 *    bloqueia o anúncio mesmo com o código instalado.
 * 4. No painel do AdSense, solicite a revisão do site e aguarde a aprovação
 *    antes de esperar receita. Dados de pagamento e impostos são preenchidos
 *    pelo próprio Ederson no painel — nunca no código nem no chat.
 */
export const ADSENSE_PUBLISHER_ID = "ca-pub-8362283475665630";

/** Slot padrão de anúncio no corpo do artigo (preencher após aprovação). */
export const ADSENSE_ARTICLE_SLOT = "";
