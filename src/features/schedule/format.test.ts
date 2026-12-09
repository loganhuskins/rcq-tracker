import { describe, expect, it } from "vitest";
import {
  formatCount,
  formatDate,
  formatDateRange,
  formatFee,
  formatQualifiesFor,
  formatRoundName,
  formatTime,
  mapsEmbedLink,
  mapsSearchLink,
} from "./format";

describe("formatDate", () => {
  it("shows weekday, month, day and year", () => {
    expect(formatDate("2026-11-21")).toBe("Sat, Nov 21, 2026");
  });
});

describe("formatTime", () => {
  it("shows a 12-hour time with the zone abbreviation for the date", () => {
    expect(formatTime("10:00", "2026-11-21", "America/Chicago")).toBe("10:00 AM CST");
    expect(formatTime("13:00", "2027-07-17", "America/Chicago")).toBe("1:00 PM CDT");
    expect(formatTime("00:05", "2026-12-19", "America/Chicago")).toBe("12:05 AM CST");
    expect(formatTime("12:00", "2026-12-19", "America/Chicago")).toBe("12:00 PM CST");
  });
});

describe("formatDateRange", () => {
  it("collapses days within one month", () => {
    expect(formatDateRange("2027-01-22", "2027-01-24")).toBe("Jan 22–24, 2027");
  });

  it("shows both months across a month boundary", () => {
    expect(formatDateRange("2027-01-30", "2027-02-02")).toBe("Jan 30 – Feb 2, 2027");
  });

  it("shows both years across a year boundary", () => {
    expect(formatDateRange("2026-12-30", "2027-01-02")).toBe("Dec 30, 2026 – Jan 2, 2027");
  });

  it("shows the Round range", () => {
    expect(formatDateRange("2026-12-12", "2027-03-07")).toBe("Dec 12, 2026 – Mar 7, 2027");
  });

  it("shows a single day once", () => {
    expect(formatDateRange("2027-01-09", "2027-01-09")).toBe("Jan 9, 2027");
  });
});

describe("formatFee", () => {
  it("shows whole dollars without cents and anything else with two decimals", () => {
    expect(formatFee(25)).toBe("$25");
    expect(formatFee(0)).toBe("$0");
    expect(formatFee(25.5)).toBe("$25.50");
    expect(formatFee(12.25)).toBe("$12.25");
  });
});

describe("mapsSearchLink", () => {
  it("searches Google Maps for the venue and its address, encoded", () => {
    expect(mapsSearchLink("5oz Knights", "121 W. Main St., Hinton, OK 73047")).toBe(
      "https://www.google.com/maps/search/?api=1&query=5oz%20Knights%2C%20121%20W.%20Main%20St.%2C%20Hinton%2C%20OK%2073047",
    );
    expect(mapsSearchLink("Games & Co", "1 Main St #2")).toBe(
      "https://www.google.com/maps/search/?api=1&query=Games%20%26%20Co%2C%201%20Main%20St%20%232",
    );
  });
});

describe("mapsEmbedLink", () => {
  it("embeds a Google Maps frame of the venue at its address, with no key", () => {
    expect(mapsEmbedLink("Games & Co", "1 Main St #2")).toBe(
      "https://www.google.com/maps?q=Games%20%26%20Co%2C%201%20Main%20St%20%232&output=embed",
    );
  });
});

describe("formatRoundName", () => {
  it("shows the Round without its season", () => {
    expect(formatRoundName("2026–27 · Round 3")).toBe("Round 3");
  });

  it("keeps a label with no season as it is", () => {
    expect(formatRoundName("Round 1")).toBe("Round 1");
  });
});

describe("formatQualifiesFor", () => {
  it("names one RC on its own", () => {
    expect(formatQualifiesFor(["Louisville, KY"])).toBe("Qualifies for Louisville, KY");
  });

  it("joins two RCs with and", () => {
    expect(formatQualifiesFor(["Louisville, KY", "Richmond, VA"])).toBe(
      "Qualifies for Louisville, KY and Richmond, VA",
    );
  });

  it("lists three or more with commas and a final and", () => {
    expect(formatQualifiesFor(["St. Louis, MO", "Louisville, KY", "Richmond, VA"])).toBe(
      "Qualifies for St. Louis, MO; Louisville, KY; and Richmond, VA",
    );
  });

  it("says nothing with no RC", () => {
    expect(formatQualifiesFor([])).toBeUndefined();
  });
});

describe("formatCount", () => {
  it("pluralises the noun for any count but one", () => {
    expect(formatCount(4, "RC")).toBe("4 RCs");
    expect(formatCount(1, "RC")).toBe("1 RC");
    expect(formatCount(1, "event")).toBe("1 event");
    expect(formatCount(6, "event")).toBe("6 events");
  });
});
