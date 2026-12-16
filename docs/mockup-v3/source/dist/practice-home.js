(() => {
  'use strict';
  const { url, tr, icon, practice } = window.SvDeskShell;
  const action = (view, label, cls='sx-button') => `<a class="${cls}" href="${url(view)}">${label}</a>`;
  const cards = [
    ['doctor-talk','talk','forest','Dr. Talk','डॉ. टॉक','Discuss cases and ask a colleague.','केस पर चर्चा करें और सहकर्मियों से पूछें।'],
    ['courses','book','marigold','Courses','कोर्स','Find clinical courses and replays.','क्लिनिकल कोर्स और पिछले सत्र देखें।'],
    ['launch-brand','leaf','orange','Build Your Brand','अपना ब्रांड बनाएँ','Choose Classical or Patent formulations.','क्लासिकल या पेटेंट उत्पाद चुनें।'],
    ['top-brands','bag','jade','Top Brands','टॉप ब्रांड','Browse medicines by brand and pack.','ब्रांड और पैक के अनुसार उत्पाद देखें।'],
    ['partner','shield','lime','Partner & Grow','साझेदारी','Open a centre, distribute or teach.','सेंटर खोलें, वितरण करें या पढ़ाएँ।'],
    ['feedback','heart','lilac','Real Feedback','वास्तविक अनुभव','Read original letters from peers.','सहकर्मियों से मिले मूल पत्र पढ़ें।']
  ];
  const lang = (en, hi) => tr(en, hi);
  // Keep the original full-resolution artwork. This fixed source-space window
  // includes all four people and badges, without either marketing text band.
  const coverArt = `<svg class="sx-cover-art" role="img" aria-label="${lang('Four doctors beneath learning, community, product and practice-growth icons','चार डॉक्टर, जिनके ऊपर शिक्षा, समुदाय, उत्पाद और प्रैक्टिस विकास के चिह्न हैं')}" viewBox="0 530 1254 465" width="1254" height="465" overflow="hidden" preserveAspectRatio="xMidYMid meet"><image width="1254" height="1254" href="/community-campaign.webp"/></svg>`;
  const cover = `<section class="sx-cover" aria-labelledby="sx-home-title">
    <div class="sx-cover-copy"><span class="sx-eyebrow">${lang('SAATVIK VAIDYA  /  PRACTICE NETWORK','सात्विक वैद्य  /  प्रैक्टिस नेटवर्क')}</span>
    <h1 id="sx-home-title">${lang('A professional home<br>for <em>AYUSH doctors.</em>','आयुष चिकित्सकों का<br><em>अपना मंच।</em>')}</h1>
    <p>${lang('Discuss cases with peers, learn from clinicians and manage your practice in one place.','सहकर्मियों से चर्चा करें, चिकित्सकों से सीखें और अपनी प्रैक्टिस एक जगह सँभालें।')}</p>
    <div class="sx-cta">${action('doctor-talk',lang('Enter Dr. Talk','डॉ. टॉक खोलें'))}${action('dr-tool',lang('Open Dr. Tool','डॉ. टूल खोलें'),'sx-button sx-outline')}</div></div>
    <figure class="sx-cover-photo">${coverArt}<figcaption><span>${lang('THE SAATVIK COMMUNITY','सात्विक समुदाय')}</span><b>${lang('Learn. Connect. Practise.','सीखें। जुड़ें। प्रैक्टिस करें।')}</b></figcaption></figure></section>`;
  const tiles = `<section class="sx-directory"><div class="sx-section-heading"><div><span class="sx-eyebrow">${lang('EXPLORE SAATVIK','सात्विक की सेवाएँ')}</span><h2>${lang('What brings you here?','आज आप क्या करना चाहेंगे?')}</h2></div></div>
    <div class="sx-card-grid">${cards.map(([view,mark,tone,en,hi,detail,detailHi]) => `<a class="sx-cat sx-topic-${tone}" href="${url(view)}"><span class="sx-cat-icon">${icon(mark)}</span><h3>${lang(en,hi)}</h3><p>${lang(detail,detailHi)}</p></a>`).join('')}</div></section>`;
  const desk = `<section class="sx-practice-block"><div><span class="sx-eyebrow">${lang('YOUR WORKSPACE','आपकी डेस्क')}</span><h2>${lang('Your practice desk','आपकी प्रैक्टिस डेस्क')}</h2><p>${lang('Manage clinic work, patient fulfilment and your own orders separately.','क्लिनिक के काम, रोगी के ऑर्डर और अपने ऑर्डर अलग-अलग सँभालें।')}</p></div><nav aria-label="${lang('Explore practice tools','प्रैक्टिस टूल देखें')}">${practice.map(x => `<a href="${url(x[0])}">${icon(x[3])}<b>${tr(x[1],x[2])}</b></a>`).join('')}</nav></section>`;
  const stories = `<section class="sx-note-grid"><article><span class="sx-eyebrow">${lang('ON AIR','लाइव')}</span><h2>Saatvik Live</h2><p>${lang('Discover upcoming conversations and browse sessions by speaker.','आगामी बातचीत और वक्ता के अनुसार सत्र देखें।')}</p>${action('live',lang('Visit the live room','लाइव कक्ष देखें'),'sx-inline')}</article><article><span class="sx-eyebrow">${lang('KNOWLEDGE LEAGUE','ज्ञान लीग')}</span><h2>Saatvik 20:20 League</h2><p>${lang('Twenty questions. Twenty minutes. Open to doctors and students.','बीस प्रश्न। बीस मिनट। डॉक्टर और विद्यार्थियों के लिए।')}</p>${action('quiz',lang('Choose a quiz','क्विज़ चुनें'),'sx-inline')}</article></section>
    <section class="sx-story"><a class="sx-story-paper" href="/brand-story.webp" aria-label="${lang('Open the original Gayatri Herbal Pharmacy brand story','गायत्री हर्बल फार्मेसी की मूल ब्रांड कहानी देखें')}"><img src="/brand-story.webp" loading="lazy" alt="${lang('Gayatri Herbal Pharmacy Triphala Tablets: the original Hindi brand story','गायत्री हर्बल फार्मेसी त्रिफला टैबलेट: मूल हिंदी ब्रांड कहानी')}"></a><div><span class="sx-eyebrow">${lang('MY BRAND STORY','मेरे ब्रांड की कहानी')}</span><h2>${lang('A name on the pack. A practice behind it.','पैक पर अपना नाम। साथ में अपनी पहचान।')}</h2><p>${lang('See the Triphala Tablets created for Gayatri Herbal Pharmacy, then browse formulations for your own brand.','गायत्री हर्बल फार्मेसी के त्रिफला टैबलेट का उदाहरण देखें। फिर अपने ब्रांड के लिए उत्पाद चुनें।')}</p>${action('launch-brand',lang('Explore Build Your Brand','अपना ब्रांड बनाएँ'),'sx-inline')}</div></section>`;
  document.querySelector('#practice-home').innerHTML = `<div class="sx-wrap sx-home-wrap">${cover}${tiles}${desk}${stories}</div>`;
})();
