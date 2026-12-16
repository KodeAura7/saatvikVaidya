/* Saatvik catalogue discovery. Provenance: supplied pack master and matched Pranacharya list.
 * Pack identity is public. The commerce service provides current pack rates
 * for the viewing profile; do not cache or ship member discounts here. */
(()=>{
 'use strict';
 const rows=[
  ["BYB-PAT-AY-002","ay","Dimaghi Chatni","400 g"],
  ["BYB-PAT-AY-003","ay","Diabetes Support Plant-Based Powder","200 g"],
  ["BYB-PAT-AY-004","ay","Herbal Diabetes Capsules","60 capsules"],
  ["BYB-PAT-AY-005","ay","Gas-O-Fine Granules","100 g"],
  ["BYB-PAT-AY-006","ay","Gas-Tech Hazim Chatni","200 g"],
  ["BYB-PAT-AY-007","ay","Blue Pea Tea","30 g"],
  ["BYB-PAT-AY-008","ay","Hibiscus Tea","30 g"],
  ["BYB-PAT-AY-009","ay","Kashmiri Kahwa Tea","30 g"],
  ["BYB-PAT-AY-010","ay","Rooibos Tea","30 g"],
  ["BYB-PAT-AY-011","ay","Natural Immunity Toner (Immunstrength)","60 capsules"],
  ["BYB-PAT-AY-012","ay","Pancham Haldi","50 g"],
  ["BYB-PAT-AY-013","ay","Daanvati Tablets","20 tablets"],
  ["BYB-PAT-AY-014","ay","Dardodaanvati Tablets","20 tablets"],
  ["BYB-PAT-AY-015","ay","Joints Support Pain Relief Powder","70 g"],
  ["BYB-PAT-AY-016","ay","Vedaanvati Tablets","20 tablets"],
  ["BYB-PAT-AY-017","ay","Liver & Kidney Care Capsules","60 capsules"],
  ["BYB-PAT-AY-018","ay","American Zindagi Top Capsules","10 capsules"],
  ["BYB-PAT-AY-019","ay","Piles Go Capsules","60 capsules"],
  ["BYB-PAT-AY-020","ay","Psoriasis Capsules","60 capsules"],
  ["BYB-PAT-AY-021","ay","Psoriasis Oil","100 ml"],
  ["BYB-PAT-AY-022","ay","Psoriasis Syrup (Sugar Free)","500 ml"],
  ["BYB-PAT-AY-023","ay","Dardnashak Varicose Vein Oil","100 ml"],
  ["BYB-PAT-AY-024","ay","Shilajit Shots","40 ml"],
  ["BYB-PAT-AY-025","ay","Fat Go Fine Super Fat Burner Capsules","60 capsules"],
  ["BYB-PAT-AY-026","ay","Fat-O-Fine Capsules","30 capsules"],
  ["BYB-PAT-AY-027","ay","Fat Release Powder","100 g"],
  ["BYB-PAT-UN-002","un","Dimaghi Chatni","400 g"],
  ["BYB-PAT-UN-003","un","Khameera Shahi Dimagh","125 g"],
  ["BYB-PAT-UN-004","un","Cholest Killer Syrup","500 ml"],
  ["BYB-PAT-UN-005","un","Kuftech Cough Syrup","100 ml"],
  ["BYB-PAT-UN-006","un","Gas-Tech Syrup","200 ml"],
  ["BYB-PAT-UN-007","un","Bukhara Syrup","200 ml"],
  ["BYB-PAT-UN-008","un","Dibotech","60 capsules"],
  ["BYB-PAT-UN-009","un","Amla Bhringraj Shampoo","200 ml"],
  ["BYB-PAT-UN-010","un","Shargen Hair Oil","100 ml"],
  ["BYB-PAT-UN-011","un","Health Tech Tonic","200 ml"],
  ["BYB-PAT-UN-012","un","Hayat-Tech Tel","100 ml"],
  ["BYB-PAT-UN-013","un","Paintech Pain Relief Syrup","100 ml"],
  ["BYB-PAT-UN-014","un","Paintech Pain Relief Tablets","60 tablets"],
  ["BYB-PAT-UN-015","un","Pathreen Cure Powder","200 g"],
  ["BYB-PAT-UN-016","un","Stone-Tech Syrup","200 ml"],
  ["BYB-PAT-UN-017","un","LivTech-DS Sugar-Free Syrup","200 ml"],
  ["BYB-PAT-UN-018","un","LivTech-DS Syrup","200 ml"],
  ["BYB-PAT-UN-019","un","Livtech DS Tablets","60 tablets"],
  ["BYB-PAT-UN-020","un","American Zindagi Pills","5 pills"],
  ["BYB-PAT-UN-021","un","Jaam-e-Ishq","125 g"],
  ["BYB-PAT-UN-022","un","Kala Sand Capsules","10 capsules"],
  ["BYB-PAT-UN-023","un","NutraForce Capsules","30 capsules"],
  ["BYB-PAT-UN-024","un","Pylo-Tech Capsules","30 capsules"],
  ["BYB-PAT-UN-025","un","Pylo-Tech Powder","100 g"],
  ["BYB-PAT-UN-026","un","Pylo-Tech Syrup","200 ml"],
  ["BYB-PAT-UN-027","un","Pylotech Ointment","50 g"],
  ["BYB-PAT-UN-028","un","Pylotech Tablets","60 tablets"],
  ["BYB-PAT-UN-029","un","Bepure-Tech Syrup","200 ml"],
  ["BYB-PAT-UN-030","un","Chironji Pimpals Cream","50 g"],
  ["BYB-PAT-UN-031","un","Glow Tech Cream with Aloe Vera","50 g"],
  ["BYB-PAT-UN-032","un","Itch-Clear Lotion","30 ml"],
  ["BYB-PAT-UN-033","un","Neem & Aloevera Face Wash","100 ml"],
  ["BYB-PAT-UN-034","un","Thyro-Tech Tablets","60 tablets"],
  ["BYB-PAT-UN-035","un","Vercotech Capsules","60 capsules"],
  ["BYB-PAT-UN-036","un","Vercotech Majoon","125 g"],
  ["BYB-PAT-UN-037","un","Fat-O-Fine Syrup","500 ml"],
  ["BYB-PAT-UN-038","un","Cyst-Tech Syrup","200 ml"],
  ["BYB-PAT-UN-039","un","Cyst-Tech Tablets","60 tablets"],
  ["BYB-PAT-UN-040","un","Leuco-Tech Pills","60 pills"],
  ["BYB-PAT-UN-041","un","Menso-Tech Syrup","200 ml"],
  ["BYB-CLS-001","cls","Chyawanprash - Regular","1 kg"],
  ["BYB-CLS-002","cls","Chyawanprash - Regular","500 g"],
  ["BYB-CLS-003","cls","Chyawanprash - Regular - Black container","1 kg"],
  ["BYB-CLS-004","cls","Chyawanprash - Regular - Black container","500 g"],
  ["BYB-CLS-005","cls","Pranjeevan Avleh - Kesar Yukt","1 kg"],
  ["BYB-CLS-006","cls","Pranjeevan Avleh - Kesar Yukt","500 g"],
  ["BYB-CLS-007","cls","Chyawanpran Avleh - Gold","1 kg"],
  ["BYB-CLS-008","cls","Chyawanpran Avleh - Gold","500 g"],
  ["BYB-CLS-009","cls","Chyawanprash - Extra Honey","1 kg"],
  ["BYB-CLS-010","cls","Chyawanprash - Extra Honey","500 g"],
  ["BYB-CLS-012","cls","Amritarishta","450 ml"],
  ["BYB-CLS-013","cls","Arjunarishta","450 ml"],
  ["BYB-CLS-014","cls","Ashokarishta","450 ml"],
  ["BYB-CLS-015","cls","Abhyarishta","450 ml"],
  ["BYB-CLS-016","cls","Ashwagandharishta","450 ml"],
  ["BYB-CLS-017","cls","Arvindasava","450 ml"],
  ["BYB-CLS-018","cls","Balarishta","450 ml"],
  ["BYB-CLS-019","cls","Chandanasava","450 ml"],
  ["BYB-CLS-020","cls","Dashmularishta","450 ml"],
  ["BYB-CLS-021","cls","Drakshasava","450 ml"],
  ["BYB-CLS-022","cls","Kumariasava","450 ml"],
  ["BYB-CLS-023","cls","Kutajarishta","450 ml"],
  ["BYB-CLS-024","cls","Kalmeghasava","450 ml"],
  ["BYB-CLS-025","cls","Kanakasava","450 ml"],
  ["BYB-CLS-026","cls","Khadirarishta","450 ml"],
  ["BYB-CLS-027","cls","Lohasava","450 ml"],
  ["BYB-CLS-028","cls","Punarnavasava","450 ml"],
  ["BYB-CLS-029","cls","Patrangasava","450 ml"],
  ["BYB-CLS-030","cls","Rohitakarishta","450 ml"],
  ["BYB-CLS-031","cls","Saraswatarishta","450 ml"],
  ["BYB-CLS-032","cls","Sarivadyasava","450 ml"],
  ["BYB-CLS-033","cls","Usheerasava","450 ml"],
  ["BYB-CLS-035","cls","Mahamanjisthadi Kwath","450 ml"],
  ["BYB-CLS-036","cls","Mahamanjisthadi Kwath","225 ml"],
  ["BYB-CLS-037","cls","Maharasnadi Kwath","450 ml"],
  ["BYB-CLS-038","cls","Punarnava Kwath","450 ml"],
  ["BYB-CLS-039","cls","Rasnasaptak Kwath","450 ml"],
  ["BYB-CLS-040","cls","Abhrak Bhasma","10 g"],
  ["BYB-CLS-041","cls","Godanti Bhasma - Hartal Bhasma","10 g"],
  ["BYB-CLS-042","cls","Hajralyahood Bhasm","10 g"],
  ["BYB-CLS-043","cls","Kapardika Bhasma","10 g"],
  ["BYB-CLS-044","cls","Kukkutand Twak Bhasma","10 g"],
  ["BYB-CLS-045","cls","Mukta Shukti Pishti","10 g"],
  ["BYB-CLS-046","cls","Shankh Bhasma","10 g"],
  ["BYB-CLS-047","cls","Swarnmakshik Bhasma","10 g"],
  ["BYB-CLS-048","cls","Yasad Bhasma","10 g"],
  ["BYB-CLS-049","cls","Ashwagandha Churna","60 g"],
  ["BYB-CLS-050","cls","Avipatikar Churna","60 g"],
  ["BYB-CLS-051","cls","Giloy Churna","60 g"],
  ["BYB-CLS-052","cls","Haridra Khanda","100 g"],
  ["BYB-CLS-053","cls","Hingwastak Churna","60 g"],
  ["BYB-CLS-054","cls","Panchasakar Churna","60 g"],
  ["BYB-CLS-055","cls","Sitopaladi Churna","60 g"],
  ["BYB-CLS-056","cls","Triphala Churna","60 g"],
  ["BYB-CLS-057","cls","Rajnyadi Churna","60 g"],
  ["BYB-CLS-058","cls","Neem Karela Jamun Churna","200 g"],
  ["BYB-CLS-059","cls","Mulethi Churna","60 g"],
  ["BYB-CLS-060","cls","Punarnava Churna","60 g"],
  ["BYB-CLS-061","cls","Lawan bhaskar churn","60 g"],
  ["BYB-CLS-062","cls","Pusnadi Churn","60 g"],
  ["BYB-CLS-063","cls","Musli pak","100 g"],
  ["BYB-CLS-064","cls","Supari Pak","100 g"],
  ["BYB-CLS-065","cls","Gokshuradi Guggulu","60 tablets"],
  ["BYB-CLS-066","cls","Kaisor Guggulu","60 tablets"],
  ["BYB-CLS-067","cls","Kanchanar Guggulu","60 tablets"],
  ["BYB-CLS-068","cls","Lakshadi Guggul","60 tablets"],
  ["BYB-CLS-069","cls","Mahayograj Guggulu","60 tablets"],
  ["BYB-CLS-070","cls","Medohar Guggulu","60 tablets"],
  ["BYB-CLS-071","cls","Panchatikta Ghrit Guggulu","60 tablets"],
  ["BYB-CLS-072","cls","Singhanada Guggulu","60 tablets"],
  ["BYB-CLS-073","cls","Saptavimsati Guggulu","60 tablets"],
  ["BYB-CLS-074","cls","Trayodashang Guggulu","60 tablets"],
  ["BYB-CLS-075","cls","Triphala Guggulu","60 tablets"],
  ["BYB-CLS-076","cls","Yograj Guggulu","60 tablets"],
  ["BYB-CLS-077","cls","Agnitundi Vati","60 tablets"],
  ["BYB-CLS-078","cls","Arshkuthar Ras","60 tablets"],
  ["BYB-CLS-079","cls","Arogyavardhini Vati / Ras","60 tablets"],
  ["BYB-CLS-080","cls","Brahmi Vati","60 tablets"],
  ["BYB-CLS-081","cls","Chandraprabha Vati","60 tablets"],
  ["BYB-CLS-082","cls","Chandraprabha Vati - Gold","60 tablets"],
  ["BYB-CLS-083","cls","Chitrakadi Vati","60 tablets"],
  ["BYB-CLS-084","cls","Ekangveer Ras","60 tablets"],
  ["BYB-CLS-085","cls","Erand Tail Haritaki Tablet","60 tablets"],
  ["BYB-CLS-086","cls","Gandhak Rasayan","60 tablets"],
  ["BYB-CLS-087","cls","Giloy Ghan Vati / Shamsamni Vati","60 tablets"],
  ["BYB-CLS-088","cls","Kamdudha Ras","60 tablets"],
  ["BYB-CLS-089","cls","Kankayan Vati (Arsh)","60 tablets"],
  ["BYB-CLS-090","cls","Lasunadi Vati","60 tablets"],
  ["BYB-CLS-091","cls","Laxmivilas Ras","60 tablets"],
  ["BYB-CLS-092","cls","Mahasudarsan Ghan Vati","60 tablets"],
  ["BYB-CLS-093","cls","Navayas Lauh","60 tablets"],
  ["BYB-CLS-094","cls","Prabhakar Vati","60 tablets"],
  ["BYB-CLS-095","cls","Punarnavadi Mandoor","60 tablets"],
  ["BYB-CLS-096","cls","Pushpadhanwa Ras","60 tablets"],
  ["BYB-CLS-097","cls","Raj Pravartini Vati","60 tablets"],
  ["BYB-CLS-098","cls","Sanjeevni Vati","60 tablets"],
  ["BYB-CLS-099","cls","Sarpgandha Vati","60 tablets"],
  ["BYB-CLS-100","cls","Shankh Vati","60 tablets"],
  ["BYB-CLS-101","cls","Shilajatwadi Vati","60 tablets"],
  ["BYB-CLS-102","cls","Smritisagar Ras","60 tablets"],
  ["BYB-CLS-103","cls","Soot Sekhar Ras / Laghu","60 tablets"],
  ["BYB-CLS-104","cls","Tribhuvan Kirti Ras","60 tablets"],
  ["BYB-CLS-105","cls","Vradhivatika vati","60 tablets"],
  ["BYB-CLS-106","cls","Amalaki (Amla) Tablets","60 tablets"],
  ["BYB-CLS-107","cls","Arjuna Tablets","60 tablets"],
  ["BYB-CLS-108","cls","Ashwagandha Tablets","60 tablets"],
  ["BYB-CLS-109","cls","Brahmi Tablets","60 tablets"],
  ["BYB-CLS-110","cls","Gokshura Tablets","60 tablets"],
  ["BYB-CLS-111","cls","Guduchi (Giloy) Tablets","60 tablets"],
  ["BYB-CLS-112","cls","Haridra Tablets","60 tablets"],
  ["BYB-CLS-113","cls","Karela Tablets","60 tablets"],
  ["BYB-CLS-114","cls","Lasuna Tablets","60 tablets"],
  ["BYB-CLS-115","cls","Neem Tablets","60 tablets"],
  ["BYB-CLS-116","cls","Shallaki Tablets","60 tablets"],
  ["BYB-CLS-117","cls","Shatavari Tablets","60 tablets"],
  ["BYB-CLS-118","cls","Shigru Tablets","60 tablets"],
  ["BYB-CLS-119","cls","Tagar Tablets","60 tablets"],
  ["BYB-CLS-120","cls","Triphala Tablets","60 tablets"],
  ["BYB-CLS-121","cls","Tulsi Tablets","60 tablets"],
  ["BYB-CLS-122","cls","Vrikshamla Tablets","60 tablets"],
  ["BYB-CLS-123","cls","Ashwagadha Tail","1 L"],
  ["BYB-CLS-124","cls","Brahmi Tail","1 L"],
  ["BYB-CLS-125","cls","Balaswagandhadi Tail","1 L"],
  ["BYB-CLS-126","cls","Bhringraj Tail","1 L"],
  ["BYB-CLS-127","cls","Brihat Dashmool Tail","1 L"],
  ["BYB-CLS-128","cls","Chandanadi Tail","1 L"],
  ["BYB-CLS-129","cls","Chandanbala Lakshadi Tail","1 L"],
  ["BYB-CLS-130","cls","Dashmool Tail","1 L"],
  ["BYB-CLS-131","cls","Dhanvanti Tail","1 L"],
  ["BYB-CLS-132","cls","Erand Tail","1 L"],
  ["BYB-CLS-133","cls","Himsagar Tail","1 L"],
  ["BYB-CLS-134","cls","Jatyadi Tail","1 L"],
  ["BYB-CLS-135","cls","Kotamchukadi Tail","1 L"],
  ["BYB-CLS-136","cls","Kshirbala Tail","1 L"],
  ["BYB-CLS-137","cls","Murivena Tail","1 L"],
  ["BYB-CLS-138","cls","Mahanarayan Tail","100 ml"],
  ["BYB-CLS-139","cls","Mahanarayan Tail","1 L"],
  ["BYB-CLS-140","cls","Marichadi Tail","1 L"],
  ["BYB-CLS-141","cls","Mahamas Tail","1 L"],
  ["BYB-CLS-142","cls","Panchaguna Tail","1 L"],
  ["BYB-CLS-143","cls","Prasarni Tail","1 L"],
  ["BYB-CLS-144","cls","Saindhavadi Tail","1 L"],
  ["BYB-CLS-145","cls","Sahacharadi Tail","1 L"],
  ["BYB-CLS-146","cls","Til Tail - Murchit","100 ml"],
  ["BYB-CLS-147","cls","Herbal Chai","100 g"],
  ["BYB-CLS-149","cls","Swarn Prashan Gold - Without Outerbox","15 ml"],
  ["BYB-CLS-150","cls","Vriht Vaat Chuntamani Ras S.Y.","10 tablets"],
  ["BYB-CLS-151","cls","Samirpannag Ras S.Y.","10 tablets"],
  ["BYB-CLS-152","cls","Samirpannag Ras","5 g"],
  ["BYB-CLS-153","cls","Samirpannag Ras","10 g"],
  ["BYB-CLS-154","cls","Soot Sekhar Ras S.Y.","10 tablets"],
  ["BYB-CLS-155","cls","Siddh Makarduwaj S.Y.","10 tablets"],
  ["BYB-CLS-156","cls","Panchamirt Parpati","10 g"],
  ["BYB-CLS-157","cls","Vasant Kusmakar Ras S.Y.","10 tablets"],
  ["BYB-CLS-158","cls","Yogendra Ras S.Y.","10 tablets"],
  ["BYB-CLS-159","cls","Ras Raj Ras S.Y.","10 tablets"],
  ["TOP-SAB-002","sv","Mritunjay Capsules","10 capsules"],
  ["TOP-SAB-003","sv","Jigar Liv 365","60 tablets"],
  ["TOP-SAB-004","sv","Sanjeevni Kadha","50 g"],
  ["TOP-SAB-005","sv","Veda Wash","100 g"],
  ["TOP-SAB-006","sv","Udramrit Churna","100 g"],
  ["TOP-SAB-007","sv","Hingo Vati","80 g"],
  ["TOP-SAB-008","sv","Sarvatobhadra Vati","10 tablets"],
  ["TOP-SAB-009","sv","Shilajit","30 capsules"],
  ["TOP-SAB-010","sv","Chawanprash","1 kg"],
  ["TOP-SAB-011","sv","Hajrul Hayood Bhasma","10 g"],
  ["TOP-SAB-012","sv","Kapardaka Bhasma","10 g"],
  ["TOP-SAB-013","sv","Swarnmakshik Bhasma","10 g"],
  ["TOP-SAB-014","sv","Yashad Bhasma","10 g"],
  ["TOP-SAB-015","sv","Avipattikar Churna","60 g"],
  ["TOP-SAB-016","sv","Giloy Churna","60 g"],
  ["TOP-SAB-017","sv","Mulethi Churna","60 g"],
  ["TOP-SAB-018","sv","Punarnava Churna","60 g"],
  ["TOP-SAB-019","sv","Haridra Khand","100 g"],
  ["TOP-SAB-020","sv","Arogyavardhani Vati","60 tablets"],
  ["TOP-SAB-021","sv","Chandraprabha Vati","60 tablets"],
  ["TOP-SAB-022","sv","Erand Tail Haritaki","60 tablets"],
  ["TOP-SAB-023","sv","Gokshuradi Guggulu","60 tablets"],
  ["TOP-SAB-024","sv","Kamdudha Ras","60 tablets"],
  ["TOP-SAB-025","sv","Kanchnar Guggulu","60 tablets"],
  ["TOP-SAB-026","sv","Lahshunadi Vati","60 tablets"],
  ["TOP-SAB-027","sv","Navayas Loh","60 tablets"],
  ["TOP-SAB-028","sv","Punarnavadi Mandoor","60 tablets"],
  ["TOP-SAB-029","sv","Shankh Vati","60 tablets"],
  ["TOP-SAB-030","sv","Ashwagandha","60 tablets"],
  ["TOP-SAB-031","sv","Brahmi Tablet","60 tablets"],
  ["TOP-SAB-032","sv","Giloy Tablet","60 tablets"],
  ["TOP-SAB-033","sv","Shatavari Tablet","60 tablets"],
  ["TOP-SAB-034","sv","Dashmool Kwath","200 ml"],
  ["TOP-SAB-035","sv","Mahamanjisthadi Kwath","200 ml"],
  ["TOP-SAB-036","sv","Maharasnadi Kwath","200 ml"],
  ["TOP-SAB-037","sv","Punarnavadi Kwath","200 ml"],
  ["TOP-SAB-038","sv","Mahanarayan Tail","100 ml"],
  ["TOP-SAB-039","sv","Murchhit Til Tail","100 ml"],
  ["TOP-SAB-S030","sv","Panchatikta Ghrit Guggul","60 tablets"],
  ["TOP-SAB-S031","sv","Yograj Guggul","60 tablets"],
  ["TOP-SAB-S033","sv","Ekangveer Ras","60 tablets"],
  ["TOP-SAB-S034","sv","Mahavatavidhwansan Ras","60 tablets"],
  ["TOP-PRA-056","pra","Asthamin Avleh","200 g"],
  ["TOP-PRA-057","pra","Navumang Avleh (With Gold)","400 g"],
  ["TOP-PRA-058","pra","Pran Jeevan Avleha","250 g"],
  ["TOP-PRA-060","pra","Aceno Capsule","60 capsules"],
  ["TOP-PRA-061","pra","Alergin Capsule","60 capsules"],
  ["TOP-PRA-062","pra","Arithritex Capsule","60 capsules"],
  ["TOP-PRA-063","pra","Asthamin Capsule","60 capsules"],
  ["TOP-PRA-064","pra","Bonical Capsule","60 capsules"],
  ["TOP-PRA-065","pra","Diabito Capsule","60 capsules"],
  ["TOP-PRA-066","pra","Garbhposak Capsule","60 capsules"],
  ["TOP-PRA-067","pra","Gas Haran Capsule","60 capsules"],
  ["TOP-PRA-068","pra","He-Men Capsule","60 capsules"],
  ["TOP-PRA-069","pra","Heart Power Capsules","60 capsules"],
  ["TOP-PRA-070","pra","Heman Gold Capsule","10 capsules"],
  ["TOP-PRA-071","pra","Jwaroghana Capsule","60 capsules"],
  ["TOP-PRA-072","pra","Kamlantak Capsule","60 capsules"],
  ["TOP-PRA-073","pra","Lucona Capsule","60 capsules"],
  ["TOP-PRA-074","pra","Neuro Fight Capsule","10 capsules"],
  ["TOP-PRA-075","pra","Notense Capsule","60 capsules"],
  ["TOP-PRA-076","pra","Pearl Gold Capsule","60 capsules"],
  ["TOP-PRA-077","pra","Piles Cure Capsule","60 capsules"],
  ["TOP-PRA-078","pra","Pragya Plus Capsule","60 capsules"],
  ["TOP-PRA-079","pra","Raktrodhak Capsule","60 capsules"],
  ["TOP-PRA-080","pra","Right Sperm Capsule","10 capsules"],
  ["TOP-PRA-081","pra","Rudanti Capsule","60 capsules"],
  ["TOP-PRA-082","pra","S.D.H. Capsule","10 capsules"],
  ["TOP-PRA-084","pra","Shila Amrit Capsules","10 capsules"],
  ["TOP-PRA-085","pra","Slim Capsule","60 capsules"],
  ["TOP-PRA-086","pra","Sukhada B Capsule","60 capsules"],
  ["TOP-PRA-087","pra","Swet Kushth Har Capsule","60 capsules"],
  ["TOP-PRA-088","pra","Thyro Right Capsule","10 capsules"],
  ["TOP-PRA-089","pra","U-Through Capsule","60 capsules"],
  ["TOP-PRA-090","pra","Udar Shulantak Capsule","60 capsules"],
  ["TOP-PRA-091","pra","Uric Cure Capsule","10 capsules"],
  ["TOP-PRA-092","pra","Vatari Capsule","60 capsules"],
  ["TOP-PRA-094","pra","Pranacharya Churna","50 g"],
  ["TOP-PRA-095","pra","Udar Bhaskar Churna (Kshar)","100 g"],
  ["TOP-PRA-097","pra","Right Sperm Granules","100 g"],
  ["TOP-PRA-100","pra","Strong N Shine Herbal Hair Powder","50 g"],
  ["TOP-PRA-101","pra","Chandrakanta Herbal Face Pack","50 g"],
  ["TOP-PRA-104","pra","Rilex Oil","60 mL"],
  ["TOP-PRA-105","pra","Restopain Oil","60 mL"],
  ["TOP-PRA-107","pra","Pranacharya Lotion","10 mL"],
  ["TOP-PRA-108","pra","Rilex Ointment","25 g"],
  ["TOP-PRA-110","pra","Karn Shrawantak Ear Drops","10 mL"],
  ["TOP-PRA-111","pra","Netra Bindu Eye Drop","10 mL"],
  ["TOP-PRA-113","pra","Und Bradhi Har Set","30 Und Vradhi capsules + 50 g lep"],
  ["TOP-PRA-115","pra","Right Sperm Set","200 mL Heman Syrup + 10 Right Sperm capsules + 100 g Right Sperm granules"],
  ["TOP-PRA-116","pra","Piles Cure Set","30 Piles Cure capsules + 25 g Piles Cure ointment + 200 mL Piles Right Syrup"],
  ["TOP-PRA-117","pra","S.D.H. Set","200 g S.D.H. churna + 30 S.D.H. capsules"],
  ["TOP-PRA-119","pra","Aceno Syrup","200 mL"],
  ["TOP-PRA-120","pra","Astha Right Syrup","200 mL"],
  ["TOP-PRA-121","pra","B Clean Rakt Shodhak Syrup","200 mL"],
  ["TOP-PRA-122","pra","He Man Syrup","200 mL"],
  ["TOP-PRA-124","pra","Jwar Nigrah Syrup","200 mL"],
  ["TOP-PRA-125","pra","K.M. Sudha Syrup","200 mL"],
  ["TOP-PRA-127","pra","Leuco Rest Syrup","200 mL"],
  ["TOP-PRA-128","pra","Liv Cure DS Syrup","200 mL"],
  ["TOP-PRA-129","pra","Liv Cure Syrup","100 mL"],
  ["TOP-PRA-130","pra","Neuro Fight Syrup","200 mL"],
  ["TOP-PRA-131","pra","Pearl Gold Syrup","200 mL"],
  ["TOP-PRA-132","pra","Piles Right Syrup","200 mL"],
  ["TOP-PRA-133","pra","Renal Up+ Syrup","500 mL"],
  ["TOP-PRA-134","pra","Sheetal Syrup","200 mL"],
  ["TOP-PRA-135","pra","U-Through Syrup","200 mL"],
  ["TOP-PRA-136","pra","Udaramrit Sudha Syrup","100 mL"],
  ["TOP-PRA-137","pra","Vatari Syrup","200 mL"],
  ["TOP-PRA-138","pra","Kasnadi Yog Ark","500 mL"],
  ["TOP-PRA-139","pra","Charm Vikarasav","450 mL"],
  ["TOP-PRA-140","pra","Swas Vikarasav","225 mL"],
  ["TOP-PRA-141","pra","Pradar Rogasav","225 mL"],
  ["TOP-PRA-142","pra","Udrasav DLK","450 mL"],
  ["TOP-PRA-143","pra","Udarasav Improved","300 mL"],
  ["TOP-PRA-145","pra","Shakti Chandroday Gutika","60 tablets"]
 ];
 const families={
  all:['All','सभी'],sv:['Sabka Vaidya','सबका वैद्य'],pra:['Pranacharya','प्राणाचार्य'],flowgra:['Flowgra','फ्लोग्रा'],
  classical:['Classical','शास्त्रीय'],patent:['Patent','पेटेंट'],ay:['Ayurveda','आयुर्वेद'],un:['Unani','यूनानी'],
  tabs:['Tablets & capsules','गोलियाँ व कैप्सूल'],liquids:['Liquids','तरल'],powder:['Powders','चूर्ण'],oil:['Oils','तेल'],paste:['Pastes & avaleha','अवलेह व माजून'],care:['Personal care','पर्सनल केयर'],tea:['Teas','चाय'],sets:['Sets','सेट'],other:['More forms','अन्य रूप']
 };
 const verifiedArt={'TOP-SAB-004':'sanjeevni-kadha','TOP-SAB-005':'veda-wash','TOP-SAB-006':'udaramrit-churna','TOP-SAB-016':'giloy-churna','TOP-SAB-030':'ashwagandha-tablets','TOP-SAB-038':'mahanarayan-oil'};
 const aliases={'TOP-SAB-004':'संजीवनी काढ़ा sanjivani','TOP-SAB-005':'वेदा वॉश','TOP-SAB-006':'उदरामृत चूर्ण','TOP-SAB-016':'गिलोय चूर्ण','TOP-SAB-030':'अश्वगंधा tablets','TOP-SAB-038':'महानारायण तेल oil'};
 const noun=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 const form=(n,p)=>/\bset\b/i.test(n)?'sets':/shampoo|face wash|cream|ointment|veda wash|lotion/i.test(n)?'care':/capsule|tablet|pills|\bvati\b|gutika|guggulu/i.test(n+' '+p)?'tabs':/\b(?:oil|tail|taila|tel)\b/i.test(n)?'oil':/\btea\b|\bchai\b/i.test(n)?'tea':/churn|choorna|powder|bhasm|granules|khand/i.test(n)?'powder':/avaleh|avleh|chatni|chyawan|chawan|majoon|khameera|\bp[aā]k\b/i.test(n)?'paste':/syrup|asava|arishta|asav|kwath|ka[dḍ]ha|\bark\b|\bml\b/i.test(n+' '+p)?'liquids':'other';
 // In the supplied master, the Classical range is Ayurveda. Patent records
 // carry an explicit system code. Do not infer another system from a name.
 const recs=[...rows,...(window.SaatvikFlowgra||[])].map(([id,g,n,p])=>({
   id,g,n,p,f:form(n,p),collection:g==='cls'?'classical':['ay','un'].includes(g)?'patent':null,
   system:g==='cls'?'ay':['ay','un'].includes(g)?g:null
 }));
 const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const marks={
  all:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  tabs:'<path d="M19.5 4.5a5.2 5.2 0 0 1 0 7.4l-7.6 7.6a5.25 5.25 0 1 1-7.4-7.4l7.6-7.6a5.2 5.2 0 0 1 7.4 0Z"/><path d="m8.3 8.3 7.4 7.4"/>',
  liquids:'<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M9 6v3l-3 4v6a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-6l-3-4V6"/><path d="M7 15h10"/>',
  powder:'<path d="M3 13h18c-.7 4.7-3.5 7-9 7s-8.3-2.3-9-7Z"/><path d="m5 13 5-6 3 3 2-2 4 5"/>',oil:'<path d="M12 2S5.5 10 5.5 15a6.5 6.5 0 1 0 13 0C18.5 10 12 2 12 2Z"/><path d="M9 15c0 2 1 3 3 3"/>',
  paste:'<rect x="5" y="6" width="14" height="4" rx="1.5"/><rect x="6" y="10" width="12" height="11" rx="2"/><path d="M9 15h6"/>',
  care:'<rect x="7" y="8" width="10" height="13" rx="2"/><path d="M10 8V5h4v3m-2-3V3h6"/><path d="M10 14h4"/>',
  other:'<path d="m3 8 9-5 9 5v9l-9 5-9-5Z"/><path d="m3 8 9 5 9-5m-9 5v9"/>',
  sets:'<rect x="3" y="5" width="12" height="14" rx="2"/><path d="M15 9h5l1 2v8h-6M6 9h6m-6 3h4"/>',
  tea:'<path d="M3 9h15v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6Z"/><path d="M18 10h1a3 3 0 0 1 0 6h-2M7 6c2-2 0-2 2-4m3 4c2-2 0-2 2-4"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>', bag:'<path d="M5 7h14l1 14H4Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  check:'<path d="m4 12 5 5L20 6"/>', leaf:'<path d="M20 3C9 3 4 6 4 13a7 7 0 0 0 7 7c7 0 9-7 9-17Z"/><path d="m5 19 10-10"/>'
 };
 const icon=(key)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(marks[key]||marks.other)+'</svg>';
 const cmp=(a,b)=>a.localeCompare(b,'en',{numeric:true,sensitivity:'base'});
 const storageKey=mode=>'saatvik-enquiry-v1-'+mode;
 const createURL=changes=>{const u=new URL(location.href);for(const [k,v] of Object.entries(changes)){if(v===null||v==='')u.searchParams.delete(k);else u.searchParams.set(k,v);}u.hash='';return u.pathname+u.search;};
 const brands=['sv','pra','flowgra'],forms=['tabs','liquids','powder','oil','paste','tea','care','sets','other'];
 const brandSlugs={sv:'sabka-vaidya',pra:'pranacharya',flowgra:'flowgra'},sysSlugs={ay:'ayurveda',un:'unani'};
 const media=window.SaatvikCatalogueMedia||{},sources=media.images||{};
 // Discovery labels derived from catalogue names / supplied pack artwork. Not prescribing indications.
 const topics=[
  ['digestion','Digestion & piles','पाचन व बवासीर',/gas[- ]|gastric|udar|piles|pylo|pylotech|h[ie]ng|avip[ai]t|arsh|arista.*digest|gut health/i],
  ['renal','Kidney & urinary','गुर्दा व मूत्र',/kidney|stone-tech|pathreen|renal|u-through|gokshur|gokshu[r]?|hajrul|hajral/i],
  ['liver','Liver health','लिवर',/liver|livtech|livtech|liv.?tech|liv cure|jigar/i],
  ['metabolic','Metabolic & thyroid','मेटाबोलिक व थायरॉइड',/diab|dibot|thyro|cholest|obesity|slim|fat[- ]|medohar/i],
  ['joints','Joint & muscle','जोड़ व मांसपेशी',/joint|pain|vatari|rilex|arithrit|dard|vedaanvati|mahanarayan/i],
  ['skin','Skin & hair','त्वचा व बाल',/skin|hair|aceno|itch|pimp|glow|face|wash|psoriasis|shampoo|bhr[ i]?ingraj|charm/i],
  ['respiratory','Respiratory','श्वसन',/astha|asthma|cough|kuftech|swas/i],
  ['women','Women’s health','महिला स्वास्थ्य',/menso|leuco|pradar|raj prav|garbhposak/i],
  ['veins','Vein care','नसों की देखभाल',/varicose|vercotech/i]
 ];
 const tagsFor=r=>topics.filter(t=>t[3].test(r.n)).map(t=>t[0]);
 const imageFor=r=>sources[r.id]||(verifiedArt[r.id]?'https://www.sabkavaidya.com/assets/products/'+verifiedArt[r.id]+'.webp':'');
 const productKey=r=>r.g+'~'+r.n; const packKey=r=>r.p.length>22?'mixed-set':r.p.trim().toLowerCase();
 const uniqueProducts=records=>[...new Map(records.map(r=>[productKey(r),r])).values()];
 const flower=()=>'<svg class="svs-flower" viewBox="0 0 140 140" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.25">'+Array.from({length:16},(_,i)=>'<path transform="rotate('+i*22.5+' 70 70)" d="M70 16Q86 36 70 54Q54 36 70 16ZM70 3Q81 20 78 30"/>').join('')+'<circle cx="70" cy="70" r="16"/><circle cx="70" cy="70" r="12"/><circle cx="70" cy="70" r="62"/></g></svg>';
 let active;
 function render(app,mode){
  if(!app||!['top-brands','launch-brand'].includes(mode))return;
  active?.abort.abort();
  const abort=new AbortController(),opts={signal:abort.signal};
  const trade=mode==='top-brands',hi=new URLSearchParams(location.search).get('lang')==='hi',t=(en,hn)=>hi?hn:en;
  const lab=k=>(families[k]||families.other)[hi?1:0],title=trade?t('Top Brands','टॉप ब्रांड्स'):t('Build Your Brand','अपना ब्रांड बनाएँ');
  const pack=s=>hi?(s||'').replace(/\bcapsules?\b/gi,'कैप्सूल').replace(/\btablets?\b/gi,'टैबलेट').replace(/\bpills?\b/gi,'गोलियाँ').replace(/\bml\b/gi,'मि.ली.').replace(/\bkg\b/gi,'किग्रा').replace(/\bg\b/g,'ग्राम'):(s||'');
  const subset=recs.filter(r=>trade?brands.includes(r.g):Boolean(r.collection)),allowed=new Map(subset.map(r=>[r.id,r]));
  const groupLabel=r=>r.collection?lab(r.collection)+' · '+lab(r.system):lab(r.g);
  const stageName=t('Cart','कार्ट');
  const money=v=>Number.isSafeInteger(v)&&v>=0?'₹'+(v/100).toLocaleString('en-IN',{minimumFractionDigits:v%100?2:0,maximumFractionDigits:2}):'';
  let rateRows=new Map(),verified=false,rateState='loading',rateVersion=0,quoteVersion=0,quoteTimer=null,checkoutOpen=false,quantityEdited=false;
  const minFor=r=>rateRows.get(r.id)?.min|| (r.id.startsWith('TOP-')?3:r.id.startsWith('BYB-PAT')?100:1);
  const defaultQty=r=>Math.max(minFor(r),bag[r.id]||(!trade?50:0));
  const tierSizes=[50,100,250,500,1000];
  let tierTable=[],tradePolicy=null;
  let topic='',designs={},design=1,brandDraft={};
  let bag={},brandName='',limit=20,spec=1,feedback='',sort='featured',query='',brand='all',collection='classical',system='ay',type='all',size='',item=null,review=false,browseTop=null,lastItem='';
  try{const d=JSON.parse(sessionStorage.getItem(storageKey(mode))||'{}');for(const [id,qty] of Object.entries(d.items||{}))if(allowed.has(id)&&Number.isInteger(qty)&&qty>0&&qty<=99999)bag[id]=qty;brandName=typeof d.brand==='string'?d.brand.slice(0,90):'';}catch{}
  try{const saved=JSON.parse(sessionStorage.getItem(storageKey(mode))||'{}');designs=saved.designs||{};brandDraft=saved.brandDraft||{};}catch{}
  const persist=()=>{try{sessionStorage.setItem(storageKey(mode),JSON.stringify({items:bag,brand:brandName,designs,brandDraft}));}catch{}};
  const count=()=>Object.keys(bag).length;
  const scoped=()=>subset.filter(r=>trade?(brand==='all'||r.g===brand):r.collection===collection&&r.system===system);
  const sizeLabel=r=>packKey(r)==='mixed-set'?t('Combination pack','संयोजन पैक'):pack(r.p)||t('Pack on enquiry','पैक पूछें');
  const searchWords=()=>query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const matches=(r,words)=>{const text=[r.n,r.p,pack(r.p),...(families[r.collection||r.g]||[]),...(families[r.system]||[]),...families[r.f],aliases[r.id]||'',...topics.filter(x=>x[3].test(r.n)).flatMap(x=>x.slice(0,3))].join(' ').toLocaleLowerCase();return words.every(w=>text.includes(w));};
  function readURL(){
   const p=new URLSearchParams(location.search),g=noun(p.get('collection')||(!trade&&p.get('brand'))||''),b=noun(p.get('brand')||g),s=noun(p.get('system')||'');
   brand=brands.find(k=>k===b||brandSlugs[k]===b)||'all';
   collection=['patent','pat','ay','un','ayurveda','unani'].includes(g)?'patent':'classical';
   system=['un','unani'].includes(s||g)?'un':'ay';
   query=(p.get('q')||'').slice(0,150);
   sort=['az','za'].includes(p.get('sort'))?p.get('sort'):'featured';
   const id=p.get('item')||p.get('product');
   item=id?(allowed.get(id)||subset.find(x=>verifiedArt[x.id]===id||noun(x.n)===noun(id))||null):null;
   if(item&&!trade&&!g){collection=item.collection;system=item.system;}
   if(item&&trade&&!b)brand='all';
   // Site-wide search links have no selected branch: open a matching
   // branch if the default one has no result. Explicit selections win.
   if(!trade&&!item&&query&&!g&&!s){const words=searchWords();if(!scoped().some(r=>matches(r,words))){const first=subset.find(r=>matches(r,words));if(first){collection=first.collection;system=first.system;}}}
   const actual=scoped();
   type=actual.some(r=>r.f===p.get('form'))?p.get('form'):'all';
   size=p.get('pack')||'';
   if(size&&!actual.some(r=>(type==='all'||r.f===type)&&packKey(r)===size))size='';
   topic=topics.some(x=>x[0]===p.get('topic'))?p.get('topic'):'';
   review=p.get('cart')==='1'||p.get('review')==='1';spec=item?defaultQty(item):1;quantityEdited=false;design=item?(designs[item.id]||1):1;
  }
  function move(changes,{replace=false,focus='',top=false,restore=false,filter=false}={}){
   const rail=app.querySelector('.svs-rail'),strip=app.querySelector('.svs-strip'),bench=app.querySelector('.svs-workbench');
   const pinned=filter&&bench&&bench.getBoundingClientRect().top < (document.querySelector('#sv-mast,.site-header')?.getBoundingClientRect().height||0);
   const y=rail?.scrollTop||0,x=strip?.scrollLeft||0,tabOffsets=[...app.querySelectorAll('.svs-tablist')].map(tab=>tab.scrollLeft);
   history[replace?'replaceState':'pushState'](null,'',createURL(changes));readURL();feedback='';paint();
   const newRail=app.querySelector('.svs-rail'),newStrip=app.querySelector('.svs-strip');if(newRail)newRail.scrollTop=y;if(newStrip)newStrip.scrollLeft=x;
   app.querySelectorAll('.svs-tablist').forEach((tab,i)=>{tab.scrollLeft=tabOffsets[i]||0;});
   if(restore&&browseTop!==null)window.scrollTo({top:browseTop,behavior:'instant'});else if(top)app.scrollIntoView({block:'start',behavior:'instant'});else if(pinned)app.querySelector('.svs-workbench')?.scrollIntoView({block:'start',behavior:'instant'});
   if(focus){const el=app.querySelector(focus)||app.querySelector('[data-svs-focus]');el?.focus({preventScroll:true});const scroller=el?.closest('.svs-tablist,.svs-strip');if(scroller){const a=el.getBoundingClientRect(),b=scroller.getBoundingClientRect();if(a.right>b.right)scroller.scrollLeft+=a.right-b.right+5;if(a.left<b.left)scroller.scrollLeft-=b.left-a.left+5;}}
  }
  const btn=(a,txt,cl='')=>'<button type="button" data-svs="'+a+'" class="svs-btn '+cl+'">'+txt+'</button>';
  const listBtn=()=>btn('review',icon('bag')+' '+stageName+' <span class="svs-num">'+count()+'</span>','svs-cart');
  const langLink=()=>'<a class="svs-lang" href="'+escape(createURL({lang:hi?null:'hi'}))+'" lang="'+(hi?'en':'hi')+'">'+(hi?'English':'हिन्दी')+'</a>';
  const art=(r,big=false,preview='')=>{
   const img=preview||imageFor(r),rep=Boolean(media.representative?.[r.id]),alt=rep?t('Design preview: ','डिज़ाइन नमूना: ')+r.n:r.n;
   return '<div class="svs-art svs-tone-'+r.f+(big?' svs-art-big':'')+'"><span class="svs-glyph">'+icon(r.f)+'</span><span class="svs-pending">'+t('Photo pending','चित्र अपेक्षित')+'</span>'+(img?'<img loading="'+(big?'eager':'lazy')+'" decoding="async" alt="'+escape(alt)+'" src="'+escape(img)+'">':'')+(rep&&img?'<span class="svs-rep">'+t('Design preview','डिज़ाइन नमूना')+'</span>':'')+'</div>';
  };
  const waiting=()=>rateState==='loading'?t('Checking price…','दर देख रहे हैं…'):rateState==='error'?t('Price unavailable','अभी दर उपलब्ध नहीं'):t('Rate to be confirmed','दर की पुष्टि बाकी');
  const announcedOnly=id=>['TOP-SAB-S030','TOP-SAB-S031','TOP-SAB-S033','TOP-SAB-S034'].includes(id)&&!money(rateRows.get(id)?.retail);
  const comingSoon=()=>t('Coming soon · MRP not announced','जल्द उपलब्ध · MRP घोषित नहीं है');
  function cardPrice(r,variants){
   if(announcedOnly(r.id))return '<div class="svs-cardprice"><small>'+comingSoon()+'</small></div>';
   const row=rateRows.get(r.id),value=trade?row?.retail:row?.base,label=trade?'MRP':t('Net rate','नेट रेट');
   let memberUnit=row?.unit,memberPct=row?.discountPct;
   if(trade&&verified&&tradePolicy&&r.g!=='sv'&&Number.isSafeInteger(value)){
    const knownMRP=Object.entries(bag).reduce((sum,[id,q])=>sum+(rateRows.get(id)?.retail||0)*q,0);
    if(knownMRP>tradePolicy.threshold){memberPct=tradePolicy.abovePct;memberUnit=Math.floor((value*(100-memberPct)+50)/100);}
   }
   return '<div class="svs-cardprice">'+(money(value)?'<small>'+label+(variants>1?' · '+escape(pack(r.p)):'')+'</small><strong>'+money(value)+'</strong>':'<small>'+label+'</small><span>'+waiting()+'</span>')+
    (trade&&verified&&money(value)&&money(memberUnit)&&memberPct>0?'<span class="svs-traderate">'+t('Member','सदस्य')+' '+money(memberUnit)+' · '+memberPct+'%</span>':'')+'</div>';
  }
  function card(product){
   const r=product.find(v=>imageFor(v))||product[0],variants=product.length,saved=product.some(v=>bag[v.id]),link=createURL({item:r.id,cart:null,review:null,product:null});
   return '<a class="svs-card" href="'+escape(link)+'" data-svs-item="'+escape(r.id)+'">'+art(r)+'<div class="svs-cardcopy"><span class="svs-badge">'+escape(groupLabel(r))+'</span><h3>'+escape(r.n)+'</h3><p>'+escape(variants>1?variants+' '+t('pack sizes','पैक आकार'):sizeLabel(r))+'</p>'+cardPrice(r,variants)+'</div><span class="svs-cardaction">'+icon(saved?'check':'bag')+(saved?t('Edit selection','चयन बदलें'):t('Select pack','पैक चुनें'))+'</span></a>';
  }
  const tabs=(attribute,values,current,label,id,iconKey)=>'<div class="svs-tablist" role="tablist" aria-label="'+escape(label)+'">'+values.map(k=>'<button type="button" id="svs-'+attribute+'-'+k+'" role="tab" aria-selected="'+(k===current)+'" aria-controls="'+id+'" tabindex="'+(k===current?0:-1)+'" data-svs-'+attribute+'="'+k+'">'+(iconKey?icon(iconKey[k]):'')+escape(k==='all'?t('All brands','सभी ब्रांड'):lab(k))+'</button>').join('')+'</div>';
  function dir(){
   const actual=scoped(),relevant=actual.filter(r=>type==='all'||r.f===type),sizes=new Map();
   for(const r of relevant){const k=packKey(r);if(!k)continue;const v=sizes.get(k)||{r,n:0};v.n++;sizes.set(k,v);}
   const sizeButtons=[...sizes.entries()].sort((a,b)=>b[1].n-a[1].n||cmp(a[0],b[0]));
   const categoryBtns=['all',...forms.filter(f=>actual.some(r=>r.f===f))].map(f=>{
    const entries=f==='all'?actual:actual.filter(r=>r.f===f),n=uniqueProducts(entries).length;
    return '<button type="button" class="svs-railbtn sv-side-item" data-svs-form="'+f+'" aria-pressed="'+(type===f)+'"><span class="sv-side-icon" data-side-tone="'+f+'" aria-hidden="true">'+icon(f)+'</span><span class="sv-side-label">'+lab(f)+'</span><small class="sv-side-count">'+n+'</small></button>';
   }).join('');
   const nav=trade?tabs('group',['all',...brands],brand,t('Brand','ब्रांड'),'svs-catalogue'):tabs('collection',['classical','patent'],collection,t('Formulation family','फॉर्मूलेशन श्रेणी'),'svs-systems',{classical:'leaf',patent:'liquids'});
   const scope=trade?(brand==='all'?t('All brands','सभी ब्रांड'):lab(brand)):lab(collection)+' / '+lab(system);
   const path=trade?[[t('Choose a brand','ब्रांड चुनें'),t('Explore original packs','असली पैक देखें')],[t('Build your cart','कार्ट बनाएँ'),t('Choose pack and quantity','पैक और मात्रा चुनें')],[t('Pay & track','भुगतान व ट्रैकिंग'),t('Review your confirmed invoice','पुष्टि किया बिल देखें')]]:[[t('Choose a product','उत्पाद चुनें'),t('Pick the formulation and batch','फॉर्मूला व बैच चुनें')],[t('Design your label','लेबल बनाएँ'),t('Add brand and marketer details','ब्रांड और मार्केटर का विवरण')],[t('Checkout & track','चेकआउट व ट्रैकिंग'),t('Approve the proof, then pay','प्रूफ मंज़ूर करें, फिर भुगतान')]];
   return '<ol class="co-steps">'+path.map(([k,v],i)=>'<li><b>0'+(i+1)+'</b><div><strong>'+k+'</strong><small>'+v+'</small></div></li>').join('')+'</ol><section class="svs-picker">'+nav+(!trade?'<div id="svs-systems" class="svs-systems" role="tabpanel" aria-labelledby="svs-collection-'+collection+'"><span>'+t('System','पद्धति')+'</span>'+tabs('system',['ay','un'],system,t('System of medicine','चिकित्सा पद्धति'),'svs-catalogue')+'</div>':'')+'</section>'+
   '<section id="svs-catalogue" role="tabpanel" aria-labelledby="'+(trade?'svs-group-'+brand:'svs-system-'+system)+'"><div class="svs-directoryhead"><div><small>'+t('BROWSE THE CATALOGUE','कैटलॉग देखें')+'</small><h2>'+escape(scope)+'</h2></div><label class="svs-search">'+icon('search')+'<input type="search" data-svs-search maxlength="150" aria-label="'+t('Search this catalogue','इस कैटलॉग में खोजें')+'" placeholder="'+t('Search a product or pack','उत्पाद या पैक खोजें')+'" value="'+escape(query)+'"></label></div>'+
   '<div class="svs-workbench"><aside class="svs-rail" aria-label="'+t('Categories by product form','उत्पाद रूप की श्रेणियाँ')+'"><h3>'+t('Categories','श्रेणियाँ')+'</h3><div role="group" aria-label="'+t('Product form','उत्पाद का रूप')+'">'+categoryBtns+'</div></aside><section class="svs-results" aria-label="'+t('Catalogue results','कैटलॉग परिणाम')+'">'+
   '<div class="svs-strip" role="group" aria-label="'+t('Sort and filter by pack','क्रम और पैक फ़िल्टर')+'"><label class="svs-sort"><span>'+t('Sort','क्रम')+'</span><select data-svs-sort aria-label="'+t('Sort products','उत्पाद क्रम')+'">'+[['featured',t('Featured','चुनिंदा')],['az',t('A–Z','A–Z')],['za',t('Z–A','Z–A')]].map(([v,l])=>'<option value="'+v+'" '+(sort===v?'selected':'')+'>'+l+'</option>').join('')+'</select></label><button type="button" data-svs-pack="" aria-pressed="'+(!size)+'">'+t('All packs','सभी पैक')+'</button>'+sizeButtons.map(([k,{r}])=>'<button type="button" data-svs-pack="'+escape(k)+'" aria-pressed="'+(size===k)+'">'+escape(sizeLabel(r))+'</button>').join('')+'</div>'+
   '<div class="co-topic"><label>'+t('Filter by disease / care area','रोग / देखभाल के अनुसार')+' <select data-svs-topic><option value="">'+t('All care areas','सभी श्रेणियाँ')+'</option>'+topics.map(([k,en,hn])=>'<option value="'+k+'" '+(topic===k?'selected':'')+'>'+t(en,hn)+'</option>').join('')+'</select></label><small>'+t('For catalogue discovery, not treatment advice.','उत्पाद खोज के लिए, इलाज की सलाह नहीं।')+'</small></div><div class="svs-resultbar"><h3 id="svs-results-heading" role="status" aria-live="polite" aria-atomic="true"></h3><span data-svs-clear></span></div><div data-svs-results></div></section></div></section>';
  }
  function refreshGrid(){
   const target=app.querySelector('[data-svs-results]');if(!target)return;
   const actual=scoped(),words=searchWords();
   const found=actual.filter(r=>(type==='all'||r.f===type)&&(!size||packKey(r)===size)&&(!topic||tagsFor(r).includes(topic))&&matches(r,words));
   const groups=new Map();for(const r of found){const k=productKey(r);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}
   let products=[...groups.values()];
   if(sort!=='featured')products.sort((a,b)=>cmp(a[0].n,b[0].n)*(sort==='az'?1:-1)||cmp(a[0].p,b[0].p));
   else{
    const rank=v=>v.some(r=>imageFor(r))?0:1;products.sort((a,b)=>rank(a)-rank(b));
    if(trade&&brand==='all'){
     const queues=brands.map(k=>products.filter(v=>v[0].g===k));products=[];
     for(let i=0;i<Math.max(...queues.map(q=>q.length));i++)for(const q of queues)if(q[i])products.push(q[i]);
    }else if(!trade){
     // Within each artwork tier, show a cross-section of forms before
     // repeating a form. This makes the first shelf useful for discovery.
     const tiers=[products.filter(v=>rank(v)===0),products.filter(v=>rank(v)!==0)];products=[];
     for(const tier of tiers){const order=[...new Set(tier.map(v=>v[0].f))],queues=order.map(f=>tier.filter(v=>v[0].f===f));for(let i=0;i<Math.max(0,...queues.map(q=>q.length));i++)for(const q of queues)if(q[i])products.push(q[i]);}
    }
   }
   const n=products.length;
   app.querySelector('#svs-results-heading').textContent=n+' '+(n===1?t('product','उत्पाद'):t('products','उत्पाद'))+(type!=='all'?' · '+lab(type):'');
   app.querySelector('[data-svs-clear]').innerHTML=type!=='all'||size||query||topic?btn('reset',t('Clear filters','फ़िल्टर हटाएँ'),'svs-clear'):'';
   if(n)target.innerHTML='<div class="svs-grid">'+products.slice(0,limit).map(card).join('')+'</div>'+(n>limit?btn('more',t('Show more products','और उत्पाद देखें'),'svs-more'):'');
   else if(!actual.length)target.innerHTML='<div class="svs-empty">'+icon('leaf')+'<h3>'+escape((trade?lab(brand):lab(collection)+' · '+lab(system)))+'</h3><p>'+t('No catalogue packs are listed in this range yet.','इस श्रेणी में अभी कोई कैटलॉग पैक सूचीबद्ध नहीं है।')+'</p>'+btn('alternate',trade?t('See all brands','सभी ब्रांड देखें'):t('Browse this system in ','इस पद्धति में देखें: ')+lab(collection==='classical'?'patent':'classical'),'svs-primary')+'</div>';
   else target.innerHTML='<div class="svs-empty">'+icon('search')+'<h3>'+t('No matching packs','कोई मेल खाता पैक नहीं')+'</h3><p>'+t('Try another name, form or pack size.','दूसरा नाम, रूप या पैक आकार आज़माएँ।')+'</p>'+btn('reset',t('Clear filters','फ़िल्टर हटाएँ'))+'</div>';
  }
  function verifyHint(){
   return trade&&rateState==='ready'&&!verified?'<p class="svs-verifynote">'+icon('check')+t('Verified members can see their trade price.','सत्यापित सदस्य अपनी खरीद दर देख सकते हैं।')+' <button type="button" data-svs="member-access">'+t('Profile verification','प्रोफ़ाइल सत्यापन')+'</button></p>':'';
  }
  function pickTiers(){
   const minimum=minFor(item),values=[...new Set([...(minimum<50||minimum>50&&!tierSizes.includes(minimum)?[minimum]:[]),...tierSizes])].sort((a,b)=>a-b);
   return '<fieldset class="svs-slabs"><legend>'+t('Choose your batch','बैच की मात्रा चुनें')+'</legend><div>'+values.map(q=>{
    const disabled=q<minimum,pct=tierTable.filter(t=>t.qty<=q).at(-1)?.discountPct||0;
    const note=disabled?t('Min. ','न्यून. ')+minimum:!tierTable.length?'—':pct?t('Save ','बचत ')+pct+'%':t('Base rate','मूल दर');
    return '<button type="button" data-svs-slab="'+q+'" aria-pressed="'+(q===spec)+'" '+(disabled?'disabled':'')+'><strong>'+q.toLocaleString('en-IN')+'</strong><small>'+note+'</small></button>';
   }).join('')+'</div></fieldset>';
  }
  function amountBox(){
   if(announcedOnly(item?.id))return '<p class="svs-badge">'+comingSoon()+'</p>';
   const row=rateRows.get(item?.id),amount=money(trade?row?.retail:row?.base);
   const policy=verified&&trade&&tradePolicy&&item?.g!=='sv'&&money(row?.retail)?'<p class="svs-tierhint">'+t('Verified member offer: ','सत्यापित सदस्य ऑफ़र: ')+tradePolicy.basePct+'% · '+tradePolicy.abovePct+'% '+t('when your Top Brands cart MRP is above ','जब टॉप ब्रांड्स कार्ट MRP इससे अधिक हो: ')+money(tradePolicy.threshold)+'.</p>':'';
   return '<div class="svs-baseprice"><span>'+ (trade?t('MRP / pack','MRP / पैक'):t('Base net rate / pack','बेस नेट रेट / पैक'))+'</span><b>'+(amount||waiting())+'</b></div>'+verifyHint()+policy;
  }
  const itemsInBag=()=>Object.entries(bag).map(([id,qty])=>({id,qty,design:designs[id]||1}));
  function quoteInput(){
   if(checkoutOpen||(!review&&!item))return [];
   if(review)return itemsInBag();
   return [...itemsInBag().filter(x=>x.id!==item.id),{id:item.id,qty:spec,design}];
  }
  const amountLine=(label,cash)=>'<div><span>'+label+'</span><b>'+cash+'</b></div>';
  function detailQuote(quote){
   const line=quote?.lines?.find(l=>l.id===item?.id);if(!line)return waiting();
   const unit=money(line.unit),n=line.qty,publicOnly=trade&&!quote.verified;
   if(publicOnly){
    const mrp=money(line.retail),total=money(Number.isSafeInteger(line.retail)?line.retail*n:null);
    return mrp?amountLine(t('MRP total','कुल MRP')+' · '+n+' '+t('packs','पैक'),total):waiting();
   }
   if(!unit||!money(line.lineTotal))return t('Unit rate is being confirmed for this pack. No payment will be requested before confirmation.','इस पैक की दर की पुष्टि बाकी है। पुष्टि से पहले भुगतान नहीं माँगा जाएगा।');
   const before=trade?line.retail:line.base;const delta=Number.isSafeInteger(before)?before*n-line.lineTotal:0;
   return amountLine((trade?t('Your member rate','आपकी सदस्य दर'):t('Your net rate','आपका नेट रेट'))+' / '+t('pack','पैक'),unit)+
    (line.discountPct>0&&delta>0?'<div class="svs-savings"><span>'+t('You save','आपकी बचत')+' · '+Number(line.discountPct)+'%</span><b>'+money(delta)+'</b></div>':'')+
    amountLine(t('Batch total','कुल राशि')+' · '+n+' '+t('packs','पैक'),money(line.lineTotal));
  }
  function quoteBody(quote){
   if(!review)return detailQuote(quote);
   if(!quote)return waiting();
   const publicOnly=trade&&!quote.verified,amount=money(publicOnly?quote.retailTotal:quote.subtotal);
   if(!amount||quote.complete===false&&!publicOnly)return t('The final total will be available when every pack has a confirmed rate.','सभी पैक की दरों की पुष्टि होने पर कुल राशि दिखेगी।');
   return (!publicOnly&&money(quote.savings)&&quote.savings>0?'<div class="svs-savings"><span>'+t('Total savings','कुल बचत')+'</span><b>'+money(quote.savings)+'</b></div>':'')+
    amountLine(publicOnly?t('Cart MRP','कार्ट MRP'):t('Product subtotal','उत्पादों का उप-योग'),amount);
  }
  function refreshQuote(delay=0){
   const seq=++quoteVersion;
   if(quoteTimer){clearTimeout(quoteTimer);quoteTimer=null;}
   const area=app.querySelector('[data-svs-quote]'),items=quoteInput();if(!area||!items.length||typeof fetch!=='function')return;
   const good=items.every(x=>Number.isInteger(x.qty)&&x.qty>=minFor(allowed.get(x.id))&&x.qty<=99999);
   area.innerHTML=good?t('Checking total…','कुल राशि देख रहे हैं…'):t('Enter a valid quantity to see the total.','कुल राशि देखने के लिए मान्य संख्या दर्ज करें।');
   if(!good)return;
   const load=async()=>{try{
    const res=await fetch('/api/commerce/price',{method:'POST',cache:'no-store',credentials:'same-origin',signal:abort.signal,headers:{'content-type':'application/json'},body:JSON.stringify({kind:mode,items})});
    if(!res.ok)throw Error();const quote=await res.json();
    if(seq!==quoteVersion||abort.signal.aborted||checkoutOpen)return;
    area.innerHTML=quoteBody(quote);
    if(review)for(const line of quote.lines||[]){
     const node=app.querySelector('[data-svs-line="'+CSS.escape(line.id)+'"]');if(!node)continue;
     const publicOnly=trade&&!quote.verified,v=publicOnly?line.retail:line.unit;
     node.textContent=money(v)?(publicOnly?'MRP':t('Net','नेट'))+' '+money(v)+' / '+t('pack','पैक')+(!publicOnly&&line.discountPct>0?' · '+line.discountPct+'% '+t('off','छूट'):'')+
      (money(publicOnly?line.retail*line.qty:line.lineTotal)?' · '+money(publicOnly?line.retail*line.qty:line.lineTotal):''):t('Rate to be confirmed','दर की पुष्टि बाकी');
    }
   }catch{if(seq===quoteVersion&&!abort.signal.aborted&&!checkoutOpen)area.innerHTML=t('Could not check this total.','राशि अभी नहीं मिली।')+' '+btn('retry-quote',t('Retry','फिर देखें'),'svs-retry');}};
   if(delay)quoteTimer=setTimeout(load,delay);else load();
  }
  async function loadRates(){
   if(typeof fetch!=='function')return;
   const stamp=++rateVersion;
   try{const response=await fetch('/api/commerce/catalogue',{cache:'no-store',credentials:'same-origin',signal:abort.signal});
    if(!response.ok)throw Error();const data=await response.json();if(stamp!==rateVersion||abort.signal.aborted)return;
    rateRows=new Map(data.lines.map(l=>[l.id,l]));verified=data.verified===true;rateState='ready';
    tierTable=(data.tiers||[]).slice().sort((a,b)=>a.qty-b.qty);tradePolicy=verified?data.tradePolicy:null;
   }catch{if(stamp!==rateVersion||abort.signal.aborted)return;rateRows=new Map();verified=false;rateState='error';}
   if(checkoutOpen||abort.signal.aborted)return;
   if(!item&&!review){refreshGrid();return;}
   // Refresh rates without replacing the form while a doctor types.
   if(item&&!review){
    if(!quantityEdited)spec=defaultQty(item);
    const q=app.querySelector('[data-svs-number]');if(q){q.min=minFor(item);if(!quantityEdited)q.value=spec;}
    const min=app.querySelector('[data-svs-min]');if(min)min.textContent=t('Minimum: ','न्यूनतम: ')+minFor(item)+' '+t('packs','पैक');
    const value=app.querySelector('[data-svs-base]');if(value)value.innerHTML=amountBox();
    const tiers=app.querySelector('[data-svs-tiers]');if(tiers)tiers.innerHTML=pickTiers();
   }
   else if(review){const hint=app.querySelector('[data-svs-cartverify]');if(hint)hint.innerHTML=verifyHint();for(const [id] of Object.entries(bag)){const input=app.querySelector('[data-svs-qty="'+CSS.escape(id)+'"]');if(input)input.min=minFor(allowed.get(id));}}
   refreshQuote();
  }
  function detail(){
   if(announcedOnly(item?.id))return btn('browse',t('Back to products','उत्पादों पर लौटें'),'svs-back')+'<article class="svs-detail">'+art(item,true)+'<div class="svs-detailcopy"><span class="svs-badge">'+escape(groupLabel(item))+'</span><h1 tabindex="-1" data-svs-focus>'+escape(item.n)+'</h1><p>'+escape(pack(item.p))+'</p><h2>'+comingSoon()+'</h2><p>'+t('This pack cannot be ordered until its price is confirmed.','कीमत की पुष्टि होने तक इस पैक का ऑर्डर नहीं लिया जाएगा।')+'</p></div></article>';
   const variants=subset.filter(r=>productKey(r)===productKey(item));
   const gallery=media.gallery?.[item.id]||[],thumbs=gallery.length<2?'':'<div class="svs-proofoptions" role="group" aria-label="'+t('Preview different front designs','अलग डिज़ाइन देखें')+'">'+gallery.map((src,i)=>'<button type="button" data-svs-art-index="'+i+'" aria-pressed="'+(i===design-1)+'" aria-label="'+t('View front design ','डिज़ाइन देखें ')+(i+1)+'"><img src="'+escape(src)+'" alt="" loading="lazy" decoding="async"><span>'+(i+1)+'</span></button>').join('')+'</div>';
   const artArea='<div class="svs-designview"><div data-svs-featured>'+art(item,true,gallery[design-1]||'')+'</div>'+thumbs+(gallery.length?'<small data-svs-proofstatus aria-live="polite">'+t('Pack design preview','पैक डिज़ाइन नमूना')+(gallery.length>1?' · '+design+' / '+gallery.length:'')+'</small><p class="svs-proofcaption">'+t('For design selection only. Final label and wording require review.','केवल डिज़ाइन चुनने के लिए। अंतिम लेबल और उसके दावों की समीक्षा आवश्यक है।')+'</p>':'')+'</div>';
   return btn('browse',t('Back to products','उत्पादों पर लौटें'),'svs-back')+'<article class="svs-detail">'+artArea+'<div class="svs-detailcopy"><span class="svs-badge">'+escape(groupLabel(item))+'</span><h1 tabindex="-1" data-svs-focus>'+escape(item.n)+'</h1><p>'+escape(lab(item.f))+'</p>'+
    '<label class="svs-field">'+t('Catalogue pack','कैटलॉग पैक')+(variants.length>1?'<select data-svs-variant>'+variants.map(v=>'<option value="'+escape(v.id)+'" '+(v.id===item.id?'selected':'')+'>'+escape(pack(v.p))+'</option>').join('')+'</select>':'<strong>'+escape(pack(item.p)||t('Pack on enquiry','पैक पूछें'))+'</strong>')+'</label>'+
    '<div data-svs-base>'+amountBox()+'</div><form data-svs-addform class="svs-configurator">'+(!trade?'<div data-svs-tiers>'+pickTiers()+'</div>':'')+'<div class="svs-qtyrow"><label class="svs-field">'+t('Number of packs','पैक की संख्या')+'<input data-svs-number name="quantity" inputmode="numeric" type="number" required min="'+minFor(item)+'" max="99999" step="1" value="'+spec+'"></label><small class="co-min" data-svs-min>'+t('Minimum: ','न्यूनतम: ')+minFor(item)+' '+t('packs','पैक')+'</small></div><div data-svs-quote class="svs-batchquote" aria-live="polite">'+waiting()+'</div><button type="submit" class="svs-btn svs-primary">'+(bag[item.id]?t('Update cart','कार्ट अपडेट करें'):t('Add to cart','कार्ट में जोड़ें'))+'</button></form>'+
    '<p class="svs-note">'+(trade?t('Review your delivery details and confirmed invoice before paying.','भुगतान से पहले डिलीवरी का विवरण और बिल देखें।'):t('Next: add your brand name, upload your logo and review the sticker before payment.','आगे: अपना ब्रांड नाम और लोगो जोड़ें, फिर भुगतान से पहले स्टिकर देखें।'))+(['TOP-PRA-125','TOP-PRA-127'].includes(item.id)?' '+t('This enquiry is for the syrup pack only; any promotion pictured is not a current offer.','पूछताछ केवल सिरप के पैक के लिए है। चित्र में दिख रहा प्रचार वर्तमान ऑफ़र नहीं है।'):'')+'</p></div></article>';
  }
  function reviewPage(){
   const items=Object.entries(bag).map(([id,n])=>[allowed.get(id),n]).filter(([r])=>r);
   const entries=items.map(([r,n])=>'<li>'+art(r)+'<div><small>'+escape(groupLabel(r))+'</small><h3>'+escape(r.n)+'</h3><p>'+escape(pack(r.p))+'</p><span class="svs-cartlineprice" data-svs-line="'+escape(r.id)+'"></span><label>'+t('Packs','पैक')+' <input type="number" min="'+minFor(r)+'" max="99999" step="1" inputmode="numeric" aria-label="'+escape(t('Packs for ','पैक: ')+r.n)+'" required data-svs-qty="'+escape(r.id)+'" value="'+n+'"></label>'+(!trade?'<small>'+t('Label design','लेबल डिज़ाइन')+' '+(designs[r.id]||1)+'</small>':'')+'</div><button type="button" class="svs-remove" data-svs-remove="'+escape(r.id)+'">'+t('Remove','हटाएँ')+'</button></li>').join('');
   return btn('browse',t('Continue browsing','और उत्पाद देखें'),'svs-back')+'<section class="svs-review"><span class="svs-kicker">'+title+'</span><h1 data-svs-focus tabindex="-1">'+t('Your cart','आपका कार्ट')+'</h1>'+(items.length?'<form data-svs-send><ul>'+entries+'</ul><div data-svs-quote class="svs-batchquote" aria-live="polite">'+waiting()+'</div><div data-svs-cartverify>'+verifyHint()+'</div><p class="svs-note">'+(trade?t('Review delivery and the itemised invoice before paying.','भुगतान से पहले डिलीवरी और बिल देखें।'):t('Next, add your logo and “Marketed by” details, then review the full sticker.','अगले चरण में लोगो और “Marketed by” विवरण जोड़ें, फिर पूरा स्टिकर देखें।'))+'</p><button type="submit" class="svs-btn svs-primary">'+(trade?t('Continue to checkout','चेकआउट करें'):t('Personalise my labels','अपने लेबल बनाएँ'))+'</button></form>':'<div class="svs-empty"><p>'+t('You haven’t selected any packs yet.','आपने अभी कोई पैक नहीं चुना है।')+'</p>'+btn('browse',t('Browse products','उत्पाद देखें'),'svs-primary')+'</div>')+'</section>';
  }
  function showBag(){checkoutOpen=false;if(!item&&!review)browseTop=window.scrollY;move({cart:'1',review:null,item:null,product:null},{focus:'[data-svs-focus]',top:true});}
  function paint(){
   document.title=(review?stageName:item?item.n:title)+' — Saatvik Vaidya';
   const sub=trade?t('Stock your clinic from trusted brands. Choose packs, review your cart and follow each delivery.','अपने क्लिनिक के लिए ब्रांड और पैक चुनें, कार्ट देखें और डिलीवरी ट्रैक करें।'):t('Choose a formulation, personalise your label and track your batch from review to dispatch.','फॉर्मूला चुनें, अपना लेबल बनाएं और बैच को समीक्षा से डिस्पैच तक ट्रैक करें।');
   const overview=!review&&!item,eyebrow=trade?t('Clinic sourcing','क्लिनिक खरीद'):t('Formulation studio','फॉर्मूलेशन स्टूडियो');
   app.innerHTML='<div class="svs '+(trade?'svs-trade':'svs-build')+'" lang="'+(hi?'hi':'en')+'"><div class="svs-wrap">'+(overview?'<header class="svs-head">'+flower()+'<div class="svs-intro"><span class="svs-kicker"><i></i>'+eyebrow+'</span><h1 tabindex="-1" data-svs-focus>'+title+'</h1><p>'+sub+'</p></div><div class="svs-herotools">'+listBtn()+langLink()+'</div></header>':'<div class="svs-subhead"><span class="svs-kicker"><i></i>'+title+'</span>'+langLink()+'</div>')+(review?reviewPage():item?detail():dir())+'<div class="svs-feedback" role="status" aria-live="polite">'+escape(feedback)+'</div>'+(!review&&count()?'<div class="svs-summary"><span>'+count()+' '+t('selected','चयनित')+'</span>'+listBtn()+'</div>':'')+'</div></div>';
   if(overview)refreshGrid();else refreshQuote();
  }
  function pick(a){
   const d=a.dataset,key=Object.keys(d).find(k=>['svsGroup','svsCollection','svsSystem','svsForm','svsPack'].includes(k));if(!key)return false;
   const v=d[key],attr=key.slice(3).toLowerCase();limit=20;
   const changes=key==='svsGroup'?{brand:v==='all'?null:brandSlugs[v],collection:null,form:null,pack:null}:key==='svsCollection'?{collection:v,system:sysSlugs[system],brand:null,form:null,pack:null}:key==='svsSystem'?{collection,system:sysSlugs[v],form:null,pack:null}:key==='svsForm'?{form:v==='all'?null:v,pack:null}:{pack:v||null};
   move(changes,{focus:'[data-svs-'+attr+'="'+CSS.escape(v)+'"]',filter:true});return true;
  }
  function onClick(e){
   const a=e.target.closest?.('[data-svs-item],[data-svs-group],[data-svs-collection],[data-svs-system],[data-svs-form],[data-svs-pack],[data-svs],[data-svs-remove],[data-svs-art-index],[data-svs-slab]');if(!a||!app.contains(a)||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
   if(a.dataset.svs==='retry-quote'){loadRates();return;}
   if(a.dataset.svs==='member-access'){persist();const to='/doctor-talk?profile=verify'+(hi?'&lang=hi':'');if(!window.SaatvikMember?.get){location.href=to;return;}window.SaatvikMember.get().then(member=>{if(member)location.href=to;else window.SaatvikMember.open(to);}).catch(()=>window.SaatvikMember.open(to));return;}
   if(a.dataset.svsSlab&&item){const quantity=Number(a.dataset.svsSlab);if(quantity<minFor(item)||a.disabled)return;spec=quantity;quantityEdited=true;const number=app.querySelector('[data-svs-number]');if(number)number.value=spec;for(const tile of app.querySelectorAll('[data-svs-slab]'))tile.setAttribute('aria-pressed',String(Number(tile.dataset.svsSlab)===spec));refreshQuote();return;}
   if(a.dataset.svsArtIndex!==undefined&&item){const i=Number(a.dataset.svsArtIndex), gallery=media.gallery?.[item.id]||[];if(!Number.isInteger(i)||!gallery[i])return;design=i+1;app.querySelector('[data-svs-featured]').innerHTML=art(item,true,gallery[i]);for(const button of app.querySelectorAll('[data-svs-art-index]'))button.setAttribute('aria-pressed',String(button===a));app.querySelector('[data-svs-proofstatus]').textContent=t('Pack design preview','पैक डिज़ाइन नमूना')+' · '+(i+1)+' / '+gallery.length;return;}
   if(a.dataset.svsItem){e.preventDefault();browseTop=window.scrollY;lastItem=a.dataset.svsItem;move({item:lastItem,cart:null,review:null,product:null},{focus:'[data-svs-focus]',top:true});return;}
   if(pick(a))return;
   if(a.dataset.svsRemove){const index=[...app.querySelectorAll('[data-svs-remove]')].indexOf(a);delete bag[a.dataset.svsRemove];persist();paint();const remaining=app.querySelectorAll('[data-svs-remove]');(remaining[Math.min(index,remaining.length-1)]||app.querySelector('[data-svs-focus]'))?.focus({preventScroll:true});return;}
   if(a.dataset.svs==='review'){showBag();return;}
   if(a.dataset.svs==='browse'){
    move({cart:null,review:null,item:null,product:null,...(!trade?{collection,system:sysSlugs[system]}:{})},{focus:lastItem?'[data-svs-item="'+CSS.escape(lastItem)+'"]':'[data-svs-focus]',restore:browseTop!==null,top:browseTop===null});return;
   }
   if(a.dataset.svs==='more'){const before=limit;limit+=20;refreshGrid();app.querySelectorAll('[data-svs-item]')[before]?.focus();return;}
   if(a.dataset.svs==='alternate'){const alt=collection==='classical'?'patent':'classical';move(trade?{brand:null,collection:null,q:null,form:null,pack:null}:{collection:alt,system:sysSlugs[system],q:null,form:null,pack:null},{focus:trade?'[data-svs-group="all"]':'[data-svs-collection="'+alt+'"]',top:true});return;}
   if(a.dataset.svs==='reset'){limit=20;move({form:null,pack:null,q:null,topic:null},{focus:'[data-svs-form="all"]',filter:true});}
  }
  app.addEventListener('click',onClick,opts);
  app.addEventListener('keydown',e=>{const tab=e.target.closest?.('.svs-tablist [role="tab"]');if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;const tabs=[...tab.parentElement.querySelectorAll('[role="tab"]')],i=tabs.indexOf(tab);e.preventDefault();pick(tabs[e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowLeft'?-1:1)+tabs.length)%tabs.length]);},opts);
  app.addEventListener('error',e=>{if(e.target.tagName==='IMG'&&e.target.closest('.svs-art,.svs-railart')){e.target.parentElement.querySelector('.svs-rep')?.remove();e.target.remove();}},{...opts,capture:true});
  app.addEventListener('input',e=>{
   if(e.target.matches('[data-svs-search]')){query=e.target.value.slice(0,150);limit=20;history.replaceState(null,'',createURL({q:query,...(!trade?{collection,system:sysSlugs[system]}:{})}));refreshGrid();}
   if(e.target.matches('[data-svs-brandname]')){brandName=e.target.value.slice(0,90);persist();}
   if(e.target.matches('[data-svs-number]')){spec=Number(e.target.value);quantityEdited=true;for(const tile of app.querySelectorAll('[data-svs-slab]'))tile.setAttribute('aria-pressed',String(Number(tile.dataset.svsSlab)===spec));refreshQuote(160);}
   if(e.target.matches('[data-svs-qty]')){if(e.target.validity.valid){bag[e.target.dataset.svsQty]=Number(e.target.value);persist();refreshQuote(160);}else{++quoteVersion;const q=app.querySelector('[data-svs-quote]');if(q)q.textContent=t('Enter a valid quantity to see the total.','कुल राशि देखने के लिए मान्य संख्या दर्ज करें।');}}
  },opts);
  app.addEventListener('change',e=>{
   if(e.target.matches('[data-svs-topic]')){limit=20;move({topic:e.target.value||null},{filter:true,focus:'[data-svs-topic]'});return;}
   if(e.target.matches('[data-svs-sort]')){sort=e.target.value;history.replaceState(null,'',createURL({sort:sort==='featured'?null:sort}));limit=20;refreshGrid();const b=app.querySelector('.svs-workbench');if(b&&b.getBoundingClientRect().top<0)b.scrollIntoView({block:'start',behavior:'instant'});}
   if(e.target.matches('[data-svs-variant]'))move({item:e.target.value},{replace:true,focus:'[data-svs-variant]'});
  },opts);
  app.addEventListener('submit',e=>{
   const f=e.target;
   if(f.matches('[data-svs-addform]')&&item){e.preventDefault();if(!f.reportValidity())return;bag[item.id]=Number(f.elements.quantity.value);spec=bag[item.id];designs[item.id]=design;persist();feedback=t('Added to your cart.','कार्ट में जोड़ दिया गया।');paint();app.querySelector('.svs-summary button')?.focus({preventScroll:true});}
   if(f.matches('[data-svs-send]')){e.preventDefault();if(!f.reportValidity()||!count())return;checkoutOpen=true;window.SaatvikCommerce?.checkout(app,{mode,hi,brand:brandName,draft:brandDraft,items:Object.entries(bag).map(([id,qty])=>({id,qty,name:allowed.get(id).n,pack:allowed.get(id).p,design:designs[id]||1})),updateDraft:b=>{brandDraft=b;persist();},back:()=>{checkoutOpen=false;paint();loadRates();},complete:()=>{bag={};designs={};brandDraft={};persist();}});}
  },opts);
  window.addEventListener('popstate',()=>{checkoutOpen=false;readURL();paint();(app.querySelector(lastItem?'[data-svs-item="'+CSS.escape(lastItem)+'"]':'[data-svs-focus]')||app.querySelector('[data-svs-focus]'))?.focus({preventScroll:true});},opts);
  window.addEventListener('sv:member',()=>{rateRows.clear();verified=false;rateState='loading';if(!checkoutOpen)paint();loadRates();},opts);
  active={mode,abort,showBag};readURL();paint();loadRates();
 }
 // A new value object per actual pack: a formulation enquiry is not a ready-for-patient SKU.
 function patientCatalogue(){return recs.filter(r=>brands.includes(r.g)).map(r=>({id:r.id,name:r.n,pack:r.p,brand:families[r.g][0],form:families[r.f][0],careAreas:tagsFor(r),image:imageFor(r)||null,available:null,price:null}));}
 function catalogueCareAreas(){return topics.map(([key,en,hi])=>({key,en,hi}));}
 window.SaatvikShop={render,patientCatalogue,catalogueCareAreas,openCart:()=>{if(active)active.showBag();else location.href='portal.html?view=top-brands&cart=1'+(new URLSearchParams(location.search).get('lang')==='hi'?'&lang=hi':'');}};
})();
