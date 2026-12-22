import {addDays, validDate} from './dates';
import {DomainError} from './domain';
/** Informational duration snapshot only. Rental prices cover the entire interval. */
export function rentalNights(pickup:string,due:string):number {
 if(!validDate(pickup)||!validDate(due)||due<pickup)throw new DomainError('errors.dateRange');
 return Math.max(1,(Date.parse(due+'T12:00:00Z')-Date.parse(pickup+'T12:00:00Z'))/86400000);
}

/** Move pickup while preserving a valid chosen duration; new rentals default to three days. */
export function rentalReturnDate(pickup: string, previousPickup?: string, previousDue?: string): string {
 if (!validDate(pickup)) return previousDue ?? '';
 const days = previousPickup && previousDue && validDate(previousPickup) && validDate(previousDue) && previousDue >= previousPickup
  ? (Date.parse(previousDue+'T12:00:00Z')-Date.parse(previousPickup+'T12:00:00Z'))/86400000 : 3;
 return addDays(pickup, days);
}
