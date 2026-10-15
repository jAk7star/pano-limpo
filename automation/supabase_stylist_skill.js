/**
 * OpenClaw Stylist Skills Module
 * 
 * Provides database and API tools for the OpenClaw Stylist Agent to interact with
 * Supabase local instance over the Docker network (host.docker.internal).
 *
 * Tools exported:
 * 1. search_catalog_and_combos
 * 2. get_essential_checklist
 * 3. register_alert_from_chat
 * 4. check_price_history
 */

// Connection configurations with Docker container-to-host defaults
const config = {
  apiBaseUrl: process.env.SUPABASE_URL || 'http://host.docker.internal:54321/rest/v1',
  dbUrl: process.env.DATABASE_URL || 'postgres://postgres:postgres@host.docker.internal:54322/postgres',
  anonKey: process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.dummy',
  tools: [
    'search_catalog_and_combos',
    'get_essential_checklist',
    'register_alert_from_chat',
    'check_price_history',
  ],
};

let pgPool = null;

/**
 * Lazily initialize a PostgreSQL client pool if `pg` is available
 */
function getPgPool() {
  if (pgPool) return pgPool;
  try {
    const { Pool } = require('pg');
    pgPool = new Pool({
      connectionString: config.dbUrl,
      connectionTimeoutMillis: 5000,
    });
    return pgPool;
  } catch (err) {
    // If pg is not installed or available, will fall back to PostgREST fetch
    return null;
  }
}

/**
 * 1. search_catalog_and_combos
 * Searches catalog by query string and/or pillar, returning matching products
 * and their complementary cross-sell styling recommendations.
 *
 * @param {Object} params
 * @param {string} params.query - Search query string for title/name
 * @param {string} [params.pillar] - Optional upgrade pillar filter
 * @param {number} [params.max_price] - Optional maximum price filter
 * @returns {Promise<Array<Object>>}
 */
