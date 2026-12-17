// Central image + copy configuration. Replace these with client photography / CMS data later.
import hero from "@/assets/hero.jpg";
import collection1 from "@/assets/collection-1.jpg";
import story from "@/assets/story.jpg";
import craft from "@/assets/craft.jpg";
import craftDesign from "@/assets/craft-design.jpg";
import craftGems from "@/assets/craft-gems.jpg";
import lookbook1 from "@/assets/lookbook.jpg";
import lookbook2 from "@/assets/lookbook-2.jpg";
import lookbook3 from "@/assets/lookbook-3.jpg";

export const media = {
  heroImage: hero,
  storyImage: story,
  craftsmanshipImage: craft,
  craftStepImages: { design: craftDesign, selection: craftGems, craft, finish: collection1 },
  lookbookImages: [lookbook1, lookbook3, lookbook2],
};

export const homeCopy = {
  hero: {
    eyebrow: "The Art of Elegance",
    headline: "Jewellery designed to become part of your story.",
    cta: "Explore Collection",
    secondary: "Discover our story",
  },
  collections: {
    eyebrow: "The Collections",
    title: "Pieces created for moments worth remembering.",
  },
  signature: { eyebrow: "Signature Pieces", title: "A study in proportion, light and detail." },
  story: {
    eyebrow: "Our Story",
    title: "A Story That Began With Silver Coins",
    body: "The supplied client copy says Lt. Lokesh Babbar opened a small shop in Meerut Cantt in 1989, offering silver coins. Confirm this history and the current assortment before publication; 925 silver products must be added through Admin before they are described as available.",
  },
  quote: ["Some pieces are worn.", "Some pieces become memories."],
  // Existing homepage process claims; they are not supported by the supplied About files and
  // need client confirmation before being treated as verified business facts.
  craft: {
    eyebrow: "Craftsmanship",
    title: "Where every detail has a purpose.",
    steps: [
      {
        n: "01",
        title: "Design",
        text: "Every piece begins as a hand drawing, refined until each line feels inevitable.",
        key: "design",
      },
      {
        n: "02",
        title: "Selection",
        text: "Stones are chosen one at a time for light, colour and character.",
        key: "selection",
      },
      {
        n: "03",
        title: "Craft",
        text: "A single karigar shapes, sets and assembles each piece by hand.",
        key: "craft",
      },
      {
        n: "04",
        title: "Finish",
        text: "Polished, inspected and hallmarked before it leaves the atelier.",
        key: "finish",
      },
    ] as const,
  },
  lookbook: { eyebrow: "The Lookbook", title: "Stories told in light, form and detail." },
  // Client confirmation required for atelier availability and the response-time representation.
  appointment: {
    eyebrow: "Private Appointments",
    title: "Find your piece",
    body: "Discover the jewellery that belongs to your story.",
    details:
      "Visit the atelier by appointment, or speak with us directly — we reply personally, usually within the hour.",
    cta: "Book an Appointment",
  },
};

// Client-supplied About Us content. Keep editorial copy here so the page can
// move to a CMS later without coupling the source material to its layout.
export const aboutUsCopy = {
  meta: {
    title: "About Us | Atharava Jewels — Review Draft",
    description:
      "Client-supplied history, names, product assortment and service claims await confirmation.",
  },
  hero: {
    eyebrow: "About Atharava Jewels",
    title: "Some Legacies Begin Small. Ours Began in Silver.",
    intro:
      "The supplied client story traces Atharava from a small Meerut Cantt shop to a jewellery business. Confirm the history, roles and current product range before publication.",
  },
  history: {
    eyebrow: "Our history",
    title: "A Story That Began With Silver Coins",
    opening:
      "In 1989, Lt. Lokesh Babbar opened a small shop in Meerut Cantt, Uttar Pradesh, with one simple offering: silver coins.",
    body: "The supplied client copy says the business grew from the shop and now deals in silver and gold. Confirm this history and current product availability before publication.",
    close:
      "Much has changed since that first day. What hasn't is where we come from, and the trust that has carried us here.",
    timeline: [
      {
        year: "1989",
        text: "Lt. Lokesh Babbar opens a small shop in Meerut Cantt, offering silver coins.",
      },
      {
        year: "Current range · confirm",
        text: "The supplied copy describes silver and gold jewellery. Approved 925 silver products must be added through Admin before being represented as available.",
      },
    ],
    quote: "From silver coins to a world of jewellery, ours is a journey that continues to unfold.",
  },
  people: {
    eyebrow: "Our people",
    title: "The People Behind the Name",
    intro:
      "The client-supplied copy names a founder and two co-founders. Confirm these roles and approve any biographies before publication.",
    founder: {
      name: "Lt. Lokesh Babbar",
      role: "Founder",
      bio: "The supplied copy says he opened a small shop in Meerut Cantt in 1989, offering silver coins.",
    },
    coFounders: [
      { name: "Mr. Atharava Babbar", role: "Co-founder" },
      { name: "Mr. Retesh Babbar", role: "Co-founder" },
    ],
  },
  collections: {
    eyebrow: "What we offer",
    title: "Silver Where We Began. Gold Where We've Grown.",
    intro:
      "The client-supplied About draft describes silver and gold jewellery. Confirm the current assortment; add approved 925 silver products through Admin before showing them as available.",
    valuesTitle: "What We Carry Forward",
    values: [
      {
        title: "Rooted in Silver",
        body: "The supplied history says the first shop offered silver coins. Confirm this account before publication.",
      },
      {
        title: "Shaped by Trust",
        body: "Client-supplied brand language; confirm before publication.",
      },
      {
        title: "Close to What We Know",
        body: "The supplied About copy describes silver and gold as the focus; confirm against the approved catalogue.",
      },
    ],
  },
  faqs: {
    eyebrow: "FAQs",
    title: "Your Questions, Answered",
    intro: "Can't find what you're looking for? Get in touch and we'll be happy to help.",
    items: [
      {
        question: "When and where did Atharava Jewels begin?",
        answer:
          "Atharava Jewels began in 1989, when Lt. Lokesh Babbar opened a small shop in Meerut Cantt, Uttar Pradesh, selling silver coins.",
      },
      {
        question: "Who is behind Atharava Jewels?",
        answer:
          "Atharava Jewels was founded by Lt. Lokesh Babbar. Mr. Atharava Babbar and Mr. Retesh Babbar are its co-founders.",
      },
    ],
  },
  contact: {
    heading: "Contact us",
    body: "Can't find what you're looking for? Get in touch and we'll be happy to help.",
  },
} as const;

// WhatsApp message templates. The number itself lives in site_settings (key: whatsapp_number).
export const whatsapp = {
  defaultMessage: "Hello, I would like to enquire about your jewellery collection.",
  productMessage: (name: string) =>
    `Hello, I am interested in the ${name}. Could you please share more details?`,
};

export function whatsappLink(number: string, productName?: string) {
  const text = productName ? whatsapp.productMessage(productName) : whatsapp.defaultMessage;
  return `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}
