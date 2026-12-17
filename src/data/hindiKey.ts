import type { KeyedRequest } from './answerKey'

// Hindi (Devanagari) and Hinglish (Hindi in Latin letters) answer key, same rules as ANSWER_KEY:
// decisions not listed in `expect` are 'missing'; a negated or hedged mention is 'unclear'.
// Labels were written by reading each message, before the rules that handle it existed. These messages were
// then used to write and tune those rules, so this score is flattering. HINDI_HOLDOUT_KEY is the fairer test.
// Written by the project's AI assistant: one author's judgement, not native-speaker reviewed yet.
export const HINDI_KEY: KeyedRequest[] = [
  { id: 'hi-salon', text: 'हमें अपने सैलून के लिए एक वेबसाइट चाहिए। पांच पेज होने चाहिए और ऑनलाइन बुकिंग की सुविधा भी। बजट ₹40,000 है। 15 मार्च तक तैयार होनी चाहिए।', expect: { deliverable: 'confirmed', pages: 'confirmed', features: 'confirmed', budget: 'confirmed', deadline: 'confirmed' } },
  { id: 'hi-vague', text: 'मुझे एक सुंदर और मॉडर्न वेबसाइट चाहिए, जल्दी से जल्दी।', expect: { deliverable: 'confirmed', style: 'unclear', deadline: 'unclear' } },
  { id: 'hi-logo', text: 'हमारे कैफ़े के लिए लोगो बनाना है। शायद दो बदलाव चाहिए होंगे। बजट लगभग 5000 रुपये है।', expect: { deliverable: 'confirmed', revisions: 'unclear', budget: 'unclear' } },
  { id: 'hi-content', text: 'हम सारी तस्वीरें और टेक्स्ट भेज देंगे। वेबसाइट मोबाइल पर अच्छी चलनी चाहिए। हमारे पास पहले से डोमेन है।', expect: { deliverable: 'confirmed', content: 'confirmed', mobile: 'confirmed', hosting: 'confirmed' } },
  { id: 'hi-store', text: 'दुकान के लिए एक ऑनलाइन स्टोर चाहिए जिसमें कार्ट और ऑनलाइन पेमेंट हो। हमारे मालिक अंतिम डिज़ाइन अप्रूव करेंगे। लॉन्च के बाद 6 महीने का सपोर्ट भी चाहिए।', expect: { deliverable: 'confirmed', features: 'confirmed', approvals: 'confirmed', maintenance: 'confirmed' } },
  { id: 'hi-done', text: 'हमें एक डैशबोर्ड चाहिए। काम तब पूरा माना जाएगा जब मैनेजर हर हफ़्ते की बिक्री देख सके।', expect: { deliverable: 'confirmed', features: 'confirmed', done: 'confirmed' } },
  { id: 'hi-nothing', text: 'नमस्ते, क्या आप इस हफ़्ते बात करने के लिए फ़्री हैं?', expect: {} },
  { id: 'hi-negation', text: 'वेबसाइट चाहिए लेकिन ब्लॉग नहीं चाहिए। बजट अभी तय नहीं है।', expect: { deliverable: 'confirmed', features: 'unclear', budget: 'unclear' } },
  { id: 'hi-mixed', text: 'हमें एक portfolio वेबसाइट चाहिए, 3 पेज, अगले हफ़्ते तक।', expect: { deliverable: 'confirmed', pages: 'confirmed', deadline: 'unclear' } },
  { id: 'hl-gym', text: 'Bhai mujhe apne gym ke liye website chahiye, 2 hafte mein chahiye, budget 20k hai.', expect: { deliverable: 'confirmed', deadline: 'confirmed', budget: 'confirmed' } },
  { id: 'hl-bakery', text: 'Hamari bakery ke liye ek simple sa website banana hai, paanch page, aur online order ka option. Photos hum denge.', expect: { deliverable: 'confirmed', style: 'unclear', pages: 'confirmed', features: 'confirmed', content: 'confirmed' } },
  { id: 'hl-vague', text: 'Kuch mast sa chahiye hamare startup ke liye, jaldi.', expect: { style: 'unclear', deadline: 'unclear' } },
  { id: 'hl-poster', text: 'Poster design karna hai college fest ke liye. Do baar changes chalenge. Shukravar tak chahiye.', expect: { deliverable: 'confirmed', revisions: 'confirmed', deadline: 'confirmed' } },
  { id: 'hl-maybe-pages', text: 'Website chahiye, shayad 6 page, pakka nahi pata. Budget kitna lagega batao.', expect: { deliverable: 'confirmed', pages: 'unclear', budget: 'unclear' } },
  { id: 'hl-brand-hosting', text: 'Website ka redesign karna hai. Hamare paas logo aur brand colours already hain. Hosting bhi hamare paas hai. Mobile pe bhi sahi chalna chahiye.', expect: { deliverable: 'confirmed', brand: 'confirmed', hosting: 'confirmed', mobile: 'confirmed' } },
  { id: 'hl-launch', text: 'Ek landing page chahiye product launch ke liye. Final approval mere boss denge. Launch ke baad 3 mahine ka support chahiye.', expect: { deliverable: 'confirmed', approvals: 'confirmed', maintenance: 'confirmed' } },
  { id: 'hl-done', text: 'App tab complete maana jayega jab customer order karke payment kar sake.', expect: { deliverable: 'confirmed', features: 'confirmed', done: 'confirmed' } },
  { id: 'hl-content-hedge', text: 'Website ke liye content shayad hum khud likhenge, abhi decide nahi kiya. Deadline next month hai.', expect: { deliverable: 'confirmed', content: 'unclear', deadline: 'unclear' } },
  { id: 'hl-chatty', text: 'Hello ji, kaise ho? Kal call pe baat karte hain.', expect: {} },
  { id: 'hl-lakh', text: 'Hume ek e-commerce app chahiye, budget 1.5 lakh rupaye, 3 mahine mein delivery.', expect: { deliverable: 'confirmed', budget: 'confirmed', deadline: 'confirmed' } },
  { id: 'hl-wcag', text: 'School ki website WCAG AA follow karni chahiye aur screen reader pe chalni chahiye.', expect: { deliverable: 'confirmed', accessibility: 'confirmed' } },
  // First held-out set (written after the first rule freeze). Its 6 misses were fixed with general patterns,
  // so it became tuning data and a new held-out set was written below.
  { id: 'hh-clinic', text: 'नमस्ते, मेरे क्लिनिक के लिए वेबसाइट बनवानी है। उसमें अपॉइंटमेंट बुकिंग होनी चाहिए। बजट 25 हज़ार रुपये है और 10 दिन में चाहिए।', expect: { deliverable: 'confirmed', features: 'confirmed', budget: 'confirmed', deadline: 'confirmed' } },
  { id: 'hh-coaching', text: 'Hamare coaching centre ke liye ek app chahiye jisme students login kar sakein. Kitna kharcha aayega? Agle mahine tak ho jaye toh accha.', expect: { deliverable: 'confirmed', features: 'confirmed', budget: 'unclear', deadline: 'unclear' } },
  { id: 'hh-restaurant', text: 'Restaurant ka menu aur photos main WhatsApp pe bhej dunga. Website bas simple honi chahiye, teen page kaafi hain.', expect: { deliverable: 'confirmed', content: 'confirmed', style: 'unclear', pages: 'confirmed' } },
  { id: 'hh-wedding', text: 'शादी के लिए एक वीडियो इनविटेशन चाहिए। करीब 1 मिनट का। शुक्रवार तक भेज दीजिए।', expect: { deliverable: 'confirmed', deadline: 'confirmed' } },
  { id: 'hh-ngo', text: 'हमारी संस्था की वेबसाइट पर दान के लिए ऑनलाइन भुगतान और गैलरी चाहिए। सारा कंटेंट हमारी टीम लिखेगी। अंतिम मंज़ूरी अध्यक्ष जी देंगे।', expect: { deliverable: 'confirmed', features: 'confirmed', content: 'confirmed', approvals: 'confirmed' } },
  { id: 'hh-tshirt', text: 'Bhaiya t-shirt ka design chahiye, kuch zabardast sa. Budget 2000 tak hai, shayad thoda upar ja sakte hain.', expect: { deliverable: 'confirmed', style: 'unclear', budget: 'unclear' } },
  { id: 'hh-kirana', text: 'Kirana dukaan ke liye online store chahiye jo phone pe achha chale. Maintenance har mahine chahiye.', expect: { deliverable: 'confirmed', mobile: 'confirmed', maintenance: 'confirmed' } },
  { id: 'hh-greeting', text: 'Kal milte hain, details baad mein bhejunga.', expect: {} },
  { id: 'hh-poster', text: 'पोस्टर में तीन बार बदलाव कर सकते हैं। रंग हमारे ब्रांड के हिसाब से हों।', expect: { deliverable: 'confirmed', revisions: 'confirmed', brand: 'unclear' } },
  { id: 'hh-portfolio', text: 'Mera portfolio website 20 December tak live hona chahiye. Domain maine le liya hai.', expect: { deliverable: 'confirmed', deadline: 'confirmed', hosting: 'confirmed' } },
]

