import assert from "node:assert/strict";
import test from "node:test";
import { assistConfirmationTarget, isAssistConfirmed } from "../src/lib/assist-confirmation.ts";

const REQUEST = {
  user_id: "member_1",
  name: "Member",
  member_key_id: "mpk_1",
  public_key: "aabb",
};

test("assist confirmation is bound to the helper, organization, member, key, and fingerprint", () => {
  const confirmed = assistConfirmationTarget("helper_1", "org_1", REQUEST, "aabb", "fingerprint_1");
  assert.equal(isAssistConfirmed(confirmed, { ...confirmed }), true);

  for (const changed of [
    { helperUserId: "helper_2" },
    { organizationId: "org_2" },
    { memberUserId: "member_2" },
    { memberKeyId: "mpk_2" },
    { publicKey: "ccdd" },
    { fingerprint: "fingerprint_2" },
  ]) {
    assert.equal(isAssistConfirmed(confirmed, { ...confirmed, ...changed }), false);
  }
});

test("an incomplete assist request cannot be confirmed", () => {
  assert.equal(assistConfirmationTarget("", "org_1", REQUEST, "aabb", "fingerprint_1"), null);
  assert.equal(assistConfirmationTarget("helper_1", "", REQUEST, "aabb", "fingerprint_1"), null);
  assert.equal(assistConfirmationTarget("helper_1", "org_1", undefined, "aabb", "fingerprint_1"), null);
  assert.equal(assistConfirmationTarget("helper_1", "org_1", { ...REQUEST, user_id: "" }, "aabb", "fingerprint_1"), null);
  assert.equal(assistConfirmationTarget("helper_1", "org_1", { ...REQUEST, member_key_id: "" }, "aabb", "fingerprint_1"), null);
  assert.equal(assistConfirmationTarget("helper_1", "org_1", REQUEST, "", "fingerprint_1"), null);
  assert.equal(assistConfirmationTarget("helper_1", "org_1", REQUEST, "aabb", ""), null);
});
