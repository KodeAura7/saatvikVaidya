# Dr. Tool / public preview, plans and billing

[Gated workspace](17-practice.md)


## Annual card values

`dist/tool-access.js:4–14,78`

| Plan | Standard annual rate | Offer | Discount |
|---|---|---|---|
| Clinic Desk / क्लिनिक डेस्क | ₹10,000 | ₹3,000 / year | 70% OFF / 70% छूट |
| Therapy Centre / थेरेपी सेंटर | ₹10,000 | ₹5,000 / year | 50% OFF / 50% छूट |
| Hospital Suite / हॉस्पिटल सूट | ₹10,000 | ₹7,500 / year | 25% OFF / 25% छूट |


## Video captions


### dist/dr-tool-tour-en.vtt

~~~text
WEBVTT

00:00:00.000 --> 00:00:07.000
OPD: reception checks in a sample visit; the physician opens it from the queue.

00:00:07.000 --> 00:00:14.000
Prescription: the physician reviews the draft before handing the signed order to pharmacy.

00:00:14.000 --> 00:00:21.000
Therapy: the therapist starts, pauses, resumes or closes a session with timestamps.

00:00:21.000 --> 00:00:28.000
IPD: the hospital team tracks available beds and handoffs using fictional records.

~~~


### dist/dr-tool-tour-hi.vtt

~~~text
WEBVTT

00:00:00.000 --> 00:00:07.000
ओपीडी: रिसेप्शन नमूना विज़िट दर्ज करता है। चिकित्सक कतार से विज़िट खोलता है।

00:00:07.000 --> 00:00:14.000
पर्चा: चिकित्सक समीक्षा और हस्ताक्षर के बाद आदेश फ़ार्मेसी को सौंपता है।

00:00:14.000 --> 00:00:21.000
थेरेपी: थेरेपिस्ट सत्र शुरू करता है, रोकता है और समय सहित बंद करता है।

00:00:21.000 --> 00:00:28.000
आईपीडी: अस्पताल टीम काल्पनिक रिकॉर्ड के साथ बेड और हैंडऑफ़ देखती है।

~~~



## dist/tool-access.js


### Shared strings

| Line:column | Kind | Text |
|---|---|---|
| 4:17 | literal | ₹ |

### Price label

| Line:column | Kind | Text |
|---|---|---|
| 7:50 | EN | Standard annual rate |
| 7:73 | HI | सामान्य वार्षिक दर |
| 7:183 | markup | / |
| 7:205 | EN | year |
| 7:212 | HI | वर्ष |
| 7:273 | literal | % OFF |
| 7:292 | literal | % छूट |

### Annual plan records

| Line:column | Kind | Text |
|---|---|---|
| 12:13 | literal | Clinic Desk |
| 12:27 | literal | क्लिनिक डेस्क |
| 12:50 | EN | 1–2 doctors |
| 12:64 | HI | 1–2 चिकित्सक |
| 12:82 | EN | For an outpatient clinic |
| 12:109 | HI | ओपीडी क्लिनिक के लिए |
| 12:136 | EN | OPD queue &amp; appointment desk |
| 12:167 | HI | ओपीडी कतार व अपॉइंटमेंट |
| 12:196 | EN | Prescription review &amp; pharmacy handoff |
| 12:237 | HI | पर्चे की समीक्षा व फ़ार्मेसी हैंडऑफ़ |
| 12:279 | EN | Clinic billing &amp; consult flow |
| 12:311 | HI | क्लिनिक बिलिंग व परामर्श प्रवाह |
| 13:14 | literal | Therapy Centre |
| 13:31 | literal | थेरेपी सेंटर |
| 13:53 | EN | 2–3 doctors · up to 6 therapists |
| 13:88 | HI | 2–3 चिकित्सक · 6 थेरेपिस्ट तक |
| 13:123 | EN | For a day-care or Panchakarma centre |
| 13:162 | HI | डे केयर या पंचकर्म केंद्र के लिए |
| 13:201 | EN | Clinic Desk workflows |
| 13:225 | HI | क्लिनिक डेस्क कार्यप्रवाह |
| 13:256 | EN | Therapy room scheduling |
| 13:282 | HI | थेरेपी कक्ष का शेड्यूल |
| 13:310 | EN | Start, pause &amp; close session logs |
| 13:346 | HI | सत्र शुरू, रोकने व समाप्त करने का लॉग |
| 14:15 | literal | Hospital Suite |
| 14:32 | literal | हॉस्पिटल सूट |
| 14:54 | EN | 5–10 doctors · up to 20 therapists |
| 14:91 | HI | 5–10 चिकित्सक · 20 थेरेपिस्ट तक |
| 14:128 | EN | For an inpatient hospital |
| 14:156 | HI | आईपीडी अस्पताल के लिए |
| 14:184 | EN | Day-care workflows |
| 14:205 | HI | डे-केयर कार्यप्रवाह |
| 14:230 | EN | IPD admissions &amp; bed board |
| 14:259 | HI | आईपीडी भर्ती व बेड सूची |
| 14:288 | EN | Ward &amp; team handoffs |
| 14:311 | HI | वार्ड व टीम हैंडऑफ़ |

