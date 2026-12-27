/**
 * The subject, medium, price, size and colour pages under /paintings (e.g. /paintings/calligraphy-paintings).
 *
 * Each page picks its works by rule, so new artworks join the right pages by themselves.
 * The words below are shown on the page and sent to search engines. Numbers (how many works,
 * artists, price range) are never written here: the page works them out from the live collection.
 */
export type CollectionWork = {
  id: number; title: string; artistId: number; artistName: string;
  theme: string; style: string | null; category: string; material: string | null; base: string | null; medium: string;
  widthCm: number | null; heightCm: number | null; price: number | null; isSold: boolean;
  imageUrl: string; thumbnailUrl: string; shortDescription: string; updatedAt: Date | null;
};

export type CollectionDef = {
  slug: string;
  /** Heading on the page. */
  name: string;
  /** Short name for links. */
  label: string;
  group: "Subject" | "Medium" | "Price" | "Size" | "Colour";
  title: string;
  description: string;
  intro: string[];
  faq: { q: string; a: string }[];
  match: (w: CollectionWork) => boolean;
  /** Other pages to link to. */
  related: string[];
  /** Guides (/guides/<slug>) that go with this page. */
  guides: string[];
};

const has = (re: RegExp) => (w: CollectionWork) => re.test(w.title);
const theme = (re: RegExp) => (w: CollectionWork) => re.test(w.theme);
const isPainting = (w: CollectionWork) => /painting/i.test(w.category);

const QURAN = /\b(ayat|qudsiya|ayah|surah|sura|bismillah|kursi|quran|fate?ha|fatiha|rahman|rehman|yase+n|ikhlas|kalma)/i;
const LAHORE = /lahore|wazir khan|badshahi|delhi gate|lohari gate|bh?a+ti gate|shahi qila|sheesh mahal|shalamar|old city|sunehri/i;
const MOSQUE = /mosque|masjid|badshahi|wazir khan/i;

const PRICE_ANSWER =
  "Where a price is shown, that is the price of the painting in Pakistani rupees. Many works say “Price upon request”: press Enquire Now on the painting's page and we send you the price and details.";
const DELIVERY_ANSWER =
  "Yes. Delivery is free anywhere in Pakistan, by TCS, and takes 3 to 5 days. Abroad we send by DHL, 2 to 3 weeks after payment, and tell you the cost before you pay.";

