
// Legal texts. Each section is [heading, paragraphs].
// Keep them in step with what the code really does.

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
  privacy: {
    title: "Privacy Policy",
    sections: [
      [
        "Who is responsible",
        [
          "Migros Gateway is managed by the Ownership Team of Migros Corporation, a Roblox Shopping Community.",
          "For privacy-related questions or requests, contact ownership@migros-gateway.store."
        ]
      ],
      [
        "Data we process",
        [
          "Account: Roblox ID and username, a Gateway password, verification information and account dates. We never ask for or store your Roblox password.",
          "Activity: job applications and answers, leave (LOA) requests, session sign-ups, account settings, Discord ID if provided, notice acknowledgements, and staff records such as roles, blacklist entries and activity logs."
        ]
      ],
      [
        "What we use it for",
        [
          "We use information to verify Roblox account ownership, provide account sign-in, manage permissions, handle applications, leave requests and sessions, and maintain the security and operation of Migros Gateway.",
          "Information is processed only for purposes connected to operating and maintaining the platform and its community services."
        ]
      ],
      [
        "Services involved",
        [
          "Supabase is used to store the platform database and Vercel is used to host the website. Roblox provides profile, group and avatar information.",
          "Google Fonts may receive your IP address when fonts are loaded. Roblox servers may receive your IP address when images or other resources are loaded from their services.",
          "If you provide a Discord ID, it may be used for community-related features, including session reminders where available."
        ]
      ],
      [
        "Retention",
        [
          "Account and activity information is retained for the operation, security and administration of Migros Gateway.",
          "You may request account deletion using the privacy contact address. Certain information may need to be retained where necessary for security, moderation or legitimate operational records."
        ]
      ],
      [
        "Your rights",
        [
          "Depending on the laws that apply to you, you may have the right to request access to, correction of or deletion of your personal information, restriction of processing, data portability or objection to certain processing. You may also have the right to complain to a relevant data protection authority.",
          "To submit a privacy request, contact ownership@migros-gateway.store.",
          "Migros Gateway does not currently impose a minimum age for creating an account. Users must be over 13 years old to apply for a staff rank. Minors may use the platform, subject to applicable laws and requirements."
        ]
      ]
    ]
  },

  terms: {
    title: "Terms & Conditions",
    sections: [
      [
        "The service",
        [
          "Migros Gateway is the official web platform for Migros Corporation, a Roblox Shopping Community. It provides account management, job applications, sessions, staff tools and other community services.",
          "Migros Corporation is a Roblox Shopping Community and is not affiliated with, endorsed by, or connected to Migros Corporation SA or any real retail company."
        ]
      ],
      [
        "Your account",
        [
          "You verify ownership of your Roblox account by placing a temporary verification code in your public Roblox biography.",
          "Your Gateway account uses its own password. Never share your password with other people. We never ask for your Roblox password.",
          "You must use your own Roblox account and provide accurate information."
        ]
      ],
      [
        "Acceptable use",
        [
          "Do not impersonate others, submit false information, attempt to access areas for which you do not have permission, interfere with the platform or misuse its features.",
          "Roblox's Terms of Use also apply to your use of Roblox and its services."
        ]
      ],
      [
        "Moderation and availability",
        [
          "The Ownership Team and authorised staff may review applications, manage permissions and restrict access to Migros Gateway when necessary, including through blacklisting.",
          "The platform may be updated, modified, temporarily unavailable or discontinued, for example during maintenance or technical problems."
        ]
      ],
      [
        "Operator, liability and applicable law",
        [
          "Migros Gateway is managed by the Ownership Team of Migros Corporation, a Roblox Shopping Community. The Ownership Team consists of the Founder, Chairman and Vice Chairmen.",
          "The platform is provided as a community service. We aim to maintain its availability and security but cannot guarantee uninterrupted or error-free operation.",
          "These terms are subject to applicable laws. Nothing in these terms excludes rights or protections that cannot legally be excluded."
        ]
      ]
    ]
  },

  cookies: {
    title: "Cookie Policy",
    sections: [
      [
        "What we use",
        [
          "Migros Gateway uses cookies and browser storage to provide essential website functionality, maintain sign-in sessions, remember preferences and support features you use.",
          "The platform does not currently use analytics or advertising cookies.",
          "The browser storage items used by the platform are listed in the storage information provided on this page."
        ]
      ],
      [
        "Your choices",
        [
          "You can delete cookies and browser storage through your browser settings.",
          "Deleting the sign-in cookie will sign you out of Migros Gateway. Deleting preferences or game data may reset the corresponding settings or scores.",
          "The cookie notice remembers that it has been closed. This does not mean that you have accepted optional cookies."
        ]
      ],
      [
        "Third parties",
        [
          "Google Fonts and Roblox servers may receive your IP address when your browser loads fonts, images or other resources from their services.",
          "If optional cookies or tracking technologies are introduced in the future, this policy will be updated and any legally required consent will be requested before they are used."
        ]
      ]
    ]
  },

  notice: {
    title: "Legal Notice",
    sections: [
      [
        "Site owner",
        [
          "Project: Migros Gateway.",
          "Managed by: The Ownership Team of Migros Corporation, a Roblox Shopping Community.",
          "Contact: ownership@migros-gateway.store.",
          "Migros Corporation is a Roblox community project and is not represented as a registered retail company or legal entity."
        ]
      ],
      [
        "About this site",
        [
          "Migros Gateway is a community project for Migros Corporation, a Roblox Shopping Community.",
          "Migros Corporation is not affiliated with, endorsed by, or connected to Roblox Corporation, Migros Corporation SA or any real retail company."
        ]
      ],
      [
        "Content and trademarks",
        [
          "Third-party names, trademarks, logos and other protected materials belong to their respective owners.",
          "Website content, designs and original materials created for Migros Gateway are managed by the project team. Their use or reproduction requires appropriate authorisation, unless otherwise permitted by law."
        ]
      ]
    ]
  }
};

export const LEGAL_LINKS = Object.entries(PAGES).map(([slug, p]) => ({
  slug,
  title: p.title
}));
