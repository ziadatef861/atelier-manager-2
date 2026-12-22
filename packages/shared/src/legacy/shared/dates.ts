const cairoFormatter = new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'});
export function todayCairo(now:Date=new Date()):string { return cairoFormatter.format(now); }
export function addDays(value:string,days:number):string { const date=new Date(`${value}T12:00:00Z`); date.setUTCDate(date.getUTCDate()+days); return date.toISOString().slice(0,10); }
export function dateDisplay(value:string|null|undefined):string { return value?(/Z$/.test(value)?todayCairo(new Date(value)):value.slice(0,10)).split('-').reverse().join('/'):'—'; }
export function validDate(value:string):boolean { if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false; const d=new Date(`${value}T12:00:00Z`);return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===value; }
export function overlaps(aStart:string,aEnd:string,bStart:string,bEnd:string):boolean {return aStart<=bEnd&&bStart<=aEnd;}
