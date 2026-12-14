// Which of a CI run's jobs never got to run a test because their browser image didn't download: the step GitHub
// names "Initialize containers" (it pulls the Playwright image from Microsoft's registry) didn't succeed.
// On 2026-12-14 that download crawled and then dropped, 13 minutes into one Safari job, where 40 runs before it
// took at most 32 seconds; retry.yml re-runs a run's failed jobs once when this finds any.
// Reads the jobs API's JSON ({"jobs": [...]}) on stdin and prints the names, one per line.
export const pullFailedJobs = (jobs) => jobs
  .filter((job) => job.steps?.some((step) => step.name === 'Initialize containers' && step.status === 'completed' && step.conclusion !== 'success'))
  .map((job) => job.name);

if (import.meta.url === `file://${process.argv[1]}`) {
  let input = '';
  for await (const chunk of process.stdin) input += chunk;
  for (const name of pullFailedJobs(JSON.parse(input).jobs)) console.log(name);
}
