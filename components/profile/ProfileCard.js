"use client";

import { PRESENCE_LABEL, badgeIsImage, formatMemberSince, initialsOf } from "@/lib/profile";

// Presence dot (online / away / do-not-disturb / offline) in Discord's style.
export function StatusDot({ presence, size = 14 }) {
  if (!presence) return null;
  return (
    <span
      className={"pf-dot pf-dot-" + presence}
      style={{ width: size, height: size }}
      title={PRESENCE_LABEL[presence]}
      role="img"
      aria-label={PRESENCE_LABEL[presence]}
    />
  );
}

export function UserAvatar({ src, name, size = 40, presence = null, ring = false, accent }) {
  return (
    <span
      className={"pf-avatar" + (ring ? " pf-avatar-ring" : "")}
      style={{ width: size, height: size, ...(accent ? { "--pf-accent": accent } : null) }}
    >
      {src ? <img src={src} alt="" /> : <span className="pf-avatar-fallback" style={{ fontSize: size * 0.42 }}>{initialsOf(name)}</span>}
      {presence && <StatusDot presence={presence} size={Math.max(10, Math.round(size * 0.26))} />}
    </span>
  );
}

// One badge. `display` decides what shows: the icon, the text tag, or both.
export function BadgeChip({ badge }) {
  const hasIcon = !!badge.icon;
  // An "icon only" badge with no icon would be invisible, so it falls back to its tag.
  const display = badge.display === "icon" && !hasIcon ? "tag" : badge.display === "tag" || !hasIcon ? "tag" : badge.display;
  const showIcon = display !== "tag" && hasIcon;
  const showTag = display !== "icon";
  const label = badge.description ? `${badge.name} — ${badge.description}` : badge.name;

  return (
    <span className={"pf-badge pf-badge-" + (showTag ? (showIcon ? "both" : "tag") : "icon")} style={{ "--b": badge.color || "#E2A63B" }} title={label}>
      {showIcon && (badgeIsImage(badge.icon) ? <img className="pf-badge-img" src={badge.icon} alt="" /> : <span className="pf-badge-emoji" aria-hidden="true">{badge.icon}</span>)}
      {showTag && <span className="pf-badge-name">{badge.name}</span>}
      {!showTag && <span className="pf-sr">{badge.name}</span>}
    </span>
  );
}

export function BadgeRow({ badges }) {
  if (!badges?.length) return null;
  return (
    <div className="pf-badges">
      {badges.map((b) => <BadgeChip key={b.id || b.slug} badge={b} />)}
    </div>
  );
}

// The Discord-style profile card. `variant="compact"` is the small version
// used in the account dropdown; "full" is the profile page / preview.
export function ProfileCard({ card, variant = "full", children }) {
  const compact = variant === "compact";
  const name = card.displayName || card.username;

  return (
    <article className={"pf-card" + (compact ? " pf-card-compact" : "")} style={{ "--pf-accent": card.accentColor }}>
      <div className="pf-banner" style={{ background: card.bannerColor }}>
        {card.bannerUrl && <img src={card.bannerUrl} alt="" />}
      </div>

      <div className="pf-top">
        <UserAvatar src={card.avatarUrl} name={name} size={compact ? 58 : 84} presence={card.presence} ring accent={card.accentColor} />
      </div>

      <div className="pf-body">
        <div className="pf-namerow">
          <h3 className="pf-name">{name}</h3>
          {card.pronouns && <span className="pf-pronouns">{card.pronouns}</span>}
        </div>
        <div className="pf-handle">
          @{card.username}
          {card.presence && <span className="pf-presence-label"> · {PRESENCE_LABEL[card.presence]}</span>}
        </div>

        <BadgeRow badges={card.badges} />

        {card.customStatus && (card.customStatus.text || card.customStatus.emoji) && (
          <div className="pf-custom-status">
            {card.customStatus.emoji && <span className="pf-status-emoji">{card.customStatus.emoji}</span>}
            {card.customStatus.text && <span>{card.customStatus.text}</span>}
          </div>
        )}

        {compact ? (
          card.role && <span className="pf-role pf-role-solo"><i />{card.role}</span>
        ) : (
          <div className="pf-sections">
            <section>
              <h4>About me</h4>
              {card.bio ? <p className="pf-bio">{card.bio}</p> : <p className="pf-empty">Nothing here yet.</p>}
            </section>

            {(card.role || card.badges?.length > 0) && (
              <section>
                <h4>Roles</h4>
                <div className="pf-roles">
                  {card.role && <span className="pf-role"><i />{card.role}</span>}
                </div>
              </section>
            )}

            {(card.memberSince || card.robloxId) && (
              <section className="pf-facts">
                {card.memberSince && (
                  <div>
                    <h4>Gateway member since</h4>
                    <p>{formatMemberSince(card.memberSince)}</p>
                  </div>
                )}
                {card.robloxId && (
                  <div>
                    <h4>Roblox ID</h4>
                    <p className="pf-mono">{card.robloxId}</p>
                  </div>
                )}
              </section>
            )}

            {card.links?.length > 0 && (
              <section>
                <h4>Links</h4>
                <ul className="pf-links">
                  {card.links.map((l) => (
                    <li key={l.url}>
                      <a href={l.url} target="_blank" rel="noopener noreferrer nofollow ugc">{l.label}</a>
                      <span className="pf-link-host">{safeHost(l.url)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        {children}
      </div>
    </article>
  );
}

function safeHost(url) {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return "";
  }
}
