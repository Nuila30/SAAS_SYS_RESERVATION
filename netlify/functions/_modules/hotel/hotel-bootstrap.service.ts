import type { HotelSession } from '../../_lib/auth';
import { AppError } from '../../_lib/errors';
import { findHotelBootstrap } from './hotel-bootstrap.repository';

const timeWithoutSeconds = (value: string) => value.slice(0, 5);

export async function getHotelBootstrap(session: HotelSession) {
  const result = await findHotelBootstrap(session);
  const hotel = result.hotel;
  if (!hotel) throw new AppError(404, 'HOTEL_NOT_FOUND', 'No se encontró el hotel de la sesión.');

  return {
    success: true as const,
    hotel: {
      publicId: hotel.public_id,
      name: hotel.trade_name,
      legalName: hotel.legal_name,
      timezone: hotel.timezone,
      currencyCode: hotel.currency_code,
      locale: hotel.locale,
      defaultCheckIn: timeWithoutSeconds(hotel.default_check_in),
      defaultCheckOut: timeWithoutSeconds(hotel.default_check_out),
    },
    branding: {
      displayName: hotel.report_display_name ?? hotel.trade_name,
      logoUrl: hotel.report_image_url,
      logoAltText: hotel.report_image_alt_text,
      primaryColor: hotel.primary_color,
      secondaryColor: hotel.secondary_color,
      reportFooterText: hotel.report_footer_text,
    },
    branches: result.branches.map((branch) => ({
      publicId: branch.public_id,
      code: branch.code,
      name: branch.name,
      city: branch.city,
      timezone: branch.timezone ?? hotel.timezone,
    })),
    rooms: result.rooms.map((room) => ({
      publicId: room.public_id,
      branchPublicId: room.branch_public_id,
      roomTypePublicId: room.room_type_public_id,
      number: room.room_number,
      floor: room.floor,
      status: room.status,
      isActive: room.is_active,
      type: {
        publicId: room.room_type_public_id,
        code: room.room_type_code,
        name: room.room_type_name,
        maxAdults: Number(room.max_adults),
        maxChildren: Number(room.max_children),
        maxOccupancy: Number(room.max_occupancy),
        basePrice: Number(room.base_price),
      },
    })),
    ratePlans: result.ratePlans.map((plan) => ({
      publicId: plan.public_id,
      code: plan.code,
      name: plan.name,
      currencyCode: plan.currency_code,
      refundable: plan.refundable,
      includesBreakfast: plan.includes_breakfast,
    })),
    rateRules: result.rateRules.map((rule) => ({
      ratePlanPublicId: rule.rate_plan_public_id,
      roomTypePublicId: rule.room_type_public_id,
      pricePerNight: Number(rule.price_per_night),
      minNights: Number(rule.min_nights),
      maxNights: rule.max_nights === null ? null : Number(rule.max_nights),
      minGuests: Number(rule.min_guests),
      maxGuests: rule.max_guests === null ? null : Number(rule.max_guests),
      validFrom: rule.valid_from,
      validTo: rule.valid_to,
      weekdays: rule.weekdays.map(Number),
    })),
  };
}
