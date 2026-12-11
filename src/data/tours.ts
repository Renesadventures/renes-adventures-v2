import type { Tour } from '@/types/tour';

export type { Tour };

export type TourAddOn = {
  name: string;
  price: number;
  perPerson: boolean;
};

export type FinancialAddOn = {
  id: string;
  name: string;
  kind: 'fee' | 'merch' | 'bundle';
  pricing:
    | {
        type: 'flat';
        amount: number;
      }
    | {
        type: 'per_guest';
        amountPerGuest: number;
      }
    | {
        type: 'tiered_per_guest';
        baseAmount: number;
        includedGuests: number;
        extraAmountPerGuest: number;
      }
    | {
        type: 'merch_unit';
        unitAmount: number;
      };
};

export type TourActivity = {
  id: string;
  title: string;
  description: string;
  note?: string;
  keywords: string[];
  videoUrl: string;
  season?: {
    startMonthDay: string;
    endMonthDay: string;
  };
};

export type TourExtrasMeta = {
  prices: {
    halfDay?: number;
    fullDay?: number;
    withBbq?: number;
    withoutBbq?: number;
  };
  pax: {
    included: number;
    max: number;
    extraGuestFee: number;
  };
  durations: {
    halfDay?: string;
    fullDay?: string;
    notes?: string;
  };
};

export type TourGearItem = {
  name: string;
  priceRange: {
    min: number;
    max: number;
  };
};

const base = 'https://pub-8e7f552f8b074b919187d54bd9b298bb.r2.dev';

export const tourGear: TourGearItem[] = [
  {
    name: 'T-Shirts',
    priceRange: {
      min: 20,
      max: 30,
    },
  },
  {
    name: 'Snapback',
    priceRange: {
      min: 30,
      max: 35,
    },
  },
];

