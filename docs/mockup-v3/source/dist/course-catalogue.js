/* Public editorial course catalogue. A cohort opens only with an approved registration URL. */
(() => {
 'use strict';
 const txt=(en,hi)=>[en,hi];
 const courses=[
 {id:'guru',batches:3,title:txt('Ayurveda Guru','आयुर्वेद गुरु'),track:txt('Clinical fellowship','क्लिनिकल फेलोशिप'),format:txt('3 months online · 2023 edition','3 महीने ऑनलाइन · 2023 का बैच'),
 intro:txt('Connect classical concepts with the real work of an OPD: speaking with patients, structuring a consultation and explaining your plan.','शास्त्रीय सिद्धांतों को OPD में इस्तेमाल करना सीखें: मरीज़ की बात सुनना, केस समझना और अपनी योजना सरल भाषा में बताना।'),
 audience:txt('The archived edition welcomed BAMS graduates, MD/MS practitioners, PG scholars, final-year BAMS students and interns.','पुराने बैच में BAMS स्नातक, MD/MS डॉक्टर, PG विद्यार्थी, BAMS फाइनल ईयर और इंटर्न शामिल हो सकते थे।'),
 faculty:txt('An Ayurveda Federation of India (AFI) programme with Ayurvedacharya Dr. Abhishek and invited faculty. The 2023 prospectus names RGS Ayurvedic Medical College as its academic partner for that edition.','आयुर्वेद फेडरेशन ऑफ इंडिया (AFI) का कार्यक्रम, आयुर्वेदाचार्य डॉ. अभिषेक और अतिथि शिक्षकों के साथ। 2023 के बैच में RGS आयुर्वेदिक मेडिकल कॉलेज शैक्षणिक सहयोगी था।'),
 language:txt('Hindi with some English','हिंदी, कुछ अंग्रेज़ी के साथ'),modules:[
 txt('OPD communication: take a history and explain the clinical reasoning in everyday language.','OPD संवाद: केस हिस्ट्री लेना और अपनी बात सरल भाषा में समझाना।'),
 txt('Clinical assessment: relate diagnostic tools and classical learning to case discussions.','क्लिनिकल आकलन: जाँच और शास्त्रीय समझ को केस चर्चा से जोड़ना।'),
 txt('Dravyaguna and formulations: compare the herbs and formulations covered in the archived syllabus.','द्रव्यगुण और औषधि योग: पाठ्यक्रम में शामिल द्रव्यों और योगों की तुलना।'),
 txt('Clinical exposure: introductory discussions of Panchakarma, Ksharasutra and Agnikarma.','परिचय: पंचकर्म, क्षारसूत्र और अग्निकर्म पर चर्चा।')],
 outcome:txt('Practise presenting a case clearly to a colleague and explaining the next step to a patient. The archived fellowship described a participation certificate, not a new licence or specialist qualification.','साथी डॉक्टर को केस और मरीज़ को अगला कदम स्पष्ट बताने का अभ्यास। पुराने फेलोशिप में भागीदारी प्रमाणपत्र था; यह नया लाइसेंस या विशेषज्ञ डिग्री नहीं है।'),
 archive:'guru-prospectus-archive.pdf',source:null},
 {id:'kcv',batches:3,title:txt('Kidney Care Vaidya','किडनी केयर वैद्य'),track:txt('Renal care · CME','किडनी केयर · CME'),format:txt('3-day live online CME','3 दिन की लाइव ऑनलाइन CME'),
 intro:txt('Follow a kidney case from the first OPD visit to review: organise the reports, discuss diet, document change and recognise when referral is needed.','पहली OPD से फॉलो-अप तक किडनी केस को समझें: रिपोर्ट व्यवस्थित करें, आहार पर बात करें, बदलाव दर्ज करें और रेफरल की ज़रूरत पहचानें।'),
 audience:txt('Designed for Ayurveda doctors and graduates. The past AFI page also mentions interns and PG learners; confirm student eligibility before booking a future batch.','आयुर्वेद डॉक्टरों और स्नातकों के लिए। पुराने AFI पेज पर इंटर्न और PG का भी उल्लेख है; अगले बैच में विद्यार्थी पात्रता की पुष्टि करें।'),
 faculty:txt('Ayurvedacharya Dr. Abhishek · Ayurveda Federation of India.','आयुर्वेदाचार्य डॉ. अभिषेक · आयुर्वेद फेडरेशन ऑफ इंडिया।'),language:txt('Confirm for the next intake','अगले बैच के लिए पुष्टि करें'),modules:[
 txt('Day 1 · Build the case: clinical history, kidney-care foundations and assessment context.','दिन 1 · केस हिस्ट्री, किडनी केयर की बुनियाद और आकलन।'),
 txt('Day 2 · Read reports in context: creatinine, eGFR, electrolytes, diet discussions and referral considerations.','दिन 2 · क्रिएटिनिन, eGFR, इलेक्ट्रोलाइट, आहार और रेफरल पर चर्चा।'),
 txt('Day 3 · Bring it back to the OPD: counselling, visit documentation and structured follow-up.','दिन 3 · OPD में काउंसलिंग, विज़िट नोट्स और फॉलो-अप की योजना।')],
 outcome:txt('Build a repeatable OPD review process. The previous batch linked its certificate to live attendance, an MCQ and a submission; new-batch rules are not yet announced.','OPD रिव्यू की एक व्यवस्थित प्रक्रिया बनाएं। पिछले बैच में प्रमाणपत्र के लिए लाइव उपस्थिति, MCQ और एक सबमिशन था; अगले बैच के नियम अभी घोषित नहीं हैं।'),
 yt:'JAZzYH9nHeg',source:'https://afi-india.in/3-Day-Online-CME.php'},
 {id:'abc',batches:1,title:txt('ABC – AYUSH Business Excellence Course','ABC – आयुष बिज़नेस एक्सीलेंस कोर्स'),track:txt('Practice & business','प्रैक्टिस और बिज़नेस'),format:txt('1 month · 8 live online classes','1 महीना · 8 लाइव ऑनलाइन क्लास'),
 intro:txt('Turn a clinic, pharmacy or AYUSH business idea into a one-page model, a basic financial plan and a practical 90-day action plan.','क्लिनिक, फार्मेसी या आयुष बिज़नेस के विचार से एक पेज का मॉडल, शुरुआती वित्तीय योजना और 90 दिन का एक्शन प्लान बनाएं।'),
 audience:txt('AYUSH professionals, students and interns, clinic or centre owners, entrepreneurs, and pharmacy or distribution teams.','आयुष डॉक्टर, विद्यार्थी, इंटर्न, क्लिनिक या सेंटर मालिक, उद्यमी, फार्मेसी और डिस्ट्रीब्यूशन टीम।'),
 faculty:txt('Taught by Ayurvedacharya Dr. Abhishek. Organised by Saatvik Vaidya with the AYUSH Business Association and Ayurveda Federation of India.','शिक्षक: आयुर्वेदाचार्य डॉ. अभिषेक। आयोजक: सात्विक वैद्य; सहयोगी: आयुष बिज़नेस एसोसिएशन और आयुर्वेद फेडरेशन ऑफ इंडिया।'),
 language:txt('Hindi / Hinglish with English business terms','हिंदी / हिंग्लिश और अंग्रेज़ी बिज़नेस शब्द'),modules:[
 txt('Choose the opportunity: identify your customers, problem and business model.','अवसर पहचानें: ग्राहक, समस्या और बिज़नेस मॉडल चुनें।'),
 txt('Plan the numbers: map start-up costs, revenue, cash flow and operating responsibilities.','शुरुआती खर्च, आय, नकदी और काम की ज़िम्मेदारियाँ तय करें।'),
 txt('Build the operation: cover business structure, compliance, marketing, teams and technology.','बिज़नेस का ढांचा, ज़रूरी नियम, मार्केटिंग, टीम और टेक्नोलॉजी समझें।'),
 txt('Test and present: complete a field assignment, a ten-slide pitch and a 90-day execution plan.','फील्ड असाइनमेंट, दस स्लाइड की पिच और 90 दिन की कार्ययोजना तैयार करें।')],
 outcome:txt('The prospectus specifies 70% live attendance and at least 50% in each of four components: knowledge, fieldwork, pitch and participation. These are the published edition’s rules.','प्रॉस्पेक्टस के अनुसार 70% लाइव उपस्थिति और चारों भागों—ज्ञान, फील्डवर्क, पिच और भागीदारी—में अलग-अलग कम से कम 50% चाहिए थे। ये प्रकाशित बैच के नियम हैं।'),
 archive:'abc-prospectus-archive.pdf',yt:'4-rb04E0wi4',source:'https://afi-india.in/doctor-courses/abc.php'}
 ];
 const proposals=[
 ['panchakarma',txt('Panchakarma Day-Care Safety','पंचकर्म डे-केयर सुरक्षा'),txt('Therapy operations','थेरेपी संचालन'),txt('Coordinate the doctor, therapist and front desk around a safe day-care visit.','डे-केयर विज़िट में डॉक्टर, थेरेपिस्ट और फ्रंट डेस्क का तालमेल बनाएं।'),txt('Panchakarma doctors, day-care leads and therapist supervisors.','पंचकर्म डॉक्टर, डे-केयर प्रभारी और थेरेपिस्ट सुपरवाइज़र।'),[txt('Map the patient’s visit and identify who signs off each step.','विज़िट के हर चरण और ज़िम्मेदार व्यक्ति को तय करना।'),txt('Design a therapy start, pause and finish log with room for exceptions.','थेरेपी शुरू, रुकने और खत्म होने का रिकॉर्ड बनाना।'),txt('Practise a handover, documentation and escalation scenario.','हैंडओवर, रिकॉर्ड और समस्या की सूचना देने का अभ्यास।')],txt('Draft a shift checklist and one handover template.','एक शिफ्ट चेकलिस्ट और हैंडओवर फॉर्म का ड्राफ्ट बनाना।')],
 ['pathya',txt('Pathya in Practice','प्रैक्टिस में पथ्य'),txt('Clinical nutrition','क्लिनिकल पोषण'),txt('Write an OPD diet chart a patient can actually follow with local foods, a family kitchen and a realistic schedule.','स्थानीय भोजन, घर की रसोई और मरीज़ की दिनचर्या को ध्यान में रखकर OPD डाइट चार्ट बनाएं।'),txt('AYUSH practitioners and learners interested in diet counselling.','डाइट काउंसलिंग में रुचि रखने वाले आयुष डॉक्टर और विद्यार्थी।'),[txt('Take a short diet history and ask about access, habits and preferences.','भोजन की आदतें, पसंद और उपलब्धता समझना।'),txt('Translate Pathya–Apathya into practical, understandable meal choices.','पथ्य–अपथ्य को रोज़मर्रा के भोजन विकल्पों में समझाना।'),txt('Plan a follow-up conversation and document changes.','फॉलो-अप की बातचीत और बदलाव दर्ज करना।')],txt('Draft a bilingual one-page diet chart and follow-up prompt.','एक पेज का दो-भाषी डाइट चार्ट और फॉलो-अप सवाल बनाना।')],
 ['ksharasutra',txt('Ksharasutra: Case Selection & Referral','क्षारसूत्र: केस चयन और रेफरल'),txt('Clinical assessment','क्लिनिकल आकलन'),txt('Focus on the decision before a procedure: what to document, when to refer, and how to plan a supervised handover.','प्रक्रिया से पहले का निर्णय समझें: क्या दर्ज करें, कब रेफर करें और विशेषज्ञ को केस कैसे सौंपें।'),txt('Ayurveda practitioners and Shalya Tantra trainees, within their professional scope.','अपनी कार्य-सीमा के भीतर आयुर्वेद डॉक्टर और शल्य तंत्र प्रशिक्षु।'),[txt('Structure an initial history and referral question.','शुरुआती हिस्ट्री और रेफरल का प्रश्न तय करना।'),txt('Discuss case selection, exclusions and escalation using supervised cases.','विशेषज्ञ की निगरानी वाले केसों से चयन, सीमाएँ और रेफरल समझना।'),txt('Write a handover note and organise follow-up responsibilities.','हैंडओवर नोट और फॉलो-अप की ज़िम्मेदारियाँ लिखना।')],txt('Draft a referral note. This proposed course is not a procedural qualification.','रेफरल नोट तैयार करना। यह प्रस्तावित पाठ्यक्रम प्रक्रिया करने की योग्यता नहीं देता।')],
 ['quality',txt('AYUSH Clinic Documentation & NABH Readiness','आयुष क्लिनिक रिकॉर्ड और NABH की तैयारी'),txt('Clinic quality','क्लिनिक गुणवत्ता'),txt('Turn everyday clinic paperwork into a useful record of patient care, responsibilities and improvement.','दैनिक कागज़ी काम को देखभाल, ज़िम्मेदारी और सुधार के उपयोगी रिकॉर्ड में बदलें।'),txt('Clinic owners, hospital administrators, quality leads and OPD teams.','क्लिनिक मालिक, अस्पताल प्रशासक, गुणवत्ता प्रभारी और OPD टीम।'),[txt('Map records, consent, handovers and who maintains each document.','रिकॉर्ड, सहमति, हैंडओवर और उनकी ज़िम्मेदारी तय करना।'),txt('Build a document register and identify gaps in a sample visit.','दस्तावेज़ रजिस्टर बनाना और एक नमूना विज़िट में कमियाँ पहचानना।'),txt('Plan a simple internal review and corrective-action log.','आंतरिक समीक्षा और सुधार कार्य का रिकॉर्ड बनाना।')],txt('Draft an internal quality checklist. Independent proposal; not NABH training, endorsement or accreditation.','आंतरिक गुणवत्ता चेकलिस्ट बनाना। यह स्वतंत्र प्रस्ताव है, NABH का प्रशिक्षण, अनुमोदन या मान्यता नहीं।')]
 ];
 proposals.forEach(([id,title,track,intro,audience,modules,outcome])=>courses.push({id,title,track,intro,audience,modules,outcome,batches:0}));
 /* A topic describes the actual syllabus; topic counts always come from the records. */
 const facets={
  guru:['clinical','fellowship'],kcv:['renal','cme'],abc:['business','course'],
  panchakarma:['therapy','outline'],pathya:['nutrition','outline'],
  ksharasutra:['clinical','outline'],quality:['quality','outline']
 };
 const topics=[
  ['all','grid',txt('All courses','सभी कोर्स')],['clinical','clinical',txt('Clinical care','क्लिनिकल')],
  ['renal','kidney',txt('Kidney care','किडनी')],['business','case',txt('Business','बिज़नेस')],
  ['therapy','bowl',txt('Therapy','थेरेपी')],['nutrition','leaf',txt('Nutrition','पोषण')],
  ['quality','records',txt('Clinic quality','गुणवत्ता')]
 ];
 const glyphs={
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.8"/><rect x="14" y="3" width="7" height="7" rx="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.8"/>',
  clinical:'<path d="M4 3v4a5 5 0 0 0 10 0V3m-12 0h4m6 0h4m-7 9v3a5 5 0 0 0 10 0v-3"/><circle cx="19" cy="9" r="2.6"/>',
  kidney:'<path d="M7.8 3.5C1.9 3.2 1.4 14.8 6 16.6c2.4 1 4.5-.9 3.5-3.1-.6-1.3-2.6-1.5-2-3.2.5-1.7 3.4-2.2 3.1-4.5-.1-1.3-1.2-2.3-2.8-2.3Zm8.4 0c5.9-.3 6.4 11.3 1.8 13.1-2.4 1-4.5-.9-3.5-3.1.6-1.3 2.6-1.5 2-3.2-.5-1.7-3.4-2.2-3.1-4.5.1-1.3 1.2-2.3 2.8-2.3ZM8 10.4c2.8.8 3 4.1 3 9.7m5-9.7c-2.8.8-3 4.1-3 9.7"/>',
  case:'<rect x="3" y="7" width="18" height="14" rx="2.4"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12c5 4 13 4 18 0m-9 1v3"/>',
  bowl:'<path d="M3 12h18c-.5 5-4.2 8-9 8s-8.5-3-9-8Zm4 9h10m-4-9 5-7a1.8 1.8 0 0 1 3 2l-5 5M7 8c.1-1-1.1-1.6-1-2.8.1-.8.5-1.5 1.1-2.2"/>',
  leaf:'<path d="M20.5 3.5c-.7 5.5 1 11.4-4.3 14.6-4.7 2.8-10.7.5-10.8-4.9C5.2 7.6 10.9 6 14.9 5.6c2.1-.2 4.3-.8 5.6-2.1ZM3 21c2-4.3 6.4-8.5 12-11"/>',
  records:'<rect x="5" y="4.5" width="14" height="17" rx="2"/><rect x="9" y="2.5" width="6" height="4" rx="1"/><path d="m8 12 1.4 1.4L12 10.5m1.7 1.7H16M8.5 17h7"/>',
  book:'<path d="M2.5 5c3.2-1.5 6.4-1.4 9.5.8 3.1-2.2 6.3-2.3 9.5-.8v14c-3.3-1.6-6.4-1.4-9.5.6-3.1-2-6.2-2.2-9.5-.6V5Zm9.5.8v13.6"/>',
  status:'<circle cx="12" cy="12" r="8.5"/><path d="m8 12 2.5 2.5 5.5-5.5"/>',
  sort:'<path d="M4 6h16M4 12h12M4 18h7"/>',
  play:'<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="m10 9 5 3-5 3Z"/>',
  docs:'<path d="M7 3h7l4 4v14H7zM14 3v5h4M10 12h5m-5 3h5"/>'
 };
 const icon=name=>`<svg class="ac-icon" aria-hidden="true" viewBox="0 0 24 24">${glyphs[name]||glyphs.book}</svg>`;
 const browseKeys=['topic','status','type','resource','sort'];
 const courseURL=(id,hi)=>{
  const old=new URLSearchParams(location.search), next=new URLSearchParams({view:'courses'});
  if(id)next.set('course',id);
  if(hi)next.set('lang','hi');
  browseKeys.forEach(k=>{const v=old.get(k);if(v&&/^[a-z-]{1,20}$/.test(v))next.set(k,v)});
  if(old.get('q')?.trim())next.set('q',old.get('q').trim().slice(0,80));
  return '/portal.html?'+next;
 };
 function run(app){
  const qp=new URLSearchParams(location.search), hi=qp.get('lang')==='hi', id=qp.get('course')||'', c=courses.find(x=>x.id===id);
  if(qp.has('classroom')&&window.SaatvikClassroom){window.SaatvikClassroom.render(app,qp.get('classroom')||'guru',hi);return;}
  const T=(x)=>x[hi?1:0], L=(a,b)=>hi?b:a, url=(id)=>courseURL(id,hi);
  document.body.classList.add('sv-learning');
  document.body.classList.toggle('sv-course-detail',!!c);
  const btn=(text,href,cls='',more='')=>`<a class="ac-btn ${cls}" href="${href}" ${more}>${text}</a>`;
  const navLang=()=>btn(hi?'English':'हिंदी',courseURL(c?.id,!hi),'ac-secondary','lang="'+(hi?'en':'hi')+'"');
  const art=(x)=>`<div class="ac-art" aria-hidden="true"><svg viewBox="0 0 360 152" class="ac-drawing"><use href="course-art.svg#art-${x.id}"></use></svg></div>`;
  const status=(x)=>x.batches?L(x.batches+' '+(x.batches===1?'batch':'batches')+' completed',x.batches+' बैच पूरे'):L('Proposed course','प्रस्तावित कोर्स');
  const shortTitles={abc:txt('AYUSH Business Excellence','आयुष बिज़नेस एक्सीलेंस'),quality:txt('Clinic Records & NABH Readiness','क्लिनिक रिकॉर्ड और NABH तैयारी'),ksharasutra:txt('Ksharasutra: Case Selection','क्षारसूत्र: केस चयन')};
  const tileMeta={guru:txt('3-month fellowship','3 महीने की फेलोशिप'),kcv:txt('3-day online CME','3 दिन की ऑनलाइन CME'),abc:txt('8 live classes','8 लाइव क्लास')};
  const tileArt=x=>x.archive?`<div class="ac-art ac-cover-art" aria-hidden="true"><div class="ac-cover-frame"><img src="course-files/${x.id}-cover.webp" alt="" width="560" height="${x.id==='guru'?343:387}" decoding="async"></div></div>`:art(x);
  const card=(x)=>`<article class="ac-card ac-tile" data-course="${x.id}" data-edition="${x.batches?'archive':'proposal'}"><a class="ac-tile-link" href="${url(x.id)}" aria-label="${T(x.title)} · ${status(x)}">${tileArt(x)}<div class="ac-tile-copy"><span class="ac-tile-status">${x.batches?L('Archive','संग्रह'):L('Proposed','प्रस्तावित')}</span><h3>${T(shortTitles[x.id]||x.title)}</h3><span class="ac-tile-meta">${T(tileMeta[x.id]||x.track)}</span><div class="ac-tile-bottom"><span>${x.batches?L(x.batches+' '+(x.batches===1?'past batch':'past batches'),x.batches+' पिछले बैच'):L('View outline','रूपरेखा देखें')}</span>${icon(x.batches?'book':'docs')}</div></div></a></article>`;
  const files='course-files/';
  const section=(title,body)=>`<section class="ac-panel"><h2>${title}</h2>${body}</section>`;
  const para=(s)=>'<p>'+s+'</p>';
  const guide=(x)=>files+x.id+(x.batches?'-guide.pdf':'-outline.pdf');
  const docLabel=(x)=>x.archive?L('Download prospectus','प्रॉस्पेक्टस डाउनलोड करें'):x.batches?L('Download course guide','कोर्स गाइड डाउनलोड करें'):L('Download outline','रूपरेखा डाउनलोड करें');
  const docURL=(x)=>x.archive?files+x.archive:guide(x);
  const movieLabel=(x)=>x.batches&&x.yt?L('Watch course video','कोर्स वीडियो देखें'):L('Watch overview','परिचय वीडियो देखें');
  const regOpen=(x)=>x.enrolmentStatus==='open' && /^https:\/\//.test(x.registrationUrl||'');
  const enquiry=(x)=>'mailto:ayurvedafederation@gmail.com?subject='+encodeURIComponent((x.batches?'Next batch enquiry: ':'Interest in proposed course: ')+x.title[0])+'&body='+encodeURIComponent(L('Hello, I would like information about ','नमस्कार, मुझे इस कोर्स की जानकारी चाहिए: ')+T(x.title)+'.');
  const actionLabel=(g,tone,label)=>`<span class="sv-side-icon ac-action-mark" data-side-tone="${tone}" aria-hidden="true">${icon(g)}</span><span class="sv-side-label">${label}</span>`;
  const mainAction=(x)=>btn(actionLabel('book','clinical',regOpen(x)?L('Register now','रजिस्टर करें'):x.batches?L('Ask about next batch','अगले बैच की जानकारी लें'):L('Express interest','अपनी रुचि बताएं')),regOpen(x)?x.registrationUrl:enquiry(x),'ac-primary');
  const resourceLinks=(x)=>btn(actionLabel('play','business',movieLabel(x)),'#course-video','ac-secondary')+btn(actionLabel('docs','quality',docLabel(x)),docURL(x),'ac-secondary','download');
  const bodyStart=(detail)=>`<div lang="${hi?'hi':'en'}" class="academy${detail?' ac-is-detail':''}"><div class="container">`;
  const liveURL='portal.html?view=live'+(hi?'&lang=hi':'');
  const archiveTitle=L('Past batches & feedback','पिछले बैच और फीडबैक');
  const archiveOnPage=!c||!!c.batches;
  const archiveURL=archiveOnPage?'#past-learning':url()+'#past-learning';
  const courseNav=()=>`<nav class="ac-jump" aria-label="${L('Learning shortcuts','सीधे यहाँ जाएँ')}"><a class="ac-jump-home" href="${c?url():'#programmes'}">${icon('book')}${L('Courses','कोर्स')}</a><a href="/courses?classroom=${c?.batches?c.id:'guru'}${hi?'&lang=hi':''}">${icon('book')}${L('My classroom','मेरी कक्षा')}</a><a href="${liveURL}">${icon('play')}${L('Saatvik Live','सात्विक लाइव')}</a><a href="${c?'#course-documents':'#course-resources'}">${icon('docs')}${L('Guides & resources','गाइड और संसाधन')}</a><a href="${archiveURL}">${archiveTitle}</a></nav>`;
  const courseArchive=()=>`<div id="past-learning" class="ac-archive" tabindex="-1">${window.SaatvikMedia?.courseSection?.({lang:hi?'hi':'en',courseId:c?.id||''})||section(archiveTitle,para(L('Visit Saatvik Live in Dr. Talk to browse session information.','सत्रों की जानकारी के लिए Dr. Talk में सात्विक लाइव देखें।'))+btn(L('Open Saatvik Live','सात्विक लाइव देखें'),liveURL,'ac-secondary'))}</div>`;
  if(!c){
   document.title=L('Courses','कोर्स')+' | Saatvik Vaidya';
   const options={
    status:[['all',txt('Status','स्थिति')],['archive',txt('Past batches','पिछले बैच')],['proposed',txt('Proposed','प्रस्तावित')]],
    type:[['all',txt('Type','प्रकार')],['fellowship',txt('Fellowship','फेलोशिप')],['cme',txt('CME','CME')],['course',txt('Business course','बिज़नेस कोर्स')],['outline',txt('Proposed outline','प्रस्तावित रूपरेखा')]],
    sort:[['all',txt('Sort','क्रम')],['az',txt('Title A–Z','नाम के अनुसार')],['batches',txt('Most past batches','सबसे अधिक बैच')]],
    resource:[['all',txt('Resource','संसाधन')],['prospectus',txt('Original prospectus','मूल प्रॉस्पेक्टस')],['afi-video',txt('AFI course video','AFI कोर्स वीडियो')]]
   };
   const choices={topic:topics.map(x=>x[0]),...Object.fromEntries(Object.entries(options).map(([k,rows])=>[k,rows.map(row=>row[0])]))};
   const state=Object.fromEntries(browseKeys.map(k=>[k,choices[k].includes(qp.get(k))?qp.get(k):'all']));
   let q=(qp.get('q')||'').trim().slice(0,80);
   if(location.hash==='#proposed'&&!qp.has('status'))state.status='proposed';
   const ctl=(k,g)=>`<label class="ac-filter">${icon(g)}<span class="ac-filter-value" aria-hidden="true"></span><select data-ac-filter="${k}" aria-label="${T(options[k][0][1])}">${options[k].map(([value,label],i)=>`<option value="${value}">${i===0?L('All / default','सभी / सामान्य')+' · ':''}${T(label)}</option>`).join('')}</select></label>`;
   const resetText=L('Clear filters','फ़िल्टर हटाएँ');
   app.innerHTML=bodyStart(false)+`<header class="ac-shelf-head"><div class="ac-hero-copy"><div class="ac-imprint"><i></i>${L('Saatvik Vaidya Academy','सात्विक वैद्य अकादमी')}</div><h1>${L('Courses for AYUSH practice','आयुष प्रैक्टिस के लिए कोर्स')}</h1><p>${L('Explore Dr. Abhishek’s programmes and proposed topics for your practice.','डॉ. अभिषेक के कोर्स और अपनी प्रैक्टिस से जुड़े प्रस्तावित विषय देखें।')}</p></div><div class="ac-hero-medal" aria-hidden="true">${icon('book')}</div>${navLang()}</header>${courseNav()}
    <section class="ac-shop" id="programmes" aria-label="${L('Course catalogue','कोर्स सूची')}">
    <aside class="ac-topic-rail" aria-labelledby="ac-topic-title"><h2 id="ac-topic-title">${L('Topics','विषय')}</h2><div class="ac-topics">${topics.map(([key,g,label])=>`<button type="button" class="sv-side-item" data-ac-topic="${key}" aria-pressed="${key===state.topic}"><span class="sv-side-icon" data-side-tone="${key}" aria-hidden="true">${icon(g)}</span><span class="sv-side-label">${T(label)}</span><small class="sv-side-count">${key==='all'?courses.length:courses.filter(course=>facets[course.id][0]===key).length}</small></button>`).join('')}</div></aside>
    <div class="ac-browse"><div class="ac-filter-bar" role="group" aria-label="${L('Filter and sort courses','कोर्स के फ़िल्टर और क्रम')}">${ctl('status','status')}${ctl('type','grid')}${ctl('sort','sort')}${ctl('resource','docs')}<button type="button" class="ac-clear" data-ac-reset hidden>${resetText}</button></div>
    <div class="ac-result-line" id="proposed"><h2 data-ac-title></h2><span class="ac-count" data-ac-count role="status" aria-live="polite" aria-atomic="true"></span></div><p class="ac-search-query" data-ac-query hidden></p><div class="ac-grid ac-tile-grid" data-ac-cards></div></div></section>
    <section class="ac-shelf-note"><span class="ac-note-mark">${icon('book')}</span><div><h2>${L('About these editions','इन बैचों के बारे में')}</h2><p>${L('Three programmes have completed seven batches. New dates and fees are not announced. Proposed courses are outlines, not open registrations.','तीन कोर्स के सात बैच पूरे हुए हैं। नई तारीखें और फीस घोषित नहीं हैं। प्रस्तावित कोर्स अभी रूपरेखाएँ हैं, रजिस्ट्रेशन खुले नहीं हैं।')}</p></div></section>${courseArchive()}
    <section class="ac-library-resources" id="course-resources"><div class="ac-library-intro"><div class="ac-eyebrow">${L('Reference shelf','संदर्भ संग्रह')}</div><h2>${L('Guides & resources','गाइड और संसाधन')}</h2><p>${L('Download archived prospectuses, course guides and proposed outlines.','पुराने प्रॉस्पेक्टस, कोर्स गाइड और प्रस्तावित रूपरेखाएँ डाउनलोड करें।')}</p></div><ul>${courses.map(x=>`<li><a href="${docURL(x)}" download>${icon('docs')}<span><b>${T(x.title)}</b><small>${docLabel(x)} · PDF</small></span></a></li>`).join('')}</ul></section></div></div>`;
   const shop=app.querySelector('.ac-shop'), bar=shop.querySelector('.ac-filter-bar');
   function update(remember=false){
    if(remember){
     const dest=new URL(location.href);
     browseKeys.forEach(k=>state[k]==='all'?dest.searchParams.delete(k):dest.searchParams.set(k,state[k]));
     if(q)dest.searchParams.set('q',q);else dest.searchParams.delete('q');
     if(dest.hash==='#proposed')dest.hash='';
     history.replaceState(history.state,'',dest);
    }
    app.querySelector('.ac-shelf-head .ac-btn').href=courseURL('',!hi);
    const shellLang=document.querySelector('.sx-lang');if(shellLang)shellLang.href=courseURL('',!hi);
    shop.querySelectorAll('[data-ac-topic]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.acTopic===state.topic)));
    shop.querySelectorAll('[data-ac-filter]').forEach(s=>{
     const k=s.dataset.acFilter;s.value=state[k];
     s.parentElement.querySelector('.ac-filter-value').textContent=T(options[k].find(row=>row[0]===state[k])[1]);
     s.parentElement.classList.toggle('is-selected',state[k]!=='all');
    });
    shop.querySelector('.ac-clear').hidden=!q&&browseKeys.every(k=>state[k]==='all');
    const searchLine=shop.querySelector('[data-ac-query]');searchLine.hidden=!q;searchLine.textContent=q?L('Search: ','खोज: ')+q:'';
    const words=q.normalize('NFKC').toLocaleLowerCase().split(/\s+/).filter(Boolean);
    const list=courses.filter(x=>{
     if((state.topic!=='all'&&facets[x.id][0]!==state.topic)||(state.type!=='all'&&facets[x.id][1]!==state.type)||(state.status!=='all'&&(x.batches?'archive':'proposed')!==state.status)||(state.resource!=='all'&&!(state.resource==='prospectus'?x.archive:x.yt)))return false;
     const index=[...x.title,...x.track,...x.intro,...(x.faculty||[]),...facets[x.id],...topics.find(row=>row[0]===facets[x.id][0])[2]].join(' ').normalize('NFKC').toLocaleLowerCase();
     return words.every(w=>index.includes(w));
    });
    const cmp=(a,b)=>T(a.title).localeCompare(T(b.title),hi?'hi':'en');
    if(state.sort==='az')list.sort(cmp);
    if(state.sort==='batches')list.sort((a,b)=>b.batches-a.batches||cmp(a,b));
    shop.querySelector('[data-ac-title]').textContent=state.topic==='all'?L('Course library','कोर्स संग्रह'):T(topics.find(x=>x[0]===state.topic)[2]);
    shop.querySelector('[data-ac-count]').textContent=L(list.length+(list.length===1?' course':' courses'),list.length+' कोर्स');
    shop.querySelector('[data-ac-cards]').innerHTML=list.length?list.map(card).join(''):`<div class="ac-empty">${icon('book')}<h3>${L('No matching courses','कोई कोर्स नहीं मिला')}</h3><p>${L('Clear the filters to see the whole course library.','सभी कोर्स देखने के लिए फ़िल्टर हटाएँ।')}</p><button type="button" class="ac-btn ac-secondary" data-ac-reset>${resetText}</button></div>`;
   }
   function applyChange(change,reset=false){
    const restore=shop.getBoundingClientRect().top<bar.getBoundingClientRect().top-5;
    if(reset)q='';
    Object.assign(state,change);update(true);
    if(reset)shop.querySelector('[data-ac-topic="all"]').focus({preventScroll:true});
    if(restore){
     const top=parseFloat(getComputedStyle(bar).top)||0;
     window.scrollTo({top:window.scrollY+shop.getBoundingClientRect().top-top,behavior:'instant'});
    }
   }
   shop.addEventListener('click',e=>{
    const b=e.target.closest('[data-ac-topic], [data-ac-reset]');if(!b)return;
    if(b.hasAttribute('data-ac-reset'))applyChange(Object.fromEntries(browseKeys.map(k=>[k,'all'])),true);
    else applyChange({topic:b.dataset.acTopic});
   });
   shop.addEventListener('change',e=>{const s=e.target;if(s.matches('[data-ac-filter]')&&choices[s.dataset.acFilter].includes(s.value))applyChange({[s.dataset.acFilter]:s.value})});
   update();
   window.SaatvikMedia?.bind?.(app);
   return;
  }
  document.title=T(c.title)+' | Saatvik Vaidya';
  const textVid=c.yt?L('Previous batch video · Veda 24X7 / AFI. Press play to load YouTube in this page.','पिछले बैच का वीडियो · Veda 24X7 / AFI। इसी पेज पर YouTube लोड करने के लिए प्ले दबाएँ।'):L('Short editorial overview with on-screen text. Not a recording of a class.','स्क्रीन पर लिखे मुख्य बिंदुओं के साथ छोटा परिचय। यह किसी क्लास की रिकॉर्डिंग नहीं है।');
  const video=c.yt?`<div class="ac-player-slot"><button type="button" data-play-course class="ac-btn ac-primary">${L('Play video','वीडियो चलाएँ')}</button></div><a class="ac-a" href="https://www.youtube.com/watch?v=${c.yt}" target="_blank" rel="noopener noreferrer">${L('Open on YouTube if playback is unavailable','यदि यहाँ न चले तो YouTube पर देखें')}</a>`:
   `<video class="ac-video" controls playsinline preload="none" poster="${files+c.id}-poster.jpg" aria-label="${T(c.title)}"><source src="${files+c.id}-overview.mp4" type="video/mp4"><track kind="captions" srclang="en" label="English" src="${files+c.id}-overview.vtt"></video>`;
  app.innerHTML=bodyStart(true)+`<div class="ac-tools"><a class="ac-back" href="${url()}">${L('All courses','सभी कोर्स')}</a>${navLang()}</div>${courseNav()}<div class="ac-detail" data-course="${c.id}"><div class="ac-main"><header class="ac-head"><div class="ac-eyebrow">${T(c.track)}</div><h1>${T(c.title)}</h1><span class="ac-pill">${status(c)}</span><p class="ac-lead">${T(c.intro)}</p></header>${art(c)}`+
   section(L('Who it is for','किसके लिए है'),para(T(c.audience)))+
   section(L('What you will explore','क्या सीखेंगे'),'<ol>'+c.modules.map(m=>'<li>'+T(m)+'</li>').join('')+'</ol>')+
   section(L('What you take away','कोर्स से क्या मिलेगा'),para(T(c.outcome)))+
   (c.faculty?section(L('Faculty & delivery','शिक्षक और प्रारूप'),para(T(c.faculty))+para(T(c.format)+' · '+T(c.language))):section(L('Programme status','कार्यक्रम की स्थिति'),para(L('Proposed by Saatvik. Faculty, format, fees and dates have not been announced. Expressing interest is not enrolment.','सात्विक का प्रस्ताव। शिक्षक, प्रारूप, फीस और तारीख की घोषणा अभी नहीं हुई है। रुचि बताना रजिस्ट्रेशन नहीं है।'))))+
`<section class="ac-panel" id="course-video" tabindex="-1"><h2>${movieLabel(c)}</h2><p>${textVid}</p>${video}</section><section class="ac-panel" id="course-documents"><h2>${L('Course documents','कोर्स दस्तावेज़')}</h2><p>${c.archive?L('The archive download is an excerpt of the supplied prospectus, for reference only. Past admission and payment instructions are not current offers.','डाउनलोड में दिए गए पुराने प्रॉस्पेक्टस का चयनित अंश है। पुरानी प्रवेश या भुगतान जानकारी वर्तमान ऑफर नहीं है।'):c.batches?L('A Saatvik course guide based on the AFI programme page; it is not an original AFI prospectus.','यह AFI कोर्स पेज पर आधारित सात्विक गाइड है, मूल AFI प्रॉस्पेक्टस नहीं।'):L('A proposed outline for discussion, not a confirmed prospectus.','चर्चा के लिए प्रस्तावित रूपरेखा; यह अंतिम प्रॉस्पेक्टस नहीं है।')}</p><div class="ac-tools">${btn(docLabel(c),docURL(c),'ac-secondary','download')}${c.archive?btn(L('Download concise guide','संक्षिप्त गाइड डाउनलोड करें'),guide(c),'ac-secondary','download'):''}${c.source?btn(L('Original AFI course page','मूल AFI कोर्स पेज'),c.source,'ac-secondary','rel="noopener" target="_blank"'):''}</div></section>${archiveOnPage?courseArchive():''}</div><aside class="ac-side"><div class="ac-side-inner"><div class="ac-eyebrow">${L('Course enquiries','कोर्स की जानकारी')}</div><h2>${c.batches?L('Next batch','अगला बैच'):L('Proposed programme','प्रस्तावित कार्यक्रम')}</h2><p>${regOpen(c)?L('Registration is open. Review the organiser’s current batch details before enrolling.','रजिस्ट्रेशन खुला है। दाखिले से पहले आयोजक के वर्तमान बैच का विवरण देखें।'):L('No booking or payment is being taken. Send an enquiry to the organiser by email.','अभी बुकिंग या भुगतान नहीं लिया जा रहा। आयोजक को ईमेल से सवाल भेजें।')}</p><div class="ac-action-stack">${mainAction(c)}${resourceLinks(c)}</div><p><a href="tel:+919220358400">+91 92203 58400</a></p></div></aside></div><div class="ac-mobile">${mainAction(c)}<details class="ac-more"><summary>${L('Resources','संसाधन')}</summary><div class="ac-mobile-menu">${resourceLinks(c)}</div></details></div></div></div>`;
  window.SaatvikMedia?.bind?.(app);
  app.querySelector('[data-play-course]')?.addEventListener('click',e=>{const f=document.createElement('iframe');f.className='ac-video';f.title=T(c.title)+' — '+movieLabel(c);f.src='https://www.youtube-nocookie.com/embed/'+c.yt+'?autoplay=1&playsinline=1';f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';e.currentTarget.parentElement.replaceChildren(f);f.focus()});
  app.querySelectorAll('.ac-more a').forEach(a=>a.addEventListener('click',()=>{app.querySelector('.ac-more').open=false;}));
  document.addEventListener('keydown',e=>{const d=app.querySelector('.ac-more[open]');if(e.key==='Escape'&&d){d.open=false;d.querySelector('summary').focus()}});
  app.querySelectorAll('a[href="#course-video"]').forEach(a=>a.addEventListener('click',()=>app.querySelector('#course-video').focus()));
 }
 window.SaatvikCourses={render:run};
})();