### Practice samples and transitions

| Line:column | Kind | Text |
|---|---|---|
| 25:13 | EN | OPD front desk |
| 25:30 | HI | ओपीडी डेस्क |
| 25:52 | EN | Appointment queue |
| 25:72 | HI | अपॉइंटमेंट कतार |
| 25:99 | EN | OPD-014 · Demo visit |
| 25:122 | HI | OPD-014 · नमूना विज़िट |
| 25:157 | EN | Checked in |
| 25:170 | HI | चेक-इन |
| 25:182 | EN | In consultation |
| 25:200 | HI | परामर्श जारी |
| 25:218 | EN | Visit closed |
| 25:233 | HI | विज़िट पूरी |
| 25:259 | EN | Call patient |
| 25:274 | HI | मरीज़ को बुलाएँ |
| 25:295 | EN | Close sample visit |
| 25:316 | HI | नमूना विज़िट पूरी करें |
| 26:13 | EN | Therapy room |
| 26:28 | HI | थेरेपी कक्ष |
| 26:50 | EN | Therapist time log |
| 26:71 | HI | थेरेपिस्ट समय लॉग |
| 26:100 | EN | 01 · Abhyanga · Demo booking |
| 26:131 | HI | 01 · अभ्यंग · नमूना बुकिंग |
| 26:170 | EN | Room ready |
| 26:183 | HI | कक्ष तैयार |
| 26:199 | EN | Session running |
| 26:217 | HI | सत्र जारी |
| 26:232 | EN | Session closed |
| 26:249 | HI | सत्र पूरा |
| 26:273 | EN | Start therapy timer |
| 26:295 | HI | थेरेपी टाइमर शुरू करें |
| 26:323 | EN | Finish therapy |
| 26:340 | HI | थेरेपी समाप्त करें |
| 27:13 | EN | IPD ward |
| 27:24 | HI | आईपीडी वार्ड |
| 27:47 | EN | Bed assignment |
| 27:64 | HI | बेड आवंटन |
| 27:85 | EN | Ward A · Bed 02 |
| 27:103 | HI | वार्ड A · बेड 02 |
| 27:132 | EN | Available |
| 27:144 | HI | उपलब्ध |
| 27:156 | EN | Occupied |
| 27:167 | HI | भरा हुआ |
| 27:180 | EN | Discharged · available |
| 27:205 | HI | डिस्चार्ज · उपलब्ध |
| 27:238 | EN | Admit sample patient |
| 27:261 | HI | नमूना मरीज़ भर्ती करें |
| 27:289 | EN | Record discharge |
| 27:308 | HI | डिस्चार्ज दर्ज करें |
| 28:13 | EN | Pharmacy |
| 28:24 | HI | फ़ार्मेसी |
| 28:44 | EN | Dispensing handoff |
| 28:65 | HI | दवा वितरण |
| 28:86 | EN | RX-017 · Demo training pack |
| 28:116 | HI | RX-017 · नमूना पैक |
| 28:147 | EN | Signed order received |
| 28:171 | HI | स्वीकृत पर्चा प्राप्त |
| 28:198 | EN | Lot matched |
| 28:212 | HI | बैच की पुष्टि |
| 28:231 | EN | Training pack issued |
| 28:254 | HI | नमूना पैक जारी |
| 28:283 | EN | Check sample lot |
| 28:302 | HI | नमूना बैच जाँचें |
| 28:324 | EN | Record issue |
| 28:339 | HI | वितरण दर्ज करें |
| 30:13 | EN | Prescriptions |
| 30:29 | HI | प्रिस्क्रिप्शन |
| 30:54 | EN | Prescription handoff |
| 30:77 | HI | पर्चे की समीक्षा |
| 30:105 | EN | RX-021 · Fictional draft |
| 30:132 | HI | RX-021 · काल्पनिक ड्राफ़्ट |
| 30:171 | EN | Draft prepared |
| 30:188 | HI | ड्राफ़्ट तैयार |
| 30:208 | EN | Draft reviewed |
| 30:225 | HI | ड्राफ़्ट की समीक्षा हुई |
| 30:254 | EN | Sample signed |
| 30:270 | HI | नमूना हस्ताक्षरित |
| 30:302 | EN | Review draft |
| 30:317 | HI | ड्राफ़्ट जाँचें |
| 30:338 | EN | Sign sample |
| 30:352 | HI | नमूने पर हस्ताक्षर करें |
| 31:13 | EN | Video consults |
| 31:30 | HI | वीडियो परामर्श |
| 31:55 | EN | Virtual waiting room |
| 31:78 | HI | ऑनलाइन प्रतीक्षा कक्ष |
| 31:111 | EN | VC-023 · Simulated appointment |
| 31:144 | HI | VC-023 · काल्पनिक अपॉइंटमेंट |
| 31:185 | EN | Appointment ready |
| 31:205 | HI | अपॉइंटमेंट तैयार |
| 31:227 | EN | Checked into waiting room |
| 31:255 | HI | प्रतीक्षा कक्ष में |
| 31:279 | EN | Demo consult closed |
| 31:301 | HI | नमूना परामर्श पूरा |
| 31:334 | EN | Simulate check-in |
| 31:354 | HI | नमूना चेक-इन |
| 31:372 | EN | Close demo visit |
| 31:391 | HI | नमूना विज़िट पूरी करें |
| 32:13 | EN | Billing |
| 32:23 | HI | बिलिंग |
| 32:40 | EN | Clinic billing desk |
| 32:62 | HI | क्लिनिक बिलिंग डेस्क |
| 32:94 | EN | BILL-031 · No real charges |
| 32:123 | HI | BILL-031 · कोई वास्तविक शुल्क नहीं |
| 32:170 | EN | Open sample bill |
| 32:189 | HI | नमूना बिल खुला |
| 32:209 | EN | Receipt checked |
| 32:227 | HI | रसीद जाँची |
| 32:243 | EN | Reconciled in demo |
| 32:264 | HI | डेमो में मिलान पूरा |
| 32:298 | EN | Review sample bill |
| 32:319 | HI | नमूना बिल जाँचें |
| 32:341 | EN | Mark reconciled |
| 32:359 | HI | मिलान दर्ज करें |

