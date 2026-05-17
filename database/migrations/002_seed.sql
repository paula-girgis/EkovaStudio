-- ékovâ studios — Seed Data Migration 002
-- Run AFTER 001_schema.sql

-- ─── Global Settings ───────────────────────────────────────────────────────────
INSERT OR REPLACE INTO settings (key, value, label, type, group_name, sort_order) VALUES
  ('site_name',           'ékovâ studios',                                      'Site Name',             'text',  'general', 1),
  ('site_tagline',        'Cairo''s studio for the moments worth keeping',       'Site Tagline',          'text',  'general', 2),
  ('site_description',    'A premium creative studio for fashion, product, podcast, and portrait — built for the moments worth keeping.',  'Site Description', 'textarea', 'general', 3),
  ('site_email',          'hello@ekova-studios.com',                            'Contact Email',         'email', 'general', 4),
  ('site_city',           'Cairo, Egypt',                                       'City',                  'text',  'general', 5),
  ('instagram_url',       'https://www.instagram.com/ekova_studios',            'Instagram URL',         'url',   'social',  1),
  ('instagram_handle',    '@ekova_studios',                                     'Instagram Handle',      'text',  'social',  2),
  ('tiktok_url',          '',                                                   'TikTok URL',            'url',   'social',  3),
  ('facebook_url',        '',                                                   'Facebook URL',          'url',   'social',  4),
  ('hero_headline',       'Light, set, and time.',                              'Hero Headline',         'text',  'homepage', 1),
  ('hero_subheadline',    'Cairo''s studio for the moments worth keeping.',     'Hero Subheadline',      'text',  'homepage', 2),
  ('hero_cta_primary',    'Book a shoot',                                       'Hero CTA Primary',      'text',  'homepage', 3),
  ('hero_cta_secondary',  'Explore the studio',                                 'Hero CTA Secondary',    'text',  'homepage', 4),
  ('about_headline',      'Two branches. Five lit areas.',                      'About Headline',        'text',  'homepage', 5),
  ('about_body',          'Almaza and Hegaz, hour by hour. Each area is lit, dressed, and ready — bring your camera, your team, or hire ours.', 'About Body', 'textarea', 'homepage', 6),
  ('testimonial_quote',   'They held the light still while we got the take. Calmest set I''ve worked on this year.', 'Testimonial Quote', 'textarea', 'homepage', 7),
  ('testimonial_author',  'Nour',                                               'Testimonial Author',    'text',  'homepage', 8),
  ('testimonial_role',    'Director, Berry Co.',                                'Testimonial Role',      'text',  'homepage', 9),
  ('booking_phone',       '+20 155 441 4008',                                   'Booking Phone (Almaza)','phone', 'contact',  1),
  ('turnstile_site_key',  '',                                                   'Turnstile Site Key',    'text',  'security', 1);

-- ─── Pages ─────────────────────────────────────────────────────────────────────
INSERT OR REPLACE INTO pages (slug, title, description) VALUES
  ('home',     'Home',     'ékovâ studios home page'),
  ('areas',    'Areas',    'Studio areas and branches'),
  ('services', 'Services', 'Photography and videography services'),
  ('journal',  'Journal',  'Studio journal and articles'),
  ('contact',  'Contact',  'Get in touch');

-- ─── SEO ───────────────────────────────────────────────────────────────────────
INSERT OR REPLACE INTO seo (page_slug, title, description, og_title, og_description) VALUES
  ('home',     'ékovâ studios — Cairo',
               'A premium creative studio for fashion, product, podcast, and portrait in Cairo.',
               'ékovâ studios — Cairo',
               'Cairo''s studio for the moments worth keeping. Two branches, five lit areas.'),
  ('areas',    'Studio Areas — ékovâ studios',
               'Explore our five lit studio areas across Almaza and Hegaz branches in Cairo.',
               'Studio Areas — ékovâ studios',
               'Five ready-to-shoot areas. Hourly hire, full crew support.'),
  ('services', 'Services — ékovâ studios',
               'Fashion, product, portrait photography and interview, lifestyle, podcast, reel videography.',
               'Services — ékovâ studios',
               'Premium photography and videography services in Cairo.'),
  ('journal',  'Journal — ékovâ studios',
               'Studio journal, behind-the-scenes and creative inspiration from ékovâ studios.',
               'Journal — ékovâ studios',
               'Stories from the studio.'),
  ('contact',  'Contact — ékovâ studios',
               'Book a studio session or get in touch with ékovâ studios, Cairo.',
               'Contact — ékovâ studios',
               'Book a shoot or get in touch.');