async function search_catalog_and_combos(params = {}) {
  const queryText = (params.query || '').trim();
  const pillar = params.pillar || null;
  const maxPrice = params.max_price != null ? Number(params.max_price) : null;

  const pool = getPgPool();
  if (pool) {
    const client = await pool.connect();
    try {
      const sql = `
        SELECT 
          p.id,
          COALESCE(p.title, p.name) AS title,
          p.current_price::float AS current_price,
          p.lowest_price_90d::float AS lowest_price_90d,
          p.affiliate_url,
          p.blog_article_url,
          COALESCE(
            jsonb_agg(
              jsonb_build_object(
                'stylist_tip', sc.stylist_tip,
                'complement', CASE WHEN cp.id IS NOT NULL THEN
                  jsonb_build_object(
                    'title', COALESCE(cp.title, cp.name),
                    'current_price', cp.current_price::float,
                    'affiliate_url', cp.affiliate_url
                  )
                ELSE NULL END
              )
            ) FILTER (WHERE sc.id IS NOT NULL),
            '[]'::jsonb
          ) AS combinations
        FROM public.products p
        LEFT JOIN public.style_combinations sc ON sc.main_product_id = p.id
        LEFT JOIN public.products cp ON cp.id = sc.complement_product_id
        WHERE ($1::text = '' OR (p.title ILIKE '%' || $1 || '%' OR p.name ILIKE '%' || $1 || '%'))
          AND ($2::text IS NULL OR p.pillar::text = $2)
          AND ($3::numeric IS NULL OR p.current_price <= $3)
        GROUP BY p.id, p.title, p.name, p.current_price, p.lowest_price_90d, p.affiliate_url, p.blog_article_url
        ORDER BY p.created_at DESC
        LIMIT 10;
      `;
      const res = await client.query(sql, [queryText, pillar, maxPrice]);
      return res.rows.map(row => ({
        id: row.id,
        title: row.title,
        current_price: Number(row.current_price),
        lowest_price_90d: Number(row.lowest_price_90d),
        affiliate_url: row.affiliate_url,
        blog_article_url: row.blog_article_url,
        combinations: row.combinations || [],
      }));
    } finally {
      client.release();
    }
  }

  // Fallback via PostgREST HTTP API
  let endpoint = `${config.apiBaseUrl}/products?select=id,title,name,current_price,lowest_price_90d,affiliate_url,blog_article_url`;
  if (queryText) {
    endpoint += `&or=(title.ilike.*${encodeURIComponent(queryText)}*,name.ilike.*${encodeURIComponent(queryText)}*)`;
  }
  if (pillar) {
    endpoint += `&pillar=eq.${encodeURIComponent(pillar)}`;
  }
  if (maxPrice != null) {
    endpoint += `&current_price=lte.${maxPrice}`;
  }

  const response = await fetch(endpoint, {
    headers: {
      'apikey': config.anonKey,
      'Authorization': `Bearer ${config.anonKey}`,
      'Accept': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to query products from API: ${response.status} ${response.statusText}`);
  }

  const prods = await response.json();
  const results = [];

  for (const p of prods) {
    // Fetch combinations for this product
    const comboResp = await fetch(
      `${config.apiBaseUrl}/style_combinations?main_product_id=eq.${p.id}&select=stylist_tip,complement_product_id`,
      {
        headers: {
          'apikey': config.anonKey,
          'Authorization': `Bearer ${config.anonKey}`,
          'Accept': 'application/json',
        },
      }
    );
    const combos = comboResp.ok ? await comboResp.json() : [];
    const formattedCombos = [];

    for (const c of combos) {
      const compResp = await fetch(
        `${config.apiBaseUrl}/products?id=eq.${c.complement_product_id}&select=title,name,current_price,affiliate_url`,
        {
          headers: {
            'apikey': config.anonKey,
            'Authorization': `Bearer ${config.anonKey}`,
            'Accept': 'application/json',
          },
        }
      );
      const comps = compResp.ok ? await compResp.json() : [];
      formattedCombos.push({
        stylist_tip: c.stylist_tip,
        complement: comps.length > 0 ? {
          title: comps[0].title || comps[0].name,
          current_price: Number(comps[0].current_price),
          affiliate_url: comps[0].affiliate_url,
        } : null,
      });
    }

    results.push({
      id: p.id,
      title: p.title || p.name,
      current_price: Number(p.current_price),
      lowest_price_90d: Number(p.lowest_price_90d),
      affiliate_url: p.affiliate_url,
      blog_article_url: p.blog_article_url,
      combinations: formattedCombos,
    });
  }

  return results;
}

/**
 * 2. get_essential_checklist
 * Retrieves essential capsule wardrobe products filtered by pillar.
 *
 * @param {Object} params
 * @param {string} params.pillar - Upgrade pillar (e.g. 'wardrobe_basics', 'footwear_accessories')
 * @returns {Promise<Array<Object>>}
 */
async function get_essential_checklist(params = {}) {
  const pillar = params.pillar;
  if (!pillar) {
    throw new Error('Parameter "pillar" is required for get_essential_checklist.');
  }

  const pool = getPgPool();
  if (pool) {
    const client = await pool.connect();
    try {
      const sql = `
        SELECT 
          id,
          COALESCE(title, name) AS title,
          current_price::float AS current_price,
          affiliate_url
        FROM public.products
        WHERE is_essential_checklist = TRUE
          AND pillar::text = $1
        ORDER BY created_at ASC;
      `;
      const res = await client.query(sql, [pillar]);
      return res.rows.map(r => ({
        id: r.id,
        title: r.title,
        current_price: Number(r.current_price),
        affiliate_url: r.affiliate_url,
      }));
    } finally {
      client.release();
    }
  }

  // Fallback via PostgREST
  const endpoint = `${config.apiBaseUrl}/products?is_essential_checklist=eq.true&pillar=eq.${encodeURIComponent(pillar)}&select=id,title,name,current_price,affiliate_url`;
  const response = await fetch(endpoint, {
    headers: {
      'apikey': config.anonKey,
      'Authorization': `Bearer ${config.anonKey}`,
      'Accept': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch essential checklist: ${response.status} ${response.statusText}`);
  }

  const rows = await response.json();
  return rows.map(r => ({
    id: r.id,
    title: r.title || r.name,
    current_price: Number(r.current_price),
    affiliate_url: r.affiliate_url,
  }));
}

/**
 * 3. register_alert_from_chat
 * Registers a user lead and price alert directly from a WhatsApp chat conversation.
 * Invokes the PostgreSQL RPC `register_lead_and_alert`.
 *
 * @param {Object} params
 * @param {string} params.product_id - Target product UUID
 * @param {number} params.target_price - Desired price threshold
 * @param {string} params.whatsapp - User's WhatsApp number
 * @param {string} [params.email] - Optional user email
 * @returns {Promise<{ success: boolean, lead_id: string, tracked_item_id: string, event_id: string }>}
 */
async function register_alert_from_chat(params = {}) {
  const { product_id, target_price, whatsapp, email } = params;

  if (!product_id || !target_price || !whatsapp) {
    throw new Error('Missing required arguments: product_id, target_price, and whatsapp are required.');
  }

  const pool = getPgPool();
  if (pool) {
    const client = await pool.connect();
    try {
      const sql = `
        SELECT public.register_lead_and_alert(
          $1::uuid,
          $2::numeric,
          $3::text,
          $4::text
        ) AS result;
      `;
      const res = await client.query(sql, [product_id, target_price, whatsapp, email || null]);
      return res.rows[0].result;
    } finally {
      client.release();
    }
  }

  // Fallback via PostgREST RPC endpoint
  const endpoint = `${config.apiBaseUrl}/rpc/register_lead_and_alert`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'apikey': config.anonKey,
      'Authorization': `Bearer ${config.anonKey}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify({
      p_product_id: product_id,
      p_target_price: target_price,
      p_whatsapp: whatsapp,
      p_email: email || null,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`RPC register_lead_and_alert failed (${response.status}): ${errorBody}`);
  }

  return await response.json();
}

/**
 * 4. check_price_history
 * Verifies historical prices for a product and determines if the current price
 * is at or below the 90-day lowest price.
 *
 * @param {Object} params
 * @param {string} params.product_id - Product UUID
 * @returns {Promise<{ product_id: string, title: string, current_price: number, lowest_price_90d: number, is_at_lowest: boolean }>}
 */
async function check_price_history(params = {}) {
  const productId = params.product_id;
  if (!productId) {
    throw new Error('Parameter "product_id" is required for check_price_history.');
  }

  const pool = getPgPool();
  if (pool) {
    const client = await pool.connect();
    try {
      const sql = `
        SELECT 
          id AS product_id,
          COALESCE(title, name) AS title,
          current_price::float AS current_price,
          lowest_price_90d::float AS lowest_price_90d
        FROM public.products
        WHERE id = $1::uuid;
      `;
      const res = await client.query(sql, [productId]);
      if (res.rows.length === 0) {
        throw new Error('Product not found');
      }
      const row = res.rows[0];
      const cur = Number(row.current_price);
      const low = Number(row.lowest_price_90d);
      return {
        product_id: row.product_id,
        title: row.title,
        current_price: cur,
        lowest_price_90d: low,
        is_at_lowest: cur <= low,
      };
    } finally {
      client.release();
    }
  }

  // Fallback via PostgREST
  const endpoint = `${config.apiBaseUrl}/products?id=eq.${productId}&select=id,title,name,current_price,lowest_price_90d`;
  const response = await fetch(endpoint, {
    headers: {
      'apikey': config.anonKey,
      'Authorization': `Bearer ${config.anonKey}`,
      'Accept': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to query product price: ${response.status} ${response.statusText}`);
  }

  const rows = await response.json();
  if (rows.length === 0) {
    throw new Error('Product not found');
  }

  const row = rows[0];
  const cur = Number(row.current_price);
  const low = Number(row.lowest_price_90d);
  return {
    product_id: row.id,
    title: row.title || row.name,
    current_price: cur,
    lowest_price_90d: low,
    is_at_lowest: cur <= low,
  };
}

// Module Exports supporting both CommonJS and ES module environments
module.exports = {
  config,
  apiBaseUrl: config.apiBaseUrl,
  dbUrl: config.dbUrl,
  tools: config.tools,
  search_catalog_and_combos,
  get_essential_checklist,
  register_alert_from_chat,
  check_price_history,
};
module.exports.default = module.exports;

