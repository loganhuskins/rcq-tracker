import { describe, expect, it } from "vitest";
import {
  instantAt,
  localDateOf,
  localDateTime,
  localTimeOf,
  timeZoneAbbreviation,
} from "./local-time";

describe("localDateTime", () => {
  it("writes the wall time with the zone's UTC offset for that date", () => {
    expect(localDateTime("2026-12-13", "13:00", "America/Chicago")).toBe("2026-12-13T13:00-06:00");
    expect(localDateTime("2027-07-17", "13:00", "America/Chicago")).toBe("2027-07-17T13:00-05:00");
    expect(localDateTime("2027-07-17", "09:30", "Asia/Kolkata")).toBe("2027-07-17T09:30+05:30");
    expect(localDateTime("2027-01-09", "10:00", "UTC")).toBe("2027-01-09T10:00+00:00");
  });
});

function at(date: string, time: string, zone: string): string {
  return instantAt(date, time, zone).toISOString();
}

describe("instantAt", () => {
  it("reads an ordinary wall time in the zone", () => {
    expect(at("2026-12-13", "13:00", "America/Chicago")).toBe("2026-12-13T19:00:00.000Z");
    expect(at("2027-07-17", "13:00", "America/Chicago")).toBe("2027-07-17T18:00:00.000Z");
  });

  it("moves a nonexistent time (spring forward) forwards by the gap", () => {
    // 02:30 does not exist on 2027-03-14 in Chicago; it becomes 03:30 CDT.
    expect(at("2027-03-14", "02:30", "America/Chicago")).toBe("2027-03-14T08:30:00.000Z");
    // Adelaide springs forward on 2026-10-04 at 02:00 ACST to 03:00 ACDT.
    expect(at("2026-10-04", "02:30", "Australia/Adelaide")).toBe("2026-10-03T17:00:00.000Z");
  });

  it("takes the earlier occurrence of an ambiguous time (fall back)", () => {
    expect(at("2026-11-01", "01:30", "America/Chicago")).toBe("2026-11-01T06:30:00.000Z");
    // Adelaide falls back on 2027-04-04 at 03:00 ACDT to 02:00 ACST: 02:30 happens twice.
    expect(at("2027-04-04", "02:30", "Australia/Adelaide")).toBe("2027-04-03T16:00:00.000Z");
  });
});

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

describe("localTimeOf", () => {
  it("reads the zone's wall clock at an instant, whatever the machine's zone", () => {
    expect(localTimeOf(new Date("2027-01-17T17:00:00Z"), "America/Chicago")).toBe("11:00");
    expect(localTimeOf(new Date("2027-07-17T17:30:00Z"), "America/Chicago")).toBe("12:30");
    expect(localTimeOf(new Date("2027-01-17T06:00:00Z"), "America/Chicago")).toBe("00:00");
  });
});