### Preview, countdown, access and request states

| Line:column | Kind | Text |
|---|---|---|
| 35:123 | EN | Try a desk |
| 35:136 | HI | डेस्क आज़माएँ |
| 35:489 | EN | Done |
| 35:496 | HI | पूरा |
| 38:130 | EN | Plan request saved |
| 38:151 | HI | प्लान अनुरोध सहेजा गया |
| 38:222 | EN | Reference |
| 38:234 | HI | संदर्भ |
| 38:313 | EN | No payment taken. Contact the team to confirm billing and activation. |
| 38:385 | HI | कोई भुगतान नहीं लिया गया। बिलिंग और सक्रियण की पुष्टि टीम से करें। |
| 38:555 | literal | Hello Saatvik, please review my Dr. Tool subscription request  |
| 38:652 | EN | Contact subscription team |
| 38:680 | HI | सदस्यता टीम से संपर्क |
| 41:61 | EN | Admin sandbox · subscription bypass |
| 41:99 | HI | एडमिन सैंडबॉक्स · सदस्यता के बिना |
| 41:154 | EN | Your practice workspace is ready |
| 41:189 | HI | आपका अभ्यास कार्यक्षेत्र तैयार है |
| 41:241 | EN | Explore the OPD desk, therapy room, hospital ward and pharmacy with fictional records. No live clinic or payment access. |
| 41:364 | HI | काल्पनिक रिकॉर्ड के साथ ओपीडी, थेरेपी, वार्ड और फ़ार्मेसी देखें। कोई वास्तविक क्लिनिक या भुगतान एक्सेस नहीं। |
| 41:503 | EN | Open admin sandbox |
| 41:524 | HI | एडमिन सैंडबॉक्स खोलें |
| 42:49 | EN | Active subscription |
| 42:71 | HI | सक्रिय सदस्यता |
| 42:148 | EN | Access through |
| 42:165 | HI | एक्सेस समाप्ति |
| 42:213 | EN | Your gated training workspace uses fictional records. Do not enter real patient data. |
| 42:301 | HI | आपका प्रशिक्षण कार्यक्षेत्र काल्पनिक रिकॉर्ड का उपयोग करता है। वास्तविक मरीज़ डेटा दर्ज न करें। |
| 42:427 | EN | Open training workspace |
| 42:453 | HI | प्रशिक्षण कार्यक्षेत्र खोलें |
| 45:108 | EN | Subscription required |
| 45:132 | HI | सदस्यता आवश्यक |
| 45:154 | EN | 30-second preview complete |
| 45:183 | HI | 30-सेकंड का प्रीव्यू पूरा |
| 45:239 | EN | Choose a plan for your centre. |
| 45:272 | HI | अपने केंद्र का प्लान चुनें। |
| 45:307 | EN | Sign in to continue. |
| 45:330 | HI | आगे बढ़ने के लिए साइन इन करें। |
| 45:380 | EN | The walkthrough and annual prices stay free to view. |
| 45:435 | HI | वॉकथ्रू और वार्षिक कीमतें बिना शुल्क देख सकते हैं। |
| 45:539 | EN | Choose an annual plan |
| 45:563 | HI | वार्षिक प्लान चुनें |
| 45:620 | EN | Member / demo login |
| 45:642 | HI | सदस्य / डेमो लॉगिन |
| 45:688 | EN | Watch free walkthrough |
| 45:713 | HI | निःशुल्क वॉकथ्रू देखें |
| 47:59 | EN | No sign-in required |
| 47:81 | HI | लॉगिन ज़रूरी नहीं |
| 47:120 | EN | Try the clinic desk |
| 47:142 | HI | क्लिनिक डेस्क आज़माएँ |
| 47:182 | EN | Call a sample OPD patient, start a therapy timer or try a pharmacy handoff. Your 30 seconds start when you open the desk. |
| 47:306 | HI | एक नमूना मरीज़ बुलाएँ, थेरेपी टाइमर शुरू करें या फ़ार्मेसी हैंडऑफ़ देखें। डेस्क खोलने पर आपके 30 सेकंड शुरू होंगे। |
| 47:447 | EN | Start 30-second preview |
| 47:473 | HI | 30 सेकंड का प्रीव्यू शुरू करें |
| 48:48 | EN | Interactive sample · fictional data |
| 48:86 | HI | इंटरैक्टिव नमूना · काल्पनिक डेटा |
| 50:218 | EN | Therapy duration:  |
| 50:239 | HI | थेरेपी अवधि:  |
| 50:360 | EN | sec left |
| 50:371 | HI | सेकंड शेष |

