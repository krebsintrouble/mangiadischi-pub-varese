/* =========================================================================
   Site lock (Cloudflare Pages Function, runs before every request)

   While the pub is in development, visitors only see a splash page
   ("Serving you soon.") with the spinning-vinyl animation. Admins log in at
   /__admin with the credentials stored as Cloudflare Pages secrets:

     ADMIN_USER      login name
     ADMIN_PASSWORD  password (changing it logs everyone out)
     SITE_LOCK       optional; set to "off" to open the site to everyone

   Dashboard: Workers & Pages → mangiadischi-pub-varese → Settings →
   Variables and Secrets (Production) → add them as "Secret", then redeploy.
   Without ADMIN_USER/ADMIN_PASSWORD nobody can log in (the lock stays closed).
   ========================================================================= */

const COOKIE = 'md_admin';
const SESSION_DAYS = 30;

/* Files the splash page itself needs (and link previews), always public. */
const PUBLIC_PREFIXES = ['/assets/fonts/'];
const PUBLIC_FILES = new Set([
  '/favicon.ico',
  '/robots.txt',
  '/assets/images/logo-wordmark.png',
  '/assets/images/vinyl-320.webp',
  '/assets/images/og-image.jpg',
  '/assets/images/icon-192.png',
  '/assets/images/apple-touch-icon.png'
]);

const enc = new TextEncoder();

async function hmac(key, msg) {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', k, enc.encode(msg));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/* constant-time string compare via HMAC of both sides */
async function same(a, b, key) {
  const [x, y] = await Promise.all([hmac(key, 'cmp:' + a), hmac(key, 'cmp:' + b)]);
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.min(x.length, y.length); i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0;
}

function signingKey(env) {
  return 'md-lock|' + env.ADMIN_USER + '|' + env.ADMIN_PASSWORD;
}

async function makeSession(env) {
  const exp = Date.now() + SESSION_DAYS * 864e5;
  return exp + '.' + (await hmac(signingKey(env), 'session:' + exp));
}

async function validSession(request, env) {
  if (!env.ADMIN_USER || !env.ADMIN_PASSWORD) return false;
  const m = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)md_admin=([^;]+)/);
  if (!m) return false;
  const [exp, sig] = m[1].split('.');
  if (!exp || !sig || +exp < Date.now()) return false;
  return same(sig, await hmac(signingKey(env), 'session:' + exp), signingKey(env));
}

