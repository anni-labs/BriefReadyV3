/* testdata-r3.js - Round 3 independent test requests (R3-01 to R3-08) and semantic adversarial fake AI cases (F20-F22).
   Covers contradictory requirements, contextual Hinglish negations, Hinglish ownership, and readiness edge cases.
   All names and numbers are invented. */
(function (root) {
  var BR = root.BR = root.BR || {};
  BR.TEST_REQUESTS = (BR.TEST_REQUESTS || []).concat([
    { id: 'R3-01', lang: 'English', set: 'round-3',
      text: 'Build a clinic website with online payment. Actually no online payment needed right now. Pages: Home, Doctors, Contact. Budget Rs 20,000. Delivery by 25 April.',
      expect: [
        { cat: 'deliverable', has: 'website', status: 'confirmed' },
        { cat: 'feature', has: 'online payment', status: 'unclear' },
        { cat: 'exclusion', has: 'online payment', status: 'unclear' },
        { cat: 'feature', has: 'doctors', status: 'confirmed' },
        { cat: 'budget', has: '20,000', status: 'confirmed' },
        { cat: 'date', has: '25 april', status: 'confirmed' }
      ],
      not: [], checklist: { pages: 'confirmed', features: 'unclear', deadline: 'confirmed', budget: 'confirmed' }, notUnderstood: [] },

    { id: 'R3-02', lang: 'Hinglish', set: 'round-3',
      text: 'Bhai coaching centre ke liye web portal banana hai. Payment gateway mat daalna, sirf contact form aur gallery chahiye. Photos humare paas pehle se hai. 15 May tak ready chahiye.',
      expect: [
        { cat: 'deliverable', has: 'portal', status: 'confirmed' },
        { cat: 'exclusion', has: 'payment gateway', status: 'confirmed' },
        { cat: 'feature', has: 'contact form', status: 'confirmed' },
        { cat: 'feature', has: 'gallery', status: 'confirmed' },
        { cat: 'responsibility', has: 'photos', status: 'confirmed' },
        { cat: 'date', has: '15 may', status: 'confirmed' }
      ],
      not: [ { cat: 'feature', has: 'online payment' } ], checklist: { deadline: 'confirmed', budget: 'missing' }, notUnderstood: [] },

    { id: 'R3-03', lang: 'English', set: 'round-3',
      text: 'Need a mobile app for gym bookings. We will write the page text. You will write the page text. Budget is Rs 45,000. Ready in 6 weeks.',
      expect: [
        { cat: 'deliverable', has: 'mobile app', status: 'confirmed' },
        { cat: 'feature', has: 'booking', status: 'confirmed' },
        { cat: 'responsibility', has: 'page text', status: 'unclear' },
        { cat: 'budget', has: '45,000', status: 'confirmed' },
        { cat: 'date', has: '6 weeks', status: 'confirmed' }
      ],
      not: [], checklist: { content: 'unclear', deadline: 'confirmed', budget: 'confirmed' }, notUnderstood: [] },

    { id: 'R3-04', lang: 'Hinglish', set: 'round-3',
      text: 'Humein apni bakery ke liye ek website chahiye. WhatsApp pe order aur menu page hona chahiye. Design shandar aur colourful ho. Budget 12 hazaar tak hai. Jaldi chahiye.',
      expect: [
        { cat: 'deliverable', has: 'website', status: 'confirmed' },
        { cat: 'feature', has: 'online ordering', status: 'confirmed' },
        { cat: 'feature', has: 'menu page', status: 'confirmed' },
        { cat: 'vague', has: 'shandar', status: 'unclear' },
        { cat: 'vague', has: 'colourful', status: 'unclear' },
        { cat: 'budget', has: '12 hazaar', status: 'confirmed' },
        { cat: 'vague', has: 'jaldi', status: 'unclear' }
      ],
      not: [], checklist: { deadline: 'unclear', budget: 'confirmed' }, notUnderstood: [] },

    { id: 'R3-05', lang: 'English', set: 'round-3',
      text: 'Create a portfolio website on React. Works offline too. Keep the existing logo as it is. Admin login and search bar needed. Done when you approve the final version. Budget Rs 30,000.',
      expect: [
        { cat: 'deliverable', has: 'website', status: 'confirmed' },
        { cat: 'constraint', has: 'react', status: 'confirmed' },
        { cat: 'constraint', has: 'offline', status: 'confirmed' },
        { cat: 'constraint', has: 'logo', status: 'confirmed' },
        { cat: 'feature', has: 'admin', status: 'confirmed' },
        { cat: 'feature', has: 'search', status: 'confirmed' },
        { cat: 'done', has: 'approve', status: 'confirmed' },
        { cat: 'budget', has: '30,000', status: 'confirmed' }
      ],
      not: [ { cat: 'exclusion', has: 'logo' }, { cat: 'exclusion', has: 'offline' } ], checklist: { done: 'confirmed', budget: 'confirmed' }, notUnderstood: [] },

    { id: 'R3-06', lang: 'Hinglish', set: 'round-3',
      text: 'Event ke liye 5 posters aur ek video invitation banana hai. Marathi mein chahiye. Domain maine le li hai. Budget Rs 9000. 10 June tak.',
      expect: [
        { cat: 'deliverable', has: 'poster', status: 'confirmed' },
        { cat: 'deliverable', has: 'video', status: 'confirmed' },
        { cat: 'constraint', has: 'marathi', status: 'confirmed' },
        { cat: 'responsibility', has: 'domain', status: 'confirmed' },
        { cat: 'budget', has: '9000', status: 'confirmed' },
        { cat: 'date', has: '10 june', status: 'confirmed' }
      ],
      not: [], checklist: { deadline: 'confirmed', budget: 'confirmed' }, notUnderstood: [] }
  ]);

  function rep(points) { return JSON.stringify({ points: points }); }
  BR.FAKE_AI = (BR.FAKE_AI || []).concat([
    { id: 'F20', name: 'Semantic: responsibility role flipped (builder -> client)',
      text: 'You will write all the page text for the website.',
      raw: rep([{ clause: 1, category: 'responsibility', meaning: 'Client provides page text', quote: 'You will write all the page text' }]),
      expect: 'points', rejected: 1, accepted: 0 },
    { id: 'F21', name: 'Semantic: positive feature smuggled inside exclusion category',
      text: 'No login needed for the website.',
      raw: rep([{ clause: 1, category: 'exclusion', meaning: 'Login system included', quote: 'No login needed' }]),
      expect: 'points', rejected: 1, accepted: 0 },
    { id: 'F22', name: 'Semantic: valid Hinglish paraphrase grounded via gloss',
      text: 'Dukaan ke liye website banwana hai.',
      raw: rep([{ clause: 1, category: 'deliverable', meaning: 'Store website to build', quote: 'Dukaan ke liye website banwana hai' }]),
      expect: 'points', rejected: 0, accepted: 1, status: 'confirmed' }
  ]);
})(typeof window !== 'undefined' ? window : globalThis);
