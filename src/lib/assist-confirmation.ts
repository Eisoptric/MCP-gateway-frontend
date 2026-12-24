import type { AssistRequest } from "@/lib/api";

export type AssistConfirmation = Readonly<{
  helperUserId: string;
  organizationId: string;
  memberUserId: string;
  memberKeyId: string;
  publicKey: string;
  fingerprint: string;
}>;

/** The exact cryptographic request a helper confirmed through the out-of-band check. */
export function assistConfirmationTarget(
  helperUserId: string,
  organizationId: string,
  request: AssistRequest | undefined,
  publicKey: string,
  fingerprint: string,
): AssistConfirmation | null {
  if (
    !helperUserId ||
    !organizationId ||
    !request?.user_id ||
    !request.member_key_id ||
    !publicKey ||
    !fingerprint
  ) {
    return null;
  }
  return {
    helperUserId,
    organizationId,
    memberUserId: request.user_id,
    memberKeyId: request.member_key_id,
    publicKey,
    fingerprint,
  };
}

export function isAssistConfirmed(confirmed: AssistConfirmation | null, current: AssistConfirmation | null): boolean {
  return Boolean(
    confirmed &&
      current &&
      confirmed.helperUserId === current.helperUserId &&
      confirmed.organizationId === current.organizationId &&
      confirmed.memberUserId === current.memberUserId &&
      confirmed.memberKeyId === current.memberKeyId &&
      confirmed.publicKey === current.publicKey &&
      confirmed.fingerprint === current.fingerprint,
  );
}
