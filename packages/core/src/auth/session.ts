import { randomBytes } from "node:crypto";
import type { AgePayStore, AuthChallenge, AuthSession } from "../store/memory";

const CHALLENGE_MS = 5 * 60 * 1000;
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;

function uid(prefix: string) {
  return `${prefix}_${randomBytes(16).toString("hex")}`;
}

export function issueChallenge(store: AgePayStore, address: string, now = new Date()): AuthChallenge {
  const challenge: AuthChallenge = {
    id: uid("chal"),
    address,
    message: [
      "AgePay sign-in",
      `Account: ${address}`,
      `Nonce: ${randomBytes(16).toString("hex")}`,
      `Expires: ${new Date(now.getTime() + CHALLENGE_MS).toISOString()}`,
    ].join("\n"),
    expiresAt: new Date(now.getTime() + CHALLENGE_MS).toISOString(),
    used: false,
  };
  store.challenges.set(challenge.id, challenge);
  store.persist();
  return challenge;
}

export function openSession(
  store: AgePayStore,
  challengeId: string,
  address: string,
  now = new Date(),
): { ok: true; session: AuthSession } | { ok: false; error: string } {
  const challenge = store.challenges.get(challengeId);
  if (!challenge) return { ok: false, error: "Unknown sign-in challenge." };
  if (challenge.used) return { ok: false, error: "This sign-in challenge was already used." };
  if (challenge.address !== address) return { ok: false, error: "Signed account does not match the challenge." };
  if (new Date(challenge.expiresAt).getTime() <= now.getTime()) {
    return { ok: false, error: "This sign-in challenge has expired." };
  }
  challenge.used = true;
  store.challenges.set(challenge.id, challenge);
  const session: AuthSession = {
    token: uid("sess"),
    address,
    expiresAt: new Date(now.getTime() + SESSION_MS).toISOString(),
  };
  store.sessions.set(session.token, session);
  const human = store.humans.get("human_demo_owner") ?? [...store.humans.values()][0];
  if (human) {
    human.concordiumAccount = address;
    store.humans.set(human.id, human);
  }
  store.recordEvent({
    type: "owner.authenticated",
    ownerRef: human?.id,
    detail: { address, identityProof: false },
  });
  store.persist();
  return { ok: true, session };
}

export function readSession(store: AgePayStore, token: string | undefined, now = new Date()): AuthSession | undefined {
  if (!token) return undefined;
  const session = store.sessions.get(token);
  if (!session) return undefined;
  if (new Date(session.expiresAt).getTime() <= now.getTime()) {
    store.sessions.delete(token);
    store.persist();
    return undefined;
  }
  return session;
}

export function revokeSession(store: AgePayStore, token: string | undefined) {
  if (!token) return;
  store.sessions.delete(token);
  store.persist();
}
