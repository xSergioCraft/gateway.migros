import "./globals.css";
import "./home.css";
import "./loading.css";
import { SiteProvider } from "@/components/SiteShell";
import SiteFooter from "@/components/SiteFooter";
import CookieNotice from "@/components/CookieNotice";
import { Snowfall } from "@/components/Snowfall";
import LoadingScreen from "@/components/loading/LoadingScreen";
import { getLoadingScreenConfig } from "@/lib/loadingScreenServer";
import { SEEN_KEY } from "@/lib/loadingScreen";

export const metadata = {
  title: "Migros Corporation Gateway ",
  description: "Migros Corporation official website ",
};

// The loading screen settings come from the database (staff edit them in the
// staff panel), so the root layout is rendered per request. The read itself is
// cached for a minute and flushed the moment staff press Save.
export const dynamic = "force-dynamic";

// Runs before anything paints. Decides if this visit gets the loading screen
// (based on the "how often" setting) and marks <html data-ls="on|skip"> so the
// overlay is either already covering the page or never shows. Add
// ?loadingscreen=1 to any URL to force it (handy for testing).
// The only values interpolated here are an enum and numbers, never free text.
function loaderScript(ls) {
  const key = JSON.stringify(SEEN_KEY);
  const freq = JSON.stringify(ls.frequency);
  const failsafe = Math.round((ls.maxSeconds + 5) * 1000);
  return (
    `(function(){var d=document.documentElement;try{` +
    `var f=${freq},k=${key},on=${ls.enabled ? "true" : "false"},show=on,` +
    `force=/[?&]loadingscreen=1(&|$)/.test(location.search);` +
    `if(on&&!force){` +
    `if(f==="session"){if(sessionStorage.getItem(k))show=false;else sessionStorage.setItem(k,"1")}` +
    `else if(f==="daily"){var t=new Date().toDateString();if(localStorage.getItem(k)===t)show=false;else localStorage.setItem(k,t)}}` +
    `d.dataset.ls=show?"on":"skip";` +
    `if(show)setTimeout(function(){if(d.dataset.ls==="on")d.dataset.ls="done"},${failsafe});` +
    `}catch(e){d.dataset.ls="skip"}})();`
  );
}

export default async function RootLayout({ children }) {
  const ls = await getLoadingScreenConfig();

  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var s=JSON.parse(localStorage.getItem("migros_prefs")||"{}"),d=document.documentElement;if(s.theme)d.dataset.theme=s.theme;if(s.density)d.dataset.density=s.density;d.dataset.motion=s.reduceMotion?"reduced":"full"}catch(e){}`,
          }}
        />
        <script dangerouslySetInnerHTML={{ __html: loaderScript(ls) }} />
        {/* Without JavaScript the loading screen could never close, so it is not shown. */}
        <noscript>
          <style>{`.ls-root{display:none!important}html[data-ls]{overflow:auto!important}`}</style>
        </noscript>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700;800&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <SiteProvider overlay={ls.enabled ? <LoadingScreen config={ls} /> : null}>
          {children}
          <SiteFooter />
        </SiteProvider>
        <CookieNotice />
        {ls.winterTheme && <Snowfall className="site-winter-overlay" />}
      </body>
    </html>
  );
}