export const tours: Tour[] = [
  {
    id: "custom-adventure-bbq",
    title: "Rene's Custom Adventure with Beach BBQ",
    slug: "custom-charter",
    description: "Design your perfect day on the water — whether it's fishing, snorkeling...",
    price: 400,
    fullDayPrice: 675,
    priceFullDay: 675,
    duration: 'Half Day (4 hours)',
    fullDayDuration: 'Full Day (8 hours)',
    hasHalfDay: true,
    hasFullDay: true,
    maxGuests: 8,
    includedGuests: 4,
    additionalGuestPrice: 75,
    imageUrl: '/images/tours/full-day-ultimate.jpg',
    features: [
      "Speargun fishing or rod and reel",
      "Snorkel the Belize Barrier Reef",
      "Hol Chan Marine Reserve (sharks & rays)",
      "Caye Caulker & famous high dive",
      "Feed tarpon & spot seahorses",
      "Beach BBQ included (full day)",
      "Lobster or conch ceviche (seasonal)"
    ],
    bbqPricing: {
      priceUpToGuests: 0,
      includedGuests: 4,
      extraGuestPrice: 75,
    },
  },
  {
    id: "deep-sea-fishing",
    title: "Deep Sea Fishing",
    slug: "deep-sea-fishing",
    description: "The reef drops away. The water turns dark. Your rod bends before you're ready. This is offshore Belize — and the fish don't wait.",
    price: 600,
    fullDayPrice: 900,
    duration: 'Half Day (4 hours)',
    fullDayDuration: 'Full Day (8 hours)',
    hasHalfDay: true,
    hasFullDay: true,
    maxGuests: 8,
    includedGuests: 4,
    additionalGuestPrice: 75,
    imageUrl: '/images/tours/deep-sea-fishing.jpg',
    features: [
      "Target mahi-mahi, wahoo, and barracuda",
      "Experienced captain who knows every drop-off",
      "All rods, tackle, bait, and licenses included",
      "Fresh catch cleaned, filleted, and yours to keep",
      "Full cooler — water, sodas, rum punch, snacks",
      "BBQ available as add-on"
    ]
  },
  {
    id: "sunset-cruise",
    title: "Sunset Cruise",
    slug: "sunset-cruise",
    description: "Belize's famous sunsets from the best seat in the house — the water. Champagne optional. Agenda not required.",
    price: 400,
    fullDayPrice: null,
    duration: '2.5 Hours',
    fullDayDuration: null,
    hasHalfDay: false,
    hasFullDay: false,
    maxGuests: 8,
    includedGuests: 4,
    additionalGuestPrice: 75,
    imageUrl: '/images/tours/sunset-cruise.jpg',
    features: [
      "Departure between 6–7 PM — golden hour guaranteed",
      "Perfect for couples, proposals, and celebrations",
      "Champagne, wine, or beverages of your choice",
      "Optional waterfront restaurant stop",
      "2.5 hours on the water — no rush",
      "Private charter with larger groups by arrangement"
    ]
  },
  {
    id: "blue-hole",
    title: "Blue Hole Adventure",
    slug: 'blue-hole',
    description: "A perfect circle of darkness in the Caribbean. Three hundred feet deep. One of seven underwater wonders. Two hours from San Pedro — and a lifetime from ordinary.",
    // No posted price. Lighthouse Reef is two hours out and the day runs on
    // whichever boat the group size and the weather call for, so the figure
    // changes with the trip. The 900 below is a placeholder the calculator
    // needs and must never reach a guest - inquiryOnly is what stops it.
    price: 900,
    inquiryOnly: true,
    fullDayPrice: null,
    duration: 'Full Day (9.5-10 hours)',
    fullDayDuration: null,
    hasHalfDay: false,
    hasFullDay: true,
    maxGuests: 8,
    includedGuests: 4,
    additionalGuestPrice: 75,
    imageUrl: '/images/tours/hol-chan-snorkel.jpg',
    features: [
      "The Great Blue Hole, at Lighthouse Reef - two hours out, and worth every minute",
      "Half Moon Caye Wall and The Aquarium: two of the finest reef dives in Belize",
      "Lunch on Half Moon Caye, in the red-footed booby sanctuary",
      "Snorkellers and divers on the same charter, so nobody is left behind",
      "Belizean breakfast on the way out; drinks, fruit and snacks all day",
      "Away 6:00am to around 4:00pm - a long, real day on open water",
      "Snorkel and scuba gear for hire; marine park fees are charged per person"
    ]
  },
  {
    id: "secret-beach",
    title: "Secret Beach",
    slug: "secret-beach",
    description: "Most tourists in San Pedro never find it. The ones who do never want to leave. Crystal water. Beach bars. A boat ride that's half the adventure.",
    price: 400,
    fullDayPrice: 600,
    duration: 'Half Day (4 hours)',
    fullDayDuration: 'Full Day (8 hours)',
    hasHalfDay: true,
    hasFullDay: true,
    maxGuests: 8,
    includedGuests: 4,
    additionalGuestPrice: 75,
    imageUrl: '/images/tours/beach-bbq.jpg',
    features: [
      "Crystal-clear turquoise water — knee-deep for 100 yards",
      "Beach bars and restaurants steps from the sand",
      "Boat ride through the lagoon — scenic and fun",
      "BBQ available as add-on",
      "Perfect for couples, families, or groups",
      "Half day or full day — your pace"
    ]
  },
  {
    id: "reef-fishing",
    title: "Reef Fishing",
    slug: "reef-fishing",
    description: "Light tackle. Fast action. Snappers, groupers, and jacks on the Belize Barrier Reef. The reel never stops — dinner is in the cooler by noon.",
    price: 400,
    fullDayPrice: 600,
    priceFullDay: 600,
    duration: 'Half Day (4 hours)',
    fullDayDuration: 'Full Day (8 hours)',
    hasHalfDay: true,
    hasFullDay: true,
    maxGuests: 8,
    includedGuests: 4,
    additionalGuestPrice: 75,
    imageUrl: '/images/tours/reef-fishing.jpg',
    features: [
      "Target snappers, groupers, and jacks",
      "Light tackle — fast action fishing",
      "Fish the Belize Barrier Reef",
      "Fresh catch cleaned and prepped",
      "All equipment and bait included"
    ]
  },
];

export const getFeaturedTours = () => tours.slice(0, 3);
export const getTourBySlug = (slug: string) => tours.find((tour) => tour.slug === slug);

