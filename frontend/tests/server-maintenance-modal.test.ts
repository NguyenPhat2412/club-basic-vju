import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  getServerHealthIncidentSeq,
  getServerHealthState,
  isServerUnavailableError,
  isServerUnavailableStatus,
  reportServerRecovered,
  reportServerUnavailable,
  resetServerHealthForTest,
  subscribeServerHealth,
} from "../src/lib/api/server-health";

test("ServerMaintenance: classifies TypeError and 502/503/504 as server unavailable while ignoring normal errors", () => {
  assert.equal(isServerUnavailableError(new TypeError("Failed to fetch")), true);
  assert.equal(isServerUnavailableError({ status: 502 }), true);
  assert.equal(isServerUnavailableError({ status: 503 }), true);
  assert.equal(isServerUnavailableError({ status: 504 }), true);

  assert.equal(isServerUnavailableStatus(503), true);
  assert.equal(isServerUnavailableStatus(500), false);
  assert.equal(isServerUnavailableError({ status: 400 }), false);
  assert.equal(isServerUnavailableError({ status: 401 }), false);
  assert.equal(isServerUnavailableError({ status: 404 }), false);
  assert.equal(isServerUnavailableError({ status: 500 }), false);
  assert.equal(isServerUnavailableError({ name: "AbortError" }), false);
});

test("ServerMaintenance: tracks maintenance/offline transitions, notifies subscribers, and clears on recovery", () => {
  resetServerHealthForTest();
  let notifications = 0;
  const unsub = subscribeServerHealth(() => {
    notifications += 1;
  });

  assert.equal(getServerHealthState(), "online");
  assert.equal(getServerHealthIncidentSeq(), 0);

  reportServerUnavailable("maintenance");
  assert.equal(getServerHealthState(), "maintenance");
  assert.equal(getServerHealthIncidentSeq(), 1);
  assert.equal(notifications, 1);

  // Duplicate report during same outage does not spam subscribers or bump incidentSeq
  reportServerUnavailable("maintenance");
  assert.equal(getServerHealthIncidentSeq(), 1);
  assert.equal(notifications, 1);

  reportServerRecovered();
  assert.equal(getServerHealthState(), "online");
  assert.equal(notifications, 2);

  reportServerUnavailable("offline");
  assert.equal(getServerHealthState(), "offline");
  assert.equal(getServerHealthIncidentSeq(), 2);

  unsub();
  resetServerHealthForTest();
});

test("ServerMaintenance: modal renders cute smiling cloud + VJU logo, mounts globally, and stays < 400 lines", () => {
  const modalPath = path.resolve(process.cwd(), "src/components/shared/ServerMaintenanceModal.tsx");
  const modalSrc = fs.readFileSync(modalPath, "utf8");
  const providersSrc = fs.readFileSync(path.resolve(process.cwd(), "src/providers/AppProviders.tsx"), "utf8");

  assert.ok(modalSrc.split("\n").length < 400, "ServerMaintenanceModal must stay < 400 lines");
  assert.match(modalSrc, /CuteCloudMascot/);
  assert.match(modalSrc, /\/images\/vju-logo\.png/);
  assert.match(modalSrc, /data-ui="server-maintenance-modal"/);
  assert.match(providersSrc, /<ServerMaintenanceModal \/>/);
});
