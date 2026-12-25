/**
 * The subject, medium and price pages under /paintings (e.g. /paintings/calligraphy-paintings).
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
  group: "Subject" | "Medium" | "Price";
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
  "Yes. We deliver across Pakistan, and abroad on request. We confirm the delivery address, cost and time with you, usually on WhatsApp, before the order is final.";

export const COLLECTIONS: CollectionDef[] = [
  {
    slug: "calligraphy-paintings", name: "Islamic Calligraphy Paintings", label: "Calligraphy", group: "Subject",
    title: "Islamic Calligraphy Paintings for Sale in Pakistan | Maktaba Al-Fann",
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
    related: ["quranic-verse-paintings", "ayat-ul-kursi-paintings", "gold-leaf-paintings", "sufi-paintings"],
    guides: ["choosing-a-calligraphy-painting", "gifting-a-painting", "islamic-geometry-and-mughal-patterns"],
  },
  {
    slug: "ayat-ul-kursi-paintings", name: "Ayat-ul-Kursi Paintings", label: "Ayat-ul-Kursi", group: "Subject",
    title: "Ayat-ul-Kursi Calligraphy Paintings, Original Art | Maktaba Al-Fann",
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
    title: "Quranic Verse Paintings: Surah Rahman, Yaseen & More | Maktaba Al-Fann",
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
    title: "Paintings of Lahore: Walled City, Gates & Mosques | Maktaba Al-Fann",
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
    related: ["lahore-paintings", "mosque-paintings", "contemporary-paintings", "oil-paintings"],
    guides: ["old-lahore-in-paint", "what-size-painting-for-your-wall"],
  },
  {
    slug: "landscape-paintings", name: "Landscape Paintings", label: "Landscapes", group: "Subject",
    title: "Landscape Paintings by Pakistani Artists for Sale | Maktaba Al-Fann",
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
    related: ["flower-paintings", "paintings-under-50000-rupees", "oil-paintings", "acrylic-paintings"],
    guides: ["how-to-buy-pakistani-art-online", "what-size-painting-for-your-wall", "choosing-the-right-frame"],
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
    guides: ["choosing-a-calligraphy-painting", "gifting-a-painting"],
  },
  {
    slug: "figurative-paintings", name: "Figurative Paintings", label: "People & portraits", group: "Subject",
    title: "Figurative & Portrait Paintings by Pakistani Artists | Maktaba Al-Fann",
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
    related: ["sufi-paintings", "contemporary-paintings", "horse-paintings"],
    guides: ["how-to-buy-pakistani-art-online", "what-size-painting-for-your-wall"],
  },
  {
    slug: "abstract-paintings", name: "Abstract Paintings", label: "Abstract", group: "Subject",
    title: "Abstract Paintings by Pakistani Artists for Sale | Maktaba Al-Fann",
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
    related: ["contemporary-paintings", "mixed-media-paintings", "acrylic-paintings"],
    guides: ["what-size-painting-for-your-wall", "oil-acrylic-or-watercolour", "choosing-the-right-frame"],
  },
  {
    slug: "contemporary-paintings", name: "Contemporary Pakistani Paintings", label: "Contemporary", group: "Subject",
    title: "Contemporary Pakistani Paintings for Sale Online | Maktaba Al-Fann",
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
    related: ["abstract-paintings", "figurative-paintings", "mixed-media-paintings"],
    guides: ["how-to-buy-pakistani-art-online", "oil-acrylic-or-watercolour", "choosing-the-right-frame"],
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
    guides: ["oil-acrylic-or-watercolour", "sending-pakistani-art-abroad", "choosing-the-right-frame"],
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
    guides: ["oil-acrylic-or-watercolour", "how-to-buy-pakistani-art-online"],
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
    guides: ["oil-acrylic-or-watercolour", "old-lahore-in-paint", "choosing-the-right-frame"],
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
    related: ["calligraphy-paintings", "quranic-verse-paintings", "sufi-paintings"],
    guides: ["choosing-a-calligraphy-painting", "gifting-a-painting"],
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
      "You do not need a large budget to own an original. Every painting on this page is hand-made by a named artist and costs Rs 50,000 or less, before framing and delivery.",
      "Lower prices usually mean a smaller canvas, a younger artist, or a painter who works quickly in one subject. They do not mean a print. It is a good place to buy a first painting, a pair for a hallway, or a gift that will outlast most others.",
      "Prices are for the painting itself. If you add a frame, its price is shown on the painting's page before you order.",
    ],
    faq: [
      { q: "Is the price final?", a: "It is the price of the painting. A frame and delivery are added separately and shown to you before you confirm the order." },
      { q: "Do you deliver outside Lahore?", a: DELIVERY_ANSWER },
    ],
    match: (w) => isPainting(w) && w.price != null && w.price <= 50000 && !w.isSold,
    related: ["landscape-paintings", "flower-paintings", "calligraphy-paintings", "oil-paintings"],
    guides: ["how-to-buy-pakistani-art-online", "gifting-a-painting"],
  },
];