-- ─── Branches ──────────────────────────────────────────────────────────────────
INSERT OR REPLACE INTO branches (slug, name, address, phone, whatsapp, sort_order) VALUES
  ('almaza', 'Almaza',  'Almaza, Cairo, Egypt', '+20 155 441 4008', '+201554414008', 1),
  ('hegaz',  'Hegaz',   'Hegaz, Cairo, Egypt',  '+20 150 761 5116', '+201507615116', 2);

-- ─── Areas ─────────────────────────────────────────────────────────────────────
INSERT OR REPLACE INTO areas (branch_id, slug, name, description, size_sqm, max_crew, amenities, price_egp_hr, sort_order) VALUES
  (1, 'almaza-area-3',  'Area 3',        'A versatile indoor set with controlled lighting. Perfect for fashion and product work.', 32, 6,  '["Controlled lighting","Power & rigging","Changing room"]', 500, 1),
  (1, 'almaza-area-4',  'Courtyard 04',  'An open-air set with magnolia trees and natural golden light from 3pm. Power & rigging available.', 38, 8, '["Open-air","Natural light","Magnolia trees","Power & rigging","Parking"]', 600, 2),
  (2, 'hegaz-area-1',   'Area 1',        'Bright studio space with neutral backdrops and high ceilings. Ideal for portraiture and lifestyle.', 28, 5, '["High ceiling","Neutral backdrops","AC","Power"]', 450, 3),
  (2, 'hegaz-area-2',   'Area 2',        'Intimate podcast and interview set — acoustically treated, pre-dressed, camera-ready.', 20, 4, '["Acoustic treatment","Pre-dressed set","Interview lighting","Teleprompter available"]', 400, 4),
  (1, 'almaza-outdoor', 'Almaza Outdoor','Open-air garden area with natural greenery and soft ambient light throughout the day.', 60, 10, '["Natural light","Greenery","Power access","Parking"]', 350, 5);

-- ─── Services ──────────────────────────────────────────────────────────────────
INSERT OR REPLACE INTO services (slug, category, name, description, features, sort_order) VALUES
  ('fashion',    'photography', 'Fashion',   'Editorial and lookbook shoots crafted to elevate your collection — styled lighting, dressed sets, and a team that gets the details right.',
   '["Editorial & lookbook","Brand campaigns","E-commerce product-on-model","Styled set options","Retouching available"]', 1),
  ('product',    'photography', 'Product',   'Clean, striking product photography built for e-commerce, print, and social — every frame ready to sell.',
   '["E-commerce & catalogue","White & colour backdrops","Flat lay & lifestyle setups","Same-day delivery option","Retouching included"]', 2),
  ('portrait',   'photography', 'Personal',  'Portraits that feel like you — not a session photo. Relaxed direction, premium light.',
   '["Individual & group portraits","Personal branding","Actor & artist headshots","CV & profile photos","Same-day digital delivery"]', 3),
  ('interview',  'videography', 'Interview', 'Professional interview and talking-head production — acoustically treated set, broadcast-quality sound and image.',
   '["Single & multi-camera setups","Broadcast sound","Teleprompter available","Corporate & editorial","Colour-graded delivery"]', 4),
  ('lifestyle',  'videography', 'Life Style','Cinematic lifestyle and brand films that place your product or service in a world people want to be part of.',
   '["Brand films","Social content","Day-in-the-life docs","Multiple format delivery (16:9, 9:16, 1:1)","Music licensed"]', 5),
  ('podcast',    'videography', 'Podcast',   'Fully dressed, camera-ready podcast set. Show up, hit record — we handle the rest.',
   '["Pre-dressed 2–4 person set","Broadcast audio","Multi-camera recording","Branded set dressing available","Edited or raw delivery"]', 6),
  ('reel',       'videography', 'Reel',      'Fast, polished social reels shot and cut for Instagram, TikTok, and YouTube — content that performs.',
   '["Vertical-first format","Fast turnaround (24h option)","Scripting support","Hook-optimised editing","Caption & audio sync"]', 7);

