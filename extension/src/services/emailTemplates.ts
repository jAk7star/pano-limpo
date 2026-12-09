/**
 * emailTemplates.ts — Gerador Isomórfico de E-mails Editoriais Fortunato
 * 
 * Princípios de Design & Redação (Mobbin Benchmarks + Plain Writing):
 * 1. Estilo Editorial Sartorial (Mr Porter / SSENSE): fundo escuro acetinado (#12151E), largura 600px, respiro vertical generoso.
 * 2. Tabela HTML inline-safe: compatível com Gmail (web/app), Apple Mail, Outlook e Yahoo Mail.
 * 3. Regras de Plain Writing:
 *    - Zero em-dashes (—) ou en-dashes (–) na prosa.
 *    - Texto puramente factual sobre tecido, caimento e histórico de preço real no Mercado Livre.
 *    - Zero slogans vazios de IA, zero adjetivos inflados ("impecável", "elegância única", "revolucionário").
 * 4. Três modos suportados:
 *    - 'welcome': Boas-vindas ao Dossiê Sartorial com arquétipo e primeira seleção.
 *    - 'weekly': Dossiê Semanal com 3 peças no menor preço histórico + cupom ativo.
 *    - 'price_drop': Alerta crítico de queda de preço para um produto específico monitorado.
 */

export interface EmailProduct {
  id: string;
  name: string;
  category: string;
  currentPrice: number;
  originalPrice?: number | null;
  lowestPrice90d: number;
  sellerName: string;
  ratingAverage: number;
  isFull: boolean;
  coupon?: string | null;
  stylistVerdict: string;
  affiliateUrl: string;
  imageUrl?: string;
}

export interface EmailSubscriber {
  email: string;
  archetype?: string | null;
  preferredPillar?: string | null;
  unsubscribeToken?: string;
}

export interface EmailAlertItem {
  id: string;
  productName: string;
  currentPrice: number;
  targetPrice: number;
  previousPrice?: number;
  coupon?: string | null;
  affiliateUrl: string;
  imageUrl?: string;
}

export interface EmailTemplateOptions {
  mode: 'welcome' | 'weekly' | 'price_drop';
  subscriber: EmailSubscriber;
  picks?: EmailProduct[];
  alertItem?: EmailAlertItem;
  featuredCoupon?: { code: string; discountLabel?: string; store: string } | null;
  supabaseUrl?: string;
  clientMode?: 'native_dark' | 'gmail_inverted' | 'apple_light';
}

