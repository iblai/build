/**
 * A version's way into the preview (FR-005, FR-006; data-model.md States): its archive, the deploy
 * and the poll, recorded as they happen. A version still `preparing` when its project opens runs again.
 */
import { PlatformError } from "./dm";
import { ArchiveProblem, readArchive } from "./artifacts";
import { deployPreview, pollDeploy, pushInFlight, refusalText } from "./hosting";
import type { ProjectDetail } from "./projects";
import { saveVersion, type PreviewProblem, type Version, type VersionPreview } from "./versions";

export type DetailUpdate = (change: (detail: ProjectDetail) => ProjectDetail) => Promise<unknown>;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Prepares `version` at the project's preview, saving each state; resolves with the version as it ended. */
export async function preparePreview({
  org,
  owner,
  id,
  version,
  detail,
  update,
  wait = sleep,
  poll = pollDeploy,
}: {
  org: string;
  owner: string;
  id: number;
  version: Version;
  /** The latest detail: another write may land while this one waits. */
  detail: () => ProjectDetail;
  update: DetailUpdate;
  wait?: (ms: number) => Promise<unknown>;
  poll?: typeof pollDeploy;
}): Promise<Version> {
  const record = async (preview: Partial<VersionPreview>) => {
    const next = { ...version, preview: { ...version.preview, ...preview } };
    await saveVersion(org, id, next);
    return next;
  };
  const failed = (error: PreviewProblem, detail: string | null = null) =>
    record({ status: "failed", error, detail, logTail: null });

  if (version.artifactId == null) return failed("missing");
  let zip: Blob;
  try {
    zip = await readArchive(org, owner, version.artifactId);
  } catch (error) {
    if (error instanceof ArchiveProblem) return failed(error.reason);
    throw error;
  }

  let deployed: Awaited<ReturnType<typeof deployPreview>>;
  for (let waited = 0; ; waited++) {
    try {
      deployed = await deployPreview(org, owner, detail().slug, zip, detail().preview);
      break;
    } catch (error) {
      // An earlier version's upload is still in flight: wait for it, up to 15 minutes.
      if (pushInFlight(error) && waited < 60) {
        await wait(15_000);
        continue;
      }
      if (error instanceof PlatformError && error.kind !== "network") return failed("refused", refusalText(error) || error.kind);
      throw error;
    }
  }
  if (!detail().preview) await update((d) => ({ ...d, preview: deployed.preview }));

  const result = await poll(org, owner, deployed.preview.hostingPk, deployed.row.last_deployment_id ?? "");
  const next = await record(result);
  if (result.status === "ready")
    await update((d) => ({ ...d, latestReadyVersion: Math.max(d.latestReadyVersion ?? 0, next.n) }));
  return next;
}
