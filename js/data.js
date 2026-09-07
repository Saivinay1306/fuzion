/**
 * Fuzion Salon - Authentic Native Salon Catalog & Configuration
 * Realistic pricing, genuine local services, and warm personal tone.
 */

const DEFAULT_SALON_CONFIG = {
    name: "Fuzion Salon & Grooming",
    ownerName: "Sai Sandeep",
    tagline: "Your friendly neighborhood barbershop. Honest haircuts, sharp beards & relaxing care.",
    phone: "+91 80747 61277",
    whatsappPhone: "918074761277", // User WhatsApp number for booking notifications
    upiId: "8074761277@ybl", // UPI ID for counter QR payment
    ownerEmails: [
        "saivinay1306@gmail.com",
        "vinayvinu1306@gmail.com",
        "saivinay@gmail.com",
        "fuzion.salon@gmail.com"
    ],
    address: "Shop No. 4, Opposite Clock Tower, Main Bazaar Road",
    landmark: "Beside Old State Bank",
    openingHour: 8, // 8:00 AM early start for native town morning walk-ins
    closingHour: 21, // 9:00 PM
    slotDurationMinutes: 30,
    currency: "₹"
};

const DEFAULT_CATEGORIES = [
    { id: "all", name: "All Services", icon: "bi-grid-fill" },
    { id: "hair", name: "Hair Styling", icon: "bi-scissors" },
    { id: "beard", name: "Beard & Shave", icon: "bi-razor" },
    { id: "care", name: "Massage & Care", icon: "bi-droplet-half" },
    { id: "skin", name: "Face & De-Tan", icon: "bi-brightness-high" },
    { id: "packages", name: "Value Combos", icon: "bi-tag-fill" }
];

const DEFAULT_SERVICES = [
    {
        id: "srv-1",
        name: "Regular Haircut & Wash",
        category: "hair",
        price: 150,
        durationMinutes: 25,
        description: "Classic cut tailored to your face shape, neck shave, and refreshing cold/warm water rinse.",
        popular: true,
        tag: "Everyday Essential"
    },
    {
        id: "srv-2",
        name: "Low / Mid Skin Fade",
        category: "hair",
        price: 100,
        durationMinutes: 35,
        description: "Modern zero skin blend with trimmer gradient and matte clay styling.",
        popular: true,
        tag: "Trending"
    },
    {
        id: "srv-3",
        name: "Kids Haircut (School Style)",
        category: "hair",
        price: 100,
        durationMinutes: 20,
        description: "Quick, gentle haircut with neat side partition. Suitable for kids under 13.",
        popular: false,
        tag: "Pocket Friendly"
    },
    {
        id: "srv-4",
        name: "Beard Trim & Razor Lining",
        category: "beard",
        price: 90,
        durationMinutes: 20,
        description: "Neat cheek & neck boundary lining with razor finish, mustache grooming, and beard oil.",
        popular: true,
        tag: "Customer Pick"
    },
    {
        id: "srv-7",
        name: "Relaxing Head Massage (15 Mins)",
        category: "care",
        price: 150,
        durationMinutes: 20,
        description: "Navratna / Brahmi cooling oil acupressure scalp massage to relieve stress.",
        popular: true,
        tag: "Most Relaxing"
    },
    {
        id: "srv-9",
        name: "Instant De-Tan & Face Scrub",
        category: "skin",
        price: 250,
        durationMinutes: 25,
        description: "Removes sun tan, dust, and pollution. Includes walnut scrub and cooling aloe pack.",
        popular: true,
        tag: "Instant Glow"
    },
    {
        id: "srv-10",
        name: "Gold Herbal Facial",
        category: "skin",
        price: 600,
        durationMinutes: 45,
        description: "5-step deep cleansing, face steam, blackhead removal, skin toner, and fruit glow pack.",
        popular: false,
        tag: "Occasion Ready"
    },
    {
        id: "srv-11",
        name: "Father & Son Sunday Combo",
        category: "packages",
        price: 380,
        durationMinutes: 50,
        description: "2x Haircuts + 1x Beard Trim + 1x Head Massage. Perfect for family weekend visits.",
        popular: true,
        tag: "Best Value"
    },
    {
        id: "srv-12",
        name: "Groom / Function Complete Package",
        category: "packages",
        price: 899,
        durationMinutes: 75,
        description: "Haircut + Beard Styling + Herbal Facial + Hair Spa + Head Massage. Full festival grooming.",
        popular: true,
        tag: "All-in-One"
    }
];

const DEFAULT_STYLISTS = [
    { id: "any", name: "First Available Chair (Fastest)", experience: "No wait time", avatar: "chair" },
    { id: "stylist-1", name: "Sai Sandeep (Owner & Master Stylist)", experience: "Owner • Fade & Beard Pro", avatar: "S" },
    { id: "stylist-2", name: "Vamsi (Senior Stylist)", experience: "Modern Texture Cuts & Beard Styling", avatar: "V" },
    { id: "stylist-3", name: "Chakri (Styling Specialist)", experience: "Hair Spa, Grooming & Care Specialist", avatar: "C" }
];

function getInitialSeedBookings() {
    return [];
}

const DEFAULT_LOOKBOOK_STYLES = [];

const DEFAULT_BLOCKED_SLOTS = [];

