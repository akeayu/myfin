import {readFileSync} from "node:fs";
import {describe,expect,it} from "vitest";
const html=readFileSync(new URL("../app/index.html",import.meta.url),"utf8");
const main=readFileSync(new URL("../app/main.ts",import.meta.url),"utf8");
describe("MYFIN strategic calendar UI contract",()=>{
 it("offers E.C.-default and G.C.-selectable strategic date entry and display",()=>{
  expect(html).toContain('id="strategyCalendar"');
  expect(html).toContain('id="strategyDisplayCalendar"');
  expect(html).toContain('id="strategyCalendarTimeline"');
  expect(html).toContain('id="strategyCadence"');
  expect(html).toContain('id="strategyCurrentPeriod"');
  expect(html).toContain('id="strategyStart" type="text"');
  expect(html).toContain('id="strategyEnd" type="text"');
  expect(html).toContain('value="ETHIOPIAN" selected');
  expect(html).toContain('value="GREGORIAN"');
 });
 it("converts entered dates to canonical Gregorian dates and renders both calendar labels",()=>{
  expect(main).toContain("calendarDateToGregorian({year:parts[0]!,month:parts[1]!,day:parts[2]!,calendar})");
  expect(main).toContain("formatCalendarDate(date,calendar,locale)");
  expect(main).toContain("buildFiveYearStrategicCalendar(plan,calendar,locale,localTodayIso())");
 });
});
