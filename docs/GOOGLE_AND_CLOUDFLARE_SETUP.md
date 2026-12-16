# Google sign-in and Cloudflare protection

Put every value in `.env` on your computer and in your hosting settings, then restart or redeploy. Names that start with `NEXT_PUBLIC_` are visible to visitors; the others are secret.

## 1. Google sign-in for sellers (through Supabase)
1. **Supabase** -> Authentication -> Providers -> Google. Copy the **Callback URL** shown there (`https://<project>.supabase.co/auth/v1/callback`).
2. **Google** -> https://console.cloud.google.com/auth/clients -> create a client, type **Web application**. Paste that callback URL under *Authorized redirect URIs*. Add your site under *Authorized JavaScript origins*. Under *Audience*, publish the app, or only test users can sign in.
3. Back in **Supabase** -> Google: paste the client ID and client secret, and turn the provider on.
4. **Supabase** -> Authentication -> URL Configuration -> Redirect URLs, add both:
   - `http://localhost:3000/api/seller/google/callback`
   - `https://YOUR-DOMAIN/api/seller/google/callback`
5. **Supabase** -> Project Settings -> API Keys: copy the publishable (or `anon`) key. Never use the `service_role` or secret key here.
```
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable or anon key>
NEXT_PUBLIC_SITE_URL=https://YOUR-DOMAIN
```
The Google button appears once the first two are set. Accounts with two-step sign-in must still use their password and code.

## 2. Cloudflare Turnstile (stops bots on the sign-in forms)
Cloudflare -> Turnstile -> Add widget, mode **Managed**, with your domain (and `localhost` for testing).
```
NEXT_PUBLIC_TURNSTILE_SITE_KEY=<site key>
TURNSTILE_SECRET_KEY=<secret key>
```
It protects seller sign-in, sign-up, forgot password, admin sign-in and the contact form. It is on only when both keys are set. The contact form stays closed on the live site until they are.
Locked out because of a wrong key? Remove both keys from the hosting settings and redeploy.

## 3. Cloudflare in front of the whole site (firewall and DDoS protection)
1. Add your domain to Cloudflare and switch the name servers at your registrar.
2. DNS: the record of your site must be **Proxied** (orange cloud).
3. SSL/TLS: mode **Full (strict)**. Never "Flexible": it causes endless redirects and sends data unencrypted to your host.
4. Security -> turn on the managed WAF rules that your Cloudflare plan offers.
5. **Needed, or all visitors share one attempt limit:** Rules -> Transform Rules -> Modify request header. For all requests set the header `X-Origin-Secret` to a long random text, and put the same text here:
```
CLOUDFLARE_ORIGIN_SECRET=<the same long random text>
```
6. Do not cache `/api/*`, `/seller*` or `/control*`. Do not put bot challenges on `/api/webhooks/*`, `/api/v1/*` or `/api/cron/*`: Razorpay, couriers and your sellers' systems call these, and they are not browsers.