export const COLLECTIONS: CollectionDef[] = [
  {
    slug: "calligraphy-paintings", name: "Islamic Calligraphy Paintings", label: "Calligraphy", group: "Subject",
    title: "Islamic Calligraphy Paintings in Pakistan | Maktaba Al-Fann",
    description: "Original Islamic calligraphy paintings by Pakistani artists: Quranic verses, the names of Allah and modern huroof work in oil, acrylic, ink and gold leaf.",
    intro: [
      "Calligraphy is the largest single subject in our gallery. Some of these paintings set a verse of the Quran in a clear, traditional hand. Others break the letters apart and use their curves as pure form, a way of working often called huroof or mashq.",
      "The words matter as much as the picture. Every work's title says which verse, surah or name it carries when the artist has given one, so you can choose by meaning first and by colour second. If you would like the full text or a translation of a piece before you decide, ask us and we will check it with the artist or gallery.",
      "Because these paintings carry sacred words, most families hang them high on a wall, in a clean and calm part of the home such as the lounge or the prayer area, and away from bathrooms and low passages.",
    ],
    faq: [
      { q: "Are these originals or prints?", a: "Every work on this page is listed as an original artwork by the named artist. Prints are sold separately in our shop as reproductions, and are always labelled that way." },
      { q: "Do the paintings come framed?", a: "Each painting's page says whether a frame is included. If not, you can choose one there, see it on the painting in 3D and have it made to measure." },
    ],
    match: (w) => theme(/calligraph/i)(w) || w.style === "Calligraphy",
    related: ["quranic-verse-paintings", "ayat-ul-kursi-paintings", "gold-leaf-paintings", "sufi-paintings", "gold-paintings"],
    guides: ["modern-masters-of-pakistani-painting", "choosing-a-calligraphy-painting", "gifting-a-painting", "islamic-geometry-and-mughal-patterns"],
  },
  {
    slug: "ayat-ul-kursi-paintings", name: "Ayat-ul-Kursi Paintings", label: "Ayat-ul-Kursi", group: "Subject",
    title: "Ayat-ul-Kursi Calligraphy Paintings | Maktaba Al-Fann",
    description: "Original paintings of Ayat-ul-Kursi, the Throne Verse, by Pakistani calligraphers and painters. See each one framed on a wall in 3D and enquire online.",
    intro: [
      "Ayat-ul-Kursi, the Throne Verse, is verse 255 of Surah al-Baqarah. It speaks of Allah as the Ever-Living, whom neither drowsiness nor sleep overtakes, and whose Throne extends over the heavens and the earth. Few verses are read more often in Muslim homes, and few are asked for more often as a painting.",
      "It is a long verse, so artists handle it in very different ways. Some write it in full as one flowing block. Others circle it around a centre or let the first words stand large with the rest in fine script. Several paintings here pair it with Surah Fateha, and the title of each work tells you which. Works titled “Ayat-ul Qudsiya” carry the same verse, so they are included.",
    ],
    faq: [
      { q: "Is the whole verse written in every painting?", a: "Not always. In more abstract works part of the verse may be used as pattern. If you need the complete verse, ask us about the piece and we will confirm it before you order." },
      { q: "Where should an Ayat-ul-Kursi painting hang?", a: "Many families choose the main wall of the lounge or the wall facing the entrance, at or above eye level. A long horizontal piece suits the space above a sofa; a square one suits a hallway." },
    ],
    match: has(/kursi|qudsiya/i),
    related: ["quranic-verse-paintings", "calligraphy-paintings", "gold-leaf-paintings"],
    guides: ["choosing-a-calligraphy-painting", "gifting-a-painting"],
  },
  {
    slug: "quranic-verse-paintings", name: "Quranic Verse Paintings", label: "Quranic verses", group: "Subject",
    title: "Quranic Verse Paintings: Rahman, Yaseen | Maktaba Al-Fann",
    description: "Original paintings of Quranic verses by Pakistani artists, including Surah Rahman, Surah Yaseen, Surah Fateha, Surah Muzammil and Ayat-ul-Kursi.",
    intro: [
      "This page brings together the paintings that carry the text of the Quran: whole surahs, chosen verses and the opening words of a chapter.",
      "Surah Rahman and Surah Yaseen appear most often. Surah Rahman, the 55th chapter, returns again and again to one question, “Which of the favours of your Lord will you deny?”, and that repeated line gives painters a natural rhythm to build on. Surah Yaseen, the 36th chapter, is long, so a complete Yaseen is usually a large work with very fine writing. Surah Fateha, the opening chapter, has only seven verses and stays readable even on a small canvas.",
      "Titles say “verses” when a painting holds part of a surah, and “complete” when the artist has written all of it.",
    ],
    faq: [
      { q: "Can I ask for a certain surah?", a: "Yes. If you don't see the one you want, send us an enquiry with the surah, the size and the colours you have in mind, and we will tell you what our artists and partner galleries can offer." },
      { q: "Do you deliver outside Lahore?", a: DELIVERY_ANSWER },
    ],
    match: has(QURAN),
    related: ["ayat-ul-kursi-paintings", "calligraphy-paintings", "gold-leaf-paintings"],
    guides: ["choosing-a-calligraphy-painting", "gifting-a-painting", "islamic-geometry-and-mughal-patterns"],
  },
  {
    slug: "lahore-paintings", name: "Paintings of Old Lahore", label: "Old Lahore", group: "Subject",
    title: "Paintings of Lahore: Old City & Mosques | Maktaba Al-Fann",
    description: "Original paintings of Lahore by Pakistani artists: the Walled City and its gates, Wazir Khan Mosque, Badshahi Mosque, Lahore Fort and the old bazaars.",
    intro: [
      "Lahore is our home city, and painters have never stopped looking at it. The works here follow the same walk a visitor takes: in through Delhi Gate, past the tiled minarets of Wazir Khan Mosque, through crowded lanes with their wooden balconies, and out towards the Fort and the Badshahi Mosque.",
      "The old city once had thirteen gates, and several of those you can still visit, among them Delhi Gate, Lohari Gate and Bhati Gate, turn up in these paintings with rickshaws and shopkeepers gathered around them.",
      "Watercolour painters tend to catch the haze, rain and wet streets. Oil painters lean towards warm brick and evening light. If you grew up in Lahore, or miss it from abroad, this is the page to start with.",
    ],
    faq: [
      { q: "Can you send a Lahore painting abroad?", a: DELIVERY_ANSWER },
      { q: "Are the places in the paintings real?", a: "Most are. The title names the building or gate when the artist has given it. Some are painted freely from memory, so details may differ from the real street." },
    ],
    match: (w) => has(LAHORE)(w) && !/masjid-e-nabvi/i.test(w.title),
    related: ["mosque-paintings", "cityscape-paintings", "watercolour-paintings", "oil-paintings"],
    guides: ["old-lahore-in-paint", "sending-pakistani-art-abroad"],
  },
  {
    slug: "mosque-paintings", name: "Badshahi & Wazir Khan Mosque Paintings", label: "Mosques", group: "Subject",
    title: "Badshahi & Wazir Khan Mosque Paintings | Maktaba Al-Fann",
    description: "Original paintings of Badshahi Mosque, Wazir Khan Mosque and other mosques by Pakistani artists, in oil, acrylic and watercolour. Enquire or order online.",
    intro: [
      "Two buildings lead this page. Wazir Khan Mosque was built in the 1630s and early 1640s, in the reign of Shah Jahan, and is loved for its kashi-kari: glazed tile work that covers the walls and minarets in blue, yellow and green. Badshahi Mosque followed in the 1670s under Aurangzeb. It is far larger and plainer, all red sandstone and white marble domes.",
      "Painters treat them differently for that reason. Wazir Khan is usually seen close up, with a minaret, an archway or the busy square in front of it. Badshahi is more often a skyline: domes at dusk, pigeons in the courtyard, a rickshaw passing the gate.",
      "You will also find Sunehri Masjid, with its gilded domes, and a few mosques from outside Lahore.",
    ],
    faq: [
      { q: "Which size works best for a mosque painting?", a: "A wide view with domes and sky needs room, so think of 90 cm or more across for a lounge wall. A single minaret or archway is usually an upright picture and suits a narrow wall or a corridor." },
      { q: "How do prices work?", a: PRICE_ANSWER },
    ],
    match: has(MOSQUE),
    related: ["lahore-paintings", "cityscape-paintings", "calligraphy-paintings", "watercolour-paintings"],
    guides: ["old-lahore-in-paint", "what-size-painting-for-your-wall", "islamic-geometry-and-mughal-patterns"],
  },
  {
    slug: "cityscape-paintings", name: "Cityscape Paintings", label: "Cityscapes", group: "Subject",
    title: "Cityscape Paintings by Pakistani Artists | Maktaba Al-Fann",
    description: "Original cityscape paintings by Pakistani artists: bazaars, jharokas, rainy streets, rooftops, harbours and modern city views in oil, acrylic and watercolour.",
    intro: [
      "These are paintings of streets, rooftops, windows and harbours. Some show a place you can name, such as a clock tower, a gate or a bazaar. Many are cities of the imagination, built from stacked blocks of blue, white or red.",
      "The carved wooden jharoka, the projecting window of old Punjabi houses, is a subject of its own here: often a single window with crows, pigeons or a peacock on the ledge.",
      "Cityscapes are easy to live with. They hold plenty of detail to come back to, and the more abstract ones sit comfortably in a modern room.",
    ],
    faq: [
      { q: "Can I see how a painting looks on a wall?", a: "Yes. Open any painting and press “See it in a room” for a 3D view of a living room, or “View framed in 3D” to try it with different frames." },
      { q: "How do prices work?", a: PRICE_ANSWER },
    ],
    match: theme(/cityscape/i),
    related: ["lahore-paintings", "mosque-paintings", "contemporary-paintings", "oil-paintings", "karachi-sindh-paintings"],
    guides: ["old-lahore-in-paint", "what-size-painting-for-your-wall"],
  },
  {
    slug: "landscape-paintings", name: "Landscape Paintings", label: "Landscapes", group: "Subject",
    title: "Landscape Paintings by Pakistani Artists | Maktaba Al-Fann",
    description: "Original landscape paintings by Pakistani artists: mustard fields, lakes, village paths, autumn trees and sunsets in oil, acrylic and natural pigments.",
    intro: [
      "Mustard fields in flower, a canal with trees along the bank, a mud path between crops, a lake at sunset: the countryside of Punjab runs through this page, along with some views that are pure invention.",
      "Landscapes are where many people buy their first painting. The subject is calm, it suits almost any room, and there is a wide choice of prices. Look at the light before you look at the detail. A painting with one clear source of light, low sun or a bright gap in the trees, will hold a wall from across the room.",
      "If you want colour, the flower fields and autumn trees are the strongest. For a quieter room, look at the canal banks and misty mornings.",
    ],
    faq: [
      { q: "What do landscape paintings cost here?", a: "This page has some of the most affordable originals in the gallery, and the current price range is shown above. " + PRICE_ANSWER },
      { q: "Do you deliver outside Lahore?", a: DELIVERY_ANSWER },
    ],
    match: theme(/landscape/i),
    related: ["flower-paintings", "paintings-under-50000-rupees", "oil-paintings", "acrylic-paintings", "village-paintings", "lake-river-sea-paintings"],
    guides: ["modern-masters-of-pakistani-painting", "how-to-buy-pakistani-art-online", "what-size-painting-for-your-wall", "choosing-the-right-frame"],
  },
  {
    slug: "flower-paintings", name: "Flower Paintings", label: "Flowers", group: "Subject",
    title: "Flower & Floral Paintings by Pakistani Artists | Maktaba Al-Fann",
    description: "Original flower paintings by Pakistani artists: roses, lilies, lotus, tulips, blossom trees and flower fields for living rooms, bedrooms and gifts.",
    intro: [
      "Roses by a lake, a lotus bud under a cloud, red blossom against a field, a vase of flowers in pink and green. The flower paintings here run from detailed studies to landscapes where the flowers are only dots of colour.",
      "They are a safe choice for a gift, and one of the easiest subjects to match to a room: pick up one colour from the curtains, a rug or a cushion and look for it in the petals rather than the background.",
    ],
    faq: [
      { q: "Is a flower painting a good wedding gift?", a: "It usually is, because it does not depend on knowing the couple's taste in calligraphy or modern art. Ask us about a frame and delivery to their address." },
      { q: "How do prices work?", a: PRICE_ANSWER },
    ],
    match: has(/flower|floral|\brose|lily|lilies|lotus|tulip|blossom|bloom|waterlil/i),
    related: ["landscape-paintings", "paintings-under-50000-rupees", "contemporary-paintings"],
    guides: ["gifting-a-painting", "what-size-painting-for-your-wall"],
  },
  {
    slug: "sufi-paintings", name: "Sufi & Whirling Dervish Paintings", label: "Sufi & dervishes", group: "Subject",
    title: "Whirling Dervish & Sufi Paintings, Original Art | Maktaba Al-Fann",
    description: "Original Sufi paintings by Pakistani artists: whirling dervishes, dhamaal and dervishes with huroof calligraphy, in acrylic, mixed media and gold leaf.",
    intro: [
      "The turning dervish comes from the Mevlevi order, the followers of Rumi, for whom the slow turn is a form of remembrance. In Pakistan the same devotion has its own form, the dhamaal danced at Sufi shrines, and both appear in these paintings.",
      "It is a subject about movement. Artists show it with wide sweeps of the skirt, with rings of colour, or by letting letters of the alphabet spin out around the figure. Many are kept to two or three colours, often white with red, blue or gold, which makes them strong pictures for a plain wall.",
    ],
    faq: [
      { q: "Are there Sufi paintings with calligraphy?", a: "Yes. Several works combine a dervish with huroof, the letters of the alphabet. Look for “huroof” in the title or ask us to point them out." },
      { q: "Can I buy two as a pair?", a: "Often, yes, because several artists painted the subject more than once at similar sizes. Send an enquiry with the works you like and we will suggest a pair." },
    ],
    match: (w) => theme(/sufi/i)(w) || has(/sufi|dervish|darvesh|malang|dhamaal/i)(w),
    related: ["calligraphy-paintings", "figurative-paintings", "gold-leaf-paintings", "mixed-media-paintings"],
    guides: ["sufi-art-dervishes-and-malangs", "choosing-a-calligraphy-painting", "gifting-a-painting"],
  },
  {
    slug: "figurative-paintings", name: "Figurative Paintings", label: "People & portraits", group: "Subject",
    title: "Figurative & Portrait Paintings, Pakistan | Maktaba Al-Fann",
    description: "Original figurative paintings and portraits by Pakistani artists: Sindhi and Thari village life, dancers, musicians, families and modern figure studies.",
    intro: [
      "Paintings of people. A large part of this page is village life from Sindh and Thar: women carrying water pots, old men in turbans, families on the move. Other works are modern figure studies, where the pose or the colour matters more than who the person is.",
      "A figurative painting is the most personal kind to choose. Give yourself time with it. If you find yourself wondering what the person is thinking, it is probably the right one.",
    ],
    faq: [
      { q: "Can I see how a painting looks on a wall?", a: "Yes. Open any painting and press “See it in a room” for a 3D view of a living room, or “View framed in 3D” to try it with different frames." },
      { q: "How do prices work?", a: PRICE_ANSWER },
    ],
    match: theme(/figurative/i),
    related: ["sufi-paintings", "contemporary-paintings", "horse-paintings", "karachi-sindh-paintings"],
    guides: ["how-to-buy-pakistani-art-online", "what-size-painting-for-your-wall"],
  },
  {
    slug: "abstract-paintings", name: "Abstract Paintings", label: "Abstract", group: "Subject",
    title: "Abstract Paintings by Pakistani Artists | Maktaba Al-Fann",
    description: "Original abstract paintings by Pakistani artists in red, gold, blue and turquoise. See any of them in a room in 3D, choose a frame and enquire online.",
    intro: [
      "Colour, texture and movement, without a subject to explain. The abstract works here range from thick swirls of paint to calm fields of one colour, and a few sit on the border: a polo match or a skyline that has almost dissolved.",
      "Choose an abstract by its weight as well as its colour. A dark, busy canvas pulls the eye and wants a wall to itself. A pale one can share a room with other pictures. Try it upside down in your mind too: a good abstract still feels balanced.",
    ],
    faq: [
      { q: "Can I match a painting to my room?", a: "Open the painting and press “See it in a room”." },
      { q: "How do prices work?", a: PRICE_ANSWER },
    ],
    match: (w) => theme(/abstract/i)(w) || w.style === "Abstract",
    related: ["contemporary-paintings", "mixed-media-paintings", "acrylic-paintings", "blue-paintings"],
    guides: ["modern-masters-of-pakistani-painting", "what-size-painting-for-your-wall", "oil-acrylic-or-watercolour", "choosing-the-right-frame"],
  },
  {
    slug: "contemporary-paintings", name: "Contemporary Pakistani Paintings", label: "Contemporary", group: "Subject",
    title: "Contemporary Pakistani Paintings for Sale | Maktaba Al-Fann",
    description: "Original contemporary paintings by Pakistani artists: modern figures, symbolic still life, dotted landscapes and new calligraphy, available to buy online.",
    intro: [
      "Work by painters who are making their own rules. On this page a lotus floats under a storm cloud, a landscape turns into dots, and calligraphy becomes geometry.",
      "Contemporary Pakistani art draws on a lot at once: miniature painting, truck art colour, calligraphy, and the modern art taught in Lahore and Karachi. That mix is what makes it recognisable.",
      "If you are beginning a collection, buy the work you keep returning to, and read the artist's page to see how it fits with the rest of what they do.",
    ],
    faq: [
      { q: "How do I learn more about the artist?", a: "Every painting links to its artist's page, with their story and other works. If you want to know more about a certain piece, ask us and we will pass the question on." },
      { q: "How do prices work?", a: PRICE_ANSWER },
    ],
    match: (w) => theme(/modern/i)(w) || w.style === "Contemporary",
    related: ["abstract-paintings", "figurative-paintings", "mixed-media-paintings", "large-paintings"],
    guides: ["modern-masters-of-pakistani-painting", "how-to-buy-pakistani-art-online", "oil-acrylic-or-watercolour", "choosing-the-right-frame"],
  },
  {
    slug: "horse-paintings", name: "Horse Paintings", label: "Horses", group: "Subject",
    title: "Horse Paintings by Pakistani Artists | Maktaba Al-Fann",
    description: "Original horse paintings by Pakistani artists: running horses, polo players, tongas and horses drawn in huroof calligraphy, in oil, acrylic and mixed media.",
    intro: [
      "Horses running, horses at rest, polo players in full swing and the tonga that once filled every bazaar in Punjab. In some of these paintings the animal is built entirely from calligraphy, with letters forming the neck and mane.",
      "The horse stands for strength and good fortune in many homes, which is why these pictures are often chosen for an office or a study as well as a lounge.",
    ],
    faq: [
      { q: "What are huroof horses?", a: "They are horses made out of letters. The artist uses the strokes of Arabic and Urdu script, often without spelling a word, to draw the shape and movement of the animal." },
      { q: "How do prices work?", a: PRICE_ANSWER },
    ],
    match: (w) => /horse/i.test(w.theme) || has(/horse|polo|tonga|jockey/i)(w),
    related: ["calligraphy-paintings", "contemporary-paintings", "figurative-paintings"],
    guides: ["what-size-painting-for-your-wall", "gifting-a-painting"],
  },
  {
    slug: "oil-paintings", name: "Oil Paintings", label: "Oil", group: "Medium",
    title: "Original Oil Paintings for Sale in Pakistan | Maktaba Al-Fann",
    description: "Original oil paintings by Pakistani artists: landscapes, Lahore cityscapes, calligraphy and figures on canvas. View them framed in 3D and enquire online.",
    intro: [
      "Oil paint dries slowly, and that is its strength. The painter can blend a sky for hours, scrape back, and build thick strokes that catch the light. It gives the depth and warmth that many people picture when they think of a painting.",
      "Most of the oils here are on canvas. Landscapes and views of Lahore are the largest groups.",
      "Oil is hard-wearing. Keep it out of direct sun and away from damp walls and kitchen steam, and dust it with a soft dry brush. Never use water or household cleaner on it.",
    ],
    faq: [
      { q: "Does an oil painting need glass?", a: "No. Oils on canvas are normally framed without glass, so the surface can breathe and the brushwork can be seen." },
      { q: "Can an oil painting be sent rolled?", a: "Often, yes, if the paint is fully dry and not too thick. It depends on the painting, so we confirm the packing with you before sending it." },
    ],
    match: (w) => w.material === "Oil",
    related: ["acrylic-paintings", "landscape-paintings", "lahore-paintings"],
    guides: ["looking-after-a-painting", "oil-acrylic-or-watercolour", "sending-pakistani-art-abroad", "choosing-the-right-frame"],
  },
  {
    slug: "acrylic-paintings", name: "Acrylic Paintings", label: "Acrylic", group: "Medium",
    title: "Original Acrylic Paintings by Pakistani Artists | Maktaba Al-Fann",
    description: "Original acrylic paintings by Pakistani artists: bright calligraphy, abstracts, landscapes and modern figures on canvas, ready to hang and easy to care for.",
    intro: [
      "Acrylic dries in minutes, so painters can work fast, layer colour over colour and keep edges sharp. Bright calligraphy, flat modern shapes and strong abstracts are often acrylic for that reason.",
      "It is also a practical choice for a home. Once dry, the paint stays flexible and does not yellow with age the way some oils can. Keep it out of strong direct sun and wipe off dust with a soft dry cloth.",
    ],
    faq: [
      { q: "Is acrylic less valuable than oil?", a: "Not by itself. Price depends on the artist, the size and the work. Many well-known painters choose acrylic because it suits the way they paint." },
      { q: "How do prices work?", a: PRICE_ANSWER },
    ],
    match: (w) => w.material === "Acrylic",
    related: ["oil-paintings", "mixed-media-paintings", "abstract-paintings"],
    guides: ["looking-after-a-painting", "oil-acrylic-or-watercolour", "how-to-buy-pakistani-art-online"],
  },
  {
    slug: "watercolour-paintings", name: "Watercolour Paintings", label: "Watercolour", group: "Medium",
    title: "Watercolour Paintings of Lahore & Pakistan | Maktaba Al-Fann",
    description: "Original watercolour paintings by Pakistani artists: Lahore streets in the rain, mosques, gates and bazaars on paper. View them framed and enquire online.",
    intro: [
      "Watercolour leaves nowhere to hide. The paint is thin, the white of the paper is the light, and a stroke cannot be taken back. When it works, nothing catches weather better.",
      "Most of the watercolours here are street scenes: wet roads, a rickshaw in the rain, a clock tower in the haze, the old gates and mosques of Lahore.",
      "These are works on paper, so they are framed under glass, usually with a mount so that the paper does not touch it. Hang them away from direct sunlight, which fades watercolour faster than oil or acrylic.",
    ],
    faq: [
      { q: "Do watercolours need glass?", a: "Yes. Paper has to be protected from dust, damp and fingers. Ask us about a mount and glass when you choose the frame." },
      { q: "Will the colours fade?", a: "Not quickly, if the painting hangs out of direct sun. A shaded wall is best." },
    ],
    match: (w) => w.material === "Watercolour",
    related: ["lahore-paintings", "mosque-paintings", "cityscape-paintings"],
    guides: ["looking-after-a-painting", "oil-acrylic-or-watercolour", "old-lahore-in-paint", "choosing-the-right-frame"],
  },
  {
    slug: "gold-leaf-paintings", name: "Gold Leaf Paintings", label: "Gold leaf", group: "Medium",
    title: "Gold Leaf Calligraphy & Paintings, Original Art | Maktaba Al-Fann",
    description: "Original paintings with gold leaf by Pakistani artists, mostly calligraphy and Sufi subjects. The gold changes with the light. Enquire for price and details.",
    intro: [
      "Leaf is metal beaten so thin that it is laid on the painting with a brush rather than painted on. It reflects light instead of only holding colour, so the picture looks different in the morning, in the evening and under a lamp.",
      "The use of gold with sacred writing has a long history in Quran manuscripts, and most of the works here continue it: names of Allah and verses in gold on black, red or deep blue.",
      "A photograph never quite shows it, so if you are unsure, ask us about the piece before you decide.",
    ],
    faq: [
      { q: "How do I look after gold leaf?", a: "Don't touch or wipe the leaf. Dust it only with a very soft dry brush, and hang the painting where people will not brush against it." },
      { q: "Is it real gold?", a: "Leaf can be real gold or a gold-coloured metal. If that matters to you, ask about the work you like and we will check with the artist or gallery." },
    ],
    match: (w) => w.material === "Gold Leaf" || /\bleaf\b/i.test(w.medium),
    related: ["calligraphy-paintings", "quranic-verse-paintings", "sufi-paintings", "gold-paintings"],
    guides: ["looking-after-a-painting", "choosing-a-calligraphy-painting", "gifting-a-painting"],
  },
  {
    slug: "mixed-media-paintings", name: "Mixed Media Paintings", label: "Mixed media", group: "Medium",
    title: "Mixed Media Paintings by Pakistani Artists | Maktaba Al-Fann",
    description: "Original mixed media paintings by Pakistani artists, combining paint with ink, leaf, texture and collage. Calligraphy, cityscapes and abstract works.",
    intro: [
      "Mixed media simply means that the artist used more than one material. It might be acrylic with ink, a thick textured ground under thin paint, or paint worked together with leaf, paper or cloth.",
      "These paintings reward a close look, because the surface is part of the picture. In calligraphy the texture is often there to suggest an old wall or a worn page.",
      "Since every piece is built differently, ask us what it is made of if you plan to hang it somewhere humid or bright.",
    ],
    faq: [
      { q: "Does mixed media need glass?", a: "Works on paper do. Works on canvas usually don't, although a delicate surface may be safer in a deep frame. We can advise for the piece you choose." },
      { q: "How do prices work?", a: PRICE_ANSWER },
    ],
    match: (w) => w.material === "Mixed Media",
    related: ["acrylic-paintings", "gold-leaf-paintings", "contemporary-paintings"],
    guides: ["oil-acrylic-or-watercolour", "how-to-buy-pakistani-art-online"],
  },
  {
    slug: "paintings-under-50000-rupees", name: "Original Paintings under Rs 50,000", label: "Under Rs 50,000", group: "Price",
    title: "Original Paintings under Rs 50,000 in Pakistan | Maktaba Al-Fann",
    description: "Original paintings by Pakistani artists priced at Rs 50,000 or less: landscapes, flowers, calligraphy and more. Real, hand-painted works, not prints.",
    intro: [
      "You do not need a large budget to own an original. Every painting on this page is hand-made by a named artist and costs Rs 50,000 or less, before framing.",
      "Lower prices usually mean a smaller canvas, a younger artist, or a painter who works quickly in one subject. They do not mean a print. It is a good place to buy a first painting, a pair for a hallway, or a gift that will outlast most others.",
      "Prices are for the painting itself. If you add a frame, its price is shown on the painting's page before you order.",
    ],
    faq: [
      { q: "Is the price final?", a: "It is the price of the painting, and delivery inside Pakistan is free. A frame is added separately and shown to you before you confirm the order." },
      { q: "Do you deliver outside Lahore?", a: DELIVERY_ANSWER },
    ],
    match: (w) => isPainting(w) && w.price != null && w.price <= 50000 && !w.isSold,
    related: ["landscape-paintings", "flower-paintings", "calligraphy-paintings", "oil-paintings", "small-paintings"],
    guides: ["how-to-buy-pakistani-art-online", "gifting-a-painting"],
  },
  {
    slug: "karachi-sindh-paintings", name: "Paintings of Karachi & Sindh", label: "Karachi & Sindh", group: "Subject",
    title: "Karachi & Sindh Paintings: Empress Market, Thar | Maktaba Al-Fann",
    description: "Original paintings of Karachi and Sindh by Pakistani artists: Empress Market, Frere Hall, Merewether Clock Tower, and the people of Sindh and Thar.",
    intro: [
      "Karachi has its own old stones. Empress Market, Frere Hall and the Merewether Clock Tower were all built in the second half of the nineteenth century, and painters like them for their towers, their arches and the crowds that still pass below.",
      "Beyond the city the subject changes from buildings to people. The Sindhi portraits on this page are about faces and clothes: a turban, an ajrak, white bangles worn up the arm, a clay pot on the way home from the well. In Thar the colours grow stronger as the land grows paler.",
      "It is a small page for now, and it grows as our artists send new work. If you are looking for a certain place in Sindh, ask us.",
    ],
    faq: [
      { q: "Can an artist paint a place in Karachi for me?", a: "Ask us. Send the place, the size and a photograph if you have one, and we will tell you which of our artists could take it on and what it would cost." },
      { q: "Do you deliver to Karachi?", a: DELIVERY_ANSWER },
    ],
    match: has(/karachi|empress market|frere hall|merewether|sindhi?\b|\bthar\b|thari\b/i),
    related: ["figurative-paintings", "cityscape-paintings", "lahore-paintings", "watercolour-paintings"],
    guides: ["sending-pakistani-art-abroad", "gifting-a-painting"],
  },
  {
    slug: "village-paintings", name: "Village & Mustard Field Paintings", label: "Village life", group: "Subject",
    title: "Village & Mustard Field Paintings of Punjab | Maktaba Al-Fann",
    description: "Original paintings of the Punjab countryside by Pakistani artists: yellow mustard fields, mud lanes, wheat, rice and old trees, in oil, acrylic and watercolour.",
    intro: [
      "For a few weeks around January and February, the fields of Punjab turn yellow. Mustard, or sarson, is the picture most people carry in their heads when they think of the village, and it is the picture painters return to every winter.",
      "The rest of the year is here as well: green wheat, brown rice ready for cutting, a lane between mud walls, a cow in the shade. These are quiet paintings. They work well in rooms where people sit and talk, and they mean most to families who moved to the city, or abroad, and still miss the fields.",
      "Yellow is a strong colour, so a mustard field does not need to be large to change a wall. Give it plain surroundings and it will light the room.",
    ],
    faq: [
      { q: "Which room suits a mustard field painting?", a: "A lounge or a dining room with cream, white or light grey walls. Yellow also warms a room that gets little sun." },
      { q: "How do prices work?", a: PRICE_ANSWER },
    ],
    match: has(/village|mustard|sarso|rural|wheat|rice field|green fields?\b/i),
    related: ["landscape-paintings", "flower-paintings", "yellow-orange-paintings", "paintings-under-50000-rupees"],
    guides: ["what-size-painting-for-your-wall", "gifting-a-painting"],
  },
  {
    slug: "lake-river-sea-paintings", name: "Lake, River & Sea Paintings", label: "Water", group: "Subject",
    title: "Lake, River & Seascape Paintings for Sale | Maktaba Al-Fann",
    description: "Original paintings of water by Pakistani artists: still lakes among trees, rivers at dawn, canals, boats and seascapes. See each one framed on a wall in 3D.",
    intro: [
      "Water gives a painter two pictures for the price of one: the scene, and the same scene upside down. Most of the works here are about that second picture, the broken colours of trees and sky on a lake or a slow river.",
      "Lakes lead the page, usually with trees around them and flowers in front. There are rivers at sunrise and sunset, a Lahore canal, boats seen from above, and a few seascapes with ships and rocks.",
      "Blue and green are calm colours to live with, so a lake is a safe choice for a bedroom, a clinic or a waiting room.",
    ],
    faq: [
      { q: "Where should a water painting hang?", a: "Anywhere you want the room to slow down: a bedroom, a study, or the wall you face when you sit down in the evening. Keep it out of direct sun, which fades blues over the years." },
      { q: "Do you deliver outside Lahore?", a: DELIVERY_ANSWER },
    ],
    match: has(/\blake|river|\bsea\b|seascape|\bboats?\b|canal|\bships?\b/i),
    related: ["landscape-paintings", "blue-paintings", "flower-paintings", "watercolour-paintings"],
    guides: ["what-size-painting-for-your-wall", "oil-acrylic-or-watercolour"],
  },
  {
    slug: "large-paintings", name: "Large Paintings", label: "Large", group: "Size",
    title: "Large Original Paintings for Big Walls | Maktaba Al-Fann",
    description: "Large original paintings by Pakistani artists, 120 cm (about 4 feet) or more on the longer side: calligraphy, cityscapes, landscapes and modern work for big walls.",
    intro: [
      "Every work on this page measures 120 cm or more on its longer side, which is about four feet. That is the size to look for if you have a wide sofa, a double-height wall, an office reception or a dining room with nothing on the long side.",
      "One large painting usually looks better than several small ones on the same wall. It gives the room a centre, and it needs less furniture around it. As a rule, the picture should be about two thirds as wide as the sofa or table below it.",
      "Before you order, cut a sheet of newspaper to the size and tape it to the wall for a day. Check the staircase and the lift as well.",
    ],
    faq: [
      { q: "How is a large painting delivered?", a: "In Lahore our own team can deliver it and hang it for you. For other cities it goes by TCS, free of charge, and we agree the packing with you first. Some canvases can be rolled and stretched again on arrival, which makes them easier to send." },
      { q: "Do large paintings cost much more?", a: "Often, but not always. Size is one part of the price; the artist and the amount of work in the painting matter as much. " + PRICE_ANSWER },
    ],
    match: (w) => isPainting(w) && Math.max(w.widthCm ?? 0, w.heightCm ?? 0) >= 120,
    related: ["wide-paintings", "calligraphy-paintings", "cityscape-paintings", "contemporary-paintings"],
    guides: ["what-size-painting-for-your-wall", "how-to-buy-pakistani-art-online"],
  },
  {
    slug: "wide-paintings", name: "Wide Paintings for above a Sofa or Bed", label: "Wide", group: "Size",
    title: "Wide Paintings for Above a Sofa or Bed | Maktaba Al-Fann",
    description: "Wide, horizontal original paintings by Pakistani artists, made for the space above a sofa, a bed or a sideboard. See any of them on a wall in 3D before you buy.",
    intro: [
      "The space above a sofa is wide and not very tall, and most paintings are the wrong shape for it. The works here are at least one and a half times as wide as they are high, so they fill that space without climbing to the ceiling.",
      "Skylines, long verses of calligraphy, horses in motion and flat landscapes suit this shape naturally. The eye travels along them from one end to the other.",
      "Leave 15 to 25 cm between the back of the sofa and the bottom of the frame. Any higher and the picture starts to float away from the furniture.",
    ],
    faq: [
      { q: "How wide should a painting above a sofa be?", a: "Between half and three quarters of the sofa's width, frame included. For a sofa of 210 cm that means a painting of roughly 105 to 160 cm." },
      { q: "Can I see it in a room first?", a: "Yes. Open the painting and choose the room view. It shows the painting framed on a living-room wall at its real size." },
    ],
    match: (w) => isPainting(w) && !!w.widthCm && !!w.heightCm && w.widthCm >= w.heightCm * 1.5 && w.widthCm >= 60,
    related: ["large-paintings", "calligraphy-paintings", "cityscape-paintings", "horse-paintings"],
    guides: ["what-size-painting-for-your-wall"],
  },
  {
    slug: "small-paintings", name: "Small Paintings", label: "Small", group: "Size",
    title: "Small Original Paintings, Up to 46 cm | Maktaba Al-Fann",
    description: "Small original paintings by Pakistani artists, up to 46 cm (18 inches) on the longer side. Good for corridors, desks, pairs and gifts, and easy to send abroad.",
    intro: [
      "Small paintings are not lesser paintings. Everything here is 46 cm (18 inches) or less on its longer side, and many artists do some of their freshest work at this size because they can finish it in one go.",
      "They belong in places where you stand close: a corridor, a stairway, beside a mirror, above a desk or on a shelf. Two or three by the same artist, hung in a line with the same frame, look planned and still cost less than one big canvas.",
      "They are also the easiest paintings to give. A small work fits in a suitcase, and a mount and a frame can make it look twice its size.",
    ],
    faq: [
      { q: "Will a small painting look lost on a big wall?", a: "On its own it can. Hang it with others, or give it a wide mount and a frame. Our size guide shows how to group them." },
      { q: "Can small paintings be sent abroad?", a: DELIVERY_ANSWER },
    ],
    match: (w) => isPainting(w) && !!w.widthCm && !!w.heightCm && Math.max(w.widthCm, w.heightCm) <= 46,
    related: ["paintings-under-50000-rupees", "watercolour-paintings", "cityscape-paintings", "flower-paintings"],
    guides: ["what-size-painting-for-your-wall", "gifting-a-painting", "sending-pakistani-art-abroad"],
  },
  {
    slug: "blue-paintings", name: "Blue Paintings", label: "Blue", group: "Colour",
    title: "Blue Paintings by Pakistani Artists | Maktaba Al-Fann",
    description: "Original paintings in blue, turquoise and teal by Pakistani artists: calligraphy, cityscapes, lakes and abstract work for calm, cool rooms.",
    intro: [
      "Blue is one of the easiest strong colours to live with. It is also the colour of old Lahore's tiles, and painters here grow up with that turquoise in front of them.",
      "The range is wide. There is deep night blue behind gold script, the grey-blue of a wet street, bright turquoise on a dome, and the soft blue of a lake at evening.",
      "Blue sits well with white, grey and wood. In a warm, beige room it gives contrast; in a white room it gives depth. If a room already feels cold, choose a blue painting that has some gold, rust or orange in it.",
    ],
    faq: [
      { q: "Will the blue look the same as on my screen?", a: "Close, but not exact. Phones and laptops show blue differently from each other. Ask us for a photograph taken in daylight before you decide." },
      { q: "How do prices work?", a: PRICE_ANSWER },
    ],
    match: has(/\bblue|turquoise|\bteal\b/i),
    related: ["lake-river-sea-paintings", "calligraphy-paintings", "abstract-paintings", "gold-paintings"],
    guides: ["what-size-painting-for-your-wall", "choosing-colours-for-a-room"],
  },
  {
    slug: "red-paintings", name: "Red Paintings", label: "Red", group: "Colour",
    title: "Red Paintings by Pakistani Artists | Maktaba Al-Fann",
    description: "Original paintings in red, crimson and maroon by Pakistani artists: roses, dervishes, calligraphy and modern city scenes with real warmth.",
    intro: [
      "Red is the first thing you see in any room it enters. In these paintings it belongs to roses, to a dervish's robe, to brick at sunset, and sometimes to nothing at all except the paint itself.",
      "It is the colour of weddings here, so a red painting is a natural gift for a new home. It also brings a dining room or a lounge to life in the evening, under warm light.",
      "One red painting is normally enough for a room. Let the walls stay plain, repeat the colour once in something small, such as a cushion or a book, and stop there.",
    ],
    faq: [
      { q: "Is red too strong for a bedroom?", a: "A large red canvas can be. A small one, or a painting where red appears only in flowers or a figure, works well." },
      { q: "Do you deliver outside Lahore?", a: DELIVERY_ANSWER },
    ],
    match: has(/\bred\b|maroon|crimson/i),
    related: ["flower-paintings", "sufi-paintings", "abstract-paintings", "yellow-orange-paintings"],
    guides: ["sufi-art-dervishes-and-malangs", "choosing-colours-for-a-room", "gifting-a-painting"],
  },
  {
    slug: "gold-paintings", name: "Gold Paintings", label: "Gold", group: "Colour",
    title: "Gold Paintings & Gold Calligraphy, Original Art | Maktaba Al-Fann",
    description: "Original paintings in gold by Pakistani artists: gold calligraphy on black, golden domes, and modern canvases that catch the light. Enquire or order online.",
    intro: [
      "Gold changes during the day. In the morning it can look almost brown, and at night, with a lamp on, the same painting glows. That is why it has been used for sacred writing for centuries, and why so many calligraphers still reach for it.",
      "Most of the works here are calligraphy, often gold on black or on deep blue. The others are cityscapes and landscapes where the light itself is golden.",
      "This page is about the colour. Some of these paintings use gold paint and others real leaf or metal leaf. If the material matters to you, see our gold leaf page or ask us about the piece.",
    ],
    faq: [
      { q: "Is the gold real?", a: "It depends on the painting. Many use gold paint or imitation leaf, and some use genuine gold leaf. The painting's page gives the medium, and we can confirm it with the artist." },
      { q: "Which frame suits a gold painting?", a: "A plain black or dark wooden frame lets the gold do the work. A gold frame can suit it too, if the painting itself is simple." },
    ],
    match: has(/\bgold(en)?\b/i),
    related: ["gold-leaf-paintings", "calligraphy-paintings", "black-and-white-paintings", "blue-paintings"],
    guides: ["choosing-a-calligraphy-painting", "choosing-the-right-frame", "choosing-colours-for-a-room"],
  },
  {
    slug: "green-paintings", name: "Green Paintings", label: "Green", group: "Colour",
    title: "Green Paintings by Pakistani Artists | Maktaba Al-Fann",
    description: "Original paintings in green by Pakistani artists: trees, fields and gardens, dervishes in green robes and calligraphy on emerald grounds.",
    intro: [
      "Green has two lives in Pakistani painting. In landscapes it is simply the country after rain: fields, neem trees, a lawn in spring. In Sufi and calligraphic work it is a colour with meaning, tied to shrines, to the cloth laid over a saint's grave and to paradise.",
      "It is one of the easiest colours to hang. Green is halfway between warm and cool, so it gets along with wood, brass, cream walls and grey floors.",
      "If you have plants in a room, a green painting near them looks as if it belongs there.",
    ],
    faq: [
      { q: "Does green go with wooden furniture?", a: "Very well, especially with darker woods such as sheesham and walnut. Look for a green with some yellow in it." },
      { q: "How do prices work?", a: PRICE_ANSWER },
    ],
    match: has(/\bgreen\b/i),
    related: ["landscape-paintings", "village-paintings", "sufi-paintings", "blue-paintings"],
    guides: ["choosing-colours-for-a-room", "what-size-painting-for-your-wall"],
  },
  {
    slug: "yellow-orange-paintings", name: "Yellow & Orange Paintings", label: "Yellow & orange", group: "Colour",
    title: "Yellow & Orange Pakistani Paintings | Maktaba Al-Fann",
    description: "Original paintings in yellow and orange by Pakistani artists: mustard fields, sunsets, sunflowers and warm modern canvases that brighten a room.",
    intro: [
      "Yellow and orange are the colours of the best hours here: the mustard fields in winter, the last light on a wall, marigolds outside a shrine. Painters use them for joy, and they rarely miss.",
      "These are the paintings for a dark room. A north-facing lounge, a corridor with no window or an office with white tube lights will all look warmer with one of them on the wall.",
      "They are good company for brown, brick, cream and deep blue. Avoid hanging them next to something bright red, because both will shout.",
    ],
    faq: [
      { q: "Will a yellow painting make a small room feel smaller?", a: "No. Light, warm colours usually open a room up. Choose a painting with some pale space in it, such as sky or a plain background." },
      { q: "Do you deliver outside Lahore?", a: DELIVERY_ANSWER },
    ],
    match: has(/\byellow|\borange\b|sunflower|mustard/i),
    related: ["village-paintings", "flower-paintings", "red-paintings", "landscape-paintings"],
    guides: ["choosing-colours-for-a-room"],
  },
  {
    slug: "black-and-white-paintings", name: "Black & White Paintings", label: "Black & white", group: "Colour",
    title: "Black & White Paintings and Calligraphy | Maktaba Al-Fann",
    description: "Original black and white paintings by Pakistani artists: ink, mashq calligraphy and old city scenes that suit modern homes and offices.",
    intro: [
      "Take the colour away and drawing is all that is left. That is why black and white suits calligraphy so well: a letter is a line, and here nothing distracts you from it.",
      "Several works on this page are mashq, the calligrapher's practice sheet, where letters are written over one another until the page becomes rhythm. Others are streets and buildings of the old city, done like an old photograph.",
      "This is the simplest choice for a modern room or an office. Black and white goes with any furniture, and it will still go with it after you redecorate.",
    ],
    faq: [
      { q: "Which frame suits a black and white painting?", a: "A thin black frame with a wide white mount is the classic answer for works on paper. For canvas, try a slim black floating frame, with a gold edge if the room has some brass in it." },
      { q: "Are these prints?", a: "No. Every work on this page is listed as an original by the named artist. Prints are sold separately in our shop." },
    ],
    match: has(/black (and|&) white|white (and|&) black|\bblack\b.*\bwhite\b|\bwhite\b.*\bblack\b/i),
    related: ["calligraphy-paintings", "gold-paintings", "contemporary-paintings", "lahore-paintings"],
    guides: ["choosing-the-right-frame", "choosing-a-calligraphy-painting", "choosing-colours-for-a-room"],
  },
];
