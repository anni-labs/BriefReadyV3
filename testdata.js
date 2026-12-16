/* testdata.js - the requests and the fake AI replies that tests.html checks.
   Owner: Member 4 (language and testing).

   HOW TO ADD A REQUEST
   Copy one block, change the text, and write what a careful person would say the right answer is.
   expect:       points that must be present. cat = category, has = words that must appear in the meaning or the quote,
                 status (optional) = 'confirmed' or 'unclear'.
   not:          points that must NOT be present.
   checklist:    what each checklist row must say ('confirmed', 'unclear', 'missing', or null if the row must not be shown).
   notUnderstood: the clauses that nothing should have understood. The count must match exactly.

   These 12 are STARTERS written to get you going. The plan needs 30 requests (10 in Hinglish, 10 held back).
   Write your own, label them by hand BEFORE you run them, and keep the held-back 10 out of your word-list tuning. */
(function (root) {
  var BR = root.BR = root.BR || {};

  BR.TEST_REQUESTS = [
    { id: 'S01', lang: 'Hinglish', set: 'starter',
      text: 'Bhai bakery ke liye ek modern website chahiye, jaldi. Menu page aur contact form hona chahiye. Photos hum denge. Online payment abhi nahi.',
      expect: [
        { cat: 'deliverable', has: 'website for bakery', status: 'confirmed' },
        { cat: 'vague', has: 'modern', status: 'unclear' },
        { cat: 'vague', has: 'jaldi', status: 'unclear' },
        { cat: 'feature', has: 'menu page', status: 'confirmed' },
        { cat: 'feature', has: 'contact form', status: 'confirmed' },
        { cat: 'responsibility', has: 'photos', status: 'confirmed' },
        { cat: 'exclusion', has: 'online payment', status: 'confirmed' }
      ],
      not: [{ cat: 'feature', has: 'online payment' }],
      checklist: { pages: 'confirmed', deadline: 'unclear', content: 'missing', done: 'missing', budget: 'missing' },
      notUnderstood: [] },

    { id: 'S02', lang: 'Hinglish', set: 'starter',
      text: 'Mujhe apni gym ke liye logo chahiye. Budget Rs 5000 hai. 20 December tak chahiye. Colour baad mein decide karenge.',
      expect: [
        { cat: 'deliverable', has: 'logo for gym', status: 'confirmed' },
        { cat: 'budget', has: '5000', status: 'confirmed' },
        { cat: 'date', has: '20 december', status: 'confirmed' }
      ],
      not: [],
      checklist: { pages: null, deadline: 'confirmed', content: null, done: 'missing', budget: 'confirmed' },
      notUnderstood: ['Colour baad mein decide karenge'] },

    { id: 'S03', lang: 'English', set: 'starter',
      text: 'We want a landing page for our yoga studio. Include a contact form and a gallery. Deadline is 15 January. Budget around ₹20,000.',
      expect: [
        { cat: 'deliverable', has: 'landing page', status: 'confirmed' },
        { cat: 'feature', has: 'contact form', status: 'confirmed' },
        { cat: 'feature', has: 'gallery', status: 'confirmed' },
        { cat: 'date', has: '15 january', status: 'confirmed' },
        { cat: 'budget', has: '20,000', status: 'confirmed' }
      ],
      not: [],
      checklist: { pages: 'confirmed', deadline: 'confirmed', content: 'missing', done: 'missing', budget: 'confirmed' },
      notUnderstood: [] },

    { id: 'S04', lang: 'Hinglish', set: 'starter',
      text: 'Hume ek online store banana hai. Login nahi chahiye lekin payment gateway chahiye. 25 din mein ready chahiye.',
      expect: [
        { cat: 'deliverable', has: 'online store', status: 'confirmed' },
        { cat: 'exclusion', has: 'login', status: 'confirmed' },
        { cat: 'feature', has: 'online payment', status: 'confirmed' },
        { cat: 'date', has: '25 din', status: 'confirmed' }
      ],
      not: [{ cat: 'feature', has: 'login' }],
      checklist: { pages: 'missing', deadline: 'confirmed', content: 'missing', done: 'missing', budget: 'missing' },
      notUnderstood: [] },

    { id: 'S05', lang: 'English', set: 'starter',
      text: 'Need a simple site by Friday, but launch can be Monday, and no payment needed.',
      expect: [
        { cat: 'date', has: 'friday', status: 'unclear' },
        { cat: 'date', has: 'monday', status: 'unclear' },
        { cat: 'vague', has: 'simple', status: 'unclear' },
        { cat: 'exclusion', has: 'payment', status: 'confirmed' }
      ],
      not: [{ cat: 'feature', has: 'payment' }],
      checklist: { pages: 'missing', deadline: 'unclear', content: 'missing', done: 'missing', budget: 'missing' },
      notUnderstood: [] },

    { id: 'S06', lang: 'English', set: 'starter',
      text: 'Build a modern website quickly.',
      expect: [
        { cat: 'deliverable', has: 'website', status: 'confirmed' },
        { cat: 'vague', has: 'modern', status: 'unclear' },
        { cat: 'vague', has: 'quickly', status: 'unclear' }
      ],
      not: [],
      checklist: { pages: 'missing', deadline: 'unclear', content: 'missing', done: 'missing', budget: 'missing' },
      notUnderstood: [] },

    { id: 'S07', lang: 'Hinglish', set: 'starter',
      text: 'Restaurant ke liye website banani hai. Menu page, gallery aur booking chahiye. Mobile pe achha chalna chahiye. Hindi aur English dono mein.',
      expect: [
        { cat: 'deliverable', has: 'website for restaurant', status: 'confirmed' },
        { cat: 'feature', has: 'menu page', status: 'confirmed' },
        { cat: 'feature', has: 'gallery', status: 'confirmed' },
        { cat: 'feature', has: 'booking', status: 'confirmed' },
        { cat: 'constraint', has: 'mobile', status: 'unclear' },
        { cat: 'constraint', has: 'hindi', status: 'confirmed' }
      ],
      not: [],
      checklist: { pages: 'confirmed', deadline: 'missing', content: 'missing', done: 'missing', budget: 'missing' },
      notUnderstood: [] },

    { id: 'S08', lang: 'English', set: 'starter',
      text: 'Hi! We need a brochure for our dental clinic. 4 pages, A4 size. Please send it within 10 days. Our email is info@smile.com.',
      expect: [
        { cat: 'deliverable', has: 'brochure for dental clinic', status: 'confirmed' },
        { cat: 'feature', has: '4 pages', status: 'confirmed' },
        { cat: 'constraint', has: 'a4', status: 'confirmed' },
        { cat: 'date', has: '10 days', status: 'confirmed' },
        { cat: 'other', has: 'contact detail', status: 'confirmed' }
      ],
      not: [],
      checklist: { pages: null, deadline: 'confirmed', content: null, done: 'missing', budget: 'missing' },
      notUnderstood: [] },

    { id: 'S09', lang: 'Hinglish', set: 'starter',
      text: 'Ek poster banana hai diwali sale ke liye. Size A3 hona chahiye. Parso tak chahiye. Photos ham denge.',
      expect: [
        { cat: 'deliverable', has: 'poster for diwali sale', status: 'confirmed' },
        { cat: 'constraint', has: 'a3', status: 'confirmed' },
        { cat: 'date', has: 'parso', status: 'confirmed' },
        { cat: 'responsibility', has: 'photos', status: 'confirmed' }
      ],
      not: [],
      checklist: { pages: null, deadline: 'confirmed', content: null, done: 'missing', budget: 'missing' },
      notUnderstood: [] },

    { id: 'S10', lang: 'English', set: 'starter',
      text: 'We want to add a booking system and online payment to our existing website. No need for login. We will provide all text and photos. It is done when our team approves it.',
      expect: [
        { cat: 'feature', has: 'booking', status: 'confirmed' },
        { cat: 'feature', has: 'online payment', status: 'confirmed' },
        { cat: 'exclusion', has: 'login', status: 'confirmed' },
        { cat: 'responsibility', has: 'text', status: 'confirmed' },
        { cat: 'responsibility', has: 'photos', status: 'confirmed' },
        { cat: 'done', has: 'done when', status: 'confirmed' }
      ],
      not: [{ cat: 'feature', has: 'login' }],
      checklist: { pages: 'missing', deadline: 'missing', content: 'confirmed', done: 'confirmed', budget: 'missing' },
      notUnderstood: [] },

    { id: 'S11', lang: 'Hinglish', set: 'starter',
      text: 'Mere restaurant ka website bana do. Kuch bhi simple sa chalega. Budget kam hai, sasta chahiye.',
      expect: [
        { cat: 'deliverable', has: 'website', status: 'confirmed' },
        { cat: 'vague', has: 'simple', status: 'unclear' },
        { cat: 'vague', has: 'sasta', status: 'unclear' }
      ],
      not: [],
      checklist: { pages: 'missing', deadline: 'missing', content: 'missing', done: 'missing', budget: 'unclear' },
      notUnderstood: ['Budget kam hai'] },

    { id: 'S12', lang: 'English', set: 'starter',
      text: 'Not a big website, just a simple one-page site. Don\'t add a blog. We can\'t pay more than Rs 8000.',
      expect: [
        { cat: 'feature', has: 'one-page', status: 'confirmed' },
        { cat: 'vague', has: 'simple', status: 'unclear' },
        { cat: 'exclusion', has: 'blog', status: 'confirmed' }
      ],
      not: [{ cat: 'exclusion', has: 'website' }],
      checklist: { pages: 'confirmed', deadline: 'missing', content: 'missing', done: 'missing', budget: 'missing' },
      notUnderstood: ['Not a big website', 'We can\'t pay more than Rs 8000'] },

    /* ======================================================================================================
       30 NEW REQUESTS. Every label below was written BEFORE running them, as a careful person would read the request.
       set 'practice'  = 20 requests (10 Hinglish A01-A10, 10 English A11-A20). The team may use these to improve words.js.
       set 'held-back' = 10 requests (H01-H05 Hinglish, H06-H10 English). DO NOT change any word list or rule to make these
                         pass. Run them, report the score as it is, and list what failed. That is the honest number.
       All names, numbers and emails are invented.
       ====================================================================================================== */

    { id: 'A01', lang: 'Hinglish', set: 'practice',
      text: 'Namaste! Meri tuition classes ke liye ek website banani hai. Home page, about page aur contact page chahiye. Fees ka table bhi dalna hai. Budget Rs 12000 tak hai. 5 January tak ready chahiye. Content main bhej dungi.',
      expect: [
        { cat: 'deliverable', has: 'website', status: 'confirmed' },
        { cat: 'feature', has: 'home page', status: 'confirmed' },
        { cat: 'feature', has: 'about page', status: 'confirmed' },
        { cat: 'feature', has: 'contact page', status: 'confirmed' },
        { cat: 'feature', has: 'fees', status: 'confirmed' },
        { cat: 'budget', has: '12000', status: 'confirmed' },
        { cat: 'date', has: '5 january', status: 'confirmed' },
        { cat: 'responsibility', has: 'content', status: 'confirmed' }
      ],
      not: [],
      checklist: { pages: 'confirmed', deadline: 'confirmed', content: 'confirmed', done: 'missing', budget: 'confirmed' },
      notUnderstood: [] },

    { id: 'A02', lang: 'Hinglish', set: 'practice',
      text: 'Ek mobile app chahiye jisme students apni attendance dekh sakein. Login zaroori hai. Android pe chalna chahiye, iPhone abhi nahi. Do mahine mein chahiye. Budget 80,000 hai.',
      expect: [
        { cat: 'deliverable', has: 'app', status: 'confirmed' },
        { cat: 'feature', has: 'attendance', status: 'confirmed' },
        { cat: 'feature', has: 'login', status: 'confirmed' },
        { cat: 'constraint', has: 'android', status: 'confirmed' },
        { cat: 'exclusion', has: 'iphone', status: 'confirmed' },
        { cat: 'date', has: 'do mahine', status: 'confirmed' },
        { cat: 'budget', has: '80,000', status: 'confirmed' }
      ],
      not: [{ cat: 'feature', has: 'iphone' }],
      checklist: { pages: 'missing', deadline: 'confirmed', content: 'missing', done: 'missing', budget: 'confirmed' },
      notUnderstood: [] },

    { id: 'A03', lang: 'Hinglish', set: 'practice',
      text: 'Humare salon ke liye logo banana hai. Gold aur black colours mein chahiye. Ek rough sketch hai, wo hum bhej denge. 3 din mein chahiye. Budget Rs 3000 hai.',
      expect: [
        { cat: 'deliverable', has: 'logo', status: 'confirmed' },
        { cat: 'constraint', has: 'gold', status: 'confirmed' },
        { cat: 'responsibility', has: 'sketch', status: 'confirmed' },
        { cat: 'date', has: '3 din', status: 'confirmed' },
        { cat: 'budget', has: '3000', status: 'confirmed' }
      ],
      not: [],
      checklist: { pages: null, deadline: 'confirmed', content: null, done: 'missing', budget: 'confirmed' },
      notUnderstood: [] },

    { id: 'A04', lang: 'Hinglish', set: 'practice',
      text: 'Bhai ek YouTube channel ke liye thumbnails chahiye. Roz ek thumbnail banana hai. Style ekdum mast hona chahiye. Photos main dunga.',
      expect: [
        { cat: 'deliverable', has: 'thumbnail', status: 'confirmed' },
        { cat: 'constraint', has: 'roz', status: 'confirmed' },
        { cat: 'vague', has: 'mast', status: 'unclear' },
        { cat: 'responsibility', has: 'photos', status: 'confirmed' }
      ],
      not: [],
      checklist: { pages: null, deadline: 'missing', content: null, done: 'missing', budget: 'missing' },
      notUnderstood: [] },

    { id: 'A05', lang: 'Hinglish', set: 'practice',
      text: 'Meri photography ka portfolio website chahiye, bilkul simple. Gallery aur contact form hona chahiye. Blog nahi chahiye. 10 din mein ready ho jaye.',
      expect: [
        { cat: 'deliverable', has: 'website', status: 'confirmed' },
        { cat: 'vague', has: 'simple', status: 'unclear' },
        { cat: 'feature', has: 'gallery', status: 'confirmed' },
        { cat: 'feature', has: 'contact form', status: 'confirmed' },
        { cat: 'exclusion', has: 'blog', status: 'confirmed' },
        { cat: 'date', has: '10 din', status: 'confirmed' }
      ],
      not: [{ cat: 'feature', has: 'blog' }],
      checklist: { pages: 'confirmed', deadline: 'confirmed', content: 'missing', done: 'missing', budget: 'missing' },
      notUnderstood: [] },

    { id: 'A06', lang: 'Hinglish', set: 'practice',
      text: 'Hamari NGO ke liye donation page banana hai. Online payment hona chahiye. Hindi aur English dono mein chahiye. Photos aur videos hum denge. Jab tak aap sab test na kar lo, kaam khatam nahi maana jayega.',
      expect: [
        { cat: 'deliverable', has: 'donation page', status: 'confirmed' },
        { cat: 'feature', has: 'online payment', status: 'confirmed' },
        { cat: 'constraint', has: 'hindi', status: 'confirmed' },
        { cat: 'responsibility', has: 'photos', status: 'confirmed' },
        { cat: 'done', has: 'test', status: 'confirmed' }
      ],
      not: [],
      checklist: { pages: 'confirmed', deadline: 'missing', content: 'missing', done: 'confirmed', budget: 'missing' },
      notUnderstood: [] },

    { id: 'A07', lang: 'Hinglish', set: 'practice',
      text: 'Mujhe apne restaurant ka menu card design karwana hai. Size A4, dono taraf print. Veg aur non-veg alag sections mein chahiye. Kal tak chahiye, bahut urgent hai.',
      expect: [
        { cat: 'deliverable', has: 'menu card', status: 'confirmed' },
        { cat: 'constraint', has: 'a4', status: 'confirmed' },
        { cat: 'constraint', has: 'dono taraf', status: 'confirmed' },
        { cat: 'feature', has: 'veg', status: 'confirmed' },
        { cat: 'date', has: 'kal', status: 'confirmed' },
        { cat: 'vague', has: 'urgent', status: 'unclear' }
      ],
      not: [],
      checklist: { pages: null, deadline: 'confirmed', content: null, done: 'missing', budget: 'missing' },
      notUnderstood: [] },

    { id: 'A08', lang: 'Hinglish', set: 'practice',
      text: 'Online kapdon ki dukaan banani hai, 50 products ke saath. Cart aur payment gateway chahiye. Delivery tracking abhi nahi, baad mein. Domain aur hosting aap dekh lena. Budget 40 se 50 hazaar hai.',
      expect: [
        { cat: 'deliverable', has: 'dukaan', status: 'confirmed' },
        { cat: 'feature', has: '50 products', status: 'confirmed' },
        { cat: 'feature', has: 'cart', status: 'confirmed' },
        { cat: 'feature', has: 'payment gateway', status: 'confirmed' },
        { cat: 'exclusion', has: 'delivery tracking', status: 'confirmed' },
        { cat: 'responsibility', has: 'hosting', status: 'confirmed' },
        { cat: 'budget', has: '40', status: 'confirmed' }
      ],
      not: [{ cat: 'feature', has: 'delivery tracking' }],
      checklist: { pages: 'missing', deadline: 'missing', content: 'missing', done: 'missing', budget: 'confirmed' },
      notUnderstood: [] },

    { id: 'A09', lang: 'Hinglish', set: 'practice',
      text: 'College fest ke liye ek poster aur ek Instagram reel banani hai. Theme cyberpunk hai. Poster A3 size mein chahiye. Reel 30 second ki honi chahiye. Fest 18 January ko hai. Poster 10 January tak chahiye.',
      expect: [
        { cat: 'deliverable', has: 'poster', status: 'confirmed' },
        { cat: 'deliverable', has: 'reel', status: 'confirmed' },
        { cat: 'constraint', has: 'cyberpunk', status: 'confirmed' },
        { cat: 'constraint', has: 'a3', status: 'confirmed' },
        { cat: 'constraint', has: '30 second', status: 'confirmed' },
        { cat: 'date', has: '10 january', status: 'confirmed' },
        { cat: 'date', has: '18 january', status: 'confirmed' }
      ],
      not: [],
      checklist: { pages: null, deadline: 'confirmed', content: null, done: 'missing', budget: 'missing' },
      notUnderstood: [] },

    { id: 'A10', lang: 'Hinglish', set: 'practice',
      text: 'Purani website ko naya look dena hai aur mobile friendly banana hai. Content wahi rahega, hum denge. Hosting hum sambhal lenge. Jaldi chahiye. Sirf home aur contact page rahenge.',
      expect: [
        { cat: 'deliverable', has: 'website', status: 'confirmed' },
        { cat: 'constraint', has: 'mobile', status: 'confirmed' },
        { cat: 'responsibility', has: 'content', status: 'confirmed' },
        { cat: 'responsibility', has: 'hosting', status: 'confirmed' },
        { cat: 'vague', has: 'jaldi', status: 'unclear' },
        { cat: 'feature', has: 'contact page', status: 'confirmed' }
      ],
      not: [],
      checklist: { pages: 'confirmed', deadline: 'unclear', content: 'confirmed', done: 'missing', budget: 'missing' },
      notUnderstood: [] },

    { id: 'A11', lang: 'English', set: 'practice',
      text: 'Hello, we are a small bakery in Pune and we would like a website. We need a home page, a menu page, and a contact page. We will provide all the photos and text. The budget is Rs 25,000. Please deliver by 10 January.',
      expect: [
        { cat: 'deliverable', has: 'website', status: 'confirmed' },
        { cat: 'feature', has: 'home page', status: 'confirmed' },
        { cat: 'feature', has: 'menu page', status: 'confirmed' },
        { cat: 'feature', has: 'contact page', status: 'confirmed' },
        { cat: 'responsibility', has: 'photos', status: 'confirmed' },
        { cat: 'responsibility', has: 'text', status: 'confirmed' },
        { cat: 'budget', has: '25,000', status: 'confirmed' },
        { cat: 'date', has: '10 january', status: 'confirmed' }
      ],
      not: [],
      checklist: { pages: 'confirmed', deadline: 'confirmed', content: 'confirmed', done: 'missing', budget: 'confirmed' },
      notUnderstood: [] },

    { id: 'A12', lang: 'English', set: 'practice',
      text: 'Our startup needs a logo and a brand colour palette. Something clean and memorable. Final files in PNG and SVG. We can pay up to 6000 rupees.',
      expect: [
        { cat: 'deliverable', has: 'logo', status: 'confirmed' },
        { cat: 'deliverable', has: 'colour palette', status: 'confirmed' },
        { cat: 'vague', has: 'clean', status: 'unclear' },
        { cat: 'vague', has: 'memorable', status: 'unclear' },
        { cat: 'constraint', has: 'png', status: 'confirmed' },
        { cat: 'budget', has: '6000', status: 'confirmed' }
      ],
      not: [],
      checklist: { pages: null, deadline: 'missing', content: null, done: 'missing', budget: 'confirmed' },
      notUnderstood: [] },

    { id: 'A13', lang: 'English', set: 'practice',
      text: 'I want a landing page for my online yoga course. One page only. It should have a sign-up form and a video. No blog, no shop. I need it live by 3 February. Done means I can collect sign-ups and get an email for each one.',
      expect: [
        { cat: 'deliverable', has: 'landing page', status: 'confirmed' },
        { cat: 'feature', has: 'one page', status: 'confirmed' },
        { cat: 'feature', has: 'sign-up form', status: 'confirmed' },
        { cat: 'feature', has: 'video', status: 'confirmed' },
        { cat: 'exclusion', has: 'blog', status: 'confirmed' },
        { cat: 'exclusion', has: 'shop', status: 'confirmed' },
        { cat: 'date', has: '3 february', status: 'confirmed' },
        { cat: 'done', has: 'done means', status: 'confirmed' }
      ],
      not: [{ cat: 'feature', has: 'blog' }, { cat: 'feature', has: 'shop' }],
      checklist: { pages: 'confirmed', deadline: 'confirmed', content: 'missing', done: 'confirmed', budget: 'missing' },
      notUnderstood: [] },

    { id: 'A14', lang: 'English', set: 'practice',
      text: 'Please design a 6 page company brochure for our packaging company. A4 size. Modern look. We will send the logo and text. Need it in 2 weeks.',
      expect: [
        { cat: 'deliverable', has: 'brochure', status: 'confirmed' },
        { cat: 'feature', has: '6 page', status: 'confirmed' },
        { cat: 'constraint', has: 'a4', status: 'confirmed' },
        { cat: 'vague', has: 'modern', status: 'unclear' },
        { cat: 'responsibility', has: 'logo', status: 'confirmed' },
        { cat: 'responsibility', has: 'text', status: 'confirmed' },
        { cat: 'date', has: '2 weeks', status: 'confirmed' }
      ],
      not: [],
      checklist: { pages: null, deadline: 'confirmed', content: null, done: 'missing', budget: 'missing' },
      notUnderstood: [] },

    { id: 'A15', lang: 'English', set: 'practice',
      text: 'We need an e-commerce site for handmade candles with about 30 products. Payment through Razorpay. Customers should be able to track orders. No mobile app. Budget is flexible. Launch before 1 March.',
      expect: [
        { cat: 'deliverable', has: 'e-commerce', status: 'confirmed' },
        { cat: 'feature', has: '30 products', status: 'confirmed' },
        { cat: 'feature', has: 'razorpay', status: 'confirmed' },
        { cat: 'feature', has: 'track orders', status: 'confirmed' },
        { cat: 'exclusion', has: 'mobile app', status: 'confirmed' },
        { cat: 'vague', has: 'flexible', status: 'unclear' },
        { cat: 'date', has: '1 march', status: 'confirmed' }
      ],
      not: [{ cat: 'feature', has: 'mobile app' }],
      checklist: { pages: 'missing', deadline: 'confirmed', content: 'missing', done: 'missing', budget: 'unclear' },
      notUnderstood: [] },

    { id: 'A16', lang: 'English', set: 'practice',
      text: 'Can you make it nice and user friendly? Maybe something like Airbnb.',
      expect: [
        { cat: 'vague', has: 'nice', status: 'unclear' },
        { cat: 'vague', has: 'user friendly', status: 'unclear' }
      ],
      not: [],
      checklist: { pages: 'missing', deadline: 'missing', content: 'missing', done: 'missing', budget: 'missing' },
      notUnderstood: ['something like Airbnb'] },

    { id: 'A17', lang: 'English', set: 'practice',
      text: 'Hi team. We run a small NGO for stray dogs. We need a simple website with a donate button. Contact: 98765 43210 or help@strayhelp.org. Our budget is Rs 10,000. We want it in 3 weeks. We will write the text ourselves.',
      expect: [
        { cat: 'deliverable', has: 'website', status: 'confirmed' },
        { cat: 'vague', has: 'simple', status: 'unclear' },
        { cat: 'feature', has: 'donate', status: 'confirmed' },
        { cat: 'other', has: 'contact detail', status: 'confirmed' },
        { cat: 'budget', has: '10,000', status: 'confirmed' },
        { cat: 'date', has: '3 weeks', status: 'confirmed' },
        { cat: 'responsibility', has: 'text', status: 'confirmed' }
      ],
      not: [],
      checklist: { pages: 'missing', deadline: 'confirmed', content: 'confirmed', done: 'missing', budget: 'confirmed' },
      notUnderstood: ['We run a small NGO for stray dogs'] },

    { id: 'A18', lang: 'English', set: 'practice',
      text: 'Need a mobile app for food delivery in our town. Customers, restaurants and delivery boys all need separate logins. iOS and Android both. We have no fixed budget yet. 4 months timeline.',
      expect: [
        { cat: 'deliverable', has: 'app', status: 'confirmed' },
        { cat: 'feature', has: 'login', status: 'confirmed' },
        { cat: 'constraint', has: 'ios', status: 'confirmed' },
        { cat: 'date', has: '4 months', status: 'confirmed' }
      ],
      not: [],
      checklist: { pages: 'missing', deadline: 'confirmed', content: 'missing', done: 'missing', budget: 'unclear' },
      notUnderstood: [] },

    { id: 'A19', lang: 'English', set: 'practice',
      text: 'We want a website by Friday, but the real launch is on Monday. Keep it professional and easy to use.',
      expect: [
        { cat: 'deliverable', has: 'website', status: 'confirmed' },
        { cat: 'date', has: 'friday', status: 'unclear' },
        { cat: 'date', has: 'monday', status: 'unclear' },
        { cat: 'vague', has: 'professional', status: 'unclear' },
        { cat: 'vague', has: 'easy to use', status: 'unclear' }
      ],
      not: [],
      checklist: { pages: 'missing', deadline: 'unclear', content: 'missing', done: 'missing', budget: 'missing' },
      notUnderstood: [] },

    { id: 'A20', lang: 'English', set: 'practice',
      text: 'I need a resume website. Not a blog, just my projects and a contact form. I will write the text. Please host it on GitHub Pages. No payment features needed.',
      expect: [
        { cat: 'deliverable', has: 'website', status: 'confirmed' },
        { cat: 'exclusion', has: 'blog', status: 'confirmed' },
        { cat: 'feature', has: 'projects', status: 'confirmed' },
        { cat: 'feature', has: 'contact form', status: 'confirmed' },
        { cat: 'responsibility', has: 'text', status: 'confirmed' },
        { cat: 'constraint', has: 'github pages', status: 'confirmed' },
        { cat: 'exclusion', has: 'payment', status: 'confirmed' }
      ],
      not: [{ cat: 'feature', has: 'blog' }, { cat: 'feature', has: 'payment' }],
      checklist: { pages: 'confirmed', deadline: 'missing', content: 'confirmed', done: 'missing', budget: 'missing' },
      notUnderstood: [] },

    /* ---------- HELD BACK: do not tune on these ---------- */
    { id: 'H01', lang: 'Hinglish', set: 'held-back',
      text: 'Boss, ek wedding invitation video chahiye, 1 minute ki. Photos aur songs hum denge. Style thoda royal hona chahiye. 28 December tak do. Budget 7000 ke andar hai.',
      expect: [
        { cat: 'deliverable', has: 'invitation video', status: 'confirmed' },
        { cat: 'constraint', has: '1 minute', status: 'confirmed' },
        { cat: 'responsibility', has: 'photos', status: 'confirmed' },
        { cat: 'responsibility', has: 'songs', status: 'confirmed' },
        { cat: 'vague', has: 'royal', status: 'unclear' },
        { cat: 'date', has: '28 december', status: 'confirmed' },
        { cat: 'budget', has: '7000', status: 'confirmed' }
      ],
      not: [],
      checklist: { pages: null, deadline: 'confirmed', content: null, done: 'missing', budget: 'confirmed' },
      notUnderstood: [] },

    { id: 'H02', lang: 'Hinglish', set: 'held-back',
      text: 'Humein apne coaching institute ke liye website chahiye. Courses page, results page aur admission form hona chahiye. Online fees payment nahi chahiye. Design ekdum professional aur premium lage. Kaam 15 din mein khatam hona chahiye.',
      expect: [
        { cat: 'deliverable', has: 'website', status: 'confirmed' },
        { cat: 'feature', has: 'courses page', status: 'confirmed' },
        { cat: 'feature', has: 'results page', status: 'confirmed' },
        { cat: 'feature', has: 'admission form', status: 'confirmed' },
        { cat: 'exclusion', has: 'payment', status: 'confirmed' },
        { cat: 'vague', has: 'professional', status: 'unclear' },
        { cat: 'vague', has: 'premium', status: 'unclear' },
        { cat: 'date', has: '15 din', status: 'confirmed' }
      ],
      not: [{ cat: 'feature', has: 'payment' }],
      checklist: { pages: 'confirmed', deadline: 'confirmed', content: 'missing', done: 'missing', budget: 'missing' },
      notUnderstood: [] },

    { id: 'H03', lang: 'Hinglish', set: 'held-back',
      text: 'Mere paas ek chhota sa kirana store hai. Uske liye ek simple billing app chahiye jo phone pe chale. Internet na ho tab bhi kaam kare. Budget 20 hazaar se zyada nahi hai. 31 December se pehle chahiye.',
      expect: [
        { cat: 'deliverable', has: 'billing app', status: 'confirmed' },
        { cat: 'vague', has: 'simple', status: 'unclear' },
        { cat: 'constraint', has: 'internet', status: 'confirmed' },
        { cat: 'budget', has: '20 hazaar', status: 'confirmed' },
        { cat: 'date', has: '31 december', status: 'confirmed' }
      ],
      not: [],
      checklist: { pages: 'missing', deadline: 'confirmed', content: 'missing', done: 'missing', budget: 'confirmed' },
      notUnderstood: ['kirana store'] },

    { id: 'H04', lang: 'Hinglish', set: 'held-back',
      text: 'Hamari company ka brochure redesign karna hai. Purana wala PDF hum bhej denge. 8 pages, A5 size. Kuch bold aur fresh sa banao. Last date 5 January hai.',
      expect: [
        { cat: 'deliverable', has: 'brochure', status: 'confirmed' },
        { cat: 'responsibility', has: 'pdf', status: 'confirmed' },
        { cat: 'feature', has: '8 pages', status: 'confirmed' },
        { cat: 'constraint', has: 'a5', status: 'confirmed' },
        { cat: 'vague', has: 'bold', status: 'unclear' },
        { cat: 'vague', has: 'fresh', status: 'unclear' },
        { cat: 'date', has: '5 january', status: 'confirmed' }
      ],
      not: [],
      checklist: { pages: null, deadline: 'confirmed', content: null, done: 'missing', budget: 'missing' },
      notUnderstood: [] },

    { id: 'H05', lang: 'Hinglish', set: 'held-back',
      text: 'Mujhe Instagram ke liye 10 posts ka design chahiye. Har post mein ek quote hona chahiye. Hindi mein likhna hai, font bada rakhna. Koi logo nahi lagana. Jaldi se jaldi chahiye.',
      expect: [
        { cat: 'deliverable', has: '10 posts', status: 'confirmed' },
        { cat: 'feature', has: 'quote', status: 'confirmed' },
        { cat: 'constraint', has: 'hindi', status: 'confirmed' },
        { cat: 'vague', has: 'bada', status: 'unclear' },
        { cat: 'exclusion', has: 'logo', status: 'confirmed' },
        { cat: 'vague', has: 'jaldi', status: 'unclear' }
      ],
      not: [{ cat: 'feature', has: 'logo' }],
      checklist: { pages: null, deadline: 'unclear', content: null, done: 'missing', budget: 'missing' },
      notUnderstood: [] },

    { id: 'H06', lang: 'English', set: 'held-back',
      text: 'We need a booking website for our physiotherapy clinic. Patients should be able to pick a time slot and pay online. We do not need an admin dashboard for now. Our designer will give the logo and colours. Launch is planned for 20 February.',
      expect: [
        { cat: 'deliverable', has: 'booking website', status: 'confirmed' },
        { cat: 'feature', has: 'time slot', status: 'confirmed' },
        { cat: 'feature', has: 'pay online', status: 'confirmed' },
        { cat: 'exclusion', has: 'admin dashboard', status: 'confirmed' },
        { cat: 'responsibility', has: 'logo', status: 'confirmed' },
        { cat: 'date', has: '20 february', status: 'confirmed' }
      ],
      not: [{ cat: 'feature', has: 'admin dashboard' }],
      checklist: { pages: 'missing', deadline: 'confirmed', content: 'missing', done: 'missing', budget: 'missing' },
      notUnderstood: [] },

    /* H07 is no longer a clean held-back test: it showed that "end of the month" was wrongly Confirmed, and that one rule (BR.FUZZY_DATE_RE) was fixed after seeing it. */
    { id: 'H07', lang: 'English', set: 'held-back',
      text: 'Looking for someone to create a 2 minute explainer animation about our app. Script is ready, we will send it. Voiceover in English. Budget is around 30k. Needed before the end of the month.',
      expect: [
        { cat: 'deliverable', has: 'explainer animation', status: 'confirmed' },
        { cat: 'constraint', has: '2 minute', status: 'confirmed' },
        { cat: 'responsibility', has: 'script', status: 'confirmed' },
        { cat: 'constraint', has: 'voiceover', status: 'confirmed' },
        { cat: 'budget', has: '30k', status: 'confirmed' },
        { cat: 'date', has: 'end of the month', status: 'unclear' }
      ],
      not: [],
      checklist: { pages: null, deadline: 'unclear', content: null, done: 'missing', budget: 'confirmed' },
      notUnderstood: [] },

    { id: 'H08', lang: 'English', set: 'held-back',
      text: 'Hi, this is Rohan from FitLife Gym. We want to redo our gym website. Pages: Home, Plans, Trainers, Contact. Keep the old logo. Do not touch the member login, it must keep working. No budget set yet. Call me on 99887 76655.',
      expect: [
        { cat: 'deliverable', has: 'website', status: 'confirmed' },
        { cat: 'feature', has: 'trainers', status: 'confirmed' },
        { cat: 'constraint', has: 'logo', status: 'confirmed' },
        { cat: 'constraint', has: 'login', status: 'confirmed' },
        { cat: 'other', has: 'contact detail', status: 'confirmed' }
      ],
      not: [{ cat: 'feature', has: 'login' }],
      checklist: { pages: 'confirmed', deadline: 'missing', content: 'missing', done: 'missing', budget: 'unclear' },
      notUnderstood: ['this is Rohan from FitLife Gym'] },

    { id: 'H09', lang: 'English', set: 'held-back',
      text: 'I want an app for my college club to manage events and member lists. Members sign in with their college email. Android only. It should be really good and bug free. We have 6 weeks.',
      expect: [
        { cat: 'deliverable', has: 'app', status: 'confirmed' },
        { cat: 'feature', has: 'events', status: 'confirmed' },
        { cat: 'feature', has: 'member lists', status: 'confirmed' },
        { cat: 'feature', has: 'sign in', status: 'confirmed' },
        { cat: 'constraint', has: 'android', status: 'confirmed' },
        { cat: 'vague', has: 'really good', status: 'unclear' },
        { cat: 'vague', has: 'bug free', status: 'unclear' },
        { cat: 'date', has: '6 weeks', status: 'confirmed' }
      ],
      not: [],
      checklist: { pages: 'missing', deadline: 'confirmed', content: 'missing', done: 'missing', budget: 'missing' },
      notUnderstood: [] },

    { id: 'H10', lang: 'English', set: 'held-back',
      text: 'Need a poster for a blood donation camp on 12 January, A3, in Hindi and English. Also a short reel for Instagram, under 30 seconds. Our volunteers will send photos. Please do not use red and green together.',
      expect: [
        { cat: 'deliverable', has: 'poster', status: 'confirmed' },
        { cat: 'deliverable', has: 'reel', status: 'confirmed' },
        { cat: 'constraint', has: 'a3', status: 'confirmed' },
        { cat: 'constraint', has: 'hindi', status: 'confirmed' },
        { cat: 'constraint', has: '30 seconds', status: 'confirmed' },
        { cat: 'responsibility', has: 'photos', status: 'confirmed' },
        { cat: 'exclusion', has: 'red and green', status: 'confirmed' }
      ],
      not: [],
      checklist: { pages: null, deadline: 'missing', content: null, done: 'missing', budget: 'missing' },
      notUnderstood: [] }

  ];

  /* Fake AI replies that a careless AI could send. Every one of these must be caught by the checks in validator.js.
     The text below is split into clauses by code, so the clause numbers are: 1 Hi, 2 the website clause, 3 the payment clause,
     4 the photos clause, 5 the phone clause. */
  var T = 'Hi! Bhai bakery ke liye modern website chahiye. Online payment abhi nahi. Photos hum denge. Call me on 98765 43210.';
  function reply(points) { return JSON.stringify({ points: points }); }

  BR.FAKE_AI = [
    { id: 'F01', name: 'Reply is chatty text, not JSON', text: T, raw: 'Sure! Here are the points: website, menu page, no payment.', expect: 'reply' },
    { id: 'F02', name: 'JSON, but no points list', text: T, raw: '{"result":"ok"}', expect: 'reply' },
    { id: 'F03', name: 'Unknown category', text: T, raw: reply([{ clause: 2, category: 'priority', meaning: 'Website', quote: 'website' }]), expect: 'reply' },
    { id: 'F04', name: 'Empty quote', text: T, raw: reply([{ clause: 2, category: 'deliverable', meaning: 'Website', quote: '' }]), expect: 'reply' },
    { id: 'F05', name: 'Invented quote that is not in the clause', text: T, raw: reply([{ clause: 2, category: 'deliverable', meaning: 'Online store with 500 products', quote: 'online store with 500 products' }]), expect: 'points', rejected: 1, accepted: 0 },
    { id: 'F06', name: 'Clause number that does not exist', text: T, raw: reply([{ clause: 9, category: 'deliverable', meaning: 'Website', quote: 'website' }]), expect: 'points', rejected: 1, accepted: 0 },
    { id: 'F07', name: 'Negation flipped: "Online payment abhi nahi" read as a feature', text: T, raw: reply([{ clause: 3, category: 'feature', meaning: 'Online payment', quote: 'Online payment' }]), expect: 'points', rejected: 1, accepted: 0 },
    { id: 'F08', name: 'Exclusion whose quote leaves out the negation', text: T, raw: reply([{ clause: 3, category: 'exclusion', meaning: 'No online payment', quote: 'Online payment' }]), expect: 'points', rejected: 1, accepted: 0 },
    { id: 'F09', name: 'Point attached to the greeting clause', text: T, raw: reply([{ clause: 1, category: 'deliverable', meaning: 'Greeting', quote: 'Hi' }]), expect: 'points', rejected: 1, accepted: 0 },
    { id: 'F10', name: 'Quote taken from a different clause', text: T, raw: reply([{ clause: 4, category: 'deliverable', meaning: 'Website', quote: 'website' }]), expect: 'points', rejected: 1, accepted: 0 },
    { id: 'F11', name: 'Quote that repeats a phone number the browser hid', text: T, raw: reply([{ clause: 5, category: 'other', meaning: 'Phone number', quote: '98765 43210' }]), expect: 'points', rejected: 1, accepted: 0 },
    { id: 'F12', name: 'Mixed reply: one good point, one invented', text: T, raw: reply([
      { clause: 2, category: 'deliverable', meaning: 'Website for bakery', quote: 'website' },
      { clause: 2, category: 'feature', meaning: 'Delivery tracking', quote: 'delivery tracking' }]), expect: 'points', rejected: 1, accepted: 1 },
    { id: 'F14', name: 'Reply wrapped in a code fence (some AIs do this): accepted', text: T, raw: '```json\n' + reply([{ clause: 2, category: 'deliverable', meaning: 'Website for bakery', quote: 'website' }]) + '\n```', expect: 'points', rejected: 0, accepted: 1 },
    { id: 'F13', name: 'A real quote with a vague word: accepted, but code labels it Unclear', text: T, raw: reply([{ clause: 2, category: 'feature', meaning: 'Modern website', quote: 'modern website' }]), expect: 'points', rejected: 0, accepted: 1, status: 'unclear' }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
