import type { HotelRoom, RateRule } from '@saas/contracts';
import { fromYmd, nightsBetween } from '@/shared/lib/dates';

export function findSuggestedNightlyRate(input: {
  room: HotelRoom;
  rules: RateRule[];
  ratePlanPublicId: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
}): number {
  const { room, rules, ratePlanPublicId, checkIn, checkOut, adults, children } = input;
  if (!ratePlanPublicId || !checkIn || !checkOut) return room.type.basePrice;

  const nights = nightsBetween(checkIn, checkOut);
  const guests = adults + children;
  const weekday = fromYmd(checkIn).getDay();

  const rule = rules.find((item) => {
    if (item.ratePlanPublicId !== ratePlanPublicId) return false;
    if (item.roomTypePublicId !== room.type.publicId) return false;
    if (item.validFrom && checkIn < item.validFrom) return false;
    if (item.validTo && checkIn > item.validTo) return false;
    if (item.weekdays.length > 0 && !item.weekdays.includes(weekday)) return false;
    if (nights < item.minNights || (item.maxNights !== null && nights > item.maxNights)) return false;
    if (guests < item.minGuests || (item.maxGuests !== null && guests > item.maxGuests)) return false;
    return true;
  });

  return rule?.pricePerNight ?? room.type.basePrice;
}
