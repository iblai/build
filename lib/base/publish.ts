/**
 * Publishing a version (FR-016–FR-020; data-model.md Published app): its archive to the project's
 * own hosting project, polled until live, and only then recorded. A failed publish leaves the
 * previous state; a failed first one frees the address it took.
 */
import { ArchiveProblem, readArchive } from "./artifacts";
import { PlatformError } from "./dm";
import { deployPublished, pollDeploy, pushInFlight, takeDown, type DeployResult } from "./hosting";
import type { DetailUpdate } from "./pipeline";
import type { ProjectDetail, Published } from "./projects";
import type { Version } from "./versions";

/** The publish deployed but did not go live: the build's reason and last lines (PUB-08). */
export class PublishFailed extends Error {
  constructor(readonly result: DeployResult) {
    super(`publish ${result.error}`);
    this.name = "PublishFailed";
  }
}

/** Another publish of this app is still uploading (PUB-07). */
export class PublishBusy extends Error {
  constructor() {
    super("publish in progress");
    this.name = "PublishBusy";
  }
}

/** Puts `version` live at the project's published address, choosing `subdomain` the first time. */
export async function publishVersion({
  org,
  owner,
  version,
  subdomain,
  detail,
  update,
  poll = pollDeploy,
  remove = takeDown,
}: {
  org: string;
  owner: string;
  version: Version;
  subdomain: string;
  /** The latest detail: another write may land while this one waits. */
  detail: () => ProjectDetail;
  update: DetailUpdate;
  poll?: typeof pollDeploy;
  remove?: typeof takeDown;
}): Promise<Published> {
  const current = detail().published;
  if (version.artifactId == null) throw new ArchiveProblem("missing");
  const zip = await readArchive(org, owner, version.artifactId);

  let deployed: Awaited<ReturnType<typeof deployPublished>>;
  try {
    deployed = await deployPublished(org, owner, detail().slug, zip, current, subdomain);
  } catch (error) {
    if (pushInFlight(error)) throw new PublishBusy();
    throw error;
  }

  const result = await poll(org, owner, deployed.hosted.hostingPk, deployed.row.last_deployment_id ?? "");
  if (result.status !== "ready") {
    // A first publish holds its address even though it never went live: free it, so publishing again asks for one.
    if (!current) await remove(org, owner, deployed.hosted.hostingPk);
    throw new PublishFailed(result);
  }
  const published: Published = { ...deployed.hosted, version: version.n, at: result.readyAt ?? new Date().toISOString() };
  await update((d) => ({ ...d, published }));
  return published;
}

/** Takes the published app down after the builder confirmed; its address is free at once, the project stays (FR-018). */
export async function takeDownPublished({
  org,
  owner,
  detail,
  update,
  remove = takeDown,
}: {
  org: string;
  owner: string;
  detail: () => ProjectDetail;
  update: DetailUpdate;
  remove?: typeof takeDown;
}): Promise<void> {
  const published = detail().published;
  if (!published) return;
  try {
    await remove(org, owner, published.hostingPk);
  } catch (error) {
    // Already gone from hosting: the app is down either way.
    if (!(error instanceof PlatformError && error.kind === "notFound")) throw error;
  }
  await update((d) => ({ ...d, published: null }));
}
