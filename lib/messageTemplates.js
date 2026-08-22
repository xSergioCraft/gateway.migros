// Edit these freely — they're plain text with two placeholders:
//   {title}  -> the job posting's title (e.g. "Migros Corporation Public Affairs Applications")
//   {note}   -> replaced with a formatted "Note from staff: ..." block if the
//               staff member added one when deciding, or removed entirely if not.
// Discord supports basic markdown: **bold**, *italic*, and emoji.

export const ACCEPTED_TEMPLATE = `🎉 **Congratulations!**

Your application for **{title}** at Migros Corporation has been **accepted**. Welcome to the team!

Keep an eye on #careers and your Roblox group rank for onboarding details.{note}`;

export const REJECTED_TEMPLATE = `Thanks for taking the time to apply for **{title}** at Migros Corporation.

After reviewing your application, we've decided not to move forward with it at this time.{note}

You're welcome to apply again in the future.`;

export function buildDecisionMessage(status, { title, note }) {
  const template = status === "accepted" ? ACCEPTED_TEMPLATE : REJECTED_TEMPLATE;
  const noteBlock = note ? `\n\n**Note from staff:** ${note}` : "";
  return template.replace("{title}", title || "your application").replace("{note}", noteBlock);
}

// --- LOA (Leave of Absence) ---
// Placeholders: {startDate} {endDate} {note}

export const LOA_ACCEPTED_TEMPLATE = `✅ **Your LOA request has been approved.**

You're marked as on leave from **{startDate}** to **{endDate}**. Have a good break, and thanks for letting us know ahead of time!{note}`;

export const LOA_REJECTED_TEMPLATE = `Your LOA request for **{startDate}** to **{endDate}** was **not approved**.{note}

Feel free to open a ticket in our communications server if you'd like more details, or submit a new request.`;

export function buildLoaDecisionMessage(status, { startDate, endDate, note }) {
  const template = status === "accepted" ? LOA_ACCEPTED_TEMPLATE : LOA_REJECTED_TEMPLATE;
  const noteBlock = note ? `\n\n**Note from staff:** ${note}` : "";
  return template
    .replace("{startDate}", startDate)
    .replace("{endDate}", endDate)
    .replace("{note}", noteBlock);
}

// Posted in full to the LOA channel (LOA_DISCORD_CHANNEL_ID) whenever someone submits a new request.
export function buildLoaChannelMessage({ username, rank, startDate, endDate, reason }) {
  return `📋 **New LOA Request**
**From:** @${username} (${rank || "Unknown rank"})
**Dates:** ${startDate} → ${endDate}
**Reason:** ${reason}

Review it in the Staff panel → LOA tab.`;
}
