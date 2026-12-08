import { STATION } from '../data/station.js';
// Page-builder schema: what elements exist, what settings each has, and helpers to edit the page tree.
//
// Tree:  { sections: [ { id, type:'section', s:{…}, cols:[ { id, type:'column', s:{…}, widgets:[ { id, type, s:{…} } ] } ] } ] }
// Responsive settings are stored as  key  (desktop),  key_t  (tablet),  key_m  (mobile).

export const uid = () => `e${Math.random().toString(36).slice(2, 8)}`;
export const BREAKPOINTS = { tablet: 1024, mobile: 640 };

/* ---------------------------------------------------------------- controls ---------------------------------------------------------------- */
const C = {
  text: (key, label, o = {}) => ({ key, label, type: 'text', ...o }),
  area: (key, label, o = {}) => ({ key, label, type: 'textarea', ...o }),
  range: (key, label, min, max, o = {}) => ({ key, label, type: 'range', min, max, step: 1, ...o }),
  select: (key, label, options, o = {}) => ({ key, label, type: 'select', options, ...o }),
  color: (key, label, o = {}) => ({ key, label, type: 'color', ...o }),
  image: (key, label, o = {}) => ({ key, label, type: 'image', ...o }),
  link: (key, label, o = {}) => ({ key, label, type: 'link', ...o }),
  swit: (key, label, o = {}) => ({ key, label, type: 'switch', ...o }),
  align: (key = 'align', label = 'Alignment', o = {}) => ({ key, label, type: 'align', responsive: true, ...o }),
  head: (label) => ({ type: 'heading', label }),
  rep: (key, label, fields, blank, o = {}) => ({ key, label, type: 'repeater', fields, blank, ...o }),
};
const opts = (...a) => a.map((v) => (Array.isArray(v) ? v : [v, v]));
const WEIGHTS = opts(['400', 'Regular'], ['500', 'Medium'], ['600', 'Semi-bold'], ['700', 'Bold'], ['800', 'Extra-bold']);
const FONTS = opts(['cond', 'Montserrat'], ['serif', 'Serif (Georgia)']);

/* controls shared by sections, columns and widgets */
export const COMMON_STYLE = [
  C.head('Background'), C.color('bg', 'Background colour'), C.image('bgImage', 'Background image'),
  C.select('bgSize', 'Image fit', opts(['cover', 'Cover'], ['contain', 'Contain'], ['auto', 'Original size'])),
  C.head('Border & shadow'), C.range('radius', 'Corner radius', 0, 80, { unit: 'px' }), C.range('borderWidth', 'Border width', 0, 12, { unit: 'px' }), C.color('borderColor', 'Border colour'),
  C.select('shadow', 'Shadow', opts(['none', 'None'], ['sm', 'Small'], ['md', 'Medium'], ['lg', 'Large'])),
];
export const COMMON_ADVANCED = [
  { type: 'spacing', key: 'm', label: 'Margin (px)', responsive: true }, { type: 'spacing', key: 'p', label: 'Padding (px)', responsive: true },
  C.head('Responsive'), C.swit('hideD', 'Hide on desktop'), C.swit('hideT', 'Hide on tablet'), C.swit('hideM', 'Hide on mobile'),
  C.head('Motion & attributes'), C.select('anim', 'Entrance animation', opts(['none', 'None'], ['fade', 'Fade in'], ['up', 'Fade up'], ['zoom', 'Zoom in'])),
  C.text('cssId', 'Element ID'), C.text('cssClass', 'CSS classes'),
];

