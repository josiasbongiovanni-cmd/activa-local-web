// OJO: este archivo existe en DOS repos y tiene que ser idéntico:
//   - activa-vgg/scripts/generate-web.mjs (el original, se corre a mano)
//   - activa-local-web/scripts/generate-web.mjs (lo corre GitHub Actions cada hora, .github/workflows/refresh-negocios.yml)
// Si lo cambiás en uno, copialo al otro.
// Generates the public, static business pages published to GitHub Pages
// from the separate josiasbongiovanni-cmd/activa-local-web repo (kept public
// and apart from this one, which stays private). No server, no CI — run
// manually whenever business data should be refreshed:
//   git clone https://github.com/josiasbongiovanni-cmd/activa-local-web.git ../activa-local-web
//   npm run generate:web
//   cd ../activa-local-web && git add -A && git commit -m "Refresh" && git push
import { createClient } from '@supabase/supabase-js';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

function loadEnvLocal() {
  // En tu Mac se lee .env.local; en GitHub Actions (repo de la web) vienen de las variables de entorno.
  const envPath = join(__dirname, '..', '.env.local');
  if (!existsSync(envPath)) {
    return {
      EXPO_PUBLIC_SUPABASE_URL: process.env.SUPABASE_URL,
      EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY,
    };
  }
  const text = readFileSync(envPath, 'utf8');
  const vars = {};
  for (const line of text.split('\n')) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m) vars[m[1]] = m[2].trim();
  }
  return vars;
}

const outDir = process.argv[2];
if (!outDir) {
  console.error('Uso: node scripts/generate-web.mjs <ruta al checkout de activa-local-web>');
  process.exit(1);
}

const env = loadEnvLocal();
const supabase = createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function formatARS(n) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n);
}

