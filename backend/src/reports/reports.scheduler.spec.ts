import { CronTime } from "cron";
import { NIGHTLY_AT } from "./reports.scheduler";

describe("the nightly reports schedule", () => {
  const next = (from: string) =>
    new CronTime(NIGHTLY_AT, "Africa/Cairo")
      .getNextDateFrom(new Date(from))
      .setZone("Africa/Cairo");

  it("fires just after the club midnight, not a quarter of an hour later", () => {
    const at = next("2026-10-26T12:00:00Z");

    expect(at.toFormat("yyyy-MM-dd HH:mm:ss")).toBe("2026-10-27 00:00:30");
  });

  it("fires once a day, every day", () => {
    const first = next("2026-10-26T12:00:00Z");
    const second = next(first.toUTC().toISO()!);

    expect(second.toFormat("yyyy-MM-dd HH:mm:ss")).toBe("2026-10-28 00:00:30");
  });
});