### Price rail, hero and navigation

| Line:column | Kind | Text |
|---|---|---|
| 78:521 | EN | View plan status |
| 78:540 | HI | प्लान स्थिति देखें |
| 78:608 | EN | View my request |
| 78:626 | HI | मेरा अनुरोध देखें |
| 78:651 | EN | Choose plan |
| 78:665 | HI | प्लान चुनें |
| 78:757 | EN | Introductory comparison against planned standard annual rates, not a previous selling price. Confirm final taxes, team seats, renewal terms and availability before paying. |
| 78:931 | HI | परिचयात्मक कीमतों की तुलना प्रस्तावित सामान्य वार्षिक दर से है, किसी पिछली बिक्री कीमत से नहीं। भुगतान से पहले कर, सीटें, नवीनीकरण और उपलब्धता की पुष्टि करें। |
| 78:1141 | EN | Subscription operations |
| 78:1167 | HI | सदस्यता संचालन |
| 81:77 | EN | Practice software / Annual membership |
| 81:117 | HI | प्रैक्टिस सॉफ़्टवेयर / वार्षिक सदस्यता |
| 81:159 | markup | Dr. Tool |
| 81:193 | EN | Explore OPD, therapy and hospital workflows. This release is a training workspace with fictional records, not a live patient-record system. |
| 81:335 | HI | ओपीडी, थेरेपी और अस्पताल के कार्यप्रवाह देखें। इस संस्करण में प्रशिक्षण हेतु काल्पनिक रिकॉर्ड हैं; यह वास्तविक मरीज़ रिकॉर्ड की प्रणाली नहीं है। |
| 81:532 | EN | Open practice desk |
| 81:553 | HI | क्लिनिक डेस्क आज़माएँ |
| 81:616 | EN | Watch free walkthrough |
| 81:641 | HI | निःशुल्क वॉकथ्रू देखें |
| 81:693 | EN | Member / demo login |
| 81:715 | HI | सदस्य / डेमो लॉगिन |
| 81:796 | EN | Clinic plans from |
| 81:816 | HI | क्लिनिक प्लान शुरू |
| 81:897 | EN | per clinic / year |
| 81:917 | HI | प्रति क्लिनिक / वर्ष |
| 82:159 | EN | Annual plans |
| 82:174 | HI | वार्षिक प्लान |
| 82:229 | EN | Choose your practice size |
| 82:257 | HI | अपने केंद्र के आकार के अनुसार चुनें |
| 82:355 | EN | Compare three plans. Scroll or use the buttons to see more. |
| 82:417 | HI | तीनों प्लान की तुलना करें। आगे देखने के लिए स्क्रॉल करें या बटन दबाएँ। |
| 82:543 | EN | Previous plan |
| 82:559 | HI | पिछला प्लान |
| 82:590 | EN | Next plan |
| 82:602 | HI | अगला प्लान |
| 82:747 | EN | Dr. Tool in practice |
| 82:770 | HI | प्रैक्टिस में डॉ. टूल |
| 82:813 | EN | A shift at the clinic |
| 82:837 | HI | क्लिनिक की एक शिफ़्ट |
| 82:876 | EN | Try the sample desk for 30 seconds. Your live clinic records are never part of this preview. |
| 82:971 | HI | नमूना डेस्क को 30 सेकंड तक देखें। इस प्रीव्यू में किसी वास्तविक मरीज़ का रिकॉर्ड नहीं है। |
| 82:1105 | EN | Preview · Sign in · Choose your plan |
| 82:1144 | HI | प्रीव्यू · साइन इन · प्लान चुनें |
| 82:1342 | EN | Practice modules |
| 82:1361 | HI | प्रैक्टिस मॉड्यूल |
| 82:1422 | EN | Explore the desks |
| 82:1442 | HI | सभी डेस्क देखें |
| 83:224 | EN | Close |
| 83:232 | HI | बंद करें |
| 83:244 | markup | × |

