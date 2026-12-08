import { BlobNotFoundError, BlobPreconditionFailedError, get, put } from "@vercel/blob";
import type { WorkspaceSnapshot } from "./sqlite";

const PATHNAME = "agepay/workspace.json";

/** Reads return a weak validator. Conditional writes accept the strong form. */
function strongEtag(etag: string) {
  return etag.startsWith("W/") ? etag.slice(2) : etag;
}

export function blobConfigured() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function normalize(value: unknown): WorkspaceSnapshot {
  if (!value || typeof value !== "object") throw new Error("Workspace record is unreadable.");
  const snapshot = value as Partial<WorkspaceSnapshot>;
  if (!Array.isArray(snapshot.agents) || !Array.isArray(snapshot.humans)) {
    throw new Error("Workspace record is unreadable.");
  }
  return {
    humans: snapshot.humans,
    agents: snapshot.agents,
    permissions: snapshot.permissions ?? [],
    payments: snapshot.payments ?? [],
    receipts: snapshot.receipts ?? [],
    events: snapshot.events ?? [],
    idempotency: snapshot.idempotency ?? [],
    challenges: snapshot.challenges ?? [],
    sessions: snapshot.sessions ?? [],
  };
}

export async function readBlobWorkspace(): Promise<{ snapshot: WorkspaceSnapshot; etag: string } | undefined> {
  let result;
  try {
    result = await get(PATHNAME, { access: "private", useCache: false });
  } catch (error) {
    if (error instanceof BlobNotFoundError) return undefined;
    throw error;
  }
  if (!result || result.statusCode !== 200 || !result.stream) return undefined;
  const text = await new Response(result.stream).text();
  return { snapshot: normalize(JSON.parse(text) as unknown), etag: strongEtag(result.blob.etag) };
}

export async function writeBlobWorkspace(snapshot: WorkspaceSnapshot, etag?: string) {
  try {
    const result = await put(PATHNAME, JSON.stringify(snapshot), {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
      ...(etag ? { ifMatch: etag } : {}),
    });
    return strongEtag(result.etag);
  } catch (error) {
    if (error instanceof BlobPreconditionFailedError) {
      throw new Error("The workspace changed while this request was running. Refresh and try again.");
    }
    throw error;
  }
}