/* ---------------------------------------------------------------- widgets ---------------------------------------------------------------- */
// Dynamic widgets read the site's content (news, schedule, shows…) so they stay up to date automatically.
export const WIDGETS = {
  heading: { label: 'Heading', icon: 'H', cat: 'Basic', defaults: { text: 'Add your heading', tag: 'h2', size: 40, weight: '800', font: 'cond', align: 'left' },
    content: [C.area('text', 'Title', { rows: 2 }), C.select('tag', 'HTML tag', opts('h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'div')), C.link('link', 'Link')],
    style: [C.align(), C.range('size', 'Size', 12, 140, { unit: 'px', responsive: true }), C.select('font', 'Font', FONTS), C.select('weight', 'Weight', WEIGHTS), C.color('color', 'Text colour'), C.range('lineHeight', 'Line height', 0.8, 2, { step: 0.05 }), C.range('letter', 'Letter spacing', -2, 12, { unit: 'px', step: 0.5 }), C.select('transform', 'Transform', opts(['none', 'Normal'], ['uppercase', 'UPPERCASE']))] },
  text: { label: 'Text', icon: '¶', cat: 'Basic', defaults: { html: '<p>Click here to edit this text. Write about your show, your station or anything you like.</p>', size: 17, align: 'left' },
    content: [C.area('html', 'Text (HTML allowed: b, i, a, ul, ol, p)', { rows: 8 })],
    style: [C.align(), C.range('size', 'Size', 10, 60, { unit: 'px', responsive: true }), C.select('font', 'Font', FONTS), C.color('color', 'Text colour'), C.range('lineHeight', 'Line height', 1, 2.4, { step: 0.05 }), C.range('maxWidth', 'Max width', 0, 1200, { unit: 'px' })] },
  image: { label: 'Image', icon: '🖼', cat: 'Basic', defaults: { src: '', alt: '', width: 100, align: 'center', aspect: 'auto' },
    content: [C.image('src', 'Choose image'), C.text('alt', 'Alt text'), C.text('caption', 'Caption'), C.link('link', 'Link')],
    style: [C.align(), C.range('width', 'Width', 5, 100, { unit: '%', responsive: true }), C.select('aspect', 'Shape', opts(['auto', 'Original'], ['16/9', '16:9'], ['4/3', '4:3'], ['1/1', 'Square'], ['3/2', '3:2'])), C.range('imgRadius', 'Corner radius', 0, 80, { unit: 'px' })] },
  button: { label: 'Button', icon: '▭', cat: 'Basic', defaults: { text: 'Click here', link: '/', variant: 'red', size: 'md', align: 'left', icon: 'none' },
    content: [C.text('text', 'Text'), C.link('link', 'Link'), C.swit('newTab', 'Open in new tab'), C.select('icon', 'Icon', opts(['none', 'None'], ['play', 'Play'], ['arrow', 'Arrow']))],
    style: [C.align(), C.select('variant', 'Style', opts(['red', 'Gradient'], ['ink', 'Dark'], ['amber', 'Orange'], ['white', 'White'], ['outline', 'Outline'])), C.select('size', 'Size', opts(['sm', 'Small'], ['md', 'Medium'], ['lg', 'Large'])), C.swit('full', 'Full width'), C.range('btnRadius', 'Corner radius', 0, 60, { unit: 'px' })] },
  spacer: { label: 'Spacer', icon: '↕', cat: 'Basic', defaults: { height: 40 }, content: [C.range('height', 'Height', 0, 400, { unit: 'px', responsive: true })], style: [] },
  divider: { label: 'Divider', icon: '—', cat: 'Basic', defaults: { line: 'solid', weight: 2, color: '#e3e2dd', width: 100, align: 'center' },
    content: [C.select('line', 'Style', opts('solid', 'dashed', 'dotted', 'double'))], style: [C.range('weight', 'Weight', 1, 12, { unit: 'px' }), C.color('color', 'Colour'), C.range('width', 'Width', 5, 100, { unit: '%' }), C.align()] },
  video: { label: 'Video', icon: '▶', cat: 'Media', defaults: { url: '', poster: '', aspect: '16/9' },
    content: [C.text('url', 'Video link (MP4, YouTube or Vimeo)'), C.image('poster', 'Poster image'), C.swit('autoplay', 'Autoplay (muted)')],
    style: [C.select('aspect', 'Aspect ratio', opts(['16/9', '16:9'], ['21/9', '21:9'], ['4/3', '4:3'], ['1/1', 'Square'])), C.range('vidRadius', 'Corner radius', 0, 60, { unit: 'px' })] },
  gallery: { label: 'Image gallery', icon: '▦', cat: 'Media', defaults: { images: [], columns: 3, gap: 12, aspect: '4/3' },
    content: [C.rep('images', 'Images', [C.image('src', 'Image'), C.text('alt', 'Alt text')], { src: '', alt: '' })],
    style: [C.range('columns', 'Columns', 1, 6, { responsive: true }), C.range('gap', 'Gap', 0, 40, { unit: 'px' }), C.select('aspect', 'Shape', opts(['4/3', '4:3'], ['1/1', 'Square'], ['16/9', '16:9'], ['3/4', 'Portrait'])), C.range('imgRadius', 'Corner radius', 0, 40, { unit: 'px' })] },
  hero: { label: 'Hero banner', icon: '◧', cat: 'General', defaults: { eyebrow: 'Classic 1220', title: 'Your headline goes here', subtitle: 'A short line that tells people why they should keep listening.', btn1Text: 'Listen live', btn1Link: '/on-air', btn2Text: 'Contact us', btn2Link: '/contact', bgImage: '', overlay: 55, align: 'left', minHeight: 460, titleSize: 64 },
    content: [C.text('eyebrow', 'Small label'), C.area('title', 'Headline', { rows: 2 }), C.area('subtitle', 'Subtitle', { rows: 3 }), C.text('btn1Text', 'Button 1 text'), C.link('btn1Link', 'Button 1 link'), C.text('btn2Text', 'Button 2 text'), C.link('btn2Link', 'Button 2 link'), C.image('bgImage', 'Background image')],
    style: [C.align(), C.range('overlay', 'Dark overlay', 0, 90, { unit: '%' }), C.range('minHeight', 'Height', 200, 900, { unit: 'px', responsive: true }), C.range('titleSize', 'Headline size', 24, 140, { unit: 'px', responsive: true })] },
  iconbox: { label: 'Icon box', icon: '★', cat: 'General', defaults: { icon: '📻', title: 'Feature title', text: 'Describe the feature in a sentence or two.', align: 'center', iconSize: 44 },
    content: [C.text('icon', 'Icon (emoji or letter)'), C.text('title', 'Title'), C.area('text', 'Description', { rows: 3 }), C.link('link', 'Link')],
    style: [C.align(), C.range('iconSize', 'Icon size', 16, 120, { unit: 'px' }), C.range('titleSize', 'Title size', 14, 60, { unit: 'px' }), C.color('color', 'Text colour')] },
  iconlist: { label: 'Icon list', icon: '☰', cat: 'General', defaults: { items: [{ icon: '✓', text: 'First item' }, { icon: '✓', text: 'Second item' }, { icon: '✓', text: 'Third item' }], iconColor: '#c2407e', size: 17, gap: 10 },
    content: [C.rep('items', 'Items', [C.text('icon', 'Icon'), C.text('text', 'Text')], { icon: '✓', text: 'New item' })],
    style: [C.color('iconColor', 'Icon colour'), C.range('size', 'Text size', 12, 40, { unit: 'px' }), C.range('gap', 'Row gap', 0, 40, { unit: 'px' }), C.color('color', 'Text colour')] },
  counter: { label: 'Counter', icon: '#', cat: 'General', defaults: { number: 100, prefix: '', suffix: '+', label: 'Years on air', size: 64, align: 'center' },
    content: [C.range('number', 'Number', 0, 1000000, {}), C.text('prefix', 'Prefix'), C.text('suffix', 'Suffix'), C.text('label', 'Label')],
    style: [C.align(), C.range('size', 'Number size', 20, 160, { unit: 'px', responsive: true }), C.color('color', 'Number colour')] },
  accordion: { label: 'Accordion / FAQ', icon: '≡', cat: 'General', defaults: { items: [{ title: 'A question people ask', body: 'The answer goes here.' }, { title: 'Another question', body: 'Another answer.' }], openFirst: true },
    content: [C.rep('items', 'Items', [C.text('title', 'Question'), C.area('body', 'Answer')], { title: 'New question', body: '' }), C.swit('openFirst', 'Open the first item')], style: [C.color('color', 'Text colour')] },
  testimonial: { label: 'Testimonial', icon: '❝', cat: 'General', defaults: { quote: 'The best way to start my day. Songs I know by heart.', name: 'Listener name', role: 'Community member', image: '', align: 'center' },
    content: [C.area('quote', 'Quote'), C.text('name', 'Name'), C.text('role', 'Role'), C.image('image', 'Photo')], style: [C.align(), C.color('color', 'Text colour'), C.range('size', 'Quote size', 14, 48, { unit: 'px' })] },
  html: { label: 'Custom HTML', icon: '</>', cat: 'General', defaults: { code: '<p>Custom HTML</p>' }, content: [C.area('code', 'HTML code (scripts are removed)', { rows: 10, mono: true })], style: [] },
  // ---- forms ----
  newsletter: { label: 'Newsletter signup', icon: '✉', cat: 'Forms', defaults: {}, content: [], style: [], note: 'Sign-ups appear under Studio → Subscribers.' },
  contact: { label: 'Contact form', icon: '☎', cat: 'Forms', defaults: { eyebrow: 'EMAIL US', buttonText: 'Send message' }, content: [C.text('eyebrow', 'Small label'), C.text('buttonText', 'Button text')], style: [], note: 'Messages appear under Studio → Enquiries.' },
};

/* ---- this site's own blocks: [field, label, default] — the default text shows until you change it ---- */
const site = (label, icon, cat, fields, data = [], extra = [], extraDefaults = {}) => ({
  label, icon, cat, site: true, data,
  defaults: { ...Object.fromEntries(fields.map(([k, , d]) => [k, d])), ...extraDefaults },
  content: [...fields.map(([k, l, d]) => (String(d).length > 60 ? C.area(k, l) : C.text(k, l))), ...extra],
  style: [],
});
const TONE = C.select('tone', 'Background band', opts(['none', 'None'], ['solid', 'Solid'], ['soft', 'Soft tint']));
const TITLE = (eyebrow, title) => [['eyebrow', 'Small label', eyebrow], ['title', 'Heading', title]];
Object.assign(WIDGETS, {
  heroBanner: site('Home hero + player', '🎙', 'Station', [['pill', 'Top pill', 'LIVE ON 1220 AM · ST. CATHARINES · NIAGARA'], ['chipDial', 'Chip 1', 'On your dial at 1220 AM'], ['chipTuneIn', 'Chip 2', 'Listen on TuneIn'], ['chipStream', 'Chip 3', 'Stream online'], ['chipSchedule', 'Chip 4', 'Full schedule']], ['HERO_SLIDES', 'SITE']),
  pageHead: site('Page title', 'T', 'Station', [...TITLE('Page', 'Page title'), ['text', 'Intro text', '']]),
  shows: site('Shows & schedule', '📻', 'Station', [...TITLE('ON AIR @ CLASSIC 1220', 'Our shows'), ['noticeTag', 'Notice tag', 'RETURNS SOON'], ['noticeText', 'Notice text', 'is coming back to the Classic 1220 line-up.'], ['noticeLink', 'Notice link', '/on-air/ella-mack']], ['SHOWS']),
  listen: site('Listen live banner', '▶', 'Station', [...TITLE('LISTEN LIVE', 'Tune in to 1220 AM, or stream it anywhere.'), ['tuneInText', 'TuneIn button', 'Listen on TuneIn ↗']], ['SITE']),
  hosts: site('Hosts', '👤', 'Station', TITLE('THE VOICES OF CLASSIC 1220', 'Meet the hosts'), ['HOSTS']),
  welcome: site('Welcome & our story', '★', 'Station', [['eyebrow', 'Small label', 'WELCOME TO CLASSIC 1220'], ['titleTop', 'Heading line 1', 'Your'], ['titleAccent', 'Heading highlight', 'hometown radio.'], ['text1', 'Paragraph 1', 'Serving St. Catharines, Thorold and the surrounding area in the beautiful Niagara Region — capturing the news, sports and events that affect your daily life here and around the Golden Horseshoe.'], ['text2', 'Paragraph 2', 'Thank you for making Classic 1220 your hometown station. After all, we’re All About This Town.'], ['buttonText', 'Button (empty hides it)', 'Read our full story →'], ['buttonLink', 'Button link', '/about-us'], ['storyEyebrow', 'Timeline label', 'OUR STORY'], ['tributeEyebrow', 'Tribute label', 'IN MEMORY']], ['STORY', 'TRIBUTE', 'SITE']),
  aboutText: site('About text & images', '¶', 'Station', [['button1', 'Button 1', 'Hear our shows'], ['button2', 'Button 2', 'Contact us']], ['ABOUT_HISTORY', 'BUMPERS']),
  careersListen: site('Careers + subscribe', '✉', 'Station', [...TITLE('CAREERS', 'Your future in radio starts here.'), ['buttonText', 'Careers button', 'View careers →'], ['listenEyebrow', 'Right label', 'LISTEN ANYWHERE'], ['listenTitle', 'Right heading', 'On the dial, online and on TuneIn.']], ['CAREERS']),
  jobs: site('Open positions', '💼', 'Station', [['label', 'Card label', 'OPEN POSITION'], ['applyText', 'Apply button', 'Apply by email']], ['CAREERS']),
  departments: site('Departments', '@', 'Station', TITLE('CONTACT US', 'Get in touch'), ['SITE'], [TONE], { tone: 'soft' }),
  contactArea: site('Contact page layout', '☎', 'Station', [['formEyebrow', 'Form label', 'EMAIL US'], ['deptEyebrow', 'Departments label', 'CONTACT A DEPARTMENT'], ['subEyebrow', 'Subscribe label', 'SUBSCRIBE'], ['privacyText', 'Privacy link', 'Read our privacy policy']], ['SITE']),
  privacy: site('Privacy policy text', '§', 'Station', [], ['PRIVACY']),
  scheduleGrid: { ...site('Weekly schedule', '🗓', 'Station', TITLE('WEEKLY SCHEDULE', 'What’s on, and when')), note: 'Time slots are managed under Studio → Schedule.' },
  recentTracks: { ...site('Recently played', '🎵', 'Station', TITLE('RECENTLY PLAYED', 'What did we just play?')), note: 'Fills from Studio → On air (or your studio software). Hidden while there are no songs.' },
  songRequest: { ...site('Song request form', '🎤', 'Station', [...TITLE('SONG REQUESTS & DEDICATIONS', 'Request a song'), ['text', 'Text', 'Tell us the classic you want to hear, and who it’s for.'], ['buttonText', 'Button', 'Send my request']]), note: 'Requests appear under Studio → Song requests.' },
  episodes: { ...site('Podcasts & replays', '🎧', 'Station', TITLE('ON DEMAND', 'Podcasts & replays')), note: 'Episodes are added under Studio → Podcasts.' },
  newsList: { ...site('News list', '📰', 'Station', TITLE('NEWS & STORIES', 'From the Classic 1220 newsroom')), note: 'Articles are written under Studio → Articles, or by the AI blog.' },
  latestNews: { ...site('Latest news', '🗞', 'Station', [...TITLE('LATEST', 'News & stories'), ['linkText', 'Link text', 'All stories →']]), note: 'The three newest articles. Hidden while there are none.' },
  adBooking: { ...site('Online ad booking', '💳', 'Advertising', [...TITLE('BOOK ONLINE', 'Put your business on Classic 1220'), ['text', 'Text', 'Pick a spot, upload your banner and pay online. Our team reviews it and puts it live.']]), note: 'Prices and payment are set under Studio → Ad pricing.' },
  today: site('Niagara Today widgets', '⛅', 'Niagara', [...TITLE('NIAGARA TODAY', 'Weather, border waits & markets'), ['linkText', 'Link text', 'See everything →']], ['LIVE_VALUES', 'AD_PLACEMENTS'], [C.swit('compact', 'Compact (hide gas & scores)'), TONE], { compact: true, tone: 'solid' }),
  traffic: site('Bridge status images', '🌉', 'Niagara', TITLE('LOCAL TRAFFIC', 'Bridge status & traffic'), ['TRAFFIC']),
  adPoints: site('Advertise intro', '📣', 'Advertising', [...TITLE('ADVERTISE WITH US', 'Grow your business on Classic 1220.'), ['text', 'Text', 'Our sales team builds a customized advertising strategy around your business, your budget and your core audience in Niagara.'], ['buttonText', 'Button', 'Request a media kit'], ['buttonLink', 'Button link', '/advertise#start'], ['moreText', 'Second link (empty hides it)', 'Learn more']], ['AD_POINTS', 'SITE']),
  adHero: site('Advertising hero', '🎯', 'Advertising', [['eyebrow', 'Small label', 'ADVERTISE WITH CLASSIC 1220 AM'], ['title1', 'Heading start', 'Get your business'], ['accent', 'Highlighted word', 'heard'], ['title2', 'Heading end', '— and seen — across Niagara.'], ['text', 'Text', 'Radio spots, website banners and sponsorships on the station that’s all about this town. Reach St. Catharines, Thorold and the Niagara Region with a campaign built around your budget and your customers.'], ['button1', 'Button 1', 'Get a free quote →'], ['button2', 'Button 2', '⬇ Request the media kit']]),
  adMap: site('Ad placement map', '🗺', 'Advertising', [['title', 'Heading', 'See exactly where your banner appears']]),
  adWhy: site('Why advertise', '?', 'Advertising', [['title', 'Heading', 'Why local businesses choose Classic 1220']], ['AD_WHY']),
  adOptions: site('Advertising options', '▦', 'Advertising', TITLE('ADVERTISING OPTIONS', 'Mix and match what works for you'), ['AD_OPTIONS']),
  adPackages: site('Packages', '📦', 'Advertising', TITLE('PACKAGES', 'Simple bundles, local prices'), ['AD_PACKAGES']),
  adSteps: site('Three steps', '③', 'Advertising', [['title', 'Heading', 'On air in three steps']], ['AD_STEPS']),
  adQuote: site('Quote request form', '📝', 'Advertising', [['eyebrow', 'Small label', 'START A CAMPAIGN'], ['title', 'Heading', 'Let’s get your business on the air.'], ['text', 'Text', 'Tell us a little about what you need and we’ll reply with a free quote and the media kit.'], ['hiringEyebrow', 'Hiring label', 'WE’RE HIRING'], ['hiringText', 'Hiring text', 'Love radio and sales? Join the team as a Sales Team Member. Send your résumé to']], ['AD_BUDGETS', 'AD_OPTIONS', 'AD_PACKAGES']),
  cta: site('Call-to-action card', '➜', 'Advertising', [...TITLE('YOUR LOGO HERE', 'Join the local businesses already on Classic 1220.'), ['text', 'Text', 'Our partners’ logos appear at the bottom of every page. Yours could be next.'], ['buttonText', 'Button', 'Get a free quote →'], ['buttonLink', 'Button link', '#start']]),
  sponsors: site('Sponsor logos', '🤝', 'Advertising', [['title', 'Label', 'OUR PARTNERS']], ['SPONSORS']),
  adBanner: site('Banner ad slot', '▬', 'Advertising', [], ['AD_PLACEMENTS'], [C.select('size', 'Size', opts(['leaderboard', 'Leaderboard 728×90'], ['rectangle', 'Rectangle 300×250']))], { size: 'leaderboard' }),
});
export const WIDGET_CATS = ['Basic', 'Media', 'General', 'Forms', 'Station', 'Niagara', 'Advertising'];

export const SECTION = {
  label: 'Section',
  content: [C.select('layout', 'Content width', opts(['boxed', 'Boxed'], ['full', 'Full width'])), C.range('maxWidth', 'Boxed width', 600, 1600, { unit: 'px' }), C.range('minHeight', 'Min height', 0, 1000, { unit: 'px', responsive: true }), C.select('valign', 'Vertical align', opts(['stretch', 'Stretch'], ['flex-start', 'Top'], ['center', 'Middle'], ['flex-end', 'Bottom'])), C.range('gap', 'Gap between columns', 0, 100, { unit: 'px' }), C.select('stack', 'Stack columns on', opts(['mobile', 'Mobile'], ['tablet', 'Tablet and mobile'], ['never', 'Never']))],
  style: [...COMMON_STYLE.slice(0, 3), C.head('Overlay'), C.color('overlay', 'Background overlay colour'), C.range('overlayAlpha', 'Overlay strength', 0, 100, { unit: '%' }), ...COMMON_STYLE.slice(3)],
  defaults: { layout: 'boxed', maxWidth: 1200, gap: 24, valign: 'stretch', stack: 'mobile', pt: 48, pb: 48 },
};
export const COLUMN = {
  label: 'Column',
  content: [C.range('width', 'Width', 8, 100, { unit: '%', responsive: true }), C.select('valign', 'Vertical align', opts(['flex-start', 'Top'], ['center', 'Middle'], ['flex-end', 'Bottom'])), C.range('gap', 'Space between widgets', 0, 80, { unit: 'px' })],
  style: COMMON_STYLE, defaults: { width: 100, gap: 16, valign: 'flex-start' },
};
export const settingsSpec = (node) => {
  if (node.type === 'section') return { content: SECTION.content, style: SECTION.style, advanced: COMMON_ADVANCED, label: 'Section' };
  if (node.type === 'column') return { content: COLUMN.content, style: COLUMN.style, advanced: COMMON_ADVANCED, label: 'Column' };
  const w = WIDGETS[node.type]; return { content: w.content, style: [...w.style, ...(w.style.length ? [] : []), ...COMMON_STYLE], advanced: COMMON_ADVANCED, label: w.label, note: w.note };
};

/* ---------------------------------------------------------------- tree helpers ---------------------------------------------------------------- */
const clone = (x) => JSON.parse(JSON.stringify(x));
export const newWidget = (type, s = {}) => ({ id: uid(), type, s: { ...clone(WIDGETS[type].defaults), ...s } });
export const newColumn = (width = 100, widgets = []) => ({ id: uid(), type: 'column', s: { ...COLUMN.defaults, width }, widgets });
export const newSection = (widths = [100], s = {}) => ({ id: uid(), type: 'section', s: { ...SECTION.defaults, ...s }, cols: widths.map((w) => newColumn(w)) });
export const STRUCTURES = [[100], [50, 50], [33.33, 33.33, 33.33], [25, 25, 25, 25], [33.33, 66.67], [66.67, 33.33], [25, 50, 25]];

export function withNewIds(node) { const n = clone(node); const re = (x) => { x.id = uid(); (x.cols || []).forEach(re); (x.widgets || []).forEach(re); }; re(n); return n; }

/** Locate a node: returns { node, kind, parent, list, index } (list = the array that contains it). */
export function find(tree, id) {
  for (const [si, sec] of tree.sections.entries()) {
    if (sec.id === id) return { node: sec, kind: 'section', parent: null, list: tree.sections, index: si };
    for (const [ci, col] of sec.cols.entries()) {
      if (col.id === id) return { node: col, kind: 'column', parent: sec, list: sec.cols, index: ci };
      for (const [wi, w] of col.widgets.entries()) if (w.id === id) return { node: w, kind: 'widget', parent: col, list: col.widgets, index: wi };
    }
  }
  return null;
}
/** All edits take the tree and return a NEW tree. */
export const edit = (tree, fn) => { const t = clone(tree); fn(t); return t; };
export const patchSettings = (tree, id, patch) => edit(tree, (t) => { const f = find(t, id); if (f) f.node.s = { ...f.node.s, ...patch }; });
export const removeNode = (tree, id) => edit(tree, (t) => { const f = find(t, id); if (f) f.list.splice(f.index, 1); });
export const duplicateNode = (tree, id) => { let nid = null; const t = edit(tree, (x) => { const f = find(x, id); if (f) { const c = withNewIds(f.node); nid = c.id; f.list.splice(f.index + 1, 0, c); } }); return [t, nid]; };
export function insertNode(tree, parentId, index, node) { // parentId null → a section at root; section id → column; column id → widget
  return edit(tree, (t) => {
    if (parentId == null) t.sections.splice(index, 0, node);
    else { const p = find(t, parentId); if (p) (p.kind === 'section' ? p.node.cols : p.node.widgets).splice(index, 0, node); }
  });
}
export function moveNode(tree, id, parentId, index) {
  return edit(tree, (t) => {
    const f = find(t, id); if (!f) return;
    // don't drop a node inside itself
    if (parentId && find({ sections: [f.node].filter((n) => n.type === 'section') }, parentId)) return;
    f.list.splice(f.index, 1);
    let i = index; const p = parentId == null ? null : find(t, parentId);
    const target = parentId == null ? t.sections : p ? (p.kind === 'section' ? p.node.cols : p.node.widgets) : null;
    if (!target) return;
    if (target === f.list && f.index < index) i -= 1;
    target.splice(Math.max(0, Math.min(i, target.length)), 0, f.node);
  });
}
export const isEmpty = (tree) => !tree.sections.length;

/* ---------------------------------------------------------------- templates ---------------------------------------------------------------- */
const sec = (widths, st, ...colWidgets) => { const x = newSection(widths, st); colWidgets.forEach((ws, i) => { x.cols[i].widgets = ws; }); return x; };
export const TEMPLATES = {
  hero: { label: 'Hero', build: () => sec([100], { pt: 0, pb: 0, layout: 'full' }, [newWidget('hero')]) },
  features: { label: 'Three features', build: () => sec([33.33, 33.33, 33.33], {}, [newWidget('iconbox', { icon: '📻', title: 'Listen live' })], [newWidget('iconbox', { icon: '🎶', title: '60s, 70s & 80s' })], [newWidget('iconbox', { icon: '📰', title: 'Local news' })]) },
  split: { label: 'Text + image', build: () => sec([50, 50], { valign: 'center' }, [newWidget('heading', { text: 'About our station' }), newWidget('text'), newWidget('button', { text: 'Learn more', link: '/about-us' })], [newWidget('image', { width: 100 })]) },
  cta: { label: 'Call to action', build: () => sec([100], { bg: '#2e1460', pt: 72, pb: 72 }, [newWidget('heading', { text: 'Don’t miss a song', align: 'center', color: '#ffffff', size: 48 }), newWidget('text', { html: '<p>Tune in to 1220 AM, or stream us anywhere.</p>', align: 'center', color: '#d9ccef' }), newWidget('button', { text: 'Listen live', link: '/on-air', align: 'center' })]) },
};

/* a full-width row holding one of the site's own blocks (they bring their own spacing) */
const row = (type, st = {}) => sec([100], { pt: 0, pb: 0, layout: 'full', gap: 0 }, [newWidget(type, st)]);
const page = (...sections) => ({ sections });
export const PAGE_TEMPLATES = {
  blank: { label: 'Blank page', desc: 'Start from scratch.', build: () => page() },
  landing: { label: 'Landing page', desc: 'Hero, three features and a call to action.', build: () => page(TEMPLATES.hero.build(), TEMPLATES.features.build(), TEMPLATES.cta.build()) },
  promo: { label: 'Advertising promo', desc: 'Advertising hero, packages and the quote form.', build: () => page(row('adHero'), row('adPackages'), row('adQuote')) },
};

/* The site's built-in pages. This is what visitors see until a page is customised and published. */
export const BUILTIN_PAGES = {
  home: { title: 'Home', build: () => page(row('heroBanner'), row('shows'), row('welcome'), row('hosts'), row('latestNews'), row('today'), row('adPoints'), row('careersListen'), row('departments')) },
  'on-air': { title: 'On Air', build: () => page(row('pageHead', { eyebrow: 'On Air', title: 'On Air @ Classic 1220', text: 'Every show on Classic 1220AM CFAJ — tap a show for the host, schedule and contact details.' }), row('listen'), row('shows', { title: 'Schedule' }), row('recentTracks'), row('songRequest')) },
  schedule: { title: 'Schedule', build: () => page(row('pageHead', { eyebrow: 'Schedule', title: 'Programme schedule' }), row('scheduleGrid'), row('recentTracks')) },
  podcasts: { title: 'Podcasts', build: () => page(row('pageHead', { eyebrow: 'Podcasts', title: 'Podcasts & replays', text: 'Catch up on your favourite Classic 1220 shows.' }), row('episodes', { title: 'Latest episodes' })) },
  news: { title: 'News', build: () => page(row('pageHead', { eyebrow: 'News', title: 'News & stories' }), row('newsList')) },
  'book-ad': { title: 'Book an Ad', build: () => page(row('pageHead', { eyebrow: 'Book an ad', title: 'Book your banner online' }), row('adBooking', { title: '' })) },
  requests: { title: 'Song Requests', build: () => page(row('pageHead', { eyebrow: 'Requests', title: 'Song requests & dedications' }), row('songRequest')) },
  hosts: { title: 'Hosts', build: () => page(row('pageHead', { eyebrow: 'Hosts', title: 'Meet the hosts', text: 'The voices of Classic 1220 — select a host to see their show.' }), row('hosts', { title: '' })) },
  'about-us': { title: 'About Us', build: () => page(row('pageHead', { eyebrow: 'About Us', title: 'About Classic 1220' }), row('aboutText'), row('welcome', { buttonText: '' })) },
  advertise: { title: 'Advertise', build: () => page(row('adHero'), row('cta', { eyebrow: 'BOOK ONLINE', title: 'Pick your spot, pay online, and we put it live.', text: 'Upload your banner and pay securely. Our team reviews every ad before it runs.', buttonText: 'Book a banner →', buttonLink: '/book-ad' }), row('adMap'), row('adWhy'), row('adOptions'), row('adPackages'), row('adSteps'), row('adQuote'), row('cta')) },
  careers: { title: 'Careers', build: () => page(row('pageHead', { eyebrow: 'Careers', title: 'Careers at Classic 1220AM', text: 'Your future in radio starts here.' }), row('jobs'), row('departments', { eyebrow: 'CONTACT A DEPARTMENT', title: '', tone: 'none' })) },
  contact: { title: 'Contact', build: () => page(row('pageHead', { eyebrow: 'Contact', title: 'Contact us', text: `${STATION.address} · Studio ${STATION.phone}` }), row('contactArea')) },
  traffic: { title: 'Niagara Today', build: () => page(row('pageHead', { eyebrow: 'Niagara Today', title: 'Niagara Today', text: 'Weather, border wait times, markets, canal bridges, highway traffic, gas and scores.' }), row('today', { title: '', compact: false, tone: 'none' }), row('traffic')) },
  'privacy-policy': { title: 'Privacy Policy', build: () => page(row('pageHead', { eyebrow: 'Privacy Policy', title: 'Privacy policy' }), row('privacy')) },
};

/** Site-content blocks that feed a widget (editable right inside the builder under "Data for this widget"). */
export const dataKeysOf = (node) => WIDGETS[node?.type]?.data || [];
/** Clicking the site header / footer in the canvas opens these blocks. */
export const CHROME_BLOCKS = { NAV: ['NAV', 'SITE'], SITE: ['SITE'], SPONSORS: ['SPONSORS'], AD_PLACEMENTS: ['AD_PLACEMENTS'], LIVE_VALUES: ['LIVE_VALUES'] };

/* human labels for the navigator */
export const labelOf = (n) => (n.type === 'section' ? 'Section' : n.type === 'column' ? 'Column' : WIDGETS[n.type]?.label || n.type);
export const previewText = (n) => { const st = n.s || {}; const v = st.text || st.title || st.heading || st.html || st.quote || st.number || ''; return String(v).replace(/<[^>]+>/g, '').slice(0, 28); };