### Subscription operations

| Line:column | Kind | Text |
|---|---|---|
| 85:68 | EN | Subscription operations |
| 85:94 | HI | सदस्यता संचालन |
| 85:123 | EN | Loading pending requests… |
| 85:151 | HI | लंबित अनुरोध लोड हो रहे हैं… |
| 85:342 | EN | Subscription operations |
| 85:368 | HI | सदस्यता संचालन |
| 85:585 | EN | Review payment |
| 85:602 | HI | भुगतान की समीक्षा करें |
| 85:658 | EN | No pending requests. |
| 85:681 | HI | कोई लंबित अनुरोध नहीं। |
| 85:743 | EN | Billing list unavailable |
| 85:770 | HI | बिलिंग सूची उपलब्ध नहीं |
| 86:101 | EN | Verify external payment |
| 86:127 | HI | बाहरी भुगतान की पुष्टि |
| 86:263 | EN | Matched transaction reference |
| 86:295 | HI | सत्यापित लेनदेन संदर्भ |
| 86:477 | EN | I independently verified payment of the full amount for this plan. |
| 86:546 | HI | मैंने इस प्लान की पूरी राशि के भुगतान की स्वतंत्र पुष्टि कर ली है। |
| 86:634 | EN | Activation starts a year of access immediately. Never enter card or bank account details. |
| 86:726 | HI | सक्रियण से एक वर्ष का एक्सेस तुरंत शुरू होगा। कार्ड या बैंक खाते का विवरण न डालें। |
| 86:841 | EN | Activate paid subscription |
| 86:870 | HI | भुगतान की गई सदस्यता सक्रिय करें |
| 87:355 | EN | Enter the verified reference and confirm the payment check. |
| 87:417 | HI | सत्यापित संदर्भ दर्ज कर भुगतान जांच की पुष्टि करें। |
| 87:731 | EN | Not activated. Refresh the list and verify payment and operator permissions. |
| 87:810 | HI | सक्रिय नहीं हुआ। सूची रीफ़्रेश कर भुगतान और अनुमति जांचें। |
| 87:900 | EN | Subscription activated |
| 87:925 | HI | सदस्यता सक्रिय |
| 87:994 | EN | See pending requests |
| 87:1017 | HI | लंबित अनुरोध देखें |
| 87:1068 | EN | Activation not confirmed. Reload the billing list. |
| 87:1121 | HI | सक्रियण की पुष्टि नहीं। बिलिंग सूची पुनः लोड करें। |