function safeNext(v) {
  return typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') && !v.startsWith('/__admin') ? v : '/';
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ---------------- Pages ---------------- */

const STYLE = `
@font-face{font-family:"Playfair Display";src:url(/assets/fonts/playfair-display-latin.woff2) format("woff2");font-weight:400 900;font-display:swap}
@font-face{font-family:"Mulish";src:url(/assets/fonts/mulish-latin.woff2) format("woff2");font-weight:200 1000;font-display:swap}
@font-face{font-family:"Red Hat Mono";src:url(/assets/fonts/red-hat-mono-latin.woff2) format("woff2");font-weight:300 700;font-display:swap}
*{box-sizing:border-box}
html,body{margin:0;height:100%}
body{min-height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;
  background:radial-gradient(120% 80% at 50% 40%,#1c1b1b 0%,#0e0e0e 60%,#080808 100%);
  color:#F4F0EF;font-family:Mulish,system-ui,sans-serif;text-align:center;padding:32px 20px;overflow-x:hidden}
.stage{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(22px,4vh,36px);width:100%}
.logo{width:min(440px,78vw);height:auto;opacity:0;transform:translateY(14px) scale(.96);
  animation:pop 900ms cubic-bezier(.22,1.3,.36,1) 150ms forwards;filter:drop-shadow(0 10px 30px rgba(0,0,0,.6))}
.disc{position:relative;width:clamp(120px,22vh,170px);aspect-ratio:1;opacity:0;transform:scale(.6) rotate(-40deg);
  animation:drop 1000ms cubic-bezier(.22,1.25,.36,1) 420ms forwards}
.disc img{width:100%;height:100%;display:block;border-radius:50%;animation:spin 1.8s linear infinite;
  box-shadow:0 20px 50px rgba(0,0,0,.65),0 0 0 1px rgba(255,255,255,.05)}
.disc::after{content:"";position:absolute;inset:-14px;border-radius:50%;border:1px solid rgba(244,240,239,.08);
  animation:ring 2.4s ease-out 1.4s infinite}
h1{margin:0;display:grid;font-family:"Playfair Display",Georgia,serif;font-weight:700;font-size:clamp(34px,7vw,64px);
  line-height:1.02;letter-spacing:-.02em;opacity:0;transform:translateY(16px);animation:rise 900ms cubic-bezier(.22,.8,.26,1) 800ms forwards}
.sub{margin:0;font-family:"Red Hat Mono",monospace;font-size:11.5px;letter-spacing:.28em;text-transform:uppercase;color:#B9B3B1;
  opacity:0;animation:rise 900ms cubic-bezier(.22,.8,.26,1) 1000ms forwards;line-height:2}
.ig{color:#F4F0EF;text-decoration:none;border-bottom:1px solid rgba(244,240,239,.35)}
.ig:hover{border-color:#F4F0EF}
.admin{color:#6f6a69;text-decoration:underline;text-underline-offset:3px;padding:6px 4px}
.admin:hover,.admin:focus-visible{color:#F4F0EF}
form{display:grid;gap:12px;width:min(340px,88vw);margin-top:4px;opacity:0;animation:rise 800ms cubic-bezier(.22,.8,.26,1) 600ms forwards}
label{display:grid;gap:6px;text-align:left;font-family:"Red Hat Mono",monospace;font-size:10.5px;letter-spacing:.22em;text-transform:uppercase;color:#B9B3B1}
input{font:inherit;font-family:Mulish,system-ui,sans-serif;font-size:16px;letter-spacing:0;text-transform:none;color:#F4F0EF;
  background:#1C1B1B;border:1px solid #3a3838;border-radius:12px;padding:13px 14px;outline:none}
input:focus{border-color:#F4F0EF}
button{margin-top:6px;font:inherit;font-size:12.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;
  padding:15px;border-radius:9999px;border:0;background:#F4F0EF;color:#141313;cursor:pointer}
button:active{transform:scale(.98)}
.err{margin:0;color:#E8A39B;font-size:14px}
.back{font-family:"Red Hat Mono",monospace;font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:#8a8483;text-decoration:none}
.back:hover{color:#F4F0EF}
.small-logo{width:min(260px,62vw)}
.tl{grid-area:1/1;text-wrap:balance;opacity:0;animation:tl 9s cubic-bezier(.22,.8,.26,1) infinite}
.tl-it{animation-delay:4.5s}
@keyframes tl{0%{opacity:0;transform:translateY(14px);filter:blur(6px)}7%,43%{opacity:1;transform:none;filter:blur(0)}50%,100%{opacity:0;transform:translateY(-12px);filter:blur(6px)}}
.foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px 18px;width:100%;font-family:"Red Hat Mono",monospace;font-size:10.5px;letter-spacing:.18em;text-transform:uppercase;color:#6f6a69;opacity:0;animation:rise 900ms cubic-bezier(.22,.8,.26,1) 1200ms forwards}
.foot p{margin:0}
@keyframes pop{to{opacity:1;transform:none}}
@keyframes drop{to{opacity:1;transform:none}}
@keyframes rise{to{opacity:1;transform:none}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes ring{0%{transform:scale(.92);opacity:.9}100%{transform:scale(1.35);opacity:0}}
@media (prefers-reduced-motion:reduce){*{animation-duration:1ms!important;animation-delay:0s!important}.tl{animation:tlr 9s steps(1) infinite!important;transform:none!important;filter:none!important}.tl-it{animation-delay:4.5s!important}@keyframes tlr{0%{opacity:1}50%{opacity:0}}.disc img{animation:spin 6s linear infinite!important}}
`;

function head(title, extra = '') {
  return `<!doctype html><html lang="it"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="robots" content="noindex">
<meta name="theme-color" content="#0e0e0e">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="apple-touch-icon" href="/assets/images/apple-touch-icon.png">
<link rel="preload" href="/assets/fonts/playfair-display-latin.woff2" as="font" type="font/woff2" crossorigin>
${extra}<style>${STYLE}</style></head>`;
}

function splash(next) {
  const og = `<meta name="description" content="Mangiadischi Pub Varese — Serving you soon. Via Felice Cavallotti, 4, Varese.">
<meta property="og:type" content="website">
<meta property="og:title" content="Mangiadischi Pub Varese — Serving you soon.">
<meta property="og:description" content="Vinyl, rock and Italian cooking in Varese. Apriamo a breve · Opening soon.">
<meta property="og:image" content="https://mangiadischi.party/assets/images/og-image.jpg">
<meta name="twitter:card" content="summary_large_image">
`;
  return head('Mangiadischi Pub Varese — Serving you soon.', og) + `<body>
<main class="stage">
  <img class="logo" src="/assets/images/logo-wordmark.png" alt="Mangiadischi Pub" width="1000" height="424">
  <div class="disc" aria-hidden="true"><img src="/assets/images/vinyl-320.webp" alt="" width="160" height="160"></div>
  <h1 aria-label="Serving you soon. Presto al vostro servizio."><span class="tl tl-en" lang="en" aria-hidden="true">Serving you soon.</span><span class="tl tl-it" aria-hidden="true">Presto al vostro servizio.</span></h1>
  <p class="sub">Via Felice Cavallotti, 4 · Varese<br>
  <a class="ig" href="https://instagram.com/mangiadischi_pub_varese" target="_blank" rel="noopener">@mangiadischi_pub_varese</a></p>
</main>
<footer class="foot">
  <p>© 2026 Mangiadischi Pub Varese · Tutti i diritti riservati · All rights reserved</p>
  <a class="admin" href="/__admin?next=${encodeURIComponent(next)}">Admin</a>
</footer>
</body></html>`;
}

function loginPage(next, error, configured) {
  const msg = !configured
    ? '<p class="err">Login non ancora configurato. / Login not configured yet.</p>'
    : error ? '<p class="err">Credenziali non valide. / Wrong credentials.</p>' : '';
  return head('Admin — Mangiadischi Pub Varese') + `<body>
<main class="stage">
  <img class="logo small-logo" src="/assets/images/logo-wordmark.png" alt="Mangiadischi Pub" width="1000" height="424">
  <form method="post" action="/__admin" autocomplete="on">
    <input type="hidden" name="next" value="${esc(next)}">
    <label>Utente · User<input name="user" autocomplete="username" required autofocus></label>
    <label>Password<input name="password" type="password" autocomplete="current-password" required></label>
    ${msg}
    <button type="submit">Entra · Log in</button>
  </form>
  <a class="back" href="/">← Indietro · Back</a>
</main>
</body></html>`;
}

function html(body, status = 200, headers = {}) {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
      'X-Frame-Options': 'DENY',
      ...headers
    }
  });
}