export const tourActivitiesBySlug: Record<string, TourActivity[]> = {
  'custom-charter': [
    {
      id: 'morning-fishing',
      title: 'Speargun Fishing',
      description: 'Start with speargun fishing — target fresh catch for the beach BBQ.',
      keywords: ['spearfishing', 'spear', 'speargun', 'fish', 'catch', 'reef'],
      videoUrl: `${base}/deep-sea-fishing.mp4`,
    },
    {
      id: 'conch-hunt',
      title: 'Conch Hunt',
      description: 'If conditions allow, we hunt conch and prep it island-style for ceviche.',
      keywords: ['conch', 'ceviche', 'shell', 'snorkel', 'reef'],
      videoUrl: `${base}/Conch Fishing 1.mp4`,
      season: {
        startMonthDay: '10-01',
        endMonthDay: '06-30',
      },
    },
    {
      id: 'lobster-mission',
      title: 'Lobster Mission (Seasonal)',
      description: 'Seasonal lobster mission — quick, clean, and unforgettable.',
      keywords: ['lobster', 'reef', 'snorkel', 'dive', 'catch'],
      videoUrl: `${base}/Lobster Fishing 1.mp4`,
      season: {
        startMonthDay: '06-15',
        endMonthDay: '02-14',
      },
    },
    {
      id: 'hol-chan-snorkel',
      title: 'Hol Chan Marine Reserve',
      description: 'Snorkel Hol Chan — one of Belize\'s most iconic reef zones.',
      note: '($15 Ranger Fee paid directly to ranger)',
      keywords: ['hol', 'chan', 'snorkel', 'reef', 'coral', 'underwater'],
      videoUrl: `${base}/WhatsApp Video 2025-12-17 at 12.22.49 PM.mp4`,
    },
    {
      id: 'shark-ray-alley',
      title: 'Shark Ray Alley',
      description: 'Up-close encounters with rays and sharks in crystal water.',
      keywords: ['shark', 'ray', 'snorkel', 'underwater', 'reef'],
      videoUrl: `${base}/WhatsApp Video 2025-12-17 at 12.22.42 PM.mp4`,
    },
    {
      id: 'caye-caulker-stop',
      title: 'Caye Caulker Stop',
      description: 'Dock in, explore, and catch the island pulse — easy and fun.',
      keywords: ['island', 'dock', 'caye', 'caulker', 'tropical', 'boat'],
      videoUrl: `${base}/WhatsApp Video 2025-12-17 at 12.22.41 PM.mp4`,
    },
    {
      id: 'high-dive',
      title: 'The High Dive (Optional)',
      description: 'The famous high dive — if you want the adrenaline moment.',
      keywords: ['jump', 'dive', 'adrenaline', 'island', 'ocean'],
      videoUrl: `${base}/WhatsApp Video 2025-12-17 at 12.22.44 PM.mp4`,
    },
    {
      id: 'tarpon-feeding',
      title: 'Tarpon Feeding',
      description: 'Hand-feed tarpon and watch the water explode.',
      keywords: ['tarpon', 'feeding', 'fish', 'action', 'jump'],
      videoUrl: `${base}/WhatsApp Video 2025-12-17 at 12.22.45 PM.mp4`,
    },
    {
      id: 'seahorse-spotting',
      title: 'Seahorse Spotting',
      description: 'A quiet, magical stop — spot seahorses in the grass beds.',
      keywords: ['seahorse', 'snorkel', 'underwater', 'grass', 'mangrove'],
      videoUrl: `${base}/WhatsApp Video 2025-12-17 at 12.22.36 PM.mp4`,
    },
    {
      id: 'beach-bbq-feast',
      title: 'Private Beach BBQ Feast',
      description: 'Mayan-style BBQ on the sand — fresh catch, ceviche, and island time.',
      keywords: ['bbq', 'beach', 'grill', 'ceviche', 'lobster', 'food'],
      videoUrl: `${base}/WhatsApp Video 2025-09-26 at 20.28.36_7a150342.mp4`,
    },
  ],
};

export const itineraryActivitiesBySlug = tourActivitiesBySlug;

export const financialAddOnsBySlug: Record<string, FinancialAddOn[]> = {
  'custom-charter': [
    {
      id: 'beach-bbq',
      name: 'Beach BBQ',
      kind: 'bundle',
      pricing: {
        type: 'tiered_per_guest',
        baseAmount: 75,
        includedGuests: 4,
        extraAmountPerGuest: 25,
      },
    },
    {
      id: 'snorkel-gear',
      name: 'Snorkel Gear',
      kind: 'bundle',
      pricing: {
        type: 'flat',
        amount: 0,
      },
    },
    {
      id: 'hol-chan-fee',
      name: 'Hol Chan Fee',
      kind: 'fee',
      pricing: {
        type: 'per_guest',
        amountPerGuest: 15,
      },
    },
    {
      id: 'tshirt',
      name: 'T-Shirts',
      kind: 'merch',
      pricing: {
        type: 'merch_unit',
        unitAmount: 25,
      },
    },
    {
      id: 'snapback',
      name: 'Snapbacks',
      kind: 'merch',
      pricing: {
        type: 'merch_unit',
        unitAmount: 35,
      },
    },
    {
      id: 'cooler-ice',
      name: 'Cooler & Ice',
      kind: 'bundle',
      pricing: {
        type: 'flat',
        amount: 0,
      },
    },
    {
      id: 'underwater-photos',
      name: 'Underwater Photos',
      kind: 'bundle',
      pricing: {
        type: 'flat',
        amount: 0,
      },
    },
    {
      id: 'private-chef-prep',
      name: 'Chef Prep',
      kind: 'bundle',
      pricing: {
        type: 'flat',
        amount: 0,
      },
    },
    {
      id: 'premium-drinks',
      name: 'Premium Drinks',
      kind: 'bundle',
      pricing: {
        type: 'flat',
        amount: 0,
      },
    },
  ],
};
