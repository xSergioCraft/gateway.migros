if (process.env.VERCEL === "1") {
  const owner = process.env.VERCEL_GIT_REPO_OWNER;

  if (!owner || owner.toLowerCase() !== "xsergiocraft") {
    console.error(
      "This deployment is restricted to the xSergioCraft GitHub organization. " +
      `Detected repository owner: ${owner || "unknown"}.`
    );
    process.exit(1);
  }
}