/* ---------------- Handler ---------------- */

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  const path = url.pathname;

  if (String(env.SITE_LOCK || '').toLowerCase() === 'off') return next();

  const configured = !!(env.ADMIN_USER && env.ADMIN_PASSWORD);

  /* login / logout */
  if (path === '/__admin/logout') {
    return new Response(null, {
      status: 303,
      headers: { Location: '/', 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`, 'Cache-Control': 'no-store' }
    });
  }
  if (path === '/__admin') {
    if (request.method === 'POST') {
      const form = await request.formData();
      const nxt = safeNext(form.get('next'));
      if (configured) {
        const key = signingKey(env);
        const okUser = await same(String(form.get('user') || ''), env.ADMIN_USER, key);
        const okPass = await same(String(form.get('password') || ''), env.ADMIN_PASSWORD, key);
        if (okUser && okPass) {
          return new Response(null, {
            status: 303,
            headers: {
              Location: nxt,
              'Set-Cookie': `${COOKIE}=${await makeSession(env)}; Path=/; Max-Age=${SESSION_DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`,
              'Cache-Control': 'no-store'
            }
          });
        }
      }
      await new Promise(r => setTimeout(r, 700)); /* slow down guessing */
      return html(loginPage(nxt, true, configured), 401);
    }
    if (await validSession(request, env)) {
      return new Response(null, { status: 303, headers: { Location: safeNext(url.searchParams.get('next')), 'Cache-Control': 'no-store' } });
    }
    return html(loginPage(safeNext(url.searchParams.get('next')), false, configured));
  }

  /* splash assets stay public */
  if (PUBLIC_FILES.has(path) || PUBLIC_PREFIXES.some(p => path.startsWith(p))) return next();

  if (await validSession(request, env)) {
    const res = await next();
    /* logged-in pages must never be cached by shared caches */
    const out = new Response(res.body, res);
    out.headers.set('Cache-Control', out.headers.get('Cache-Control') && /max-age=31536000/.test(out.headers.get('Cache-Control'))
      ? out.headers.get('Cache-Control') : 'private, no-cache');
    return out;
  }

  /* locked: page requests get the splash (503 = temporary, search engines come back later) */
  const accept = request.headers.get('Accept') || '';
  const isPage = request.method === 'GET' && (accept.includes('text/html') || !/\.[a-z0-9]{2,5}$/i.test(path));
  if (isPage) return html(splash(path + url.search), 503, { 'Retry-After': '86400' });
  return new Response('Locked', { status: 403, headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain' } });
}
