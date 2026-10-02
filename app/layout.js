import "./globals.css";
import { SiteProvider } from "@/components/SiteShell";

export const metadata = {
  title: "Migros Corporation — Careers Gateway",
  description: "Public Affairs applications for Migros Corporation",
};

export default function RootLayout({ children }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var s=JSON.parse(localStorage.getItem("migros_prefs")||"{}"),d=document.documentElement;if(s.theme)d.dataset.theme=s.theme;if(s.density)d.dataset.density=s.density;d.dataset.motion=s.reduceMotion?"reduced":"full"}catch(e){}`,
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700;800&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <SiteProvider>{children}</SiteProvider>
      </body>
    </html>
  );
}