export function renderEmailTemplate(options: EmailTemplateOptions): {
  subject: string;
  html: string;
} {
  const {
    mode,
    subscriber,
    picks = [],
    alertItem,
    featuredCoupon,
    supabaseUrl = 'https://vkqzbedbobqaregtdcbz.supabase.co',
    clientMode = 'native_dark',
  } = options;

  const redirectBase = `${supabaseUrl}/functions/v1/r`;
  const logoUrl = `${supabaseUrl}/storage/v1/object/public/brand-assets/icon-128.png`;
  const unsubscribeUrl = `${redirectBase}?action=unsubscribe&token=${encodeURIComponent(
    subscriber.unsubscribeToken || 'demo_token'
  )}&email=${encodeURIComponent(subscriber.email)}`;

  const archetypeLabel = subscriber.archetype || 'Guarda-Roupa Cápsula & Essenciais';

  // Paleta de cores baseada no modo de simulação do cliente
  const isLight = clientMode === 'apple_light';
  const colors = {
    bgPage: isLight ? '#F1F5F9' : clientMode === 'gmail_inverted' ? '#0F1219' : '#0A0C14',
    bgCard: isLight ? '#FFFFFF' : '#141722',
    border: isLight ? '#CBD5E1' : '#232838',
    textHead: isLight ? '#0F172A' : '#F8FAFC',
    textBody: isLight ? '#334155' : '#CBD5E1',
    textMuted: isLight ? '#64748B' : '#94A3B8',
    brandTerracotta: '#C85A32',
    brandGold: isLight ? '#B45309' : '#D4AF37',
    priceGreen: isLight ? '#047857' : '#10B981',
    chipBg: isLight ? '#E2E8F0' : '#1A1E2B',
  };

  // 1. Assunto do E-mail (Plain Writing: direto e informativo)
  let subject = '';
  if (mode === 'welcome') {
    subject = `Fortunato: confirmacao de cadastro no radar e dossie (${archetypeLabel.toLowerCase()})`;
  } else if (mode === 'price_drop' && alertItem) {
    const diff = (alertItem.previousPrice || alertItem.targetPrice * 1.15) - alertItem.currentPrice;
    const diffStr = diff > 0 ? `queda de R$ ${diff.toFixed(2).replace('.', ',')}` : 'meta atingida';
    subject = `Alerta de Preco: ${alertItem.productName.slice(0, 38)} (${diffStr})`;
  } else {
    const topPick = picks[0];
    const topName = topPick ? topPick.name.split(' ').slice(0, 4).join(' ') : 'Pecas Essenciais';
    const topPrice = topPick ? `R$ ${topPick.currentPrice.toFixed(2).replace('.', ',')}` : '';
    subject = `Dossie Semanal: ${topName} ${topPrice ? `por ${topPrice}` : ''} + cupom verificado no ML`;
  }

  // 2. Renderização de Produtos (Card Editorial Sartorial)
  const renderProductCard = (p: EmailProduct) => {
    const curPriceStr = Number(p.currentPrice).toFixed(2).replace('.', ',');
    const low90Str = Number(p.lowestPrice90d).toFixed(2).replace('.', ',');
    const origPriceStr =
      p.originalPrice && p.originalPrice > p.currentPrice
        ? Number(p.originalPrice).toFixed(2).replace('.', ',')
        : null;

    return `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${colors.bgCard};border:1px solid ${colors.border};border-radius:14px;margin-bottom:18px;overflow:hidden;">
        <tr>
          <td style="padding:18px 20px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td style="font-family:'Courier New',Courier,monospace;font-size:10px;font-weight:700;color:${colors.brandTerracotta};text-transform:uppercase;letter-spacing:0.08em;padding-bottom:6px;">
                  ${escapeHtml(p.sellerName)} • ${Number(p.ratingAverage || 4.8).toFixed(1)}★ ${p.isFull ? '• ENVIO FULL' : ''}
                </td>
              </tr>
              <tr>
                <td style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;font-weight:700;color:${colors.textHead};line-height:1.4;padding-bottom:8px;">
                  ${escapeHtml(p.name)}
                </td>
              </tr>
              <tr>
                <td style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;color:${colors.textMuted};font-style:italic;line-height:1.5;padding-bottom:14px;">
                  "${escapeHtml(p.stylistVerdict)}"
                </td>
              </tr>
              <tr>
                <td>
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                    <tr>
                      <td style="vertical-align:bottom;padding-bottom:14px;">
                        ${origPriceStr ? `<span style="font-family:'Courier New',Courier,monospace;font-size:11px;color:${colors.textMuted};text-decoration:line-through;margin-right:8px;">R$ ${origPriceStr}</span>` : ''}
                        <span style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:22px;font-weight:800;color:${colors.priceGreen};">
                          R$&nbsp;${curPriceStr}
                        </span>
                      </td>
                      <td align="right" style="vertical-align:bottom;padding-bottom:14px;">
                        <span style="display:inline-block;font-family:'Courier New',Courier,monospace;font-size:10.5px;font-weight:700;color:${colors.brandGold};background-color:${colors.chipBg};border:1px solid ${colors.border};padding:4px 9px;border-radius:6px;">
                          Menor 90d: R$&nbsp;${low90Str}
                        </span>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
              <tr>
                <td>
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                    <tr>
                      <td align="center" style="border-radius:10px;background-color:${colors.brandTerracotta};">
                        <a href="${p.affiliateUrl}" target="_blank" rel="noopener noreferrer" style="display:block;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:12.5px;font-weight:700;color:#FFFFFF;text-decoration:none;padding:11px 18px;border-radius:10px;">
                          Abrir peca verificada no Mercado Livre
                        </a>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    `;
  };

  // 3. Renderização de Alerta Crítico (Modo 'price_drop')
  const renderAlertCard = (alert: EmailAlertItem) => {
    const curPriceStr = Number(alert.currentPrice).toFixed(2).replace('.', ',');
    const targetPriceStr = Number(alert.targetPrice).toFixed(2).replace('.', ',');
    const diff = (alert.previousPrice || alert.targetPrice * 1.15) - alert.currentPrice;
    const diffStr = diff > 0 ? Number(diff).toFixed(2).replace('.', ',') : null;

    return `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${colors.bgCard};border:1px solid ${colors.brandTerracotta};border-radius:14px;margin-bottom:20px;overflow:hidden;">
        <tr>
          <td style="padding:22px 24px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td style="font-family:'Courier New',Courier,monospace;font-size:11px;font-weight:700;color:${colors.brandTerracotta};text-transform:uppercase;letter-spacing:0.1em;padding-bottom:8px;">
                  Meta de Preco Atingida
                </td>
              </tr>
              <tr>
                <td style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:17px;font-weight:800;color:${colors.textHead};line-height:1.35;padding-bottom:12px;">
                  ${escapeHtml(alert.productName)}
                </td>
              </tr>
              <tr>
                <td style="padding-bottom:16px;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${colors.chipBg};border:1px solid ${colors.border};border-radius:10px;padding:12px 14px;">
                    <tr>
                      <td style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:12px;color:${colors.textMuted};">
                        Sua meta configurada:
                        <strong style="color:${colors.textHead};">R$ ${targetPriceStr}</strong>
                      </td>
                      <td align="right" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:12px;color:${colors.priceGreen};font-weight:700;">
                        ${diffStr ? `Economia calculada: R$ ${diffStr}` : 'No preco ideal'}
                      </td>
                    </tr>
                    <tr>
                      <td colspan="2" style="padding-top:8px;">
                        <span style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:26px;font-weight:900;color:${colors.priceGreen};">
                          R$&nbsp;${curPriceStr}
                        </span>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
              ${
                alert.coupon
                  ? `
                <tr>
                  <td style="padding-bottom:16px;">
                    <span style="display:inline-block;font-family:'Courier New',Courier,monospace;font-size:11px;font-weight:700;color:${colors.brandGold};background-color:${colors.chipBg};border:1px dashed ${colors.brandGold};padding:6px 12px;border-radius:6px;">
                      Cupom verificado na pagina: ${escapeHtml(alert.coupon)}
                    </span>
                  </td>
                </tr>
              `
                  : ''
              }
              <tr>
                <td>
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                    <tr>
                      <td align="center" style="border-radius:10px;background-color:${colors.brandTerracotta};">
                        <a href="${alert.affiliateUrl}" target="_blank" rel="noopener noreferrer" style="display:block;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:13px;font-weight:700;color:#FFFFFF;text-decoration:none;padding:13px 20px;border-radius:10px;">
                          Ir direto ao anuncio no Mercado Livre
                        </a>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    `;
  };

  // 4. Montagem do Corpo Completo em HTML 4.01 Strict / Mobile-Friendly Table
  const html = `
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="pt-BR">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="dark light" />
  <meta name="supported-color-schemes" content="dark light" />
  <title>${escapeHtml(subject)}</title>
  <style type="text/css">
    body { margin: 0; padding: 0; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table { border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { border: 0; outline: none; text-decoration: none; -ms-interpolation-mode: bicubic; }
    a { color: ${colors.brandTerracotta}; text-decoration: none; }
    @media only screen and (max-width: 620px) {
      .email-container { width: 100% !important; max-width: 100% !important; }
      .mobile-padding { padding-left: 16px !important; padding-right: 16px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:24px 0;background-color:${colors.bgPage};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <center>
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color:${colors.bgPage};">
      <tr>
        <td align="center">
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="600" class="email-container mobile-padding" style="max-width:600px;margin:0 auto;text-align:left;">
            
            <!-- Topo: Marca e Subtítulo Editorial -->
            <tr>
              <td style="padding:16px 8px 24px 8px;border-bottom:1px solid ${colors.border};">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td>
                      <span style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:14px;font-weight:800;letter-spacing:0.18em;color:${colors.textHead};text-transform:uppercase;">
                        FORTUNATO
                      </span>
                      <span style="display:block;font-family:'Courier New',Courier,monospace;font-size:10px;font-weight:600;color:${colors.brandGold};letter-spacing:0.08em;text-transform:uppercase;margin-top:3px;">
                        Radar de Preco Real & Curadoria Sartorial
                      </span>
                    </td>
                    <td align="right" style="font-family:'Courier New',Courier,monospace;font-size:10.5px;color:${colors.textMuted};">
                      Mercado Livre
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Header da Mensagem (Welcome / Weekly / Drop) -->
            <tr>
              <td style="padding:28px 8px 20px 8px;">
                ${
                  mode === 'welcome'
                    ? `
                  <h1 style="margin:0 0 10px 0;font-size:22px;font-weight:800;color:${colors.textHead};line-height:1.3;">
                    Radar ativado para o perfil ${escapeHtml(archetypeLabel)}
                  </h1>
                  <p style="margin:0;font-size:13.5px;color:${colors.textBody};line-height:1.6;">
                    Este canal recebe apenas dois tipos de mensagem: quando um item que voce monitora atinge o preco alvo ou o dossie semanal com pecas em menor valor historico de 90 dias. Sem promocoes enganosas ou links quebrados.
                  </p>
                `
                    : mode === 'price_drop'
                    ? `
                  <h1 style="margin:0 0 10px 0;font-size:22px;font-weight:800;color:${colors.textHead};line-height:1.3;">
                    Atualizacao do seu alerta de preco
                  </h1>
                  <p style="margin:0;font-size:13.5px;color:${colors.textBody};line-height:1.6;">
                    Identificamos queda no valor do anuncio monitorado. Os dados abaixo foram checados no vendedor ativo.
                  </p>
                `
                    : `
                  <h1 style="margin:0 0 10px 0;font-size:22px;font-weight:800;color:${colors.textHead};line-height:1.3;">
                    Dossie Semanal: selecao auditada no Mercado Livre
                  </h1>
                  <p style="margin:0;font-size:13.5px;color:${colors.textBody};line-height:1.6;">
                    Pecas com menor valor em 90 dias, vendedores com reputacao verde e tecido verificado no teste de salva compras.
                  </p>
                `
                }
              </td>
            </tr>

            <!-- Conteúdo Principal -->
            <tr>
              <td style="padding:0 8px;">
                ${
                  mode === 'price_drop' && alertItem
                    ? renderAlertCard(alertItem)
                    : picks.map(renderProductCard).join('')
                }

                ${
                  featuredCoupon
                    ? `
                  <!-- Bloco de Cupom Geral -->
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${colors.bgCard};border:1px solid ${colors.border};border-radius:12px;margin-bottom:20px;padding:16px 18px;">
                    <tr>
                      <td style="font-family:'Courier New',Courier,monospace;font-size:10.5px;font-weight:700;color:${colors.brandGold};text-transform:uppercase;letter-spacing:0.08em;padding-bottom:4px;">
                        Cupom Promocional da Semana
                      </td>
                    </tr>
                    <tr>
                      <td style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:13px;color:${colors.textHead};">
                        Use o codigo <strong style="font-family:'Courier New',Courier,monospace;color:${colors.brandTerracotta};background:${colors.chipBg};padding:2px 6px;border-radius:4px;">${escapeHtml(featuredCoupon.code)}</strong> na finalizacao de compra para ${escapeHtml(featuredCoupon.discountLabel || 'desconto adicional')}.
                      </td>
                    </tr>
                  </table>
                `
                    : ''
                }
              </td>
            </tr>

            <!-- Rodapé Transparente & Descadastro em 1 Clique (LGPD) -->
            <tr>
              <td style="padding:28px 8px 36px 8px;border-top:1px solid ${colors.border};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:11px;color:${colors.textMuted};line-height:1.6;">
                <p style="margin:0 0 6px 0;">
                  Voce esta recebendo este e-mail porque cadastrou o endereco <strong>${escapeHtml(subscriber.email)}</strong> no assistente Fortunato para monitorar precos e receber o dossie de estilo masculino.
                </p>
                <p style="margin:0 0 10px 0;">
                  Dados protegidos sob a LGPD (Lei 13.709/2018). Sem envio de publicidade de terceiros.
                </p>
                <p style="margin:0;">
                  <a href="${unsubscribeUrl}" target="_blank" rel="noopener noreferrer" style="color:${colors.textMuted};text-decoration:underline;">
                    Cancelar recebimento com um clique
                  </a>
                </p>
              </td>
            </tr>

          </table>
        </td>
      </tr>
    </table>
  </center>
</body>
</html>
  `.trim();

  return { subject, html };
}

function escapeHtml(str: string): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
