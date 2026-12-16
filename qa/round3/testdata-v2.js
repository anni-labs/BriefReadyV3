/* testdata-v2.js - 12 fresh requests (V01-V12), written and labelled on 11 December 2026 BEFORE the rule changes of v6 were made.
   Why a new set: the old held-back set H01-H10 was read while diagnosing v5 failures, so it can no longer be a fair test.
   Honest warning: these were written by the person fixing the rules, so they lean toward the bugs being fixed (keep-as-is wording,
   "our designer", Hinglish budget caps, page lists). They check that the fixes work and nothing else broke. They are NOT a measure
   of accuracy on real clients: for that, collect 50 to 100 real requests from people outside the team.
   All names and numbers are invented. */
(function (root) {
  var BR = root.BR = root.BR || {};
  BR.TEST_REQUESTS = (BR.TEST_REQUESTS || []).concat([
    { id: 'V01', lang: 'Hinglish', set: 'v2',
      text: 'Namaste, hamare gym ki website ko naya look dena hai. Purana logo waisa hi rakhna, usse mat badalna. Pages: Home, Trainers, Plans aur Contact. Member login ko haath mat lagana, wo chalta rehna chahiye. Budget 25 hazaar tak hai. 10 February tak chahiye.',
      expect: [
        { cat: 'deliverable', has: 'website', status: 'confirmed' },
        { cat: 'constraint', has: 'logo', status: 'confirmed' },
        { cat: 'feature', has: 'trainers', status: 'confirmed' },
        { cat: 'constraint', has: 'login', status: 'confirmed' },
        { cat: 'budget', has: '25 hazaar', status: 'confirmed' },
        { cat: 'date', has: '10 february', status: 'confirmed' }
      ],
      not: [ { cat: 'exclusion', has: 'login' }, { cat: 'exclusion', has: 'logo' } ],
      checklist: { deadline: 'confirmed', budget: 'confirmed' }, notUnderstood: [] },

    { id: 'V02', lang: 'English', set: 'v2',
      text: 'We run a small cafe and need a new website. Please keep our current logo and brand colours as they are. Our photographer will send the photos. Pages needed: Menu, Gallery, Contact. We have 3 weeks. Budget is not more than 40,000.',
      expect: [
        { cat: 'deliverable', has: 'website', status: 'confirmed' },
        { cat: 'constraint', has: 'logo', status: 'confirmed' },
        { cat: 'responsibility', has: 'photos', status: 'confirmed' },
        { cat: 'feature', has: 'gallery', status: 'confirmed' },
        { cat: 'date', has: '3 weeks', status: 'confirmed' },
        { cat: 'budget', has: '40,000', status: 'confirmed' }
      ],
      not: [ { cat: 'responsibility', has: 'builder provides the photos' } ],
      checklist: { deadline: 'confirmed', budget: 'confirmed' }, notUnderstood: [] },

    { id: 'V03', lang: 'Hinglish', set: 'v2',
      text: 'Mujhe apni dukaan ke liye ek chhota billing software chahiye jo mobile pe chale. Bina internet ke bhi chalna chahiye. Budget 15 hazaar se zyada nahi hai. Kaam ek mahine mein ho jana chahiye.',
      expect: [
        { cat: 'deliverable', has: 'billing software', status: 'confirmed' },
        { cat: 'constraint', has: 'internet', status: 'confirmed' },
        { cat: 'budget', has: '15 hazaar', status: 'confirmed' },
        { cat: 'date', has: 'ek mahine', status: 'confirmed' }
      ],
      not: [ { cat: 'deliverable', has: 'online store' } ], checklist: { deadline: 'confirmed', budget: 'confirmed' }, notUnderstood: [] },

    { id: 'V04', lang: 'English', set: 'v2',
      text: 'Need a 45 second promo video for our new mobile app launch. Voiceover in English, with subtitles. The client will provide the script and screen recordings. Delivery by 15 March. Budget around 50k.',
      expect: [
        { cat: 'deliverable', has: 'promo video', status: 'confirmed' },
        { cat: 'constraint', has: '45 second', status: 'confirmed' },
        { cat: 'constraint', has: 'english', status: 'confirmed' },
        { cat: 'responsibility', has: 'script', status: 'confirmed' },
        { cat: 'date', has: '15 march', status: 'confirmed' },
        { cat: 'budget', has: '50k', status: 'confirmed' }
      ],
      not: [], checklist: { deadline: 'confirmed', budget: 'confirmed' }, notUnderstood: [] },

    { id: 'V05', lang: 'Hinglish', set: 'v2',
      text: 'Bhai, mere college fest ke liye 3 poster aur ek reel banani hai. Hindi aur English dono mein. Hamare volunteers photos bhej denge. Last date 20 January hai. Koi bhi red color mat use karna.',
      expect: [
        { cat: 'deliverable', has: 'poster', status: 'confirmed' },
        { cat: 'deliverable', has: 'reel', status: 'confirmed' },
        { cat: 'constraint', has: 'hindi', status: 'confirmed' },
        { cat: 'responsibility', has: 'photos', status: 'confirmed' },
        { cat: 'date', has: '20 january', status: 'confirmed' },
        { cat: 'exclusion', has: 'red', status: 'confirmed' }
      ],
      not: [], checklist: { deadline: 'confirmed', budget: 'missing' }, notUnderstood: [] },

    { id: 'V06', lang: 'English', set: 'v2',
      text: 'I want to redo my portfolio website. Do not change the design of the projects section. Not only a homepage, I also need a contact form. Needed ASAP.',
      expect: [
        { cat: 'deliverable', has: 'website', status: 'confirmed' },
        { cat: 'constraint', has: 'projects', status: 'confirmed' },
        { cat: 'feature', has: 'contact form', status: 'confirmed' },
        { cat: 'vague', has: 'asap', status: 'unclear' }
      ],
      not: [ { cat: 'exclusion', has: 'projects' }, { cat: 'exclusion', has: 'homepage' } ],
      checklist: { deadline: 'unclear' }, notUnderstood: [] },

    { id: 'V07', lang: 'English', set: 'v2',
      text: 'Please create a landing page for our yoga retreat in Goa. We will write all the text and send the photos ourselves. The registration form should collect name, email and phone. Launch is 1 April. Our budget is 35k.',
      expect: [
        { cat: 'deliverable', has: 'landing page', status: 'confirmed' },
        { cat: 'responsibility', has: 'text', status: 'confirmed' },
        { cat: 'responsibility', has: 'photos', status: 'confirmed' },
        { cat: 'feature', has: 'registration form', status: 'confirmed' },
        { cat: 'date', has: '1 april', status: 'confirmed' },
        { cat: 'budget', has: '35k', status: 'confirmed' }
      ],
      not: [], checklist: { deadline: 'confirmed', budget: 'confirmed', content: 'confirmed' }, notUnderstood: [] },

    { id: 'V08', lang: 'Hinglish', set: 'v2',
      text: 'Humein ek e-commerce site chahiye saree bechne ke liye. Online payment aur order tracking dono chahiye. Admin panel abhi nahi chahiye. Product photos hum denge. Pandrah din mein ready chahiye.',
      expect: [
        { cat: 'deliverable', has: 'e-commerce', status: 'confirmed' },
        { cat: 'feature', has: 'online payment', status: 'confirmed' },
        { cat: 'feature', has: 'order tracking', status: 'confirmed' },
        { cat: 'exclusion', has: 'admin', status: 'confirmed' },
        { cat: 'responsibility', has: 'photos', status: 'confirmed' },
        { cat: 'date', has: 'pandrah din', status: 'confirmed' }
      ],
      not: [], checklist: { deadline: 'confirmed' }, notUnderstood: [] },

    { id: 'V09', lang: 'English', set: 'v2',
      text: 'We are an NGO. Need a donation website with a donate button. Hosting and domain we already have. No blog, no login. Looks should be clean. We need it in 2 months.',
      expect: [
        { cat: 'deliverable', has: 'website', status: 'confirmed' },
        { cat: 'feature', has: 'donate', status: 'confirmed' },
        { cat: 'responsibility', has: 'domain', status: 'confirmed' },
        { cat: 'exclusion', has: 'blog', status: 'confirmed' },
        { cat: 'exclusion', has: 'login', status: 'confirmed' },
        { cat: 'vague', has: 'clean', status: 'unclear' },
        { cat: 'date', has: '2 months', status: 'confirmed' }
      ],
      not: [], checklist: { deadline: 'confirmed' }, notUnderstood: ['We are an NGO'] },

    { id: 'V10', lang: 'Hinglish', set: 'v2',
      text: 'Mere Instagram page ke liye 12 reels ke thumbnails chahiye. Style simple lekin catchy ho. Photos main bhejungi. Kal tak chahiye. Koi budget nahi hai abhi.',
      expect: [
        { cat: 'deliverable', has: 'thumbnail', status: 'confirmed' },
        { cat: 'vague', has: 'simple', status: 'unclear' },
        { cat: 'vague', has: 'catchy', status: 'unclear' },
        { cat: 'responsibility', has: 'photos', status: 'confirmed' },
        { cat: 'date', has: 'kal', status: 'confirmed' }
      ],
      not: [], checklist: { deadline: 'confirmed', budget: 'unclear' }, notUnderstood: [] },

    { id: 'V11', lang: 'English', set: 'v2',
      text: 'Need a website for my dental clinic by 5 March. Actually the launch event is 20 March so make it ready by then. Budget 60,000. I will send the photos.',
      expect: [
        { cat: 'deliverable', has: 'website', status: 'confirmed' },
        { cat: 'date', has: '5 march', status: 'unclear' },
        { cat: 'date', has: '20 march', status: 'unclear' },
        { cat: 'budget', has: '60,000', status: 'confirmed' },
        { cat: 'responsibility', has: 'photos', status: 'confirmed' }
      ],
      not: [], checklist: { deadline: 'unclear', budget: 'confirmed' }, notUnderstood: [] },

    { id: 'V12', lang: 'English', set: 'v2',
      text: 'Make something amazing for my brand. Budget is flexible. Do it fast. Thanks!',
      expect: [
        { cat: 'vague', has: 'flexible', status: 'unclear' },
        { cat: 'vague', has: 'fast', status: 'unclear' }
      ],
      not: [], checklist: { budget: 'unclear' }, notUnderstood: ['Make something amazing for my brand'] }
  ]);
})(typeof window !== 'undefined' ? window : globalThis);