// Held-out Hindi/Hinglish set: written and labelled AFTER the second rule freeze, and never used to tune the
// rules. Its misses are reported as they are. Same author and caveats as HINDI_KEY.
export const HINDI_HOLDOUT_KEY: KeyedRequest[] = [
  { id: 'hn-tuition', text: 'Mujhe apni tuition classes ke liye ek website chahiye. Teen-chaar page chalenge. Budget abhi socha nahi hai.', expect: { deliverable: 'confirmed', pages: 'unclear', budget: 'unclear' } },
  { id: 'hn-jewellery', text: 'हमारी ज्वेलरी शॉप के लिए ऑनलाइन स्टोर बनाना है जिसमें पेमेंट गेटवे हो। 50 हज़ार तक का बजट है। दिवाली से पहले लाइव होना चाहिए।', expect: { deliverable: 'confirmed', features: 'confirmed', budget: 'confirmed', deadline: 'unclear' } },
  { id: 'hn-yoga', text: 'Yoga studio ke liye landing page, bilkul minimal look. Logo hamara ready hai. Kal tak mil jaye toh best.', expect: { deliverable: 'confirmed', style: 'unclear', brand: 'confirmed', deadline: 'unclear' } },
  { id: 'hn-app-changes', text: 'App mein login aur chat dono chahiye. Unlimited changes nahi milenge, sirf 2 baar revision.', expect: { deliverable: 'confirmed', features: 'confirmed', revisions: 'confirmed' } },
  { id: 'hn-dev-photos', text: 'मैं अपने रेस्टोरेंट की फ़ोटो और मेन्यू भेज दूंगा। वेबसाइट फ़ोन पर ठीक से दिखनी चाहिए।', expect: { deliverable: 'confirmed', content: 'confirmed', mobile: 'confirmed' } },
  { id: 'hn-approve', text: 'Design final karne se pehle meri partner bhi dekhegi. Hum dono milke approve karenge.', expect: { approvals: 'confirmed' } },
  { id: 'hn-chat', text: 'ठीक है, मैं कल फ़ोन करता हूँ।', expect: {} },
  { id: 'hn-brochure', text: 'Ek brochure chahiye, kharcha 8 hazaar se zyada nahi hona chahiye, aur ek hafte mein de dena.', expect: { deliverable: 'confirmed', budget: 'confirmed', deadline: 'confirmed' } },
  { id: 'hn-portal', text: 'सरकारी पोर्टल है, इसलिए स्क्रीन रीडर सपोर्ट ज़रूरी है। रखरखाव एक साल तक चाहिए।', expect: { deliverable: 'confirmed', accessibility: 'confirmed', maintenance: 'confirmed' } },
  { id: 'hn-premium', text: 'Kuch badhiya aur premium type ka chahiye, paise ki tension mat lo.', expect: { style: 'unclear', budget: 'unclear' } },
]
