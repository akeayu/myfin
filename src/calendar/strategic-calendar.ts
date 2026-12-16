import { gregorianToEthiopian, ethiopianToGregorian, daysInEthiopianMonth, type GregorianDate } from "./ethiopian.js";
import { formatCalendarDate, type CalendarLocale, type CalendarKind } from "./ethiopian-locale.js";

export type StrategicCadence = "daily" | "weekly" | "monthly" | "quarterly" | "annual";
export type StrategicCalendar = CalendarKind;
export interface StrategicCalendarPeriod { readonly cadence: StrategicCadence; readonly startDate: string; readonly endDate: string; readonly label: string; readonly calendarYear: number; readonly sequence: number }
export interface StrategicYearPeriod { readonly year: number; readonly startDate: string; readonly endDate: string; readonly label: string; readonly progress: "upcoming" | "current" | "completed" }
const DAY_MS=86400000;
function parseIso(value:string):Date { if(!/^\d{4}-\d{2}-\d{2}$/.test(value))throw new Error("Expected an ISO Gregorian date.");const d=new Date(value+"T00:00:00.000Z");if(Number.isNaN(d.getTime())||d.toISOString().slice(0,10)!==value)throw new Error("Invalid ISO Gregorian date.");return d; }
const iso=(d:Date)=>d.toISOString().slice(0,10);
const plusDays=(d:Date,n:number)=>new Date(d.getTime()+n*DAY_MS);
function toCalendar(d:Date,c:StrategicCalendar):GregorianDate { const g={year:d.getUTCFullYear(),month:d.getUTCMonth()+1,day:d.getUTCDate()};return c==="ETHIOPIAN"?gregorianToEthiopian(g):g; }
function fromCalendar(year:number,month:number,day:number,c:StrategicCalendar):Date { const v=c==="ETHIOPIAN"?ethiopianToGregorian({year,month,day}):{year,month,day};const d=new Date(Date.UTC(v.year,v.month-1,v.day));if(d.getUTCFullYear()!==v.year||d.getUTCMonth()+1!==v.month||d.getUTCDate()!==v.day)throw new Error("Invalid strategic calendar boundary.");return d; }
function monthCount(c:StrategicCalendar){return c==="ETHIOPIAN"?13:12;}
function monthDays(y:number,m:number,c:StrategicCalendar){return c==="ETHIOPIAN"?daysInEthiopianMonth(y,m):new Date(Date.UTC(y,m,0)).getUTCDate();}
function display(d:Date,c:StrategicCalendar,l:CalendarLocale){return formatCalendarDate({year:d.getUTCFullYear(),month:d.getUTCMonth()+1,day:d.getUTCDate()},c,l);}
export function strategicCalendarPeriod(cadence:StrategicCadence,anchorIso:string,calendar:StrategicCalendar="ETHIOPIAN",locale:CalendarLocale="am"):StrategicCalendarPeriod {
 const anchor=parseIso(anchorIso),selected=toCalendar(anchor,calendar);let start:Date,end:Date,sequence:number;
 if(cadence==="daily"){start=anchor;end=anchor;sequence=selected.day;}
 else if(cadence==="weekly"){const offset=(anchor.getUTCDay()+6)%7;start=plusDays(anchor,-offset);end=plusDays(start,6);sequence=Math.floor((anchor.getTime()-Date.UTC(anchor.getUTCFullYear(),0,1))/(7*DAY_MS))+1;}
 else if(cadence==="monthly"){start=fromCalendar(selected.year,selected.month,1,calendar);end=fromCalendar(selected.year,selected.month,monthDays(selected.year,selected.month,calendar),calendar);sequence=selected.month;}
 else if(cadence==="quarterly"){const quarters=calendar==="ETHIOPIAN"?[[1,3],[4,6],[7,9],[10,13]]:[[1,3],[4,6],[7,9],[10,12]];const index=quarters.findIndex(([a,b])=>selected.month>=a!&&selected.month<=b!);const [first,last]=quarters[index]!;start=fromCalendar(selected.year,first!,1,calendar);end=fromCalendar(selected.year,last!,monthDays(selected.year,last!,calendar),calendar);sequence=index+1;}
 else {start=fromCalendar(selected.year,1,1,calendar);const m=monthCount(calendar);end=fromCalendar(selected.year,m,monthDays(selected.year,m,calendar),calendar);sequence=selected.year;}
 const label=cadence==="quarterly"?(locale==="am"?"ሩብ ":"Q")+sequence+" · "+selected.year+(calendar==="ETHIOPIAN"?" ዓ.ም.":" G.C."):cadence==="annual"?String(selected.year)+(calendar==="ETHIOPIAN"?" ዓ.ም.":" G.C."):display(start,calendar,locale)+(iso(start)===iso(end)?"":" – "+display(end,calendar,locale));
 return {cadence,startDate:iso(start),endDate:iso(end),label,calendarYear:selected.year,sequence};
}
export function buildFiveYearStrategicCalendar(plan:{readonly startDate:string;readonly endDate:string;readonly calendarSystem?:StrategicCalendar},calendar:StrategicCalendar="ETHIOPIAN",locale:CalendarLocale="am",anchorIso?:string):readonly StrategicYearPeriod[] {
 const start=parseIso(plan.startDate),end=parseIso(plan.endDate);if(end<start)throw new Error("Strategic plan end date must not precede its start date.");const basis=plan.calendarSystem??"GREGORIAN",first=toCalendar(start,basis),today=iso(anchorIso?parseIso(anchorIso):new Date());const result:StrategicYearPeriod[]=[];
 for(let offset=0;offset<5;offset++){const year=first.year+offset,month=first.month,day=Math.min(first.day,monthDays(year,month,basis)),periodStart=fromCalendar(year,month,day,basis),nextYear=year+1,nextDay=Math.min(first.day,monthDays(nextYear,month,basis)),nextStart=fromCalendar(nextYear,month,nextDay,basis),periodEnd=plusDays(nextStart,-1),s=periodStart<start?start:periodStart,e=periodEnd>end?end:periodEnd;if(s>end||e<start)continue;const sl=display(s,calendar,locale),el=display(e,calendar,locale);result.push({year,startDate:iso(s),endDate:iso(e),label:sl===el?sl:sl+" – "+el,progress:today<iso(s)?"upcoming":today>iso(e)?"completed":"current"});}
 return result;
}
