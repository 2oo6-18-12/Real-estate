const HERO_SLIDES = [
  {
    pill: "CURATED EXECUTIVE LEASES",
    title: "Flexible Rentals Tailored to Your Lifestyle",
    subtitle:
      "Short and long-term serviced living with white-glove concierge amenities, turnkey furnishings, and flexible terms.",
    ctaText: "Explore Rental Listings",
    ctaHref: "for-rent.html",
    image:
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=80",
  },
  {
    pill: "SIGNATURE OWNERSHIP",
    title: "Architectural Residences Built to Last",
    subtitle:
      "Discover private villas, modern houses, apartments, and prime commercial spaces across Algeria.",
    ctaText: "Explore Properties",
    ctaHref: "for-sale.html",
    image:
      "https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1600&q=80",
  },
];

const PROPERTIES = [
  {
    id: 1,
    title: "Villa Serenita",
    description:
      "Contemporary five-bedroom villa featuring floor-to-ceiling glass walls, an infinity pool, and landscaped outdoor lounge.",
    listing_type: "sale",
    rent_period: null,
    property_category: "villa",
    price: 14500000,
    bedrooms: 5,
    bathrooms: 6,
    area_sqm: 520,
    location: "Hydra, Algiers",
    images: [
      "https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=900&q=80",
    ],
    features: ["Pool", "Garage", "Garden", "Smart Home"],
    status: "available",
  },
  {
    id: 2,
    title: "The Azure Apartment",
    description:
      "Sunlit luxury apartment overlooking the bay with open-plan kitchen, concierge access, and private balcony.",
    listing_type: "rent",
    rent_period: "monthly",
    property_category: "apartment",
    price: 18000,
    bedrooms: 3,
    bathrooms: 3,
    area_sqm: 210,
    location: "Canastel, Oran",
    images: [
      "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=900&q=80",
    ],
    features: ["Balcony", "Gym", "24/7 Security", "Parking"],
    status: "available",
  },
  {
    id: 3,
    title: "Sunset Ridge Family House",
    description:
      "Spacious architectural family house with warm timber interiors, private courtyard, and quiet neighborhood views.",
    listing_type: "sale",
    rent_period: null,
    property_category: "house",
    price: 6800000,
    bedrooms: 4,
    bathrooms: 4,
    area_sqm: 380,
    location: "Laghouat Center, Laghouat",
    images: [
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=900&q=80",
    ],
    features: ["Garage", "Garden", "Fireplace"],
    status: "available",
  },
  {
    id: 4,
    title: "Horizon Business Tower Suite",
    description:
      "Turnkey commercial office floor in a central business district with conference rooms and high-speed fiber.",
    listing_type: "rent",
    rent_period: "monthly",
    property_category: "commercial",
    price: 15000,
    bedrooms: 0,
    bathrooms: 2,
    area_sqm: 450,
    location: "Bab Ezzouar, Algiers",
    images: [
      "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=900&q=80",
    ],
    features: ["Reception", "Meeting Rooms", "Elevator", "Parking"],
    status: "available",
  },
  {
    id: 5,
    title: "Coastal Hillside Development Plot",
    description:
      "Cleared residential land parcel with utilities on site and direct paved road access, ready for custom construction.",
    listing_type: "sale",
    rent_period: null,
    property_category: "land",
    price: 4200000,
    bedrooms: 0,
    bathrooms: 0,
    area_sqm: 1200,
    location: "Tipaza Coast, Tipaza",
    images: [
      "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=900&q=80",
    ],
    features: ["Road Access", "Utilities Ready", "Ocean View"],
    status: "available",
  },
  {
    id: 6,
    title: "The Glass Pavilion Villa",
    description:
      "Minimalist serviced villa for lease with private courtyard pool, chef kitchen, and indoor-outdoor dining terrace.",
    listing_type: "rent",
    rent_period: "monthly",
    property_category: "villa",
    price: 26000,
    bedrooms: 4,
    bathrooms: 5,
    area_sqm: 460,
    location: "Tichy, Bejaia",
    images: [
      "https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=900&q=80",
    ],
    features: ["Pool", "Furnished", "Garden", "Garage"],
    status: "available",
  },
];