-- ─── Journal Posts (sample) ────────────────────────────────────────────────────
INSERT OR REPLACE INTO journal_posts (slug, title, excerpt, body, is_published, published_at) VALUES
  ('how-we-light-almaza-courtyard',
   'How We Light Almaza Courtyard',
   'Golden hour starts at 3pm in Courtyard 04. Here''s what we do with it.',
   '<p>There''s a two-hour window every afternoon when the light falls across the magnolia trees in Courtyard 04 and turns everything gold. We built the space around that window.</p><p>Shoots that arrive early get the full arc — soft and diffused as the sun clears the wall, then warm and directional as it drops. By 5pm you''re working with something you can''t manufacture indoors.</p><p>We keep the courtyard clear of permanent furniture so you can dress it exactly how you need. Rigging points along the perimeter let you add supplemental light or block without improvising.</p>',
   1, datetime('now', '-14 days')),
  ('five-things-to-bring-to-your-first-studio-shoot',
   'Five Things to Bring to Your First Studio Shoot',
   'A short list that makes the day go faster.',
   '<p>You''ve booked the studio, confirmed the team, and got the call sheet sorted. Here are five things that still get left behind.</p><ol><li><strong>A shot list, not a mood board.</strong> Mood boards are for the brief. On the day, you need a list.</li><li><strong>Your own cards and cables.</strong> We have spares, but yours are faster.</li><li><strong>A changing area plan.</strong> Areas 1 and 3 have dedicated changing rooms. If you''re shooting in the courtyard, account for the walk.</li><li><strong>Snacks.</strong> Genuinely. The shoot always runs longer than the calendar.</li><li><strong>A decision-maker on set.</strong> Approvals over the phone add an hour you don''t have.</li></ol>',
   1, datetime('now', '-7 days')),
  ('behind-the-scenes-podcast-set',
   'Behind the Scenes: How We Built the Podcast Set',
   'Acoustic panels, warm wood tones, and a lighting rig that disappears on camera.',
   '<p>The brief was simple: a podcast set that looks intentional on camera and sounds broadcast-quality in post. Getting both in a 20m² room took some thinking.</p><p>Acoustic panels are recessed into the wall — visible if you look closely, invisible on a medium shot. The desk is positioned so the camera sits at eye level without any creative rigging. Lighting comes from two sources: a warm key from slightly above-right, and a backlight that gives the set depth without flaring the lens.</p><p>We pre-dress it for a two-person setup as standard. Four-person configurations are available on request with 24-hour notice.</p>',
   1, datetime('now', '-3 days'));

-- ─── Gallery (placeholder entries — replace URLs with real images) ──────────────
INSERT OR REPLACE INTO gallery (title, category, image_url, alt_text, is_featured, sort_order) VALUES
  ('Fashion Editorial',        'fashion',    '/assets/images/gallery/fashion-01.jpg',    'Fashion editorial shoot', 1, 1),
  ('Fashion Lookbook',         'fashion',    '/assets/images/gallery/fashion-02.jpg',    'Fashion lookbook',        0, 2),
  ('Fashion Campaign',         'fashion',    '/assets/images/gallery/fashion-03.jpg',    'Brand campaign shoot',    0, 3),
  ('Product — Skincare',       'product',    '/assets/images/gallery/product-01.jpg',    'Skincare product shoot',  1, 4),
  ('Product — Bottles',        'product',    '/assets/images/gallery/product-02.jpg',    'Product flat lay',        0, 5),
  ('Portrait — Headshot',      'portrait',   '/assets/images/gallery/portrait-01.jpg',   'Personal headshot',       1, 6),
  ('Portrait — Artist',        'portrait',   '/assets/images/gallery/portrait-02.jpg',   'Artist portrait',         0, 7),
  ('Interview Set',            'interview',  '/assets/images/gallery/interview-01.jpg',  'Interview studio setup',  1, 8),
  ('Lifestyle Campaign',       'lifestyle',  '/assets/images/gallery/lifestyle-01.jpg',  'Lifestyle brand film',    0, 9),
  ('Podcast — Two Hosts',      'podcast',    '/assets/images/gallery/podcast-01.jpg',    'Podcast set two hosts',   1, 10),
  ('Reel — Social Content',    'reel',       '/assets/images/gallery/reel-01.jpg',       'Social media reel',       0, 11);
