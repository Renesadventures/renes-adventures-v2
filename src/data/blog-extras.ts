/**
 * What makes each post hold a reader and send them on: the answer up front, one
 * tip from Captain René, one thing to do, the questions people actually ask,
 * and where to go next.
 *
 * Rule for everything in this file: only facts the site already states (the
 * posts themselves, the tour pages and the booking rules). No new numbers about
 * flights, fares or fish. Prices are never typed here - the calculator and trip
 * card read them from checkout's own price list.
 */

export type BlogBlock = 'calculator' | 'month' | 'travel' | 'tripfinder';

export interface BlogExtra {
  /** Replaces the post title in the page and in Google, when set. */
  title?: string;
  /** Replaces the search description, when set. */
  description?: string;
  /** Set only when the post's content really changed. */
  updatedAt?: string;
  quickAnswer: string;
  tip: string;
  block?: BlogBlock;
  /** For the calculator: which trip it opens on. */
  calcTour?: string;
  faqs: { q: string; a: string }[];
  /** The planning step that usually comes next (a post slug). */
  nextStep: string;
  /** Used to pick a related post on the same subject. */
  tags: string[];
}

const UPDATED = '2026-12-12';

export const BLOG_EXTRAS: Record<string, BlogExtra> = {
  'how-to-get-to-ambergris-caye-belize': {
    title: 'How to Get to Ambergris Caye from Belize City: Fly (15–20 min) or Water Taxi (~1.5 h)',
    description:
      'Belize City to Ambergris Caye: a 15–20 minute domestic flight from the international airport, or a water taxi of about an hour and a half. Which to pick, and what to book before you land.',
    updatedAt: UPDATED,
    quickAnswer:
      'Two ways from Belize City to San Pedro: a short domestic flight from the international airport (about 15–20 minutes, the faster option) or a water taxi from the Belize City terminals (around an hour and a half, costs less). Book anything weather-dependent, like the Blue Hole, before you land.',
    tip:
      'Send us your arrival date and where you are staying before you fly. We pick up from resort docks where we can, and we can look at the forecast for your actual dates.',
    block: 'travel',
    faqs: [
      { q: 'How long is the flight from Belize City to Ambergris Caye?', a: 'The flight itself is around 15 to 20 minutes, on small domestic carriers from the international airport near Belize City to the San Pedro airstrip.' },
      { q: 'How long is the water taxi?', a: 'Generally around an hour and a half from the Belize City water taxi terminals, depending on stops along the way. It costs less than flying, but it is a longer and sometimes choppier ride.' },
      { q: 'How do I get around once I am on the island?', a: 'San Pedro is compact and walkable, and golf carts are the main local transport. Everything on the water starts at the dock.' },
      { q: 'What should I book before I arrive?', a: 'Anything that depends on the weather, the Blue Hole especially. Reaching out before you land lets the captain check the forecast for your dates and tell you which day to protect for it.' },
      { q: 'Can the boat pick us up at our hotel?', a: 'Where your resort has a dock, we pick up from it where we can. Tell us where you are staying when you book.' },
    ],
    nextStep: 'best-time-to-visit-ambergris-caye',
    tags: ['planning', 'getting-there'],
  },

  'best-time-to-visit-ambergris-caye': {
    title: 'Best Time to Visit Ambergris Caye: Month by Month (Weather, Fishing, Lobster)',
    description:
      'Tap a month to see what is biting, the winds and the holidays on Ambergris Caye. Dry season December–April, lobster from June 15, and how to plan around hurricane season.',
    updatedAt: UPDATED,
    quickAnswer:
      'For the calmest, driest run of days, come December through April. Chasing lobster? The season runs June 15 to February 14. Mahi and tuna pick up late spring into summer; wahoo and kingfish are stronger late fall through winter.',
    tip:
      'Whatever month you pick, build a little flexibility around the Blue Hole day. It needs a safe weather window, and a local captain will steer you around a bad one rather than force it.',
    block: 'month',
    faqs: [
      { q: 'When is the dry season on Ambergris Caye?', a: 'Roughly November through April: lower humidity, minimal rain and generally calmer seas for open-water runs like the Blue Hole.' },
      { q: 'Is it worth visiting in the wet season?', a: 'Often, yes. "Wet" mostly means short afternoon showers; mornings are typically clear. Mahi and tuna fishing picks up, and lobster season opens June 15.' },
      { q: 'When is hurricane season?', a: 'June through November. Direct hits on Ambergris Caye are uncommon, but it is why a good operator plans around conditions, especially for the Blue Hole.' },
      { q: 'When is lobster season in Belize?', a: 'June 15 through February 14.' },
    ],
    nextStep: 'how-to-get-to-ambergris-caye-belize',
    tags: ['planning', 'seasons', 'fishing'],
  },

  'belize-boat-charter-cost-guide': {
    updatedAt: UPDATED,
    quickAnswer:
      'Private charters from San Pedro start at $400 for a half day for up to 4 guests ($75 per extra guest). Added at checkout, all shown before you pay: 10% fuel on the boat, 12.5% Belize tax, and a 6% card fee that cash and Venmo skip. The Blue Hole is quoted per trip.',
    tip:
      'If you are paying cash or Venmo, you skip the 6% card fee. The calculator below shows both totals so there are no surprises at the dock.',
    block: 'calculator',
    calcTour: 'custom-charter',
    faqs: [
      { q: 'How many guests does the price cover?', a: 'Each tour is priced for up to 4 guests; additional guests are $75 each on the standard boat, up to 8.' },
      { q: 'What is added on top of the posted price?', a: 'A 10% fuel surcharge on the boat (not on food or gear), 12.5% Belize tax, and a 6% card fee that cash and Venmo skip. All of it is shown before you pay.' },
      { q: 'Why is the Blue Hole not priced?', a: 'It is a long, weather-dependent run to Lighthouse Reef, and the boat and day depend on your group and the conditions, so it is quoted per trip.' },
      { q: 'How much do I pay to book?', a: 'A $100 deposit holds your date. The rest is charged 48 hours before your trip, or you can pay cash or Venmo at the dock.' },
      { q: 'Can I change my date?', a: 'Yes, free, up to 48 hours before your trip. Within 48 hours, payments are non-refundable. Weather cancellations by the captain are moved to another date, never lost.' },
    ],
    nextStep: 'things-to-do-ambergris-caye-by-boat',
    tags: ['planning', 'prices'],
  },

  'deep-sea-fishing-belize-guide': {
    updatedAt: UPDATED,
    quickAnswer:
      'Off Ambergris Caye the reef drops fast into blue water, so the run to deep sea grounds is short. Expect mahi-mahi, wahoo, tuna, kingfish and barracuda, with a shot at sailfish or marlin on the right day. Rods, tackle, bait and licences are included.',
    tip:
      'Wahoo and kingfish tend to show stronger late fall through winter; mahi and tuna are more consistent spring into summer. Tap your travel month below to see what is around.',
    block: 'month',
    faqs: [
      { q: 'What is included on a deep sea charter?', a: 'Rods, tackle, bait, ice, water, sodas, snacks, rum punch and fishing licences. Fuel is a 10% surcharge on the boat, shown before you pay.' },
      { q: 'Half day or full day?', a: 'Both are offered. A full day can be a long stretch for younger kids; a half day suits most families.' },
      { q: 'Can we eat what we catch?', a: 'A beach BBQ can be added so the day ends with your catch cooked on the sand.' },
    ],
    nextStep: 'reef-fishing-belize-ambergris-caye-guide',
    tags: ['fishing'],
  },

  'reef-fishing-belize-ambergris-caye-guide': {
    updatedAt: UPDATED,
    quickAnswer:
      'Reef fishing works the structure minutes from the dock: snapper, grouper, jacks and barracuda, with the odd kingfish. Calmer water and steady action make it the trip we recommend most for families and first-time anglers.',
    tip:
      'A reef trip pairs naturally with a snorkel stop at Hol Chan or Shark Ray Alley if your group wants to add it.',
    block: 'month',
    faqs: [
      { q: 'Is reef fishing good for kids?', a: 'Yes. The water is calmer, kids can reel in a real fish without the stamina for a deep sea fight, and the crew coaches them through it.' },
      { q: 'How long is a reef trip?', a: 'A half day is 4 hours; a full day is 8 hours and leaves time for more reef sections or a snorkel stop.' },
      { q: 'What is included?', a: 'Rods, tackle, bait, ice and licences. Fuel is a 10% surcharge on the boat, shown before you pay.' },
    ],
    nextStep: 'shark-ray-alley-hol-chan-snorkeling-guide',
    tags: ['fishing', 'family'],
  },

  'belize-lobster-season-guide': {
    updatedAt: UPDATED,
    quickAnswer:
      'Belize lobster season runs June 15 through February 14. Visit any time in that window and fresh reef lobster is on nearly every menu in San Pedro, and can end up on a beach BBQ during your charter, depending on the catch.',
    tip:
      'Tell us you are visiting during the season when you book, and the day can be built around a beach BBQ stop.',
    block: 'month',
    faqs: [
      { q: 'When does lobster season open and close?', a: 'It opens June 15 and closes February 14, to protect the breeding stock through spring and early summer.' },
      { q: 'Does Caribbean spiny lobster have claws?', a: 'No. All the meat is in the tail.' },
    ],
    nextStep: 'best-time-to-visit-ambergris-caye',
    tags: ['seasons', 'food'],
  },

  'things-to-do-ambergris-caye-by-boat': {
    updatedAt: UPDATED,
    quickAnswer:
      'The best of Ambergris Caye is on the water: Hol Chan and Shark Ray Alley, Secret Beach, deep sea fishing, the Great Blue Hole, sunset cruises and beach BBQs. One private charter can string several together around your group.',
    tip:
      'Tell us what your group cares about most (fishing, snorkelling, beach time or photos) and the day is shaped around it. Not sure? Try the trip finder below.',
    block: 'tripfinder',
    faqs: [
      { q: 'Can we combine activities in one day?', a: 'Yes. A custom private charter has no fixed itinerary: you choose the mix and the pace.' },
      { q: 'Is it private?', a: 'Every charter is private: one boat, one group, no strangers.' },
    ],
    nextStep: 'belize-boat-charter-cost-guide',
    tags: ['planning', 'activities'],
  },

  'family-friendly-boat-tours-ambergris-caye': {
    updatedAt: UPDATED,
    quickAnswer:
      'With kids, pick calm, shallow water and shorter days: Secret Beach and a half-day reef fishing trip work best. The Blue Hole and a full deep sea day are long for younger children.',
    tip:
      'Tell us the ages in your group. The day bends around your family: shorter stretches on the water, more time in the shallows, snacks and breaks whenever they are needed.',
    block: 'tripfinder',
    faqs: [
      { q: 'What if my kids are not strong swimmers?', a: 'Secret Beach is shallow enough to stand far out, and at Shark Ray Alley a life vest or pool noodle works fine.' },
      { q: 'How long should a family trip be?', a: 'A half day (4 hours) is usually right before attention spans wear out.' },
    ],
    nextStep: 'secret-beach-ambergris-caye-guide',
    tags: ['family', 'activities'],
  },

  'belize-honeymoon-boat-charter-guide': {
    updatedAt: UPDATED,
    quickAnswer:
      'For a honeymoon, a private 2.5-hour sunset cruise gives you the water and the light without other couples on board. For more, build a full private day: Secret Beach, a quiet snorkel at Hol Chan, then the sunset run.',
    tip:
      'Planning a proposal or an anniversary moment? Say so when you reach out, and the timing is worked around the light and the tide.',
    block: 'tripfinder',
    faqs: [
      { q: 'Is the boat just for us?', a: 'Yes. Every charter is private: your boat, your crew, no other guests.' },
      { q: 'How long is the sunset cruise?', a: 'About two and a half hours.' },
    ],
    nextStep: 'best-sunset-cruise-belize',
    tags: ['romance', 'sunset'],
  },

  'caye-caulker-day-trip-from-san-pedro': {
    updatedAt: UPDATED,
    quickAnswer:
      'Usually yes. Caye Caulker is a short private-boat run south of San Pedro: no cars, a "Go Slow" pace, and The Split for floating. By private boat it is a half-day add-on rather than a whole day.',
    tip:
      'Caye Caulker fits best as a stop on the way to or from another activity. Mention it when you reach out and we will tell you honestly whether it fits your day.',
    block: 'tripfinder',
    faqs: [
      { q: 'What is The Split?', a: 'A channel on Caye Caulker where most visitors spend the afternoon floating in warm, gentle current.' },
      { q: 'Should we do it on a Blue Hole day?', a: 'No. They compete for the same hours; save Caye Caulker for a separate day or a shorter custom trip.' },
    ],
    nextStep: 'things-to-do-ambergris-caye-by-boat',
    tags: ['islands', 'activities'],
  },

  'shark-ray-alley-hol-chan-snorkeling-guide': {
    updatedAt: UPDATED,
    quickAnswer:
      'Shark Ray Alley is a sandy patch inside Hol Chan Marine Reserve, about ten minutes off San Pedro in roughly four feet of water, where nurse sharks and southern stingrays gather almost every day. Nurse sharks are slow and docile; you do not need to be a strong swimmer.',
    tip:
      'Nervous swimmers can stay near the boat with a life vest or pool noodle while the confident ones drop in for a closer look.',
    block: 'tripfinder',
    faqs: [
      { q: 'Are nurse sharks dangerous?', a: 'They are bottom feeders: slow, docile and mostly indifferent to swimmers, though they may brush past.' },
      { q: 'Can I book Shark Ray Alley on its own?', a: 'It is built into a custom charter alongside fishing, a beach stop or a sunset run, rather than booked alone.' },
    ],
    nextStep: 'family-friendly-boat-tours-ambergris-caye',
    tags: ['snorkel', 'activities', 'family'],
  },

  'secret-beach-ambergris-caye-guide': {
    updatedAt: UPDATED,
    quickAnswer:
      'Secret Beach is on the calm western side of Ambergris Caye: warm, waist-deep water a long way out. Arrive by private boat and you skip the long golf-cart road, anchor where you like and leave on your own schedule.',
    tip:
      'Add a snorkel stop or a sunset run on the way back, and a beach BBQ if you want lunch cooked for you.',
    block: 'calculator',
    calcTour: 'secret-beach',
    faqs: [
      { q: 'Is Secret Beach good for kids and non-swimmers?', a: 'Yes. The water is shallow and protected, with no reef current to fight.' },
      { q: 'What is included?', a: 'The boat, crew, drinks and snacks on the standard boat. A beach BBQ and snorkel gear are add-ons, and a 10% fuel surcharge applies to the boat.' },
    ],
    nextStep: 'best-sunset-cruise-belize',
    tags: ['beach', 'family'],
  },

  'best-sunset-cruise-belize': {
    updatedAt: UPDATED,
    quickAnswer:
      'A private sunset cruise runs about two and a half hours from the west side of Ambergris Caye: calm evening water, an open horizon, and just your group on board. Water, sodas, snacks and rum punch are included.',
    tip: 'Evenings book up, especially in high season. Lock your date early.',
    block: 'calculator',
    calcTour: 'sunset-cruise',
    faqs: [
      { q: 'Is it a party boat?', a: 'No. It is your boat and your vibe: quiet and romantic, or music and celebration, your call.' },
      { q: 'How long is it?', a: 'About two and a half hours.' },
    ],
    nextStep: 'belize-honeymoon-boat-charter-guide',
    tags: ['sunset', 'romance'],
  },

  'blue-hole-belize-tour-guide': {
    updatedAt: UPDATED,
    quickAnswer:
      'The Great Blue Hole sits near Lighthouse Reef, a long way offshore: a full, weather-dependent day on open water. Divers drop down its walls; snorkellers have some of the clearest water in Belize around the atoll. Trips are planned by enquiry, not instant checkout.',
    tip:
      'Reach out early with your dates. You will get a straight answer on whether the window works, including when it is smarter to save it for another day.',
    faqs: [
      { q: 'Do I need to be a diver?', a: 'No. Snorkellers and divers go on the same charter, and the reef around the atoll is some of the clearest water in the country.' },
      { q: 'Is it good for young children?', a: 'It is a long open-water day that suits older kids and adults best.' },
      { q: 'Why is there no price?', a: 'Distance and weather decide the boat and the day, so it is quoted per trip.' },
    ],
    nextStep: 'best-time-to-visit-ambergris-caye',
    tags: ['blue-hole', 'activities'],
  },

  'maya-ruins-day-trip-ambergris-caye': {
    quickAnswer:
      'Yes, a Maya ruins day trip is possible from Ambergris Caye, but it starts with a transfer to the mainland, so it is a longer day than staying on the water. Plan it around your fishing and Blue Hole days.',
    tip: 'Mention the ruins when you plan your charter days, so the week is sequenced and neither the reef nor the ruins gets shortchanged.',
    faqs: [
      { q: 'Does Rene’s Adventures run the ruins trip?', a: 'No, it is a mainland day. We can help you plan your water days around it.' },
    ],
    nextStep: 'things-to-do-ambergris-caye-by-boat',
    tags: ['planning', 'mainland'],
  },
};
