// A scheduled form counts as upcoming until its opening time has passed.
export function isUpcoming(job) {
  return job.status === "scheduled" && job.scheduled_open_at && new Date(job.scheduled_open_at) > new Date();
}