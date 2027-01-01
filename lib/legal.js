// Legal texts. Each section is [heading, paragraphs]. Keep them in step with what the code really does.
const P = "[PENDIENTE DE CONFIRMAR]";

// Everything the app stores in the browser: [name, type, purpose, duration]
export const STORAGE = [
  ["migros_session", "Cookie", "Keeps you signed in", "30 days"],
  ["migros_password_change", "Cookie", "Lets you replace a temporary password", "1 hour"],
  ["migros_prefs", "Local storage", "Theme, density and motion preferences", "Until you clear it"],
  ["migros_ls_seen", "Local or session storage", "Avoids repeating the loading screen", "Session, or until you clear it"],
  ["migros_rush_runs", "Local storage", "Your best Bramble Rush scores, on this device only", "Until you clear it"],
  ["migros_cookie_notice", "Local storage", "Remembers that you closed the cookie notice", "Until you clear it"],
];

export const PAGES = {
  privacy: { title: "Privacy Policy", sections: [
    ["Who is responsible", [`Data controller: ${P}. Contact for privacy requests: ${P}.`]],
    ["Data we process", [
      "Account: Roblox ID and username, a hashed password, verification codes and account dates. We never ask for your Roblox password.",
      "Activity: job applications and answers, leave (LOA) requests, session sign-ups, account settings (including your Discord ID if you add it), notice acknowledgements, and staff records such as roles, blacklist entries and activity logs.",
    ]],
    ["What we use it for", ["To verify account ownership, run sign-in and permissions, handle applications, leave and sessions, and keep the platform secure.", `Legal basis for each purpose: ${P}.`]],
    ["Services involved", [
      "Supabase stores the platform database and Vercel hosts the site. Roblox provides profile, group and avatar data.",
      "Fonts load from Google Fonts and images may load from Roblox servers, so those providers receive your IP address. If you add a Discord ID, it can be used to send you session reminders on Discord.",
      `Processing agreements and international transfers: ${P}.`,
    ]],
    ["Retention", [`Retention periods: ${P}.`]],
    ["Your rights", [`Depending on the law that applies to you, you can ask to access, correct, delete, restrict or export your data, or object to its use, and complain to a data protection authority. How to send a request: ${P}.`, `Use by minors, minimum age and parental consent: ${P}.`]],
  ] },
  terms: { title: "Terms & Conditions", sections: [
    ["The service", ["Migros Gateway is the website of a Roblox shopping community: accounts, job applications, sessions and staff tools. It is not affiliated with Roblox Corporation, Migros Corporation SA or any real retail company."]],
    ["Your account", ["You verify ownership of your Roblox account with words placed in your public bio. Keep your password private and use only your own account."]],
    ["Acceptable use", ["Do not impersonate others, submit false information, try to access areas you have no permission for, or disrupt the platform. Roblox's Terms of Use also apply."]],
    ["Moderation and availability", ["Staff may review applications and restrict access, including by blacklisting. The site may change or be unavailable, for example during maintenance."]],
    ["Operator, liability and applicable law", [`Operator: ${P}. Limitation of liability: ${P}. Applicable law and jurisdiction: ${P}.`]],
  ] },
  cookies: { title: "Cookie Policy", sections: [
    ["What we use", ["Migros Gateway does not use analytics or advertising cookies. It uses sign-in cookies and browser storage for features you use, listed below."]],
    ["Your choices", ["There are no optional cookies to accept or reject. You can delete stored data in your browser settings; deleting the sign-in cookie signs you out."]],
    ["Third parties", ["Google Fonts and Roblox image servers receive your IP address when your browser loads their files. If optional technologies are added later, we will ask for your consent first."]],
  ] },
  notice: { title: "Legal Notice", sections: [
    ["Site owner", [`Name or entity: ${P}. Address: ${P}. Contact: ${P}. Registration or tax details, if any: ${P}.`]],
    ["About this site", ["A community project for a Roblox group. It is not affiliated with, endorsed by, or connected to Roblox Corporation, Migros Corporation SA or any real retail company."]],
    ["Content and trademarks", [`Third-party names and marks belong to their owners. Ownership and reuse of site content: ${P}.`]],
  ] },
};

export const LEGAL_LINKS = Object.entries(PAGES).map(([slug, p]) => ({ slug, title: p.title }));