### Overview video

| Line:column | Kind | Text |
|---|---|---|
| 88:54 | EN | Free overview · 28 seconds |
| 88:83 | HI | निःशुल्क परिचय · 28 सेकंड |
| 88:137 | EN | Inside Dr. Tool |
| 88:155 | HI | डॉ. टूल के अंदर |
| 88:276 | EN | Dr. Tool illustrated walkthrough |
| 88:311 | HI | डॉ. टूल चित्रित वॉकथ्रू |
| 88:338 | label | हिन्दी |
| 88:488 | label | English |
| 88:586 | EN | Silent illustrated tour: queue and prescription handoff, therapist time log and hospital bed board. All examples are fictional. |
| 88:716 | HI | बिना आवाज़ का चित्रित टूर: ओपीडी व पर्चा हैंडऑफ़, थेरेपिस्ट समय लॉग और अस्पताल की बेड सूची। सभी उदाहरण काल्पनिक हैं। |
| 88:859 | EN | Compare yearly plans |
| 88:882 | HI | वार्षिक प्लान की तुलना करें |

### Subscription dialog and submission

| Line:column | Kind | Text |
|---|---|---|
| 90:44 | EN | Check subscription access |
| 90:72 | HI | सदस्यता जांचें |
| 90:101 | EN | We could not verify your sign-in. Please refresh and try again. No request or charge was made. |
| 90:198 | HI | साइन-इन की पुष्टि नहीं हो सकी। पेज रीफ़्रेश करें और फिर प्रयास करें। कोई अनुरोध या भुगतान नहीं हुआ। |
| 91:33 | EN | Demo account |
| 91:48 | HI | डेमो खाता |
| 91:72 | EN | Demo accounts cannot purchase or manage real subscriptions. |
| 91:134 | HI | डेमो खाते से वास्तविक सदस्यता खरीद या प्रबंधित नहीं कर सकते। |
| 91:234 | EN | Open admin sandbox |
| 91:255 | HI | एडमिन सैंडबॉक्स खोलें |
| 91:306 | EN | Switch account |
| 91:323 | HI | खाता बदलें |
| 92:36 | EN | Your plan is active |
| 92:58 | HI | आपका प्लान सक्रिय है |
| 92:146 | EN | Open training workspace |
| 92:172 | HI | प्रशिक्षण कार्यक्षेत्र खोलें |
| 93:82 | EN | Your subscription request |
| 93:110 | HI | आपका सदस्यता अनुरोध |
| 94:38 | EN | Dr. Tool / Annual plan |
| 94:63 | HI | डॉ. टूल / वार्षिक प्लान |
| 94:179 | EN | Save a request against your signed-in account. The team can use your account email for activation. This release is a training workspace, not a live patient-record system. No payment is collected here; access starts only after confirmation. |
| 94:421 | HI | अपने खाते से अनुरोध सहेजें। टीम सक्रियण के लिए खाते का ईमेल उपयोग कर सकती है। यह प्रशिक्षण कार्यक्षेत्र है, वास्तविक मरीज़ रिकॉर्ड प्रणाली नहीं। यहाँ भुगतान नहीं होता; पुष्टि के बाद ही एक्सेस मिलता है। |
| 94:630 | EN | Sign in to request this plan. We never charge you just for selecting a plan. |
| 94:709 | HI | यह प्लान माँगने के लिए साइन इन करें। प्लान चुनने पर स्वतः भुगतान नहीं होता। |
| 94:826 | EN | Confirm plan request |
| 94:849 | HI | प्लान अनुरोध की पुष्टि करें |
| 94:905 | EN | Sign in to choose plan |
| 94:930 | HI | प्लान चुनने के लिए साइन इन करें |
| 96:247 | EN | Request received |
| 96:266 | HI | अनुरोध प्राप्त हुआ |
| 96:330 | EN | Request not confirmed |
| 96:354 | HI | अनुरोध की पुष्टि नहीं हुई |
| 96:394 | EN | Refresh to check your request before trying again. No payment was taken. |
| 96:469 | HI | फिर प्रयास करने से पहले पेज रीफ़्रेश कर अनुरोध देखें। कोई भुगतान नहीं लिया गया। |

