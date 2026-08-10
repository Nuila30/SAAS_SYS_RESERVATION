import { describe, expect, it } from 'vitest';
import { findSuggestedNightlyRate } from './pricing';
const room = {
    publicId: '11111111-1111-4111-8111-111111111111',
    branchPublicId: '22222222-2222-4222-8222-222222222222',
    roomTypePublicId: '33333333-3333-4333-8333-333333333333',
    number: '10',
    floor: null,
    status: 'vacant',
    isActive: true,
    type: {
        publicId: '33333333-3333-4333-8333-333333333333',
        code: 'double',
        name: 'Doble',
        maxAdults: 2,
        maxChildren: 2,
        maxOccupancy: 4,
        basePrice: 85,
    },
};
it('usa la regla compatible y cae al precio base cuando no coincide', () => {
    const rules = [{
            ratePlanPublicId: '44444444-4444-4444-8444-444444444444',
            roomTypePublicId: room.type.publicId,
            pricePerNight: 99,
            minNights: 1,
            maxNights: null,
            minGuests: 1,
            maxGuests: 4,
            validFrom: null,
            validTo: null,
            weekdays: [],
        }];
    expect(findSuggestedNightlyRate({
        room,
        rules,
        ratePlanPublicId: rules[0].ratePlanPublicId,
        checkIn: '2026-08-10',
        checkOut: '2026-08-12',
        adults: 2,
        children: 0,
    })).toBe(99);
    expect(findSuggestedNightlyRate({
        room,
        rules,
        ratePlanPublicId: '55555555-5555-4555-8555-555555555555',
        checkIn: '2026-08-10',
        checkOut: '2026-08-12',
        adults: 2,
        children: 0,
    })).toBe(85);
});
