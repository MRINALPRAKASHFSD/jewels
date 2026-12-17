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
    body: "In 1989, Lt. Lokesh Babbar opened a small shop in Meerut Cantt, Uttar Pradesh, with one simple offering: silver coins. Today, Atharava Jewels offers silver and gold jewellery, bringing its collections to you through this website.",
  },
  quote: ["Some pieces are worn.", "Some pieces become memories."],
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
    title: "About Us | Atharava Jewels – Silver & Gold Jewellery Since 1989",
    description:
      "Atharava Jewels began in 1989 as a small silver coin shop in Meerut Cantt, Uttar Pradesh. Today we offer silver and gold jewellery online, delivered across India.",
  },
  hero: {
    eyebrow: "About Atharava Jewels",
    title: "Some Legacies Begin Small. Ours Began in Silver.",
    intro:
      "A journey rooted in silver, shaped by trust, and growing with every generation, from a small shop in Meerut Cantt to the silver and gold jewellery you'll find here today.",
  },
  history: {
    eyebrow: "Our history",
    title: "A Story That Began With Silver Coins",
    opening:
      "In 1989, Lt. Lokesh Babbar opened a small shop in Meerut Cantt, Uttar Pradesh, with one simple offering: silver coins.",
    body: "That modest shop was the first chapter of Atharava Jewels. Over the years the business grew and its offering widened. Today, Atharava Jewels is a jewellery house dealing in silver and gold, bringing its collections to you through this website.",
    close:
      "Much has changed since that first day. What hasn't is where we come from, and the trust that has carried us here.",
    timeline: [
      {
        year: "1989",
        text: "Lt. Lokesh Babbar opens a small shop in Meerut Cantt, offering silver coins.",
      },
      {
        year: "Today",
        text: "Atharava Jewels offers silver and gold jewellery, available online on this website.",
      },
    ],
    quote: "From silver coins to a world of jewellery, ours is a journey that continues to unfold.",
  },
  people: {
    eyebrow: "Our people",
    title: "The People Behind the Name",
    intro:
      "Every legacy needs someone to begin it, and someone to carry it forward. Meet the people who have shaped Atharava Jewels.",
    founder: {
      name: "Lt. Lokesh Babbar",
      role: "Founder",
      bio: "Founded the business in 1989 and laid its first foundation in silver. The beginning of our legacy.",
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
      "What started with silver coins has become a collection of jewellery in two precious metals. Explore both, right here on our website.",
    valuesTitle: "What We Carry Forward",
    values: [
      {
        title: "Rooted in Silver",
        body: "Silver is where we began. That first chapter stays with us in every piece we offer.",
      },
      {
        title: "Shaped by Trust",
        body: "Trust has guided our journey from the very beginning, and it is what we work to earn with every order.",
      },
      {
        title: "Close to What We Know",
        body: "We keep our focus simple: silver and gold jewellery, offered with the same care we started with.",
      },
    ],
  },
  assurances: {
    eyebrow: "Shop with confidence",
    title: "Clear, Simple and Unhurried",
    intro:
      "Buying jewellery should feel as reassuring as wearing it. Here is what you can expect when you shop with us.",
    items: [
      { title: "7-Day Returns", body: "Return or exchange within 7 days of delivery" },
      {
        title: "Lifetime Exchange",
        body: "Lifetime exchange and buyback on eligible pieces",
      },
      { title: "Pan-India Delivery", body: "We deliver to addresses across India" },
      {
        title: "Secure Payment",
        body: "Prepaid orders via UPI, card, net banking or wallet",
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
        question: "What does Atharava Jewels sell today?",
        answer:
          "We deal in silver and gold jewellery. You can browse and buy both collections directly on this website.",
      },
      {
        question: "Who is behind Atharava Jewels?",
        answer:
          "Atharava Jewels was founded by Lt. Lokesh Babbar. Mr. Atharava Babbar and Mr. Retesh Babbar are its co-founders.",
      },
      {
        question: "Can I return or exchange my order?",
        answer:
          "Yes. You can request a return or an exchange within 7 days of delivery, subject to our Return & Exchange Policy. Personalised or engraved pieces cannot be returned or exchanged unless they arrive damaged, defective or different from what you ordered.",
        policy: "returns",
      },
      {
        question: "Do you offer lifetime exchange and buyback?",
        answer:
          "Yes. You can exchange eligible Atharava Jewels pieces for new jewellery from our website, or sell them back to us, at any time. See our Lifetime Exchange & Buyback Policy for values and conditions.",
        policy: "lifetime-exchange-buyback",
      },
      {
        question: "Where do you deliver, and how can I pay?",
        answer:
          "We currently deliver to addresses within India only. All orders are prepaid by UPI, card, net banking or wallet; cash on delivery is not available.",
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