### Workspace and access replies

| Line:column | Kind | Text |
|---|---|---|
| 97:345 | EN | Cannot open this workspace |
| 97:374 | HI | कार्यक्षेत्र नहीं खुला |
| 97:411 | EN | Refresh to check your access. |
| 97:443 | HI | एक्सेस जांचने के लिए रीफ़्रेश करें। |

## live-server/tool-access.mjs


### Shared strings

| Line:column | Kind | Text |
|---|---|---|
| 18:176 | service / data | Not found. |
| 20:120 | service / data | Method not allowed. |
| 24:72 | service / data | Use this site. |
| 28:24 | service / data | This demo account has no access to real subscriptions or billing. |
| 31:163 | service / data | Sign in required. |
| 32:70 | service / data | Use this site to request a plan. |
| 34:58 | service / data | Billing operator access required. |
| 35:33 | service / data | Subscription service is temporarily unavailable. |
| 42:78 | service / data | Invalid request. |
| 45:286 | service / data | Confirm the exact plan, amount and an external payment reference. |
| 47:35 | service / data | Request changed; reload the list. |
| 48:48 | service / data | An operator cannot approve their own subscription. |
| 49:160 | service / data | 0 |
| 58:82 | service / data | Request unavailable or already active. |
| 59:93 | service / data | This receipt or request has already been used. |
| 68:41 | service / data | An active annual subscription is required. |
| 69:44 | service / data | Workspace temporarily unavailable. |
| 72:38 | service / data | You already have an active plan. |
| 73:76 | service / data | Send a small JSON plan selection. |
| 74:151 | service / data | Choose a listed plan. |
| 76:19 | service / data | DT- |
