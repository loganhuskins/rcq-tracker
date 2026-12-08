import { describe, expect, it } from "vitest";
import { localDateOf, timeZoneAbbreviation } from "./local-time";

describe("the test machine's own zone", () => {
  it("is not a US zone, so no schedule test can pass by relying on it", () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe("Asia/Tokyo");
  });
});

describe("localDateOf", () => {
  it("gives the calendar day an instant falls on in a zone", () => {
    const instant = new Date("2026-12-20T05:59:59Z");
    expect(localDateOf(instant, "America/Chicago")).toBe("2026-12-19");
    expect(localDateOf(instant, "Europe/London")).toBe("2026-12-20");
  });

  it("moves to the next day at local midnight", () => {
    expect(localDateOf(new Date("2026-12-20T06:00:00Z"), "America/Chicago")).toBe("2026-12-20");
  });
});

describe("timeZoneAbbreviation", () => {
  it("is CST in December and CDT in July for America/Chicago", () => {
    expect(timeZoneAbbreviation("2026-12-19", "13:00", "America/Chicago")).toBe("CST");
    expect(timeZoneAbbreviation("2027-07-17", "13:00", "America/Chicago")).toBe("CDT");
  });

  it("follows the daylight-saving change on the day itself", () => {
    expect(timeZoneAbbreviation("2027-03-14", "01:00", "America/Chicago")).toBe("CST");
    expect(timeZoneAbbreviation("2027-03-14", "03:00", "America/Chicago")).toBe("CDT");
  });

  it("works for another zone", () => {
    expect(timeZoneAbbreviation("2026-12-19", "13:00", "America/Los_Angeles")).toBe("PST");
  });
});