function waLink(phone, text) {
  const digits = String(phone ?? '').replace(/[^\d]/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

function page({ title, description, bodyHtml }) {
  return `<!doctype html>
<html lang="es-AR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<style>
  :root { --brand: #2E5CFF; --ink: #171A24; --muted: #787D8C; --line: #E9EBF3; --bg: #F4F5FA; --panel: #FFFFFF; --green: #1FAE6E; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--ink); font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
  .wrap { max-width: 560px; margin: 0 auto; padding: 20px 16px 48px; }
  a { color: inherit; text-decoration: none; }
  .card { background: var(--panel); border: 1px solid var(--line); border-radius: 16px; padding: 16px; margin-bottom: 12px; }
  .logo { width: 72px; height: 72px; border-radius: 18px; object-fit: cover; background: var(--line); }
  .header { display: flex; align-items: center; gap: 14px; }
  h1 { font-size: 20px; margin: 0; }
  .cat { font-size: 13px; color: var(--muted); margin-top: 2px; }
  .desc { font-size: 14px; line-height: 1.5; color: var(--ink); margin-top: 6px; }
  .meta-row { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--muted); margin-top: 6px; }
  .btn { display: block; text-align: center; padding: 13px; border-radius: 12px; font-weight: 600; font-size: 14px; margin-top: 8px; }
  .btn-green { background: var(--green); color: #fff; }
  .btn-brand { background: var(--brand); color: #fff; }
  .btn-outline { background: #fff; border: 1.5px solid var(--brand); color: var(--brand); }
  .product { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid var(--line); font-size: 14px; }
  .product:last-child { border-bottom: none; }
  .price { font-weight: 600; color: var(--muted); }
  .footer { text-align: center; font-size: 12px; color: var(--muted); margin-top: 24px; }
  .footer a { color: var(--brand); font-weight: 600; }
  .back { display: inline-block; font-size: 14px; font-weight: 600; color: var(--brand); margin-bottom: 12px; }
  .catalog { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 12px; }
  .item { display: flex; flex-direction: column; gap: 4px; font-size: 13.5px; line-height: 1.35; overflow-wrap: anywhere; }
  .item img, .item .noimg { display: block; width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 12px; background: var(--line); }
  .item .noimg { display: flex; align-items: center; justify-content: center; font-size: 40px; }
  .tag { align-self: flex-start; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; background: var(--line); color: var(--muted); }
  .tag.sale { background: #FFE7DA; color: #B84B1A; }
</style>
</head>
<body>
<div class="wrap">
${bodyHtml}
<p class="footer">Powered by <a href="${WEB_URL}">Activa Local</a></p>
</div>
</body>
</html>`;
}

function businessPage(biz, products) {
  const whatsapp = biz.phone
    ? `<a class="btn btn-green" href="${waLink(biz.phone, `Hola, te escribo desde tu página de Activa Local.`)}">Escribir por WhatsApp</a>`
    : '';
  const card = (p) => {
    const photo = p.image_url || p.images?.[0];
    const onSale = p.offer && (!p.offer_until || new Date(p.offer_until) > new Date());
    return `<div class="item" id="p-${esc(p.id)}">
      ${photo ? `<a href="${esc(photo)}"><img src="${esc(photo)}" alt="${esc(p.name)}" loading="lazy" /></a>` : `<div class="noimg">${esc(p.emoji ?? '🛍️')}</div>`}
      <span class="name">${esc(p.name)}</span>
      <span class="price">${p.price > 0 ? formatARS(p.price) : 'Consultar'}</span>
      ${p.in_stock === false ? '<span class="tag">Sin stock</span>' : onSale ? `<span class="tag sale">Oferta${p.discount ? ` ${esc(p.discount)}` : ''}</span>` : ''}
    </div>`;
  };
  const productsHtml = products.length
    ? `<div class="card"><strong>Catálogo</strong><div class="catalog">${products.map(card).join('')}</div></div>`
    : '';
  const body = `
<a class="back" href="../../">← Activa Local</a>
<div class="card">
  <div class="header">
    ${biz.logo_url ? `<img class="logo" src="${esc(biz.logo_url)}" alt="${esc(biz.name)}" />` : `<div class="logo" style="display:flex;align-items:center;justify-content:center;font-size:28px;">${esc(biz.emoji ?? '🏪')}</div>`}
    <div>
      <h1>${esc(biz.name)}</h1>
      <div class="cat">${esc(biz.cat)}</div>
    </div>
  </div>
  ${biz.description ? `<p class="desc">${esc(biz.description)}</p>` : ''}
  ${biz.hours && biz.hours !== '—' ? `<div class="meta-row">🕒 ${esc(biz.hours)}</div>` : ''}
  ${biz.address ? `<div class="meta-row">📍 ${esc(biz.address)}</div>` : ''}
</div>
${productsHtml}
${whatsapp}
<a class="btn btn-brand" href="activavgg://cliente/negocio/${biz.id}">Ver en la app Activa Local</a>
<a class="btn btn-outline" href="${IOS_URL}">¿No la tenés? Descargar para iPhone</a>
<a class="btn btn-outline" href="${ANDROID_URL}">Descargar para Android</a>
`;
  return page({ title: `${biz.name} · Activa Local`, description: biz.description || `${biz.name} en Activa Local`, bodyHtml: body });
}

// ---- Página principal (index.html) ---------------------------------------------------------------
// Se regenera cada hora junto con las páginas de negocios. Las imágenes están en /assets del repo de la web.
const WEB_URL = 'https://activalocal.github.io/';
const IOS_URL = 'https://apps.apple.com/ar/app/id6818667181';
const ANDROID_URL = 'https://play.google.com/store/apps/details?id=com.activalocal.app';

function storeButtons() {
  return `<div class="stores">
    <a class="store ios" href="${IOS_URL}"><small>Para iPhone</small><b>Descargar en App Store</b></a>
    <a class="store android" href="${ANDROID_URL}"><small>Para Android</small><b>Descargar en Google Play</b></a>
  </div>`;
}

function qrCodes() {
  return `<div class="qrs">
    <figure><img src="assets/qr-iphone.png" alt="Código QR para descargar en iPhone" /><figcaption>iPhone</figcaption></figure>
    <figure><img src="assets/qr-android.png" alt="Código QR para descargar en Android" /><figcaption>Android</figcaption></figure>
  </div>`;
}

function indexPage(allBusinesses) {
  const businesses = allBusinesses.filter((b) => b.logo_url);
  const waHelp = (text) => esc(waLink('5493417381220', text));
  const cats = [...new Set(businesses.map((b) => b.cat).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const cards = [...businesses]
    .sort((a, b) => Number(!a.logo_url) - Number(!b.logo_url) || a.name.localeCompare(b.name))
    .map((b) => `<a class="biz" href="negocio/${b.id}/" data-cat="${esc(b.cat)}" data-text="${esc(`${b.name} ${b.cat} ${b.description ?? ''}`)}">
      ${b.logo_url ? `<img src="${esc(b.logo_url)}" alt="" loading="lazy" />` : `<span class="emoji">${esc(b.emoji ?? '🏪')}</span>`}
      <span><strong>${esc(b.name)}</strong><em>${esc(b.cat)}</em></span>
    </a>`)
    .join('');
  const feature = (img, title, text) => `<article class="feature"><img src="assets/${img}.jpg" alt="Pantalla de la app: ${title}" loading="lazy" width="600" /><h3>${title}</h3><p>${text}</p></article>`;
  const steps = (list) => `<ol class="steps">${list.map(([t, d]) => `<li><strong>${t}</strong><span>${d}</span></li>`).join('')}</ol>`;
  const faq = (q, a) => `<details><summary>${q}</summary><p>${a}</p></details>`;
  const description = 'Activa Local, la App de tu ciudad: comercios, ofertas, pedidos y envíos. Descargala gratis en iPhone y Android.';

  return `<!doctype html>
<html lang="es-AR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Activa Local — La App de tu ciudad</title>
<meta name="description" content="${description}" />
<meta name="apple-itunes-app" content="app-id=6818667181" />
<meta name="theme-color" content="#F26A1B" />
<meta property="og:type" content="website" />
<meta property="og:title" content="Activa Local — La App de tu ciudad" />
<meta property="og:description" content="${description}" />
<meta property="og:url" content="${WEB_URL}" />
<meta property="og:image" content="${WEB_URL}assets/compartir.jpg" />
<link rel="canonical" href="${WEB_URL}" />
<link rel="icon" href="assets/icon.png" />
<link rel="apple-touch-icon" href="assets/icon.png" />
<style>
  :root { --orange: #F26A1B; --violet: #7C4CD6; --blue: #1F52E0; --navy: #0B102A; --ink: #171A24; --muted: #5F6577; --bg: #F6F5F2; --line: #E6E4EC; --sun: #FFCD3C; --grad: linear-gradient(135deg, #F26A1B, #7C4CD6 55%, #1F52E0); }
  * { box-sizing: border-box; }
  html { scroll-behavior: smooth; }
  body { margin: 0; background: var(--bg); color: var(--ink); font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.55; }
  img { max-width: 100%; }
  a { color: inherit; }
  .wrap { max-width: 1080px; margin: 0 auto; padding: 0 20px; }
  nav { position: sticky; top: 0; z-index: 5; background: rgba(11,16,42,.95); color: #fff; }
  nav .wrap { display: flex; align-items: center; gap: 18px; height: 62px; font-size: 14px; }
  nav .brand { display: flex; align-items: center; gap: 10px; font-weight: 800; font-size: 17px; text-decoration: none; margin-right: auto; white-space: nowrap; }
  nav .brand img { width: 34px; height: 34px; border-radius: 9px; }
  nav a.l { text-decoration: none; opacity: .85; }
  nav a.cta { background: var(--orange); padding: 8px 16px; border-radius: 999px; font-weight: 700; text-decoration: none; }
  @media (max-width: 760px) { nav a.l { display: none; } }
  header { background: var(--grad); color: #fff; overflow: hidden; }
  header .wrap { display: grid; grid-template-columns: 1.25fr .75fr; gap: 32px; align-items: end; }
  header .txt { padding: 64px 0; align-self: center; }
  .city { display: inline-block; background: #fff; color: var(--navy); font-weight: 800; font-size: 13px; padding: 6px 14px; border-radius: 999px; }
  h1 { font-size: clamp(32px, 4.6vw, 50px); line-height: 1.05; margin: 18px 0 14px; letter-spacing: -.02em; text-wrap: balance; }
  h1 span { color: var(--sun); }
  header p { font-size: 18px; max-width: 30em; margin: 0 0 26px; }
  .phone { width: min(300px, 100%); justify-self: center; border: 10px solid #101018; border-bottom: 0; border-radius: 44px 44px 0 0; overflow: hidden; margin-top: 40px; max-height: 520px; box-shadow: 0 30px 60px rgba(0,0,40,.35); }
  .phone img { display: block; width: 100%; }
  @media (max-width: 820px) { header .wrap { grid-template-columns: 1fr; gap: 0; } header .txt { padding: 40px 0 8px; } .phone { max-height: 380px; margin-top: 24px; } }
  .stores { display: flex; flex-wrap: wrap; gap: 12px; }
  .store { display: flex; flex-direction: column; min-width: 230px; padding: 12px 20px; border-radius: 14px; background: var(--navy); color: #fff; text-decoration: none; border: 1px solid rgba(255,255,255,.25); transition: transform .15s ease; }
  .store:hover { transform: translateY(-2px); }
  .store small { font-size: 12px; opacity: .8; } .store b { font-size: 17px; }
  html.is-ios .store.android, html.is-android .store.ios { opacity: .65; }
  html.is-android .store.android { order: -1; }
  section { padding: 64px 0; }
  h2 { font-size: clamp(27px, 4vw, 38px); line-height: 1.15; margin: 0 0 10px; letter-spacing: -.01em; text-wrap: balance; }
  .lead { color: var(--muted); font-size: 17px; margin: 0 0 30px; max-width: 40em; }
  .features { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px; }
  @media (max-width: 900px) { .features { grid-template-columns: repeat(2, 1fr); } }
  @media (max-width: 460px) { .features { grid-template-columns: 1fr; } }
  .feature img { display: block; width: 100%; height: 340px; object-fit: cover; object-position: top; border-radius: 22px; border: 1px solid var(--line); background: #fff; }
  .feature h3 { margin: 14px 0 4px; font-size: 18px; } .feature p { margin: 0; font-size: 14.5px; color: var(--muted); }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; align-items: start; }
  @media (max-width: 820px) { .two { grid-template-columns: 1fr; } }
  .steps { list-style: none; counter-reset: s; margin: 0; padding: 0; }
  .steps li { counter-increment: s; position: relative; padding: 0 0 18px 52px; }
  .steps li::before { content: counter(s); position: absolute; left: 0; top: 0; width: 36px; height: 36px; border-radius: 50%; background: var(--grad); color: #fff; font-weight: 800; display: flex; align-items: center; justify-content: center; }
  .steps strong { display: block; } .steps span { color: var(--muted); font-size: 14.5px; }
  .box { background: #fff; border: 1px solid var(--line); border-radius: 20px; padding: 24px; }
  .box h3 { margin: 0 0 8px; font-size: 19px; }
  .box ul { margin: 0 0 4px; padding-left: 18px; } .box li { margin-bottom: 6px; }
  .price { display: flex; justify-content: space-between; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--line); }
  .price b { white-space: nowrap; }
  .plans { margin-top: 28px; }
  .plans .big { font-size: 40px; font-weight: 800; color: var(--sun); margin: 4px 0 10px; line-height: 1.1; } .plans .big small { font-size: 15px; color: #C3C7DA; font-weight: 600; }
  .dark .price { border-color: #2A3160; }
  .paths { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 4px; }
  .path { display: flex; flex-direction: column; min-width: 230px; padding: 14px 22px; border-radius: 14px; text-decoration: none; transition: transform .15s ease; }
  .path:hover { transform: translateY(-2px); }
  .path b { font-size: 20px; } .path small { font-size: 13px; }
  .path.buy { background: #fff; color: var(--navy); }
  .path.sell { background: var(--sun); color: var(--navy); }
  .nofee { font-size: clamp(30px, 4.4vw, 46px); font-weight: 800; line-height: 1.1; margin: 6px 0 16px; letter-spacing: -.01em; }
  .nofee span { color: var(--sun); }
  .plans .perday { font-weight: 700; color: #fff; margin-top: 0; }
  .ride { list-style: none; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin: 0 0 8px; padding: 0; max-width: 760px; }
  .ride li { background: #fff; border: 1px solid var(--line); border-radius: 18px; padding: 18px 10px; text-align: center; }
  .ride span { display: block; font-size: 52px; line-height: 1.2; } .ride strong { display: block; font-size: 15px; } .ride small { display: block; font-size: 13px; color: var(--muted); }
  .dark { background: var(--navy); color: #fff; }
  .dark .lead, .dark .steps span { color: #C3C7DA; }
  .dark .box { background: #151B3D; border-color: #2A3160; }
  .btn { display: inline-block; background: var(--sun); color: var(--navy); font-weight: 800; padding: 13px 24px; border-radius: 12px; text-decoration: none; margin-top: 14px; }
  .filters { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0 18px; }
  .chip { font: inherit; font-size: 13px; border: 1px solid var(--line); background: #fff; color: var(--ink); padding: 7px 14px; border-radius: 999px; cursor: pointer; }
  .chip.on { background: var(--navy); border-color: var(--navy); color: #fff; }
  input[type=search] { font: inherit; width: 100%; padding: 13px 16px; border: 1px solid var(--line); border-radius: 14px; background: #fff; color: var(--ink); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 12px; }
  .biz { display: flex; align-items: center; gap: 12px; background: #fff; border: 1px solid var(--line); border-radius: 16px; padding: 12px; text-decoration: none; min-width: 0; }
  .biz:hover { border-color: var(--violet); }
  .biz img, .biz .emoji { width: 52px; height: 52px; flex: none; border-radius: 12px; object-fit: cover; background: var(--bg); display: flex; align-items: center; justify-content: center; font-size: 26px; }
  .biz span:last-child { min-width: 0; }
  .biz strong { display: block; font-size: 14.5px; line-height: 1.3; overflow-wrap: anywhere; } .biz em { display: block; font-style: normal; font-size: 12px; color: var(--muted); }
  .hidden { display: none !important; }
  details { background: #fff; border: 1px solid var(--line); border-radius: 14px; padding: 14px 18px; margin-bottom: 10px; max-width: 760px; }
  summary { cursor: pointer; font-weight: 700; } details p { margin: 10px 0 0; color: var(--muted); }
  header .qrs { justify-content: flex-start; margin-top: 0; gap: 14px; }
  header .qrs figure { width: 130px; padding: 8px; text-align: center; }
  header p.scan { font-size: 14px; margin: 20px 0 10px; }
  .qrs figcaption { text-align: center; }
  .final { background: var(--grad); color: #fff; text-align: center; }
  .final .stores { justify-content: center; text-align: left; }
  .qrs { display: flex; justify-content: center; gap: 28px; flex-wrap: wrap; margin-top: 30px; }
  .qrs figure { margin: 0; background: #fff; color: var(--navy); border-radius: 18px; padding: 12px; width: 180px; font-weight: 700; font-size: 13px; }
  .qrs img { display: block; width: 100%; }
  footer { background: var(--navy); color: #C3C7DA; padding: 40px 0; font-size: 14px; }
  footer a { color: #fff; }
  footer .links { display: flex; flex-wrap: wrap; gap: 8px 20px; margin-top: 16px; }
  @media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } .store { transition: none; } }
</style>
</head>
<body>
<nav><div class="wrap">
  <a class="brand" href="#"><img src="assets/icon.png" alt="" />Activa Local</a>
  <a class="l" href="#vecinos">Vecinos</a><a class="l" href="#comercios">Comercios</a><a class="l" href="#cadetes">Cadetes</a><a class="l" href="#negocios">Negocios</a><a class="l" href="ayuda/">Ayuda</a>
  <a class="cta" href="#descargar">Descargar</a>
</div></nav>

<header><div class="wrap">
  <div class="txt">
    <span class="city">Podés elegir tu ciudad</span>
    <h1>Comprá a los comercios de <span>tu ciudad</span>, sin salir de casa</h1>
    <p>Mirá productos y precios, y pedí con envío o retiro. La app es gratis.</p>
    <div class="paths">
      <a class="path buy" href="#vecinos"><b>Quiero comprar</b><small>Mirá lo que podés pedir</small></a>
      <a class="path sell" href="#comercios"><b>Quiero vender</b><small>Sin comisión por venta</small></a>
    </div>
    <p class="scan">Descargá la app:</p>
    ${storeButtons()}
    <p class="scan">O escaneá el código con la cámara del celular:</p>
    ${qrCodes()}
  </div>
  <div class="phone"><img src="assets/principal.jpg" alt="Pantalla de inicio de Activa Local" width="600" /></div>
</div></header>

<section id="vecinos"><div class="wrap">
  <h2>Todo lo que podés hacer</h2>
  <p class="lead">Buscá, compará y pedí sin salir a dar vueltas.</p>
  <div class="features">
    ${feature('principal', 'Ofertas del día', 'Enterate de las promos de los comercios.')}
    ${feature('moda', 'Catálogo con precios', 'Productos con fotos y precios, para elegir desde tu casa.')}
    ${feature('familias', 'Buscá productos', 'Cada comercio ordena su catálogo y tenés buscador.')}
    ${feature('catalogo', 'Contacto directo', 'Horarios, WhatsApp y cómo llegar a cada negocio.')}
  </div>
</div></section>

<section><div class="wrap two">
  <div>
    <h2>Cómo pedir</h2>
    <p class="lead">En cuatro pasos.</p>
    ${steps([
      ['Descargá la app', 'En iPhone o Android, y creá tu cuenta.'],
      ['Elegí el comercio', 'Por rubro, buscando un producto o desde las ofertas.'],
      ['Armá tu pedido', 'Retiralo en el local o pedí envío.'],
      ['Seguilo y chateá', 'Ves el estado del pedido y hablás con el comercio y el cadete.'],
    ])}
  </div>
  <div class="box">
    <h3>Envíos</h3>
    <div class="price"><span>Dentro de la ciudad, paquete chico o mediano</span><b>$3.000</b></div>
    <div class="price"><span>Dentro de la ciudad, paquete grande</span><b>$4.000</b></div>
    <p>Fuera de la ciudad cuesta más: la app te muestra el precio antes de pedir. El envío se le paga directo al cadete.</p>
    <h3>Pagos</h3>
    <p>Cada comercio elige cómo cobrar: Mercado Pago, transferencia u otros medios. Activa no toca tu plata ni cobra recargos.</p>
  </div>
</div></section>

<section class="dark" id="comercios"><div class="wrap two">
  <div>
    <h2>¿Tenés un negocio?</h2>
    <p class="nofee">Vendé <span>sin comisión</span> por venta</p>
    <p class="lead">Sumalo desde el celular en 10 minutos. Los primeros 30 días son gratis y no hace falta cargar un medio de pago.</p>
    ${steps([
      ['Descargá la app y creá tu cuenta', 'Con tu correo.'],
      ['Tocá «Tengo un negocio»', 'Y después «Registrar mi negocio».'],
      ['Completá los datos', 'Nombre, rubro, horario y WhatsApp.'],
      ['Enviá la solicitud', 'Tu negocio aparece apenas la enviás.'],
    ])}
    <a class="btn" href="${waHelp('Hola, quiero sumar mi negocio a Activa Local.')}">Consultar por WhatsApp</a>
  </div>
  <div class="box">
    <h3>Qué tenés como comercio</h3>
    <ul>
      <li>Catálogo con fotos y precios, ordenado por familias</li>
      <li>Ofertas del día para mostrar tus promos</li>
      <li>Pedidos con chat dentro de la app</li>
      <li><strong>Activa no cobra comisión por tus ventas</strong></li>
      <li>Cobrás como quieras, directo a tu cuenta</li>
      <li>Tu propia página web y código QR para compartir</li>
      <li>Cadetes de la ciudad para tus envíos</li>
    </ul>
  </div>
</div>
<div class="wrap two plans" id="precios">
  <div class="box">
    <h3>Plan mensual</h3>
    <p class="big">$20.000 <small>por mes</small></p>
    <p class="perday">Menos de $700 por día, y sin comisión por venta.</p>
    <p>Los primeros 30 días son gratis. No hay débito automático: si no pagás el mes, no se renueva y tus datos quedan guardados.</p>
    <p>En Android se paga con Mercado Pago desde la app. En iPhone, se coordina por WhatsApp.</p>
  </div>
  <div class="box">
    <h3>Boosts: tu oferta del día</h3>
    <p>Un Boost pone un producto tuyo como <strong>oferta del día</strong> en la pantalla principal de la app durante 24 horas.</p>
    <div class="price"><span>1 Boost</span><b>$1.500</b></div>
    <div class="price"><span>5 Boosts</span><b>$6.500</b></div>
    <div class="price"><span>10 Boosts</span><b>$12.000</b></div>
    <p>Arrancás con <strong>10 Boosts de regalo</strong>. Son opcionales y se compran aparte del plan.</p>
  </div>
</div></section>

<section id="cadetes"><div class="wrap">
  <h2>🛵📦 ¿Querés repartir?</h2>
  <p class="lead">Registrate como cadete desde la app. Trabajás de forma independiente, en moto o en auto, y el envío te lo paga el cliente directo.</p>
  <ol class="ride">
    <li><span aria-hidden="true">📦</span><strong>Retirás el paquete</strong><small>en el comercio</small></li>
    <li><span aria-hidden="true">🛵</span><strong>Lo llevás</strong><small>en moto o en auto 🚗</small></li>
    <li><span aria-hidden="true">💵</span><strong>Cobrás el envío</strong><small>directo del cliente</small></li>
  </ol>
  <a class="btn" href="${waHelp('Hola, quiero ser cadete de Activa Local.')}">Consultar por WhatsApp</a>
</div></section>

<section id="negocios" style="padding-top:0"><div class="wrap">
  <h2>Negocios en Activa Local</h2>
  <p class="lead">Tocá uno para ver su página y sus productos.</p>
  <input id="q" type="search" placeholder="Buscar negocio o rubro" aria-label="Buscar negocio o rubro" autocomplete="off" />
  <div class="filters"><button class="chip on" data-cat="">Todos</button>${cats.map((c) => `<button class="chip" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
  <div class="grid">${cards}</div>
  <p id="empty" class="lead hidden">No encontramos negocios con esa búsqueda.</p>
</div></section>

<section style="padding-top:0"><div class="wrap">
  <h2>Preguntas frecuentes</h2>
  ${faq('¿Cuánto cuesta la app?', 'Descargarla y usarla como vecino es gratis. Pagás solo lo que comprás y el envío si lo pedís.')}
  ${faq('¿Cuánto cuesta para un comercio?', 'Los primeros 30 días son gratis y después el plan sale $20.000 por mes.')}
  ${faq('¿Cobran comisión por las ventas?', 'No. Activa no cobra comisión por tus ventas.')}
  ${faq('¿Qué es un Boost?', 'Es un crédito para publicar un producto como oferta del día, en la pantalla principal, durante 24 horas. Sale $1.500, o menos comprando de a 5 o de a 10.')}
  ${faq('¿Dónde funciona?', 'En la app podés elegir tu ciudad y ver sus comercios.')}
  ${faq('¿Cómo sé que el cadete es el correcto?', 'Cada pedido con envío tiene un número y un código de retiro.')}
  ${faq('¿Me pueden pedir la contraseña?', 'No. Nunca te vamos a pedir tu contraseña ni códigos por WhatsApp.')}
  <p><a href="ayuda/">Ver el Centro de Ayuda completo</a></p>
</div></section>

<section class="final" id="descargar"><div class="wrap">
  <h2>Descargá Activa Local</h2>
  <p>Tocá el botón de tu celular o escaneá el código.</p>
  ${storeButtons()}
  ${qrCodes()}
</div></section>

<footer><div class="wrap">
  <strong>Activa Local</strong><br />
  WhatsApp: <a href="${waHelp('Hola, tengo una consulta sobre Activa Local.')}">+54 9 341 738-1220</a> · Correo: <a href="mailto:admin.activavgg@gmail.com">admin.activavgg@gmail.com</a><br />
  Atención: lunes a viernes, de 8 a 18 h · Instagram: <a href="https://www.instagram.com/activa.local/">@activa.local</a>
  <div class="links"><a href="ayuda/">Ayuda</a><a href="soporte/">Soporte</a><a href="terminos/">Términos</a><a href="privacidad/">Privacidad</a><a href="eliminar-cuenta/">Eliminar cuenta</a></div>
</div></footer>

<script>
  var ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) document.documentElement.className = 'is-ios';
  else if (/Android/.test(ua)) document.documentElement.className = 'is-android';
  var norm = function (t) { return t.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase(); };
  var cat = '', q = document.getElementById('q');
  function apply() {
    var term = norm(q.value.trim()), shown = 0;
    document.querySelectorAll('.biz').forEach(function (el) {
      var ok = (!cat || el.dataset.cat === cat) && norm(el.dataset.text).indexOf(term) !== -1;
      el.classList.toggle('hidden', !ok); if (ok) shown++;
    });
    document.getElementById('empty').classList.toggle('hidden', shown > 0);
  }
  q.addEventListener('input', apply);
  document.querySelectorAll('.chip').forEach(function (b) {
    b.addEventListener('click', function () {
      cat = b.dataset.cat;
      document.querySelectorAll('.chip').forEach(function (x) { x.classList.toggle('on', x === b); });
      apply();
    });
  });
</script>
</body>
</html>`;
}

// ---- Centro de Ayuda público (/ayuda) ------------------------------------------------------------
// Sale del mismo archivo que usa la app (src/config/help-articles.json), así que se edita en un solo
// lugar. Es la URL de soporte para las tiendas y sirve también como página de eliminación de cuenta
// (ver el artículo #quiero-eliminar-mi-cuenta).
function helpPage() {
  const data = JSON.parse(readFileSync(join(__dirname, '..', 'src', 'config', 'help-articles.json'), 'utf8'));
  const support = readFileSync(join(__dirname, '..', 'src', 'config', 'support.ts'), 'utf8');
  const hours = (support.match(/SUPPORT_HOURS:[^=]*=\s*'([^']*)'/) ?? [])[1] ?? '';
  const email = (support.match(/SUPPORT_EMAIL\s*=\s*'([^']*)'/) ?? [])[1] ?? 'admin.activavgg@gmail.com';
  const phone = (support.match(/SUPPORT_WHATSAPP_NUMBER\s*=\s*'([^']*)'/) ?? [])[1] ?? '5493417381220';

  const byId = new Map(data.articles.map((a) => [a.id, a]));
  const articleHtml = (a) => `
<details class="art" id="${esc(a.id)}" data-role="${esc(a.role)}" data-text="${esc([a.title, a.answer, ...a.steps, a.note, ...a.keywords].join(' '))}">
  <summary>${esc(a.title)}</summary>
  <p class="lead">${esc(a.answer)}</p>
  <ol>${a.steps.map((st) => `<li>${esc(st)}</li>`).join('')}</ol>
  ${a.note ? `<p class="note"><strong>Si no se resuelve:</strong> ${esc(a.note)}</p>` : ''}
  ${a.related.length ? `<p class="rel">Te puede interesar: ${a.related.filter((r) => byId.has(r)).map((r) => `<a href="#${esc(r)}">${esc(byId.get(r).title)}</a>`).join(' · ')}</p>` : ''}
</details>`;

  const sections = data.categories
    .map((c) => `
<section class="cat" data-role="${esc(c.role)}">
  <h2>${esc(c.title)}</h2>
  ${data.articles.filter((a) => a.category === c.id).map(articleHtml).join('')}
</section>`)
    .join('');

  const wa = `https://wa.me/${phone}?text=${encodeURIComponent('Hola, necesito ayuda con Activa Local.')}`;
  return `<!doctype html>
<html lang="es-AR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Ayuda — Activa Local</title>
<meta name="description" content="Centro de Ayuda de Activa Local: cuenta y acceso, pedidos, envíos, plan y pagos." />
<style>
  :root { --brand: #2E5CFF; --ink: #171A24; --muted: #787D8C; --bg: #F4F5FA; --panel: #FFFFFF; --line: #E9EBF3; --green: #1FAE6E; --amberbg: #FFE7DA; --amberink: #B84B1A; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--ink); font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.55; }
  header { background: linear-gradient(135deg, #FF7A3D, #7B4FE0 55%, #2E5CFF); color: #fff; padding: 32px 20px; }
  header div, main { max-width: 760px; margin: 0 auto; }
  header h1 { margin: 0; font-size: 26px; } header p { margin: 6px 0 0; opacity: .9; font-size: 14px; }
  main { padding: 20px 20px 56px; }
  .tools { display: flex; flex-direction: column; gap: 10px; margin-bottom: 8px; }
  input[type=search] { width: 100%; padding: 12px 14px; border: 1px solid var(--line); border-radius: 12px; font-size: 15px; background: #fff; }
  .chips { display: flex; gap: 8px; flex-wrap: wrap; }
  .chip { border: 1px solid var(--line); background: #fff; padding: 7px 14px; border-radius: 999px; font-size: 13px; cursor: pointer; color: var(--ink); }
  .chip.on { background: var(--brand); border-color: var(--brand); color: #fff; }
  h2 { font-size: 16px; margin: 22px 0 8px; }
  .art { background: var(--panel); border-radius: 14px; padding: 12px 16px; margin-bottom: 8px; }
  .art summary { cursor: pointer; font-weight: 600; font-size: 15px; }
  .art .lead { margin: 10px 0 6px; font-size: 14.5px; }
  .art ol { margin: 6px 0 10px 20px; padding: 0; font-size: 14px; } .art li { margin-bottom: 4px; }
  .note { background: var(--amberbg); color: var(--amberink); padding: 10px 12px; border-radius: 10px; font-size: 13.5px; margin: 8px 0; }
  .rel { font-size: 13px; color: var(--muted); margin: 8px 0 2px; } .rel a { color: var(--brand); }
  .art:target { outline: 2px solid var(--brand); }
  .empty { display: none; text-align: center; color: var(--muted); padding: 24px 0; }
  .contact { background: var(--panel); border-radius: 14px; padding: 18px; margin-top: 24px; text-align: center; }
  .contact a.btn { display: inline-block; background: var(--green); color: #fff; padding: 12px 22px; border-radius: 12px; font-weight: 700; text-decoration: none; margin: 8px 0; }
  .contact p { margin: 4px 0; font-size: 13.5px; color: var(--muted); } .contact p a { color: var(--brand); }
  .hidden { display: none !important; }
</style>
</head>
<body>
<header><div><h1>Centro de Ayuda</h1><p>Activa Local</p></div></header>
<main>
  <div class="tools">
    <input id="q" type="search" placeholder="Buscá tu duda: contraseña, pedido, envío…" autocomplete="off" />
    <div class="chips">
      <button class="chip on" data-aud="todos">Todo</button>
      <button class="chip" data-aud="comercio">Tengo un negocio</button>
      <button class="chip" data-aud="vecino">Soy vecino</button>
    </div>
  </div>
  ${sections}
  <p class="empty" id="empty">No encontramos nada con eso. Probá con otras palabras o escribinos.</p>
  <div class="contact">
    <strong>¿Seguís con dudas?</strong>
    <p><a class="btn" href="${esc(wa)}">Hablar con una persona</a></p>
    ${hours ? `<p>Horario de atención: ${esc(hours)}</p>` : ''}
    <p>Correo: <a href="mailto:${esc(email)}">${esc(email)}</a></p>
    <p>Nunca te vamos a pedir tu contraseña ni códigos por WhatsApp.</p>
  </div>
</main>
<script>
  var norm = function (t) { return t.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ\\s]/g, ' ').replace(/\\s+/g, ' ').trim(); };
  var aud = 'todos', q = document.getElementById('q');
  function apply() {
    var tokens = norm(q.value).split(' ').filter(Boolean), shown = 0;
    document.querySelectorAll('.art').forEach(function (el) {
      var roleOk = aud === 'todos' || el.dataset.role === 'todos' || el.dataset.role === aud;
      var text = norm(el.dataset.text), textOk = tokens.every(function (t) { return text.indexOf(t) !== -1; });
      var ok = roleOk && textOk; el.classList.toggle('hidden', !ok); if (ok) shown++;
    });
    document.querySelectorAll('.cat').forEach(function (c) { c.classList.toggle('hidden', !c.querySelector('.art:not(.hidden)')); });
    document.getElementById('empty').style.display = shown ? 'none' : 'block';
  }
  q.addEventListener('input', apply);
  document.querySelectorAll('.chip').forEach(function (b) {
    b.addEventListener('click', function () {
      aud = b.dataset.aud;
      document.querySelectorAll('.chip').forEach(function (x) { x.classList.toggle('on', x === b); });
      apply();
    });
  });
  if (location.hash) { var t = document.getElementById(location.hash.slice(1)); if (t && t.tagName === 'DETAILS') t.open = true; }
  window.addEventListener('hashchange', function () { var t = document.getElementById(location.hash.slice(1)); if (t && t.tagName === 'DETAILS') t.open = true; });
</script>
</body>
</html>`;
}

async function main() {
  // npm run generate:web -- --only-help   →  solo regenera /ayuda (no toca las páginas de negocios)
  const helpSource = join(__dirname, '..', 'src', 'config', 'help-articles.json');
  const withHelp = existsSync(helpSource) && !process.argv.includes('--businesses-only');
  if (process.argv.includes('--only-help')) {
    mkdirSync(join(outDir, 'ayuda'), { recursive: true });
    writeFileSync(join(outDir, 'ayuda', 'index.html'), helpPage());
    console.log(`Página de ayuda generada en ${join(outDir, 'ayuda')}`);
    return;
  }
  const { data: businesses, error } = await supabase
    .from('businesses')
    .select('*, products(*)')
    .eq('status', 'activo')
    .eq('is_deleted', false);
  if (error) {
    console.error('Error al leer negocios:', error.message);
    process.exit(1);
  }

  if (!businesses || businesses.length === 0) {
    console.error('La base no devolvió ningún negocio activo: se frena sin tocar nada.');
    process.exit(1);
  }

  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'index.html'), indexPage(businesses));
  writeFileSync(join(outDir, '.nojekyll'), '');

  for (const biz of businesses) {
    const bizDir = join(outDir, 'negocio', biz.id);
    mkdirSync(bizDir, { recursive: true });
    writeFileSync(join(bizDir, 'index.html'), businessPage(biz, [...(biz.products ?? [])].sort((a, b) => (a.sort_order ?? 1e9) - (b.sort_order ?? 1e9))));
  }

  // Se borran las páginas de negocios que ya no están activos (eliminados o suspendidos): si no,
  // seguirían públicas aunque el negocio ya no exista en la app.
  const activeIds = new Set(businesses.map((b) => b.id));
  const negociosDir = join(outDir, 'negocio');
  let removed = 0;
  if (existsSync(negociosDir)) {
    const stale = readdirSync(negociosDir).filter((dir) => !activeIds.has(dir));
    // Freno de seguridad: si de golpe habría que borrar muchas páginas, algo anda mal (por ejemplo, la base
    // devolvió una lista incompleta). No se borra nada y la ejecución falla.
    if (stale.length > 10 && !process.argv.includes('--allow-mass-delete')) {
      console.error(`Se iban a borrar ${stale.length} páginas de golpe: se frena por seguridad.`);
      process.exit(1);
    }
    for (const dir of stale) {
      rmSync(join(negociosDir, dir), { recursive: true, force: true });
      removed++;
    }
  }

  if (withHelp) {
    mkdirSync(join(outDir, 'ayuda'), { recursive: true });
    writeFileSync(join(outDir, 'ayuda', 'index.html'), helpPage());
  }
  console.log(`Generadas ${businesses.length} páginas de negocio (${removed} páginas de negocios inactivos borradas)${withHelp ? ' y la página de ayuda' : ''} en ${outDir}`);
}

main();
