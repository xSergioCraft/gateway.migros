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
