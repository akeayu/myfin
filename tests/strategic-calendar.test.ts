import {describe,expect,it} from "vitest";
import {buildFiveYearStrategicCalendar,strategicCalendarPeriod} from "../src/calendar/strategic-calendar.js";
import {ethiopianToGregorian} from "../src/calendar/ethiopian.js";
describe("MYFIN dual-calendar strategic calendar",()=>{
 it("builds daily, weekly, monthly, quarterly and annual E.C. periods by default",()=>{
  expect(strategicCalendarPeriod("daily","2026-12-16").startDate).toBe("2026-12-16");
  const w=strategicCalendarPeriod("weekly","2026-12-16");expect(w.startDate<="2026-12-16"&&w.endDate>="2026-12-16").toBe(true);
  expect(strategicCalendarPeriod("monthly","2026-12-16").label).toContain("ታኅሣሥ");
  expect(strategicCalendarPeriod("quarterly","2026-12-16").sequence).toBe(2);
  expect(strategicCalendarPeriod("annual","2026-12-16").calendarYear).toBe(2019);
 });
 it("supports G.C. month, quarter and annual boundaries",()=>{
  const m=strategicCalendarPeriod("monthly","2026-12-16","GREGORIAN","en");expect(m.startDate).toBe("2026-12-01");expect(m.endDate).toBe("2026-12-31");expect(m.label).toContain("December");
  expect(strategicCalendarPeriod("quarterly","2026-12-16","GREGORIAN","en").sequence).toBe(4);
  expect(strategicCalendarPeriod("annual","2026-12-16","GREGORIAN","en").label).toBe("2026 G.C.");
 });
 it("uses E.C. fourth quarter through Pagume and leap-day boundary",()=>{
  const q=strategicCalendarPeriod("quarterly","2031-09-09","ETHIOPIAN","en");expect(q.sequence).toBe(4);
  const p=ethiopianToGregorian({year:2023,month:13,day:6}),anchor=new Date(Date.UTC(p.year,p.month-1,p.day)).toISOString().slice(0,10);
  expect(strategicCalendarPeriod("annual",anchor).endDate).toBe(anchor);
 });
 it("builds five annual periods without changing canonical Gregorian dates",()=>{
  const plan={startDate:"2026-09-11",endDate:"2031-09-11",calendarSystem:"ETHIOPIAN" as const},ec=buildFiveYearStrategicCalendar(plan,"ETHIOPIAN","am","2028-01-01"),gc=buildFiveYearStrategicCalendar(plan,"GREGORIAN","en","2028-01-01");
  expect(ec).toHaveLength(5);expect(ec[0]?.startDate).toBe(plan.startDate);expect(ec[4]?.endDate).toBe(plan.endDate);expect(ec[1]?.label).toContain("ዓ.ም.");
  expect(gc).toHaveLength(5);expect(gc.every(x=>/^\d{4}-\d{2}-\d{2}$/.test(x.startDate))).toBe(true);expect(ec.filter(x=>x.progress==="current")).toHaveLength(1);
 });
 it("rejects invalid and reversed date ranges",()=>{expect(()=>strategicCalendarPeriod("monthly","2026-02-30")).toThrow();expect(()=>buildFiveYearStrategicCalendar({startDate:"2027-01-01",endDate:"2026-01-01"})).toThrow();});
});
